// octapol (OctapolFunc.java, by Georg K.): keeps the point inside an octagon of rectangles and triangles around the
// origin, with a polar blend inside the central circle. Written from the Java (init()'s corner points inline).
// set: {"polarweight":0.7,"radius":1.3,"s":0.8,"t":0.4}
// set: {"polarweight":-0.5,"radius":0.0,"s":0.3,"t":0.9}
// set: {"polarweight":2.0,"radius":0.6,"s":1.5,"t":0.2}
float s = __octapol_s, t = __octapol_t;
float A = s * 0.5 + t;
float rad = 0.707106781 * s * fabsf(__octapol_radius);
float2 pA = make_float2(-0.5 * s, 0.5 * s + t), pB = make_float2(0.5 * s, 0.5 * s + t), pC = make_float2(t, 0.5 * s), pD = make_float2(t, -0.5 * s);
float2 pE = make_float2(0.5 * s, -0.5 * s - t), pF = make_float2(-0.5 * s, -0.5 * s - t), pG = make_float2(-t, -0.5 * s), pH = make_float2(-t, 0.5 * s);
float2 pI = make_float2(-0.5 * s, 0.5 * s), pJ = make_float2(0.5 * s, 0.5 * s), pK = make_float2(-0.5 * s, -0.5 * s), pL = make_float2(0.5 * s, -0.5 * s);
float x = __x * 0.15, y = __y * 0.15, z = __z;
float2 p = make_float2(x, y);
float r = 0.0;
bool inCircle = false;
if (rad > 0.0) { r = sqrtf(x * x + y * y); inCircle = r <= rad; }
if (inCircle) {
  float rd = logf((r / rad) * (r / rad));
  float phi = atan2f(y, x);
  __px += __octapol * (x + rd * __octapol_polarweight * (phi - x));
  __py += __octapol * (y + rd * __octapol_polarweight * (r - y));
} else if (fabsf(x) <= A && fabsf(y) <= A) {
  if (octa_rect(pH, pK, p) || octa_rect(pJ, pD, p) || octa_rect(pA, pJ, p) || octa_rect(pK, pE, p)
      || octa_tri(pI, pA, pH, p) || octa_tri(pJ, pB, pC, p) || octa_tri(pL, pD, pE, p) || octa_tri(pK, pF, pG, p)) {
    __px += __octapol * x; __py += __octapol * y;
  } else { __px = 0.0; __py = 0.0; }
} else { __px = 0.0; __py = 0.0; }
__px += __octapol * x;
__py += __octapol * y;
__pz += __octapol * z;
// helpers
__device__ bool octa_rect(float2 tl, float2 br, float2 p) {
  return p.x >= tl.x && p.y >= tl.y && p.x <= br.x && p.y <= br.y;
}
__device__ bool octa_tri(float2 a, float2 b, float2 c, float2 p) {
  float2 v0 = c - a, v1 = b - a, v2 = p - a;
  float d00 = dot(v0, v0), d01 = dot(v0, v1), d02 = dot(v0, v2), d11 = dot(v1, v1), d12 = dot(v1, v2);
  float denom = d00 * d11 - d01 * d01;
  float u = 0.0, v = 0.0;
  if (denom != 0.0) { u = (d11 * d02 - d01 * d12) / denom; v = (d00 * d12 - d01 * d02) / denom; }
  return (u + v) < 1.0 && u > 0.0 && v > 0.0;
}
