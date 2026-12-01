// camouflage (CamouflageFunc.java, Brad Stefanov): fractal value / Perlin / cellular noise, quantised into levels
// that turn, shift and lift the point and set its colour. Written from the Java (its integer hashes wrap like Java's
// 32-bit ints). Ken Perlin's permutation (the class's static p[512]) is the variation's table
// (engine/gpu/gputables.js).
// table
// set: {"noiseType":1,"levels":6,"octaves":3,"seed":17.0,"rotation":0.8,"displacement":0.3}
// set: {"noiseType":2,"levels":3,"octaves":2,"seed":5.0,"stretch":1.7,"zOffset":0.4,"colorize":0}
// set: {"noiseType":0,"levels":8,"octaves":6,"persistence":0.7,"lacunarity":2.3}
float x = __x * __camouflage_scale;
float y = __y * __camouflage_scale * __camouflage_stretch;
float z = __z * __camouflage_scale;
float seed = __camouflage_seed;
int nt = (int)__camouflage_noiseType;
float noiseValue = 0.0, freq = 1.0, amp = 1.0;
for (int i = 0; i < (int)__camouflage_octaves; i++) {
  float n;
  if (nt == 1) n = cam_perlin(TBASE(), x * freq + seed, y * freq + seed, z * freq + seed);
  else if (nt == 2) n = cam_cellular(x * freq + seed, y * freq + seed, z * freq + seed);
  else n = cam_value(x * freq, y * freq, z * freq + seed);
  noiseValue += n * amp;
  freq *= __camouflage_lacunarity;
  amp *= __camouflage_persistence;
}
float levels = (float)(int)__camouflage_levels;
float q = floorf(noiseValue * levels);
if ((int)__camouflage_colorize == 1) {
  float ci = fmodf(fmodf(q, levels) + levels, levels);
  __pal = ci / levels;
}
float angle = q * M_PI * 2.0 * __camouflage_rotation / levels;
float mag = q * __camouflage_displacement / levels;
float zo = q * __camouflage_zOffset / levels;
float sa = sinf(angle), ca = cosf(angle);
float xn = __x * ca - __y * sa + mag;
float yn = __x * sa + __y * ca + mag;
__px += (xn - __x) * __camouflage;
__py += (yn - __y) * __camouflage;
__pz += zo * __camouflage;
// helpers
__device__ float cam_hash3(int x, int y, int z) {
  int h = x * 374761393 + y * 668265263 + z * 1103515245;
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return (float)(h & 2147483647) / 1073741823.5 - 1.0;
}
__device__ float cam_ss(float t) { return t * t * (3.0 - 2.0 * t); }
__device__ float cam_value(float x, float y, float z) {
  int ix = (int)floorf(x), iy = (int)floorf(y), iz = (int)floorf(z);
  float u = cam_ss(x - (float)ix), v = cam_ss(y - (float)iy), w = cam_ss(z - (float)iz);
  float n000 = cam_hash3(ix, iy, iz), n100 = cam_hash3(ix + 1, iy, iz);
  float n010 = cam_hash3(ix, iy + 1, iz), n110 = cam_hash3(ix + 1, iy + 1, iz);
  float n001 = cam_hash3(ix, iy, iz + 1), n101 = cam_hash3(ix + 1, iy, iz + 1);
  float n011 = cam_hash3(ix, iy + 1, iz + 1), n111 = cam_hash3(ix + 1, iy + 1, iz + 1);
  float nx00 = n000 + u * (n100 - n000), nx10 = n010 + u * (n110 - n010);
  float nx01 = n001 + u * (n101 - n001), nx11 = n011 + u * (n111 - n011);
  float nxy0 = nx00 + v * (nx10 - nx00), nxy1 = nx01 + v * (nx11 - nx01);
  return nxy0 + w * (nxy1 - nxy0);
}
__device__ float cam_cellular(float x, float y, float z) {
  int ix = (int)floorf(x), iy = (int)floorf(y), iz = (int)floorf(z);
  float minDist = 3.0e38;
  for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    int cx = ix + dx, cy = iy + dy, cz = iz + dz;
    float px = (float)cx + 0.5 * (1.0 + cam_hash3(cx, cy, cz));
    float py = (float)cy + 0.5 * (1.0 + cam_hash3(cy, cz, cx));
    float pz = (float)cz + 0.5 * (1.0 + cam_hash3(cz, cx, cy));
    float d = (x - px) * (x - px) + (y - py) * (y - py) + (z - pz) * (z - pz);
    if (d < minDist) minDist = d;
  }
  return sqrtf(minDist) * 2.0 - 1.0;
}
__device__ float cam_lerp(float a, float b, float t) { return a + t * (b - a); }
__device__ float cam_fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
__device__ float cam_grad(int hash, float x, float y, float z) {
  int h = hash & 15;
  float u = h < 8 ? x : y;
  float v = h < 4 ? y : (h == 12 || h == 14 ? x : z);
  return ((h & 1) == 0 ? u : -u) + ((h & 2) == 0 ? v : -v);
}
__device__ float cam_perlin(int tb, float x, float y, float z) {
  int X = ((int)floorf(x)) & 255, Y = ((int)floorf(y)) & 255, Z = ((int)floorf(z)) & 255;
  x -= floorf(x); y -= floorf(y); z -= floorf(z);
  float u = cam_fade(x), v = cam_fade(y), w = cam_fade(z);
  int A = TABLEBI(tb, X) + Y, AA = TABLEBI(tb, A) + Z, AB = TABLEBI(tb, A + 1) + Z;
  int B = TABLEBI(tb, X + 1) + Y, BA = TABLEBI(tb, B) + Z, BB = TABLEBI(tb, B + 1) + Z;
  // the Java calls its own lerp(a, b, t) = a + t * (b - a) here as lerp(t, a, b): kept as written
  return cam_lerp(w, cam_lerp(v, cam_lerp(u, cam_grad(TABLEBI(tb, AA), x, y, z), cam_grad(TABLEBI(tb, BA), x - 1.0, y, z)),
                               cam_lerp(u, cam_grad(TABLEBI(tb, AB), x, y - 1.0, z), cam_grad(TABLEBI(tb, BB), x - 1.0, y - 1.0, z))),
                     cam_lerp(v, cam_lerp(u, cam_grad(TABLEBI(tb, AA + 1), x, y, z - 1.0), cam_grad(TABLEBI(tb, BA + 1), x - 1.0, y, z - 1.0)),
                               cam_lerp(u, cam_grad(TABLEBI(tb, AB + 1), x, y - 1.0, z - 1.0), cam_grad(TABLEBI(tb, BB + 1), x - 1.0, y - 1.0, z - 1.0))));
}
