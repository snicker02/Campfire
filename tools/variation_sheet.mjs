// variation_sheet.mjs — Brad's JWildfire variations workbook (assets/sheets/JwildfireVariations*.ods, sheet "JWildfire
// Variations") as assets/sheets/variations.json, for the "?" panel next to Variations in the app.
//   node tools/variation_sheet.mjs assets/sheets/JwildfireVariations32.ods
// Each row: [label in the sheet, Campfire's name for it ('' if none), author, JWildfire GPU, 3D, FX, Campfire,
// version, variables (continuation rows merged)]. No dependencies: the .ods is read with a small zip reader.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { variationNames } from '../engine/variations/registry.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = process.argv[2] || path.join(root, 'assets/sheets/JwildfireVariations32.ods');

// the zip's central directory -> content.xml
function unzip(buf, want) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    if (name === want) {
      const ds = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
      const data = buf.subarray(ds, ds + csize);
      return (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('no ' + want);
}
const xml = unzip(fs.readFileSync(file), 'content.xml');
const ti = xml.search(/<table:table table:name="JWildfire[ _]Variations"/);
if (ti < 0) throw new Error('no "JWildfire Variations" sheet');
const table = xml.slice(ti, xml.indexOf('</table:table>', ti));
const dec = (s) => s.replace(/<text:s(?: text:c="(\d+)")?\/>/g, (m, c) => ' '.repeat(+c || 1)).replace(/<text:tab\/>/g, '\t').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const rows = [];
for (const rm of table.matchAll(/<table:table-row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-row>)/g)) {
  const rep = +((rm[1].match(/table:number-rows-repeated="(\d+)"/) || [])[1] || 1);
  const cells = [];
  for (const cm of (rm[2] || '').matchAll(/<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g)) {
    const cr = Math.min(64, +((cm[1].match(/table:number-columns-repeated="(\d+)"/) || [])[1] || 1));
    const val = cm[1].match(/office:value="([^"]*)"/);
    const txt = val ? val[1] : [...(cm[2] || '').matchAll(/<text:p\b[^>]*>([\s\S]*?)<\/text:p>|<text:p\b[^>]*\/>/g)].map(p => dec(p[1] || '')).join('\n').trim();
    for (let k = 0; k < cr && cells.length < 40; k++) cells.push(txt);
  }
  for (let k = 0; k < Math.min(rep, 2); k++) rows.push(cells);
  if (rows.length > 5000) break;
}
const head = rows[0].map(s => s.trim());
const col = (h) => head.indexOf(h);
const C = { name: 0, author: col('Author'), gpu: col('GPU'), d3: col('3D'), fx: col('FX'), cf: col('Campfire'), ver: col('Version #'), nv: col('#Variables'), v1: col('Variable1') };
if (Object.values(C).some(i => i < 0)) throw new Error('unexpected columns: ' + head.join(', '));
// the sheet's labels -> Campfire's names: case and a "(note)" / "=note" ignored, plus the labels that differ
const ALIAS = { fract_salemander_wf: 'fract_salamander_wf', cut_circledesign: 'cut_circdes', dc_mandelbrot: 'dc_mandbrot', dc_mobiuslog: 'dc_moebiuslog', glsl_circlesblur: 'glsl_circlesblue', collidiscope: 'collideoscope', curlicue: 'curliecue', curlicue2: 'curliecue2', obj_mesh_primitives: 'obj_mesh_primitive_wf', brush_strokes_wf: 'brush_stroke_wf', post_brush_strokes_wf: 'post_brush_stroke_wf', foci3d: 'foci_3d', iconattractor: 'iconattractor_js', crop_mandelbrot3d: 'post_mandelbox3d_crop', crop_mandelbulb3d: 'post_mandelbulb3d_crop', glsl_mandelbox3d: 'glsl_mandelbox2d', glynnspirograph3d: 'glynnspiro', maurerrose: 'maurer_rose', mobius3d_withinverse: 'mobius3d_with_inverse', octagonprism3d: 'octogonprism3d', orientedcappedcone3d: 'ocappedcone3d', orientedcylinder3d: 'ocylinder3d', orientedroundcone3d: 'oroundcone3d', polarplot2d: 'polarplot2d_wf', polarplot3d: 'polarplot3d_wf', post_csymmetry: 'post_c_symmetry', post_cvar: 'post_c_var', post_ztranslate: 'post_ztranslate_wf', pre_boarder2: 'pre_boarders2', pre_csymmetry: 'pre_c_symmetry', pre_cvar: 'pre_c_var', pre_waves3d_wf: 'pre_wave3d_wf', primatives_wf: 'primitives_wf', roundbox3d: 'rbox3d', svenson_js: 'svensson_js' };
for (let k = 1; k <= 7; k++) ALIAS['sym_bandg' + k] = 'sym_bg' + k;
for (let k = 1; k <= 17; k++) ALIAS['sym_netg' + k] = 'sym_ng' + k;
const campfire = new Map(variationNames().map(n => [n.toLowerCase(), n]));
const norm = (s) => { const k = s.trim().split(/\s*[(=]/)[0].trim().toLowerCase(); return ALIAS[k] || k; };
const out = [];
let total = null;
for (let r = 1; r < rows.length; r++) {
  const c = rows[r], g = (i) => (c[i] || '').trim();
  if (/^Totals:/.test(g(0))) { total = r; break; }
  if (!g(0)) continue;
  const vars = c.slice(C.v1, C.v1 + 27).map(s => s.trim()).filter(Boolean);
  // a continuation row (more variables): no author, version or count
  if (out.length && !g(C.author) && !g(C.ver) && !g(C.nv)) { out[out.length - 1][8].push(...vars); continue; }
  const num = (s) => (s && !isNaN(+s) ? String(+(+s).toFixed(4)) : s);
  out.push([g(0), campfire.get(norm(g(0))) || '', g(C.author), g(C.gpu), g(C.d3), g(C.fx), g(C.cf), num(g(C.ver)), vars]);
}
if (total === null) throw new Error('no Totals row');
// a label seen twice (the sheet lists some variations twice): only the first is linked to Campfire's variation
const seen = new Set();
for (const o of out) { if (o[1] && seen.has(o[1])) o[1] = ''; else if (o[1]) seen.add(o[1]); }
const json = { file: path.basename(file), columns: ['Name', 'Campfire name', 'Author', 'GPU', '3D', 'FX', 'Campfire', 'Version #', 'Variables'], rows: out };
fs.writeFileSync(path.join(root, 'assets/sheets/variations.json'), JSON.stringify(json));
console.log(out.length, 'variations;', out.filter(o => o[1]).length, 'linked to Campfire');
