// metaballs3d_wf (plot/Metaballs3DWFFunc.java): up to max_iter random points in the box until one is inside the
// metaballs' field (sum of r0^2 / d^2, negative influences subtracting, above mb_sharpness); hidden when none is. The
// box and the metaballs init() places from its seeded generator are the variation's table (engine/gpu/gputables.js
// metaballsTable: xmin dx ymin dy zmin dz, count, colour map active, then x y z influence each). The colour-map
// colour modes with a colour map loaded stay on the CPU (glslgen.js CPU_ONLY_WHEN).
// table
// set: {"color_mode":3}
// set: {"color_mode":5,"mb_mode":1,"mb_count":20}
// set: {"color_mode":7,"mb_mode":2,"mb_negative":0.4}
// set: {"color_mode":0,"direct_color":0,"max_iter":40}
float mb_xmin = TABLE(0), mb_dx = TABLE(1), mb_ymin = TABLE(2), mb_dy = TABLE(3), mb_zmin = TABLE(4), mb_dz = TABLE(5);
int mb_n = TABLEI(6);
int mb_iter = (int)__metaballs3d_wf_max_iter;
__doHide = true;
float mb_x = 0.0, mb_y = 0.0, mb_z = 0.0;
for (int mb_i = 0; mb_i < mb_iter; mb_i++) {
  mb_x = mb_xmin + RANDFLOAT() * mb_dx;
  mb_y = mb_ymin + RANDFLOAT() * mb_dy;
  mb_z = mb_zmin + RANDFLOAT() * mb_dz;
  float mb_f = 0.0;
  for (int mb_k = 0; mb_k < mb_n; mb_k++) {
    int mb_b = 8 + 4 * mb_k;
    float mb_ddx = mb_x - TABLE(mb_b), mb_ddy = mb_y - TABLE(mb_b + 1), mb_ddz = mb_z - TABLE(mb_b + 2);
    float mb_r0 = TABLE(mb_b + 3);
    float mb_q = mb_r0 * mb_r0 / (mb_ddx * mb_ddx + mb_ddy * mb_ddy + mb_ddz * mb_ddz);
    if (mb_r0 < 0.0) mb_f -= mb_q; else mb_f += mb_q;
  }
  if (mb_f > __metaballs3d_wf_mb_sharpness) {
    __px += __metaballs3d_wf * mb_x;
    __py += __metaballs3d_wf * mb_y;
    __pz += __metaballs3d_wf * mb_z;
    __doHide = false;
    break;
  }
}
if (!__doHide && __metaballs3d_wf_direct_color > 0.0) {
  int mb_cm = (int)__metaballs3d_wf_color_mode;
  float mb_u = (mb_x - mb_xmin) / mb_dx, mb_v = (mb_y - mb_ymin) / mb_dy, mb_w = (mb_z - mb_zmin) / mb_dz;
  if (mb_cm == 3) __pal = mb_u;
  else if (mb_cm == 4) __pal = mb_v;
  else if (mb_cm == 5) __pal = mb_w;
  else if (mb_cm == 6) __pal = mb_u * mb_v;
  else if (mb_cm == 7) __pal = mb_v * mb_w;
  else if (mb_cm == 8) __pal = mb_w * mb_u;
  else if (mb_cm < 0 || mb_cm > 2) __pal = mb_u * mb_v * mb_w;
  if (__pal < 0.0) __pal = 0.0;
  else if (__pal > 1.0) __pal = 1.0;
}
