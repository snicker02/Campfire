// pre_falloff3 (Xyrus02): written for Campfire from AbstractFalloff3Func.java / PreFalloff3Func.java
float rx = RANDFLOAT() - 0.5, ry = RANDFLOAT() - 0.5, rz = RANDFLOAT() - 0.5, rc = RANDFLOAT() - 0.5;
float ix = __x, iy = __y, iz = __z, ic = __pal;
float r_max = 0.04 * __pre_falloff3_blur_strength;
float radius;
if ((int) __pre_falloff3_blur_shape == 0) radius = sqrtf(sqrf(ix - __pre_falloff3_center_x) + sqrf(iy - __pre_falloff3_center_y) + sqrf(iz - __pre_falloff3_center_z));
else radius = fmaxf(fabsf(ix - __pre_falloff3_center_x), fmaxf(fabsf(iy - __pre_falloff3_center_y), fabsf(iz - __pre_falloff3_center_z)));
float dist = fmaxf((((int) __pre_falloff3_invert_distance != 0 ? fmaxf(1.0 - radius, 0.0) : fmaxf(radius, 0.0)) - __pre_falloff3_min_distance) * r_max, 0.0);
float ox, oy, oz, oc;
int bt = (int) __pre_falloff3_blur_type;
if (bt == 0) {
  float sigma = dist * ry * 2.0 * M_PI, phi = dist * rz * M_PI, rad = dist * rx;
  ox = ix + __pre_falloff3_mul_x * rad * cosf(sigma) * cosf(phi);
  oy = iy + __pre_falloff3_mul_y * rad * cosf(sigma) * sinf(phi);
  oz = iz + __pre_falloff3_mul_z * rad * sinf(sigma);
  oc = ic + __pre_falloff3_mul_c * dist * rc;
} else if (bt == 1) {
  if (ix == 0.0 && iy == 0.0 && iz == 0.0) { ox = ix; oy = iy; oz = iz; oc = ic; }
  else {
    float r_in = sqrtf(ix * ix + iy * iy + iz * iz);
    float a = __pre_falloff3_mul_y * dist + __pre_falloff3_alpha * dist / sqrtf(r_max);
    float b = __pre_falloff3_mul_z * dist;
    float sigma = asinf(iz / r_in) + b * rz;
    float phi = atan2f(iy, ix) + a * ry;
    float r = r_in + __pre_falloff3_mul_x * rx * dist;
    ox = r * cosf(sigma) * cosf(phi); oy = r * cosf(sigma) * sinf(phi); oz = r * sinf(sigma);
    oc = ic + __pre_falloff3_mul_c * rc * dist;
  }
} else {
  float coeff = r_max <= EPSILON ? dist : dist + __pre_falloff3_alpha * (logmap(dist) - dist);
  ox = ix + logmap(__pre_falloff3_mul_x) * logscale(rx) * coeff;
  oy = iy + logmap(__pre_falloff3_mul_y) * logscale(ry) * coeff;
  oz = iz + logmap(__pre_falloff3_mul_z) * logscale(rz) * coeff;
  oc = ic + logmap(__pre_falloff3_mul_c) * logscale(rc) * coeff;
}
__x = ox * __pre_falloff3; __y = oy * __pre_falloff3; __z = oz * __pre_falloff3;
__pal = fabsf(fmodf(oc, 1.0));
// helpers
__device__ float logscale(float x) { return x == 0.0 ? 0.0 : logf((fabsf(x) + 1.0) * M_E) * (x < 0.0 ? -1.0 : 1.0) / M_E; }
__device__ float logmap(float x) { return x == 0.0 ? 0.0 : (M_E + logf(x * M_E)) / 4.0 * (x < 0.0 ? -1.0 : 1.0); }
