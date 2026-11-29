// busybrad (Brad Stefanov): written for Campfire from BusyBradFunc.java
int mode = (int) __busybrad_mode, n = (int) __busybrad_n;
float amt = __busybrad, gs = __busybrad_gridSize, space = __busybrad_space, spin = __busybrad_spin, twist = __busybrad_twist;
float ccx = (gs == 0.0) ? 0.0 : gs * floorf(__x / gs + 0.5);
float ccy = (gs == 0.0) ? 0.0 : gs * floorf(__y / gs + 0.5);
float lx = __x - ccx - __busybrad_xOffset;
float ly = __y - ccy + __busybrad_yOffset;
float tx = 0.0, ty = 0.0;
if (mode == 0) {
  float rr = sqrtf(lx * lx + ly * ly);
  if (rr < amt) {
    float a = atan2f(ly, lx) + spin + twist * (amt - rr);
    float r2 = amt * rr;
    tx = r2 * cosf(a); ty = r2 * sinf(a);
  } else {
    float r2 = (rr != 0.0) ? amt * (1.0 + space / rr) : 0.0;
    tx = r2 * lx; ty = r2 * ly;
  }
} else {
  float rr = sqrtf(lx * lx + ly * ly);
  float modv = (rr != 0.0) ? amt * (1.0 + space / rr) : 0.0;
  float dspin = spin, dtwist = twist;
  if (mode != 1) { dspin = spin + modv * __busybrad_mod_spin_strength; dtwist = twist + modv * __busybrad_mod_twist_strength; }
  float nd = (float) (n == 0 ? 1 : n);
  float tc = atan2f(ly, lx);
  float r_poly = amt * cosf(M_PI / nd) / cosf(tc - 2.0 * M_PI / nd * floorf(nd * tc / (2.0 * M_PI) + 0.5));
  if (rr < r_poly) {
    float te = (r_poly > 1e-9) ? dtwist * (r_poly - rr) / r_poly : 0.0;
    float th = tc + dspin + te;
    tx = rr * cosf(th); ty = rr * sinf(th);
  } else { tx = modv * lx; ty = modv * ly; }
}
if ((int) __busybrad_sensen_post_effect == 1 && __busybrad_sensen_fold != 0.0) {
  float nx = floorf(tx * __busybrad_sensen_fold);
  if ((nx >= 0.0 && fmodf(nx, 2.0) == 1.0) || (nx < 0.0 && fmodf(nx, 2.0) == 0.0)) tx = -tx;
  float ny = floorf(ty * __busybrad_sensen_fold);
  if ((ny >= 0.0 && fmodf(ny, 2.0) == 1.0) || (ny < 0.0 && fmodf(ny, 2.0) == 0.0)) ty = -ty;
}
__px += ccx + tx - __busybrad_xOffset;
__py += ccy + ty + __busybrad_yOffset;
