// ripple: written for Campfire from RippleFunc.java (JWildfire's GPU code handles z differently)
float f = __ripple_frequency * 5.0;
float a = __ripple_amplitude * 0.01;
float p = __ripple_phase * 2.0 * M_PI - M_PI;
float s = __ripple_scale == 0.0 ? 1.0e-100 : __ripple_scale;
float is = 1.0 / s;
float vxp = __ripple_velocity * p, pxa = p * a, pixa = (M_PI - p) * a;
float x = (__x * s) - __ripple_centerx, y = (__y * s) + __ripple_centery;
float d = ((int) __ripple_fixed_dist_calc != 0) ? sqrtf(x * x + y * y) : sqrtf(x * x * y * y);
if (d < 1.0e-100) d = 1.0e-100;
float nx = x / d, ny = y / d;
float wave = cosf(f * d - vxp);
float d1 = wave * pxa + d, d2 = wave * pixa + d;
float u1 = __ripple_centerx + nx * d1, v1 = -__ripple_centery + ny * d1;
float u2 = __ripple_centerx + nx * d2, v2 = -__ripple_centery + ny * d2;
__px = __ripple * (u1 + (u2 - u1) * p) * is;
__py = __ripple * (v1 + (v2 - v1) * p) * is;
