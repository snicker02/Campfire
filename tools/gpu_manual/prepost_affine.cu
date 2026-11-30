// prepost_affine (PrePostAffineFunc.java): pre/post inverse. The forward map (transform, after the normal variations):
// scale, rotate by yaw / pitch / roll, move; the inverse (invtransform, before them) undoes it on the affine point.
// set: {"scale_x":1.3,"scale_y":0.7,"scale_z":1.1,"yaw":25,"pitch":-15,"roll":40,"move_x":0.3,"move_y":-0.2,"move_z":0.1}
float d2r = PI / 180.0;
float sy = sinf(__prepost_affine_yaw * d2r), cy = cosf(__prepost_affine_yaw * d2r);
float sp = sinf(__prepost_affine_pitch * d2r), cp = cosf(__prepost_affine_pitch * d2r);
float sr = sinf(__prepost_affine_roll * d2r), cr = cosf(__prepost_affine_roll * d2r);
if (__prepost_affine != 0.0) {
  float x = __prepost_affine * __prepost_affine_scale_x * __px;
  float y = __prepost_affine * __prepost_affine_scale_y * __py;
  float z = __prepost_affine * __prepost_affine_scale_z * __pz;
  __px = (cy * cr - sy * sp * sr) * x + (-sy * cr - cy * sp * sr) * y + (-cp * sr) * z + __prepost_affine_move_x;
  __py = (sy * cp) * x + (cy * cp) * y + (-sp) * z + __prepost_affine_move_y;
  __pz = (cy * sr + sy * sp * cr) * x + (cy * sp * cr - sy * sr) * y + (cp * cr) * z + __prepost_affine_move_z;
}
// inverse
float d2r = PI / 180.0;
float sy = sinf(__prepost_affine_yaw * d2r), cy = cosf(__prepost_affine_yaw * d2r);
float sp = sinf(__prepost_affine_pitch * d2r), cp = cosf(__prepost_affine_pitch * d2r);
float sr = sinf(__prepost_affine_roll * d2r), cr = cosf(__prepost_affine_roll * d2r);
if (__prepost_affine != 0.0) {
  float x = __x - __prepost_affine_move_x;
  float y = __y - __prepost_affine_move_y;
  float z = __z - __prepost_affine_move_z;
  __x = ((cy * cr - sy * sp * sr) * x + (sy * cp) * y + (cy * sr + sy * sp * cr) * z) / (__prepost_affine * __prepost_affine_scale_x);
  __y = ((-sy * cr - cy * sp * sr) * x + (cy * cp) * y + (cy * sp * cr - sy * sr) * z) / (__prepost_affine * __prepost_affine_scale_y);
  __z = ((-cp * sr) * x + (-sp) * y + (cp * cr) * z) / (__prepost_affine * __prepost_affine_scale_z);
}
