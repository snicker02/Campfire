// objcheck.mjs — Campfire's OBJMeshUtil (tools/jwf_more/stub, translated into engine/variations/morevars.js) against
// JWildfire's with oobjloader (run.sh's output): the same meshes, vertex for vertex (float bits) and face for face.
//   node objcheck.mjs dump.jsonl <dirs with the .obj files (or .obj.gz, as assets/jwildfire/mesh has them)>...
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { EXTRA_CLASSES as C } from '../../../engine/variations/morevars.js';
const [dumpF, ...dirs] = process.argv.slice(2);
const want = fs.readFileSync(dumpF, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer);
const bits = (v) => { f32[0] = v; return v !== v ? 0x7fc00000 : i32[0]; };
const isUV = (v) => v instanceof C.VertexWithUV;
function summary(m) {
  let h = 17, nv = 0, maxV = -1;
  const n = m.getFaceCount();
  for (let i = 0; i < n; i++) { const f = m.getFace(i); maxV = Math.max(maxV, f.v1, f.v2, f.v3); }
  for (let i = 0; i <= maxV; i++) {
    const v = m.getVertex(i);
    for (const c of [v.x, v.y, v.z]) h = (Math.imul(31, h) + bits(c)) | 0;
    if (isUV(v)) { for (const c of [v.u, v.v]) h = (Math.imul(31, h) + bits(c)) | 0; h = (Math.imul(31, h) + 7) | 0; }
    nv++;
  }
  for (let i = 0; i < n; i++) { const f = m.getFace(i); for (const c of [f.v1, f.v2, f.v3]) h = (Math.imul(31, h) + c) | 0; }
  return { vertices: nv, faces: n, hash: h };
}
const find = (f) => { for (const d of dirs) for (const n of [f, f + '.gz']) { const p = path.join(d, n); if (fs.existsSync(p)) return p; } return null; };
let ok = 0, bad = 0;
for (const w of want) {
  const p = find(w.file);
  if (!p) { console.log('missing', w.file); bad++; continue; }
  const raw = fs.readFileSync(p), text = (p.endsWith('.gz') ? zlib.gunzipSync(raw) : raw).toString('latin1');
  let got;
  try { got = summary(C.OBJMeshUtil.loadAndSmoothMeshFromText(text, w.passes, w.level, 0.42, -0.45)); } catch (e) { got = { error: true }; }
  const same = w.error ? !!got.error : got.vertices === w.vertices && got.faces === w.faces && got.hash === w.hash;
  if (same) ok++; else { bad++; console.log('DIFF', w.file, w.level, JSON.stringify(w), JSON.stringify(got)); }
}
console.log(JSON.stringify({ meshes: want.length, same: ok, differ: bad }));
process.exit(bad ? 1 : 0);
