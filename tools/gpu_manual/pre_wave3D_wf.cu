// pre_wave3D_wf (PreWave3DWFFunc.java): a damped sine wave around a centre, pushing the point along one axis (or
// radially). Written from the Java (j2gpu doesn't translate its VecMathLib.VectorD).
// set: {"axis":0,"wavelen":0.3,"phase":0.5,"damping":0.2}
// set: {"axis":1,"wavelen":0.7,"damping":0.0,"centre_x":0.3}
// set: {"axis":3,"wavelen":0.4,"phase":1.0,"damping":0.05,"centre_y":-0.2,"centre_z":0.1}
int axis = (int)__pre_wave3D_wf_axis;
float dx = __x - __pre_wave3D_wf_centre_x, dy = __y - __pre_wave3D_wf_centre_y, dz = __z - __pre_wave3D_wf_centre_z;
float r;
if (axis == 3) r = sqrtf(dx * dx + dy * dy + dz * dz);
else if (axis == 1) r = sqrtf(dy * dy + dz * dz);
else if (axis == 2) r = sqrtf(dz * dz + dx * dx);
else r = sqrtf(dx * dx + dy * dy);
float dl = r / __pre_wave3D_wf_wavelen;
float amplitude = __pre_wave3D_wf;
if (__pre_wave3D_wf_damping != 0.0) amplitude *= expf(-dl * __pre_wave3D_wf_damping);
float amp = amplitude * sinf(2.0 * M_PI * dl + __pre_wave3D_wf_phase);
if (axis == 3) {
  float l = sqrtf(dx * dx + dy * dy + dz * dz) + 1.0e-16;
  __x += dx / l * amp;
  __y += dy / l * amp;
  __z += dz / l * amp;
} else if (axis == 1) __x += amp;
else if (axis == 2) __y += amp;
else __z += amp;
