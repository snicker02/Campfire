// flame_bulb (FlameBulbFunc.java, Whittaker Courtney): a Mandelbulb-style spherical root, with colour modes. Written
// from the Java (its java.util.Random().nextInt draws are uniform integers here).
// set: {"root_power": 8, "radius_pow": 1, "add C": 0, "color mode 1-4": 0}
// set: {"root_power": 5, "radius_pow": 1.3, "add C": 0.5, "color mode 1-4": 1, "color scale": 2}
// set: {"root_power": 3, "radius_pow": 0.8, "add C": -0.3, "color mode 1-4": 2}
// set: {"root_power": 4, "radius_pow": 1, "add C": 1, "color mode 1-4": 3}
// set: {"root_power": 6, "radius_pow": 1.1, "add C": 0.2, "color mode 1-4": 4}
// set: {"root_power": 2.5, "radius_pow": 1, "add C": 0.7, "color mode 1-4": 5, "color scale": 3}
// set: {"root_power": 7, "radius_pow": 0.9, "add C": 0.4, "color mode 1-4": 6}
float pw = 1.0 / __flame_bulb_root_power;
float x = __flame_bulb * __x, y = __flame_bulb * __y, z = __flame_bulb * __z;
float xo = x, yo = y, zo = z;
float mag1 = (sqrtf(x * x + y * y + z * z) / 2.0) * __flame_bulb_add_C;
if (__flame_bulb_add_C != 0.0) { x += mag1; y += mag1; z += mag1; }
int kn = (int)__flame_bulb_root_power + 1;
int k = (int)(RANDFLOAT() * (float)kn); if (k >= kn) k = kn - 1;
int k2 = (int)(RANDFLOAT() * (float)kn); if (k2 >= kn) k2 = kn - 1;
for (int i = 0; i < 2; i++) {
  x -= xo; y -= yo; z -= zo;
  float sq = sqrtf(x * x + y * y + z * z);
  float r = powf(sq, pw);
  float th = (acosf(z / sq) + 2.0 * (float)k * M_PI) * pw;
  float za = (atan2f(y, x) + (float)i * 2.0 * (float)k2 * M_PI) * pw;
  float rp = powf(r, __flame_bulb_radius_pow);
  x = sinf(th) * cosf(za) * rp;
  y = sinf(th) * sinf(za) * rp;
  z = cosf(th) * rp;
}
__px = x; __py = y; __pz = z;
float mag2 = mag1 / __flame_bulb_color_scale;
int cm = (int)__flame_bulb_color_mode_1_4;
float rr = sqrtf(x * x + y * y + z * z);
if (cm == 1) __pal = mag2;
else if (cm == 2) __pal += mag2;
else if (cm == 3) __pal = sinf(rr + mag2 * 2.0);
else if (cm == 4) __pal += sinf(rr + mag2 * 2.0);
else if (cm == 5) __pal = logf(rr + mag2 * 2.0);
else if (cm == 6) __pal += logf(rr + mag2 * 2.0);
// zextra: __pz = __flame_bulb * __z;
