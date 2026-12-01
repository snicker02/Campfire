// point_mirror_symmetry (PointMirrorSymmetryFunc.java): an n-fold mirror symmetry (a random one of the n rotations,
// mirrored on even ones). Written from the Java, without its side crop: that puts a cropped point on a random one of
// the last buffer_size uncropped points (4 numbers each, up to 48), more than a GPU walker keeps, and keeping fewer
// shows (a walker repeats its last point). With side crop on, the flame renders on the CPU (glslgen.js
// CPU_ONLY_WHEN).
// skipdefault (side crop is on by default)
// set: {"symmetry":5,"side crop enable":0,"collidoscopic":1}
// set: {"symmetry":4,"side crop enable":0,"collidoscopic":0,"zx Multiply":0.8,"zy Multiply":0.4}
// set: {"symmetry":2,"side crop enable":0,"collidoscopic":1,"zx Multiply":1.2,"zy Multiply":-0.3}
int collido = (int)__point_mirror_symmetry_collidoscopic;
// the collidoscopic flip's number first: the Java draws it from the context, the rotation from a java.util.Random of
// its own, so this keeps the context's numbers in step with the CPU's
float flipR = collido == 1 ? RANDFLOAT() : 1.0;
int sym = (int)__point_mirror_symmetry_symmetry;
int rs = (int)(RANDFLOAT() * (float)sym); if (rs >= sym) rs = sym - 1;
float rotRS = (M_PI / (float)sym) * (float)rs * 2.0;
float zx = __point_mirror_symmetry_zx_Multiply, zy = __point_mirror_symmetry_zy_Multiply;
float x = __x * zx - __y * zy, y = __x * zy + __y * zx;
if (collido == 1 && flipR < 0.5) y = -y;
if (rs - 2 * (rs / 2) == 0) y = -y;
__px = __point_mirror_symmetry * (x * cosf(rotRS) - y * sinf(rotRS));
__py = __point_mirror_symmetry * (y * cosf(rotRS) + x * sinf(rotRS));
__pz = __point_mirror_symmetry * __z;
// zextra: __pz = __point_mirror_symmetry * __z;
