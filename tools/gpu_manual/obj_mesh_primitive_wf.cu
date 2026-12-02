// obj_mesh_primitive_wf (OBJMeshPrimitiveWFFunc.java): AbstractOBJMeshWFFunc.transform on the mesh init() builds, which is the variation's
// table (engine/gpu/gputables.js meshTable). Written by tools/jwf_more/make_gpu_mesh.mjs.
// table
// set: {"primitive":5}
// set: {"primitive":8,"scale_y":2.5,"offset_z":0.3}
// set: {"primitive":4,"subdiv_level":1}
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
  float mw_x1 = TABLE(mw_i1) * __obj_mesh_primitive_wf_scale_x + __obj_mesh_primitive_wf_offset_x, mw_y1 = TABLE(mw_i1 + 1) * __obj_mesh_primitive_wf_scale_y + __obj_mesh_primitive_wf_offset_y, mw_z1 = TABLE(mw_i1 + 2) * __obj_mesh_primitive_wf_scale_z + __obj_mesh_primitive_wf_offset_z;
  float mw_x2 = TABLE(mw_i2) * __obj_mesh_primitive_wf_scale_x + __obj_mesh_primitive_wf_offset_x, mw_y2 = TABLE(mw_i2 + 1) * __obj_mesh_primitive_wf_scale_y + __obj_mesh_primitive_wf_offset_y, mw_z2 = TABLE(mw_i2 + 2) * __obj_mesh_primitive_wf_scale_z + __obj_mesh_primitive_wf_offset_z;
  float mw_x3 = TABLE(mw_i3) * __obj_mesh_primitive_wf_scale_x + __obj_mesh_primitive_wf_offset_x, mw_y3 = TABLE(mw_i3 + 1) * __obj_mesh_primitive_wf_scale_y + __obj_mesh_primitive_wf_offset_y, mw_z3 = TABLE(mw_i3 + 2) * __obj_mesh_primitive_wf_scale_z + __obj_mesh_primitive_wf_offset_z;
  float mw_sr1 = sqrtf(RANDFLOAT());
  float mw_r2 = RANDFLOAT();
  float mw_a = 1.0 - mw_sr1, mw_b = mw_sr1 * (1.0 - mw_r2), mw_c = mw_r2 * mw_sr1;
  __px += __obj_mesh_primitive_wf * (mw_a * mw_x1 + mw_b * mw_x2 + mw_c * mw_x3);
  __py += __obj_mesh_primitive_wf * (mw_a * mw_y1 + mw_b * mw_y2 + mw_c * mw_y3);
  __pz += __obj_mesh_primitive_wf * (mw_a * mw_z1 + mw_b * mw_z2 + mw_c * mw_z3);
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
