/*
  JWildfire - an image and animation processor written in Java
  Copyright (C) 1995-2026 Andreas Maschke

  miura_ori: Brad Stefanov (snicker02), 2026, with Campfire

  This is free software; you can redistribute it and/or modify it under the terms of the GNU Lesser
  General Public License as published by the Free Software Foundation; either version 2.1 of the
  License, or (at your option) any later version.
*/
package org.jwildfire.create.tina.variation;

import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;

/**
 * miura_ori v1.0: folds the plane into a Miura-ori, the origami fold of satellite solar panels and maps that
 * open and close in one movement.
 *
 * <p>Its creases cut the paper into congruent parallelograms with sides a and b and the sector angle (degrees)
 * between them. Folded by the fold angle theta (fold 0: flat, 1: theta = 90 degrees, flat-folded), the sheet is
 * the sum of two zigzags (Schenk and Guest): one in the y-z plane with segments a, rising H = a sin(theta)
 * sin(angle) over L = a sqrt(1 - sin^2(theta) sin^2(angle)) along y, one in the x-y plane with segments b, S =
 * b cos(theta) tan(angle) / sqrt(1 + cos^2(theta) tan^2(angle)) along x and V = b / sqrt(1 + cos^2(theta)
 * tan^2(angle)) across. Every face stays a parallelogram of the same size; only the angles between them change.
 *
 * <p>mode: 0 fold (default): the input point (x, y), in units of the flat sheet, goes to its place on the folded
 * sheet (its z added): any flame, folded. 1 sheet: a random point of a sheet of cells x cells parallelograms
 * centred on the origin, whatever the input.
 *
 * <p>direct_color: 0 off, 1 the faces in a checkerboard, 2 by row (mountain and valley strips), 3 by height.
 */
public class MiuraOriFunc extends VariationFunc implements SupportsGPU {
  private static final long serialVersionUID = 1L;

  private static final String PARAM_MODE = "mode";
  private static final String PARAM_FOLD = "fold";
  private static final String PARAM_ANGLE = "angle";
  private static final String PARAM_A = "a";
  private static final String PARAM_B = "b";
  private static final String PARAM_CELLS = "cells";
  private static final String PARAM_DIRECT_COLOR = "direct_color";

  private static final String[] paramNames = { PARAM_MODE, PARAM_FOLD, PARAM_ANGLE, PARAM_A, PARAM_B, PARAM_CELLS, PARAM_DIRECT_COLOR };

  private int mode = 0;
  private double fold = 0.6;
  private double angle = 60.0;
  private double a = 0.25;
  private double b = 0.25;
  private int cells = 10;
  private int direct_color = 1;

  // the zigzags: H, L (y-z), S, V (x-y), and the flat sizes the input is measured in
  private double zH, zL, zS, zV, flatU, flatV;

  @Override
  public void init(FlameTransformationContext pContext, org.jwildfire.create.tina.base.Layer pLayer, XForm pXForm, double pAmount) {
    double th = 0.5 * Math.PI * (fold < 0.0 ? 0.0 : (fold > 1.0 ? 1.0 : fold));
    double g = angle * Math.PI / 180.0;
    if (g < 0.01) {
      g = 0.01;
    }
    if (g > 0.5 * Math.PI - 0.01) {
      g = 0.5 * Math.PI - 0.01;
    }
    double sg = Math.sin(g), tg = Math.tan(g), st = Math.sin(th), ct = Math.cos(th);
    double q = Math.sqrt(1.0 + ct * ct * tg * tg);
    zH = a * st * sg;
    zL = a * Math.sqrt(Math.max(0.0, 1.0 - st * st * sg * sg));
    zS = b * ct * tg / q;
    zV = b / q;
    // the flat sheet: segment a along y, segment b at the sector angle: b sin(angle) along x
    flatU = a == 0.0 ? 1.0 : Math.abs(a);
    flatV = b * sg == 0.0 ? 1.0 : Math.abs(b * sg);
  }

  /** 0 at even integers, 1 at odd ones, linear between */
  private static double zig(double t) {
    double m = t - 2.0 * Math.floor(t * 0.5);
    return m <= 1.0 ? m : 2.0 - m;
  }

  @Override
  public void transform(FlameTransformationContext pContext, XForm pXForm, XYZPoint pAffineTP, XYZPoint pVarTP, double pAmount) {
    double u, v, z0;
    if (mode == 1) {
      int n = cells < 1 ? 1 : cells;
      u = n * (pContext.random() - 0.5);
      v = n * (pContext.random() - 0.5);
      z0 = 0.0;
    }
    else {
      u = pAffineTP.y / flatU;
      v = pAffineTP.x / flatV;
      z0 = pAffineTP.z;
    }
    double zu = zig(u), zv = zig(v);
    double ox = v * zS;
    double oy = u * zL + (zv - 0.5) * zV;
    double oz = (zu - 0.5) * zH;
    pVarTP.x += pAmount * ox;
    pVarTP.y += pAmount * oy;
    pVarTP.z += pAmount * (oz + z0);
    if (direct_color == 1) {
      int p = (int) (Math.floor(u) + Math.floor(v));
      pVarTP.color = (p & 1) == 0 ? 0.25 : 0.75;
    }
    else if (direct_color == 2) {
      int p = (int) Math.floor(u);
      pVarTP.color = (p & 1) == 0 ? 0.25 : 0.75;
    }
    else if (direct_color == 3) {
      pVarTP.color = zu;
    }
  }

  @Override
  public String[] getParameterNames() {
    return paramNames;
  }

  @Override
  public Object[] getParameterValues() {
    return new Object[] { mode, fold, angle, a, b, cells, direct_color };
  }

  @Override
  public void setParameter(String pName, double pValue) {
    if (PARAM_MODE.equalsIgnoreCase(pName))
      mode = Math.max(0, Math.min(1, (int) pValue));
    else if (PARAM_FOLD.equalsIgnoreCase(pName))
      fold = pValue;
    else if (PARAM_ANGLE.equalsIgnoreCase(pName))
      angle = pValue;
    else if (PARAM_A.equalsIgnoreCase(pName))
      a = pValue;
    else if (PARAM_B.equalsIgnoreCase(pName))
      b = pValue;
    else if (PARAM_CELLS.equalsIgnoreCase(pName))
      cells = Math.max(1, Math.min(200, (int) pValue));
    else if (PARAM_DIRECT_COLOR.equalsIgnoreCase(pName))
      direct_color = Math.max(0, Math.min(3, (int) pValue));
    else
      throw new IllegalArgumentException(pName);
  }

  @Override
  public void randomize() {
    mode = Math.random() < 0.5 ? 0 : 1;
    fold = 0.2 + Math.random() * 0.75;
    angle = 40.0 + Math.random() * 40.0;
    a = 0.1 + Math.random() * 0.4;
    b = 0.1 + Math.random() * 0.4;
    cells = 4 + (int) (Math.random() * 16);
    direct_color = (int) (Math.random() * 4);
  }

  // GPU (FARender): the same code as tools/gpu_manual/miura_ori.cu in Campfire, which checks it against transform()
  // BEGIN GPU
  @Override
  public String getGPUCode(FlameTransformationContext context) {
    return ""
        + "float mo_th = 0.5f * M_PI_F * fminf(1.f, fmaxf(0.f, __miura_ori_fold));\n"
        + "float mo_g = __miura_ori_angle * M_PI_F / 180.f;\n"
        + "if (mo_g < 0.01f) mo_g = 0.01f;\n"
        + "if (mo_g > 0.5f * M_PI_F - 0.01f) mo_g = 0.5f * M_PI_F - 0.01f;\n"
        + "float mo_sg = sinf(mo_g), mo_tg = tanf(mo_g), mo_st = sinf(mo_th), mo_ct = cosf(mo_th);\n"
        + "float mo_q = sqrtf(1.f + mo_ct * mo_ct * mo_tg * mo_tg);\n"
        + "float mo_H = __miura_ori_a * mo_st * mo_sg;\n"
        + "float mo_L = __miura_ori_a * sqrtf(fmaxf(0.f, 1.f - mo_st * mo_st * mo_sg * mo_sg));\n"
        + "float mo_S = __miura_ori_b * mo_ct * mo_tg / mo_q;\n"
        + "float mo_V = __miura_ori_b / mo_q;\n"
        + "float mo_fu = (__miura_ori_a == 0.f) ? 1.f : fabsf(__miura_ori_a);\n"
        + "float mo_fv = (__miura_ori_b * mo_sg == 0.f) ? 1.f : fabsf(__miura_ori_b * mo_sg);\n"
        + "float mo_u, mo_v, mo_z0;\n"
        + "if ((int) __miura_ori_mode == 1) {\n"
        + "  int mo_n = (int) __miura_ori_cells; if (mo_n < 1) mo_n = 1;\n"
        + "  mo_u = (float) mo_n * (RANDFLOAT() - 0.5f);\n"
        + "  mo_v = (float) mo_n * (RANDFLOAT() - 0.5f);\n"
        + "  mo_z0 = 0.f;\n"
        + "} else {\n"
        + "  mo_u = __y / mo_fu; mo_v = __x / mo_fv; mo_z0 = __z;\n"
        + "}\n"
        + "float mo_mu = mo_u - 2.f * floorf(mo_u * 0.5f), mo_mv = mo_v - 2.f * floorf(mo_v * 0.5f);\n"
        + "float mo_zu = (mo_mu <= 1.f) ? mo_mu : 2.f - mo_mu;\n"
        + "float mo_zv = (mo_mv <= 1.f) ? mo_mv : 2.f - mo_mv;\n"
        + "__px += __miura_ori * (mo_v * mo_S);\n"
        + "__py += __miura_ori * (mo_u * mo_L + (mo_zv - 0.5f) * mo_V);\n"
        + "__pz += __miura_ori * ((mo_zu - 0.5f) * mo_H + mo_z0);\n"
        + "int mo_dc = (int) __miura_ori_direct_color;\n"
        + "if (mo_dc == 1) { int mo_p = (int) (floorf(mo_u) + floorf(mo_v)); __pal = ((mo_p & 1) == 0) ? 0.25f : 0.75f; }\n"
        + "else if (mo_dc == 2) { int mo_p = (int) floorf(mo_u); __pal = ((mo_p & 1) == 0) ? 0.25f : 0.75f; }\n"
        + "else if (mo_dc == 3) { __pal = mo_zu; }\n";
  }

  @Override
  public String getGPUFunctions(FlameTransformationContext context) {
    return ""
        + "";
  }
  // END GPU

  @Override
  public String getName() {
    return "miura_ori";
  }

  @Override
  public VariationFuncType[] getVariationTypes() {
    return new VariationFuncType[] { VariationFuncType.VARTYPE_3D, VariationFuncType.VARTYPE_DC, VariationFuncType.VARTYPE_SUPPORTS_GPU };
  }
}
