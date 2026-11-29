// dc_cube: written for Campfire from DCCubeFunc.java
float p = 2.0 * RANDFLOAT() - 1.0;
float q = 2.0 * RANDFLOAT() - 1.0;
int i = (int) (RANDFLOAT() * 3.0);
bool j = RANDFLOAT() < 0.5;
float x = 0.0, y = 0.0, z = 0.0;
float s = __dc_cube * (j ? -1.0 : 1.0);
if (i == 0) { x = s; y = __dc_cube * p; z = __dc_cube * q; __pal = j ? __dc_cube_c1 : __dc_cube_c2; }
else if (i == 1) { x = __dc_cube * p; y = s; z = __dc_cube * q; __pal = j ? __dc_cube_c3 : __dc_cube_c4; }
else { x = __dc_cube * p; y = __dc_cube * q; z = s; __pal = j ? __dc_cube_c5 : __dc_cube_c6; }
__px += x * __dc_cube_x;
__py += y * __dc_cube_y;
__pz += z * __dc_cube_z;
