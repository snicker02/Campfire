// mandala2 (Mandala2Func.java): a random pixel of the rotator map initOnce() draws (W x H, coloured by its step count),
// set to that pixel's colour. The map's colours are the variation's table (engine/gpu/gputables.js: W, H, direct,
// then pixel (x, y) at 3 + x * H + y: R * 65536 + G * 256 + B, or the hue).
// table
// set: {"width":300,"num":2,"denom":5,"color id":1}
// set: {"width":200,"num":1,"denom":4,"minsky":1,"color id":0}
// set: {"width":250,"num":3,"denom":7,"wobble":3,"wrap_range":2,"hskew":4,"color id":2}
int W = TABLEI(0), H = TABLEI(1);
if (W > 0) {
  int x = (int)(RANDFLOAT() * (float)W); if (x >= W) x = W - 1;
  int y = (int)(RANDFLOAT() * (float)H); if (y >= H) y = H - 1;
  float v = TABLE(3 + x * H + y);
  if (TABLEI(2) == 1) {
    int c = (int)v;
    __useRgb = true;
    __colorR = ((float)(c / 65536) + 0.5) / 256.0;
    __colorG = ((float)((c / 256) % 256) + 0.5) / 256.0;
    __colorB = ((float)(c % 256) + 0.5) / 256.0;
  } else __pal = v;
  __px += __mandala2 * ((float)x / (float)W - 0.5);
  __py += __mandala2 * ((float)y / (float)W - 0.5);
}
// zextra: if (W > 0) __pz += __mandala2 * __z;
