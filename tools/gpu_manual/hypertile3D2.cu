// hypertile3D2 (Zueuk): written for Campfire from Hypertile3D2Func.java (random rotation drawn as k mod p, see hypertile2)
int p = (int) __hypertile3D2_p, q = (int) __hypertile3D2_q;
if (p < 3) p = 3;
if (q < 3) q = 3;
float pa = 2.0 * M_PI / (float) p, qa = 2.0 * M_PI / (float) q;
float r = -(cosf(pa) - 1.0) / (cosf(pa) + cosf(qa));
if (r > 0.0) r = 1.0 / sqrtf(1.0 + r); else r = 1.0;
float cx = r, c2 = sqrf(cx), c2x = 2.0 * cx;
float s2x = 1.0 + sqrf(cx), s2y = 1.0 - sqrf(cx), s2z = 1.0 - sqrf(cx);
float r2 = sqrf(__x) + sqrf(__y) + sqrf(__z);
float x = __x * s2x - cx * (-r2 - 1.0);
float y = __y * s2y;
float vr = __hypertile3D2 / (c2 * r2 + c2x * __x + 1.0);
float a = (float) (int) (RANDFLOAT() * (float) p) * pa;
float sina = sinf(a), cosa = cosf(a);
__px += vr * (x * cosa + y * sina);
__py += vr * (y * cosa - x * sina);
__pz += vr * (__z * s2z);
