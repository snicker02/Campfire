// drunken_tiles (DrunkenTilesFunc.java, Brad Stefanov): each grid cell gets a centre jittered by java.util.Random
// seeded with seed ^ (ix * 31) ^ iy (emulated exactly: its 48-bit state in four 12-bit limbs); a point inside the
// cell's shape (circle, square, ellipse, triangle, rhombus, hexagon, star, cross, ring, flower, n-star, cloud) is
// wrapped, spaced and twisted about it. Written from the Java.
// set: {"seed":7,"cellsize":0.4,"shape_boundary_type":3,"offset_strength":0.4,"spacing":0.2,"outer_twist":1.5}
// set: {"seed":42,"cellsize":0.6,"shape_boundary_type":6,"inner_radius_factor":0.4,"inner_twist":0.5}
// set: {"seed":3,"cellsize":0.3,"shape_boundary_type":9,"flowerPetals":4,"radius_factor":1.3}
// set: {"seed":11,"cellsize":0.5,"shape_boundary_type":11,"cloudAmplitude":0.4,"cloudFrequency":3.0}
// set: {"seed":5,"cellsize":0.45,"shape_boundary_type":8,"inner_radius_factor":0.3,"aspect_ratio":1.6}
// set: {"seed":9,"cellsize":0.5,"shape_boundary_type":10,"starPoints":6,"inner_radius_factor":0.5}
// zextra: __pz += __drunken_tiles * __z;
float cellsize = __drunken_tiles_cellsize;
if (cellsize <= 1e-9) cellsize = 1e-9;
float radius = fabsf(cellsize * 0.5 * __drunken_tiles_radius_factor);
if (radius <= 1e-9) radius = 1e-9;
float r2 = radius * radius;
float inputX = __x, inputY = __y;
float finalX = inputX, finalY = inputY;
float inv = 1.0 / cellsize;
int ix = (int)floorf(inputX * inv), iy = (int)floorf(inputY * inv);
float Cxr = ((float)ix + 0.5) * cellsize, Cyr = ((float)iy + 0.5) * cellsize;
int cellSeed = ((int)__drunken_tiles_seed) ^ (ix * 31) ^ iy;
int a0, a1, a2, a3;
dtj_limbs(cellSeed, &a0, &a1, &a2, &a3);
dtj_scramble(&a0, &a1, &a2, &a3);
float os = __drunken_tiles_offset_strength;
float Ox = (dtj_double(&a0, &a1, &a2, &a3) * 2.0 - 1.0) * os * cellsize;
float Oy = (dtj_double(&a0, &a1, &a2, &a3) * 2.0 - 1.0) * os * cellsize;
float Cx = Cxr + Ox, Cy = Cyr + Oy;
float Lx = inputX - Cx, Ly = inputY - Cy;
float d2 = -1.0;
bool eff = false;
int bt = (int)__drunken_tiles_shape_boundary_type;
float irf = __drunken_tiles_inner_radius_factor;
if (bt == 1) { if (fabsf(Lx) <= radius && fabsf(Ly) <= radius) { eff = true; d2 = Lx * Lx + Ly * Ly; } }
else if (bt == 2) { float ar = fmaxf(1e-9, fabsf(__drunken_tiles_aspect_ratio)); float rx = radius, ry = radius / ar; float rxs = rx * rx, rys = ry * ry; if (rxs > 1e-12 && rys > 1e-12) { if ((Lx * Lx) / rxs + (Ly * Ly) / rys <= 1.0) { eff = true; d2 = Lx * Lx + Ly * Ly; } } }
else if (bt == 3) {
  float r = radius, s32 = sqrtf(3.0) / 2.0;
  float v1x = 0.0, v1y = r, v2x = r * s32, v2y = -r / 2.0, v3x = -r * s32, v3y = -r / 2.0;
  float e1 = (Lx - v2x) * (v1y - v2y) - (v1x - v2x) * (Ly - v2y);
  float e2 = (Lx - v3x) * (v2y - v3y) - (v2x - v3x) * (Ly - v3y);
  float e3 = (Lx - v1x) * (v3y - v1y) - (v3x - v1x) * (Ly - v1y);
  bool hn = e1 < 0.0 || e2 < 0.0 || e3 < 0.0, hp = e1 > 0.0 || e2 > 0.0 || e3 > 0.0;
  if (!(hn && hp)) { eff = true; d2 = Lx * Lx + Ly * Ly; }
}
else if (bt == 4) { float c = cosf(-M_PI / 4.0), s = sinf(-M_PI / 4.0); float rx = c * Lx - s * Ly, ry = s * Lx + c * Ly; if (fabsf(rx) <= radius && fabsf(ry) <= radius) { eff = true; d2 = Lx * Lx + Ly * Ly; } }
else if (bt == 5 || bt == 6) {
  int nv = bt == 5 ? 6 : 10;
  float step = bt == 5 ? M_PI / 3.0 : M_PI / 5.0;
  float rO = radius, rI = radius * fmaxf(0.01, fminf(1.0, irf));
  bool inside = true;
  float v1x = 0.0, v1y = 0.0, v2x = 0.0, v2y = rO;
  for (int i = 0; i < nv; i++) {
    v1x = v2x; v1y = v2y;
    float ca = M_PI / 2.0 + (float)(i + 1) * step;
    float cR = bt == 5 ? rO : (((i + 1) % 2 == 0) ? rO : rI);
    v2x = cR * cosf(ca); v2y = cR * sinf(ca);
    if ((v2x - v1x) * (Ly - v1y) - (v2y - v1y) * (Lx - v1x) < 0.0) { inside = false; break; }
  }
  if (inside) { eff = true; d2 = Lx * Lx + Ly * Ly; }
}
else if (bt == 7) { float arm = radius * fmaxf(0.01, fminf(1.0, __drunken_tiles_arm_width_factor)); if ((fabsf(Lx) <= arm && fabsf(Ly) <= radius) || (fabsf(Lx) <= radius && fabsf(Ly) <= arm)) { eff = true; d2 = Lx * Lx + Ly * Ly; } }
else if (bt == 8) { float rI = radius * fmaxf(0.0, fminf(0.99, irf)); d2 = Lx * Lx + Ly * Ly; if (d2 >= rI * rI && d2 <= r2) eff = true; }
else if (bt == 9) {
  float cr = sqrtf(Lx * Lx + Ly * Ly);
  if (cr <= radius) {
    if (cr < 1e-9) { eff = true; d2 = 0.0; }
    else { float k = fmaxf(2.0, (float)(int)__drunken_tiles_flowerPetals); float fb = radius * fabsf(cosf(k * atan2f(Ly, Lx))); if (cr <= fb + 1e-9) { eff = true; d2 = cr * cr; } }
  }
}
else if (bt == 10) {
  float cr = sqrtf(Lx * Lx + Ly * Ly);
  if (cr <= radius) {
    if (cr < 1e-9) { eff = true; d2 = 0.0; }
    else {
      float ang = atan2f(Ly, Lx);
      if (ang < 0.0) ang += 2.0 * M_PI;
      float k = fmaxf(3.0, (float)(int)__drunken_tiles_starPoints);
      float depth = fmaxf(0.0, fminf(1.0, irf));
      float Ri = radius * depth;
      float apv = M_PI / k;
      int si = (int)floorf(ang / apv);
      float t = (ang - (float)si * apv) / apv;
      float tn = 2.0 * fabsf(t - 0.5);
      float sb = (si % 2 == 0) ? Ri + (radius - Ri) * (1.0 - tn) : Ri + (radius - Ri) * tn;
      if (cr <= sb + 1e-9) { eff = true; d2 = cr * cr; }
    }
  }
}
else if (bt == 11) {
  float cr = sqrtf(Lx * Lx + Ly * Ly);
  if (cr <= radius * (1.0 + fabsf(__drunken_tiles_cloudAmplitude))) {
    if (cr < 1e-9) { eff = true; d2 = 0.0; }
    else {
      float ang = atan2f(Ly, Lx);
      float amp = fmaxf(0.0, __drunken_tiles_cloudAmplitude), fr = fmaxf(1e-6, __drunken_tiles_cloudFrequency);
      float nz = 0.6 * sinf(fr * ang) + 0.3 * sinf(2.1 * fr * ang + 1.23) + 0.1 * sinf(4.3 * fr * ang + 4.56);
      if (cr <= radius * (1.0 + amp * nz) + 1e-9) { eff = true; d2 = cr * cr; }
    }
  }
}
else { d2 = Lx * Lx + Ly * Ly; if (d2 <= r2) eff = true; }
if (eff) {
  float sLx = Lx / radius, sLy = Ly / radius;
  if (sLx > 1.0) sLx -= 2.0;
  if (sLx < -1.0) sLx += 2.0;
  if (sLy > 1.0) sLy -= 2.0;
  if (sLy < -1.0) sLy += 2.0;
  float k = 1.0 + __drunken_tiles_spacing;
  float jx = sLx * k * radius, jy = sLy * k * radius;
  float tw;
  if (bt == 1) tw = fminf(1.0, fmaxf(fabsf(Lx), fabsf(Ly)) / radius);
  else if (bt == 4) { float c = cosf(-M_PI / 4.0), s = sinf(-M_PI / 4.0); float rx = c * Lx - s * Ly, ry = s * Lx + c * Ly; tw = fminf(1.0, fmaxf(fabsf(rx), fabsf(ry)) / radius); }
  else { if (d2 < 0.0) d2 = Lx * Lx + Ly * Ly; tw = fminf(1.0, sqrtf(d2) / radius); }
  float th = __drunken_tiles_inner_twist * (1.0 - tw) + __drunken_tiles_outer_twist * tw;
  float s = sinf(th), c = cosf(th);
  finalX = Cx + c * jx - s * jy;
  finalY = Cy + s * jx + c * jy;
}
__px += __drunken_tiles * finalX;
__py += __drunken_tiles * finalY;
// helpers
// java.util.Random: seed = seed * 0x5DEECE66D + 0xB mod 2^48, the state in 12-bit limbs a0 (lowest) .. a3
__device__ void dtj_step(int *a0, int *a1, int *a2, int *a3) {
  int b0 = *a0, b1 = *a1, b2 = *a2, b3 = *a3;
  int r = b0 * 1645 + 11; *a0 = r & 4095; int c = r >> 12;
  r = b0 * 3790 + b1 * 1645 + c; *a1 = r & 4095; c = r >> 12;
  r = b0 * 1502 + b1 * 3790 + b2 * 1645 + c; *a2 = r & 4095; c = r >> 12;
  r = b1 * 1502 + b2 * 3790 + b3 * 1645 + c; *a3 = r & 4095;
}
// nextDouble: (next(26) << 27 + next(27)) / 2^53
__device__ float dtj_double(int *a0, int *a1, int *a2, int *a3) {
  dtj_step(a0, a1, a2, a3);
  int h = (*a3 << 14) | (*a2 << 2) | (*a1 >> 10);
  dtj_step(a0, a1, a2, a3);
  int l = (*a3 << 15) | (*a2 << 3) | (*a1 >> 9);
  return (float)h * (1.0 / 67108864.0) + (float)l * (1.0 / 9007199254740992.0);
}
// a 32-bit int as a long, low 48 bits
__device__ void dtj_limbs(int v, int *l0, int *l1, int *l2, int *l3) {
  *l0 = v & 4095; *l1 = (v >> 12) & 4095; *l2 = ((v >> 24) & 255) | (v < 0 ? 3840 : 0); *l3 = v < 0 ? 4095 : 0;
}
// setSeed's scramble: seed ^ 0x5DEECE66D
__device__ void dtj_scramble(int *a0, int *a1, int *a2, int *a3) {
  *a0 = *a0 ^ 1645; *a1 = *a1 ^ 3790; *a2 = *a2 ^ 1502;
}
// (long)v * c, low 48 bits, XORed into a0..a3; c in 12-bit limbs c0 c1 c2
__device__ void dtj_mulxor(int v, int c0, int c1, int c2, int *a0, int *a1, int *a2, int *a3) {
  int l0, l1, l2, l3;
  dtj_limbs(v, &l0, &l1, &l2, &l3);
  int r = l0 * c0; int r0 = r & 4095; int c = r >> 12;
  r = l0 * c1 + l1 * c0 + c; int r1 = r & 4095; c = r >> 12;
  r = l0 * c2 + l1 * c1 + l2 * c0 + c; int r2 = r & 4095; c = r >> 12;
  r = l1 * c2 + l2 * c1 + l3 * c0 + c; int r3 = r & 4095;
  *a0 = *a0 ^ r0; *a1 = *a1 ^ r1; *a2 = *a2 ^ r2; *a3 = *a3 ^ r3;
}
