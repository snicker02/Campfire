// r_circleblur (R_CircleblurFunc.java): snaps a point to a grid of circles and blurs it inside a hashed disc.
// Written from the Java: the hash fract(sin(...) * 43758.5453) is computed in double-float (engine/gpu/prelude.js),
// with its parameters' low parts (__lo), so it matches the Java's; JWildfire's GPU code hashes in float, which gives a
// different value at almost every point.
// set: {"n":2.5,"seed":7,"dist":0.3,"min":0.2,"max":0.9}
// set: {"n":0.7,"seed":-3.25,"dist":1.2,"min":0.0,"max":2.0}
float rcn = fabsf(__r_circleblur_n);
float angle = atan2f(__y, __x);
float rad = sqrtf(__x * __x + __y * __y);
rad = fmodf(rad, rcn);
float by = sinf(angle + rad);
float bx = cosf(angle + rad);
by = roundf(by * rad);
bx = roundf(bx * rad);
float rad2 = sqrtf(RANDFLOAT()) * 0.5;
float angle2 = RANDFLOAT() * (2.0 * PI);
float a1 = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfmul(c_df(bx), c_dfk(127.1)), c_dfmul(c_df(by), c_dfk(311.7))), make_float2(__r_circleblur_seed, __r_circleblur_seed__lo))), c_dfk(43758.5453)));
float a2 = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfmul(c_df(bx), c_dfk(269.5)), c_dfmul(c_df(by), c_dfk(183.3))), make_float2(__r_circleblur_seed, __r_circleblur_seed__lo))), c_dfk(43758.5453)));
float a3 = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfmul(c_df(by), c_dfk(12.9898)), c_dfmul(c_df(bx), c_dfk(78.233))), make_float2(__r_circleblur_seed, __r_circleblur_seed__lo))), c_dfk(43758.5453)));
a3 = a3 * (__r_circleblur_max - __r_circleblur_min) + __r_circleblur_min;
rad2 *= a3;
by = by + rad2 * sinf(angle2) + a1 * __r_circleblur_dist;
bx = bx + rad2 * cosf(angle2) + a2 * __r_circleblur_dist;
__px += __r_circleblur * bx;
__py += __r_circleblur * by;
