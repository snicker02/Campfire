// dc_cylinder2: written for Campfire from DCCylinder2Func.java. JWildfire sums a ring buffer of the last
// four random numbers; each walker draws four fresh ones (same distribution)
float ldcs = 1.0 / (__dc_cylinder2_scale == 0.0 ? 10e-6 : __dc_cylinder2_scale);
float a = RANDFLOAT() * 2.0 * M_PI;
float sr = sinf(a), cr = cosf(a);
float rr = __dc_cylinder2_blur * (RANDFLOAT() + RANDFLOAT() + RANDFLOAT() + RANDFLOAT() - 2.0);
__px += __dc_cylinder2 * sinf(__x + rr * sr) * __dc_cylinder2_x;
__py += rr * __y * __dc_cylinder2_y;
__pz += __dc_cylinder2 * cosf(__x + rr * cr);
__pal = fmodf(fabsf(0.5 * (ldcs * ((cosf(__dc_cylinder2_angle) * __px + sinf(__dc_cylinder2_angle) * __py + __dc_cylinder2_offset)) + 1.0)), 1.0);
