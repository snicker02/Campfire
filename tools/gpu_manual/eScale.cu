// eScale (Michael Faber): written for Campfire from EScaleFunc.java
float tmp = __y * __y + __x * __x + 1.0;
float tmp2 = 2.0 * __x;
float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
if (xmax < 1.0) xmax = 1.0;
float t = __x / xmax;
if (t > 1.0) t = 1.0; else if (t < -1.0) t = -1.0;
float nu = acosf(t);
if (__y < 0.0) nu *= -1.0;
float mu = acoshf(xmax);
float sc = __eScale_scale, an = __eScale_angle;
mu *= sc;
nu = fmodf(fmodf(sc * (nu + M_PI + an), 2.0 * M_PI * sc) - an - sc * M_PI, 2.0 * M_PI);
if (nu > M_PI) nu -= 2.0 * M_PI;
if (nu < -M_PI) nu += 2.0 * M_PI;
__px += __eScale * coshf(mu) * cosf(nu);
__py += __eScale * sinhf(mu) * sinf(nu);
