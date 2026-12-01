// post_smartcrop (PostSmartCropFunc.java, Xyrus02): crops to a polygon / circle (or a radial sector) around the
// origin, moving cropped points to its edge, scattering them, or (cropmode 2) to the last point that wasn't cropped.
// Written from the Java; init()'s derived values are worked out here, and the last uncropped point (x, y, z,
// colour) is kept per walker (state; four values, so the layer gets the extra state target).
// state: 0 0 0 0
// set: {"power":4,"radius":1,"cropmode":1,"static":2}
// set: {"power":6,"radius":0.8,"cropmode":0,"static":1,"scatter":0.3,"offset":0.1,"edge":0.05}
// set: {"power":5,"radius":-1.2,"cropmode":2,"static":2,"roundstr":0.4,"roundwidth":2.0,"distortion":1.5}
// set: {"power":3,"radius":1.5,"cropmode":2,"static":0,"distortion":0}
// set: {"power":1.2,"radius":1,"cropmode":1,"static":2,"edge":0.2,"scatter":0.5}
// set: {"power":-0.7,"radius":1,"cropmode":2,"static":-1}
// set: {"power":0.5,"radius":1,"cropmode":0,"static":1,"scatter":0.4,"offset":0.2}
int stc = (int)__post_smartcrop_static, cm = (int)__post_smartcrop_cropmode;
float pw = __post_smartcrop_power, rr0 = __post_smartcrop_radius;
bool smode = (pw > 0.0) == (rr0 > 0.0);
float wr = fabsf(rr0), wp = fabsf(pw);
bool radial = wp < 2.0;
float alpha = 0.0, rcoef = 0.0;
if (radial) wp = wp * M_PI;
else { alpha = 2.0 * M_PI / wp; rcoef = __post_smartcrop_roundstr / sinf(alpha / 2.0) / wp * 2.0; }
float xi, yi, zi;
if (stc == 2) { xi = __px; yi = __py; zi = __pz; } else { xi = __x; yi = __y; zi = __z; }
float ang = atan2f(yi, xi);
float rad = sqrtf(xi * xi + yi * yi);
bool repl = (stc == 2) || (stc == -1);
if (radial) {
  float ed = __post_smartcrop_edge * (RANDFLOAT() - 0.5);
  float xang = ang / (2.0 * M_PI) + 1.0 + ed;
  xang = (xang - truncf(xang)) * 2.0 * M_PI;
  if ((xang > wp) == smode) {
    if (cm == 2) {
      if (repl) { __px = __st0; __py = __st1; __pz = __st2; } else { __px += __st0; __py += __st1; __pz += __st2; }
      __pal = __st3;
    } else {
      float a;
      if ((int)(RANDFLOAT() * 2.0) > 0) a = wp + (RANDFLOAT() * __post_smartcrop_scatter + __post_smartcrop_offset + ed) * M_PI;
      else a = -(RANDFLOAT() * __post_smartcrop_scatter + __post_smartcrop_offset + ed) * M_PI;
      float s = sinf(a), c = cosf(a);
      if (repl) { __px = __post_smartcrop * rad * c; __py = __post_smartcrop * rad * s; __pz = __post_smartcrop * zi; }
      else { __px += __post_smartcrop * rad * c; __py += __post_smartcrop * rad * s; __pz += __post_smartcrop * zi; }
    }
  }
} else {
  float coeff;
  float dist = __post_smartcrop_distortion;
  if (dist == 0.0) coeff = 1.0;
  else {
    float xang = (ang + M_PI) / alpha;
    xang = xang - truncf(xang);
    xang = (xang < 0.5) ? xang : 1.0 - xang;
    coeff = 1.0 / cosf(xang * alpha);
    if (__post_smartcrop_roundstr != 0.0) {
      float rw = __post_smartcrop_roundwidth;
      float ww = ((rw != 1.0) ? expf(logf(xang * 2.0) * rw) : (xang * 2.0)) * rcoef;
      coeff = fabsf((1.0 - ww) * coeff + ww);
    }
    if (dist != 1.0) coeff = expf(logf(coeff) * dist);
  }
  float ed = __post_smartcrop_edge;
  float xr = coeff * ((ed != 0.0) ? wr + ed * (RANDFLOAT() - 0.5) : wr);
  if ((rad > xr) == smode) {
    if (cm == 2) {
      if (repl) { __px = __st0; __py = __st1; __pz = __st2; } else { __px += __st0; __py += __st1; __pz += __st2; }
      __pal = __st3;
    } else {
      float rdc = (cm > 0 ? 1.0 : 0.0) * xr + coeff * (RANDFLOAT() * __post_smartcrop_scatter + __post_smartcrop_offset);
      float s = sinf(ang), c = cosf(ang);
      if (repl) { __px = __post_smartcrop * rdc * c; __py = __post_smartcrop * rdc * s; __pz = __post_smartcrop * zi; }
      else { __px += __post_smartcrop * rdc * c; __py += __post_smartcrop * rdc * s; __pz += __post_smartcrop * zi; }
    }
  } else {
    __st0 = __post_smartcrop * xi; __st1 = __post_smartcrop * yi; __st2 = __post_smartcrop * zi;
    if (cm == 2) __st3 = __pal;
    if (stc > 0) { __px = __st0; __py = __st1; __pz = __st2; } else { __px += __st0; __py += __st1; __pz += __st2; }
  }
}
