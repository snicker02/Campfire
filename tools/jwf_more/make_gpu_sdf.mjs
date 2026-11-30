// make_gpu_sdf.mjs — GPU snippets for JWildfire's 3D signed-distance shapes (box3D, torus3D, ...), written to
// tools/gpu_manual from JWildfire's own GPU code (a GpuDump of the classes):
//
//   node tools/jwf_more/make_gpu_sdf.mjs gpu_dump.jsonl
//
// JWildfire's GPU code for these makes one random try and assigns the point (__px = ...), while its Java tries up
// to 50 random points inside the box and adds (pVarTP.x += ...), hiding the point only when all 50 miss. The
// snippets here are JWildfire's GPU code with the Java's loop and accumulation; gpu_build.mjs validates them.
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(here, '../gpu_manual');
const NAMES = ['bbox3D', 'box3D', 'cappedcone3D', 'cappedtorus3D', 'cylinder3D', 'ellipsoid3D', 'hexprism3D', 'octahedron3D', 'octogonprism3D',
  'ocappedcone3D', 'ocylinder3D', 'oroundcone3D', 'pyramid3D', 'rhombus3D', 'rbox3D', 'solidangle3D', 'torus3D', 'triprism3D'];
const dump = new Map(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(x => x.name).map(x => [x.name, x]));
for (const n of NAMES) {
  const x = dump.get(n);
  if (!x || !x.code) { console.log('no GPU code:', n); continue; }
  let c = x.code.replace(/\r/g, '');
  if (!/__doHide\s*=\s*true;/.test(c) || !/__doHide\s*=\s*false;/.test(c)) { console.log('unexpected form:', n); continue; }
  c = c.replace(/__doHide\s*=\s*true;/, '').replace(/__doHide\s*=\s*false;/, '__doHide = false; sdf_hit = 1;').replace(/__p([xyz])\s*=(?!=)/g, '__p$1 +=');
  const body = c.trim();
  const txt = `// ${n}: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    ${body}
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
${(x.fn || '').trim()}
`;
  fs.writeFileSync(path.join(out, n + '.cu'), txt);
}
console.log('wrote', NAMES.length, 'snippets to', out);
