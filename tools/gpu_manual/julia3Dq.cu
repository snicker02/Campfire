// julia3Dq: written for Campfire from Julia3DQFunc.java (an angle offset of k * 2pi / power, k uniform)
float power = (float) (int) __julia3Dq_power, divisor = (float) (int) __julia3Dq_divisor;
float inv_power = divisor / power, abs_inv_power = fabsf(inv_power), half_inv_power = 0.5 * inv_power - 0.5;
float k = (float) (int) (RANDFLOAT() * fabsf(power));
float a = atan2f(__y, __x) * inv_power + k * 2.0 * M_PI / power;
float z = __z * abs_inv_power;
float r2d = sqrf(__x) + sqrf(__y);
float r = __julia3Dq * powf(r2d + sqrf(z), half_inv_power);
__pz += r * z;
r *= sqrtf(r2d);
__px += r * cosf(a);
__py += r * sinf(a);
