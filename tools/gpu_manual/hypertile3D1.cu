// hypertile3D1 (Zueuk): written for Campfire from Hypertile3D1Func.java (random rotation drawn as k mod p, see hypertile2)
int p = (int) __hypertile3D1_p, q = (int) __hypertile3D1_q;
if (p < 3) p = 3;
if (q < 3) q = 3;
float pa = 2.0 * M_PI / (float) p, qa = 2.0 * M_PI / (float) q;
float r = -(cosf(pa) - 1.0) / (cosf(pa) + cosf(qa));
if (r > 0.0) r = 1.0 / sqrtf(1.0 + r); else r = 1.0;
float c2 = sqrf(r), s2z = 1.0 - c2;
float a = (float) (int) (RANDFLOAT() * (float) p) * pa;
float cx = r * cosf(a), cy = r * sinf(a);
float s2x = 1.0 + sqrf(cx) - sqrf(cy), s2y = 1.0 + sqrf(cy) - sqrf(cx);
float r2 = sqrf(__x) + sqrf(__y) + sqrf(__z);
float x2cx = 2.0 * cx * __x, y2cy = 2.0 * cy * __y;
float d = __hypertile3D1 / (c2 * r2 + x2cx - y2cy + 1.0);
__px += d * (__x * s2x - cx * (y2cy - r2 - 1.0));
__py += d * (__y * s2y + cy * (-x2cx - r2 - 1.0));
__pz += d * (__z * s2z);
