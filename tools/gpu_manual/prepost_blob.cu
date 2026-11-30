// prepost_blob (PrePostBlobFunc.java): pre/post inverse. The radius scaled by a wave of the angle after the normal
// variations, divided by it before them; alow / ahigh as its init() computes them from the amount.
// set: {"low":0.6,"high":1.5,"waves":5}
float alow = 1.0 - __prepost_blob * (1.0 - __prepost_blob_low);
float ahigh = 1.0 - __prepost_blob * (1.0 - __prepost_blob_high);
float a = atan2f(__px, __py);
float r = sqrtf(__px * __px + __py * __py);
r = r * (alow + (ahigh - alow) * (0.5 + 0.5 * sinf(__prepost_blob_waves * a)));
__px = sinf(a) * r;
__py = cosf(a) * r;
// inverse
float alow = 1.0 - __prepost_blob * (1.0 - __prepost_blob_low);
float ahigh = 1.0 - __prepost_blob * (1.0 - __prepost_blob_high);
float a = atan2f(__x, __y);
float r = sqrtf(__x * __x + __y * __y);
r = r / (alow + (ahigh - alow) * (0.5 + 0.5 * sinf(__prepost_blob_waves * a)));
__x = sinf(a) * r;
__y = cosf(a) * r;
