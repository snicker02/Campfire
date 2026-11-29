// post_point_symmetry_wf: written for Campfire from PostPointSymmetryWFFunc.java
int order = (int) __post_point_symmetry_wf_order;
if (order < 1) order = 1;
float dx = (__px - __post_point_symmetry_wf_centre_x) * __post_point_symmetry_wf;
float dy = (__py - __post_point_symmetry_wf_centre_y) * __post_point_symmetry_wf;
int idx = (int) (RANDFLOAT() * (float) order);
float ang = (float) idx * (2.0 * M_PI / (float) order);
float ca = cosf(ang), sa = sinf(ang);
__px = __post_point_symmetry_wf_centre_x + dx * ca + dy * sa;
__py = __post_point_symmetry_wf_centre_y + dy * ca - dx * sa;
__pal = fmodf(__pal + (float) idx * __post_point_symmetry_wf_colorshift, 1.0);
