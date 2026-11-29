// aperiodic_tiles (Brad Stefanov): written for Campfire from AperiodicTilesFunc.java (v1.0), all modes and colourings.
// table: the CPU instance's patch (engine/gpu/gputables.js): header, prototiles, tiles (21 floats each), active
// tiles, fill weights, active tiles per prototile, the lookup grid
// table
// set: {"tiling": 0, "mode": 0, "direct_color": 1}
// set: {"tiling": 0, "mode": 2, "direct_color": 11, "depth": 3, "gap": 0.1}
// set: {"tiling": 1, "mode": 1, "direct_color": 2, "depth": 2}
// set: {"tiling": 1, "mode": 0, "direct_color": 5, "depth": 2, "dc_level": 1, "curve": 0.6, "edges": 0.5}
// set: {"tiling": 2, "mode": 1, "direct_color": 3, "edges": 0.4, "curve": -0.5}
// set: {"tiling": 2, "mode": 0, "direct_color": 6, "patch": 1, "rotate": 30}
// set: {"tiling": 3, "mode": 2, "direct_color": 4, "tile_clip": 1}
// set: {"tiling": 3, "mode": 2, "direct_color": 8, "tile_clip": 2, "dc_wrap": 3}
// set: {"tiling": 4, "mode": 1, "direct_color": 5, "order": 5, "dc_level": 2}
// set: {"tiling": 4, "mode": 0, "direct_color": 7, "order": 8, "clip": 0.6}
// set: {"tiling": 0, "mode": 1, "direct_color": 9, "clip": 0.3, "dc_blend": 0.5}
// set: {"tiling": 2, "mode": 0, "direct_color": 10, "size": 1.2, "gap": -0.2}
// set: {"tiling": 1, "mode": 2, "direct_color": 0, "depth": 2, "edges": 1, "curve": 0.8}
int at_n = TABLEI(0), at_np = TABLEI(1), at_na = TABLEI(3);
if (at_n > 0 && at_na > 0) {
  int at_tb = TBASE();
  float at_cos = TABLE(4), at_sin = TABLE(5), at_amp = TABLE(6);
  int oPD = TABLEI(12), oT = TABLEI(13), oA = TABLEI(14), oF = TABLEI(15), oBP = TABLEI(16);
  int mode = (int) __aperiodic_tiles_mode;
  float size = __aperiodic_tiles_size;
  float lx = 0.f, ly = 0.f;
  int src = -1, dst = 0;
  if (mode == 1) {
    // fill: an area-weighted random active tile, a uniform point inside its prototile
    float u = RANDFLOAT() * TABLE(19);
    int lo = 0, hi = at_na - 1;
    while (lo < hi) { int mid = (lo + hi) / 2; if (TABLE(oF + mid) < u) lo = mid + 1; else hi = mid; }
    dst = TABLEI(oA + lo);
    int q = TABLEI(oT + 21 * dst);
    int triOff = TABLEI(oPD + 6 * q + 2), nt = TABLEI(oPD + 6 * q + 3), cumOff = TABLEI(oPD + 6 * q + 4);
    float u2 = RANDFLOAT() * TABLE(cumOff + nt - 1);
    int t = 0;
    while (t < nt - 1 && TABLE(cumOff + t) < u2) t++;
    float r1 = RANDFLOAT(), r2 = RANDFLOAT();
    if (r1 + r2 > 1.f) { r1 = 1.f - r1; r2 = 1.f - r2; }
    int o = triOff + 6 * t;
    lx = TABLE(o) + r1 * (TABLE(o + 2) - TABLE(o)) + r2 * (TABLE(o + 4) - TABLE(o));
    ly = TABLE(o + 1) + r1 * (TABLE(o + 3) - TABLE(o + 1)) + r2 * (TABLE(o + 5) - TABLE(o + 1));
  } else {
    if (mode == 0) {
      // fold: locate the point's tile, map it back to the prototile
      float x = __x / size, y = __y / size;
      float ux = at_cos * x + at_sin * y, uy = -at_sin * x + at_cos * y;
      src = at_locate(at_tb, ux, uy);
      if (src < 0) {
        int j = (int) (RANDFLOAT() * (float) at_na);
        if (j >= at_na) j = at_na - 1;
        src = TABLEI(oA + j);
      }
      int o = oT + 21 * src + 7;
      lx = TABLE(o) * ux + TABLE(o + 1) * uy + TABLE(o + 2);
      ly = TABLE(o + 3) * ux + TABLE(o + 4) * uy + TABLE(o + 5);
    } else {
      lx = __x;
      ly = __y;
    }
    int q = (src >= 0) ? TABLEI(oT + 21 * src) : (int) (RANDFLOAT() * (float) at_np);
    if (q >= at_np) q = at_np - 1;
    int ls = TABLEI(oBP + 2 * q), ll = TABLEI(oBP + 2 * q + 1);
    if (ll == 0) { ls = oA; ll = at_na; }
    int j = (int) (RANDFLOAT() * (float) ll);
    if (j >= ll) j = ll - 1;
    dst = TABLEI(ls + j);
  }
  int td = oT + 21 * dst;
  int qd = TABLEI(td);
  int po = TABLEI(oPD + 6 * qd), nv = TABLEI(oPD + 6 * qd + 1);
  int skip = 0;
  // map mode: input points outside the prototile
  int tclip = (int) __aperiodic_tiles_tile_clip;
  if (tclip != 0 && mode == 2 && at_inside(at_tb, po, nv, lx, ly) == 0) {
    if (tclip == 1) { __doHide = true; skip = 1; }
    else { float ex, ey; at_edge(at_tb, po, nv, lx, ly, 0.f, &ex, &ey); lx = ex; ly = ey; }
  }
  if (skip == 0) {
    float gap = __aperiodic_tiles_gap;
    if (gap != 0.f) { lx *= (1.f - gap); ly *= (1.f - gap); }
    float m0 = TABLE(td + 1), m1 = TABLE(td + 2), m2 = TABLE(td + 3), m3 = TABLE(td + 4), m4 = TABLE(td + 5), m5 = TABLE(td + 6);
    int dc = (int) __aperiodic_tiles_direct_color;
    float edges = __aperiodic_tiles_edges;
    float eDist = 0.f;
    if (edges != 0.f || dc == 8) {
      float ex, ey;
      at_edge(at_tb, po, nv, lx, ly, (m0 * m4 - m1 * m3 < 0.f) ? -at_amp : at_amp, &ex, &ey);
      eDist = sqrtf((ex - lx) * (ex - lx) + (ey - ly) * (ey - ly));
      lx += edges * (ex - lx);
      ly += edges * (ey - ly);
    }
    float px = m0 * lx + m1 * ly + m2;
    float py = m3 * lx + m4 * ly + m5;
    __px += __aperiodic_tiles * (at_cos * px - at_sin * py) * size;
    __py += __aperiodic_tiles * (at_sin * px + at_cos * py) * size;
    if (dc != 0) {
      float c;
      int cyclic = 0;
      int ncl = TABLEI(2);
      if (dc == 1) c = (TABLE(td + 13) + 0.5f) / (float) ncl;
      else if (dc == 2) c = TABLE(td + 14);
      else if (dc == 3) { c = TABLE(td + 15); cyclic = 1; }
      else if (dc == 4) { c = TABLE(td + 16); cyclic = 1; }
      else if (dc == 5) { c = TABLE(td + 17); cyclic = 1; }
      else if (dc == 6) c = sqrtf(TABLE(td + 18) * TABLE(td + 18) + TABLE(td + 19) * TABLE(td + 19));
      else if (dc == 7) c = sqrtf(lx * lx + ly * ly);
      else if (dc == 8) c = eDist * 2.f;
      else if (dc == 9) { c = __pal + TABLE(td + 16); cyclic = 1; }
      else if (dc == 10) c = ((float) dst + 0.5f) / (float) at_n;
      else if (dc == 11) c = (TABLE(td + 13) + TABLE(td + 14) * (float) ncl + 0.5f) / (2.f * (float) ncl);
      else c = __pal;
      c = c * __aperiodic_tiles_dc_scale + __aperiodic_tiles_dc_offset;
      int wrap = (int) __aperiodic_tiles_dc_wrap;
      if (wrap == 0) wrap = cyclic ? 2 : 1;
      if (wrap == 2) c = c - floorf(c);
      else if (wrap == 3) { float t2 = (c * 0.5f - floorf(c * 0.5f)) * 2.f; c = (t2 > 1.f) ? 2.f - t2 : t2; }
      else c = (c < 0.f) ? 0.f : ((c > 1.f) ? 1.f : c);
      float blend = __aperiodic_tiles_dc_blend;
      if (blend != 1.f) c = fmaxf(0.f, fminf(1.f, __pal + blend * (c - __pal)));
      __pal = c;
    }
  }
}
// helpers
__device__ int at_inside(int tb, int po, int nv, float x, float y) {
  int in = 0;
  int j = nv - 1;
  for (int i = 0; i < nv; i++) {
    float xi = TABLEB(tb, po + 2 * i), yi = TABLEB(tb, po + 2 * i + 1), xj = TABLEB(tb, po + 2 * j), yj = TABLEB(tb, po + 2 * j + 1);
    if (((yi > y) != (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in = 1 - in;
    j = i;
  }
  return in;
}
__device__ void at_edge(int tb, int po, int nv, float x, float y, float amp, float *bx, float *by) {
  float bd = 1.0e30f;
  *bx = 0.f; *by = 0.f;
  for (int i = 0; i < nv; i++) {
    int j = (i + 1 == nv) ? 0 : i + 1;
    float ax = TABLEB(tb, po + 2 * i), ay = TABLEB(tb, po + 2 * i + 1), cx = TABLEB(tb, po + 2 * j), cy = TABLEB(tb, po + 2 * j + 1);
    float dx = cx - ax, dy = cy - ay;
    float l2 = dx * dx + dy * dy;
    float t = ((x - ax) * dx + (y - ay) * dy) / l2;
    t = (t < 0.f) ? 0.f : ((t > 1.f) ? 1.f : t);
    float ex = ax + t * dx, ey = ay + t * dy;
    if (amp != 0.f) { float s = amp * sinf(2.f * M_PI_F * t); ex += -dy * s; ey += dx * s; }
    float d = (ex - x) * (ex - x) + (ey - y) * (ey - y);
    if (d < bd) { bd = d; *bx = ex; *by = ey; }
  }
}
// the active tile containing (x, y), else the nearest active tile centre around it, else -1
__device__ int at_locate(int tb, float x, float y) {
  int oPD = TABLEBI(tb, 12), oT = TABLEBI(tb, 13), oGS = TABLEBI(tb, 17), oGI = TABLEBI(tb, 18);
  float gx0 = TABLEB(tb, 7), gy0 = TABLEB(tb, 8), cell = TABLEB(tb, 9);
  int gnx = TABLEBI(tb, 10), gny = TABLEBI(tb, 11);
  float fx = floorf((x - gx0) / cell), fy = floorf((y - gy0) / cell);
  int gx = (int) ((fx < 0.f) ? 0.f : ((fx > (float) (gnx - 1)) ? (float) (gnx - 1) : fx));
  int gy = (int) ((fy < 0.f) ? 0.f : ((fy > (float) (gny - 1)) ? (float) (gny - 1) : fy));
  int best = -1, found = -1;
  float bd = 1.0e30f;
  for (int dy = -1; dy <= 1 && found < 0; dy++) {
    int cy = gy + dy;
    if (cy < 0 || cy >= gny) continue;
    for (int dx = -1; dx <= 1 && found < 0; dx++) {
      int cx = gx + dx;
      if (cx < 0 || cx >= gnx) continue;
      int c = cy * gnx + cx;
      int k1 = TABLEBI(tb, oGS + c + 1);
      for (int k = TABLEBI(tb, oGS + c); k < k1 && found < 0; k++) {
        int t = TABLEBI(tb, oGI + k);
        int to = oT + 21 * t;
        if (TABLEB(tb, to + 20) < 0.5f) continue;
        if (dx == 0 && dy == 0) {
          float lx = TABLEB(tb, to + 7) * x + TABLEB(tb, to + 8) * y + TABLEB(tb, to + 9);
          float ly = TABLEB(tb, to + 10) * x + TABLEB(tb, to + 11) * y + TABLEB(tb, to + 12);
          int q = TABLEBI(tb, to);
          if (lx * lx + ly * ly <= 1.0000001f && at_inside(tb, TABLEBI(tb, oPD + 6 * q), TABLEBI(tb, oPD + 6 * q + 1), lx, ly) == 1) { found = t; continue; }
        }
        float ddx = TABLEB(tb, to + 18) - x, ddy = TABLEB(tb, to + 19) - y;
        float d = ddx * ddx + ddy * ddy;
        if (d < bd) { bd = d; best = t; }
      }
    }
  }
  if (found >= 0) return found;
  if (best >= 0) {
    int to = oT + 21 * best;
    float lx = TABLEB(tb, to + 7) * x + TABLEB(tb, to + 8) * y + TABLEB(tb, to + 9);
    float ly = TABLEB(tb, to + 10) * x + TABLEB(tb, to + 11) * y + TABLEB(tb, to + 12);
    int q = TABLEBI(tb, to);
    if (at_inside(tb, TABLEBI(tb, oPD + 6 * q), TABLEBI(tb, oPD + 6 * q + 1), lx, ly) == 1) return best;
    for (int dy = -1; dy <= 1 && found < 0; dy++) {
      int cy = gy + dy;
      if (cy < 0 || cy >= gny) continue;
      for (int dx = -1; dx <= 1 && found < 0; dx++) {
        int cx = gx + dx;
        if (cx < 0 || cx >= gnx) continue;
        int c = cy * gnx + cx;
        int k1 = TABLEBI(tb, oGS + c + 1);
        for (int k = TABLEBI(tb, oGS + c); k < k1 && found < 0; k++) {
          int t = TABLEBI(tb, oGI + k);
          int to2 = oT + 21 * t;
          if (TABLEB(tb, to2 + 20) < 0.5f) continue;
          float ax = TABLEB(tb, to2 + 7) * x + TABLEB(tb, to2 + 8) * y + TABLEB(tb, to2 + 9);
          float ay = TABLEB(tb, to2 + 10) * x + TABLEB(tb, to2 + 11) * y + TABLEB(tb, to2 + 12);
          int q2 = TABLEBI(tb, to2);
          if (ax * ax + ay * ay <= 1.0000001f && at_inside(tb, TABLEBI(tb, oPD + 6 * q2), TABLEBI(tb, oPD + 6 * q2 + 1), ax, ay) == 1) found = t;
        }
      }
    }
    if (found >= 0) return found;
  }
  return best;
}
