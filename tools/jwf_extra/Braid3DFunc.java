/*
  JWildfire - an image and animation processor written in Java
  Copyright (C) 1995-2026 Andreas Maschke

  braid3D: Brad Stefanov (snicker02), 2026, with Campfire

  This is free software; you can redistribute it and/or modify it under the terms of the GNU Lesser
  General Public License as published by the Free Software Foundation; either version 2.1 of the
  License, or (at your option) any later version.
*/
package org.jwildfire.create.tina.variation;

import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;

/**
 * braid3D v1.0: plaits, ropes and cables, as tube surfaces (a random point on a random strand, whatever the input).
 *
 * <p>The strands run along x, from -length/2 to length/2; strand k of n is shifted by 2 pi k / n along the twist
 * (twist turns per unit length):
 * <ul>
 * <li>style 0 plait: strand k follows (s, spread sin(t_k), spread sin(2 t_k) / 2), t_k = 2 pi twist s + 2 pi k / n:
 * the three-strand braid of hair and bread (other counts interweave the same way).</li>
 * <li>style 1 rope: strand k is a helix of radius spread around the x axis.</li>
 * <li>style 2 cable: a rope whose strands are themselves ropes of ply fibres, twisted ply_twist times faster
 * the other way round, as in laid rope.</li>
 * <li>style 3 wave: the strands weave up and down through each other side by side, spread apart along y.</li>
 * </ul>
 * thickness is the radius of each tube. ring 1 bends the axis into a circle of circumference length (the twist is
 * rounded so the ends meet): a wreath or a torus knot of strands.
 *
 * <p>direct_color: 0 off, 1 by strand (and fibre), 2 along the length, 3 around the tube.
 */
public class Braid3DFunc extends VariationFunc implements SupportsGPU {
  private static final long serialVersionUID = 1L;

  private static final String PARAM_STYLE = "style";
  private static final String PARAM_STRANDS = "strands";
  private static final String PARAM_LENGTH = "length";
  private static final String PARAM_TWIST = "twist";
  private static final String PARAM_SPREAD = "spread";
  private static final String PARAM_THICKNESS = "thickness";
  private static final String PARAM_PLY = "ply";
  private static final String PARAM_PLY_TWIST = "ply_twist";
  private static final String PARAM_RING = "ring";
  private static final String PARAM_DIRECT_COLOR = "direct_color";

  private static final String[] paramNames = { PARAM_STYLE, PARAM_STRANDS, PARAM_LENGTH, PARAM_TWIST, PARAM_SPREAD, PARAM_THICKNESS, PARAM_PLY, PARAM_PLY_TWIST, PARAM_RING, PARAM_DIRECT_COLOR };

  private int style = 0;
  private int strands = 3;
  private double length = 4.0;
  private double twist = 0.5;
  private double spread = 0.3;
  private double thickness = 0.09;
  private int ply = 3;
  private double ply_twist = 3.0;
  private int ring = 0;
  private int direct_color = 1;

  private double omega; // radians of twist per unit length

  @Override
  public void init(FlameTransformationContext pContext, org.jwildfire.create.tina.base.Layer pLayer, XForm pXForm, double pAmount) {
    omega = 2.0 * Math.PI * twist;
    if (ring == 1 && length != 0.0) {
      // whole turns over the length, so the ends meet
      double turns = Math.rint(twist * Math.abs(length));
      if (turns == 0.0) {
        turns = twist < 0.0 ? -1.0 : 1.0;
      }
      omega = 2.0 * Math.PI * turns / Math.abs(length);
    }
  }

  /** the centre line of strand k at s: out = { x, y, z, dx, dy, dz } (point and derivative) */
  private void centre(int k, int n, double s, double[] out) {
    double t = omega * s + 2.0 * Math.PI * k / n;
    double ct = Math.cos(t), st = Math.sin(t);
    out[0] = s;
    out[3] = 1.0;
    if (style == 0) {
      out[1] = spread * st;
      out[2] = 0.5 * spread * Math.sin(2.0 * t);
      out[4] = spread * omega * ct;
      out[5] = spread * omega * Math.cos(2.0 * t);
    }
    else if (style == 3) {
      // side by side across y, weaving over and under: neighbours in opposite phase
      double y0 = spread * (k - 0.5 * (n - 1));
      double ph = omega * s + ((k & 1) == 0 ? 0.0 : Math.PI);
      out[1] = y0;
      out[2] = 0.5 * spread * Math.sin(ph);
      out[4] = 0.0;
      out[5] = 0.5 * spread * omega * Math.cos(ph);
    }
    else {
      out[1] = spread * ct;
      out[2] = spread * st;
      out[4] = -spread * omega * st;
      out[5] = spread * omega * ct;
    }
  }

  @Override
  public void transform(FlameTransformationContext pContext, XForm pXForm, XYZPoint pAffineTP, XYZPoint pVarTP, double pAmount) {
    int n = strands < 1 ? 1 : strands;
    int k = (int) (pContext.random() * n);
    if (k >= n) {
      k = n - 1;
    }
    double L = Math.abs(length);
    double s = L * (pContext.random() - 0.5);
    double al = 2.0 * Math.PI * pContext.random();
    double[] c = new double[6];
    centre(k, n, s, c);
    // a frame across the strand: N perpendicular to the tangent and to a reference axis, B = T x N
    double tl = Math.sqrt(c[3] * c[3] + c[4] * c[4] + c[5] * c[5]);
    double tx = c[3] / tl, ty = c[4] / tl, tz = c[5] / tl;
    double rx = 0.0, ry = 0.0, rz = 1.0;
    if (Math.abs(tz) > 0.9) {
      ry = 1.0;
      rz = 0.0;
    }
    // N = r x T
    double nx = ry * tz - rz * ty, ny = rz * tx - rx * tz, nz = rx * ty - ry * tx;
    double nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx /= nl;
    ny /= nl;
    nz /= nl;
    double bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    double px = c[0], py = c[1], pz = c[2];
    double r = thickness;
    int fibre = 0;
    if (style == 2) {
      // the strand is a rope of ply fibres, laid the other way
      int m = ply < 1 ? 1 : ply;
      fibre = (int) (pContext.random() * m);
      if (fibre >= m) {
        fibre = m - 1;
      }
      double ps = -ply_twist * omega * s + 2.0 * Math.PI * fibre / m;
      double rho = m == 1 ? 0.0 : thickness * 0.55;
      px += rho * (Math.cos(ps) * nx + Math.sin(ps) * bx);
      py += rho * (Math.cos(ps) * ny + Math.sin(ps) * by);
      pz += rho * (Math.cos(ps) * nz + Math.sin(ps) * bz);
      r = m == 1 ? thickness : thickness * 0.5;
    }
    double ca = Math.cos(al), sa = Math.sin(al);
    px += r * (ca * nx + sa * bx);
    py += r * (ca * ny + sa * by);
    pz += r * (ca * nz + sa * bz);
    if (ring == 1 && L > 0.0) {
      // bend the axis into a circle of circumference L
      double R = L / (2.0 * Math.PI);
      double be = px / R;
      double rr = R + py;
      px = rr * Math.cos(be);
      py = rr * Math.sin(be);
    }
    pVarTP.x += pAmount * px;
    pVarTP.y += pAmount * py;
    pVarTP.z += pAmount * pz;
    if (direct_color == 1) {
      int m = style == 2 ? (ply < 1 ? 1 : ply) : 1;
      pVarTP.color = (k * m + fibre + 0.5) / (n * m);
    }
    else if (direct_color == 2) {
      pVarTP.color = L > 0.0 ? s / L + 0.5 : 0.5;
    }
    else if (direct_color == 3) {
      pVarTP.color = al / (2.0 * Math.PI);
    }
  }

  @Override
  public String[] getParameterNames() {
    return paramNames;
  }

  @Override
  public Object[] getParameterValues() {
    return new Object[] { style, strands, length, twist, spread, thickness, ply, ply_twist, ring, direct_color };
  }

  @Override
  public void setParameter(String pName, double pValue) {
    if (PARAM_STYLE.equalsIgnoreCase(pName))
      style = Math.max(0, Math.min(3, (int) pValue));
    else if (PARAM_STRANDS.equalsIgnoreCase(pName))
      strands = Math.max(1, Math.min(64, (int) pValue));
    else if (PARAM_LENGTH.equalsIgnoreCase(pName))
      length = pValue;
    else if (PARAM_TWIST.equalsIgnoreCase(pName))
      twist = pValue;
    else if (PARAM_SPREAD.equalsIgnoreCase(pName))
      spread = pValue;
    else if (PARAM_THICKNESS.equalsIgnoreCase(pName))
      thickness = pValue;
    else if (PARAM_PLY.equalsIgnoreCase(pName))
      ply = Math.max(1, Math.min(16, (int) pValue));
    else if (PARAM_PLY_TWIST.equalsIgnoreCase(pName))
      ply_twist = pValue;
    else if (PARAM_RING.equalsIgnoreCase(pName))
      ring = Math.max(0, Math.min(1, (int) pValue));
    else if (PARAM_DIRECT_COLOR.equalsIgnoreCase(pName))
      direct_color = Math.max(0, Math.min(3, (int) pValue));
    else
      throw new IllegalArgumentException(pName);
  }

  @Override
  public void randomize() {
    style = (int) (Math.random() * 4);
    strands = style == 0 ? 3 : 2 + (int) (Math.random() * 6);
    length = 2.0 + Math.random() * 6.0;
    twist = 0.2 + Math.random() * 1.2;
    spread = 0.15 + Math.random() * 0.35;
    thickness = 0.04 + Math.random() * 0.1;
    ply = 2 + (int) (Math.random() * 4);
    ply_twist = 1.0 + Math.random() * 4.0;
    ring = Math.random() < 0.4 ? 1 : 0;
    direct_color = 1 + (int) (Math.random() * 3);
  }

  // GPU (FARender): the same code as tools/gpu_manual/braid3D.cu in Campfire, which checks it against transform()
  // BEGIN GPU
  @Override
  public String getGPUCode(FlameTransformationContext context) {
    return ""
        + "int br_style = (int) __braid3D_style;\n"
        + "float br_om = 2.f * M_PI_F * __braid3D_twist;\n"
        + "if ((int) __braid3D_ring == 1 && __braid3D_length != 0.f) {\n"
        + "  float br_turns = rintf(__braid3D_twist * fabsf(__braid3D_length));\n"
        + "  if (br_turns == 0.f) br_turns = (__braid3D_twist < 0.f) ? -1.f : 1.f;\n"
        + "  br_om = 2.f * M_PI_F * br_turns / fabsf(__braid3D_length);\n"
        + "}\n"
        + "int br_n = (int) __braid3D_strands; if (br_n < 1) br_n = 1;\n"
        + "int br_k = (int) (RANDFLOAT() * (float) br_n); if (br_k >= br_n) br_k = br_n - 1;\n"
        + "float br_L = fabsf(__braid3D_length);\n"
        + "float br_s = br_L * (RANDFLOAT() - 0.5f);\n"
        + "float br_al = 2.f * M_PI_F * RANDFLOAT();\n"
        + "float br_sp = __braid3D_spread;\n"
        + "float br_t = br_om * br_s + 2.f * M_PI_F * (float) br_k / (float) br_n;\n"
        + "float br_ct = cosf(br_t), br_st = sinf(br_t);\n"
        + "float br_c0 = br_s, br_c1, br_c2, br_c3 = 1.f, br_c4, br_c5;\n"
        + "if (br_style == 0) {\n"
        + "  br_c1 = br_sp * br_st; br_c2 = 0.5f * br_sp * sinf(2.f * br_t);\n"
        + "  br_c4 = br_sp * br_om * br_ct; br_c5 = br_sp * br_om * cosf(2.f * br_t);\n"
        + "} else if (br_style == 3) {\n"
        + "  float br_y0 = br_sp * ((float) br_k - 0.5f * (float) (br_n - 1));\n"
        + "  float br_ph = br_om * br_s + (((br_k & 1) == 0) ? 0.f : M_PI_F);\n"
        + "  br_c1 = br_y0; br_c2 = 0.5f * br_sp * sinf(br_ph);\n"
        + "  br_c4 = 0.f; br_c5 = 0.5f * br_sp * br_om * cosf(br_ph);\n"
        + "} else {\n"
        + "  br_c1 = br_sp * br_ct; br_c2 = br_sp * br_st;\n"
        + "  br_c4 = -br_sp * br_om * br_st; br_c5 = br_sp * br_om * br_ct;\n"
        + "}\n"
        + "float br_tl = sqrtf(br_c3 * br_c3 + br_c4 * br_c4 + br_c5 * br_c5);\n"
        + "float br_tx = br_c3 / br_tl, br_ty = br_c4 / br_tl, br_tz = br_c5 / br_tl;\n"
        + "float br_rx = 0.f, br_ry = 0.f, br_rz = 1.f;\n"
        + "if (fabsf(br_tz) > 0.9f) { br_ry = 1.f; br_rz = 0.f; }\n"
        + "float br_nx = br_ry * br_tz - br_rz * br_ty, br_ny = br_rz * br_tx - br_rx * br_tz, br_nz = br_rx * br_ty - br_ry * br_tx;\n"
        + "float br_nl = sqrtf(br_nx * br_nx + br_ny * br_ny + br_nz * br_nz);\n"
        + "br_nx /= br_nl; br_ny /= br_nl; br_nz /= br_nl;\n"
        + "float br_bx = br_ty * br_nz - br_tz * br_ny, br_by = br_tz * br_nx - br_tx * br_nz, br_bz = br_tx * br_ny - br_ty * br_nx;\n"
        + "float br_px = br_c0, br_py = br_c1, br_pz = br_c2;\n"
        + "float br_r = __braid3D_thickness;\n"
        + "int br_fib = 0;\n"
        + "int br_m = (int) __braid3D_ply; if (br_m < 1) br_m = 1;\n"
        + "if (br_style == 2) {\n"
        + "  br_fib = (int) (RANDFLOAT() * (float) br_m); if (br_fib >= br_m) br_fib = br_m - 1;\n"
        + "  float br_ps = -__braid3D_ply_twist * br_om * br_s + 2.f * M_PI_F * (float) br_fib / (float) br_m;\n"
        + "  float br_rho = (br_m == 1) ? 0.f : __braid3D_thickness * 0.55f;\n"
        + "  float br_cp = cosf(br_ps), br_sps = sinf(br_ps);\n"
        + "  br_px += br_rho * (br_cp * br_nx + br_sps * br_bx);\n"
        + "  br_py += br_rho * (br_cp * br_ny + br_sps * br_by);\n"
        + "  br_pz += br_rho * (br_cp * br_nz + br_sps * br_bz);\n"
        + "  br_r = (br_m == 1) ? __braid3D_thickness : __braid3D_thickness * 0.5f;\n"
        + "}\n"
        + "float br_ca = cosf(br_al), br_sa = sinf(br_al);\n"
        + "br_px += br_r * (br_ca * br_nx + br_sa * br_bx);\n"
        + "br_py += br_r * (br_ca * br_ny + br_sa * br_by);\n"
        + "br_pz += br_r * (br_ca * br_nz + br_sa * br_bz);\n"
        + "if ((int) __braid3D_ring == 1 && br_L > 0.f) {\n"
        + "  float br_R = br_L / (2.f * M_PI_F);\n"
        + "  float br_be = br_px / br_R, br_rr = br_R + br_py;\n"
        + "  br_px = br_rr * cosf(br_be); br_py = br_rr * sinf(br_be);\n"
        + "}\n"
        + "__px += __braid3D * br_px;\n"
        + "__py += __braid3D * br_py;\n"
        + "__pz += __braid3D * br_pz;\n"
        + "int br_dc = (int) __braid3D_direct_color;\n"
        + "if (br_dc == 1) { int br_mm = (br_style == 2) ? br_m : 1; __pal = ((float) (br_k * br_mm + br_fib) + 0.5f) / (float) (br_n * br_mm); }\n"
        + "else if (br_dc == 2) { __pal = (br_L > 0.f) ? br_s / br_L + 0.5f : 0.5f; }\n"
        + "else if (br_dc == 3) { __pal = br_al / (2.f * M_PI_F); }\n";
  }

  @Override
  public String getGPUFunctions(FlameTransformationContext context) {
    return ""
        + "";
  }
  // END GPU

  @Override
  public String getName() {
    return "braid3D";
  }

  @Override
  public VariationFuncType[] getVariationTypes() {
    return new VariationFuncType[] { VariationFuncType.VARTYPE_3D, VariationFuncType.VARTYPE_BASE_SHAPE, VariationFuncType.VARTYPE_DC, VariationFuncType.VARTYPE_SUPPORTS_GPU };
  }
}
