// mobius_strip: written for Campfire from MobiusStripFunc.java
float radius = __mobius_strip_radius, width = __mobius_strip_width, twists = (float) (int) __mobius_strip_twists;
float range_x = __mobius_strip_range_x, range_y = __mobius_strip_range_y;
int wmode = (int) __mobius_strip_width_mode, rmode = (int) __mobius_strip_radial_mode;
float xmax = range_x / 2.0, xmin = -range_x / 2.0, ymax = range_y / 2.0, ymin = -range_y / 2.0;
float x = __x, y = __y;
bool outX = x > xmax || x < xmin, outY = y > ymax || y < ymin;
if ((rmode == 2 && outX) || (wmode == 2 && outY)) {
  __doHide = true;
} else if ((rmode == 3 && outX) || (wmode == 3 && outY)) {
  __px += __x; __py += __y;
} else {
  float t = 0.0, s = 0.0;
  if (range_x != 0.0) {
    if (rmode == 0) x = fmodf(x, range_x / 2.0);
    else if (rmode == 1) { if (x > xmax) x = xmax; else if (x < xmin) x = xmin; }
    t = x * (M_PI / (range_x / 2.0)) + M_PI;
  }
  if (range_y != 0.0) {
    if (wmode == 0) y = fmodf(y, range_y / 2.0);
    else if (wmode == 1) { if (y > ymax) y = ymax; else if (y < ymin) y = ymin; }
    s = y * ((width / 2.0) / (range_y / 2.0));
  }
  float rxs = sinf(__mobius_strip_rotate_x * 2.0 * M_PI), rxc = cosf(__mobius_strip_rotate_x * 2.0 * M_PI);
  float rys = sinf(__mobius_strip_rotate_y * 2.0 * M_PI), ryc = cosf(__mobius_strip_rotate_y * 2.0 * M_PI);
  float Mx = (radius + s * cosf(twists * t / 2.0)) * cosf(t);
  float My = (radius + s * cosf(twists * t / 2.0)) * sinf(t);
  float Mz = s * sinf(twists * t / 2.0);
  float Rx = Mx, Ry = My * ryc + Mz * rys, Rz = Mz * ryc - My * rys;
  Mx = Rx * rxc - Rz * rxs; My = Ry; Mz = Rz * rxc + Rx * rxs;
  __px += __mobius_strip * Mx;
  __py += __mobius_strip * My;
  if (__mobius_strip_modify_z != 0.0) __pz += __mobius_strip * Mz * __mobius_strip_modify_z;
  else __pz += __mobius_strip * __pz;
}
