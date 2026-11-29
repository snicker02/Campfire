// juliaq: written for Campfire from JuliaQFunc.java
float power = (float) (int) __juliaq_power, divisor = (float) (int) __juliaq_divisor;
float inv_power = divisor / power, half_inv_power = 0.5 * divisor / power;
float k = (float) (int) (RANDFLOAT() * fabsf(power));
float a = atan2f(__y, __x) * inv_power + k * 2.0 * M_PI / power;
float r = __juliaq * powf(sqrf(__x) + sqrf(__y), half_inv_power);
__px += r * cosf(a);
__py += r * sinf(a);
