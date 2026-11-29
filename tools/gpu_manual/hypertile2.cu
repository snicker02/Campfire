// hypertile2 (Zueuk): written for Campfire from Hypertile2Func.java. JWildfire rotates by pa * k for a random
// k < 2^31; since pa = 2pi / p only k mod p matters, which is drawn directly (JWildfire's GPU code rounds a
// 15-bit k and loses the angle in 32-bit floats)
int p = (int) __hypertile2_p, q = (int) __hypertile2_q;
if (p < 3) p = 3;
if (q < 3) q = 3;
float pa = 2.0 * M_PI / (float) p;
float r2 = 1.0 - (cosf(2.0 * M_PI / (float) p) - 1.0) / (cosf(2.0 * M_PI / (float) p) + cosf(2.0 * M_PI / (float) q));
float r = r2 > 0.0 ? 1.0 / sqrtf(r2) : 1.0;
float a = __x + r, b = __y;
float c = r * __x + 1.0, d = r * __y;
float x = a * c + b * d, y = b * c - a * d;
float vr = __hypertile2 / (sqrf(c) + sqrf(d));
float rpa = pa * (float) (int) (RANDFLOAT() * (float) p);
float sina = sinf(rpa), cosa = cosf(rpa);
__px += vr * (x * cosa + y * sina);
__py += vr * (y * cosa - x * sina);
