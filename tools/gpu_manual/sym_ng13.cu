// sym_ng13: written from SymNetG13Func.java (JWildfire's GPU code sets a 7th row of its 6-row table and shifts the
// offsets by one row against the Java): the point moved by (spacex, spacey), then one of six affine maps picked at
// random, x' = a x + b y + c, y' = d x + e y + f
// set: {"radius":0.8,"stepx":0.45,"stepy":-0.35}
float space = sqrtf(__sym_ng13_radius * __sym_ng13_radius / 2.0);
float zx = __x + space, zy = __y + space;
float sx = __sym_ng13_stepx / 2.0;
float sy = __sym_ng13_stepy / 2.0;
int idx = (int)(6.0 * RANDFLOAT());
float ta, tb, tc, td, te, tf;
if (idx == 0 || idx == 3) { ta = 1.0; tb = 0.0; td = 0.0; te = -1.0; }
else if (idx == 1 || idx == 4) { ta = -0.5; tb = -0.866; td = -0.866; te = 0.5; }
else { ta = -0.5; tb = 0.866; td = 0.866; te = 0.5; }
if (idx < 3) { tc = -sx; tf = -sy; } else { tc = sx; tf = sy; }
__px += __sym_ng13 * (ta * zx + tb * zy + tc);
__py += __sym_ng13 * (td * zx + te * zy + tf);
