// ringtile (RingTileFunc.java, Brad Stefanov and Whittaker Courtney): pre/post inverse. Before the normal variations
// it adds a ring tile offset to the variation sum (two random numbers; Java's Math.round, halves up); after them,
// exp of the sum.
// set: {"power":3,"tilesize":0.7,"width1":0.4,"width2":0.25,"outline":0.5}
// zextra: __pz += __ringtile * __z;
float ex = expf(__px);
__px = __ringtile * ex * cosf(__py);
__py = __ringtile * ex * sinf(__py);
// inverse
float yr1 = __ringtile_outline * __ringtile_width2;
float yh = -__ringtile_power;
if (RANDFLOAT() < 0.5) yh = __ringtile_power;
__py += __ringtile_tilesize * (__y + floorf(yh * logf(RANDFLOAT()) + 0.5));
if (__x > __ringtile_width2) __px += __ringtile_width1 * (-__ringtile_width2 + fmodf(__x + __ringtile_width2, yr1));
else if (__x < -__ringtile_width2) __px += __ringtile_width1 * (__ringtile_width2 - fmodf(__ringtile_width2 - __x, yr1));
else __px += __ringtile_width1 * __x;
