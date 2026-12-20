/*
  JWildfire - an image and animation processor written in Java
  Copyright (C) 1995-2026 Andreas Maschke

  hopf_fibration: Brad Stefanov (snicker02), 2026, with Campfire

  This is free software; you can redistribute it and/or modify it under the terms of the GNU Lesser
  General Public License as published by the Free Software Foundation; either version 2.1 of the
  License, or (at your option) any later version.
*/
package org.jwildfire.create.tina.variation;

import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;

/**
 * hopf_fibration v1.0: the Hopf fibration of the 3-sphere, stereographically projected into space.
 *
 * <p>Every point of the ordinary sphere S2 (the base) has a great circle of the 3-sphere S3 above it (its fibre);
 * any two fibres are linked once, and the fibres over a circle of the base fill a torus (a Clifford torus over the
 * equator). A point on fibre t of base point (polar angle theta, azimuth phi) is
 * (cos(theta/2) cos t, cos(theta/2) sin t, sin(theta/2) cos(t + phi), sin(theta/2) sin(t + phi)), projected from
 * the pole (0, 0, 0, 1): (x1, x2, x3) / (1 - x4).
 *
 * <p>Modes (which base points):
 * <ul>
 * <li>0 rings (default): rings circles of latitude on the base, fibres base points on each; each ring's fibres
 * fill a torus, and the tori nest.</li>
 * <li>1 random: base points anywhere in the band of latitudes the rings span.</li>
 * <li>2 input: the input point (x, y), mapped onto the base by inverse stereographic projection (input_scale is
 * the radius that goes to the equator): any flame, lifted into circles.</li>
 * </ul>
 * band (0 to 1) is the share of the latitudes the rings span (1: pole to pole, 0: all on the equator); twist turns
 * each ring's fibres by that many radians relative to the previous ring. thickness spreads each base point over a
 * small disc, so each fibre becomes a thin solid torus (for solid rendering). rotate turns the 3-sphere in the
 * (x1, x4) plane before projecting, rotate2 in the (x2, x3) plane: the projection seen from elsewhere (animate
 * these). Points that project farther than 100 from the centre are hidden.
 *
 * <p>direct_color: 0 off, 1 by the base point's azimuth (each fibre of a ring its colour), 2 by its latitude
 * (each torus its colour), 3 along the fibre.
 */
public class HopfFibrationFunc extends VariationFunc implements SupportsGPU {
  private static final long serialVersionUID = 1L;

  private static final String PARAM_MODE = "mode";
  private static final String PARAM_RINGS = "rings";
  private static final String PARAM_FIBERS = "fibers";
  private static final String PARAM_BAND = "band";
  private static final String PARAM_TWIST = "twist";
  private static final String PARAM_THICKNESS = "thickness";
  private static final String PARAM_ROTATE = "rotate";
  private static final String PARAM_ROTATE2 = "rotate2";
  private static final String PARAM_INPUT_SCALE = "input_scale";
  private static final String PARAM_DIRECT_COLOR = "direct_color";

  private static final String[] paramNames = { PARAM_MODE, PARAM_RINGS, PARAM_FIBERS, PARAM_BAND, PARAM_TWIST, PARAM_THICKNESS, PARAM_ROTATE, PARAM_ROTATE2, PARAM_INPUT_SCALE, PARAM_DIRECT_COLOR };

  private int mode = 0;
  private int rings = 4;
  private int fibers = 18;
  private double band = 0.8;
  private double twist = 0.3;
  private double thickness = 0.02;
  private double rotate = 0.0;
  private double rotate2 = 0.0;
  private double input_scale = 1.0;
  private int direct_color = 1;

  private static final double MAX_R = 100.0;

  @Override
  public void transform(FlameTransformationContext pContext, XForm pXForm, XYZPoint pAffineTP, XYZPoint pVarTP, double pAmount) {
    double theta, phi;
    int nr = rings < 1 ? 1 : rings;
    int nf = fibers < 1 ? 1 : fibers;
    double b = band < 0.0 ? 0.0 : (band > 1.0 ? 1.0 : band);
    if (mode == 2) {
      // inverse stereographic projection of the input point onto the base sphere
      double s = input_scale == 0.0 ? 1.0 : input_scale;
      double r = Math.sqrt(pAffineTP.x * pAffineTP.x + pAffineTP.y * pAffineTP.y) / Math.abs(s);
      theta = 2.0 * Math.atan(r);
      phi = Math.atan2(pAffineTP.y, pAffineTP.x);
    }
    else if (mode == 1) {
      // uniform on the band of the sphere the rings span
      double c0 = Math.cos(Math.PI * 0.5 * (1.0 - b));
      double cz = c0 * (2.0 * pContext.random() - 1.0);
      theta = Math.acos(cz);
      phi = 2.0 * Math.PI * pContext.random();
    }
    else {
      int ri = (int) (pContext.random() * nr);
      if (ri >= nr) {
        ri = nr - 1;
      }
      int fi = (int) (pContext.random() * nf);
      if (fi >= nf) {
        fi = nf - 1;
      }
      theta = Math.PI * 0.5 + b * Math.PI * ((ri + 1.0) / (nr + 1.0) - 0.5);
      phi = 2.0 * Math.PI * fi / nf + twist * ri;
    }
    if (thickness != 0.0) {
      // a small disc of base points around this one
      double a = 2.0 * Math.PI * pContext.random();
      double rr = thickness * Math.sqrt(pContext.random());
      theta += rr * Math.cos(a);
      phi += rr * Math.sin(a) / Math.max(0.05, Math.sin(theta));
    }
    double t = 2.0 * Math.PI * pContext.random();
    double ch = Math.cos(theta * 0.5), sh = Math.sin(theta * 0.5);
    double x1 = ch * Math.cos(t);
    double x2 = ch * Math.sin(t);
    double x3 = sh * Math.cos(t + phi);
    double x4 = sh * Math.sin(t + phi);
    if (rotate != 0.0) {
      double c = Math.cos(rotate), s = Math.sin(rotate);
      double nx1 = c * x1 - s * x4;
      x4 = s * x1 + c * x4;
      x1 = nx1;
    }
    if (rotate2 != 0.0) {
      double c = Math.cos(rotate2), s = Math.sin(rotate2);
      double nx2 = c * x2 - s * x3;
      x3 = s * x2 + c * x3;
      x2 = nx2;
    }
    double den = 1.0 - x4;
    double k = den > 1e-9 ? 1.0 / den : 1e9;
    double px = x1 * k, py = x2 * k, pz = x3 * k;
    if (px * px + py * py + pz * pz > MAX_R * MAX_R) {
      pVarTP.doHide = true;
      return;
    }
    // the flag stays with the point: clear it (as JWildfire's hiding variations do)
    pVarTP.doHide = false;
    pVarTP.x += pAmount * px;
    pVarTP.y += pAmount * py;
    pVarTP.z += pAmount * pz;
    if (direct_color == 1) {
      double c = phi / (2.0 * Math.PI);
      pVarTP.color = c - Math.floor(c);
    }
    else if (direct_color == 2) {
      double c = theta / Math.PI;
      pVarTP.color = c < 0.0 ? 0.0 : (c > 1.0 ? 1.0 : c);
    }
    else if (direct_color == 3) {
      pVarTP.color = t / (2.0 * Math.PI);
    }
  }

  @Override
  public String[] getParameterNames() {
    return paramNames;
  }

  @Override
  public Object[] getParameterValues() {
    return new Object[] { mode, rings, fibers, band, twist, thickness, rotate, rotate2, input_scale, direct_color };
  }

  @Override
  public void setParameter(String pName, double pValue) {
    if (PARAM_MODE.equalsIgnoreCase(pName))
      mode = Math.max(0, Math.min(2, (int) pValue));
    else if (PARAM_RINGS.equalsIgnoreCase(pName))
      rings = Math.max(1, Math.min(64, (int) pValue));
    else if (PARAM_FIBERS.equalsIgnoreCase(pName))
      fibers = Math.max(1, Math.min(512, (int) pValue));
    else if (PARAM_BAND.equalsIgnoreCase(pName))
      band = pValue;
    else if (PARAM_TWIST.equalsIgnoreCase(pName))
      twist = pValue;
    else if (PARAM_THICKNESS.equalsIgnoreCase(pName))
      thickness = pValue;
    else if (PARAM_ROTATE.equalsIgnoreCase(pName))
      rotate = pValue;
    else if (PARAM_ROTATE2.equalsIgnoreCase(pName))
      rotate2 = pValue;
    else if (PARAM_INPUT_SCALE.equalsIgnoreCase(pName))
      input_scale = pValue;
    else if (PARAM_DIRECT_COLOR.equalsIgnoreCase(pName))
      direct_color = Math.max(0, Math.min(3, (int) pValue));
    else
      throw new IllegalArgumentException(pName);
  }

  @Override
  public void randomize() {
    mode = Math.random() < 0.75 ? 0 : (Math.random() < 0.5 ? 1 : 2);
    rings = 1 + (int) (Math.random() * 7);
    fibers = 6 + (int) (Math.random() * 40);
    band = 0.2 + Math.random() * 0.8;
    twist = Math.random() < 0.4 ? 0.0 : Math.random() * 2.0 - 1.0;
    thickness = Math.random() < 0.5 ? 0.0 : Math.random() * 0.06;
    rotate = Math.random() < 0.5 ? 0.0 : Math.random() * 1.5 - 0.75;
    rotate2 = Math.random() < 0.6 ? 0.0 : Math.random() * 6.28;
    input_scale = 0.5 + Math.random() * 1.5;
    direct_color = 1 + (int) (Math.random() * 3);
  }

  // GPU (FARender): the same code as tools/gpu_manual/hopf_fibration.cu in Campfire, which checks it against transform()
  // BEGIN GPU
  @Override
  public String getGPUCode(FlameTransformationContext context) {
    return ""
        + "float hf_theta, hf_phi;\n"
        + "int hf_nr = (int) __hopf_fibration_rings; if (hf_nr < 1) hf_nr = 1;\n"
        + "int hf_nf = (int) __hopf_fibration_fibers; if (hf_nf < 1) hf_nf = 1;\n"
        + "float hf_b = fminf(1.f, fmaxf(0.f, __hopf_fibration_band));\n"
        + "int hf_mode = (int) __hopf_fibration_mode;\n"
        + "if (hf_mode == 2) {\n"
        + "  float hf_s = (__hopf_fibration_input_scale == 0.f) ? 1.f : __hopf_fibration_input_scale;\n"
        + "  float hf_r = sqrtf(__x * __x + __y * __y) / fabsf(hf_s);\n"
        + "  hf_theta = 2.f * atanf(hf_r);\n"
        + "  hf_phi = atan2f(__y, __x);\n"
        + "} else if (hf_mode == 1) {\n"
        + "  float hf_c0 = cosf(M_PI_F * 0.5f * (1.f - hf_b));\n"
        + "  float hf_cz = hf_c0 * (2.f * RANDFLOAT() - 1.f);\n"
        + "  hf_theta = acosf(hf_cz);\n"
        + "  hf_phi = 2.f * M_PI_F * RANDFLOAT();\n"
        + "} else {\n"
        + "  int hf_ri = (int) (RANDFLOAT() * (float) hf_nr); if (hf_ri >= hf_nr) hf_ri = hf_nr - 1;\n"
        + "  int hf_fi = (int) (RANDFLOAT() * (float) hf_nf); if (hf_fi >= hf_nf) hf_fi = hf_nf - 1;\n"
        + "  hf_theta = M_PI_F * 0.5f + hf_b * M_PI_F * (((float) hf_ri + 1.f) / ((float) hf_nr + 1.f) - 0.5f);\n"
        + "  hf_phi = 2.f * M_PI_F * (float) hf_fi / (float) hf_nf + __hopf_fibration_twist * (float) hf_ri;\n"
        + "}\n"
        + "if (__hopf_fibration_thickness != 0.f) {\n"
        + "  float hf_a = 2.f * M_PI_F * RANDFLOAT();\n"
        + "  float hf_rr = __hopf_fibration_thickness * sqrtf(RANDFLOAT());\n"
        + "  hf_theta += hf_rr * cosf(hf_a);\n"
        + "  hf_phi += hf_rr * sinf(hf_a) / fmaxf(0.05f, sinf(hf_theta));\n"
        + "}\n"
        + "float hf_t = 2.f * M_PI_F * RANDFLOAT();\n"
        + "float hf_ch = cosf(hf_theta * 0.5f), hf_sh = sinf(hf_theta * 0.5f);\n"
        + "float hf_x1 = hf_ch * cosf(hf_t), hf_x2 = hf_ch * sinf(hf_t), hf_x3 = hf_sh * cosf(hf_t + hf_phi), hf_x4 = hf_sh * sinf(hf_t + hf_phi);\n"
        + "if (__hopf_fibration_rotate != 0.f) {\n"
        + "  float hf_c = cosf(__hopf_fibration_rotate), hf_s2 = sinf(__hopf_fibration_rotate);\n"
        + "  float hf_n1 = hf_c * hf_x1 - hf_s2 * hf_x4;\n"
        + "  hf_x4 = hf_s2 * hf_x1 + hf_c * hf_x4; hf_x1 = hf_n1;\n"
        + "}\n"
        + "if (__hopf_fibration_rotate2 != 0.f) {\n"
        + "  float hf_c = cosf(__hopf_fibration_rotate2), hf_s2 = sinf(__hopf_fibration_rotate2);\n"
        + "  float hf_n2 = hf_c * hf_x2 - hf_s2 * hf_x3;\n"
        + "  hf_x3 = hf_s2 * hf_x2 + hf_c * hf_x3; hf_x2 = hf_n2;\n"
        + "}\n"
        + "float hf_den = 1.f - hf_x4;\n"
        + "float hf_k = (hf_den > 1e-9f) ? 1.f / hf_den : 1e9f;\n"
        + "float hf_px = hf_x1 * hf_k, hf_py = hf_x2 * hf_k, hf_pz = hf_x3 * hf_k;\n"
        + "if (hf_px * hf_px + hf_py * hf_py + hf_pz * hf_pz > 10000.f) {\n"
        + "  __doHide = true;\n"
        + "} else {\n"
        + "  __doHide = false;\n"
        + "  __px += __hopf_fibration * hf_px;\n"
        + "  __py += __hopf_fibration * hf_py;\n"
        + "  __pz += __hopf_fibration * hf_pz;\n"
        + "  int hf_dc = (int) __hopf_fibration_direct_color;\n"
        + "  if (hf_dc == 1) { float hf_c = hf_phi / (2.f * M_PI_F); __pal = hf_c - floorf(hf_c); }\n"
        + "  else if (hf_dc == 2) { __pal = fminf(1.f, fmaxf(0.f, hf_theta / M_PI_F)); }\n"
        + "  else if (hf_dc == 3) { __pal = hf_t / (2.f * M_PI_F); }\n"
        + "}\n";
  }

  @Override
  public String getGPUFunctions(FlameTransformationContext context) {
    return ""
        + "";
  }
  // END GPU

  @Override
  public String getName() {
    return "hopf_fibration";
  }

  @Override
  public VariationFuncType[] getVariationTypes() {
    return new VariationFuncType[] { VariationFuncType.VARTYPE_3D, VariationFuncType.VARTYPE_BASE_SHAPE, VariationFuncType.VARTYPE_DC, VariationFuncType.VARTYPE_SUPPORTS_GPU };
  }
}
