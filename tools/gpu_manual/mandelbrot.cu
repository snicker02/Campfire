// mandelbrot (MandelbrotFunc.java): points near the Mandelbrot set's edge (or inside, inverted), found by retrying
// random starts. Written from the Java (JWildfire's GPU code doesn't translate). The current start point is kept per
// walker (state: x0, y0, z0); the seeded generator only orders the random numbers. With max_points > 0 the Java
// keeps a growing point list: that mode stays on the CPU (glslgen.js CPU_ONLY_WHEN).
// state: 0 0 0
// reseed: seed
// set: {"iter":100,"skin":0.012}
// set: {"iter":60,"skin":0.3,"invert":1,"cx":0.2,"cy":-0.1}
// set: {"iter":200,"skin":1.0,"xmin":-2.0,"xmax":0.5,"ymin":-1.0,"ymax":1.0,"rnd_z_range":0.4}
// set: {"iter":80,"skin":0.5,"cx":0.5,"cy":0.5,"rnd_z_range":0.2}
float x1 = __st0, x = __st0, y1 = __st1, y = __st1;
int iter = (int)__mandelbrot_iter;
float skin = __mandelbrot_skin;
bool inv = RANDFLOAT() < __mandelbrot_invert;
int cur = inv ? 0 : iter;
int k = 0;
while ((k++ < 10) && ((inv && (cur < iter)) || ((!inv) && ((cur >= iter) || ((skin < 1.0) && ((float)cur < 0.1 * (float)iter * (1.0 - skin))))))) {
  if (__st0 == 0.0 && __st1 == 0.0) {
    __st0 = (__mandelbrot_xmax - __mandelbrot_xmin) * RANDFLOAT() + __mandelbrot_xmin;
    __st1 = (__mandelbrot_ymax - __mandelbrot_ymin) * RANDFLOAT() + __mandelbrot_ymin;
    __st2 = RANDFLOAT() * __mandelbrot_rnd_z_range;
  } else {
    __st0 = (skin + 0.001) * (RANDFLOAT() - 0.5) + __st0;
    __st1 = (skin + 0.001) * (RANDFLOAT() - 0.5) + __st1;
  }
  x1 = __st0; y1 = __st1; x = __st0; y = __st1;
  cur = 0;
  while ((x * x + y * y < 4.0) && (cur < iter)) {
    float xt = x * x - y * y + __st0;
    y = 2.0 * x * y + __st1;
    x = xt;
    cur++;
  }
  if ((cur >= iter) || (skin == 1.0) || ((float)cur < 0.1 * ((float)iter * (1.0 - skin)))) { __st0 = 0.0; __st1 = 0.0; }
}
if (k >= 10) { x1 = 50000.0 - RANDFLOAT() * 100000.0; y1 = x1; }
__px += __mandelbrot * (x1 + __mandelbrot_cx * x);
__py += __mandelbrot * (y1 + __mandelbrot_cy * y);
__pz += __st2;
