/*
  JWildfire - an image and animation processor written in Java
  Copyright (C) 1995-2026 Andreas Maschke

  tpms: Brad Stefanov (snicker02), 2026, with Campfire

  This is free software; you can redistribute it and/or modify it under the terms of the GNU Lesser
  General Public License as published by the Free Software Foundation; either version 2.1 of the
  License, or (at your option) any later version.
*/
package org.jwildfire.create.tina.variation;

import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;

/**
 * tpms v1.0: triply periodic minimal surfaces (and their level sets), the surfaces of shells, butterfly wings,
 * 3D-printing infill and bone: points are moved onto the surface by Newton steps along its gradient.
 *
 * <p>surface (the usual nodal approximations, u = 2 pi x / cell and so on):
 * <ul>
 * <li>0 gyroid: sin u cos v + sin v cos w + sin w cos u</li>
 * <li>1 Schwarz P: cos u + cos v + cos w</li>
 * <li>2 Schwarz D (diamond): sin u sin v sin w + sin u cos v cos w + cos u sin v cos w + cos u cos v sin w</li>
 * <li>3 Neovius: 3 (cos u + cos v + cos w) + 4 cos u cos v cos w</li>
 * <li>4 Lidinoid: (sin 2u cos v sin w + sin 2v cos w sin u + sin 2w cos u sin v) / 2
 * - (cos 2u cos 2v + cos 2v cos 2w + cos 2w cos 2u) / 2 + 0.15</li>
 * <li>5 I-WP: 2 (cos u cos v + cos v cos w + cos w cos u) - (cos 2u + cos 2v + cos 2w)</li>
 * <li>6 Fischer-Koch S: cos 2u sin v cos w + cos u cos 2v sin w + sin u cos v cos 2w</li>
 * </ul>
 * level is the value of that expression on the surface (0: the minimal surface; other values: the shells
 * around it). steps Newton steps (each: p -= (f - level) grad f / |grad f|^2); a point still farther than 0.05
 * from the level after them (where the gradient vanishes) is hidden. thickness spreads the points across the
 * surface, along its normal (a sheet for solid rendering). Each step moves at most a quarter of a cell, so no point
 * jumps into a far cell where the gradient is small.
 *
 * <p>mode: 0 fill (default): a random point in the bounds (a cube or a ball of radius size, centred on the
 * origin), moved onto the surface, cut cleanly at the bounds: a block of the surface, whatever the input. 1 project: the input point moved
 * onto the surface: any flame laid onto it.
 *
 * <p>direct_color: 0 off, 1 by the normal's direction (its tilt from the z axis), 2 by the side of the surface the
 * point came from, 3 by height (z across the bounds), 4 by the distance from the centre.
 */
public class TpmsFunc extends VariationFunc implements SupportsGPU {
  private static final long serialVersionUID = 1L;

  private static final String PARAM_SURFACE = "surface";
  private static final String PARAM_MODE = "mode";
  private static final String PARAM_CELL = "cell";
  private static final String PARAM_SIZE = "size";
  private static final String PARAM_BOUNDS = "bounds";
  private static final String PARAM_LEVEL = "level";
  private static final String PARAM_THICKNESS = "thickness";
  private static final String PARAM_STEPS = "steps";
  private static final String PARAM_DIRECT_COLOR = "direct_color";

  private static final String[] paramNames = { PARAM_SURFACE, PARAM_MODE, PARAM_CELL, PARAM_SIZE, PARAM_BOUNDS, PARAM_LEVEL, PARAM_THICKNESS, PARAM_STEPS, PARAM_DIRECT_COLOR };

  private int surface = 0;
  private int mode = 0;
  private double cell = 1.0;
  private double size = 1.0;
  private int bounds = 0;
  private double level = 0.0;
  private double thickness = 0.0;
  private int steps = 6;
  private int direct_color = 1;

  private static final double MAX_STEP = 0.5 * Math.PI;

  /** f and its gradient at (u, v, w) (the 2 pi-periodic coordinates): out = { f, fu, fv, fw } */
  public static void eval(int pSurface, double u, double v, double w, double[] out) {
    double su = Math.sin(u), cu = Math.cos(u), sv = Math.sin(v), cv = Math.cos(v), sw = Math.sin(w), cw = Math.cos(w);
    switch (pSurface) {
      case 1: // Schwarz P
        out[0] = cu + cv + cw;
        out[1] = -su;
        out[2] = -sv;
        out[3] = -sw;
        break;
      case 2: // Schwarz D
        out[0] = su * sv * sw + su * cv * cw + cu * sv * cw + cu * cv * sw;
        out[1] = cu * sv * sw + cu * cv * cw - su * sv * cw - su * cv * sw;
        out[2] = su * cv * sw - su * sv * cw + cu * cv * cw - cu * sv * sw;
        out[3] = su * sv * cw - su * cv * sw - cu * sv * sw + cu * cv * cw;
        break;
      case 3: // Neovius
        out[0] = 3.0 * (cu + cv + cw) + 4.0 * cu * cv * cw;
        out[1] = -3.0 * su - 4.0 * su * cv * cw;
        out[2] = -3.0 * sv - 4.0 * cu * sv * cw;
        out[3] = -3.0 * sw - 4.0 * cu * cv * sw;
        break;
      case 4: { // Lidinoid
        double s2u = Math.sin(2.0 * u), c2u = Math.cos(2.0 * u), s2v = Math.sin(2.0 * v), c2v = Math.cos(2.0 * v), s2w = Math.sin(2.0 * w), c2w = Math.cos(2.0 * w);
        out[0] = 0.5 * (s2u * cv * sw + s2v * cw * su + s2w * cu * sv) - 0.5 * (c2u * c2v + c2v * c2w + c2w * c2u) + 0.15;
        out[1] = 0.5 * (2.0 * c2u * cv * sw + s2v * cw * cu - s2w * su * sv) + s2u * (c2v + c2w);
        out[2] = 0.5 * (-s2u * sv * sw + 2.0 * c2v * cw * su + s2w * cu * cv) + s2v * (c2u + c2w);
        out[3] = 0.5 * (s2u * cv * cw - s2v * sw * su + 2.0 * c2w * cu * sv) + s2w * (c2u + c2v);
        break;
      }
      case 5: // I-WP
        out[0] = 2.0 * (cu * cv + cv * cw + cw * cu) - (Math.cos(2.0 * u) + Math.cos(2.0 * v) + Math.cos(2.0 * w));
        out[1] = -2.0 * su * (cv + cw) + 2.0 * Math.sin(2.0 * u);
        out[2] = -2.0 * sv * (cu + cw) + 2.0 * Math.sin(2.0 * v);
        out[3] = -2.0 * sw * (cu + cv) + 2.0 * Math.sin(2.0 * w);
        break;
      case 6: { // Fischer-Koch S
        double s2u = Math.sin(2.0 * u), c2u = Math.cos(2.0 * u), s2v = Math.sin(2.0 * v), c2v = Math.cos(2.0 * v), s2w = Math.sin(2.0 * w), c2w = Math.cos(2.0 * w);
        out[0] = c2u * sv * cw + cu * c2v * sw + su * cv * c2w;
        out[1] = -2.0 * s2u * sv * cw - su * c2v * sw + cu * cv * c2w;
        out[2] = c2u * cv * cw - 2.0 * cu * s2v * sw - su * sv * c2w;
        out[3] = -c2u * sv * sw + cu * c2v * cw - 2.0 * su * cv * s2w;
        break;
      }
      default: // gyroid
        out[0] = su * cv + sv * cw + sw * cu;
        out[1] = cu * cv - sw * su;
        out[2] = -su * sv + cv * cw;
        out[3] = -sv * sw + cw * cu;
        break;
    }
  }

  @Override
  public void transform(FlameTransformationContext pContext, XForm pXForm, XYZPoint pAffineTP, XYZPoint pVarTP, double pAmount) {
    double c = cell == 0.0 ? 1.0 : cell;
    double sz = Math.abs(size);
    double x, y, z;
    if (mode == 1) {
      x = pAffineTP.x;
      y = pAffineTP.y;
      z = pAffineTP.z;
    }
    else if (bounds == 1) {
      // uniform in the ball of radius size
      double cz = 2.0 * pContext.random() - 1.0;
      double a = 2.0 * Math.PI * pContext.random();
      double r = sz * Math.cbrt(pContext.random());
      double sr = Math.sqrt(Math.max(0.0, 1.0 - cz * cz));
      x = r * sr * Math.cos(a);
      y = r * sr * Math.sin(a);
      z = r * cz;
    }
    else {
      x = sz * (2.0 * pContext.random() - 1.0);
      y = sz * (2.0 * pContext.random() - 1.0);
      z = sz * (2.0 * pContext.random() - 1.0);
    }
    double k = 2.0 * Math.PI / c;
    double u = x * k, v = y * k, w = z * k;
    double[] e = new double[4];
    eval(surface, u, v, w, e);
    double side = (e[0] - level) < 0.0 ? 0.25 : 0.75;
    int n = steps < 1 ? 1 : (steps > 32 ? 32 : steps);
    for (int i = 0; i < n; i++) {
      double g2 = e[1] * e[1] + e[2] * e[2] + e[3] * e[3];
      if (g2 < 1e-12) {
        break;
      }
      double d = (e[0] - level) / g2;
      // at most a quarter of a cell per step (pi / 2 in these units): where the gradient is small, a full Newton step
      // would throw the point into a far cell
      double st = Math.abs(d) * Math.sqrt(g2);
      if (st > MAX_STEP) {
        d *= MAX_STEP / st;
      }
      u -= d * e[1];
      v -= d * e[2];
      w -= d * e[3];
      eval(surface, u, v, w, e);
    }
    double g = Math.sqrt(e[1] * e[1] + e[2] * e[2] + e[3] * e[3]);
    // distance from the level, in the 2 pi-periodic units
    if (g < 1e-9 || Math.abs(e[0] - level) / g > 0.05) {
      pVarTP.doHide = true;
      return;
    }
    double nx = e[1] / g, ny = e[2] / g, nz = e[3] / g;
    double ox = u / k, oy = v / k, oz = w / k;
    // fill: a clean cut at the bounds
    if (mode == 0 && (bounds == 1 ? ox * ox + oy * oy + oz * oz > sz * sz : Math.max(Math.abs(ox), Math.max(Math.abs(oy), Math.abs(oz))) > sz)) {
      pVarTP.doHide = true;
      return;
    }
    if (thickness != 0.0) {
      double o = thickness * (pContext.random() - 0.5);
      ox += o * nx;
      oy += o * ny;
      oz += o * nz;
    }
    // the flag stays with the point: clear it (as JWildfire's hiding variations do)
    pVarTP.doHide = false;
    pVarTP.x += pAmount * ox;
    pVarTP.y += pAmount * oy;
    pVarTP.z += pAmount * oz;
    if (direct_color == 1) {
      pVarTP.color = Math.acos(Math.min(1.0, Math.abs(nz))) / (0.5 * Math.PI);
    }
    else if (direct_color == 2) {
      pVarTP.color = side;
    }
    else if (direct_color == 3) {
      double h = sz > 0.0 ? 0.5 + 0.5 * oz / sz : 0.5;
      pVarTP.color = h < 0.0 ? 0.0 : (h > 1.0 ? 1.0 : h);
    }
    else if (direct_color == 4) {
      double r = sz > 0.0 ? Math.sqrt(ox * ox + oy * oy + oz * oz) / (sz * 1.7320508075688772) : 0.0;
      pVarTP.color = r > 1.0 ? 1.0 : r;
    }
  }

  @Override
  public String[] getParameterNames() {
    return paramNames;
  }

  @Override
  public Object[] getParameterValues() {
    return new Object[] { surface, mode, cell, size, bounds, level, thickness, steps, direct_color };
  }

  @Override
  public void setParameter(String pName, double pValue) {
    if (PARAM_SURFACE.equalsIgnoreCase(pName))
      surface = Math.max(0, Math.min(6, (int) pValue));
    else if (PARAM_MODE.equalsIgnoreCase(pName))
      mode = Math.max(0, Math.min(1, (int) pValue));
    else if (PARAM_CELL.equalsIgnoreCase(pName))
      cell = pValue;
    else if (PARAM_SIZE.equalsIgnoreCase(pName))
      size = pValue;
    else if (PARAM_BOUNDS.equalsIgnoreCase(pName))
      bounds = Math.max(0, Math.min(1, (int) pValue));
    else if (PARAM_LEVEL.equalsIgnoreCase(pName))
      level = pValue;
    else if (PARAM_THICKNESS.equalsIgnoreCase(pName))
      thickness = pValue;
    else if (PARAM_STEPS.equalsIgnoreCase(pName))
      steps = Math.max(1, Math.min(32, (int) pValue));
    else if (PARAM_DIRECT_COLOR.equalsIgnoreCase(pName))
      direct_color = Math.max(0, Math.min(4, (int) pValue));
    else
      throw new IllegalArgumentException(pName);
  }

  @Override
  public void randomize() {
    surface = (int) (Math.random() * 7);
    mode = 0;
    cell = 0.4 + Math.random() * 0.8;
    size = 0.8 + Math.random() * 0.8;
    bounds = Math.random() < 0.5 ? 0 : 1;
    level = Math.random() < 0.6 ? 0.0 : Math.random() * 0.8 - 0.4;
    thickness = Math.random() < 0.6 ? 0.0 : Math.random() * 0.06;
    steps = 6;
    direct_color = (int) (Math.random() * 5);
  }

  // GPU (FARender): the same code as tools/gpu_manual/tpms.cu in Campfire, which checks it against transform()
  // BEGIN GPU
  @Override
  public String getGPUCode(FlameTransformationContext context) {
    return ""
        + "float tp_c = (__tpms_cell == 0.f) ? 1.f : __tpms_cell;\n"
        + "float tp_sz = fabsf(__tpms_size);\n"
        + "float tp_x, tp_y, tp_z;\n"
        + "int tp_surf = (int) __tpms_surface;\n"
        + "if ((int) __tpms_mode == 1) {\n"
        + "  tp_x = __x; tp_y = __y; tp_z = __z;\n"
        + "} else if ((int) __tpms_bounds == 1) {\n"
        + "  float tp_cz = 2.f * RANDFLOAT() - 1.f;\n"
        + "  float tp_a = 2.f * M_PI_F * RANDFLOAT();\n"
        + "  float tp_r = tp_sz * cbrtf(RANDFLOAT());\n"
        + "  float tp_sr = sqrtf(fmaxf(0.f, 1.f - tp_cz * tp_cz));\n"
        + "  tp_x = tp_r * tp_sr * cosf(tp_a); tp_y = tp_r * tp_sr * sinf(tp_a); tp_z = tp_r * tp_cz;\n"
        + "} else {\n"
        + "  tp_x = tp_sz * (2.f * RANDFLOAT() - 1.f);\n"
        + "  tp_y = tp_sz * (2.f * RANDFLOAT() - 1.f);\n"
        + "  tp_z = tp_sz * (2.f * RANDFLOAT() - 1.f);\n"
        + "}\n"
        + "float tp_k = 2.f * M_PI_F / tp_c;\n"
        + "float tp_u = tp_x * tp_k, tp_v = tp_y * tp_k, tp_w = tp_z * tp_k;\n"
        + "float4 tp_e;\n"
        + "tpms_eval(tp_surf, tp_u, tp_v, tp_w, &tp_e);\n"
        + "float tp_side = ((tp_e.x - __tpms_level) < 0.f) ? 0.25f : 0.75f;\n"
        + "int tp_n = (int) __tpms_steps; if (tp_n < 1) tp_n = 1; if (tp_n > 32) tp_n = 32;\n"
        + "for (int tp_i = 0; tp_i < 32; tp_i++) {\n"
        + "  if (tp_i < tp_n) {\n"
        + "    float tp_g2 = tp_e.y * tp_e.y + tp_e.z * tp_e.z + tp_e.w * tp_e.w;\n"
        + "    if (tp_g2 >= 1e-12f) {\n"
        + "      float tp_d = (tp_e.x - __tpms_level) / tp_g2;\n"
        + "      float tp_st = fabsf(tp_d) * sqrtf(tp_g2);\n"
        + "      if (tp_st > 0.5f * M_PI_F) tp_d *= 0.5f * M_PI_F / tp_st;\n"
        + "      tp_u -= tp_d * tp_e.y; tp_v -= tp_d * tp_e.z; tp_w -= tp_d * tp_e.w;\n"
        + "      tpms_eval(tp_surf, tp_u, tp_v, tp_w, &tp_e);\n"
        + "    } else tp_n = tp_i;\n"
        + "  }\n"
        + "}\n"
        + "float tp_g = sqrtf(tp_e.y * tp_e.y + tp_e.z * tp_e.z + tp_e.w * tp_e.w);\n"
        + "if (tp_g < 1e-9f || fabsf(tp_e.x - __tpms_level) / tp_g > 0.05f) {\n"
        + "  __doHide = true;\n"
        + "} else {\n"
        + "  float tp_nx = tp_e.y / tp_g, tp_ny = tp_e.z / tp_g, tp_nz = tp_e.w / tp_g;\n"
        + "  float tp_ox = tp_u / tp_k, tp_oy = tp_v / tp_k, tp_oz = tp_w / tp_k;\n"
        + "  if ((int) __tpms_mode == 0 && (((int) __tpms_bounds == 1) ? tp_ox * tp_ox + tp_oy * tp_oy + tp_oz * tp_oz > tp_sz * tp_sz : fmaxf(fabsf(tp_ox), fmaxf(fabsf(tp_oy), fabsf(tp_oz))) > tp_sz)) {\n"
        + "    __doHide = true;\n"
        + "  } else {\n"
        + "  if (__tpms_thickness != 0.f) {\n"
        + "    float tp_o = __tpms_thickness * (RANDFLOAT() - 0.5f);\n"
        + "    tp_ox += tp_o * tp_nx; tp_oy += tp_o * tp_ny; tp_oz += tp_o * tp_nz;\n"
        + "  }\n"
        + "  __doHide = false;\n"
        + "  __px += __tpms * tp_ox;\n"
        + "  __py += __tpms * tp_oy;\n"
        + "  __pz += __tpms * tp_oz;\n"
        + "  int tp_dc = (int) __tpms_direct_color;\n"
        + "  if (tp_dc == 1) __pal = acosf(fminf(1.f, fabsf(tp_nz))) / (0.5f * M_PI_F);\n"
        + "  else if (tp_dc == 2) __pal = tp_side;\n"
        + "  else if (tp_dc == 3) { float tp_h = (tp_sz > 0.f) ? 0.5f + 0.5f * tp_oz / tp_sz : 0.5f; __pal = fminf(1.f, fmaxf(0.f, tp_h)); }\n"
        + "  else if (tp_dc == 4) { float tp_r = (tp_sz > 0.f) ? sqrtf(tp_ox * tp_ox + tp_oy * tp_oy + tp_oz * tp_oz) / (tp_sz * 1.7320508f) : 0.f; __pal = fminf(1.f, tp_r); }\n"
        + "  }\n"
        + "}\n";
  }

  @Override
  public String getGPUFunctions(FlameTransformationContext context) {
    return ""
        + "__device__ void tpms_eval(int s, float u, float v, float w, float4 *o) {\n"
        + "  float su = sinf(u), cu = cosf(u), sv = sinf(v), cv = cosf(v), sw = sinf(w), cw = cosf(w);\n"
        + "  if (s == 1) {\n"
        + "    *o = make_float4(cu + cv + cw, -su, -sv, -sw);\n"
        + "  } else if (s == 2) {\n"
        + "    *o = make_float4(su * sv * sw + su * cv * cw + cu * sv * cw + cu * cv * sw,\n"
        + "      cu * sv * sw + cu * cv * cw - su * sv * cw - su * cv * sw,\n"
        + "      su * cv * sw - su * sv * cw + cu * cv * cw - cu * sv * sw,\n"
        + "      su * sv * cw - su * cv * sw - cu * sv * sw + cu * cv * cw);\n"
        + "  } else if (s == 3) {\n"
        + "    *o = make_float4(3.f * (cu + cv + cw) + 4.f * cu * cv * cw, -3.f * su - 4.f * su * cv * cw, -3.f * sv - 4.f * cu * sv * cw, -3.f * sw - 4.f * cu * cv * sw);\n"
        + "  } else if (s == 4) {\n"
        + "    float s2u = sinf(2.f * u), c2u = cosf(2.f * u), s2v = sinf(2.f * v), c2v = cosf(2.f * v), s2w = sinf(2.f * w), c2w = cosf(2.f * w);\n"
        + "    *o = make_float4(0.5f * (s2u * cv * sw + s2v * cw * su + s2w * cu * sv) - 0.5f * (c2u * c2v + c2v * c2w + c2w * c2u) + 0.15f,\n"
        + "      0.5f * (2.f * c2u * cv * sw + s2v * cw * cu - s2w * su * sv) + s2u * (c2v + c2w),\n"
        + "      0.5f * (-s2u * sv * sw + 2.f * c2v * cw * su + s2w * cu * cv) + s2v * (c2u + c2w),\n"
        + "      0.5f * (s2u * cv * cw - s2v * sw * su + 2.f * c2w * cu * sv) + s2w * (c2u + c2v));\n"
        + "  } else if (s == 5) {\n"
        + "    *o = make_float4(2.f * (cu * cv + cv * cw + cw * cu) - (cosf(2.f * u) + cosf(2.f * v) + cosf(2.f * w)),\n"
        + "      -2.f * su * (cv + cw) + 2.f * sinf(2.f * u), -2.f * sv * (cu + cw) + 2.f * sinf(2.f * v), -2.f * sw * (cu + cv) + 2.f * sinf(2.f * w));\n"
        + "  } else if (s == 6) {\n"
        + "    float s2u = sinf(2.f * u), c2u = cosf(2.f * u), s2v = sinf(2.f * v), c2v = cosf(2.f * v), s2w = sinf(2.f * w), c2w = cosf(2.f * w);\n"
        + "    *o = make_float4(c2u * sv * cw + cu * c2v * sw + su * cv * c2w,\n"
        + "      -2.f * s2u * sv * cw - su * c2v * sw + cu * cv * c2w,\n"
        + "      c2u * cv * cw - 2.f * cu * s2v * sw - su * sv * c2w,\n"
        + "      -c2u * sv * sw + cu * c2v * cw - 2.f * su * cv * s2w);\n"
        + "  } else {\n"
        + "    *o = make_float4(su * cv + sv * cw + sw * cu, cu * cv - sw * su, -su * sv + cv * cw, -sv * sw + cw * cu);\n"
        + "  }\n"
        + "}\n";
  }
  // END GPU

  @Override
  public String getName() {
    return "tpms";
  }

  @Override
  public VariationFuncType[] getVariationTypes() {
    return new VariationFuncType[] { VariationFuncType.VARTYPE_3D, VariationFuncType.VARTYPE_BASE_SHAPE, VariationFuncType.VARTYPE_DC, VariationFuncType.VARTYPE_SUPPORTS_GPU };
  }
}
