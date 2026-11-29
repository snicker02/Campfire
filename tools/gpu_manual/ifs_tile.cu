// ifs_tile (Brad Stefanov; tiles from IFStile by Dmitry Mekhontsev): written for Campfire from IfsTileFunc.java (v1.2.2).
// table: the CPU instance's tile (engine/gpu/gputables.js): sets, pieces, level-L subtiles, iterate lists, boundary graph.
// Fill mode: the CPU keeps one chaos-game walker per set, shared by all points; a GPU walker can't, so each
// interior point is drawn by composing randomly chosen pieces (same weights) until the composite map is below
// 3e-4, which has the walker's distribution (tools/harness/extra/ifstile_fill.mjs checks that against long CPU
// runs: the per-point check here can't, a slowly mixing walker like preset 44's needs ~10^6 samples).
// Edges use the boundary graph as the CPU does, from the init's stored points.
// Iterate mode keeps its current set in the walker's state (-1 = the shown set).
// state: -1
// zextra: if (TABLEI(1) <= 2) __pz += __ifs_tile * __z;
// table
// set: {"preset": 11, "mode": 1, "direct_color": 1}
// set: {"preset": 11, "mode": 0, "direct_color": 2}
// set: {"preset": 11, "mode": 2, "direct_color": 7, "gap": 0.1}
// set: {"preset": 3, "mode": 1, "direct_color": 5, "level": 4, "edges": 0.4}
// set: {"preset": 10, "mode": 0, "direct_color": 3}
// set: {"preset": 12, "mode": 2, "direct_color": 9, "rotate": 25, "set": 0}
// set: {"preset": 27, "mode": 1, "direct_color": 10, "dc_wrap": 3}
// set: {"preset": 44, "mode": 0, "direct_color": 4}
// set: {"preset": 44, "mode": 2, "direct_color": 2}
// set: {"preset": 46, "mode": 0, "direct_color": 4}
// set: {"preset": 33, "mode": 0, "direct_color": 1}
// set: {"preset": 1, "mode": 1, "direct_color": 8, "edges": 1}
// set: {"preset": 35, "mode": 2, "direct_color": 6, "dc_blend": 0.5}
if (TABLEI(0) == 1) {
  int it_tb = TBASE();
  int D = TABLEI(1), nSets = TABLEI(2), shown = TABLEI(3);
  float scale = TABLE(4), cosR = TABLE(5), sinR = TABLE(6);
  int oS = TABLEI(11), oSub = TABLEI(12), oI = TABLEI(13), oN = TABLEI(14);
  int mode = (int) __ifs_tile_mode;
  int dc = (int) __ifs_tile_direct_color;
  float col = __pal;
  int onEdge = 0;
  float p0 = 0.f, p1 = 0.f, p2 = 0.f;
  if (mode == 0) {
    // the graph-directed IFS itself: the input is a point of the current set
    int cur = (int) __st0;
    if (cur < 0) cur = shown;
    float x = __x / scale, y = __y / scale;
    float i0 = cosR * x + sinR * y + TABLE(7);
    float i1 = -sinR * x + cosR * y + TABLE(8);
    float i2 = __z / scale + TABLE(9);
    int n = TABLEI(oI + 2 * cur), lo = TABLEI(oI + 2 * cur + 1);
    float u = RANDFLOAT() * TABLE(lo + 4 * (n - 1));
    int k = 0;
    while (k < n - 1 && TABLE(lo + 4 * k) < u) k++;
    int ii = TABLEI(lo + 4 * k + 1), a = TABLEI(lo + 4 * k + 2);
    int pm = TABLEI(oS + 8 * ii + 1) + 16 * a + 3;
    p0 = TABLE(pm) * i0 + TABLE(pm + 1) * i1 + TABLE(pm + 2) * i2 + TABLE(pm + 3);
    p1 = TABLE(pm + 4) * i0 + TABLE(pm + 5) * i1 + TABLE(pm + 6) * i2 + TABLE(pm + 7);
    p2 = TABLE(pm + 8) * i0 + TABLE(pm + 9) * i1 + TABLE(pm + 10) * i2 + TABLE(pm + 11);
    __st0 = (float) ii;
    if (dc != 0) {
      float cv = TABLE(lo + 4 * k + 3);
      if (dc == 2 || dc == 9) col = 0.5f * __pal + 0.5f * cv;
      else col = cv;
    }
  } else {
    // fill / map: a random level-L subtile, area-weighted
    int nt = TABLEI(10);
    float u = RANDFLOAT() * TABLE(oSub + 15 * (nt - 1) + 12);
    int lo = 0, hi = nt - 1;
    while (lo < hi) { int mid = (lo + hi) / 2; if (TABLE(oSub + 15 * mid + 12) < u) lo = mid + 1; else hi = mid; }
    int so = oSub + 15 * lo;
    int type = TABLEI(so + 13);
    int ts = oS + 8 * type;
    float l0 = 0.f, l1 = 0.f, l2 = 0.f;
    if (mode == 1) {
      float edges = __ifs_tile_edges;
      int useEdge = 0;
      if (edges > 0.f) { if (RANDFLOAT() < edges && oN > 0 && TABLEI(ts + 7) > 0) useEdge = 1; }
      // composite map c (3x4) applied to a stored point at the end
      float c00 = 1.f, c01 = 0.f, c02 = 0.f, c03 = 0.f, c10 = 0.f, c11 = 1.f, c12 = 0.f, c13 = 0.f, c20 = 0.f, c21 = 0.f, c22 = 1.f, c23 = 0.f;
      float sc = 1.f;
      float b0, b1, b2;
      if (useEdge == 1) {
        int nl = TABLEI(ts + 7);
        int b = TABLEI(TABLEI(ts + 6) + ((int) (RANDFLOAT() * (float) nl)) % nl);
        for (int step = 0; step < 400 && sc > 3.0e-4f; step++) {
          int ne = TABLEI(oN + 6 * b), eo = TABLEI(oN + 6 * b + 1);
          if (ne == 0) break;
          float uu = RANDFLOAT() * TABLE(eo + 3 * (ne - 1));
          int e = 0;
          while (e < ne - 1 && TABLE(eo + 3 * e) < uu) e++;
          int pc = TABLEI(eo + 3 * e + 1);
          if (pc >= 0) {
            int m = pc + 3;
            float n00 = c00 * TABLE(m) + c01 * TABLE(m + 4) + c02 * TABLE(m + 8), n01 = c00 * TABLE(m + 1) + c01 * TABLE(m + 5) + c02 * TABLE(m + 9), n02 = c00 * TABLE(m + 2) + c01 * TABLE(m + 6) + c02 * TABLE(m + 10), n03 = c00 * TABLE(m + 3) + c01 * TABLE(m + 7) + c02 * TABLE(m + 11) + c03;
            float n10 = c10 * TABLE(m) + c11 * TABLE(m + 4) + c12 * TABLE(m + 8), n11 = c10 * TABLE(m + 1) + c11 * TABLE(m + 5) + c12 * TABLE(m + 9), n12 = c10 * TABLE(m + 2) + c11 * TABLE(m + 6) + c12 * TABLE(m + 10), n13 = c10 * TABLE(m + 3) + c11 * TABLE(m + 7) + c12 * TABLE(m + 11) + c13;
            float n20 = c20 * TABLE(m) + c21 * TABLE(m + 4) + c22 * TABLE(m + 8), n21 = c20 * TABLE(m + 1) + c21 * TABLE(m + 5) + c22 * TABLE(m + 9), n22 = c20 * TABLE(m + 2) + c21 * TABLE(m + 6) + c22 * TABLE(m + 10), n23 = c20 * TABLE(m + 3) + c21 * TABLE(m + 7) + c22 * TABLE(m + 11) + c23;
            c00 = n00; c01 = n01; c02 = n02; c03 = n03; c10 = n10; c11 = n11; c12 = n12; c13 = n13; c20 = n20; c21 = n21; c22 = n22; c23 = n23;
            sc *= TABLE(pc + 2);
          }
          b = TABLEI(eo + 3 * e + 2);
        }
        b0 = TABLE(oN + 6 * b + 2); b1 = TABLE(oN + 6 * b + 3); b2 = TABLE(oN + 6 * b + 4);
        onEdge = 1;
      } else {
        // an interior point of set type: pieces chosen down the graph until the composite map (its Frobenius
        // norm, which bounds the stretch in every direction) is below 3e-4
        int cur = type;
        float fr = 3.f;
        for (int step = 0; step < 200 && fr > 9.0e-8f; step++) {
          int np = TABLEI(oS + 8 * cur), po = TABLEI(oS + 8 * cur + 1);
          float uu = RANDFLOAT() * TABLE(po + 16 * (np - 1) + 1);
          int a = 0;
          while (a < np - 1 && TABLE(po + 16 * a + 1) < uu) a++;
          int pc = po + 16 * a;
          int m = pc + 3;
          float n00 = c00 * TABLE(m) + c01 * TABLE(m + 4) + c02 * TABLE(m + 8), n01 = c00 * TABLE(m + 1) + c01 * TABLE(m + 5) + c02 * TABLE(m + 9), n02 = c00 * TABLE(m + 2) + c01 * TABLE(m + 6) + c02 * TABLE(m + 10), n03 = c00 * TABLE(m + 3) + c01 * TABLE(m + 7) + c02 * TABLE(m + 11) + c03;
          float n10 = c10 * TABLE(m) + c11 * TABLE(m + 4) + c12 * TABLE(m + 8), n11 = c10 * TABLE(m + 1) + c11 * TABLE(m + 5) + c12 * TABLE(m + 9), n12 = c10 * TABLE(m + 2) + c11 * TABLE(m + 6) + c12 * TABLE(m + 10), n13 = c10 * TABLE(m + 3) + c11 * TABLE(m + 7) + c12 * TABLE(m + 11) + c13;
          float n20 = c20 * TABLE(m) + c21 * TABLE(m + 4) + c22 * TABLE(m + 8), n21 = c20 * TABLE(m + 1) + c21 * TABLE(m + 5) + c22 * TABLE(m + 9), n22 = c20 * TABLE(m + 2) + c21 * TABLE(m + 6) + c22 * TABLE(m + 10), n23 = c20 * TABLE(m + 3) + c21 * TABLE(m + 7) + c22 * TABLE(m + 11) + c23;
          c00 = n00; c01 = n01; c02 = n02; c03 = n03; c10 = n10; c11 = n11; c12 = n12; c13 = n13; c20 = n20; c21 = n21; c22 = n22; c23 = n23;
          fr = c00 * c00 + c01 * c01 + c02 * c02 + c10 * c10 + c11 * c11 + c12 * c12 + c20 * c20 + c21 * c21 + c22 * c22;
          cur = TABLEI(pc);
        }
        b0 = TABLE(oS + 8 * cur + 2); b1 = TABLE(oS + 8 * cur + 3); b2 = TABLE(oS + 8 * cur + 4);
      }
      l0 = c00 * b0 + c01 * b1 + c02 * b2 + c03;
      l1 = c10 * b0 + c11 * b1 + c12 * b2 + c13;
      l2 = c20 * b0 + c21 * b1 + c22 * b2 + c23;
      if (D < 3) l2 = 0.f;
      if (D < 2) l1 = 0.f;
    } else {
      // map: the input in the normalised frame of the subtile's type
      float size = __ifs_tile_size;
      float x = __x / size, y = __y / size, z = __z / size;
      float rx = cosR * x + sinR * y, ry = -sinR * x + cosR * y;
      float rr = TABLE(ts + 5);
      l0 = TABLE(ts + 2) + rr * rx;
      if (D > 1) l1 = TABLE(ts + 3) + rr * ry;
      if (D > 2) l2 = TABLE(ts + 4) + rr * z;
    }
    float gap = __ifs_tile_gap;
    if (gap != 0.f) {
      l0 = TABLE(ts + 2) + (1.f - gap) * (l0 - TABLE(ts + 2));
      if (D > 1) l1 = TABLE(ts + 3) + (1.f - gap) * (l1 - TABLE(ts + 3));
      if (D > 2) l2 = TABLE(ts + 4) + (1.f - gap) * (l2 - TABLE(ts + 4));
    }
    if (dc == 7) {
      float d = (l0 - TABLE(ts + 2)) * (l0 - TABLE(ts + 2));
      if (D > 1) d += (l1 - TABLE(ts + 3)) * (l1 - TABLE(ts + 3));
      if (D > 2) d += (l2 - TABLE(ts + 4)) * (l2 - TABLE(ts + 4));
      col = sqrtf(d) / TABLE(ts + 5);
    }
    p0 = TABLE(so) * l0 + TABLE(so + 1) * l1 + TABLE(so + 2) * l2 + TABLE(so + 3);
    p1 = TABLE(so + 4) * l0 + TABLE(so + 5) * l1 + TABLE(so + 6) * l2 + TABLE(so + 7);
    p2 = TABLE(so + 8) * l0 + TABLE(so + 9) * l1 + TABLE(so + 10) * l2 + TABLE(so + 11);
    if (dc != 0 && dc != 7) col = (dc == 8) ? (float) onEdge : TABLE(so + 14);
  }
  // world
  float wx = p0 - TABLE(7), wy = (D > 1) ? p1 - TABLE(8) : 0.f;
  __px += __ifs_tile * (cosR * wx - sinR * wy) * scale;
  __py += __ifs_tile * (sinR * wx + cosR * wy) * scale;
  if (D > 2) __pz += __ifs_tile * (p2 - TABLE(9)) * scale;
  if (dc != 0) {
    float c = col * __ifs_tile_dc_scale + __ifs_tile_dc_offset;
    int cyclic = (dc == 4 || dc == 5 || dc == 3) ? 1 : 0;
    int wrap = (int) __ifs_tile_dc_wrap;
    if (wrap == 0) wrap = cyclic ? 2 : 1;
    if (wrap == 2) c = c - floorf(c);
    else if (wrap == 3) { float q = (c * 0.5f - floorf(c * 0.5f)) * 2.f; c = (q > 1.f) ? 2.f - q : q; }
    else c = (c < 0.f) ? 0.f : ((c > 1.f) ? 1.f : c);
    float blend = __ifs_tile_dc_blend;
    if (blend != 1.f) c = fmaxf(0.f, fminf(1.f, __pal + blend * (c - __pal)));
    __pal = c;
  }
}
