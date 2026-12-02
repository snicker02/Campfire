// polyhedral_sphere (Brad Stefanov): written for Campfire from PolyhedralSphereFunc.java, every group (0-15) and the
// projections 0-4. Projection 5 (sphere chain) remembers the variation's own recent outputs and stays on the CPU
// (engine/gpu/glslgen.js). The group, its orbit, mirrors, edges and facet planes come from the CPU instance's
// init() (engine/gpu/gputables.js, polyhedral_sphere):
// PS_HEADER 0 size, 1 rotSize, 2 foldMode, 3 foldIter, 4..6 mirror normal n, 7 wedge, 8..10 Wythoff point U,
// 11 maxDist, 12 faceDist, 13 shellCube, 14 liftChart, 15 liftR, 16 facetClosed, 17 boostOn, 18 bScale, 19 bTwC,
// 20 bTwS, 21 bTiltC, 22 bTiltS, 23 parentAxial, 24 Schwarz sides?, 25 edge normals, 26 edgeAbs, 27 facet planes,
// 28 chiral keys?, 29..31 dUA dUB dUC, 32..34 aUA aUB aUC, 35 orient (9), 44 view (9), 53 vA, 56 vB, 59 vC,
// 62 tanE1, 65 tanE2, 68 side normals (3x3), 77 side ends 1, 86 side ends 2, 95 sideOn (3);
// group 14: 98 geometry, 99 sinA, 100 cosA, 101 Bx, 102 Cx, 103 Cy, 104 Ox, 105 Oy, 106 R2, 107 R, 108 Nx, 109 Ny,
// 110 Ux, 111 Uy, 112 maxDist, 113 boostX, 114 boostY, 115 rotC, 116 rotS, 117..119 SA SB SC, 120..122 DA DB DC,
// 123..125 edges AB AC BC; 127 Wythoff point on a symmetry element (glslgen.js keeps the colour modes by tile on the
// CPU then: the CPU's pick between equally near images comes down to rounding); offsets: 128 odd, 129 rotation indices, 130 orbit g^T U, 131 chiral keys, 132 facet
// planes, 133 edge normals; group 14: 136..155 the doubles the tile hash depends on as float pairs (cos 2a, sin 2a,
// O x, O y, R2, B x, N x, N y, U x, U y); the group elements (row-major 3x3) from 160
// table
// set: {"group": 0, "projection": 4, "direct_color": 1}
// set: {"group": 1, "projection": 0, "direct_color": 2, "rot_x": 20, "rot_y": -15, "snap": 0.3}
// set: {"group": 2, "projection": 4, "direct_color": 6, "facet": 0.8, "wythoff_a": 0, "wythoff_c": 0}
// set: {"group": 3, "order": 5, "projection": 1, "direct_color": 3, "edges": 0.4, "tiles": 2}
// set: {"group": 6, "projection": 4, "direct_color": 9, "edges": 0.5, "edge_mode": 1, "thickness": 0.4, "layers": 3, "depth_twist": 30}
// set: {"group": 7, "projection": 2, "direct_color": 5, "ortho_back": 0, "view_x": 20, "view_y": -35}
// set: {"group": 9, "order": 7, "projection": 4, "direct_color": 8, "facet": 1, "relief": 0.2, "relief_freq": 2, "spin": 0.4}
// set: {"group": 11, "order": 4, "projection": 3, "direct_color": 12, "boost": 0.5, "boost_twist": 30, "boost_tilt": 20}
// set: {"group": 2, "projection": 4, "direct_color": 4, "facet": 1, "stellation": 1, "thickness": 0.6, "wythoff_b": 0, "wythoff_c": 0}
// set: {"group": 13, "order": 3, "wythoff_b": 0.6, "projection": 4, "direct_color": 13, "input_3d": 1, "dc_scale": 1.3, "dc_offset": 0.1, "dc_wrap": 3}
// set: {"group": 12, "order": 5, "projection": 0, "direct_color": 7, "edges": 1, "lift": 1, "lift_scale": 1.5}
// set: {"group": 15, "projection": 4, "direct_color": 11, "lift_scale": 2}
// set: {"group": 5, "projection": 2, "direct_color": 10, "ortho_back": 1, "lift": 1, "dc_blend": 0.5}
// set: {"group": 14, "order": 7, "tri_q": 3, "tri_r": 2, "tri_depth": 30, "direct_color": 3}
// set: {"group": 14, "order": 4, "tri_q": 4, "tri_r": 2, "tri_depth": 20, "direct_color": 6, "snap": 0.2, "tri_model": 1}
// set: {"group": 14, "order": 5, "tri_q": 3, "tri_r": 2, "tri_depth": 10, "direct_color": 2, "edges": 0.5, "boost": 0.3}
// set: {"group": 14, "order": 6, "tri_q": 3, "tri_r": 2, "tri_depth": 25, "direct_color": 8, "tiles": 2, "boost": 0.4, "boost_twist": 20}
// set: {"group": 14, "order": 3, "tri_q": 7, "tri_r": 2, "tri_depth": 15, "direct_color": 13, "tri_model": 2, "rot_z": 30}
// set: {"group": 14, "order": 7, "tri_q": 3, "tri_r": 2, "tri_depth": 30, "direct_color": 1}
// set: {"group": 14, "order": 5, "tri_q": 4, "tri_r": 2, "tri_depth": 40, "direct_color": 9}
// set: {"group": 14, "order": 4, "tri_q": 4, "tri_r": 2, "tri_depth": 12, "direct_color": 10, "dc_blend": 0.7}
// set: {"group": 14, "order": 4, "tri_q": 3, "tri_r": 3, "tri_depth": 20, "direct_color": 5, "edges": 0.3, "edge_mode": 1}
// set: {"group": 14, "order": 3, "tri_q": 3, "tri_r": 2, "tri_depth": 20, "direct_color": 4, "boost": 0.2, "boost_tilt": 40}
// set: {"group": 14, "order": 6, "tri_q": 3, "tri_r": 2, "tri_depth": 20, "direct_color": 11, "wythoff_a": 0, "wythoff_b": 0.3}
// set: {"group": 5, "projection": 4, "direct_color": 5, "edges": 0.6}
// set: {"group": 4, "projection": 0, "direct_color": 7, "edges": 0.2, "wythoff_a": 0.3, "wythoff_b": 1.5}
// set: {"group": 8, "order": 5, "projection": 4, "direct_color": 5, "edges": 0.5, "facet": 0.5}
// set: {"group": 10, "order": 4, "projection": 4, "direct_color": 9, "facet": 1, "stellation": 2, "edges": 0.3, "edge_mode": 1}
// set: {"group": 1, "projection": 4, "direct_color": 13, "facet": 1, "stellation": 1, "wythoff_a": 0, "wythoff_b": 0}
// set: {"group": 3, "order": 6, "projection": 4, "direct_color": 0, "thickness": 0.5, "spin": 0.3, "rot_z": 15}
// set: {"group": 15, "projection": 1, "direct_color": 12, "lift": 1}
// set: {"group": 0, "projection": 3, "direct_color": 6, "lift": 1, "snap": 0.5, "tiles": 1}
// zextra: if (ps_has3d == 0 && ps_skip == 0) __pz += __polyhedral_sphere * __z;
int ps_tb = TBASE();
int ps_skip = 0;
int ps_has3d = 0;
int ps_group = ps_clampi(ps_ftoi(__polyhedral_sphere_group), 0, 15);
float ps_rad = (fabsf(__polyhedral_sphere_radius) < 1.0e-6f) ? 1.0e-6f : __polyhedral_sphere_radius;
float ps_s = __polyhedral_sphere * ps_rad;
int ps_dc = ps_clampi(ps_ftoi(__polyhedral_sphere_direct_color), 0, 13);
int ps_tiles = ps_clampi(ps_ftoi(__polyhedral_sphere_tiles), 0, 2);
int ps_emode = ps_clampi(ps_ftoi(__polyhedral_sphere_edge_mode), 0, 1);
int ps_wrap = ps_clampi(ps_ftoi(__polyhedral_sphere_dc_wrap), 0, 3);
float ps_edges = fminf(fmaxf(__polyhedral_sphere_edges, 0.f), 1.f);
float ps_blend = fminf(fmaxf(__polyhedral_sphere_dc_blend, 0.f), 1.f);
float ps_snap = __polyhedral_sphere_snap;
float ps_incol = __acol;
float ps_c = 0.f;
int ps_setc = 0;
if (ps_group == 14) {
  // ---- group 14: the (p,q,r) triangle group in the plane
  int geom = (int) TABLE(98);
  float lr = TABLE(15);
  float zx = __x / lr, zy = __y / lr;
  if (geom == 2) {
    float r2 = zx * zx + zy * zy;
    if (r2 >= 1.0f) {
      zx /= r2; zy /= r2;
      r2 = zx * zx + zy * zy;
      if (r2 >= 1.0f - 1.0e-12f) { float f = (1.0f - 1.0e-9f) / sqrtf(r2); zx *= f; zy *= f; }
    }
  }
  ps_foldtri(ps_tb, &zx, &zy);
  float tux = TABLE(110), tuy = TABLE(111);
  float wDist = sqrtf((zx - tux) * (zx - tux) + (zy - tuy) * (zy - tuy));
  float fzx = zx, fzy = zy;
  if (ps_snap != 0.f) {
    zx += ps_snap * (tux - zx);
    zy += ps_snap * (tuy - zy);
    ps_foldtri(ps_tb, &zx, &zy);
  }
  float eDist = 0.f;
  if (ps_edges != 0.f || ps_dc == 5) {
    float ex, ey;
    if (ps_nearesttri(ps_tb, zx, zy, &ex, &ey) == 1) {
      eDist = sqrtf((ex - zx) * (ex - zx) + (ey - zy) * (ey - zy));
      zx += ps_edges * (ex - zx);
      zy += ps_edges * (ey - zy);
    }
  }
  float ux = tux, uy = tuy, u2x = tux, u2y = -tuy;
  // the tile colours hash the tile's Wythoff point to 1e-5: tracked in double-float, as the Java's double
  int dfu = (ps_dc == 1 || ps_dc == 9 || ps_dc == 10) ? 1 : 0;
  float2 dux = make_float2(TABLE(152), TABLE(153)), duy = make_float2(TABLE(154), TABLE(155));
  float2 du2x = dux, du2y = -duy;
  int len = 0;
  int depth = ps_clampi(ps_ftoi(__polyhedral_sphere_tri_depth), 0, 1000);
  if (ps_tiles != 1) {
    len = (int) (RANDFLOAT() * (float) (depth + 1));
    if (len > depth) len = depth;
    if (ps_tiles == 2 && len - 2 * (len / 2) == 1) len--;
  }
  int last = -1;
  for (int i = 0; i < len; i++) {
    int g;
    if (last < 0) {
      g = (int) (RANDFLOAT() * 3.0f);
      if (g > 2) g = 2;
    } else {
      g = (int) (RANDFLOAT() * 2.0f);
      if (g > 1) g = 1;
      if (g >= last) g++;
    }
    ps_refl(ps_tb, g, &zx, &zy);
    ps_refl(ps_tb, g, &ux, &uy);
    if (dfu == 1) {
      ps_dfrefl(ps_tb, g, &dux, &duy);
      if (ps_dc == 9) ps_dfrefl(ps_tb, g, &du2x, &du2y);
    }
    last = g;
  }
  float btx = TABLE(113), bty = TABLE(114);
  if (btx != 0.f || bty != 0.f) {
    if (geom == 1) { zx += btx; zy += bty; }
    else {
      float sg = (geom == 2) ? 1.0f : -1.0f;
      float nx = zx + btx, ny = zy + bty;
      float dx = 1.0f + sg * (btx * zx + bty * zy);
      float dy = sg * (btx * zy - bty * zx);
      float dd = dx * dx + dy * dy;
      if (dd > 1.0e-30f) { float tx = (nx * dx + ny * dy) / dd; zy = (ny * dx - nx * dy) / dd; zx = tx; }
    }
  }
  if (__polyhedral_sphere_boost_twist != 0.f) {
    float x = TABLE(19) * zx - TABLE(20) * zy;
    zy = TABLE(20) * zx + TABLE(19) * zy;
    zx = x;
  }
  float ox = zx, oy = zy;
  int model = ps_clampi(ps_ftoi(__polyhedral_sphere_tri_model), 0, 2);
  if (geom == 2) {
    if (model == 1) {
      float ax = 1.0f + zx, ay = zy, bx = 1.0f - zx, by = -zy;
      float bb = bx * bx + by * by;
      if (bb < 1.0e-30f) ps_skip = 1;
      else {
        float qx = (ax * bx + ay * by) / bb, qy = (ay * bx - ax * by) / bb;
        ox = -qy; oy = qx;
      }
    } else if (model == 2) {
      float f = 2.0f / (1.0f + zx * zx + zy * zy);
      ox = f * zx; oy = f * zy;
    }
  }
  if (ps_skip == 1) __doHide = true;
  else {
    __px += ps_s * (TABLE(115) * ox - TABLE(116) * oy);
    __py += ps_s * (TABLE(116) * ox + TABLE(115) * oy);
    __doHide = false;
    if (ps_dc != 0) {
      ps_setc = 1;
      if (ps_dc == 1) ps_c = ps_hash(dux, duy);
      else if (ps_dc == 2) ps_c = (len - 2 * (len / 2) == 1) ? 1.0f - ps_incol : ps_incol;
      else if (ps_dc == 3) ps_c = fminf(fmaxf(wDist / TABLE(112), 0.f), 1.f);
      else if (ps_dc == 4) { float ur = sqrtf(ux * ux + uy * uy); ps_c = (geom == 2) ? fminf(fmaxf(ur, 0.f), 1.f) : atan2f(ur, 1.0f) / M_PI_2_F; }
      else if (ps_dc == 5) ps_c = fminf(fmaxf(eDist / (0.5f * TABLE(112)), 0.f), 1.f);
      else if (ps_dc == 6) ps_c = 0.5f * (float) ps_tgclass(ps_tb, fzx, fzy);
      else if (ps_dc == 7) ps_c = fminf(fmaxf(ps_tgradial(ps_tb, fzx, fzy, ps_tgclass(ps_tb, fzx, fzy)), 0.f), 1.f);
      else if (ps_dc == 8) { int cls = ps_tgclass(ps_tb, fzx, fzy); ps_c = ((float) cls + fminf(fmaxf(ps_tgradial(ps_tb, fzx, fzy, cls), 0.f), 1.f)) / 3.0f; }
      else if (ps_dc == 9) ps_c = (len - 2 * (len / 2) == 1) ? ps_hash(du2x, du2y) : ps_hash(dux, duy);
      else if (ps_dc == 10) ps_c = ps_incol + ps_hash(dux, duy);
      else if (ps_dc == 11) { float zr = sqrtf(zx * zx + zy * zy); ps_c = (geom == 2) ? fminf(fmaxf(zr, 0.f), 1.f) : atan2f(zr, 1.0f) / M_PI_2_F; }
      else if (ps_dc == 12) ps_c = atan2f(zy, zx) / (2.0f * M_PI_F) + 0.5f;
      else ps_c = atan2f(fzy - tuy, fzx - tux) / (2.0f * M_PI_F) + 0.5f;
    }
  }
} else {
  // ---- groups 0-13 and 15: the point group on the sphere
  int proj = ps_clampi(ps_ftoi(__polyhedral_sphere_projection), 0, 5);
  int in3d = ps_clampi(ps_ftoi(__polyhedral_sphere_input_3d), 0, 1);
  int chart = (int) TABLE(14);
  float lr = TABLE(15);
  float px = 0.f, py = 0.f, pz = -1.f, rBase = 1.0f;
  if (in3d != 0) {
    float len = sqrtf(__x * __x + __y * __y + __z * __z);
    if (len < 1.0e-10f) ps_skip = 2;
    else { px = __x / len; py = __y / len; pz = __z / len; rBase = len; }
  } else if (chart == 4) {
    float len = sqrtf(__x * __x + __y * __y + __z * __z);
    if (len >= 1.0e-10f) { px = __x / len; py = __y / len; pz = __z / len; }
  } else if (chart == 1) {
    float u = __x / lr, v = __y / lr;
    float rho = sqrtf(u * u + v * v);
    float rc = (rho > 1.0f) ? 1.0f : rho;
    pz = 2.0f * rc * rc - 1.0f;
    float sxy = sqrtf(fmaxf(0.f, 1.0f - pz * pz));
    if (rho < 1.0e-10f) { px = 0.f; py = 0.f; } else { px = sxy * u / rho; py = sxy * v / rho; }
  } else if (chart == 2) {
    float u = __x / lr, v = __y / lr;
    float rho = sqrtf(u * u + v * v);
    if (rho <= 1.0f) { px = u; py = v; pz = -sqrtf(fmaxf(0.f, 1.0f - rho * rho)); }
    else { px = u / rho; py = v / rho; pz = 0.f; }
  } else if (chart == 3) {
    float lon = __x / lr * M_PI_2_F;
    float lat = fminf(fmaxf(__y / lr * M_PI_2_F, -M_PI_2_F), M_PI_2_F);
    float cl = cosf(lat);
    px = cl * cosf(lon); py = cl * sinf(lon); pz = sinf(lat);
  } else {
    float u = __x / lr, v = __y / lr;
    float r2 = u * u + v * v;
    float den = 1.0f + r2;
    px = 2.0f * u / den; py = 2.0f * v / den; pz = (r2 - 1.0f) / den;
  }
  if (ps_skip == 0) {
    // orient: q = M p
    float qx = TABLE(35) * px + TABLE(36) * py + TABLE(37) * pz;
    float qy = TABLE(38) * px + TABLE(39) * py + TABLE(40) * pz;
    float qz = TABLE(41) * px + TABLE(42) * py + TABLE(43) * pz;
    int size = (int) TABLE(0);
    int fmode = (int) TABLE(2);
    float nx = TABLE(4), ny = TABLE(5), nz = TABLE(6), wedge = TABLE(7);
    float ux = TABLE(8), uy = TABLE(9), uz = TABLE(10);
    float maxDist = TABLE(11);
    int offOrb = (int) TABLE(130);
    if (fmode == 2) {
      int best = 0;
      float bestDot = -2.0f;
      for (int k = 0; k < size; k++) {
        int o = offOrb + 3 * k;
        float d = qx * TABLE(o) + qy * TABLE(o + 1) + qz * TABLE(o + 2);
        if (d > bestDot) { bestDot = d; best = k; }
      }
      int e = 160 + 9 * best;
      float fx = TABLE(e) * qx + TABLE(e + 1) * qy + TABLE(e + 2) * qz;
      float fy = TABLE(e + 3) * qx + TABLE(e + 4) * qy + TABLE(e + 5) * qz;
      float fz = TABLE(e + 6) * qx + TABLE(e + 7) * qy + TABLE(e + 8) * qz;
      qx = fx; qy = fy; qz = fz;
    } else if (fmode == 1) {
      float rr = sqrtf(qx * qx + qy * qy);
      float lon = atan2f(qy, qx);
      float w2 = 2.0f * wedge;
      float tt = lon - w2 * floorf(lon / w2);
      if (tt > wedge) tt = w2 - tt;
      qx = rr * cosf(tt); qy = rr * sinf(tt); qz = fabsf(qz);
    } else {
      int it = (int) TABLE(3);
      for (int i = 0; i < it; i++) {
        int changed = 0;
        if (qx < 0.f) { qx = -qx; changed = 1; }
        if (qy < 0.f) { qy = -qy; changed = 1; }
        float d = qx * nx + qy * ny + qz * nz;
        if (d < 0.f) { d *= 2.0f; qx -= d * nx; qy -= d * ny; qz -= d * nz; changed = 1; }
        if (changed == 0) break;
      }
    }
    float wDist = 0.f;
    if (ps_dc == 3) wDist = acosf(fminf(fmaxf(qx * ux + qy * uy + qz * uz, -1.f), 1.f));
    float cqx = qx, cqy = qy, cqz = qz;
    if ((ps_dc >= 6 && ps_dc <= 8) || ps_dc == 13) { if (fmode == 2) ps_foldparent(ps_tb, &cqx, &cqy, &cqz); }
    // Wythoff snap
    if (ps_snap != 0.f) {
      float sx = (1.0f - ps_snap) * qx + ps_snap * ux;
      float sy = (1.0f - ps_snap) * qy + ps_snap * uy;
      float sz = (1.0f - ps_snap) * qz + ps_snap * uz;
      float sl = sqrtf(sx * sx + sy * sy + sz * sz);
      if (sl > 1.0e-10f) { qx = sx / sl; qy = sy / sl; qz = sz / sl; }
    }
    // edges
    float eDist = 0.f;
    if (ps_edges != 0.f || ps_dc == 5) {
      float tx, ty, tz;
      if (ps_nearestedge(ps_tb, qx, qy, qz, &tx, &ty, &tz) == 1) {
        eDist = acosf(fminf(fmaxf(qx * tx + qy * ty + qz * tz, -1.f), 1.f));
        if (ps_edges != 0.f) {
          float ex = (1.0f - ps_edges) * qx + ps_edges * tx;
          float ey = (1.0f - ps_edges) * qy + ps_edges * ty;
          float ez = (1.0f - ps_edges) * qz + ps_edges * tz;
          float el = sqrtf(ex * ex + ey * ey + ez * ez);
          if (el > 1.0e-10f) { qx = ex / el; qy = ey / el; qz = ez / el; }
        }
      }
    }
    // the shape's radius in this direction
    float rShape = 1.0f;
    float facet = __polyhedral_sphere_facet;
    float faceDist = TABLE(12);
    int nPlanes = (int) TABLE(27);
    if (facet != 0.f && nPlanes > 0) {
      int st = ps_clampi(ps_ftoi(__polyhedral_sphere_stellation), 0, 16);
      float dk = ps_kth(ps_tb, qx, qy, qz, st + 1);
      float fl = faceDist / 8.0f;
      if (dk < fl) dk = fl;
      rShape *= 1.0f + facet * (faceDist / dk - 1.0f);
    } else if (facet != 0.f) {
      float dq = qx * ux + qy * uy + qz * uz;
      if (TABLE(16) > 0.5f) {
        float mn = 2.0f;
        for (int k = 0; k < size; k++) {
          int o = offOrb + 3 * k;
          float d = qx * TABLE(o) + qy * TABLE(o + 1) + qz * TABLE(o + 2);
          if (d < mn) mn = d;
        }
        if (-mn > dq) dq = -mn;
      }
      if (dq < faceDist) dq = faceDist;
      rShape *= 1.0f + facet * (faceDist / dq - 1.0f);
    }
    float relief = __polyhedral_sphere_relief;
    if (relief != 0.f) {
      float dn = acosf(fminf(fmaxf(qx * ux + qy * uy + qz * uz, -1.f), 1.f)) / maxDist;
      rShape *= 1.0f + relief * cosf(M_PI_F * __polyhedral_sphere_relief_freq * dn);
    }
    float depth = 0.f;
    float thick = fminf(fmaxf(__polyhedral_sphere_thickness, 0.f), 1.f);
    if (thick > 0.f) {
      int layers = ps_clampi(ps_ftoi(__polyhedral_sphere_layers), 0, 64);
      if (layers > 0) {
        int k = (int) (RANDFLOAT() * (float) layers);
        if (k >= layers) k = layers - 1;
        depth = (layers > 1) ? (float) k / (float) (layers - 1) : 0.f;
        rShape *= 1.0f - thick * depth;
      } else {
        float rc = powf(1.0f - RANDFLOAT() * (1.0f - TABLE(13)), 1.0f / 3.0f);
        depth = (1.0f - rc) / thick;
        rShape *= rc;
      }
    }
    // unfold by a random group element
    int gi = 0;
    if (ps_tiles == 0) {
      gi = (int) (RANDFLOAT() * (float) size);
      if (gi >= size) gi = size - 1;
    } else if (ps_tiles == 2) {
      int rs = (int) TABLE(1);
      int k = (int) (RANDFLOAT() * (float) rs);
      if (k >= rs) k = rs - 1;
      gi = (int) TABLE((int) TABLE(129) + k);
    }
    int e = 160 + 9 * gi;
    float gx = TABLE(e) * qx + TABLE(e + 1) * qy + TABLE(e + 2) * qz;
    float gy = TABLE(e + 3) * qx + TABLE(e + 4) * qy + TABLE(e + 5) * qz;
    float gz = TABLE(e + 6) * qx + TABLE(e + 7) * qy + TABLE(e + 8) * qz;
    // undo the orientation (M^T), then the view rotation
    float ox = TABLE(35) * gx + TABLE(38) * gy + TABLE(41) * gz;
    float oy = TABLE(36) * gx + TABLE(39) * gy + TABLE(42) * gz;
    float oz = TABLE(37) * gx + TABLE(40) * gy + TABLE(43) * gz;
    float x = TABLE(44) * ox + TABLE(45) * oy + TABLE(46) * oz;
    float y = TABLE(47) * ox + TABLE(48) * oy + TABLE(49) * oz;
    float z = TABLE(50) * ox + TABLE(51) * oy + TABLE(52) * oz;
    // Moebius boost
    if (TABLE(17) > 0.5f) {
      float tc = TABLE(21), ts = TABLE(22);
      float bx1 = tc * x - ts * z;
      float bz1 = ts * x + tc * z;
      float k = 1.0f - bz1;
      if (k > 1.0e-10f) {
        float wx = bx1 / k, wy = y / k;
        float sx = TABLE(18) * (TABLE(19) * wx - TABLE(20) * wy);
        float sy = TABLE(18) * (TABLE(20) * wx + TABLE(19) * wy);
        float r2 = sx * sx + sy * sy;
        bx1 = 2.0f * sx / (1.0f + r2);
        y = 2.0f * sy / (1.0f + r2);
        bz1 = (r2 - 1.0f) / (r2 + 1.0f);
      }
      x = tc * bx1 + ts * bz1;
      z = -ts * bx1 + tc * bz1;
    }
    // spin and depth twist around the view axis
    float twist = 0.f;
    if (__polyhedral_sphere_spin != 0.f) twist += __polyhedral_sphere_spin * M_PI_F * z;
    if (__polyhedral_sphere_depth_twist != 0.f) twist += __polyhedral_sphere_depth_twist * depth * M_PI_F / 180.0f;
    if (twist != 0.f) {
      float sa = sinf(twist), ca = cosf(twist);
      float tx = ca * x - sa * y;
      y = sa * x + ca * y;
      x = tx;
    }
    // project back
    float rTotal = rBase * rShape;
    float outX = 0.f, outY = 0.f, outZ = 0.f;
    int hideBack = 0;
    if (proj == 1) {
      float k = 1.0f - z;
      if (k < 1.0e-10f) ps_skip = 1;
      else { k = 0.5f * sqrtf(2.0f / k); outX = k * x; outY = k * y; }
    } else if (proj == 2) {
      hideBack = (z > 0.f && ps_ftoi(__polyhedral_sphere_ortho_back) <= 0) ? 1 : 0;
      outX = rTotal * x; outY = rTotal * y;
    } else if (proj == 3) {
      outX = atan2f(y, x) / M_PI_2_F;
      outY = asinf(fminf(fmaxf(z, -1.f), 1.f)) / M_PI_2_F;
    } else if (proj >= 4) {
      outX = rTotal * x; outY = rTotal * y; outZ = rTotal * z; ps_has3d = 1;
    } else {
      float k = 1.0f - z;
      if (k < 1.0e-10f) ps_skip = 1;
      else { outX = x / k; outY = y / k; }
    }
    if (ps_skip == 1) __doHide = true;
    else {
      __px += ps_s * outX;
      __py += ps_s * outY;
      if (ps_has3d == 1) __pz += ps_s * outZ;
      __doHide = (hideBack == 1);
      if (ps_dc != 0) {
        ps_setc = 1;
        float gold = 0.6180339887498949f;
        if (ps_dc == 1) ps_c = ps_frac((float) gi * gold + 0.5f * gold);
        else if (ps_dc == 2) ps_c = (TABLE((int) TABLE(128) + gi) > 0.5f) ? 1.0f - ps_incol : ps_incol;
        else if (ps_dc == 3) ps_c = fminf(fmaxf(wDist / maxDist, 0.f), 1.f);
        else if (ps_dc == 4) ps_c = fminf(fmaxf(rShape / (1.0f + fabsf(relief)), 0.f), 1.f);
        else if (ps_dc == 5) ps_c = fminf(fmaxf(eDist / (0.5f * maxDist), 0.f), 1.f);
        else if (ps_dc == 6) ps_c = 0.5f * (float) ps_faceclass(ps_tb, cqx, cqy, cqz);
        else if (ps_dc == 7) ps_c = fminf(fmaxf(ps_faceradial(ps_tb, cqx, cqy, cqz, ps_faceclass(ps_tb, cqx, cqy, cqz)), 0.f), 1.f);
        else if (ps_dc == 8) { int cls = ps_faceclass(ps_tb, cqx, cqy, cqz); ps_c = ((float) cls + fminf(fmaxf(ps_faceradial(ps_tb, cqx, cqy, cqz, cls), 0.f), 1.f)) / 3.0f; }
        else if (ps_dc == 9) { float key = (TABLE(28) > 0.5f) ? TABLE((int) TABLE(131) + gi) : (float) gi; ps_c = ps_frac(key * gold + 0.5f * gold); }
        else if (ps_dc == 10) ps_c = ps_incol + ps_frac((float) gi * gold + 0.5f * gold);
        else if (ps_dc == 11) ps_c = 0.5f * (fminf(fmaxf(z, -1.f), 1.f) + 1.0f);
        else if (ps_dc == 12) ps_c = atan2f(y, x) / (2.0f * M_PI_F) + 0.5f;
        else ps_c = atan2f(cqx * TABLE(65) + cqy * TABLE(66) + cqz * TABLE(67), cqx * TABLE(62) + cqy * TABLE(63) + cqz * TABLE(64)) / (2.0f * M_PI_F) + 0.5f;
      }
    }
  }
}
if (ps_setc == 1) {
  // dc_scale, dc_offset, dc_wrap and dc_blend
  float c = ps_c;
  float dsc = __polyhedral_sphere_dc_scale, dof = __polyhedral_sphere_dc_offset;
  if (!(dsc == 1.0f && dof == 0.f && ps_wrap == 0 && ps_blend == 1.0f && ps_dc <= 5)) {
    c = c * dsc + dof;
    int cyc = (ps_dc == 1 || ps_dc == 9 || ps_dc == 10 || ps_dc == 12 || ps_dc == 13) ? 1 : 0;
    int wrap = (ps_wrap == 0) ? ((cyc == 1) ? 2 : 1) : ps_wrap;
    if (wrap == 2) c = ps_frac(c);
    else if (wrap == 3) { float t = ps_frac(c * 0.5f) * 2.0f; c = (t > 1.0f) ? 2.0f - t : t; }
    else c = fminf(fmaxf(c, 0.f), 1.f);
    if (ps_blend != 1.0f) c = fminf(fmaxf(ps_incol + ps_blend * (c - ps_incol), 0.f), 1.f);
  }
  __pal = c;
}
// helpers
// Tools.FTOI: round half away from zero
__device__ int ps_ftoi(float v) {
  return (v >= 0.f) ? (int) (v + 0.5f) : -((int) (-v + 0.5f));
}
__device__ int ps_clampi(int v, int lo, int hi) {
  return (v < lo) ? lo : ((v > hi) ? hi : v);
}
__device__ float ps_frac(float v) {
  return v - floorf(v);
}
// tileHash: the Java's double arithmetic, in double-float (floor of a double-float: of its high part, unless that is
// a whole number, when the low part decides)
__device__ float2 ps_dffloor(float2 v) {
  float hi = floorf(v.x);
  if (hi == v.x) return c_dfadd(c_df(hi), c_df(floorf(v.y)));
  return c_df(hi);
}
__device__ float ps_hash(float2 ux, float2 uy) {
  float2 hx = ps_dffloor(c_dfadd(c_dfmul(ux, c_df(1.0e5f)), c_df(0.5f)));
  float2 hy = ps_dffloor(c_dfadd(c_dfmul(uy, c_df(1.0e5f)), c_df(0.5f)));
  return c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(hx, c_dfk(12.9898)), c_dfmul(hy, c_dfk(78.233)))), c_dfk(43758.5453)));
}
// a / b in double-float (three float quotients, each correcting the remainder of the last)
__device__ float2 ps_dfdiv(float2 a, float2 b) {
  float q1 = a.x / b.x;
  float2 r = c_dfsub(a, c_dfmul(b, c_df(q1)));
  float q2 = r.x / b.x;
  r = c_dfsub(r, c_dfmul(b, c_df(q2)));
  float q3 = r.x / b.x;
  return c_dfadd(c_dfadd(c_df(q1), c_df(q2)), c_df(q3));
}
__device__ float2 ps_dft(int tb, int i) {
  return make_float2(TABLEB(tb, 136 + 2 * i), TABLEB(tb, 137 + 2 * i));
}
// ps_refl in double-float (for the tile's Wythoff point)
__device__ void ps_dfrefl(int tb, int g, float2 *x, float2 *y) {
  if (g == 0) { *y = -*y; return; }
  if (g == 1) {
    float2 c2 = ps_dft(tb, 0), s2 = ps_dft(tb, 1);
    float2 nx = c_dfadd(c_dfmul(c2, *x), c_dfmul(s2, *y));
    *y = c_dfsub(c_dfmul(s2, *x), c_dfmul(c2, *y));
    *x = nx;
    return;
  }
  if ((int) TABLEB(tb, 98) == 1) {
    float2 bx = ps_dft(tb, 5), nx = ps_dft(tb, 6), ny = ps_dft(tb, 7);
    float2 sd = c_dfadd(c_dfmul(c_dfsub(*x, bx), nx), c_dfmul(*y, ny));
    float2 sd2 = c_dfmul(c_df(2.0f), sd);
    *x = c_dfsub(*x, c_dfmul(sd2, nx));
    *y = c_dfsub(*y, c_dfmul(sd2, ny));
  } else {
    float2 ox = ps_dft(tb, 2), oy = ps_dft(tb, 3);
    float2 dx = c_dfsub(*x, ox), dy = c_dfsub(*y, oy);
    float2 d2 = c_dfadd(c_dfmul(dx, dx), c_dfmul(dy, dy));
    if (d2.x < 1.0e-30f) return;
    float2 f = ps_dfdiv(ps_dft(tb, 4), d2);
    *x = c_dfadd(ox, c_dfmul(dx, f));
    *y = c_dfadd(oy, c_dfmul(dy, f));
  }
}
// group 14: is (x, y) on the triangle's side of the third mirror?
__device__ int ps_inside3(int tb, float x, float y) {
  int geom = (int) TABLEB(tb, 98);
  if (geom == 1) return ((x - TABLEB(tb, 101)) * TABLEB(tb, 108) + y * TABLEB(tb, 109) <= 1.0e-15f) ? 1 : 0;
  float dx = x - TABLEB(tb, 104), dy = y - TABLEB(tb, 105);
  float d2 = dx * dx + dy * dy;
  float r2 = TABLEB(tb, 106);
  if (geom == 2) return (d2 >= r2 - 1.0e-15f) ? 1 : 0;
  return (d2 <= r2 + 1.0e-15f) ? 1 : 0;
}
__device__ void ps_proj3(int tb, float *x, float *y) {
  if ((int) TABLEB(tb, 98) == 1) {
    float sd = (*x - TABLEB(tb, 101)) * TABLEB(tb, 108) + *y * TABLEB(tb, 109);
    *x -= sd * TABLEB(tb, 108);
    *y -= sd * TABLEB(tb, 109);
  } else {
    float dx = *x - TABLEB(tb, 104), dy = *y - TABLEB(tb, 105);
    float l = sqrtf(dx * dx + dy * dy);
    if (l > 1.0e-15f) {
      *x = TABLEB(tb, 104) + TABLEB(tb, 107) * dx / l;
      *y = TABLEB(tb, 105) + TABLEB(tb, 107) * dy / l;
    }
  }
}
// reflection g (0: x axis, 1: the line at angle pi/p, 2: the third mirror)
__device__ void ps_refl(int tb, int g, float *x, float *y) {
  if (g == 0) { *y = -*y; return; }
  if (g == 1) {
    float sa = TABLEB(tb, 99), ca = TABLEB(tb, 100);
    float c2 = ca * ca - sa * sa, s2 = 2.0f * sa * ca;
    float nx = c2 * *x + s2 * *y;
    *y = s2 * *x - c2 * *y;
    *x = nx;
    return;
  }
  if ((int) TABLEB(tb, 98) == 1) {
    float sd = (*x - TABLEB(tb, 101)) * TABLEB(tb, 108) + *y * TABLEB(tb, 109);
    *x -= 2.0f * sd * TABLEB(tb, 108);
    *y -= 2.0f * sd * TABLEB(tb, 109);
  } else {
    float dx = *x - TABLEB(tb, 104), dy = *y - TABLEB(tb, 105);
    float d2 = dx * dx + dy * dy;
    if (d2 < 1.0e-30f) return;
    float f = TABLEB(tb, 106) / d2;
    *x = TABLEB(tb, 104) + dx * f;
    *y = TABLEB(tb, 105) + dy * f;
  }
}
__device__ void ps_foldtri(int tb, float *x, float *y) {
  float sa = TABLEB(tb, 99), ca = TABLEB(tb, 100);
  for (int i = 0; i < 400; i++) {
    int changed = 0;
    if (*y < 0.f) { *y = -*y; changed = 1; }
    if (*x * sa - *y * ca < 0.f) { ps_refl(tb, 1, x, y); changed = 1; }
    if (ps_inside3(tb, *x, *y) == 0) { ps_refl(tb, 2, x, y); changed = 1; }
    if (changed == 0) break;
  }
}
// nearest point on an allowed side of the planar triangle; 0 if none
__device__ int ps_nearesttri(int tb, float x, float y, float *ox, float *oy) {
  int found = 0;
  float bestD = 1.0e30f;
  float bx = TABLEB(tb, 101), cx = TABLEB(tb, 102), cy = TABLEB(tb, 103), sa = TABLEB(tb, 99), ca = TABLEB(tb, 100);
  if (TABLEB(tb, 123) > 0.5f) {
    float px = fminf(fmaxf(x, 0.f), bx);
    float d = (px - x) * (px - x) + y * y;
    if (d < bestD) { bestD = d; *ox = px; *oy = 0.f; found = 1; }
  }
  if (TABLEB(tb, 124) > 0.5f) {
    float len = sqrtf(cx * cx + cy * cy);
    float t = fminf(fmaxf(x * ca + y * sa, 0.f), len);
    float px = t * ca, py = t * sa;
    float d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < bestD) { bestD = d; *ox = px; *oy = py; found = 1; }
  }
  if (TABLEB(tb, 125) > 0.5f) {
    float ptx = x, pty = y;
    ps_proj3(tb, &ptx, &pty);
    int onSide = (pty >= -1.0e-12f && ptx * sa - pty * ca >= -1.0e-12f) ? 1 : 0;
    if ((int) TABLEB(tb, 98) == 1) {
      float tx = cx - bx, ty = cy;
      float t = ((ptx - bx) * tx + pty * ty) / (tx * tx + ty * ty);
      onSide = (t >= 0.f && t <= 1.0f) ? 1 : 0;
    }
    if (onSide == 0) {
      float dB = (x - bx) * (x - bx) + y * y, dC = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (dB <= dC) { ptx = bx; pty = 0.f; } else { ptx = cx; pty = cy; }
    }
    float d = (ptx - x) * (ptx - x) + (pty - y) * (pty - y);
    if (d < bestD) { *ox = ptx; *oy = pty; found = 1; }
  }
  return found;
}
__device__ float ps_tgcosh(float px, float py, float qx, float qy) {
  float d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
  return 1.0f + 2.0f * d2 / ((1.0f - px * px - py * py) * (1.0f - qx * qx - qy * qy));
}
__device__ float ps_tgcos(float px, float py, float qx, float qy) {
  float rp = px * px + py * py, rq = qx * qx + qy * qy;
  return (4.0f * (px * qx + py * qy) + (rp - 1.0f) * (rq - 1.0f)) / ((1.0f + rp) * (1.0f + rq));
}
__device__ float ps_tgdist(int tb, float px, float py, float qx, float qy) {
  int geom = (int) TABLEB(tb, 98);
  if (geom == 2) { float c = ps_tgcosh(px, py, qx, qy); return logf(c + sqrtf(fmaxf(0.f, c * c - 1.0f))); }
  if (geom == 0) return acosf(fminf(fmaxf(ps_tgcos(px, py, qx, qy), -1.f), 1.f));
  return sqrtf((px - qx) * (px - qx) + (py - qy) * (py - qy));
}
__device__ float ps_tgscore(int tb, float qx, float qy, float vx, float vy, float norm) {
  int geom = (int) TABLEB(tb, 98);
  if (geom == 2) return ps_tgcosh(qx, qy, vx, vy) / norm;
  if (geom == 0) return -ps_tgcos(qx, qy, vx, vy) / norm;
  return (qx - vx) * (qx - vx) + (qy - vy) * (qy - vy) - norm;
}
__device__ int ps_tgclass(int tb, float qx, float qy) {
  float sa = ps_tgscore(tb, qx, qy, 0.f, 0.f, TABLEB(tb, 117));
  float sb = ps_tgscore(tb, qx, qy, TABLEB(tb, 101), 0.f, TABLEB(tb, 118));
  float sc = ps_tgscore(tb, qx, qy, TABLEB(tb, 102), TABLEB(tb, 103), TABLEB(tb, 119));
  if (sa <= sb && sa <= sc) return 0;
  return (sb <= sc) ? 1 : 2;
}
__device__ float ps_tgradial(int tb, float qx, float qy, int cls) {
  float vx = (cls == 0) ? 0.f : ((cls == 1) ? TABLEB(tb, 101) : TABLEB(tb, 102));
  float vy = (cls == 2) ? TABLEB(tb, 103) : 0.f;
  float den = TABLEB(tb, 120 + cls);
  if (den < 1.0e-12f) return 0.f;
  return ps_tgdist(tb, qx, qy, vx, vy) / den;
}
// Dirichlet groups: fold into the chamber of the parent reflection group
__device__ void ps_foldparent(int tb, float *x, float *y, float *z) {
  if (TABLEB(tb, 23) > 0.5f) {
    float wedge = TABLEB(tb, 7);
    float rr = sqrtf(*x * *x + *y * *y);
    float lon = atan2f(*y, *x);
    float w2 = 2.0f * wedge;
    float tt = lon - w2 * floorf(lon / w2);
    if (tt > wedge) tt = w2 - tt;
    *x = rr * cosf(tt);
    *y = rr * sinf(tt);
    *z = fabsf(*z);
  } else {
    float nx = TABLEB(tb, 4), ny = TABLEB(tb, 5), nz = TABLEB(tb, 6);
    for (int i = 0; i < 24; i++) {
      int changed = 0;
      if (*x < 0.f) { *x = -*x; changed = 1; }
      if (*y < 0.f) { *y = -*y; changed = 1; }
      float d = *x * nx + *y * ny + *z * nz;
      if (d < 0.f) { d *= 2.0f; *x -= d * nx; *y -= d * ny; *z -= d * nz; changed = 1; }
      if (changed == 0) break;
    }
  }
}
// Wythoff face type of a chamber point: 0 around A, 1 around B, 2 around C
__device__ int ps_faceclass(int tb, float x, float y, float z) {
  float fa = (x * TABLEB(tb, 53) + y * TABLEB(tb, 54) + z * TABLEB(tb, 55)) / TABLEB(tb, 29);
  float fb = (x * TABLEB(tb, 56) + y * TABLEB(tb, 57) + z * TABLEB(tb, 58)) / TABLEB(tb, 30);
  float fc = (x * TABLEB(tb, 59) + y * TABLEB(tb, 60) + z * TABLEB(tb, 61)) / TABLEB(tb, 31);
  if (fa >= fb && fa >= fc) return 0;
  return (fb >= fc) ? 1 : 2;
}
__device__ float ps_faceradial(int tb, float x, float y, float z, int cls) {
  int o = 53 + 3 * cls;
  float vx = TABLEB(tb, o), vy = TABLEB(tb, o + 1), vz = TABLEB(tb, o + 2);
  float den = TABLEB(tb, 32 + cls);
  if (den < 1.0e-9f) return 0.f;
  float cx = y * vz - z * vy, cy = z * vx - x * vz, cz = x * vy - y * vx;
  return atan2f(sqrtf(cx * cx + cy * cy + cz * cz), x * vx + y * vy + z * vz) / den;
}
// p satisfies every bisector constraint of U's cell (planes skip1 / skip2 excepted)
__device__ int ps_incell(int tb, float px, float py, float pz, int skip1, int skip2) {
  int m = (int) TABLEB(tb, 25), on = (int) TABLEB(tb, 133);
  for (int k = 0; k < m; k++) {
    if (k == skip1 || k == skip2) continue;
    int o = on + 3 * k;
    if (px * TABLEB(tb, o) + py * TABLEB(tb, o + 1) + pz * TABLEB(tb, o + 2) < -1.0e-9f) return 0;
  }
  return 1;
}
// nearest point on a tile edge (or mirror line) to q, inside the fundamental domain; 0 if the group has none
__device__ int ps_nearestedge(int tb, float qx, float qy, float qz, float *ox, float *oy, float *oz) {
  if (TABLEB(tb, 24) > 0.5f) {
    int found = 0;
    float bestDot = -2.0f;
    for (int i = 0; i < 3; i++) {
      if (TABLEB(tb, 95 + i) < 0.5f) continue;
      int ni = 68 + 3 * i;
      float n0 = TABLEB(tb, ni), n1 = TABLEB(tb, ni + 1), n2 = TABLEB(tb, ni + 2);
      float sd = qx * n0 + qy * n1 + qz * n2;
      float px = qx - sd * n0, py = qy - sd * n1, pz = qz - sd * n2;
      float l = sqrtf(px * px + py * py + pz * pz);
      int valid = (l > 1.0e-10f) ? 1 : 0;
      if (valid == 1) {
        px /= l; py /= l; pz /= l;
        for (int j = 0; j < 3; j++) {
          if (j == i) continue;
          int mj = 68 + 3 * j;
          if (px * TABLEB(tb, mj) + py * TABLEB(tb, mj + 1) + pz * TABLEB(tb, mj + 2) < -1.0e-12f) valid = 0;
        }
      }
      if (valid == 0) {
        int e1 = 77 + 3 * i, e2 = 86 + 3 * i;
        float d1 = qx * TABLEB(tb, e1) + qy * TABLEB(tb, e1 + 1) + qz * TABLEB(tb, e1 + 2);
        float d2 = qx * TABLEB(tb, e2) + qy * TABLEB(tb, e2 + 1) + qz * TABLEB(tb, e2 + 2);
        int ee = (d1 >= d2) ? e1 : e2;
        px = TABLEB(tb, ee); py = TABLEB(tb, ee + 1); pz = TABLEB(tb, ee + 2);
      }
      float d = qx * px + qy * py + qz * pz;
      if (d > bestDot) { bestDot = d; *ox = px; *oy = py; *oz = pz; found = 1; }
    }
    return found;
  }
  int m = (int) TABLEB(tb, 25), on = (int) TABLEB(tb, 133);
  if (m == 0) return 0;
  if (TABLEB(tb, 26) > 0.5f) {
    int bi = 0;
    float bs = 9.0f;
    for (int k = 0; k < m; k++) {
      int o = on + 3 * k;
      float sd = fabsf(qx * TABLEB(tb, o) + qy * TABLEB(tb, o + 1) + qz * TABLEB(tb, o + 2));
      if (sd < bs) { bs = sd; bi = k; }
    }
    int o = on + 3 * bi;
    float n0 = TABLEB(tb, o), n1 = TABLEB(tb, o + 1), n2 = TABLEB(tb, o + 2);
    float sd = qx * n0 + qy * n1 + qz * n2;
    float px = qx - sd * n0, py = qy - sd * n1, pz = qz - sd * n2;
    float l = sqrtf(px * px + py * py + pz * pz);
    if (l < 1.0e-10f) return 0;
    *ox = px / l; *oy = py / l; *oz = pz / l;
    return 1;
  }
  // the four nearest bisector planes
  int K = (m < 4) ? m : 4;
  int idx0 = 0, idx1 = 0, idx2 = 0, idx3 = 0;
  float sv0 = 0.f, sv1 = 0.f, sv2 = 0.f, sv3 = 0.f;
  int filled = 0;
  for (int k = 0; k < m; k++) {
    int o = on + 3 * k;
    float sd = qx * TABLEB(tb, o) + qy * TABLEB(tb, o + 1) + qz * TABLEB(tb, o + 2);
    float lastv = (filled == 1) ? sv0 : ((filled == 2) ? sv1 : ((filled == 3) ? sv2 : sv3));
    if (filled < K || sd < lastv) {
      int pos = (filled < K) ? filled : K - 1;
      if (filled < K) filled++;
      // insertion: shift larger entries up
      for (int s = 3; s >= 1; s--) {
        if (s > pos) continue;
        float pv = (s == 1) ? sv0 : ((s == 2) ? sv1 : sv2);
        int pi = (s == 1) ? idx0 : ((s == 2) ? idx1 : idx2);
        if (pv > sd) {
          if (s == 1) { sv1 = pv; idx1 = pi; } else if (s == 2) { sv2 = pv; idx2 = pi; } else { sv3 = pv; idx3 = pi; }
          pos = s - 1;
        } else break;
      }
      if (pos == 0) { sv0 = sd; idx0 = k; } else if (pos == 1) { sv1 = sd; idx1 = k; } else if (pos == 2) { sv2 = sd; idx2 = k; } else { sv3 = sd; idx3 = k; }
    }
  }
  int found = 0;
  float bestDot = -2.0f;
  for (int a = 0; a < 4; a++) {
    if (a >= filled) break;
    int ia = (a == 0) ? idx0 : ((a == 1) ? idx1 : ((a == 2) ? idx2 : idx3));
    float sa = (a == 0) ? sv0 : ((a == 1) ? sv1 : ((a == 2) ? sv2 : sv3));
    int o = on + 3 * ia;
    float px = qx - sa * TABLEB(tb, o), py = qy - sa * TABLEB(tb, o + 1), pz = qz - sa * TABLEB(tb, o + 2);
    float l = sqrtf(px * px + py * py + pz * pz);
    if (l < 1.0e-10f) continue;
    px /= l; py /= l; pz /= l;
    if (ps_incell(tb, px, py, pz, ia, -1) == 1) {
      float d = qx * px + qy * py + qz * pz;
      if (d > bestDot) { bestDot = d; *ox = px; *oy = py; *oz = pz; found = 1; }
    }
  }
  if (found == 1) return 1;
  // corner region: the nearest cell vertex among the intersections of the nearest planes
  for (int a = 0; a < 4; a++) {
    if (a >= filled) break;
    int ia = (a == 0) ? idx0 : ((a == 1) ? idx1 : ((a == 2) ? idx2 : idx3));
    for (int b = 1; b < 4; b++) {
      if (b <= a || b >= filled) continue;
      int ib = (b == 1) ? idx1 : ((b == 2) ? idx2 : idx3);
      int o1 = on + 3 * ia, o2 = on + 3 * ib;
      float a0 = TABLEB(tb, o1), a1 = TABLEB(tb, o1 + 1), a2 = TABLEB(tb, o1 + 2);
      float b0 = TABLEB(tb, o2), b1 = TABLEB(tb, o2 + 1), b2 = TABLEB(tb, o2 + 2);
      float vx = a1 * b2 - a2 * b1, vy = a2 * b0 - a0 * b2, vz = a0 * b1 - a1 * b0;
      float l = sqrtf(vx * vx + vy * vy + vz * vz);
      if (l < 1.0e-10f) continue;
      for (int sgn = 0; sgn < 2; sgn++) {
        float f = ((sgn == 0) ? 1.0f : -1.0f) / l;
        float px = vx * f, py = vy * f, pz = vz * f;
        if (ps_incell(tb, px, py, pz, ia, ib) == 1) {
          float d = qx * px + qy * py + qz * pz;
          if (d > bestDot) { bestDot = d; *ox = px; *oy = py; *oz = pz; found = 1; }
        }
      }
    }
  }
  return found;
}
// the k-th largest dot product of q with the facet planes
__device__ float ps_kth(int tb, float qx, float qy, float qz, int k) {
  int m = (int) TABLEB(tb, 27), op = (int) TABLEB(tb, 132);
  if (k > m) k = m;
  float top[17];
  for (int i = 0; i < 17; i++) top[i] = 0.f;
  int filled = 0;
  for (int i = 0; i < m; i++) {
    int o = op + 3 * i;
    float d = qx * TABLEB(tb, o) + qy * TABLEB(tb, o + 1) + qz * TABLEB(tb, o + 2);
    if (filled < k || d > top[filled - 1]) {
      int pos = (filled < k) ? filled : k - 1;
      if (filled < k) filled++;
      while (pos > 0 && top[pos - 1] < d) { top[pos] = top[pos - 1]; pos--; }
      top[pos] = d;
    }
  }
  return top[k - 1];
}
