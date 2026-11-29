// friezeGroups (Brad Stefanov): written for Campfire from FriezeGroupsFunc.java (v1.1), all three modes
// set: {"group": 1, "mode": 0, "period": 1, "cells": 1}
// set: {"group": 1, "mode": 1, "period": 1.6, "cells": 3}
// set: {"group": 1, "mode": 2, "period": 0.7, "cells": 9}
// set: {"group": 2, "mode": 0, "period": 1.6, "cells": 1}
// set: {"group": 2, "mode": 1, "period": 0.7, "cells": 9}
// set: {"group": 2, "mode": 2, "period": 1, "cells": 3}
// set: {"group": 3, "mode": 0, "period": 0.7, "cells": 1}
// set: {"group": 3, "mode": 1, "period": 1, "cells": 1}
// set: {"group": 3, "mode": 2, "period": 1.6, "cells": 1}
// set: {"group": 4, "mode": 0, "period": 1, "cells": 1}
// set: {"group": 4, "mode": 1, "period": 1.6, "cells": 3}
// set: {"group": 4, "mode": 2, "period": 0.7, "cells": 9}
// set: {"group": 5, "mode": 0, "period": 1.6, "cells": 1}
// set: {"group": 5, "mode": 1, "period": 0.7, "cells": 9}
// set: {"group": 5, "mode": 2, "period": 1, "cells": 3}
// set: {"group": 6, "mode": 0, "period": 0.7, "cells": 1}
// set: {"group": 6, "mode": 1, "period": 1, "cells": 1}
// set: {"group": 6, "mode": 2, "period": 1.6, "cells": 1}
// set: {"group": 7, "mode": 0, "period": 1, "cells": 1}
// set: {"group": 7, "mode": 1, "period": 1.6, "cells": 3}
// set: {"group": 7, "mode": 2, "period": 0.7, "cells": 9}
float fr_p = (__friezeGroups_period == 0.f) ? 1.f : __friezeGroups_period;
float fr_x = __x / fr_p, fr_y = __y / fr_p;
int fr_g = (int) __friezeGroups_group;
int fr_mode = (int) __friezeGroups_mode;
float fr_ox, fr_oy;
if (fr_mode == 2) {
  // legacy (v1.0): folds within each period
  float fr_cell = floorf(fr_x);
  float fr_lx = fr_x - fr_cell, fr_ly = fr_y;
  int fr_odd = (abs((int) fr_cell) % 2) == 1;
  if (fr_g == 2) { if (fr_odd) fr_ly = -fr_ly; }
  else if (fr_g == 3) { if (fr_lx > 0.5f) fr_lx = 1.f - fr_lx; }
  else if (fr_g == 4) { if (fr_odd) { fr_lx = 1.f - fr_lx; fr_ly = -fr_ly; } }
  else if (fr_g == 5) { if (fr_lx > 0.5f) fr_lx = 1.f - fr_lx; if (fr_ly < 0.f) fr_ly = -fr_ly; }
  else if (fr_g == 6) { if (fr_ly < 0.f) fr_ly = -fr_ly; }
  else if (fr_g == 7) { if (fr_lx > 0.5f) { fr_lx = 1.f - fr_lx; fr_ly = -fr_ly; } if (fr_odd) fr_ly = -fr_ly; }
  fr_ox = fr_cell + fr_lx; fr_oy = fr_ly;
} else if (fr_mode == 1) {
  // fold into the fundamental domain next to the origin
  float fx = fr_x - floorf(fr_x), fy = fr_y;
  if (fr_g == 2) { if (fx >= 0.5f) { fx -= 0.5f; fy = -fy; } }
  else if (fr_g == 3) { if (fx > 0.5f) fx = 1.f - fx; }
  else if (fr_g == 4) { if (fx > 0.5f) { fx = 1.f - fx; fy = -fy; } }
  else if (fr_g == 5) { if (fx > 0.5f) fx = 1.f - fx; if (fy < 0.f) fy = -fy; }
  else if (fr_g == 6) { if (fy < 0.f) fy = -fy; }
  else if (fr_g == 7) {
    if (fx < 0.25f) fx = 0.5f - fx; else if (fx > 0.75f) fx = 1.5f - fx;
    if (fy < 0.f) { fx = 1.f - fx; fy = -fy; }
  }
  fr_ox = fx; fr_oy = fy;
} else {
  // copy: a random element of the group in a random period of the block
  float u1 = RANDFLOAT();
  float u2 = RANDFLOAT();
  int n = (fr_g == 1) ? 1 : ((fr_g == 5 || fr_g == 7) ? 4 : 2);
  int k = (int) (u1 * (float) n);
  if (k >= n) k = n - 1;
  float sx = 1.f, sy = 1.f, tx = 0.f;
  if (fr_g == 2) { if (k == 1) { sy = -1.f; tx = 0.5f; } }
  else if (fr_g == 3) { if (k == 1) sx = -1.f; }
  else if (fr_g == 4) { if (k == 1) { sx = -1.f; sy = -1.f; } }
  else if (fr_g == 5) { if (k == 1) sx = -1.f; else if (k == 2) sy = -1.f; else if (k == 3) { sx = -1.f; sy = -1.f; } }
  else if (fr_g == 6) { if (k == 1) sy = -1.f; }
  else if (fr_g == 7) { if (k == 1) { sx = -1.f; sy = -1.f; } else if (k == 2) { sx = -1.f; tx = 0.5f; } else if (k == 3) { sy = -1.f; tx = 0.5f; } }
  float gx = sx * fr_x + tx, gy = sy * fr_y;
  int c = (int) __friezeGroups_cells; if (c < 1) c = 1;
  int m = (int) (u2 * (float) c);
  if (m >= c) m = c - 1;
  float lo = -0.5f * (float) c;
  gx = gx - floorf(gx - lo) + (float) m;
  fr_ox = gx; fr_oy = gy;
}
__px += fr_ox * fr_p * __friezeGroups;
__py += fr_oy * fr_p * __friezeGroups;
__pz += __z * __friezeGroups;
