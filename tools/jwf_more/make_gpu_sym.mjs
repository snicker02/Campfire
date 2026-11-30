// make_gpu_sym.mjs — GPU snippets for JWildfire's band and net symmetries (sym_bg1..7, sym_ng1..17), written to
// tools/gpu_manual from JWildfire's own GPU code (a GpuDump of the classes):
//
//   node tools/jwf_more/make_gpu_sym.mjs gpu_dump.jsonl
//
// JWildfire's code keeps the symmetry's affine maps in an array of FARender `Mathc` structs and applies one picked at
// random with FARender's transfhcf(); neither exists in Campfire's GPU dialect. The snippets here are the same code
// with the table as plain floats (Tx_<i>_<a..f>), the pick as an if chain and the map written out
// (x' = a x + b y + c, y' = d x + e y + f, as the Java's transform()); gpu_build.mjs validates them.
import fs from 'fs';
import path from 'path';
import { variationInfo } from '../../engine/variations/registry.js';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(here, '../gpu_manual');
const dump = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(x => x.name && x.code && /^sym_[bn]g\d+$/.test(x.name));
const K = ['a', 'b', 'c', 'd', 'e', 'f'];
// written by hand from the Java instead: JWildfire's GPU code for sym_ng13 sets a 7th row of its 6-row table and
// shifts the offsets by one row against the Java
const BY_HAND = new Set(['sym_ng13']);
let n = 0;
for (const x of dump) {
  if (BY_HAND.has(x.name)) continue;
  let c = x.code.replace(/\r/g, '').replace(/\t/g, ' ');
  const tab = c.match(/Mathc\s+(\w+)\s*\[\s*(\d+)\s*\]\s*=\s*\{([\s\S]*?)\}\s*;/);
  if (!tab) { console.log('no table:', x.name); continue; }
  const [all, T, N] = tab;
  const rows = [...tab[3].matchAll(/\{([^{}]*)\}/g)].map(m => m[1].split(',').map(s => s.trim()).filter(Boolean));
  if (rows.length !== +N || rows.some(r => r.length !== 6)) { console.log('table shape:', x.name, rows.length, N); continue; }
  const decl = rows.map((r, i) => r.map((v, k) => `float ${T}_${i}_${K[k]} = ${v};`).join(' ')).join('\n');
  c = c.replace(all, decl + '\n');
  // Tx[i].k = ... -> Tx_i_k = ...
  c = c.replace(new RegExp(T + '\\s*\\[\\s*(\\d+)\\s*\\]\\s*\\.\\s*([a-f])\\b', 'g'), (m, i, k) => `${T}_${i}_${k}`);
  // int index = (int) sizeof(Tx)/sizeof(Tx[0])*RANDFLOAT();
  const idx = c.match(/int\s+(\w+)\s*=\s*\(int\)\s*sizeof\s*\(\s*\w+\s*\)\s*\/\s*sizeof\s*\(\s*\w+\s*\[\s*0\s*\]\s*\)\s*\*\s*RANDFLOAT\s*\(\s*\)\s*;/);
  if (!idx) { console.log('no random pick:', x.name); continue; }
  const I = idx[1];
  const pick = `int ${I} = (int)(${N}.0 * RANDFLOAT());\nfloat sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;\n` +
    rows.map((r, i) => `${i ? 'else ' : ''}${i < rows.length - 1 ? `if (${I} == ${i}) ` : ''}{ ${K.map(k => `sym_${k} = ${T}_${i}_${k};`).join(' ')} }`).join('\n') + '\n';
  c = c.replace(idx[0], pick);
  // float2 f = transfhcf(z, Tx[index].a, ..., Tx[index].f);
  const tf = c.match(/float2\s+(\w+)\s*=\s*transfhcf\s*\(\s*(\w+)\s*,[^;]*\)\s*;/);
  if (!tf) { console.log('no transfhcf:', x.name); continue; }
  const [tfAll, F, Z] = tf;
  c = c.replace(tfAll, `float2 ${F} = make_float2(sym_a * ${Z}.x + sym_b * ${Z}.y + sym_c, sym_d * ${Z}.x + sym_e * ${Z}.y + sym_f);`);
  if (/Tx\s*\[|Mathc|transfhcf|sizeof/.test(c)) { console.log('left over:', x.name); continue; }
  // checked on the defaults and on a set with every parameter changed
  const info = variationInfo(x.name);
  const set = info ? Object.fromEntries(info.params.map((p, i) => [p.name, +(p.value + (i % 2 ? -0.35 : 0.45)).toFixed(4)])) : {};
  const txt = `// ${x.name}: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: ${JSON.stringify(set)}
${c.trim()}
${x.fn && x.fn.trim() ? '// helpers\n' + x.fn.trim() + '\n' : ''}`;
  fs.writeFileSync(path.join(out, x.name + '.cu'), txt);
  n++;
}
console.log('wrote', n, 'snippets to', out);
