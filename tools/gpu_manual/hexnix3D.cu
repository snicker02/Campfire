// hexnix3D (Hexnix3DFunc.java, Larry Berlin): hexagonal nodes on one or two planes, built in runs of 60- or
// 120-degree segments. Written from the Java (JWildfire's GPU code doesn't translate). Its counters and the 60 / 120
// switch are kept per walker (state: fcycle, bcycle, switch; the switch starts random, as init() draws it).
// state: 0 0 -1
// set: {"majp":1.0,"scale":0.25,"zlift":0.5,"3side":0.67}
// set: {"majp":1.5,"scale":0.4,"zlift":0.2,"3side":0.8}
// set: {"majp":-1.5,"scale":0.3,"zlift":0.4,"3side":0.5}
// set: {"majp":2.6,"scale":0.35,"zlift":0.7,"3side":1.2}
// set: {"majp":-2.8,"scale":0.2,"zlift":0.3,"3side":0.9}
if (__st2 < 0.0) __st2 = truncf(RANDFLOAT() * 3.0);
if (__st0 > 5.0) { __st0 = 0.0; __st2 = truncf(RANDFLOAT() * 3.0); }
if (__st1 > 2.0) { __st1 = 0.0; __st2 = truncf(RANDFLOAT() * 3.0); }
float A = __hexnix3D;
float lrmaj = A;
float smooth = fabsf(A) <= 0.5 ? A * 2.0 : 1.0;
float sc = __hexnix3D_scale, sc3 = __hexnix3D_3side, mj = __hexnix3D_majp, zl = __hexnix3D_zlift;
float boost = 0.0;
float posNeg = RANDFLOAT() < 0.5 ? -1.0 : 1.0;
int majplane = 0;
float amj = fabsf(mj);
if (amj <= 1.0) majplane = 0;
else if (amj < 2.0) majplane = 1;
else { majplane = 2; boost = (amj - 2.0) * 0.5; }
if (majplane == 0) __pz += smooth * __z * sc * zl;
else if (majplane == 1 && mj < 0.0) {
  float gz = (mj < -1.0 && mj >= -2.0) ? amj - 1.0 : 1.0;
  if (posNeg < 0.0) __pz += -2.0 * (__pz * gz);
}
if (majplane == 2 && mj < 0.0) {
  if (posNeg > 0.0) __pz += smooth * (__z * sc * zl + boost);
  else __pz = (__pz - 2.0 * smooth * __pz) + smooth * posNeg * (__z * sc * zl + boost);
} else __pz += smooth * (__z * sc * zl + posNeg * boost);
float hl = sinf(M_PI / 3.0);
float sx, sy, lift;
if (__st2 <= 1.0) {
  int k = (int)truncf(RANDFLOAT() * 6.0);
  if (k == 0) { sx = 1.0; sy = 0.0; } else if (k == 1) { sx = 0.5; sy = -hl; } else if (k == 2) { sx = -0.5; sy = -hl; }
  else if (k == 3) { sx = -1.0; sy = 0.0; } else if (k == 4) { sx = -0.5; sy = hl; } else { sx = 0.5; sy = hl; }
  lift = 1.0;
  __st0 += 1.0;
} else {
  int k = (int)truncf(RANDFLOAT() * 3.0);
  if (k == 0) { sx = 0.0; sy = -1.0; } else if (k == 1) { sx = cosf(7.0 * M_PI / 6.0); sy = 0.5; } else { sx = cosf(11.0 * M_PI / 6.0); sy = 0.5; }
  lift = sc3;
  __st1 += 1.0;
}
float tpx = (smooth * sc * __px * sx) - (smooth * sc * __py * sy);
float tpy = (smooth * sc * __py * sx) + (smooth * sc * __px * sy);
float ftx = (__x * smooth * sc * sx) - (__y * smooth * sc * sy);
float fty = (__y * smooth * sc * sx) + (__x * smooth * sc * sy);
float nx = __px * (1.0 - smooth) + tpx + ftx + smooth * lrmaj * lift * sx;
float ny = __py * (1.0 - smooth) + tpy + fty + smooth * lrmaj * lift * sy;
__px = nx; __py = ny;
