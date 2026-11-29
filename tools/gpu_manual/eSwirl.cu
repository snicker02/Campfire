// eSwirl (Michael Faber): written for Campfire from ESwirlFunc.java
float tmp = __y * __y + __x * __x + 1.0;
float tmp2 = 2.0 * __x;
float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
if (xmax < 1.0) xmax = 1.0;
float t = __x / xmax;
if (t > 1.0) t = 1.0; else if (t < -1.0) t = -1.0;
float nu = acosf(t);
if (__y < 0.0) nu *= -1.0;
float mu = acoshf(xmax);
nu = nu + mu * __eSwirl_out + __eSwirl_in / mu;
__px += __eSwirl * coshf(mu) * cosf(nu);
__py += __eSwirl * sinhf(mu) * sinf(nu);
