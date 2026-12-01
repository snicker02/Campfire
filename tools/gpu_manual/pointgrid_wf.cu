// pointgrid_wf (PointGridWFFunc.java): a random point of an X x Y grid, moved by its cell's distortion. The Java draws
// that from a generator re-seeded from the cell's indices, so it is fixed per cell: the variation's table
// (engine/gpu/gputables.js: X, Y, dist x..., dist y...).
// table
// set: {"xcount":20,"ycount":12,"distortion":1.5,"seed":77}
// set: {"xcount":7,"ycount":9,"distortion":0,"xmin":-1,"xmax":2}
// set: {"xcount":50,"ycount":40,"distortion":3.1,"seed":4242,"ymin":-2,"ymax":5}
int X = TABLEI(0), Y = TABLEI(1);
int xi = (int)(RANDFLOAT() * (float)X), yi = (int)(RANDFLOAT() * (float)Y);
float x = __pointgrid_wf_xmin + ((__pointgrid_wf_xmax - __pointgrid_wf_xmin) / (float)X) * (float)xi;
float y = __pointgrid_wf_ymin + ((__pointgrid_wf_ymax - __pointgrid_wf_ymin) / (float)Y) * (float)yi;
if (__pointgrid_wf_distortion > 0.0) { x += TABLE(2 + xi * Y + yi); y += TABLE(2 + X * Y + xi * Y + yi); }
__px += x * __pointgrid_wf;
__py += y * __pointgrid_wf;
// zextra: __pz += __pointgrid_wf * __z;
