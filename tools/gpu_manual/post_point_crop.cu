// post_point_crop (PostPointCropFunc.java): a point at the offset (or, with widths, inside the cross of bands around it)
// is hidden and / or moved to the last point that wasn't (its colour too). Written from the Java; that last point
// (x, y, z, colour) is kept per walker (state; four values, so the layer gets the extra state target).
// state: 0 0 0 0
// set: {"point_hide_enable":0,"point_crop_enable":1,"x_width":0.2,"y_width":0.0,"x_offset":0.1}
// set: {"point_hide_enable":1,"point_crop_enable":0,"x_width":0.1,"y_width":0.15,"z_width":0.0}
// set: {"point_hide_enable":0,"point_crop_enable":1,"x_width":0.0,"y_width":0.3,"z_width":0.2,"y_offset":-0.2,"z_offset":0.05}
// set: {"point_hide_enable":1,"point_crop_enable":1,"x_width":0.25,"y_width":0.25}
float xo = __post_point_crop_x_offset, yo = __post_point_crop_y_offset, zo = __post_point_crop_z_offset;
float xw = __post_point_crop_x_width, yw = __post_point_crop_y_width, zw = __post_point_crop_z_width;
int pcz_keep = 0;
bool zero = __px == xo && __py == yo && __pz == zo;
bool bx = (__px - xo) <= xw && (__px - xo) >= -xw;
bool by = (__py - yo) <= yw && (__py - yo) >= -yw;
bool bz = (__pz - zo) <= zw && (__pz - zo) >= -zw && __pz != 0.0;
bool inb = (xw + yw + zw != 0.0) ? (bx || by || bz) : zero;
int hideOn = (int)__post_point_crop_point_hide_enable, cropOn = (int)__post_point_crop_point_crop_enable;
if (inb) {
  if (cropOn == 1) { __px = __st0; __py = __st1; __pz = __st2; __pal = __st3; }
  if (hideOn == 1) __doHide = true;
} else {
  if (hideOn == 1) __doHide = false;
  if (cropOn == 1) { __st0 = __px; __st1 = __py; __st2 = __pz; __st3 = __pal; }
  pcz_keep = 1;
}
// zextra: if (pcz_keep == 1) __pz += __post_point_crop * __z;
