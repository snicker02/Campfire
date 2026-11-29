// meeple: written for Campfire from MeepleFunc.java
float bx[14] = {0.00, 0.15, 0.28, 0.35, 0.35, 0.40, 0.55, 0.55, 0.45, 0.40, 0.45, 0.40, 0.20, 0.00};
float by[14] = {-1.00, -0.99, -0.90, -0.75, -0.60, -0.50, -0.45, -0.25, -0.15, 0.10, 0.80, 0.98, 1.00, 0.85};
float t = RANDFLOAT();
float scaled_t = t * 13.0;
int seg = (int) scaled_t;
if (seg >= 13) seg = 12;
float st = scaled_t - (float) seg;
float sepY = by[9] - __meeple_legSeparationHeight;
float p1x = 0.0, p1y = 0.0, p2x = 0.0, p2y = 0.0;
for (int k = 0; k < 2; k++) {
  int i = seg + k;
  float dx = bx[i], dy = by[i];
  if (i <= 4) { dx *= __meeple_headWidth; dy *= __meeple_headHeight; }
  else if (i <= 8) {
    dx = bx[4] * __meeple_bodyWidth + (bx[i] - bx[4]) * __meeple_armLength;
    dy = by[4] * __meeple_headHeight + (by[i] - by[4]) * __meeple_armSpread;
  } else if (i == 9) { dx *= __meeple_bodyWidth; dy = sepY; }
  else {
    float oy = by[i] - by[9];
    dy = by[9] + oy * __meeple_legHeight;
    if (i == 13) dy = sepY + oy * __meeple_legHeight;
    if (i <= 12) dx = bx[i] * __meeple_legSpread + __meeple_legSeparationWidth;
  }
  if (k == 0) { p1x = dx; p1y = dy; } else { p2x = dx; p2y = dy; }
}
float lx = p1x + st * (p2x - p1x), ly = p1y + st * (p2y - p1y);
if (RANDFLOAT() < 0.5) lx = -lx;
float r = 1.0;
if (__meeple_filled > 0.0 && __meeple_filled > RANDFLOAT()) r = RANDFLOAT();
__px += r * lx * __meeple_scale * __meeple;
__py += r * ly * __meeple_scale * __meeple;
