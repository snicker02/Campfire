// dla3d_wf (DLA3DWFFunc.java): a random point of the 3D diffusion-limited-aggregation cluster init() grows once,
// drawn as a node (a sphere shell around it) or as a junction (a ring around the segment to its parent), or on the
// segment when outer_blur_radius is 0. The cluster is the variation's table (engine/gpu/gputables.js dla3dTable: N,
// meshes loaded, then x y z relDepth parent-index each). JWildfire draws from the variation's own seeded generator
// and the GPU from the walker's, so they are compared by distribution. Node / junction meshes (OBJ files) stay on
// the CPU (glslgen.js CPU_ONLY_WHEN).
// table
// set: {"seed":42,"display_nodes":0}
// set: {"seed":42,"display_junctions":0}
// set: {"seed":7,"outer_blur_radius":0,"dc_color":0}
// set: {"seed":7,"outer_blur_radius":0.2,"inner_blur_radius":0.05,"max_iter":120}
int dl_n = TABLEI(0);
__doHide = true;
if (dl_n > 0) {
  int dl_i = (int)(RANDFLOAT() * (float)dl_n);
  if (dl_i >= dl_n) dl_i = dl_n - 1;
  float dl_rnd = RANDFLOAT();
  int dl_b = 2 + 5 * dl_i;
  float dl_px = TABLE(dl_b), dl_py = TABLE(dl_b + 1), dl_pz = TABLE(dl_b + 2), dl_pd = TABLE(dl_b + 3);
  int dl_par = TABLEI(dl_b + 4);
  bool dl_blur = __dla3d_wf_outer_blur_radius > 1.0e-8;
  int dl_has = 0;
  float dl_sx = 0.0, dl_sy = 0.0, dl_sz = 0.0, dl_sc = 0.0;
  // 0 none, 1 node shell (radius dl_rad, colour dl_nc), 2 junction ring
  int dl_kind = 0;
  float dl_rad = 0.0, dl_nc = 0.0, dl_minR = 0.0, dl_maxR = 0.0;
  float dl_qx = 0.0, dl_qy = 0.0, dl_qz = 0.0, dl_qd = 0.0;
  if (dl_par < 0) {
    if (__dla3d_wf_display_nodes > 0.0 && dl_blur) { dl_kind = 1; dl_rad = __dla3d_wf_inner_blur_radius * __dla3d_wf_junction_scale; dl_nc = 0.0; }
  } else {
    int dl_qb = 2 + 5 * dl_par;
    dl_qx = TABLE(dl_qb); dl_qy = TABLE(dl_qb + 1); dl_qz = TABLE(dl_qb + 2); dl_qd = TABLE(dl_qb + 3);
    if (dl_blur) {
      float dl_dR = __dla3d_wf_outer_blur_radius - __dla3d_wf_inner_blur_radius;
      dl_minR = __dla3d_wf_inner_blur_radius + dl_dR * dl_pd;
      dl_maxR = __dla3d_wf_inner_blur_radius + dl_dR * dl_qd;
      if (__dla3d_wf_display_junctions > 0.0 && __dla3d_wf_display_nodes > 0.0) {
        float dl_shape = RANDFLOAT();
        if (dl_shape < 0.333) { dl_kind = 1; dl_rad = dl_minR * __dla3d_wf_junction_scale; dl_nc = dl_pd; } else dl_kind = 2;
      } else if (__dla3d_wf_display_junctions > 0.0) dl_kind = 2;
      else if (__dla3d_wf_display_nodes > 0.0) { dl_kind = 1; dl_rad = dl_maxR * __dla3d_wf_junction_scale; dl_nc = dl_pd; }
    } else {
      dl_sx = dl_px + (dl_qx - dl_px) * dl_rnd;
      dl_sy = dl_py + (dl_qy - dl_py) * dl_rnd;
      dl_sz = dl_pz + (dl_qz - dl_pz) * dl_rnd;
      dl_sc = dl_pd + (dl_qd - dl_pd) * dl_rnd;
      dl_has = 1;
    }
  }
  if (dl_kind == 1) {
    float dl_phi = RANDFLOAT() * (M_PI + M_PI);
    float dl_theta = RANDFLOAT() * (M_PI + M_PI);
    dl_sx = dl_px + dl_rad * sinf(dl_theta) * cosf(dl_phi);
    dl_sy = dl_py + dl_rad * sinf(dl_theta) * sinf(dl_phi);
    dl_sz = dl_pz + dl_rad * cosf(dl_theta);
    dl_sc = dl_nc;
    dl_has = 1;
  } else if (dl_kind == 2) {
    float dl_r = dl_minR + (dl_maxR - dl_minR) * dl_rnd;
    dl_sc = dl_pd + (dl_qd - dl_pd) * dl_rnd;
    dl_sx = dl_px + (dl_qx - dl_px) * dl_rnd;
    dl_sy = dl_py + (dl_qy - dl_py) * dl_rnd;
    dl_sz = dl_pz + (dl_qz - dl_pz) * dl_rnd;
    float dl_ax = dl_qx - dl_px, dl_ay = dl_qy - dl_py, dl_az = dl_qz - dl_pz;
    for (int dl_k = 0; dl_k < 10; dl_k++) {
      float dl_bx = 0.5 - RANDFLOAT();
      float dl_by = 0.5 - RANDFLOAT();
      float dl_bz = 0.5 - RANDFLOAT();
      float dl_cx = dl_ay * dl_bz - dl_az * dl_by;
      float dl_cy = dl_az * dl_bx - dl_ax * dl_bz;
      float dl_cz = dl_ax * dl_by - dl_ay * dl_bx;
      float dl_cr = sqrtf(dl_cx * dl_cx + dl_cy * dl_cy + dl_cz * dl_cz);
      if (dl_cr > 0.001) {
        dl_sx += dl_cx / dl_cr * dl_r;
        dl_sy += dl_cy / dl_cr * dl_r;
        dl_sz += dl_cz / dl_cr * dl_r;
        break;
      }
    }
    dl_has = 1;
  }
  if (dl_has == 1) {
    __doHide = false;
    __px += __dla3d_wf * dl_sx;
    __py += __dla3d_wf * dl_sy;
    __pz += __dla3d_wf * dl_sz;
    if (__dla3d_wf_dc_color > 0.0) __pal = fmaxf(0.0, fminf(1.0, dl_sc));
  }
}
