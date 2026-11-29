// lazyjess: written for Campfire from LazyJessFunc.java
int n = (int) __lazyjess_n;
if (n < 2) n = 2;
float spin = __lazyjess_spin, space = __lazyjess_space, amt = __lazyjess;
float vertex = M_PI * (float) (n - 2) / (float) (2 * n);
float sin_vertex = sinf(vertex);
float pie_slice = 2.0 * M_PI / (float) n, half_slice = pie_slice / 2.0;
float corner_rotation = (float) ((int) __lazyjess_corner - 1) * pie_slice;
float x = __x, y = __y;
float modulus = sqrtf(x * x + y * y);
float theta;
if (n == 2) {
  if (fabsf(x) < amt) {
    theta = atan2f(y, x) + spin;
    x = amt * modulus * cosf(theta);
    y = amt * modulus * sinf(theta);
    if (fabsf(x) < amt) { __px += x; __py += y; }
    else {
      theta = atan2f(y, x) - spin + corner_rotation;
      __px += amt * modulus * cosf(theta);
      __py -= amt * modulus * sinf(theta);
    }
  } else {
    modulus = 1.0 + space / modulus;
    __px += amt * modulus * x; __py += amt * modulus * y;
  }
} else {
  theta = atan2f(y, x) + 2.0 * M_PI;
  float theta_diff = fmodf(theta + half_slice, pie_slice);
  float r = amt * M_SQRT2 * sin_vertex / sinf(M_PI - theta_diff - vertex);
  if (modulus < r) {
    theta = atan2f(y, x) + spin + 2.0 * M_PI;
    x = amt * modulus * cosf(theta);
    y = amt * modulus * sinf(theta);
    theta_diff = fmodf(theta + half_slice, pie_slice);
    r = amt * M_SQRT2 * sin_vertex / sinf(M_PI - theta_diff - vertex);
    modulus = sqrtf(x * x + y * y);
    if (modulus < r) { __px += x; __py += y; }
    else {
      theta = atan2f(y, x) - spin + corner_rotation + 2.0 * M_PI;
      __px += amt * modulus * cosf(theta);
      __py -= amt * modulus * sinf(theta);
    }
  } else {
    modulus = 1.0 + space / modulus;
    __px += amt * modulus * x; __py += amt * modulus * y;
  }
}
