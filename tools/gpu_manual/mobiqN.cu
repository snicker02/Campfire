// mobiqN: written for Campfire from MobiqNFunc.java
float power = __mobiqN_power;
if (fabsf(power) < 1.0) power = 1.0;
float qat = __mobiqN_qat, qax = __mobiqN_qax, qay = __mobiqN_qay, qaz = __mobiqN_qaz;
float qbt = __mobiqN_qbt, qbx = __mobiqN_qbx, qby = __mobiqN_qby, qbz = __mobiqN_qbz;
float qct = __mobiqN_qct, qcx = __mobiqN_qcx, qcy = __mobiqN_qcy, qcz = __mobiqN_qcz;
float qdt = __mobiqN_qdt, qdx = __mobiqN_qdx, qdy = __mobiqN_qdy, qdz = __mobiqN_qdz;
int spaceType = (int) __mobiqN_spaceType, colorMode = (int) __mobiqN_colorMode;
float z_scale = (power != 0.0) ? (4.0 * __mobiqN_dist / power) : 0.0;
float rho = sqrtf(sqrf(__x) + sqrf(__y) + sqrf(__z));
float theta = atan2f(__y, __x);
float phi = (rho == 0.0) ? 0.0 : acosf(__z / rho);
float new_rho = powf(rho, z_scale);
float new_theta = theta * power, new_phi = phi * power;
float sin_phi = sinf(new_phi);
float xr = new_rho * sin_phi * cosf(new_theta), yr = new_rho * sin_phi * sinf(new_theta), zr = new_rho * cosf(new_phi);
if (spaceType == 1) { xr = (expf(xr) - expf(-xr)) * 0.5; yr = (expf(yr) - expf(-yr)) * 0.5; zr = (expf(zr) - expf(-zr)) * 0.5; }
else if (spaceType == 2) { xr = sinf(xr); yr = sinf(yr); zr = sinf(zr); }
float tq = 0.0, denom_sqr = 0.0;
int iter = (int) __mobiqN_iterations;
if (iter < 1) iter = 1;
for (int i = 0; i < iter; i++) {
  float t2 = xr, x2 = yr, y2 = zr;
  float nt = qat * t2 - qax * x2 - qay * y2 + qbt, nx = qat * x2 + qax * t2 - qaz * y2 + qbx;
  float ny = qat * y2 + qay * t2 + qaz * x2 + qby, nz = qaz * t2 + qax * y2 - qay * x2 + qbz;
  float dt = qct * t2 - qcx * x2 - qcy * y2 + qdt, dx = qct * x2 + qcx * t2 - qcz * y2 + qdx;
  float dy = qct * y2 + qcy * t2 + qcz * x2 + qdy, dz = qcz * t2 + qcx * y2 - qcy * x2 + qdz;
  denom_sqr = sqrf(dt) + sqrf(dx) + sqrf(dy) + sqrf(dz);
  if (denom_sqr != 0.0) {
    float inv = 1.0 / denom_sqr;
    tq = (nt * dt + nx * dx + ny * dy + nz * dz) * inv;
    xr = (nx * dt - nt * dx - ny * dz + nz * dy) * inv;
    yr = (ny * dt - nt * dy - nz * dx + nx * dz) * inv;
    zr = (nz * dt - nx * dy + ny * dx - nt * dz) * inv;
  } else { tq = 0.0; xr = 0.0; yr = 0.0; zr = 0.0; }
}
if (spaceType == 1) { xr = logf(xr + sqrtf(xr * xr + 1.0)); yr = logf(yr + sqrtf(yr * yr + 1.0)); zr = logf(zr + sqrtf(zr * zr + 1.0)); }
else if (spaceType == 2) { xr = asinf(xr); yr = asinf(yr); zr = asinf(zr); }
float z_inv_scale = (z_scale != 0.0) ? (1.0 / z_scale) : 0.0;
float rho_res = sqrtf(sqrf(xr) + sqrf(yr) + sqrf(zr));
float theta_res = atan2f(yr, xr);
float phi_res = (rho_res == 0.0) ? 0.0 : acosf(zr / rho_res);
float final_rho = powf(rho_res, z_inv_scale);
float fp = floorf(power);
float n_theta = floorf(power * RANDFLOAT());
float n_phi = floorf(power * RANDFLOAT());
float final_theta = (fp != 0.0) ? (theta_res + n_theta * 2.0 * M_PI) / fp : theta_res;
float final_phi = (fp != 0.0) ? (phi_res + n_phi * 2.0 * M_PI) / fp : phi_res;
float fsp = sinf(final_phi);
float fx = final_rho * fsp * cosf(final_theta), fy = final_rho * fsp * sinf(final_theta), fz = final_rho * cosf(final_phi);
if (colorMode == 1) __pal = new_rho * z_inv_scale * 0.1;
else if (colorMode == 2) __pal = (tq + 1.0) * 0.5;
else if (colorMode == 3) __pal = atanf(sqrtf(denom_sqr)) / (M_PI * 0.5);
else if (colorMode == 4) { float len = sqrtf(sqrf(fx) + sqrf(fy) + sqrf(fz)); __pal = (len > EPSILON) ? ((fz / len + 1.0) * 0.5) : 0.5; }
else if (colorMode == 5) { __pal = (rho > EPSILON) ? atanf(final_rho / rho) / (M_PI * 0.5) : 0.5; }
else if (colorMode == 6) { float tw = (final_theta - theta) / (2.0 * M_PI); __pal = tw - floorf(tw); }
__px += __mobiqN * fx;
__py += __mobiqN * fy;
__pz += __mobiqN * fz;
