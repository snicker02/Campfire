// dc_perlin (DCPerlinFunc.java, slobo777): a square / disc / blur shape, retried until JWildfire's Perlin noise
// (simplex noise over octaves, NoiseTools.perlinNoise3D) at the point is in the selected band; the noise sets the
// colour. Written from the Java; the noise tables (NoiseTools p and grad3) are the table, laid out as crackle's
// (engine/gpu/gputables.js), and the noise is crackle.cu's simplexNoise3D.
// table
// set: {"shape":0,"map":0,"octaves":2,"scale":3.0,"z":0.4,"select_centre":0.2,"select_range":0.4,"select_bailout":10}
// set: {"shape":1,"map":1,"octaves":3,"scale":1.5,"edge":0.2,"centre":0.1,"range":0.6}
// set: {"shape":2,"map":2,"octaves":4,"amps":1.7,"freqs":2.3,"scale":2.0,"edge":0.15}
// set: {"shape":0,"map":3,"octaves":1,"scale":4.0,"edge":0.3,"select_centre":-0.3,"select_range":0.5,"select_bailout":20}
// set: {"shape":1,"map":4,"octaves":2,"scale":2.5,"z":0.2}
// set: {"shape":2,"map":5,"octaves":3,"scale":1.2,"z":-0.3}
// set: {"shape":0,"map":0,"color_only":1,"octaves":2,"scale":2.0}
int tb = TBASE();
float nb = __dc_perlin_select_centre - __dc_perlin_select_range;
nb = nb > 0.75 ? 0.75 : nb;
nb = nb < -2.0 ? -3.0 : nb;
float nt = __dc_perlin_select_centre + __dc_perlin_select_range;
nt = nt < -0.75 ? -0.75 : nt;
nt = nt > 3.0 ? 3.0 : nt;
float vx = 0.0, vy = 0.0, p = 0.0, e = 0.0;
float ed = __dc_perlin_edge, sc = __dc_perlin_scale, zz = __dc_perlin_z;
int shape = (int)__dc_perlin_shape, map = (int)__dc_perlin_map, oct = (int)__dc_perlin_octaves, bail = (int)__dc_perlin_select_bailout;
int t = 0;
for (int guard = 0; guard < 100000; guard++) {
  e = 0.0;
  if (__dc_perlin == 0.0) { vx = __x; vy = __y; }
  else if (shape == 0) {
    vx = (1.0 + ed) * (((int)__dc_perlin_color_only > 0 ? __x : RANDFLOAT()) - 0.5);
    vy = (1.0 + ed) * (((int)__dc_perlin_color_only > 0 ? __y : RANDFLOAT()) - 0.5);
    float r = vx * vx > vy * vy ? vx : vy;
    if (r > 1.0 - ed) e = 0.5 * (r - 1.0 + ed) / ed;
  } else if (shape == 1 || shape == 2) {
    float r;
    if (shape == 1) { r = RANDFLOAT() + RANDFLOAT(); r = (r > 1.0) ? 2.0 - r : r; r *= (1.0 + ed); }
    else r = (1.0 + ed) * RANDFLOAT();
    if (r > 1.0 - ed) e = 0.5 * (r - 1.0 + ed) / ed;
    float th = RANDFLOAT() * 2.0 * M_PI;
    vx = 0.5 * r * sinf(th); vy = 0.5 * r * cosf(th);
  }
  float v0 = sc * vx, v1 = sc * vy, v2 = sc * zz;
  if (map == 1) { float r = 1.0 / (vx * vx + vy * vy + 1.0e-30); v0 = sc * vx * r; v1 = sc * vy * r; }
  else if (map == 2) { float r = 1.0 / (vx * vx + vy * vy + 0.5); v0 = sc * vx * r; v1 = sc * vy * r; }
  else if (map == 3) { float r = 1.0 / (vx * vx + vy * vy + 0.25); v0 = sc * vx * r; v1 = sc * vy * r; }
  else if (map == 4 || map == 5) {
    float r = 0.25 - (vx * vx + vy * vy);
    r = r < 0.0 ? sqrtf(-r) : sqrtf(r);
    v2 = sc * ((map == 5 ? 2.0 : 1.0) * r + zz);
  }
  // NoiseTools.perlinNoise3D
  p = 0.0;
  float a = 1.0;
  for (int i = 0; i < oct; i++) {
    p += dcp_noise(tb, v0, v1, v2) / a;
    a *= __dc_perlin_amps; v0 *= __dc_perlin_freqs; v1 *= __dc_perlin_freqs; v2 *= __dc_perlin_freqs;
  }
  if (p > 0.0) e = p * (1.0 + e * e * 20.0) + 2.0 * e;
  else e = p * (1.0 + e * e * 20.0) - 2.0 * e;
  if (!((e < nb || e > nt) && t++ < bail)) break;
}
__px += __dc_perlin * vx;
__py += __dc_perlin * vy;
float col = __dc_perlin_centre + __dc_perlin_range * p;
__pal = col - floorf(col);
// zextra: __pz += __dc_perlin * __z;
// helpers
__device__ float dcp_noise(int tb, float vx, float vy, float vz) {
  float skewIn = (vx + vy + vz) * (1.0 / 3.0);
  int i = (int)floorf(vx + skewIn);
  int j = (int)floorf(vy + skewIn);
  int k = (int)floorf(vz + skewIn);
  float t = (float)(i + j + k) * (1.0 / 6.0);
  float x0 = vx - ((float)i - t), y0 = vy - ((float)j - t), z0 = vz - ((float)k - t);
  int i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }
  float G3 = 1.0 / 6.0;
  float x1 = x0 - (float)i1 + G3, y1 = y0 - (float)j1 + G3, z1 = z0 - (float)k1 + G3;
  float x2 = x0 - (float)i2 + 2.0 * G3, y2 = y0 - (float)j2 + 2.0 * G3, z2 = z0 - (float)k2 + 2.0 * G3;
  float x3 = x0 - 1.0 + 3.0 * G3, y3 = y0 - 1.0 + 3.0 * G3, z3 = z0 - 1.0 + 3.0 * G3;
  // i & 0x3ff (WebGL1 has no bitwise and): the same for any int
  int ii = i - 1024 * (int)floorf((float)i / 1024.0);
  int jj = j - 1024 * (int)floorf((float)j / 1024.0);
  int kk = k - 1024 * (int)floorf((float)k / 1024.0);
  int g0 = TABLEBI(tb, 882 + ii + TABLEBI(tb, 882 + jj + TABLEBI(tb, 882 + kk)));
  int g1 = TABLEBI(tb, 882 + ii + i1 + TABLEBI(tb, 882 + jj + j1 + TABLEBI(tb, 882 + kk + k1)));
  int g2 = TABLEBI(tb, 882 + ii + i2 + TABLEBI(tb, 882 + jj + j2 + TABLEBI(tb, 882 + kk + k2)));
  int g3 = TABLEBI(tb, 882 + ii + 1 + TABLEBI(tb, 882 + jj + 1 + TABLEBI(tb, 882 + kk + 1)));
  float n = 0.0;
  float t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0.0) { t0 *= t0; n += t0 * t0 * (TABLEB(tb, 2932 + 3 * g0) * x0 + TABLEB(tb, 2933 + 3 * g0) * y0 + TABLEB(tb, 2934 + 3 * g0) * z0); }
  float t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0.0) { t1 *= t1; n += t1 * t1 * (TABLEB(tb, 2932 + 3 * g1) * x1 + TABLEB(tb, 2933 + 3 * g1) * y1 + TABLEB(tb, 2934 + 3 * g1) * z1); }
  float t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0.0) { t2 *= t2; n += t2 * t2 * (TABLEB(tb, 2932 + 3 * g2) * x2 + TABLEB(tb, 2933 + 3 * g2) * y2 + TABLEB(tb, 2934 + 3 * g2) * z2); }
  float t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0.0) { t3 *= t3; n += t3 * t3 * (TABLEB(tb, 2932 + 3 * g3) * x3 + TABLEB(tb, 2933 + 3 * g3) * y3 + TABLEB(tb, 2934 + 3 * g3) * z3); }
  return 32.0 * n;
}
