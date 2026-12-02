// blur3D: written for Campfire from Blur3DFunc.java. JWildfire's GPU code takes the sine and the cosine of each
// angle from two different random numbers (points off the sphere); the Java draws one angle each. Its radius is
// the sum of the last four random numbers it drew (a ring buffer refreshed one at a time): four fresh ones here
// (the same distribution).
float angle = RANDFLOAT() * 2.0 * M_PI;
float sina = sinf(angle), cosa = cosf(angle);
float r = __blur3D * (RANDFLOAT() + RANDFLOAT() + RANDFLOAT() + RANDFLOAT() - 2.0);
float angle2 = RANDFLOAT() * M_PI;
float sinb = sinf(angle2), cosb = cosf(angle2);
__px += r * sinb * cosa;
__py += r * sinb * sina;
__pz += r * cosb;
