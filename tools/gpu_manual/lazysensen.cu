// lazysensen: written for Campfire from LazySensenFunc.java
float lx = __x, ly = __y, lz = __z;
if (__lazysensen_scale_x != 0.0) {
  int nr = (int) floorf(lx * __lazysensen_scale_x);
  if (nr >= 0) { if (nr % 2 == 1) lx = -lx; } else { if (nr % 2 == 0) lx = -lx; }
}
if (__lazysensen_scale_y != 0.0) {
  int nr = (int) floorf(ly * __lazysensen_scale_y);
  if (nr >= 0) { if (nr % 2 == 1) ly = -ly; } else { if (nr % 2 == 0) ly = -ly; }
}
if (__lazysensen_scale_z != 0.0) {
  int nr = (int) floorf(lz * __lazysensen_scale_z);
  if (nr >= 0) { if (nr % 2 == 1) lz = -lz; } else { if (nr % 2 == 0) lz = -lz; }
}
__px += __lazysensen * lx;
__py += __lazysensen * ly;
__pz += __lazysensen * lz;
