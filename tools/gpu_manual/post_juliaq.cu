// post_juliaq: written for Campfire from PostJuliaQFunc.java
float power = (float) (int) __post_juliaq_power, divisor = (float) (int) __post_juliaq_divisor;
float inv_power = divisor / power, half_inv_power = 0.5 * divisor / power;
float k = (float) (int) (RANDFLOAT() * fabsf(power));
float a = atan2f(__py, __px) * inv_power + k * 2.0 * M_PI / power;
float r = __post_juliaq * powf(sqrf(__px) + sqrf(__py), half_inv_power);
__px = r * cosf(a);
__py = r * sinf(a);
