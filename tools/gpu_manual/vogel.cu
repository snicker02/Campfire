// vogel: written for Campfire from VogelFunc.java
float M_PHI = 1.61803398874989484820;
int n = (int) __vogel_n;
if (n < 1) n = 1;
int i = (int) (RANDFLOAT() * (float) n) + 1;
float a = (float) i * (2.0 * M_PI / (M_PHI * M_PHI));
float r = __vogel * (__r + sqrtf((float) i));
__px += r * (cosf(a) + __vogel_scale * __x);
__py += r * (sinf(a) + __vogel_scale * __y);
