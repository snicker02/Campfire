// post_crosscrop: written for Campfire from PostCrosscropFunc.java
// zextra: if (!__doHide) __pz += __post_crosscrop * __z;
float rot = __post_crosscrop_rotation * M_PI / 180.0;
float rx = __px * cosf(rot) - __py * sinf(rot);
float ry = __py * cosf(rot) + __px * sinf(rot);
bool inside = (rx <= __post_crosscrop_x && rx >= -__post_crosscrop_x || ry <= __post_crosscrop_y && ry >= -__post_crosscrop_y) && __pz <= __post_crosscrop_z && __pz >= -__post_crosscrop_z;
if (((int) __post_crosscrop_reverse == 0) == inside) {
  __doHide = false;
  __px = __post_crosscrop * __px; __py = __post_crosscrop * __py; __pz = __post_crosscrop * __pz;
} else {
  __px = 0.0; __py = 0.0; __pz = 0.0;
  __doHide = true;
}
