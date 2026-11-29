// pre_blur3D: written for Campfire from PreBlur3DFunc.java. JWildfire's ring buffer of six random numbers
// only ever refreshes two of them (gauss_N = (gauss_N + 1) & 5 alternates 0, 1), so the other four stay at
// their starting values for the life of the variation. Each walker keeps that fixed part as state and
// draws the two changing ones fresh (the same distribution).
// state: 1e30
if (__st0 > 1e29) __st0 = RANDFLOAT() + RANDFLOAT() + RANDFLOAT() + RANDFLOAT();
float angle = RANDFLOAT() * 2.0 * M_PI;
float sina = sinf(angle), cosa = cosf(angle);
float r = __pre_blur3D * (RANDFLOAT() + RANDFLOAT() + __st0 - 3.0);
float angle2 = RANDFLOAT() * M_PI;
float sinb = sinf(angle2), cosb = cosf(angle2);
__x += r * sinb * cosa;
__y += r * sinb * sina;
__z += r * cosb;
