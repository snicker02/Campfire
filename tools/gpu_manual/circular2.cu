// circular2 (Circular2Func.java): circular with the hash's x / y factors as parameters.
// Written from the Java: the hash fract(sin(...) * 43758.5453) is computed in double-float (engine/gpu/prelude.js),
// with its parameters' low parts (__lo), so it matches the Java's; JWildfire's GPU code hashes in float, which gives a
// different value at almost every point.
// set: {"angle":45,"seed":3,"xx":7.31,"yy":-41.7}
// set: {"angle":170,"seed":-12.5,"xx":127.1,"yy":311.7}
float c_a = __circular2_angle * PI / 180.0;
float aux = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfmul(c_df(__x), make_float2(__circular2_xx, __circular2_xx__lo)), c_dfmul(c_df(__y), make_float2(__circular2_yy, __circular2_yy__lo))), make_float2(__circular2_seed, __circular2_seed__lo))), c_dfk(43758.5453)));
float rnd = (2.0 * (RANDFLOAT() + aux) - 2.0) * c_a;
float rad = sqrtf(__x * __x + __y * __y);
float ang = atan2f(__y, __x);
__px += __circular2 * (cosf(ang + rnd) * rad);
__py += __circular2 * (sinf(ang + rnd) * rad);
