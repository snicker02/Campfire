{
  float psg_r1 = RANDFLOAT(), psg_r2 = RANDFLOAT(), psg_r3 = RANDFLOAT();
  int psg_mode = lroundf(__post_symmetry_group_wf_mode);
  float psg_cx = __post_symmetry_group_wf_centre_x, psg_cy = __post_symmetry_group_wf_centre_y;
  float psg_rot = __post_symmetry_group_wf_rotation * PI / 180.0f;
  float psg_cr = cosf(psg_rot), psg_sr = sinf(psg_rot);
  float psg_gap = __post_symmetry_group_wf_gap * 0.5f;
  int psg_cut = __post_symmetry_group_wf_cut > 0.5f;
  int psg_keep = 1;
  float psg_ox = __px, psg_oy = __py, psg_oz = __pz;
  if (psg_mode == 0) {
    float psg_dx = __px - psg_cx, psg_dy = __py - psg_cy;
    float psg_ux = psg_cr * psg_dx + psg_sr * psg_dy, psg_uy = -psg_sr * psg_dx + psg_cr * psg_dy;
    int psg_nops = lroundf(__post_symmetry_group_wf_nops);
    int psg_rank2 = __post_symmetry_group_wf_rank > 1.5f;
    float psg_ax = __post_symmetry_group_wf_ax, psg_ay = __post_symmetry_group_wf_ay, psg_bx = __post_symmetry_group_wf_bx, psg_by = __post_symmetry_group_wf_by;
    float psg_det = psg_ax * psg_by - psg_bx * psg_ay;
    float psg_i00 = psg_rank2 ? psg_by / psg_det : 1.0f / psg_ax, psg_i01 = psg_rank2 ? -psg_bx / psg_det : 0.0f;
    float psg_i10 = psg_rank2 ? -psg_ay / psg_det : 0.0f, psg_i11 = psg_rank2 ? psg_ax / psg_det : 0.0f;
    float psg_op[72];
    psg_op[0] = __post_symmetry_group_wf_op0_m00;
    psg_op[1] = __post_symmetry_group_wf_op0_m01;
    psg_op[2] = __post_symmetry_group_wf_op0_m10;
    psg_op[3] = __post_symmetry_group_wf_op0_m11;
    psg_op[4] = __post_symmetry_group_wf_op0_tx;
    psg_op[5] = __post_symmetry_group_wf_op0_ty;
    psg_op[6] = __post_symmetry_group_wf_op1_m00;
    psg_op[7] = __post_symmetry_group_wf_op1_m01;
    psg_op[8] = __post_symmetry_group_wf_op1_m10;
    psg_op[9] = __post_symmetry_group_wf_op1_m11;
    psg_op[10] = __post_symmetry_group_wf_op1_tx;
    psg_op[11] = __post_symmetry_group_wf_op1_ty;
    psg_op[12] = __post_symmetry_group_wf_op2_m00;
    psg_op[13] = __post_symmetry_group_wf_op2_m01;
    psg_op[14] = __post_symmetry_group_wf_op2_m10;
    psg_op[15] = __post_symmetry_group_wf_op2_m11;
    psg_op[16] = __post_symmetry_group_wf_op2_tx;
    psg_op[17] = __post_symmetry_group_wf_op2_ty;
    psg_op[18] = __post_symmetry_group_wf_op3_m00;
    psg_op[19] = __post_symmetry_group_wf_op3_m01;
    psg_op[20] = __post_symmetry_group_wf_op3_m10;
    psg_op[21] = __post_symmetry_group_wf_op3_m11;
    psg_op[22] = __post_symmetry_group_wf_op3_tx;
    psg_op[23] = __post_symmetry_group_wf_op3_ty;
    psg_op[24] = __post_symmetry_group_wf_op4_m00;
    psg_op[25] = __post_symmetry_group_wf_op4_m01;
    psg_op[26] = __post_symmetry_group_wf_op4_m10;
    psg_op[27] = __post_symmetry_group_wf_op4_m11;
    psg_op[28] = __post_symmetry_group_wf_op4_tx;
    psg_op[29] = __post_symmetry_group_wf_op4_ty;
    psg_op[30] = __post_symmetry_group_wf_op5_m00;
    psg_op[31] = __post_symmetry_group_wf_op5_m01;
    psg_op[32] = __post_symmetry_group_wf_op5_m10;
    psg_op[33] = __post_symmetry_group_wf_op5_m11;
    psg_op[34] = __post_symmetry_group_wf_op5_tx;
    psg_op[35] = __post_symmetry_group_wf_op5_ty;
    psg_op[36] = __post_symmetry_group_wf_op6_m00;
    psg_op[37] = __post_symmetry_group_wf_op6_m01;
    psg_op[38] = __post_symmetry_group_wf_op6_m10;
    psg_op[39] = __post_symmetry_group_wf_op6_m11;
    psg_op[40] = __post_symmetry_group_wf_op6_tx;
    psg_op[41] = __post_symmetry_group_wf_op6_ty;
    psg_op[42] = __post_symmetry_group_wf_op7_m00;
    psg_op[43] = __post_symmetry_group_wf_op7_m01;
    psg_op[44] = __post_symmetry_group_wf_op7_m10;
    psg_op[45] = __post_symmetry_group_wf_op7_m11;
    psg_op[46] = __post_symmetry_group_wf_op7_tx;
    psg_op[47] = __post_symmetry_group_wf_op7_ty;
    psg_op[48] = __post_symmetry_group_wf_op8_m00;
    psg_op[49] = __post_symmetry_group_wf_op8_m01;
    psg_op[50] = __post_symmetry_group_wf_op8_m10;
    psg_op[51] = __post_symmetry_group_wf_op8_m11;
    psg_op[52] = __post_symmetry_group_wf_op8_tx;
    psg_op[53] = __post_symmetry_group_wf_op8_ty;
    psg_op[54] = __post_symmetry_group_wf_op9_m00;
    psg_op[55] = __post_symmetry_group_wf_op9_m01;
    psg_op[56] = __post_symmetry_group_wf_op9_m10;
    psg_op[57] = __post_symmetry_group_wf_op9_m11;
    psg_op[58] = __post_symmetry_group_wf_op9_tx;
    psg_op[59] = __post_symmetry_group_wf_op9_ty;
    psg_op[60] = __post_symmetry_group_wf_op10_m00;
    psg_op[61] = __post_symmetry_group_wf_op10_m01;
    psg_op[62] = __post_symmetry_group_wf_op10_m10;
    psg_op[63] = __post_symmetry_group_wf_op10_m11;
    psg_op[64] = __post_symmetry_group_wf_op10_tx;
    psg_op[65] = __post_symmetry_group_wf_op10_ty;
    psg_op[66] = __post_symmetry_group_wf_op11_m00;
    psg_op[67] = __post_symmetry_group_wf_op11_m01;
    psg_op[68] = __post_symmetry_group_wf_op11_m10;
    psg_op[69] = __post_symmetry_group_wf_op11_m11;
    psg_op[70] = __post_symmetry_group_wf_op11_tx;
    psg_op[71] = __post_symmetry_group_wf_op11_ty;
    if (psg_cut) {
      float psg_rx = __post_symmetry_group_wf_ref_x, psg_ry = __post_symmetry_group_wf_ref_y;
      float psg_uux = __post_symmetry_group_wf_ux, psg_uuy = __post_symmetry_group_wf_uy, psg_vvx = __post_symmetry_group_wf_vx, psg_vvy = __post_symmetry_group_wf_vy;
      float psg_udet = psg_uux * psg_vvy - psg_vvx * psg_uuy;
      float psg_j00 = psg_rank2 ? psg_vvy / psg_udet : 1.0f / psg_uux, psg_j01 = psg_rank2 ? -psg_vvx / psg_udet : 0.0f;
      float psg_j10 = psg_rank2 ? -psg_uuy / psg_udet : 0.0f, psg_j11 = psg_rank2 ? psg_uux / psg_udet : 0.0f;
      float psg_s2 = psg_ax * psg_ax + psg_ay * psg_ay;
      float psg_ex0 = psg_ux - psg_rx, psg_ey0 = psg_uy - psg_ry;
      float psg_d0 = psg_ex0 * psg_ex0 + psg_ey0 * psg_ey0;
      int psg_jr = psg_rank2 ? 1 : 0;
      for (int psg_k = 0; psg_k < psg_nops && psg_keep; psg_k++) {
        int psg_o = 6 * psg_k;
        float psg_ocx = psg_op[psg_o] * psg_rx + psg_op[psg_o + 1] * psg_ry + psg_op[psg_o + 4];
        float psg_ocy = psg_op[psg_o + 2] * psg_rx + psg_op[psg_o + 3] * psg_ry + psg_op[psg_o + 5];
        float psg_wx = psg_ux - psg_ocx, psg_wy = psg_uy - psg_ocy;
        float psg_t1 = rintf(psg_j00 * psg_wx + psg_j01 * psg_wy), psg_t2 = rintf(psg_j10 * psg_wx + psg_j11 * psg_wy);
        for (int psg_i = -1; psg_i <= 1 && psg_keep; psg_i++) {
          for (int psg_j = -psg_jr; psg_j <= psg_jr && psg_keep; psg_j++) {
            float psg_tx = (psg_t1 + psg_i) * psg_uux + (psg_t2 + psg_j) * psg_vvx, psg_ty = (psg_t1 + psg_i) * psg_uuy + (psg_t2 + psg_j) * psg_vvy;
            float psg_qcx = psg_ocx + psg_tx - psg_rx, psg_qcy = psg_ocy + psg_ty - psg_ry;
            float psg_qc2 = psg_qcx * psg_qcx + psg_qcy * psg_qcy;
            if (psg_qc2 >= 1.0e-10f * psg_s2) {
              float psg_fx = psg_wx - psg_tx, psg_fy = psg_wy - psg_ty;
              float psg_diff = psg_fx * psg_fx + psg_fy * psg_fy - psg_d0;
              if (psg_diff < 0.0f || (psg_gap > 0.0f && psg_diff < 2.0f * psg_gap * sqrtf(psg_qc2))) psg_keep = 0;
            }
          }
        }
      }
    }
    int psg_kk = (int) (psg_r1 * psg_nops);
    if (psg_kk >= psg_nops) psg_kk = psg_nops - 1;
    int psg_o2 = 6 * psg_kk;
    float psg_px = psg_op[psg_o2] * psg_ux + psg_op[psg_o2 + 1] * psg_uy + psg_op[psg_o2 + 4];
    float psg_py = psg_op[psg_o2 + 2] * psg_ux + psg_op[psg_o2 + 3] * psg_uy + psg_op[psg_o2 + 5];
    float psg_f1 = psg_i00 * psg_px + psg_i01 * psg_py, psg_f2 = psg_i10 * psg_px + psg_i11 * psg_py;
    int psg_n1 = lroundf(__post_symmetry_group_wf_n1), psg_n2 = lroundf(__post_symmetry_group_wf_n2);
    int psg_d1 = (int) (psg_r2 * psg_n1), psg_d2 = (int) (psg_r3 * psg_n2);
    if (psg_d1 >= psg_n1) psg_d1 = psg_n1 - 1;
    if (psg_d2 >= psg_n2) psg_d2 = psg_n2 - 1;
    float psg_k1 = floorf(__post_symmetry_group_wf_g1min - psg_f1) + psg_d1;
    float psg_k2 = psg_rank2 ? floorf(__post_symmetry_group_wf_g2min - psg_f2) + psg_d2 : 0.0f;
    psg_px += psg_k1 * psg_ax + psg_k2 * psg_bx;
    psg_py += psg_k1 * psg_ay + psg_k2 * psg_by;
    psg_ox = psg_cx + psg_cr * psg_px - psg_sr * psg_py;
    psg_oy = psg_cy + psg_sr * psg_px + psg_cr * psg_py;
  }
  else if (psg_mode == 1) {
    int psg_n = lroundf(__post_symmetry_group_wf_order);
    float psg_m2 = 2.0f * __post_symmetry_group_wf_mirror * PI / 180.0f;
    float psg_c2 = cosf(psg_m2), psg_s2 = sinf(psg_m2);
    float psg_dx = __px - psg_cx, psg_dy = __py - psg_cy;
    if (psg_cut) {
      float psg_rx = __post_symmetry_group_wf_ref_x - psg_cx, psg_ry = __post_symmetry_group_wf_ref_y - psg_cy;
      float psg_mx = psg_c2 * psg_rx + psg_s2 * psg_ry, psg_my = psg_s2 * psg_rx - psg_c2 * psg_ry;
      float psg_ex0 = psg_dx - psg_rx, psg_ey0 = psg_dy - psg_ry;
      float psg_d0 = psg_ex0 * psg_ex0 + psg_ey0 * psg_ey0;
      for (int psg_i = 0; psg_i < psg_n && psg_keep; psg_i++) {
        float psg_a = 2.0f * PI * psg_i / psg_n, psg_ca = cosf(psg_a), psg_sa = sinf(psg_a);
        for (int psg_m = 0; psg_m < 2 && psg_keep; psg_m++) {
          if (psg_i == 0 && psg_m == 0) continue;
          float psg_bx = psg_m == 0 ? psg_rx : psg_mx, psg_by = psg_m == 0 ? psg_ry : psg_my;
          float psg_qx = psg_ca * psg_bx - psg_sa * psg_by, psg_qy = psg_sa * psg_bx + psg_ca * psg_by;
          float psg_qcx = psg_qx - psg_rx, psg_qcy = psg_qy - psg_ry;
          float psg_fx = psg_dx - psg_qx, psg_fy = psg_dy - psg_qy;
          float psg_diff = psg_fx * psg_fx + psg_fy * psg_fy - psg_d0;
          if (psg_diff < 2.0f * psg_gap * sqrtf(psg_qcx * psg_qcx + psg_qcy * psg_qcy)) psg_keep = 0;
        }
      }
    }
    int psg_i2 = (int) (psg_r1 * psg_n);
    if (psg_i2 >= psg_n) psg_i2 = psg_n - 1;
    float psg_a2 = 2.0f * PI * psg_i2 / psg_n, psg_ca2 = cosf(psg_a2), psg_sa2 = sinf(psg_a2);
    float psg_bx2 = psg_dx, psg_by2 = psg_dy;
    if (psg_r2 >= 0.5f) {
      psg_bx2 = psg_c2 * psg_dx + psg_s2 * psg_dy;
      psg_by2 = psg_s2 * psg_dx - psg_c2 * psg_dy;
    }
    psg_ox = psg_cx + psg_ca2 * psg_bx2 - psg_sa2 * psg_by2;
    psg_oy = psg_cy + psg_sa2 * psg_bx2 + psg_ca2 * psg_by2;
  }
  else if (psg_mode == 2) {
    int psg_p = lroundf(__post_symmetry_group_wf_p), psg_q = lroundf(__post_symmetry_group_wf_q);
    int psg_mirrors = __post_symmetry_group_wf_mirrors > 0.5f;
    float psg_R = __post_symmetry_group_wf_radius;
    int psg_view = lroundf(__post_symmetry_group_wf_view);
    float psg_pr = __post_symmetry_group_wf_pan_re, psg_pi = __post_symmetry_group_wf_pan_im;
    float psg_dx = __px - psg_cx, psg_dy = __py - psg_cy;
    float psg_zx = (psg_cr * psg_dx + psg_sr * psg_dy) / psg_R, psg_zy = (-psg_sr * psg_dx + psg_cr * psg_dy) / psg_R;
    if (psg_view == 1) {
      if (!(psg_zy < 0.5f)) psg_keep = 0;
      psg_zx = -psg_zx; psg_zy = -psg_zy;
      float psg_vd = psg_zx * psg_zx + (psg_zy + 1.0f) * (psg_zy + 1.0f);
      float psg_vx = (psg_zx * psg_zx + psg_zy * psg_zy + psg_zy) / psg_vd, psg_vy = -psg_zx / psg_vd;
      psg_zx = psg_vx; psg_zy = psg_vy;
    }
    else if (psg_view == 2) {
      if (!(fabsf(psg_zy) < 0.25f * PI) || fabsf(psg_zx) > 40.0f) { psg_keep = 0; psg_zx = 0.0f; psg_zy = 0.0f; }
      float psg_vd = coshf(2.0f * psg_zx) + cosf(2.0f * psg_zy);
      float psg_vx = sinhf(2.0f * psg_zx) / psg_vd, psg_vy = sinf(2.0f * psg_zy) / psg_vd;
      psg_zx = psg_vx; psg_zy = psg_vy;
    }
    float psg_zr2 = psg_zx * psg_zx + psg_zy * psg_zy;
    if (psg_zr2 >= 1.0f) psg_keep = 0;
    float psg_om = acoshf(cosf(PI / psg_q) / sinf(PI / psg_p));
    float psg_m = tanhf(psg_om / 2.0f);
    float psg_ec = (1.0f + psg_m * psg_m) / (2.0f * psg_m), psg_er = (1.0f - psg_m * psg_m) / (2.0f * psg_m);
    float psg_step = 2.0f * PI / psg_p;
    if (psg_cut && psg_keep) {
      float psg_gd = psg_gap / psg_R;
      float psg_r = sqrtf(psg_zr2);
      float psg_t = atan2f(psg_zy, psg_zx) - __post_symmetry_group_wf_cut_start;
      psg_t -= 2.0f * PI * floorf(psg_t / (2.0f * PI));
      float psg_w = __post_symmetry_group_wf_cut_width;
      if (psg_t >= psg_w) psg_keep = 0;
      if (psg_gd > 0.0f) {
        float psg_e1 = psg_t < 0.5f * PI ? psg_r * sinf(psg_t) : psg_r;
        float psg_e2 = (psg_w - psg_t) < 0.5f * PI ? psg_r * sinf(psg_w - psg_t) : psg_r;
        if (psg_e1 < psg_gd || psg_e2 < psg_gd) psg_keep = 0;
      }
      for (int psg_k = 0; psg_k < psg_p; psg_k++) {
        float psg_ex = psg_ec * cosf(psg_k * psg_step), psg_ey = psg_ec * sinf(psg_k * psg_step);
        if (hypotf(psg_zx - psg_ex, psg_zy - psg_ey) - psg_er < psg_gd) psg_keep = 0;
      }
    }
    int psg_ns = psg_mirrors ? 2 * psg_p : psg_p;
    int psg_s = (int) (psg_r3 * psg_ns);
    if (psg_s >= psg_ns) psg_s = psg_ns - 1;
    float psg_hx = psg_zx, psg_hy = (psg_s >= psg_p) ? -psg_zy : psg_zy;
    float psg_ha = (psg_s % psg_p) * psg_step, psg_hc = cosf(psg_ha), psg_hs = sinf(psg_ha);
    float psg_hzx = psg_hc * psg_hx - psg_hs * psg_hy, psg_hzy = psg_hs * psg_hx + psg_hc * psg_hy;
    float psg_wx, psg_wy;
    if (psg_view == 0) {
      float psg_wr = sqrtf(psg_r1), psg_wt = 2.0f * PI * psg_r2;
      psg_wx = psg_wr * cosf(psg_wt); psg_wy = psg_wr * sinf(psg_wt);
    }
    else {
      float psg_tx = __post_symmetry_group_wf_box_x0 + psg_r1 * (__post_symmetry_group_wf_box_x1 - __post_symmetry_group_wf_box_x0), psg_ty = __post_symmetry_group_wf_box_y0 + psg_r2 * (__post_symmetry_group_wf_box_y1 - __post_symmetry_group_wf_box_y0);
      if (psg_view == 1) {
        psg_tx = -psg_tx; psg_ty = -psg_ty;
        float psg_td = psg_tx * psg_tx + (psg_ty + 1.0f) * (psg_ty + 1.0f);
        psg_wx = (psg_tx * psg_tx + psg_ty * psg_ty + psg_ty) / psg_td; psg_wy = -psg_tx / psg_td;
      }
      else {
        float psg_tc = fmaxf(-40.0f, fminf(40.0f, psg_tx));
        float psg_td = coshf(2.0f * psg_tc) + cosf(2.0f * psg_ty);
        psg_wx = sinhf(2.0f * psg_tc) / psg_td; psg_wy = sinf(2.0f * psg_ty) / psg_td;
      }
    }
    {
      float psg_pnr = psg_wx - psg_pr, psg_pni = psg_wy - psg_pi, psg_pdr = 1.0f - (psg_pr * psg_wx + psg_pi * psg_wy), psg_pdi = -(psg_pr * psg_wy - psg_pi * psg_wx);
      float psg_pdd = psg_pdr * psg_pdr + psg_pdi * psg_pdi;
      float psg_pqx = (psg_pnr * psg_pdr + psg_pni * psg_pdi) / psg_pdd, psg_pqy = (psg_pni * psg_pdr - psg_pnr * psg_pdi) / psg_pdd;
      psg_wx = psg_pqx; psg_wy = psg_pqy;
    }
    float psg_gAr = 1.0f, psg_gAi = 0.0f, psg_gBr = 0.0f, psg_gBi = 0.0f, psg_gCr = 0.0f, psg_gCi = 0.0f, psg_gDr = 1.0f, psg_gDi = 0.0f;
    int psg_maxSteps = lroundf(__post_symmetry_group_wf_max_steps);
    int psg_inside = 0;
    for (int psg_it = 0; psg_it < psg_maxSteps && !psg_inside; psg_it++) {
      int psg_kk = -1;
      int psg_k0 = (int) floorf(atan2f(psg_wy, psg_wx) / psg_step + 0.5f);
      for (int psg_j = 0; psg_j < psg_p && psg_kk < 0; psg_j++) {
        int psg_k = ((psg_k0 + (psg_j % 2 == 0 ? psg_j / 2 : -(psg_j + 1) / 2)) % psg_p + psg_p) % psg_p;
        float psg_ex = psg_ec * cosf(psg_k * psg_step), psg_ey = psg_ec * sinf(psg_k * psg_step);
        float psg_fx = psg_wx - psg_ex, psg_fy = psg_wy - psg_ey;
        if (psg_fx * psg_fx + psg_fy * psg_fy < psg_er * psg_er) psg_kk = psg_k;
      }
      if (psg_kk < 0) {
        psg_inside = 1;
      }
      else {
        float psg_ca = cosf(-psg_kk * psg_step), psg_sa = sinf(-psg_kk * psg_step);
        float psg_ax = psg_ca * psg_wx - psg_sa * psg_wy, psg_ay = psg_sa * psg_wx + psg_ca * psg_wy;
        float psg_nr = psg_ax - psg_m, psg_ni = psg_ay, psg_dr = 1.0f - psg_m * psg_ax, psg_di = -psg_m * psg_ay;
        float psg_dd = psg_dr * psg_dr + psg_di * psg_di;
        float psg_ur = -(psg_nr * psg_dr + psg_ni * psg_di) / psg_dd, psg_ui = -(psg_ni * psg_dr - psg_nr * psg_di) / psg_dd;
        psg_nr = psg_ur + psg_m;
        psg_ni = psg_ui;
        psg_dr = psg_m * psg_ur + 1.0f;
        psg_di = psg_m * psg_ui;
        psg_dd = psg_dr * psg_dr + psg_di * psg_di;
        psg_wx = (psg_nr * psg_dr + psg_ni * psg_di) / psg_dd;
        psg_wy = (psg_ni * psg_dr - psg_nr * psg_di) / psg_dd;
        float psg_e = 0.5f * psg_kk * psg_step, psg_ec2 = cosf(psg_e), psg_es = sinf(psg_e);
        float psg_b00 = -(1.0f + psg_m * psg_m), psg_b01 = 2.0f * psg_m, psg_b10 = -2.0f * psg_m, psg_b11 = 1.0f + psg_m * psg_m;
        float psg_mAr = psg_ec2 * psg_b00, psg_mAi = psg_es * psg_b00, psg_mBr = psg_ec2 * psg_b01, psg_mBi = psg_es * psg_b01;
        float psg_mCr = psg_ec2 * psg_b10, psg_mCi = -psg_es * psg_b10, psg_mDr = psg_ec2 * psg_b11, psg_mDi = -psg_es * psg_b11;
        float psg_nAr = psg_gAr * psg_mAr - psg_gAi * psg_mAi + psg_gBr * psg_mCr - psg_gBi * psg_mCi, psg_nAi = psg_gAr * psg_mAi + psg_gAi * psg_mAr + psg_gBr * psg_mCi + psg_gBi * psg_mCr;
        float psg_nBr = psg_gAr * psg_mBr - psg_gAi * psg_mBi + psg_gBr * psg_mDr - psg_gBi * psg_mDi, psg_nBi = psg_gAr * psg_mBi + psg_gAi * psg_mBr + psg_gBr * psg_mDi + psg_gBi * psg_mDr;
        float psg_nCr = psg_gCr * psg_mAr - psg_gCi * psg_mAi + psg_gDr * psg_mCr - psg_gDi * psg_mCi, psg_nCi = psg_gCr * psg_mAi + psg_gCi * psg_mAr + psg_gDr * psg_mCi + psg_gDi * psg_mCr;
        float psg_nDr = psg_gCr * psg_mBr - psg_gCi * psg_mBi + psg_gDr * psg_mDr - psg_gDi * psg_mDi, psg_nDi = psg_gCr * psg_mBi + psg_gCi * psg_mBr + psg_gDr * psg_mDi + psg_gDi * psg_mDr;
        float psg_sc = 1.0f / sqrtf(psg_nAr * psg_nAr + psg_nAi * psg_nAi + psg_nBr * psg_nBr + psg_nBi * psg_nBi + 1.0e-30f);
        psg_gAr = psg_nAr * psg_sc; psg_gAi = psg_nAi * psg_sc; psg_gBr = psg_nBr * psg_sc; psg_gBi = psg_nBi * psg_sc;
        psg_gCr = psg_nCr * psg_sc; psg_gCi = psg_nCi * psg_sc; psg_gDr = psg_nDr * psg_sc; psg_gDi = psg_nDi * psg_sc;
      }
    }
    if (!psg_inside) psg_keep = 0;
    float psg_nr2 = psg_gAr * psg_hzx - psg_gAi * psg_hzy + psg_gBr, psg_ni2 = psg_gAr * psg_hzy + psg_gAi * psg_hzx + psg_gBi;
    float psg_dr2 = psg_gCr * psg_hzx - psg_gCi * psg_hzy + psg_gDr, psg_di2 = psg_gCr * psg_hzy + psg_gCi * psg_hzx + psg_gDi;
    float psg_dd2 = psg_dr2 * psg_dr2 + psg_di2 * psg_di2;
    float psg_hox = (psg_nr2 * psg_dr2 + psg_ni2 * psg_di2) / psg_dd2, psg_hoy = (psg_ni2 * psg_dr2 - psg_nr2 * psg_di2) / psg_dd2;
    {
      float psg_anr = psg_hox + psg_pr, psg_ani = psg_hoy + psg_pi, psg_adr = psg_pr * psg_hox + psg_pi * psg_hoy + 1.0f, psg_adi = psg_pr * psg_hoy - psg_pi * psg_hox;
      float psg_add = psg_adr * psg_adr + psg_adi * psg_adi;
      float psg_apx = (psg_anr * psg_adr + psg_ani * psg_adi) / psg_add, psg_apy = (psg_ani * psg_adr - psg_anr * psg_adi) / psg_add;
      psg_hox = psg_apx; psg_hoy = psg_apy;
    }
    if (psg_view == 1) {
      float psg_vd = (1.0f - psg_hox) * (1.0f - psg_hox) + psg_hoy * psg_hoy;
      float psg_vx = psg_hoy / psg_vd, psg_vy = -(psg_hox - psg_hox * psg_hox - psg_hoy * psg_hoy) / psg_vd;
      psg_hox = psg_vx; psg_hoy = psg_vy;
    }
    else if (psg_view == 2) {
      float psg_vx = 0.25f * logf(((1.0f + psg_hox) * (1.0f + psg_hox) + psg_hoy * psg_hoy) / ((1.0f - psg_hox) * (1.0f - psg_hox) + psg_hoy * psg_hoy));
      float psg_vy = 0.5f * (atan2f(psg_hoy, 1.0f + psg_hox) - atan2f(-psg_hoy, 1.0f - psg_hox));
      psg_hox = psg_vx; psg_hoy = psg_vy;
    }
    psg_hox *= psg_R; psg_hoy *= psg_R;
    psg_ox = psg_cx + psg_cr * psg_hox - psg_sr * psg_hoy;
    psg_oy = psg_cy + psg_sr * psg_hox + psg_cr * psg_hoy;
  }
  else {
    float psg_ct = cosf(__post_symmetry_group_wf_tilt * PI / 180.0f), psg_st = sinf(__post_symmetry_group_wf_tilt * PI / 180.0f);
    float psg_q0 = psg_cr, psg_q1 = -psg_sr, psg_q2 = 0.0f, psg_q3 = psg_ct * psg_sr, psg_q4 = psg_ct * psg_cr, psg_q5 = -psg_st, psg_q6 = psg_st * psg_sr, psg_q7 = psg_st * psg_cr, psg_q8 = psg_ct;
    float psg_dx = __px - psg_cx, psg_dy = __py - psg_cy, psg_dz = __pz;
    float psg_lx = psg_q0 * psg_dx + psg_q3 * psg_dy + psg_q6 * psg_dz, psg_ly = psg_q1 * psg_dx + psg_q4 * psg_dy + psg_q7 * psg_dz, psg_lz = psg_q2 * psg_dx + psg_q5 * psg_dy + psg_q8 * psg_dz;
    int psg_sp0 = lroundf(__post_symmetry_group_wf_poly_perms), psg_sp1 = lroundf(__post_symmetry_group_wf_poly_signs), psg_sp2 = lroundf(__post_symmetry_group_wf_poly_cosets), psg_sp3 = lroundf(__post_symmetry_group_wf_poly_inv);
    int psg_order = psg_sp0 * (psg_sp1 == 1 ? 8 : 4) * psg_sp2 * psg_sp3;
    float psg_g[9];
    float psg_phi = 1.6180339887498949f, psg_nn = sqrtf(1.0f + psg_phi * psg_phi);
    float psg_ay5 = 1.0f / psg_nn, psg_az5 = psg_phi / psg_nn;
    int psg_kstart = psg_cut ? 1 : psg_order;
    float psg_l2 = psg_lx * psg_lx + psg_ly * psg_ly + psg_lz * psg_lz;
    float psg_rx = __post_symmetry_group_wf_poly_ref_x, psg_ry = __post_symmetry_group_wf_poly_ref_y, psg_rz = __post_symmetry_group_wf_poly_ref_z;
    int psg_kc = (int) (psg_r1 * psg_order);
    if (psg_kc >= psg_order) psg_kc = psg_order - 1;
    for (int psg_it = psg_kstart; psg_it <= psg_order; psg_it++) {
      int psg_k = psg_it < psg_order ? psg_it : psg_kc;
      int psg_ns = psg_sp1 == 1 ? 8 : 4;
      int psg_s = psg_k % psg_ns; psg_k /= psg_ns;
      int psg_pp = psg_k % psg_sp0; psg_k /= psg_sp0;
      int psg_j = psg_k % psg_sp2; psg_k /= psg_sp2;
      int psg_inv = psg_k;
      int psg_bits;
      if (psg_sp1 == 1) psg_bits = psg_s;
      else if (psg_sp1 == 0 || psg_pp < 3) psg_bits = psg_s == 0 ? 0 : (psg_s == 1 ? 3 : (psg_s == 2 ? 5 : 6));
      else psg_bits = psg_s == 0 ? 1 : (psg_s == 1 ? 2 : (psg_s == 2 ? 4 : 7));
      int psg_c0 = psg_pp == 0 || psg_pp == 4 ? 0 : (psg_pp == 1 || psg_pp == 3 ? 1 : 2);
      int psg_c1 = psg_pp == 0 || psg_pp == 5 ? 1 : (psg_pp == 1 || psg_pp == 4 ? 2 : 0);
      int psg_c2 = psg_pp == 0 || psg_pp == 3 ? 2 : (psg_pp == 1 || psg_pp == 5 ? 0 : 1);
      float psg_e = psg_inv == 0 ? 1.0f : -1.0f;
      float psg_s0 = (psg_bits & 1) ? -psg_e : psg_e, psg_s1 = (psg_bits & 2) ? -psg_e : psg_e, psg_s2 = (psg_bits & 4) ? -psg_e : psg_e;
      float psg_ang = 2.0f * PI * psg_j / 5.0f, psg_ca = cosf(psg_ang), psg_sa = sinf(psg_ang), psg_t = 1.0f - psg_ca;
      float psg_r5[9];
      psg_r5[0] = psg_ca; psg_r5[1] = -psg_sa * psg_az5; psg_r5[2] = psg_sa * psg_ay5;
      psg_r5[3] = psg_sa * psg_az5; psg_r5[4] = psg_t * psg_ay5 * psg_ay5 + psg_ca; psg_r5[5] = psg_t * psg_ay5 * psg_az5;
      psg_r5[6] = -psg_sa * psg_ay5; psg_r5[7] = psg_t * psg_ay5 * psg_az5; psg_r5[8] = psg_t * psg_az5 * psg_az5 + psg_ca;
      for (int psg_col = 0; psg_col < 3; psg_col++) {
        psg_g[psg_col] = psg_s0 * psg_r5[3 * psg_c0 + psg_col];
        psg_g[3 + psg_col] = psg_s1 * psg_r5[3 * psg_c1 + psg_col];
        psg_g[6 + psg_col] = psg_s2 * psg_r5[3 * psg_c2 + psg_col];
      }
      if (psg_it < psg_order) {
        float psg_wx = psg_rx - (psg_g[0] * psg_rx + psg_g[1] * psg_ry + psg_g[2] * psg_rz);
        float psg_wy = psg_ry - (psg_g[3] * psg_rx + psg_g[4] * psg_ry + psg_g[5] * psg_rz);
        float psg_wz = psg_rz - (psg_g[6] * psg_rx + psg_g[7] * psg_ry + psg_g[8] * psg_rz);
        float psg_wl = sqrtf(psg_wx * psg_wx + psg_wy * psg_wy + psg_wz * psg_wz);
        if (psg_wl >= 1.0e-6f) {
          float psg_diff = 2.0f * (psg_lx * psg_wx + psg_ly * psg_wy + psg_lz * psg_wz);
          if (psg_diff < -1.0e-6f * sqrtf(psg_l2) * psg_wl || (psg_gap > 0.0f && psg_diff < 2.0f * psg_gap * psg_wl)) psg_keep = 0;
        }
      }
    }
    float psg_gx = psg_g[0] * psg_lx + psg_g[1] * psg_ly + psg_g[2] * psg_lz;
    float psg_gy = psg_g[3] * psg_lx + psg_g[4] * psg_ly + psg_g[5] * psg_lz;
    float psg_gz = psg_g[6] * psg_lx + psg_g[7] * psg_ly + psg_g[8] * psg_lz;
    psg_ox = psg_cx + psg_q0 * psg_gx + psg_q1 * psg_gy + psg_q2 * psg_gz;
    psg_oy = psg_cy + psg_q3 * psg_gx + psg_q4 * psg_gy + psg_q5 * psg_gz;
    psg_oz = psg_q6 * psg_gx + psg_q7 * psg_gy + psg_q8 * psg_gz;
  }
  if (psg_keep) {
    __px = psg_ox;
    __py = psg_oy;
    __pz = psg_oz;
  }
  else {
    __px = 1.0e9f;
    __py = 1.0e9f;
  }
}
