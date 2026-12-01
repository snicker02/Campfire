// triantruchet (TrianTruchetFunc.java): a random point of a random tile of half-square triangles, the four tiles of
// each 2 x 2 block turned by n1..n4 quarter turns (init(), from java.util.Random(seed); with seed 0 from the
// "string" resource). Table (engine/gpu/gputables.js): n1 n2 n3 n4, tile size (a float in the Java).
// table
// set: {"seed":99,"Size":3.0,"TilesPerRow":7,"TilesPerColumn":5}
// set: {"seed":123456,"Size":1.2,"TilesPerRow":20,"TilesPerColumn":31}
// zextra: __pz += __triantruchet * __z;
int nr = (int)__triantruchet_TilesPerRow, nc = (int)__triantruchet_TilesPerColumn;
float ts = TABLE(4);
int i = (int)(RANDFLOAT() * (float)nr);
int j = (int)(RANDFLOAT() * (float)nc);
float cx = (float)i * ts + ts / 2.0, cy = (float)j * ts + ts / 2.0;
int nt = (i % 2 == 0) ? ((j % 2 == 0) ? TABLEI(0) : TABLEI(2)) : ((j % 2 == 0) ? TABLEI(1) : TABLEI(3));
float tilt = (float)nt * M_PI / 2.0;
float ct = cosf(tilt), st = sinf(tilt);
float h = ts / 2.0;
float x1 = -h, y1 = -h, x2 = -h, y2 = h, x3 = h, y3 = h;
float2 p1 = make_float2(x1 * ct + y1 * st + cx, -x1 * st + y1 * ct + cy);
float2 p2 = make_float2(x2 * ct + y2 * st + cx, -x2 * st + y2 * ct + cy);
float2 p3 = make_float2(x3 * ct + y3 * st + cx, -x3 * st + y3 * ct + cy);
float sr1 = sqrtf(RANDFLOAT()), r2 = RANDFLOAT();
float a = 1.0 - sr1, b = sr1 * (1.0 - r2), c = r2 * sr1;
float dx = a * p1.x + b * p2.x + c * p3.x, dy = a * p1.y + b * p2.y + c * p3.y;
__px += __triantruchet * (dx - ts * (float)nr / 2.0);
__py += __triantruchet * (dy - ts * (float)nc / 2.0);
__pal = (float)(nr * j + i) / (float)(nr * nc);
