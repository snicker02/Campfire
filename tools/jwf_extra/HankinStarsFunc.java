/*
  JWildfire - an image and animation processor written in Java
  Copyright (C) 1995-2026 Andreas Maschke

  hankin_stars: Brad Stefanov (snicker02), 2026, with Campfire

  This is free software; you can redistribute it and/or modify it under the terms of the GNU Lesser
  General Public License as published by the Free Software Foundation; either version 2.1 of the
  License, or (at your option) any later version.
*/
package org.jwildfire.create.tina.variation;

import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;

/**
 * hankin_stars v1.0: Islamic star patterns by E. H. Hankin's "polygons in contact" method (1925): from each edge
 * of a tiling, two rays leave the edge's midpoint (or two contact points delta apart) at the contact angle to the
 * edge, into the tile, and stop where they meet the rays of the neighbouring edges. The rays of all the tiles join
 * into the strapwork of stars and rosettes.
 *
 * <p>tiling: 0 squares (4.4.4.4), 1 hexagons (6.6.6), 2 triangles (3.3.3.3.3.3), 3 octagons and squares (4.8.8),
 * 4 dodecagons and triangles (3.12.12), 5 hexagons and triangles (3.6.3.6). contact_angle (degrees, 0 to 90) sets
 * the stars: small angles give wide rosettes, large ones sharp stars. delta (a share of the edge) splits the
 * contact point in two, for doubled strapwork. width is the width of the straps; edges (0 to 1) is the share of
 * points drawn on the tiles' own edges instead (the tiling under the pattern).
 *
 * <p>mode: 0 pattern (default): a random strap of a block of cells x cells lattice cells around the origin
 * (size is the length of a lattice cell; an odd number of cells centres the block on the tile at the origin),
 * whatever the input. 1 follow: the strap is drawn in the cell the input
 * point falls into, so other transforms spread the pattern.
 *
 * <p>direct_color: 0 off, 1 by tile shape, 2 by the strap's direction, 3 along the strap (from the edge to the
 * star's point), 4 by lattice cell. z is passed through.
 */
public class HankinStarsFunc extends VariationFunc implements SupportsGPU {
  private static final long serialVersionUID = 1L;

  private static final String PARAM_TILING = "tiling";
  private static final String PARAM_CONTACT_ANGLE = "contact_angle";
  private static final String PARAM_DELTA = "delta";
  private static final String PARAM_WIDTH = "width";
  private static final String PARAM_EDGES = "edges";
  private static final String PARAM_SIZE = "size";
  private static final String PARAM_CELLS = "cells";
  private static final String PARAM_MODE = "mode";
  private static final String PARAM_DIRECT_COLOR = "direct_color";

  private static final String[] paramNames = { PARAM_TILING, PARAM_CONTACT_ANGLE, PARAM_DELTA, PARAM_WIDTH, PARAM_EDGES, PARAM_SIZE, PARAM_CELLS, PARAM_MODE, PARAM_DIRECT_COLOR };

  private int tiling = 3;
  private double contact_angle = 67.5;
  private double delta = 0.0;
  private double width = 0.012;
  private double edges = 0.0;
  private double size = 0.5;
  private int cells = 7;
  private int mode = 0;
  private int direct_color = 1;

  private static final double S3 = 1.7320508075688772;
  private static final double R2 = 1.4142135623730951;
  // e of 4.8.8 (lattice 1): 1 / (1 + sqrt 2); of 3.12.12: 1 / (2 + sqrt 3); of 3.6.3.6: 1/2
  private static final double E488 = 1.0 / (1.0 + R2);
  private static final double E31212 = 1.0 / (2.0 + S3);

  /**
   * The tiles of one lattice cell, per tiling: { lattice a1x, a1y, a2x, a2y }, then the tiles { cx, cy, n,
   * circumradius, angle of vertex 0 }.
   */
  private static final double[][] LATTICE = {
      { 1, 0, 0, 1 },
      { 1, 0, 0.5, 0.5 * S3 },
      { 1, 0, 0.5, 0.5 * S3 },
      { 1, 0, 0, 1 },
      { 1, 0, 0.5, 0.5 * S3 },
      { 1, 0, 0.5, 0.5 * S3 } };
  private static final double[][][] TILES = {
      { { 0, 0, 4, 0.5 * R2, 0.25 * Math.PI } },
      { { 0, 0, 6, 1.0 / S3, Math.PI / 6.0 } },
      { { 0.5, S3 / 6.0, 3, 1.0 / S3, 0.5 * Math.PI }, { 1.0, S3 / 3.0, 3, 1.0 / S3, -0.5 * Math.PI } },
      // the octagon (edges facing the axes), the square between four of them (a diamond)
      { { 0, 0, 8, 0.5 * E488 / 0.3826834323650898, Math.PI / 8.0 }, { 0.5, 0.5, 4, E488 / R2, 0.0 } },
      // the dodecagon (edges facing the six neighbours), the two triangles between three of them
      { { 0, 0, 12, 0.5 * E31212 / 0.25881904510252074, Math.PI / 12.0 }, { 0.5, S3 / 6.0, 3, E31212 / S3, -0.5 * Math.PI }, { 1.0, S3 / 3.0, 3, E31212 / S3, 0.5 * Math.PI } },
      // trihexagonal: the hexagon (vertices toward the neighbours), the two triangles
      { { 0, 0, 6, 0.5, 0.0 }, { 0.5, S3 / 6.0, 3, 0.5 / S3, -0.5 * Math.PI }, { 1.0, S3 / 3.0, 3, 0.5 / S3, 0.5 * Math.PI } } };

  @Override
  public void transform(FlameTransformationContext pContext, XForm pXForm, XYZPoint pAffineTP, XYZPoint pVarTP, double pAmount) {
    int ti = tiling < 0 ? 0 : (tiling > 5 ? 5 : tiling);
    double[] lat = LATTICE[ti];
    double[][] tiles = TILES[ti];
    double sz = size == 0.0 ? 1.0 : size;
    // the lattice cell
    int ci, cj;
    if (mode == 1) {
      // solve p = i a1 + j a2
      double x = pAffineTP.x / sz, y = pAffineTP.y / sz;
      double det = lat[0] * lat[3] - lat[1] * lat[2];
      double fi = (x * lat[3] - y * lat[2]) / det;
      double fj = (lat[0] * y - lat[1] * x) / det;
      ci = (int) Math.floor(fi);
      cj = (int) Math.floor(fj);
    }
    else {
      int c = cells < 1 ? 1 : cells;
      ci = (int) Math.floor(pContext.random() * c) - c / 2;
      cj = (int) Math.floor(pContext.random() * c) - c / 2;
    }
    // a tile, weighted by its number of edges
    int tot = 0;
    for (int i = 0; i < tiles.length; i++) {
      tot += (int) tiles[i][2];
    }
    int pick = (int) (pContext.random() * tot);
    if (pick >= tot) {
      pick = tot - 1;
    }
    int tk = 0;
    while (pick >= (int) tiles[tk][2]) {
      pick -= (int) tiles[tk][2];
      tk++;
    }
    double[] tile = tiles[tk];
    int n = (int) tile[2];
    int edge = pick; // the edge of that tile
    double R = tile[3];
    double cx = tile[0] + ci * lat[0] + cj * lat[2];
    double cy = tile[1] + ci * lat[1] + cj * lat[3];
    double a0 = tile[4] + 2.0 * Math.PI * edge / n;
    double a1 = a0 + 2.0 * Math.PI / n;
    double v0x = cx + R * Math.cos(a0), v0y = cy + R * Math.sin(a0);
    double v1x = cx + R * Math.cos(a1), v1y = cy + R * Math.sin(a1);
    double mx = 0.5 * (v0x + v1x), my = 0.5 * (v0y + v1y);
    double ex = v1x - v0x, ey = v1y - v0y;
    double el = Math.sqrt(ex * ex + ey * ey);
    ex /= el;
    ey /= el;
    // inward normal
    double inx = cx - mx, iny = cy - my;
    double il = Math.sqrt(inx * inx + iny * iny);
    inx /= il;
    iny /= il;
    double ox, oy, along, dirAng;
    if (pContext.random() < edges) {
      // a point of the tile's own edge
      double t = pContext.random();
      ox = v0x + t * (v1x - v0x);
      oy = v0y + t * (v1y - v0y);
      along = 0.0;
      dirAng = Math.atan2(ey, ex);
    }
    else {
      // one of the two rays of this edge: sg +1 toward vertex 1, -1 toward vertex 0
      double sg = pContext.random() < 0.5 ? 1.0 : -1.0;
      double th = contact_angle * Math.PI / 180.0;
      double sx = mx + sg * delta * el * ex, sy = my + sg * delta * el * ey;
      double dx = sg * Math.cos(th) * ex + Math.sin(th) * inx;
      double dy = sg * Math.cos(th) * ey + Math.sin(th) * iny;
      // it meets its partner (from the next edge) on the line from the centre through the vertex
      double wx = (sg > 0.0 ? v1x : v0x) - cx, wy = (sg > 0.0 ? v1y : v0y) - cy;
      double cr = dx * wy - dy * wx;
      double t;
      if (Math.abs(cr) < 1e-12) {
        t = R;
      }
      else {
        t = ((cx - sx) * wy - (cy - sy) * wx) / cr;
      }
      if (t < 0.0 || t > 4.0 * R) {
        t = t < 0.0 ? 0.0 : 4.0 * R;
      }
      double tau = pContext.random();
      double wd = width * (pContext.random() - 0.5);
      ox = sx + tau * t * dx - wd * dy;
      oy = sy + tau * t * dy + wd * dx;
      along = tau;
      dirAng = Math.atan2(dy, dx);
    }
    pVarTP.x += pAmount * ox * sz;
    pVarTP.y += pAmount * oy * sz;
    if (pContext.isPreserveZCoordinate()) {
      pVarTP.z += pAmount * pAffineTP.z;
    }
    if (direct_color == 1) {
      pVarTP.color = (tk + 0.5) / tiles.length;
    }
    else if (direct_color == 2) {
      double c = dirAng / Math.PI;
      pVarTP.color = c - Math.floor(c);
    }
    else if (direct_color == 3) {
      pVarTP.color = along;
    }
    else if (direct_color == 4) {
      // a whole-number hash: the same on the GPU
      int h = ((ci * 5 + cj * 11) % 17 + 17) % 17;
      pVarTP.color = (h + 0.5) / 17.0;
    }
  }

  @Override
  public String[] getParameterNames() {
    return paramNames;
  }

  @Override
  public Object[] getParameterValues() {
    return new Object[] { tiling, contact_angle, delta, width, edges, size, cells, mode, direct_color };
  }

  @Override
  public void setParameter(String pName, double pValue) {
    if (PARAM_TILING.equalsIgnoreCase(pName))
      tiling = Math.max(0, Math.min(5, (int) pValue));
    else if (PARAM_CONTACT_ANGLE.equalsIgnoreCase(pName))
      contact_angle = pValue;
    else if (PARAM_DELTA.equalsIgnoreCase(pName))
      delta = pValue;
    else if (PARAM_WIDTH.equalsIgnoreCase(pName))
      width = pValue;
    else if (PARAM_EDGES.equalsIgnoreCase(pName))
      edges = pValue;
    else if (PARAM_SIZE.equalsIgnoreCase(pName))
      size = pValue;
    else if (PARAM_CELLS.equalsIgnoreCase(pName))
      cells = Math.max(1, Math.min(200, (int) pValue));
    else if (PARAM_MODE.equalsIgnoreCase(pName))
      mode = Math.max(0, Math.min(1, (int) pValue));
    else if (PARAM_DIRECT_COLOR.equalsIgnoreCase(pName))
      direct_color = Math.max(0, Math.min(4, (int) pValue));
    else
      throw new IllegalArgumentException(pName);
  }

  @Override
  public void randomize() {
    tiling = (int) (Math.random() * 6);
    contact_angle = 30.0 + Math.random() * 50.0;
    delta = Math.random() < 0.7 ? 0.0 : Math.random() * 0.2;
    width = Math.random() * 0.03;
    edges = Math.random() < 0.7 ? 0.0 : Math.random() * 0.3;
    size = 0.3 + Math.random() * 0.5;
    cells = 5 + 2 * (int) (Math.random() * 3);
    mode = 0;
    direct_color = (int) (Math.random() * 5);
  }

  // GPU (FARender): the same code as tools/gpu_manual/hankin_stars.cu in Campfire, which checks it against transform()
  // BEGIN GPU
  @Override
  public String getGPUCode(FlameTransformationContext context) {
    return ""
        + "int hk_ti = (int) __hankin_stars_tiling; if (hk_ti < 0) hk_ti = 0; if (hk_ti > 5) hk_ti = 5;\n"
        + "float hk_l0, hk_l1, hk_l2, hk_l3;\n"
        + "hankin_lattice(hk_ti, &hk_l0, &hk_l1, &hk_l2, &hk_l3);\n"
        + "int hk_nt = (hk_ti <= 1) ? 1 : ((hk_ti == 2 || hk_ti == 3) ? 2 : 3);\n"
        + "float hk_sz = (__hankin_stars_size == 0.f) ? 1.f : __hankin_stars_size;\n"
        + "int hk_ci, hk_cj;\n"
        + "if ((int) __hankin_stars_mode == 1) {\n"
        + "  float hk_x = __x / hk_sz, hk_y = __y / hk_sz;\n"
        + "  float hk_det = hk_l0 * hk_l3 - hk_l1 * hk_l2;\n"
        + "  hk_ci = (int) floorf((hk_x * hk_l3 - hk_y * hk_l2) / hk_det);\n"
        + "  hk_cj = (int) floorf((hk_l0 * hk_y - hk_l1 * hk_x) / hk_det);\n"
        + "} else {\n"
        + "  int hk_c = (int) __hankin_stars_cells; if (hk_c < 1) hk_c = 1;\n"
        + "  hk_ci = (int) floorf(RANDFLOAT() * (float) hk_c) - hk_c / 2;\n"
        + "  hk_cj = (int) floorf(RANDFLOAT() * (float) hk_c) - hk_c / 2;\n"
        + "}\n"
        + "float hk_t0, hk_t1, hk_t2, hk_t3, hk_t4;\n"
        + "int hk_tot = 0;\n"
        + "for (int hk_i = 0; hk_i < 3; hk_i++) if (hk_i < hk_nt) { hankin_tile(hk_ti, hk_i, &hk_t0, &hk_t1, &hk_t2, &hk_t3, &hk_t4); hk_tot += (int) hk_t2; }\n"
        + "int hk_pick = (int) (RANDFLOAT() * (float) hk_tot); if (hk_pick >= hk_tot) hk_pick = hk_tot - 1;\n"
        + "int hk_tk = 0;\n"
        + "for (int hk_i = 0; hk_i < 3; hk_i++) {\n"
        + "  hankin_tile(hk_ti, hk_tk, &hk_t0, &hk_t1, &hk_t2, &hk_t3, &hk_t4);\n"
        + "  if (hk_pick >= (int) hk_t2) { hk_pick -= (int) hk_t2; hk_tk++; }\n"
        + "}\n"
        + "hankin_tile(hk_ti, hk_tk, &hk_t0, &hk_t1, &hk_t2, &hk_t3, &hk_t4);\n"
        + "int hk_n = (int) hk_t2;\n"
        + "float hk_R = hk_t3;\n"
        + "float hk_cx = hk_t0 + (float) hk_ci * hk_l0 + (float) hk_cj * hk_l2;\n"
        + "float hk_cy = hk_t1 + (float) hk_ci * hk_l1 + (float) hk_cj * hk_l3;\n"
        + "float hk_a0 = hk_t4 + 2.f * M_PI_F * (float) hk_pick / (float) hk_n;\n"
        + "float hk_a1 = hk_a0 + 2.f * M_PI_F / (float) hk_n;\n"
        + "float hk_v0x = hk_cx + hk_R * cosf(hk_a0), hk_v0y = hk_cy + hk_R * sinf(hk_a0);\n"
        + "float hk_v1x = hk_cx + hk_R * cosf(hk_a1), hk_v1y = hk_cy + hk_R * sinf(hk_a1);\n"
        + "float hk_mx = 0.5f * (hk_v0x + hk_v1x), hk_my = 0.5f * (hk_v0y + hk_v1y);\n"
        + "float hk_ex = hk_v1x - hk_v0x, hk_ey = hk_v1y - hk_v0y;\n"
        + "float hk_el = sqrtf(hk_ex * hk_ex + hk_ey * hk_ey);\n"
        + "hk_ex /= hk_el; hk_ey /= hk_el;\n"
        + "float hk_inx = hk_cx - hk_mx, hk_iny = hk_cy - hk_my;\n"
        + "float hk_il = sqrtf(hk_inx * hk_inx + hk_iny * hk_iny);\n"
        + "hk_inx /= hk_il; hk_iny /= hk_il;\n"
        + "float hk_ox, hk_oy, hk_along, hk_dir;\n"
        + "if (RANDFLOAT() < __hankin_stars_edges) {\n"
        + "  float hk_t = RANDFLOAT();\n"
        + "  hk_ox = hk_v0x + hk_t * (hk_v1x - hk_v0x);\n"
        + "  hk_oy = hk_v0y + hk_t * (hk_v1y - hk_v0y);\n"
        + "  hk_along = 0.f;\n"
        + "  hk_dir = atan2f(hk_ey, hk_ex);\n"
        + "} else {\n"
        + "  float hk_sg = (RANDFLOAT() < 0.5f) ? 1.f : -1.f;\n"
        + "  float hk_th = __hankin_stars_contact_angle * M_PI_F / 180.f;\n"
        + "  float hk_sx = hk_mx + hk_sg * __hankin_stars_delta * hk_el * hk_ex, hk_sy = hk_my + hk_sg * __hankin_stars_delta * hk_el * hk_ey;\n"
        + "  float hk_dx = hk_sg * cosf(hk_th) * hk_ex + sinf(hk_th) * hk_inx;\n"
        + "  float hk_dy = hk_sg * cosf(hk_th) * hk_ey + sinf(hk_th) * hk_iny;\n"
        + "  float hk_wx = ((hk_sg > 0.f) ? hk_v1x : hk_v0x) - hk_cx, hk_wy = ((hk_sg > 0.f) ? hk_v1y : hk_v0y) - hk_cy;\n"
        + "  float hk_cr = hk_dx * hk_wy - hk_dy * hk_wx;\n"
        + "  float hk_t;\n"
        + "  if (fabsf(hk_cr) < 1e-12f) hk_t = hk_R;\n"
        + "  else hk_t = ((hk_cx - hk_sx) * hk_wy - (hk_cy - hk_sy) * hk_wx) / hk_cr;\n"
        + "  if (hk_t < 0.f || hk_t > 4.f * hk_R) hk_t = (hk_t < 0.f) ? 0.f : 4.f * hk_R;\n"
        + "  float hk_tau = RANDFLOAT();\n"
        + "  float hk_wd = __hankin_stars_width * (RANDFLOAT() - 0.5f);\n"
        + "  hk_ox = hk_sx + hk_tau * hk_t * hk_dx - hk_wd * hk_dy;\n"
        + "  hk_oy = hk_sy + hk_tau * hk_t * hk_dy + hk_wd * hk_dx;\n"
        + "  hk_along = hk_tau;\n"
        + "  hk_dir = atan2f(hk_dy, hk_dx);\n"
        + "}\n"
        + "__px += __hankin_stars * hk_ox * hk_sz;\n"
        + "__py += __hankin_stars * hk_oy * hk_sz;\n"
        + "int hk_dc = (int) __hankin_stars_direct_color;\n"
        + "if (hk_dc == 1) __pal = ((float) hk_tk + 0.5f) / (float) hk_nt;\n"
        + "else if (hk_dc == 2) { float hk_c = hk_dir / M_PI_F; __pal = hk_c - floorf(hk_c); }\n"
        + "else if (hk_dc == 3) __pal = hk_along;\n"
        + "else if (hk_dc == 4) { int hk_h = ((hk_ci * 5 + hk_cj * 11) % 17 + 17) % 17; __pal = ((float) hk_h + 0.5f) / 17.f; }\n";
  }

  @Override
  public String getGPUFunctions(FlameTransformationContext context) {
    return ""
        + "__device__ void hankin_lattice(int ti, float *a, float *b, float *c, float *d) {\n"
        + "  if (ti == 0 || ti == 3) { *a = 1.f; *b = 0.f; *c = 0.f; *d = 1.f; }\n"
        + "  else { *a = 1.f; *b = 0.f; *c = 0.5f; *d = 0.8660254037844386f; }\n"
        + "}\n"
        + "__device__ void hankin_tile(int ti, int k, float *c0, float *c1, float *c2, float *c3, float *c4) {\n"
        + "  float t[5];\n"
        + "  float s3 = 1.7320508075688772f, r2 = 1.4142135623730951f;\n"
        + "  float e488 = 1.f / (1.f + r2), e31212 = 1.f / (2.f + s3);\n"
        + "  float hp = 0.5f * M_PI_F;\n"
        + "  if (ti == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 4.f; t[3] = 0.5f * r2; t[4] = 0.25f * M_PI_F; }\n"
        + "  else if (ti == 1) { t[0] = 0.f; t[1] = 0.f; t[2] = 6.f; t[3] = 1.f / s3; t[4] = M_PI_F / 6.f; }\n"
        + "  else if (ti == 2) {\n"
        + "    if (k == 0) { t[0] = 0.5f; t[1] = s3 / 6.f; t[2] = 3.f; t[3] = 1.f / s3; t[4] = hp; }\n"
        + "    else { t[0] = 1.f; t[1] = s3 / 3.f; t[2] = 3.f; t[3] = 1.f / s3; t[4] = -hp; }\n"
        + "  } else if (ti == 3) {\n"
        + "    if (k == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 8.f; t[3] = 0.5f * e488 / 0.3826834323650898f; t[4] = M_PI_F / 8.f; }\n"
        + "    else { t[0] = 0.5f; t[1] = 0.5f; t[2] = 4.f; t[3] = e488 / r2; t[4] = 0.f; }\n"
        + "  } else if (ti == 4) {\n"
        + "    if (k == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 12.f; t[3] = 0.5f * e31212 / 0.25881904510252074f; t[4] = M_PI_F / 12.f; }\n"
        + "    else if (k == 1) { t[0] = 0.5f; t[1] = s3 / 6.f; t[2] = 3.f; t[3] = e31212 / s3; t[4] = -hp; }\n"
        + "    else { t[0] = 1.f; t[1] = s3 / 3.f; t[2] = 3.f; t[3] = e31212 / s3; t[4] = hp; }\n"
        + "  } else {\n"
        + "    if (k == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 6.f; t[3] = 0.5f; t[4] = 0.f; }\n"
        + "    else if (k == 1) { t[0] = 0.5f; t[1] = s3 / 6.f; t[2] = 3.f; t[3] = 0.5f / s3; t[4] = -hp; }\n"
        + "    else { t[0] = 1.f; t[1] = s3 / 3.f; t[2] = 3.f; t[3] = 0.5f / s3; t[4] = hp; }\n"
        + "  }\n"
        + "  *c0 = t[0]; *c1 = t[1]; *c2 = t[2]; *c3 = t[3]; *c4 = t[4];\n"
        + "}\n";
  }
  // END GPU

  @Override
  public String getName() {
    return "hankin_stars";
  }

  @Override
  public VariationFuncType[] getVariationTypes() {
    return new VariationFuncType[] { VariationFuncType.VARTYPE_2D, VariationFuncType.VARTYPE_BASE_SHAPE, VariationFuncType.VARTYPE_DC, VariationFuncType.VARTYPE_SUPPORTS_GPU };
  }
}
