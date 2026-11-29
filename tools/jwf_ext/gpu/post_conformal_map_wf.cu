{
  float pcm_r1 = RANDFLOAT(), pcm_r2 = RANDFLOAT(), pcm_r3 = RANDFLOAT();
  int pcm_type = lroundf(__post_conformal_map_wf_type);
  int pcm_even = __post_conformal_map_wf_even > 0.5f;
  float pcm_s = __post_conformal_map_wf_scale;
  float pcm_rot = __post_conformal_map_wf_rotation * PI / 180.0f;
  float pcm_cr = cosf(pcm_rot), pcm_sr = sinf(pcm_rot);
  float pcm_dx = __px - __post_conformal_map_wf_centre_x, pcm_dy = __py - __post_conformal_map_wf_centre_y;
  float pcm_zx = pcm_dx / pcm_s, pcm_zy = pcm_dy / pcm_s;
  float pcm_wx = pcm_zx, pcm_wy = pcm_zy;
  float pcm_lj = 0.0f;
  int pcm_keep = 1;
  if (pcm_type == 1) {
    float pcm_r = sqrtf(pcm_dx * pcm_dx + pcm_dy * pcm_dy);
    if (pcm_r < 1.0e-30f || (__post_conformal_map_wf_cut > 0.5f && (pcm_r < __post_conformal_map_wf_r0 || pcm_r >= __post_conformal_map_wf_r1))) { pcm_keep = 0; pcm_r = 1.0f; }
    float pcm_zr = logf(pcm_r / pcm_s) + __post_conformal_map_wf_zoom * __post_conformal_map_wf_log_ratio, pcm_zi = atan2f(pcm_dy, pcm_dx);
    pcm_lj = 2.0f * (__post_conformal_map_wf_beta_re - 1.0f) * pcm_zr - 2.0f * __post_conformal_map_wf_beta_im * pcm_zi;
    float pcm_j = floorf(log1pf(pcm_r1 * __post_conformal_map_wf_qn1) / __post_conformal_map_wf_log_q);
    if (pcm_j > __post_conformal_map_wf_levels - 1.0f) pcm_j = __post_conformal_map_wf_levels - 1.0f;
    pcm_zr += (__post_conformal_map_wf_kmin + pcm_j) * __post_conformal_map_wf_log_ratio;
    float pcm_ar = __post_conformal_map_wf_beta_re * pcm_zr - __post_conformal_map_wf_beta_im * pcm_zi, pcm_ai = __post_conformal_map_wf_beta_re * pcm_zi + __post_conformal_map_wf_beta_im * pcm_zr;
    if (pcm_ar > 80.0f) { pcm_keep = 0; pcm_ar = 0.0f; }
    float pcm_e = expf(pcm_ar);
    pcm_wx = pcm_e * cosf(pcm_ai); pcm_wy = pcm_e * sinf(pcm_ai);
  }
  else if (pcm_type == 2) {
    float pcm_q = pcm_zx * pcm_zx + pcm_zy * pcm_zy;
    if (pcm_q < 1.0e-30f) { pcm_keep = 0; pcm_q = 1.0f; }
    pcm_lj = -logf(pcm_q);
    float pcm_m = __post_conformal_map_wf_mmin + floorf(pcm_r2 * __post_conformal_map_wf_bands);
    if (pcm_m > __post_conformal_map_wf_mmin + __post_conformal_map_wf_bands - 1.0f) pcm_m = __post_conformal_map_wf_mmin + __post_conformal_map_wf_bands - 1.0f;
    pcm_wx = 0.5f * logf(pcm_q); pcm_wy = atan2f(pcm_zy, pcm_zx) + 2.0f * PI * pcm_m;
  }
  else if (pcm_type == 3) {
    if (pcm_zx > 80.0f) { pcm_keep = 0; pcm_zx = 0.0f; }
    pcm_lj = 2.0f * pcm_zx;
    float pcm_e = expf(pcm_zx);
    pcm_wx = pcm_e * cosf(pcm_zy); pcm_wy = pcm_e * sinf(pcm_zy);
  }
  else if (pcm_type == 4) {
    float pcm_pr = __post_conformal_map_wf_pole_x, pcm_pi = __post_conformal_map_wf_pole_y;
    float pcm_b2 = pcm_pr * pcm_pr + pcm_pi * pcm_pi;
    if (pcm_b2 >= 1.0e-18f) {
      float pcm_nr = pcm_pr * pcm_zx - pcm_pi * pcm_zy, pcm_ni = pcm_pr * pcm_zy + pcm_pi * pcm_zx;
      float pcm_dr = pcm_pr - pcm_zx, pcm_di = pcm_pi - pcm_zy;
      float pcm_dd = pcm_dr * pcm_dr + pcm_di * pcm_di;
      if (pcm_dd < 1.0e-30f) { pcm_keep = 0; pcm_dd = 1.0f; }
      pcm_lj = 2.0f * logf(pcm_b2) - 2.0f * logf(pcm_dd);
      pcm_wx = (pcm_nr * pcm_dr + pcm_ni * pcm_di) / pcm_dd; pcm_wy = (pcm_ni * pcm_dr - pcm_nr * pcm_di) / pcm_dd;
    }
  }
  else if (pcm_type == 5) {
    float pcm_q = pcm_zx * pcm_zx + pcm_zy * pcm_zy;
    if (pcm_q < 1.0e-30f) { pcm_keep = 0; pcm_q = 1.0f; }
    pcm_lj = -2.0f * logf(pcm_q);
    pcm_wx = pcm_zx / pcm_q; pcm_wy = pcm_zy / pcm_q;
  }
  if (pcm_even) {
    float pcm_lp = pcm_lj - __post_conformal_map_wf_log_accept_max;
    if (pcm_lp < 0.0f && !(pcm_r3 < expf(pcm_lp))) pcm_keep = 0;
  }
  if (pcm_keep) {
    __px = __post_conformal_map_wf_centre_x + pcm_s * (pcm_cr * pcm_wx - pcm_sr * pcm_wy);
    __py = __post_conformal_map_wf_centre_y + pcm_s * (pcm_sr * pcm_wx + pcm_cr * pcm_wy);
  }
  else {
    __px = 1.0e9f;
    __py = 1.0e9f;
  }
}
