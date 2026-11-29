// hypershift2 (tatasz): written for Campfire from Hypershift2Func.java
int p = (int) __hypershift2_p, q = (int) __hypershift2_q;
float pq = M_PI / q, pp = M_PI / p;
float spq = sinf(pq), spp = sinf(pp);
float shift = sinf(M_PI * 0.5 - pq - pp);
shift = shift / sqrtf(1.0 - sqrf(spq) - sqrf(spp));
float scale2 = 1.0 / sqrtf(sqrf(sinf(M_PI / 2.0 + pp)) / sqrf(spq) - 1.0);
scale2 = scale2 * (sinf(M_PI / 2.0 + pp) / spq - 1.0);
float scale = 1.0 - shift * shift;
float FX = __x * scale2, FY = __y * scale2;
float rad = 1.0 / (FX * FX + FY * FY);
float x = rad * FX + shift, y = rad * FY;
rad = __hypershift2 * scale / (x * x + y * y);
float angle = ((float) ((int) (RANDFLOAT() * (float) p)) * 2.0 + 1.0) * M_PI / p;
float X = rad * x + shift, Y = rad * y;
float cosa = cosf(angle), sina = sinf(angle);
__px = cosa * X - sina * Y;
__py = sina * X + cosa * Y;
__pz = __z * rad;
