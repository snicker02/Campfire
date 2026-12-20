// miura_ori (Brad Stefanov, 0.12.0): the same as MiuraOriFunc.java's init + transform (its getGPUCode)
// set: {"mode": 1, "fold": 0.8, "angle": 50, "a": 0.3, "b": 0.2, "cells": 8, "direct_color": 2}
// set: {"mode": 0, "fold": 0.3, "angle": 70, "direct_color": 3}
// set: {"mode": 0, "fold": 1, "angle": 45, "a": 0.4, "direct_color": 1}
float mo_th = 0.5f * M_PI_F * fminf(1.f, fmaxf(0.f, __miura_ori_fold));
float mo_g = __miura_ori_angle * M_PI_F / 180.f;
if (mo_g < 0.01f) mo_g = 0.01f;
if (mo_g > 0.5f * M_PI_F - 0.01f) mo_g = 0.5f * M_PI_F - 0.01f;
float mo_sg = sinf(mo_g), mo_tg = tanf(mo_g), mo_st = sinf(mo_th), mo_ct = cosf(mo_th);
float mo_q = sqrtf(1.f + mo_ct * mo_ct * mo_tg * mo_tg);
float mo_H = __miura_ori_a * mo_st * mo_sg;
float mo_L = __miura_ori_a * sqrtf(fmaxf(0.f, 1.f - mo_st * mo_st * mo_sg * mo_sg));
float mo_S = __miura_ori_b * mo_ct * mo_tg / mo_q;
float mo_V = __miura_ori_b / mo_q;
float mo_fu = (__miura_ori_a == 0.f) ? 1.f : fabsf(__miura_ori_a);
float mo_fv = (__miura_ori_b * mo_sg == 0.f) ? 1.f : fabsf(__miura_ori_b * mo_sg);
float mo_u, mo_v, mo_z0;
if ((int) __miura_ori_mode == 1) {
  int mo_n = (int) __miura_ori_cells; if (mo_n < 1) mo_n = 1;
  mo_u = (float) mo_n * (RANDFLOAT() - 0.5f);
  mo_v = (float) mo_n * (RANDFLOAT() - 0.5f);
  mo_z0 = 0.f;
} else {
  mo_u = __y / mo_fu; mo_v = __x / mo_fv; mo_z0 = __z;
}
float mo_mu = mo_u - 2.f * floorf(mo_u * 0.5f), mo_mv = mo_v - 2.f * floorf(mo_v * 0.5f);
float mo_zu = (mo_mu <= 1.f) ? mo_mu : 2.f - mo_mu;
float mo_zv = (mo_mv <= 1.f) ? mo_mv : 2.f - mo_mv;
__px += __miura_ori * (mo_v * mo_S);
__py += __miura_ori * (mo_u * mo_L + (mo_zv - 0.5f) * mo_V);
__pz += __miura_ori * ((mo_zu - 0.5f) * mo_H + mo_z0);
int mo_dc = (int) __miura_ori_direct_color;
if (mo_dc == 1) { int mo_p = (int) (floorf(mo_u) + floorf(mo_v)); __pal = ((mo_p & 1) == 0) ? 0.25f : 0.75f; }
else if (mo_dc == 2) { int mo_p = (int) floorf(mo_u); __pal = ((mo_p & 1) == 0) ? 0.25f : 0.75f; }
else if (mo_dc == 3) { __pal = mo_zu; }
