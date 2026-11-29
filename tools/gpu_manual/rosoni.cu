// rosoni: written for Campfire from RosoniFunc.java
int maxiter = (int) __rosoni_maxiter, sweetiter = (int) __rosoni_sweetiter, altshapes = (int) __rosoni_altshapes;
float cutoff = __rosoni_cutoff, radius = __rosoni_radius, dx = __rosoni_dx, dy = __rosoni_dy;
float phi = 2.0 * M_PI / (float) maxiter;
float sa = sinf(phi), ca = cosf(phi);
float x = __x, y = __y;
float r = sqrtf(sqrf(x) + sqrf(y)) - cutoff;
if (cutoff < 0.0) r = fmaxf(fabsf(x), fabsf(y)) + cutoff;
bool done = false;
if (r > 0.0) { __px += __rosoni * x; __py += __rosoni * y; done = true; }
if (!done) {
  bool cerc = dx > 0.0;
  float xrt = x, yrt = y, swp, r2 = xrt;
  float sweetx = xrt, sweety = yrt;
  for (int i = 0; i < maxiter; i++) {
    if (altshapes == 0) {
      r2 = sqrf(xrt - dx) + sqrf(yrt - dy) - sqrf(radius);
      if (radius < 0.0) r2 = fmaxf(fabsf(xrt - dx), fabsf(yrt - dy)) + radius;
    } else {
      r2 = ((xrt - dx) < 0.0) ? -(xrt - dx) : (sqrf(yrt - dy) - sqrf(xrt - dx) * (sqrf(radius) - sqrf(xrt - dx)));
      if (radius < 0.0) r2 = fabsf(atan2f(yrt - dy, xrt - dx)) * M_1_PI_F + radius;
    }
    if (r2 <= 0.0) cerc = !cerc;
    if (i == sweetiter) { sweetx = xrt; sweety = yrt; }
    swp = xrt * ca - yrt * sa;
    yrt = xrt * sa + yrt * ca;
    xrt = swp;
  }
  if (cerc) {
    if (sweetiter == 0) {
      if (dy != 0.0) __px -= __rosoni * sweetx; else __px += __rosoni * sweetx;
      __py -= __rosoni * sweety;
    } else { __px += __rosoni * sweetx; __py += __rosoni * sweety; }
  } else { __px += __rosoni * x; __py += __rosoni * y; }
}
