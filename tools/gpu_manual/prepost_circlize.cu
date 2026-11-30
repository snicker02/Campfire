// prepost_circlize (PrePostCirclizeFunc.java): pre/post inverse. Maps an n-gon to a circle and back: "uncirclize"
// after the normal variations and "circlize" before them (swapped when reverse is 1); pi_n / cospi_n as its init().
// set: {"n":6,"rotation":20,"reverse":0}
// set: {"n":5,"rotation":-30,"reverse":1}
float pi_n = PI / __prepost_circlize_n;
float cospi_n = cosf(pi_n);
float rot = __prepost_circlize_rotation * PI / 180.0;
float theta = atan2f(__py, __px);
float r = sqrtf(__px * __px + __py * __py);
float factor = cospi_n / cosf((theta - rot) - pi_n * (2.0 * floorf((__prepost_circlize_n * (theta - rot)) / (2.0 * PI)) + 1.0));
float t = __prepost_circlize;
float rr = __prepost_circlize_reverse < 0.5 ? (1.0 - t) * r + t * (r * factor) : (1.0 - t) * r + t * (r / factor);
__px = rr * cosf(theta);
__py = rr * sinf(theta);
// inverse
float pi_n = PI / __prepost_circlize_n;
float cospi_n = cosf(pi_n);
float rot = __prepost_circlize_rotation * PI / 180.0;
float theta = atan2f(__y, __x);
float r = sqrtf(__x * __x + __y * __y);
float factor = cospi_n / cosf((theta - rot) - pi_n * (2.0 * floorf((__prepost_circlize_n * (theta - rot)) / (2.0 * PI)) + 1.0));
float t = __prepost_circlize;
float rr = __prepost_circlize_reverse < 0.5 ? (1.0 - t) * r + t * (r / factor) : (1.0 - t) * r + t * (r * factor);
__x = rr * cosf(theta);
__y = rr * sinf(theta);
