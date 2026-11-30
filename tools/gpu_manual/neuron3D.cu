// neuron3D (Neuron3DFunc.java): neurons (orbs with Perlin-noise tendrils) in random cells of a 3D grid, joined by
// noisy connector tubes. Written from the Java. Which cells hold a neuron, and which connectors exist, come from
// java.util.Random seeded with 64-bit cell hashes: emulated exactly here (its 48-bit state in four 12-bit limbs,
// the hashes' low 48 bits likewise). The Perlin permutation (PerlinNoise(seed)) is the variation's table
// (engine/gpu/gputables.js: 512 ints).
// table
// set: {"zoom":4.0,"density":0.7,"seed":777,"connectorThickness":0.1,"connectorProb":0.9,"connectorTexture":0.3}
// set: {"zoom":15.0,"density":0.3,"seed":-42,"type2_prob":0.6,"turbulence":0.2,"noiseAmp":0.4,"connectorTexture":0.0}
// set: {"zoom":7.0,"density":0.5,"seed":2024,"connectorThickness":0.0,"noiseFreq":4.0}
float zoom = __neuron3D_zoom;
int seed = (int)__neuron3D_seed;
bool done = false;
for (int i = 0; i < 20 && !done; i++) {
  float ix = floorf((RANDFLOAT() * 2.0 - 1.0) * zoom);
  float iy = floorf((RANDFLOAT() * 2.0 - 1.0) * zoom);
  float iz = floorf((RANDFLOAT() * 2.0 - 1.0) * zoom);
  int startType = neu_type((int)ix, (int)iy, (int)iz, seed, __neuron3D_density, __neuron3D_type2_prob);
  if (startType == 0) continue;
  bool drawConnector = RANDFLOAT() < 0.5;
  if (drawConnector && __neuron3D_connectorThickness > 0.0) {
    int dx = (int)floorf(RANDFLOAT() * 3.0) - 1;
    int dy = (int)floorf(RANDFLOAT() * 3.0) - 1;
    int dz = (int)floorf(RANDFLOAT() * 3.0) - 1;
    if (dx == 0 && dy == 0 && dz == 0) continue;
    float nx = ix + (float)dx, ny = iy + (float)dy, nz = iz + (float)dz;
    int neighborType = neu_type((int)nx, (int)ny, (int)nz, seed, __neuron3D_density, __neuron3D_type2_prob);
    if (neighborType == 0) continue;
    int connHash = (int)ix * 13 + (int)iy * 31 + (int)iz * 53 + (int)nx * 71 + (int)ny * 97 + (int)nz * 113 + seed;
    int a0, a1, a2, a3;
    jr_limbs(connHash, &a0, &a1, &a2, &a3);
    jr_scramble(&a0, &a1, &a2, &a3);
    if (jr_double(&a0, &a1, &a2, &a3) < __neuron3D_connectorProb) {
      float sR = startType == 1 ? __neuron3D_radius : __neuron3D_radius2;
      float nR = neighborType == 1 ? __neuron3D_radius : __neuron3D_radius2;
      float3 c0 = make_float3(ix + 0.5, iy + 0.5, iz + 0.5);
      float3 c1 = make_float3(nx + 0.5, ny + 0.5, nz + 0.5);
      float3 vt = c1 - c0;
      float vl = sqrtf(vt.x * vt.x + vt.y * vt.y + vt.z * vt.z);
      if (vl > 1e-9) {
        float3 nrm = vt / vl;
        float3 st = c0 + nrm * sR;
        float3 en = c1 - nrm * nR;
        float3 cv = en - st;
        float t = RANDFLOAT();
        float3 pl = st + cv * t;
        float r = RANDFLOAT() * __neuron3D_connectorThickness;
        float angle = RANDFLOAT() * 2.0 * M_PI;
        float3 p1;
        if (fabsf(cv.x) < 1e-6 && fabsf(cv.z) < 1e-6) p1 = make_float3(1.0, 0.0, 0.0);
        else p1 = make_float3(-cv.z, 0.0, cv.x);
        p1 = p1 / sqrtf(p1.x * p1.x + p1.y * p1.y + p1.z * p1.z);
        float3 p2 = make_float3(cv.y * p1.z - cv.z * p1.y, cv.z * p1.x - cv.x * p1.z, cv.x * p1.y - cv.y * p1.x);
        p2 = p2 / sqrtf(p2.x * p2.x + p2.y * p2.y + p2.z * p2.z);
        float3 fin = pl + (p1 * cosf(angle) + p2 * sinf(angle)) * r;
        if (__neuron3D_connectorTexture > 0.0) {
          float na = t * __neuron3D_connectorTexFreq;
          float ch = (float)connHash;
          float n1 = neu_noise(TBASE(), na, ch + 1.2, ch + 3.4);
          float n2 = neu_noise(TBASE(), na, ch + 5.6, ch + 7.8);
          fin = fin + (p1 * n1 + p2 * n2) * __neuron3D_connectorTexture;
        }
        __px = (fin.x / zoom) * __neuron3D;
        __py = (fin.y / zoom) * __neuron3D;
        __pz = (fin.z / zoom) * __neuron3D;
        __pal = __neuron3D_lineColor;
        done = true;
        continue;
      }
    }
  }
  float cR = startType == 1 ? __neuron3D_radius : __neuron3D_radius2;
  float cC = startType == 1 ? __neuron3D_orbColor : __neuron3D_orbColor2;
  float r = cR * cbrtf(RANDFLOAT());
  float theta = RANDFLOAT() * 2.0 * M_PI;
  float phi = acosf(2.0 * RANDFLOAT() - 1.0);
  float cx = r * sinf(phi) * cosf(theta), cy = r * sinf(phi) * sinf(theta), cz = r * cosf(phi);
  float dist = sqrtf(cx * cx + cy * cy + cz * cz);
  float nf = __neuron3D_noiseFreq, tb = __neuron3D_turbulence;
  float freq = cx * nf;
  float qx = cx + tb * neu_noise(TBASE(), freq, cy * nf, cz * nf);
  float qy = cy + tb * neu_noise(TBASE(), freq + 5.2, cy * nf + 1.3, cz * nf);
  float qz = cz + tb * neu_noise(TBASE(), freq + 8.7, cy * nf + 3.4, cz * nf + 4.6);
  float noise = neu_noise(TBASE(), qx * nf, qy * nf, qz * nf);
  float newDist = dist + noise * __neuron3D_noiseAmp;
  if (dist > 1e-9) {
    float sc = newDist / dist;
    __px = ((ix + 0.5 + cx * sc) / zoom) * __neuron3D;
    __py = ((iy + 0.5 + cy * sc) / zoom) * __neuron3D;
    __pz = ((iz + 0.5 + cz * sc) / zoom) * __neuron3D;
    __pal = cC;
    done = true;
  }
}
if (!done) { __px = 0.0; __py = 0.0; __pz = 0.0; }
// helpers
// java.util.Random: seed = seed * 0x5DEECE66D + 0xB mod 2^48, the state in 12-bit limbs a0 (lowest) .. a3
__device__ void jr_step(int *a0, int *a1, int *a2, int *a3) {
  int b0 = *a0, b1 = *a1, b2 = *a2, b3 = *a3;
  int r = b0 * 1645 + 11; *a0 = r & 4095; int c = r >> 12;
  r = b0 * 3790 + b1 * 1645 + c; *a1 = r & 4095; c = r >> 12;
  r = b0 * 1502 + b1 * 3790 + b2 * 1645 + c; *a2 = r & 4095; c = r >> 12;
  r = b1 * 1502 + b2 * 3790 + b3 * 1645 + c; *a3 = r & 4095;
}
// nextDouble: (next(26) << 27 + next(27)) / 2^53
__device__ float jr_double(int *a0, int *a1, int *a2, int *a3) {
  jr_step(a0, a1, a2, a3);
  int h = (*a3 << 14) | (*a2 << 2) | (*a1 >> 10);
  jr_step(a0, a1, a2, a3);
  int l = (*a3 << 15) | (*a2 << 3) | (*a1 >> 9);
  return (float)h * (1.0 / 67108864.0) + (float)l * (1.0 / 9007199254740992.0);
}
// a 32-bit int as a long, low 48 bits
__device__ void jr_limbs(int v, int *l0, int *l1, int *l2, int *l3) {
  *l0 = v & 4095; *l1 = (v >> 12) & 4095; *l2 = ((v >> 24) & 255) | (v < 0 ? 3840 : 0); *l3 = v < 0 ? 4095 : 0;
}
// setSeed's scramble: seed ^ 0x5DEECE66D
__device__ void jr_scramble(int *a0, int *a1, int *a2, int *a3) {
  *a0 = *a0 ^ 1645; *a1 = *a1 ^ 3790; *a2 = *a2 ^ 1502;
}
// (long)v * c, low 48 bits, XORed into a0..a3; c in 12-bit limbs c0 c1 c2
__device__ void jr_mulxor(int v, int c0, int c1, int c2, int *a0, int *a1, int *a2, int *a3) {
  int l0, l1, l2, l3;
  jr_limbs(v, &l0, &l1, &l2, &l3);
  int r = l0 * c0; int r0 = r & 4095; int c = r >> 12;
  r = l0 * c1 + l1 * c0 + c; int r1 = r & 4095; c = r >> 12;
  r = l0 * c2 + l1 * c1 + l2 * c0 + c; int r2 = r & 4095; c = r >> 12;
  r = l1 * c2 + l2 * c1 + l3 * c0 + c; int r3 = r & 4095;
  *a0 = *a0 ^ r0; *a1 = *a1 ^ r1; *a2 = *a2 ^ r2; *a3 = *a3 ^ r3;
}
// getNeuronType: new Random(ix * 73856093 ^ iy * 19349663 ^ iz * 83492791 ^ seed)
__device__ int neu_type(int ix, int iy, int iz, int seed, float density, float t2p) {
  int a0, a1, a2, a3;
  jr_limbs(seed, &a0, &a1, &a2, &a3);
  jr_mulxor(ix, 1117, 1647, 4, &a0, &a1, &a2, &a3);
  jr_mulxor(iy, 159, 628, 1, &a0, &a1, &a2, &a3);
  jr_mulxor(iz, 4023, 3999, 4, &a0, &a1, &a2, &a3);
  jr_scramble(&a0, &a1, &a2, &a3);
  if (jr_double(&a0, &a1, &a2, &a3) < density) {
    if (jr_double(&a0, &a1, &a2, &a3) < t2p) return 2;
    return 1;
  }
  return 0;
}
__device__ float neu_grad(int hash, float x, float y, float z) {
  int h = hash & 15;
  float u = h < 8 ? x : y;
  float v = h < 4 ? y : (h == 12 || h == 14 ? x : z);
  return ((h & 1) == 0 ? u : -u) + ((h & 2) == 0 ? v : -v);
}
__device__ float neu_fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// PerlinNoise.noise, its permutation p[512] in the table
__device__ float neu_noise(int tb, float x, float y, float z) {
  int X = ((int)floorf(x)) & 255, Y = ((int)floorf(y)) & 255, Z = ((int)floorf(z)) & 255;
  x -= floorf(x); y -= floorf(y); z -= floorf(z);
  float u = neu_fade(x), v = neu_fade(y), w = neu_fade(z);
  int A = TABLEBI(tb, X) + Y, AA = TABLEBI(tb, A) + Z, AB = TABLEBI(tb, A + 1) + Z;
  int B = TABLEBI(tb, X + 1) + Y, BA = TABLEBI(tb, B) + Z, BB = TABLEBI(tb, B + 1) + Z;
  return mix(mix(mix(neu_grad(TABLEBI(tb, AA), x, y, z), neu_grad(TABLEBI(tb, BA), x - 1.0, y, z), u),
                 mix(neu_grad(TABLEBI(tb, AB), x, y - 1.0, z), neu_grad(TABLEBI(tb, BB), x - 1.0, y - 1.0, z), u), v),
             mix(mix(neu_grad(TABLEBI(tb, AA + 1), x, y, z - 1.0), neu_grad(TABLEBI(tb, BA + 1), x - 1.0, y, z - 1.0), u),
                 mix(neu_grad(TABLEBI(tb, AB + 1), x, y - 1.0, z - 1.0), neu_grad(TABLEBI(tb, BB + 1), x - 1.0, y - 1.0, z - 1.0), u), v), w);
}
