// eRotate (Michael Faber): written for Campfire from ERotateFunc.java
float tmp = __y * __y + __x * __x + 1.0;
float tmp2 = 2.0 * __x;
float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
if (xmax < 1.0) xmax = 1.0;
float t = __x / xmax;
if (t > 1.0) t = 1.0; else if (t < -1.0) t = -1.0;
float nu = acosf(t);
if (__y < 0.0) nu *= -1.0;
nu = fmodf(nu + __eRotate_rotate + M_PI, 2.0 * M_PI) - M_PI;
__px += __eRotate * xmax * cosf(nu);
__py += __eRotate * sqrtf(xmax - 1.0) * sqrtf(xmax + 1.0) * sinf(nu);
