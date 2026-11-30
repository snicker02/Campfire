// circular (CircularFunc.java): rotates a point about the origin by a random angle offset by a hash of its position.
// Written from the Java: the hash fract(sin(...) * 43758.5453) is computed in double-float (engine/gpu/prelude.js),
// with its parameters' low parts (__lo), so it matches the Java's; JWildfire's GPU code hashes in float, which gives a
// different value at almost every point.
// set: {"angle":45,"seed":3}
// set: {"angle":170,"seed":-12.5}
float c_a = __circular_angle * PI / 180.0;
float aux = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfmul(c_df(__x), c_dfk(12.9898)), c_dfmul(c_df(__y), c_dfk(78.233))), make_float2(__circular_seed, __circular_seed__lo))), c_dfk(43758.5453)));
float rnd = (2.0 * (RANDFLOAT() + aux) - 2.0) * c_a;
float rad = sqrtf(__x * __x + __y * __y);
float ang = atan2f(__y, __x);
__px += __circular * (cosf(ang + rnd) * rad);
__py += __circular * (sinf(ang + rnd) * rad);
