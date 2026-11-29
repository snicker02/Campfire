// jubiQ: written for Campfire from JubiQFunc.java
float power = (float) (int) __jubiQ_power;
int absN = abs((int) __jubiQ_power);
float cN = __jubiQ_dist / power * 0.5;
float t2 = __x, x2 = __y, y2 = __z;
float nt = __jubiQ_qat * t2 - __jubiQ_qax * x2 - __jubiQ_qay * y2 + __jubiQ_qbt;
float nx = __jubiQ_qat * x2 + __jubiQ_qax * t2 - __jubiQ_qaz * y2 + __jubiQ_qbx;
float ny = __jubiQ_qat * y2 + __jubiQ_qay * t2 + __jubiQ_qaz * x2 + __jubiQ_qby;
float nz = __jubiQ_qaz * t2 + __jubiQ_qax * y2 - __jubiQ_qay * x2 + __jubiQ_qbz;
float dt = __jubiQ_qct * t2 - __jubiQ_qcx * x2 - __jubiQ_qcy * y2 + __jubiQ_qdt;
float dx = __jubiQ_qct * x2 + __jubiQ_qcx * t2 - __jubiQ_qcz * y2 + __jubiQ_qdx;
float dy = __jubiQ_qct * y2 + __jubiQ_qcy * t2 + __jubiQ_qcz * x2 + __jubiQ_qdy;
float dz = __jubiQ_qcz * t2 + __jubiQ_qcx * y2 - __jubiQ_qcy * x2 + __jubiQ_qdz;
float ni = __jubiQ / (sqrf(dt) + sqrf(dx) + sqrf(dy) + sqrf(dz));
float x = __jubiQ_a * __x + __jubiQ_b * __y + (nt * dt + nx * dx + ny * dy + nz * dz) * ni + __jubiQ_e;
float y = __jubiQ_c * __x + __jubiQ_d * __y + (nx * dt - nt * dx - ny * dz + nz * dy) * ni + __jubiQ_f;
float k = (float) (int) (RANDFLOAT() * (float) absN);
float angle = (atan2f(y, x) + 2.0 * M_PI * k) / power;
float r = __jubiQ * powf(sqrf(x) + sqrf(y), cN);
__px += r * cosf(angle);
__py += r * sinf(angle);
int zmode = (int) __jubiQ_zmode;
float zq = (ny * dt - nt * dy - nz * dx + nx * dz) * ni;
if (zmode == 0) {
  float z = __z / 2.0;
  float r3d = sqrtf(sqrf(__x) + sqrf(__y) + sqrf(z));
  __pz += zq + __jubiQ / (sqrtf(r3d) * r3d) * z;
} else if (zmode == 1) {
  float z = __z / fabsf(power);
  __pz += zq + __jubiQ * powf(sqrf(__x) + sqrf(__y) + z * z, (1.0 / power - 1.0) * 0.5) * z;
} else if (zmode == 2) {
  __pz += zq + __z;
}
