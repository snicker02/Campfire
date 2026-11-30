// waves42 (Waves42Func.java): waves whose x amplitude changes from band to band by a hash.
// Written from the Java: the hash fract(sin(...) * 43758.5453) is computed in double-float (engine/gpu/prelude.js),
// with its parameters' low parts (__lo), so it matches the Java's; JWildfire's GPU code hashes in float, which gives a
// different value at almost every point.
// set: {"scalex":0.3,"scaley":0.2,"freqx":3.0,"freqy":5.0,"cont":0,"yfact":2.5,"freqx2":2.3}
// set: {"scalex":0.5,"scaley":-0.1,"freqx":11.0,"freqy":2.0,"cont":1,"yfact":-7.3,"freqx2":0.6}
float x0 = __x;
float y0 = __y;
float ax = floorf(y0 * __waves42_freqx2);
vec2 arg = c_dfadd(c_dfadd(c_dfadd(c_dfmul(c_df(ax), c_dfk(12.9898)), c_dfmul(c_df(ax), c_dfk(78.233))), c_df(1.0)), c_dfmul(c_dfmul(c_df(y0), c_dfk(0.001)), make_float2(__waves42_yfact, __waves42_yfact__lo)));
ax = c_dftfrac(c_dfmul(c_dfsin(arg), c_dfk(43758.5453)));
if ((int)__waves42_cont == 1) ax = (ax > 0.5) ? 1.0 : 0.0;
__px += __waves42 * (x0 + sinf(y0 * __waves42_freqx) * ax * ax * __waves42_scalex);
__py += __waves42 * (y0 + sinf(x0 * __waves42_freqy) * __waves42_scaley);
