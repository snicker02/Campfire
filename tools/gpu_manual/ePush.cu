// ePush (Michael Faber): written for Campfire from EPushFunc.java
float tmp = __y * __y + __x * __x + 1.0;
float tmp2 = 2.0 * __x;
float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
if (xmax < 1.0) xmax = 1.0;
float t = __x / xmax;
if (t > 1.0) t = 1.0; else if (t < -1.0) t = -1.0;
float nu = acosf(t);
if (__y < 0.0) nu *= -1.0;
float mu = acoshf(xmax);
nu += __ePush_rotate;
mu *= __ePush_dist;
mu += __ePush_push;
__px += __ePush * coshf(mu) * cosf(nu);
__py += __ePush * sinhf(mu) * sinf(nu);
