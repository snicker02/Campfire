// space_group (Brad Stefanov): written for Campfire from SpaceGroupFunc.java (v1.0), all four modes.
// table: the CPU instance's build() output (engine/gpu/gputables.js): rot m mi u ui at 0..44, nOps 45, nRep 46,
// idRep 47, reference 48..50, na nb nc la lb lc 51..56, mode 57; operations from 64 (W 9, w 3, class), 13 each;
// then the representatives (A 9, b 3), 12 each
// table
// set: {"group": 1, "mode": 0}
// set: {"group": 14, "mode": 1, "direct_color": 1, "angle": 75, "b_ratio": 1.3}
// set: {"group": 62, "mode": 0, "direct_color": 2, "cells_a": 2, "cells_b": 4, "cells_c": 1}
// set: {"group": 166, "mode": 1, "direct_color": 3, "c_ratio": 1.7, "rot_z": 30}
// set: {"group": 225, "mode": 2, "direct_color": 1}
// set: {"group": 194, "mode": 2, "direct_color": 3, "ref_a": 0.2, "ref_b": 0.05, "ref_c": 0.11}
// set: {"group": 227, "mode": 3, "direct_color": 1, "gap": 0.1}
// set: {"group": 141, "mode": 3, "direct_color": 2, "rot_x": 20, "rot_y": -35, "scale": 0.7, "off_x": 0.2, "off_z": -0.1}
// set: {"group": 230, "mode": 0, "direct_color": 3, "dc_blend": 0.5}
// set: {"group": 2, "mode": 2, "angle": 60, "b_ratio": 0.7, "c_ratio": 1.4}
int sg_nops = TABLEI(45);
int sg_nrep = TABLEI(46);
int sg_id = TABLEI(47);
float sg_rx = TABLE(48), sg_ry = TABLE(49), sg_rz = TABLE(50);
int sg_mode = TABLEI(57);
float sg_px = __x, sg_py = __y, sg_pz = __z;
// into the crystal frame: u = R^T p
float sg_ux = TABLE(0) * sg_px + TABLE(3) * sg_py + TABLE(6) * sg_pz;
float sg_uy = TABLE(1) * sg_px + TABLE(4) * sg_py + TABLE(7) * sg_pz;
float sg_uz = TABLE(2) * sg_px + TABLE(5) * sg_py + TABLE(8) * sg_pz;
float sg_qx = sg_ux, sg_qy = sg_uy, sg_qz = sg_uz;
int sg_cls = sg_id;
int sg_hide = 0;
int sg_rb = 64 + 13 * sg_nops;
float sg_scale2 = TABLE(27) * TABLE(27) + TABLE(30) * TABLE(30) + TABLE(33) * TABLE(33);
if (sg_mode == 2) {
  // fold: the copy nearest to the reference point
  float best = (sg_ux - sg_rx) * (sg_ux - sg_rx) + (sg_uy - sg_ry) * (sg_uy - sg_ry) + (sg_uz - sg_rz) * (sg_uz - sg_rz);
  float tol = 1.0e-12f * sg_scale2;
  for (int j = 0; j < sg_nrep; j++) {
    int o = sg_rb + 12 * j;
    float cx = TABLE(o) * sg_ux + TABLE(o + 1) * sg_uy + TABLE(o + 2) * sg_uz + TABLE(o + 9);
    float cy = TABLE(o + 3) * sg_ux + TABLE(o + 4) * sg_uy + TABLE(o + 5) * sg_uz + TABLE(o + 10);
    float cz = TABLE(o + 6) * sg_ux + TABLE(o + 7) * sg_uy + TABLE(o + 8) * sg_uz + TABLE(o + 11);
    float dx = sg_rx - cx, dy = sg_ry - cy, dz = sg_rz - cz;
    float t1 = rintf(TABLE(36) * dx + TABLE(37) * dy + TABLE(38) * dz);
    float t2 = rintf(TABLE(39) * dx + TABLE(40) * dy + TABLE(41) * dz);
    float t3 = rintf(TABLE(42) * dx + TABLE(43) * dy + TABLE(44) * dz);
    for (int i1 = -1; i1 <= 1; i1++) {
      for (int i2 = -1; i2 <= 1; i2++) {
        for (int i3 = -1; i3 <= 1; i3++) {
          float a1 = t1 + (float) i1, a2 = t2 + (float) i2, a3 = t3 + (float) i3;
          float ex = cx + TABLE(27) * a1 + TABLE(28) * a2 + TABLE(29) * a3;
          float ey = cy + TABLE(30) * a1 + TABLE(31) * a2 + TABLE(32) * a3;
          float ez = cz + TABLE(33) * a1 + TABLE(34) * a2 + TABLE(35) * a3;
          float fx = ex - sg_rx, fy = ey - sg_ry, fz = ez - sg_rz;
          float d2 = fx * fx + fy * fy + fz * fz;
          if (d2 < best - tol) { best = d2; sg_qx = ex; sg_qy = ey; sg_qz = ez; sg_cls = j; }
        }
      }
    }
  }
} else {
  if (sg_mode == 3) {
    // cut: hide points outside the Dirichlet cell of the reference
    float dx0 = sg_ux - sg_rx, dy0 = sg_uy - sg_ry, dz0 = sg_uz - sg_rz;
    float d0 = dx0 * dx0 + dy0 * dy0 + dz0 * dz0;
    float g = fmaxf(0.f, __space_group_gap);
    for (int j = 0; j < sg_nrep && sg_hide == 0; j++) {
      int o = sg_rb + 12 * j;
      float cx = TABLE(o) * sg_ux + TABLE(o + 1) * sg_uy + TABLE(o + 2) * sg_uz + TABLE(o + 9);
      float cy = TABLE(o + 3) * sg_ux + TABLE(o + 4) * sg_uy + TABLE(o + 5) * sg_uz + TABLE(o + 10);
      float cz = TABLE(o + 6) * sg_ux + TABLE(o + 7) * sg_uy + TABLE(o + 8) * sg_uz + TABLE(o + 11);
      float sx = TABLE(o) * sg_rx + TABLE(o + 1) * sg_ry + TABLE(o + 2) * sg_rz + TABLE(o + 9);
      float sy = TABLE(o + 3) * sg_rx + TABLE(o + 4) * sg_ry + TABLE(o + 5) * sg_rz + TABLE(o + 10);
      float sz = TABLE(o + 6) * sg_rx + TABLE(o + 7) * sg_ry + TABLE(o + 8) * sg_rz + TABLE(o + 11);
      float dx = sg_rx - cx, dy = sg_ry - cy, dz = sg_rz - cz;
      float t1 = rintf(TABLE(36) * dx + TABLE(37) * dy + TABLE(38) * dz);
      float t2 = rintf(TABLE(39) * dx + TABLE(40) * dy + TABLE(41) * dz);
      float t3 = rintf(TABLE(42) * dx + TABLE(43) * dy + TABLE(44) * dz);
      for (int i1 = -1; i1 <= 1; i1++) {
        for (int i2 = -1; i2 <= 1; i2++) {
          for (int i3 = -1; i3 <= 1; i3++) {
            float a1 = t1 + (float) i1, a2 = t2 + (float) i2, a3 = t3 + (float) i3;
            float tx = TABLE(27) * a1 + TABLE(28) * a2 + TABLE(29) * a3;
            float ty = TABLE(30) * a1 + TABLE(31) * a2 + TABLE(32) * a3;
            float tz = TABLE(33) * a1 + TABLE(34) * a2 + TABLE(35) * a3;
            float qx = sx + tx - sg_rx, qy = sy + ty - sg_ry, qz = sz + tz - sg_rz;
            float q2 = qx * qx + qy * qy + qz * qz;
            if (q2 < 1.0e-9f * sg_scale2) continue;
            float fx = cx + tx - sg_rx, fy = cy + ty - sg_ry, fz = cz + tz - sg_rz;
            float diff = fx * fx + fy * fy + fz * fz - d0;
            if (diff < -1.0e-6f * sg_scale2 || (g > 0.f && diff < g * sqrtf(q2))) sg_hide = 1;
          }
        }
      }
    }
  }
  if (sg_hide == 0) {
    // copy (and crystal): a random operation in a random cell of the block
    float f1 = TABLE(18) * sg_ux + TABLE(19) * sg_uy + TABLE(20) * sg_uz;
    float f2 = TABLE(21) * sg_ux + TABLE(22) * sg_uy + TABLE(23) * sg_uz;
    float f3 = TABLE(24) * sg_ux + TABLE(25) * sg_uy + TABLE(26) * sg_uz;
    int k = (int) (RANDFLOAT() * (float) sg_nops);
    if (k >= sg_nops) k = sg_nops - 1;
    int o = 64 + 13 * k;
    float g1 = TABLE(o) * f1 + TABLE(o + 1) * f2 + TABLE(o + 2) * f3 + TABLE(o + 9);
    float g2 = TABLE(o + 3) * f1 + TABLE(o + 4) * f2 + TABLE(o + 5) * f3 + TABLE(o + 10);
    float g3 = TABLE(o + 6) * f1 + TABLE(o + 7) * f2 + TABLE(o + 8) * f3 + TABLE(o + 11);
    int na = TABLEI(51), nb = TABLEI(52), nc = TABLEI(53);
    g1 += TABLE(54) + (float) min(na - 1, (int) (RANDFLOAT() * (float) na));
    g2 += TABLE(55) + (float) min(nb - 1, (int) (RANDFLOAT() * (float) nb));
    g3 += TABLE(56) + (float) min(nc - 1, (int) (RANDFLOAT() * (float) nc));
    if (sg_mode == 1) {
      g1 = g1 - (float) na * floorf((g1 + 0.5f * (float) na) / (float) na);
      g2 = g2 - (float) nb * floorf((g2 + 0.5f * (float) nb) / (float) nb);
      g3 = g3 - (float) nc * floorf((g3 + 0.5f * (float) nc) / (float) nc);
    }
    sg_qx = TABLE(9) * g1 + TABLE(10) * g2 + TABLE(11) * g3;
    sg_qy = TABLE(12) * g1 + TABLE(13) * g2 + TABLE(14) * g3;
    sg_qz = TABLE(15) * g1 + TABLE(16) * g2 + TABLE(17) * g3;
    sg_cls = TABLEI(o + 12);
  }
}
// back to the world, scale and offset
float sg_s = __space_group_scale;
float sg_ox = sg_s * (TABLE(0) * sg_qx + TABLE(1) * sg_qy + TABLE(2) * sg_qz) + __space_group_off_x;
float sg_oy = sg_s * (TABLE(3) * sg_qx + TABLE(4) * sg_qy + TABLE(5) * sg_qz) + __space_group_off_y;
float sg_oz = sg_s * (TABLE(6) * sg_qx + TABLE(7) * sg_qy + TABLE(8) * sg_qz) + __space_group_off_z;
__px += __space_group * sg_ox;
__py += __space_group * sg_oy;
__pz += __space_group * sg_oz;
if (sg_mode == 3) __doHide = (sg_hide == 1);
int sg_dc = (int) __space_group_direct_color;
if (sg_dc > 0 && sg_hide == 0) {
  float c;
  float opc = ((float) sg_cls + 0.5f) / (float) sg_nrep;
  if (sg_dc == 1) c = opc;
  else {
    int c1 = (int) floorf(TABLE(18) * sg_qx + TABLE(19) * sg_qy + TABLE(20) * sg_qz + 1.0e-6f);
    int c2 = (int) floorf(TABLE(21) * sg_qx + TABLE(22) * sg_qy + TABLE(23) * sg_qz + 1.0e-6f);
    int c3 = (int) floorf(TABLE(24) * sg_qx + TABLE(25) * sg_qy + TABLE(26) * sg_qz + 1.0e-6f);
    float h = jhash3(c1, c2, c3);
    if (sg_dc == 2) c = h;
    else { float w = opc + 0.61803398875f * h; c = w - floorf(w); }
  }
  float col = __pal + __space_group_dc_blend * (c - __pal);
  __pal = (col < 0.f) ? 0.f : ((col > 1.f) ? 1.f : col);
}
