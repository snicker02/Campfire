// pointgrid3d_wf (PointGrid3DWFFunc.java): a random point of an X x Y x Z grid, moved by its cell's distortion. The
// Java draws each axis's from a generator re-seeded from two of the cell's indices, so they are fixed: the variation's
// table (engine/gpu/gputables.js: X, Y, Z, dist x (x, z)..., dist y (y, x)..., dist z (z, y)...).
// table
// set: {"xcount":8,"ycount":6,"zcount":5,"distortion":1.2,"seed":31}
// set: {"xcount":4,"ycount":4,"zcount":4,"distortion":0}
// set: {"xcount":15,"ycount":12,"zcount":9,"distortion":2.5,"seed":999,"zmin":-2,"zmax":2}
int X = TABLEI(0), Y = TABLEI(1), Z = TABLEI(2);
int xi = (int)(RANDFLOAT() * (float)X), yi = (int)(RANDFLOAT() * (float)Y), zi = (int)(RANDFLOAT() * (float)Z);
float x = __pointgrid3d_wf_xmin + ((__pointgrid3d_wf_xmax - __pointgrid3d_wf_xmin) / (float)X) * (float)xi;
float y = __pointgrid3d_wf_ymin + ((__pointgrid3d_wf_ymax - __pointgrid3d_wf_ymin) / (float)Y) * (float)yi;
float z = __pointgrid3d_wf_zmin + ((__pointgrid3d_wf_zmax - __pointgrid3d_wf_zmin) / (float)Z) * (float)zi;
if (__pointgrid3d_wf_distortion > 0.0) {
  x += TABLE(3 + xi * Z + zi);
  y += TABLE(3 + X * Z + yi * X + xi);
  z += TABLE(3 + X * Z + Y * X + zi * Y + yi);
}
__px += x * __pointgrid3d_wf;
__py += y * __pointgrid3d_wf;
__pz += z * __pointgrid3d_wf;
