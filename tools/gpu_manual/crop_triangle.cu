// crop_triangle (Jesus Sosa): written for Campfire from CropTriangleFunc.java. JWildfire tests "inside" by
// exact equality of triangle areas in doubles; 32-bit floats need a small tolerance
float x = __x, y = __y;
float x1 = __crop_triangle_x1, y1 = __crop_triangle_y1, x2 = __crop_triangle_x2, y2 = __crop_triangle_y2, x3 = __crop_triangle_x3, y3 = __crop_triangle_y3;
float a = fabsf((x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2)) / 2.0);
float a1 = fabsf((x * (y2 - y3) + x2 * (y3 - y) + x3 * (y - y2)) / 2.0);
float a2 = fabsf((x1 * (y - y3) + x * (y3 - y1) + x3 * (y1 - y)) / 2.0);
float a3 = fabsf((x1 * (y2 - y) + x2 * (y - y1) + x * (y1 - y2)) / 2.0);
__doHide = !(fabsf(a - (a1 + a2 + a3)) <= 1.0e-5 * fmaxf(a, 1.0e-6));
__px += __crop_triangle * x;
__py += __crop_triangle * y;
