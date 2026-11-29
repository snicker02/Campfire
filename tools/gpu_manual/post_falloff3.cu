// post_falloff3 (Xyrus02): written for Campfire from AbstractFalloff3Func.java / PostFalloff3Func.java
float rx = RANDFLOAT() - 0.5, ry = RANDFLOAT() - 0.5, rz = RANDFLOAT() - 0.5, rc = RANDFLOAT() - 0.5;
float ix = __px, iy = __py, iz = __pz, ic = __pal;
float r_max = 0.04 * __post_falloff3_blur_strength;
float radius;
if ((int) __post_falloff3_blur_shape == 0) radius = sqrtf(sqrf(ix - __post_falloff3_center_x) + sqrf(iy - __post_falloff3_center_y) + sqrf(iz - __post_falloff3_center_z));
else radius = fmaxf(fabsf(ix - __post_falloff3_center_x), fmaxf(fabsf(iy - __post_falloff3_center_y), fabsf(iz - __post_falloff3_center_z)));
float dist = fmaxf((((int) __post_falloff3_invert_distance != 0 ? fmaxf(1.0 - radius, 0.0) : fmaxf(radius, 0.0)) - __post_falloff3_min_distance) * r_max, 0.0);
float ox, oy, oz, oc;
int bt = (int) __post_falloff3_blur_type;
if (bt == 0) {
  float sigma = dist * ry * 2.0 * M_PI, phi = dist * rz * M_PI, rad = dist * rx;
  ox = ix + __post_falloff3_mul_x * rad * cosf(sigma) * cosf(phi);
  oy = iy + __post_falloff3_mul_y * rad * cosf(sigma) * sinf(phi);
  oz = iz + __post_falloff3_mul_z * rad * sinf(sigma);
  oc = ic + __post_falloff3_mul_c * dist * rc;
} else if (bt == 1) {
  if (ix == 0.0 && iy == 0.0 && iz == 0.0) { ox = ix; oy = iy; oz = iz; oc = ic; }
  else {
    float r_in = sqrtf(ix * ix + iy * iy + iz * iz);
    float a = __post_falloff3_mul_y * dist + __post_falloff3_alpha * dist / sqrtf(r_max);
    float b = __post_falloff3_mul_z * dist;
    float sigma = asinf(iz / r_in) + b * rz;
    float phi = atan2f(iy, ix) + a * ry;
    float r = r_in + __post_falloff3_mul_x * rx * dist;
    ox = r * cosf(sigma) * cosf(phi); oy = r * cosf(sigma) * sinf(phi); oz = r * sinf(sigma);
    oc = ic + __post_falloff3_mul_c * rc * dist;
  }
} else {
  float coeff = r_max <= EPSILON ? dist : dist + __post_falloff3_alpha * (logmap(dist) - dist);
  ox = ix + logmap(__post_falloff3_mul_x) * logscale(rx) * coeff;
  oy = iy + logmap(__post_falloff3_mul_y) * logscale(ry) * coeff;
  oz = iz + logmap(__post_falloff3_mul_z) * logscale(rz) * coeff;
  oc = ic + logmap(__post_falloff3_mul_c) * logscale(rc) * coeff;
}
__px = ox * __post_falloff3; __py = oy * __post_falloff3; __pz = oz * __post_falloff3;
__pal = fabsf(fmodf(oc, 1.0));
// helpers
__device__ float logscale(float x) { return x == 0.0 ? 0.0 : logf((fabsf(x) + 1.0) * M_E) * (x < 0.0 ? -1.0 : 1.0) / M_E; }
__device__ float logmap(float x) { return x == 0.0 ? 0.0 : (M_E + logf(x * M_E)) / 4.0 * (x < 0.0 ? -1.0 : 1.0); }
