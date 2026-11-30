// pixel_flow (PixelFlowFunc.java): streaks each point along a direction by a hashed, block-wise length. Written from
// the Java; JWildfire's GPU code leaves out the block length (fLen), divides the hash by 2^32 instead of
// Integer.MAX_VALUE, and adds the block jitter truncated instead of as Java's int += double ((int)(b + v)).
// set: {"angle":30,"len":0.4,"width":17,"seed":7,"enable_dc":1}
// set: {"angle":-120,"len":1.3,"width":350,"seed":-1234,"enable_dc":0}
float a_rad = __pixel_flow_angle * 0.0174532925;
float sina = sinf(a_rad);
float cosa = cosf(a_rad);
int seed = (int)__pixel_flow_seed;
int blockx = (int)floorf(__x * __pixel_flow_width);
blockx = (int)((float)blockx + (2.0 - 4.0 * pf_hash(blockx * seed + 1)));
int blocky = (int)floorf(__y * __pixel_flow_width);
blocky = (int)((float)blocky + (2.0 - 4.0 * pf_hash(blocky * seed + 1)));
float fLen = (pf_hash(blocky + blockx * (-seed)) + pf_hash(blockx + pf_div2(blocky * seed))) * 0.5;
float r01 = RANDFLOAT();
float fade = fLen * r01 * r01 * r01 * r01;
__px += __pixel_flow * __pixel_flow_len * cosa * fade;
__py += __pixel_flow * __pixel_flow_len * sina * fade;
if ((int)__pixel_flow_enable_dc == 1) __pal = r01;
// helpers
// Bob Jenkins' integer hash (32-bit int arithmetic, arithmetic shifts, as Java), / Integer.MAX_VALUE
__device__ float pf_hash(int a) {
  a = (a ^ 61) ^ (a >> 16);
  a = a + (a << 3);
  a = a ^ (a >> 4);
  a = a * 0x27d4eb2d;
  a = a ^ (a >> 15);
  return (float)a / 2147483647.0;
}
// Java's int division by 2 (toward zero)
__device__ int pf_div2(int a) {
  if (a >= 0) return a / 2;
  return -((-a) / 2);
}
