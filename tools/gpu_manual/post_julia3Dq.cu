// post_julia3Dq: written for Campfire from PostJulia3DQFunc.java
float power = (float) (int) __post_julia3Dq_power, divisor = (float) (int) __post_julia3Dq_divisor;
float inv_power = divisor / power, abs_inv_power = fabsf(inv_power), half_inv_power = 0.5 * inv_power - 0.5;
float k = (float) (int) (RANDFLOAT() * fabsf(power));
float a = atan2f(__py, __px) * inv_power + k * 2.0 * M_PI / power;
float z = __pz * abs_inv_power;
float r2d = sqrf(__px) + sqrf(__py);
float r = __post_julia3Dq * powf(r2d + sqrf(z), half_inv_power);
__pz = r * z;
r *= sqrtf(r2d);
__px = r * cosf(a);
__py = r * sinf(a);
