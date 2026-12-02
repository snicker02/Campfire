// make_gpu_mesh.mjs — GPU snippets for JWildfire's mesh variations (AbstractOBJMeshWFFunc.transform: a random entry of
// the mesh's area-weighted face list, a uniform point in that triangle, the face's colour if it has one), written to
// tools/gpu_manual:
//
//   node tools/jwf_more/make_gpu_mesh.mjs
//
// The mesh is the variation's table (engine/gpu/gputables.js meshTable: header, run ends, faces, colours, vertices).
// JWildfire draws random(N) over the repeated list; the table keeps one entry per face with its run end, and a binary
// search finds the face whose run holds the drawn entry, as Campfire's SimpleMesh.getFace does. gpu_build.mjs checks
// each against the CPU version.
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(here, '../gpu_manual');
const V = {
  obj_mesh_wf: { java: 'OBJMeshWFFunc.java', sets: [{ scale_x: 1.7, offset_y: 0.4, scale_z: -0.6 }] },
  obj_mesh_primitive_wf: { java: 'OBJMeshPrimitiveWFFunc.java', sets: [{ primitive: 5 }, { primitive: 8, scale_y: 2.5, offset_z: 0.3 }, { primitive: 4, subdiv_level: 1 }] },
  terrain3D: { java: 'FracTerrain3DFunc.java; with dc 1 the colour is fmod(y, 1) of the result', sets: [{ dc: 0 }, { seed: 42, roughness: 0.8 }], tail: 'if (__terrain3D_dc == 1.0) __pal = fmodf(__py, 1.0);' },
  lsystem3D_js: { java: 'LSystem3DWFFunc.java; colour modes 1 and 2 give faces a gradient index or an RGB colour', sets: [{ presetId: 3 }, { presetId: 3, color_mode: 1 }, { presetId: 3, color_mode: 2 }, { presetId: 12, color_mode: 2 }] },
  knots3D: { java: 'Knots3DFunc.java', sets: [{ presetId: 2 }, { presetId: 15 }] },
  sattractor3D: { java: 'Strange3DFunc.java', sets: [{ presetId: 4 }, { presetId: 0 }] },
};
for (const [n, o] of Object.entries(V)) {
  const txt = `// ${n} (${o.java}): AbstractOBJMeshWFFunc.transform on the mesh init() builds, which is the variation's
// table (engine/gpu/gputables.js meshTable). Written by tools/jwf_more/make_gpu_mesh.mjs.
// table
${o.sets.map(s => '// set: ' + JSON.stringify(s)).join('\n')}
float mw_n = TABLE(0);
int mw_u = TABLEI(1);
int mw_hc = TABLEI(3);
if (mw_u > 0) {
  float mw_e = floor(RANDFLOAT() * mw_n);
  int mw_lo = 0, mw_hi = mw_u - 1;
  for (int mw_it = 0; mw_it < 32; mw_it++) {
    if (mw_lo >= mw_hi) break;
    int mw_mid = (mw_lo + mw_hi) / 2;
    if (TABLE(8 + mw_mid) > mw_e) mw_hi = mw_mid; else mw_lo = mw_mid + 1;
  }
  int mw_fb = 8 + mw_u + 3 * mw_lo;
  int mw_vb = 8 + (mw_hc > 0 ? 8 : 4) * mw_u;
  int mw_i1 = mw_vb + 3 * TABLEI(mw_fb), mw_i2 = mw_vb + 3 * TABLEI(mw_fb + 1), mw_i3 = mw_vb + 3 * TABLEI(mw_fb + 2);
  float mw_x1 = TABLE(mw_i1) * __${n}_scale_x + __${n}_offset_x, mw_y1 = TABLE(mw_i1 + 1) * __${n}_scale_y + __${n}_offset_y, mw_z1 = TABLE(mw_i1 + 2) * __${n}_scale_z + __${n}_offset_z;
  float mw_x2 = TABLE(mw_i2) * __${n}_scale_x + __${n}_offset_x, mw_y2 = TABLE(mw_i2 + 1) * __${n}_scale_y + __${n}_offset_y, mw_z2 = TABLE(mw_i2 + 2) * __${n}_scale_z + __${n}_offset_z;
  float mw_x3 = TABLE(mw_i3) * __${n}_scale_x + __${n}_offset_x, mw_y3 = TABLE(mw_i3 + 1) * __${n}_scale_y + __${n}_offset_y, mw_z3 = TABLE(mw_i3 + 2) * __${n}_scale_z + __${n}_offset_z;
  float mw_sr1 = sqrtf(RANDFLOAT());
  float mw_r2 = RANDFLOAT();
  float mw_a = 1.0 - mw_sr1, mw_b = mw_sr1 * (1.0 - mw_r2), mw_c = mw_r2 * mw_sr1;
  __px += __${n} * (mw_a * mw_x1 + mw_b * mw_x2 + mw_c * mw_x3);
  __py += __${n} * (mw_a * mw_y1 + mw_b * mw_y2 + mw_c * mw_y3);
  __pz += __${n} * (mw_a * mw_z1 + mw_b * mw_z2 + mw_c * mw_z3);
  if (mw_hc > 0) {
    int mw_cb = 8 + 4 * mw_u + 4 * mw_lo;
    int mw_cm = TABLEI(mw_cb);
    if (mw_cm == 2) {
      __useRgb = true;
      __colorR = (TABLE(mw_cb + 1) + 0.5) / 256.0;
      __colorG = (TABLE(mw_cb + 2) + 0.5) / 256.0;
      __colorB = (TABLE(mw_cb + 3) + 0.5) / 256.0;
    } else if (mw_cm == 1) __pal = TABLE(mw_cb + 1);
  }
}
${o.tail || ''}`.replace(/\n+$/, '\n');
  fs.writeFileSync(path.join(out, n + '.cu'), txt);
}
console.log('wrote', Object.keys(V).length);
