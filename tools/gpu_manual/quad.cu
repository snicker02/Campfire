// quad (QuadFunc.java, Brad Stefanov, Andreas Maschke and Rick Sidwell): the plane split into four quadrants (each with
// its own split point), each running one of 49 built-in variations with its own amount and 1a / 1b parameters; where
// quadrants overlap their outputs are averaged, in a gap the point passes through (mode 1: quad's inverted form).
// Written for Campfire from the Java: the four quadrant blocks there are the same code (checked: equal with comments
// stripped and the prefix swapped), so here they are one helper, qd_sub, called per quadrant; the values init()
// derives from 1a / 1b are worked out in it.
// set: {"ul_quad": 0, "ur_quad": 1, "ll_quad": 2, "lr_quad": 3, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 4, "ur_quad": 5, "ll_quad": 6, "lr_quad": 7, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 8, "ur_quad": 9, "ll_quad": 10, "lr_quad": 11, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 12, "ur_quad": 13, "ll_quad": 14, "lr_quad": 15, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 16, "ur_quad": 17, "ll_quad": 18, "lr_quad": 19, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 20, "ur_quad": 21, "ll_quad": 22, "lr_quad": 23, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 24, "ur_quad": 25, "ll_quad": 26, "lr_quad": 27, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 28, "ur_quad": 29, "ll_quad": 30, "lr_quad": 31, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 32, "ur_quad": 33, "ll_quad": 34, "lr_quad": 35, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 36, "ur_quad": 37, "ll_quad": 38, "lr_quad": 39, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 40, "ur_quad": 41, "ll_quad": 42, "lr_quad": 43, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 44, "ur_quad": 45, "ll_quad": 46, "lr_quad": 47, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"ul_quad": 48, "ur_quad": 48, "ll_quad": 48, "lr_quad": 48, "ul_1a": 1.3, "ur_1b": 0.7, "ll_1a": 2.0, "lr_1b": 1.6, "ur_shiftx": 0.1, "ll_shifty": -0.15}
// set: {"mode": 1, "ul_quad": 33, "ur_quad": 40, "ll_quad": 9, "lr_quad": 22, "ul_1a": 3, "ul_1b": 1.5, "ur_amount": 0.6}
// set: {"ul_quad": 24, "ur_quad": 25, "ll_quad": 12, "lr_quad": 10, "ul_1a": -1.5, "ll_1b": 0.4, "lr_amount": -0.8, "ul_shiftx": 0.3, "lr_shiftx": -0.3}
float qsx = 0.0, qsy = 0.0; int qn = 0, qab = 0;
float qx0 = __x, qy0 = __y;
if (qx0 > __quad_lr_shiftx && qy0 > __quad_lr_shifty) { if ((int)__quad_lr_quad == 34) { float2 fl = qd_lazyflip(qx0, qy0, __quad_lr_1a, __quad_lr_1b); qx0 = fl.x; qy0 = fl.y; __x = qx0; __y = qy0; } float3 r = qd_sub((int)__quad_lr_quad, qx0, qy0, __quad, __quad_lr_amount, __quad_lr_1a, __quad_lr_1b); if (r.z > 0.5) qab = 1; else { qsx += r.x; qsy += r.y; qn++; } }
if (qab == 0 && qx0 > __quad_ur_shiftx && qy0 < __quad_ur_shifty) { if ((int)__quad_ur_quad == 34) { float2 fl = qd_lazyflip(qx0, qy0, __quad_ur_1a, __quad_ur_1b); qx0 = fl.x; qy0 = fl.y; __x = qx0; __y = qy0; } float3 r = qd_sub((int)__quad_ur_quad, qx0, qy0, __quad, __quad_ur_amount, __quad_ur_1a, __quad_ur_1b); if (r.z > 0.5) qab = 1; else { qsx += r.x; qsy += r.y; qn++; } }
if (qab == 0 && qx0 < __quad_ll_shiftx && qy0 > __quad_ll_shifty) { if ((int)__quad_ll_quad == 34) { float2 fl = qd_lazyflip(qx0, qy0, __quad_ll_1a, __quad_ll_1b); qx0 = fl.x; qy0 = fl.y; __x = qx0; __y = qy0; } float3 r = qd_sub((int)__quad_ll_quad, qx0, qy0, __quad, __quad_ll_amount, __quad_ll_1a, __quad_ll_1b); if (r.z > 0.5) qab = 1; else { qsx += r.x; qsy += r.y; qn++; } }
if (qab == 0 && qx0 < __quad_ul_shiftx && qy0 < __quad_ul_shifty) { if ((int)__quad_ul_quad == 34) { float2 fl = qd_lazyflip(qx0, qy0, __quad_ul_1a, __quad_ul_1b); qx0 = fl.x; qy0 = fl.y; __x = qx0; __y = qy0; } float3 r = qd_sub((int)__quad_ul_quad, qx0, qy0, __quad, __quad_ul_amount, __quad_ul_1a, __quad_ul_1b); if (r.z > 0.5) qab = 1; else { qsx += r.x; qsy += r.y; qn++; } }
if (qab == 0) {
  if ((int)__quad_mode != 0) {
    if (qn == 0) { __px += __quad / qy0; __py += __quad / qx0; }
    else { __px += __quad / qsy / (float)qn; __py += __quad / qsx / (float)qn; }
  } else {
    if (qn == 0) { __px += __quad * qx0; __py += __quad * qy0; }
    else { __px += __quad * qsx / (float)qn; __py += __quad * qsy / (float)qn; }
  }
}
// zextra: if (qab == 0) __pz += __quad * __z;
// helpers
// Lazy Sensen's flips (it changes the affine point in the Java: later quadrant tests, the gap fallback and the
// transform's later variations see the flipped point)
__device__ float2 qd_lazyflip(float px, float py, float a1, float b1) {
  if (a1 != 0.0) { float nr = floorf(px * a1); if (nr >= 0.0) { if (fmodf(nr, 2.0) == 1.0) px = -px; } else { if (fmodf(nr, 2.0) == 0.0) px = -px; } }
  if (b1 != 0.0) { float nr = floorf(py * b1); if (nr >= 0.0) { if (fmodf(nr, 2.0) == 1.0) py = -py; } else { if (fmodf(nr, 2.0) == 0.0) py = -py; } }
  return make_float2(px, py);
}
__device__ int qd_imod(int a, int b) { int r = a - (a / b) * b; return r; }
__device__ float qd_sqrt_safe_e(float x) { return x < 1.0e-30 ? 0.0 : sqrtf(x); }
__device__ int qd_rint(int n) { int r = (int)(RANDFLOAT() * (float)n); return r < n ? r : n - 1; }
// one quadrant's variation (q: 0..48), as QuadFunc.transform's block for that quadrant; returns its qquadxx / yy, and
// z = 1 where the Java returns from transform early (the point is left as it is: nothing added, later quadrants skipped)
__device__ float3 qd_sub(int q, float px, float py, float A, float qa, float a1, float b1) {
  float qx = 0.0, qy = 0.0;
  float d_bCn_pi = a1 * (1.0 / M_PI), d_pi_bCn = M_PI / a1, d_bCa_bCn = (M_PI * b1) / a1;
  float d_kn_pi = b1 * (1.0 / M_PI), d_pi_kn = M_PI / b1, d_ka_kn = (M_PI * a1) / b1;
  float d_eCn_pi = a1 * (1.0 / M_PI), d_pi_eCn = M_PI / a1, d_eCa_eCn = (M_PI * b1) / a1;
  float d_sign = a1 < 0.0 ? -1.0 : 1.0;
  float d_v = A * qa / (M_PI / 2.0), d_vvar2 = A * qa * sqrtf(2.0) / 2.0, d_v_idisc = A * qa * (1.0 / M_PI);
  float fa = fabsf(a1) + 0.5;
  int absPowJ = (int)floorf(fa);
  float d_cPower_julian = b1 / a1 * 0.5;
        if   (q == 0) {
          qx += A * qa * px;
          qy += A * qa * py;
        }
        else if   (q == 1) {
          float r = A * qa / (px * px * a1 + py * py * b1 + 1.0e-30);
          qx += px * r;
          qy += py * r;
        }
        else if   (q == 2) {
          Complex z; Complex_Init(&z, px, py);
          Complex_AcosecH(&z);
          Complex_Flip(&z);
          Complex_Scale(&z, A * qa * (2.0 / M_PI));
          if (RANDFLOAT() < 0.5) {
            qy += z.im;
            qx += z.re;
          } else {
            qy += -z.im;
            qx += -z.re;
          }
        }
        else if   (q == 3) {
          Complex z; Complex_Init(&z, px, py);
          Complex_AcosH(&z);
          Complex_Scale(&z, A * qa * (2.0 / M_PI));
          if (RANDFLOAT() < 0.5) {
            qy += z.im;
            qx += z.re;
          } else {
            qy += -z.im;
            qx += -z.re;
          }
        }
        else if   (q == 4) {
          Complex z; Complex_Init(&z, px, py);
          Complex_AcotH(&z);
          Complex_Flip(&z);
          Complex_Scale(&z, A * qa * (2.0 / M_PI));
          qy += z.im;
          qx += z.re;
        }
        else if   (q == 5) {
          float xxx, yyy, a0, b0, f1x, f1y;
          float r = sqrtf(3.0);
          a0 = 3.0 * (1.0 + r - px) / (powf(1.0 + r - px, 2.0) + py * py) - (1.0 + r) / (2.0 + r);
          b0 = 3.0 * py / (powf(1.0 + r - px, 2.0) + py * py);
          f1x = a0 / (a0 * a0 + b0 * b0);
          f1y = -b0 / (a0 * a0 + b0 * b0);
          int w = (int) (4.0 * RANDFLOAT());
          if ((w % 3) == 0) {
            xxx = a0;
            yyy = b0;
          } else if ((w % 3) == 1) {
            xxx = -f1x / 2.0 - f1y * r / 2.0;
            yyy = f1x * r / 2.0 - f1y / 2.0;
          } else {
            xxx = -f1x / 2.0 + f1y * r / 2.0;
            yyy = -f1x * r / 2.0 - f1y / 2.0;
          }
          qx += xxx * A *  qa;
          qy += yyy * A *  qa;
        }
        else if   (q == 6) {
          Complex z; Complex_Init(&z, px, py);
          Complex_AsinH(&z);
          Complex_Scale(&z, A * qa * (2.0 / M_PI));
          qy += z.im;
          qx += z.re;
        }
        else if   (q == 7) {
          Complex z; Complex_Init(&z, px, py);
          Complex z2; Complex_Copy(&z2, &z);
          Complex_Scale(&z2, -1.0);
          Complex_Inc(&z2);
          Complex z3; Complex_Copy(&z3, &z);
          Complex_Inc(&z3);
          Complex_Div(&z3, &z2);
          Complex_Log(&z3);
          Complex_Scale(&z3, A *  qa * (2.0 / M_PI));
          qx += z3.re;
          qy += z3.im;
        }
        else if   (q == 8) {
          float norm = 1.0 / (M_PI / 2.0) * A * qa;
          qx += norm * atanf(a1*px);
          qy += norm * atanf(b1*py);
        }
        else if   (q == 9) {
          float tau, sigma;
          float temp;
          float cosht, sinht;
          float sins, coss;
          int alt;
          tau = 0.5 * (logf(sqrf(px + 1.0) + sqrf(py)) - logf(sqrf(px - 1.0) + sqrf(py)));
          sigma = M_PI - atan2f(py, px + 1.0) - atan2f(py, 1.0 - px);
          alt = (int) (sigma * d_bCn_pi);
          if (qd_imod(alt, 2) == 0)
            sigma = alt * d_pi_bCn + fmodf(sigma + d_bCa_bCn, d_pi_bCn);
          else
            sigma = alt * d_pi_bCn + fmodf(sigma - d_bCa_bCn, d_pi_bCn);
          sinht = sinhf(tau);
          cosht = coshf(tau);
          sins = sinf(sigma);
          coss = cosf(sigma);
          temp = cosht - coss;
          qx += A * qa * sinht / temp;
          qy += A * qa * sins / temp;
        }
        else if   (q == 10) {
          float tau, sigma;
          float temp;
          float cosht, sinht;
          float sins, coss;
          tau = 0.5 * (logf(sqrf(px + 1.0) + sqrf(py)) - logf(sqrf(px - 1.0) + sqrf(py)));
          sigma = M_PI - atan2f(py, px + 1.0) - atan2f(py, 1.0 - px);
          if (tau < a1 && -tau < a1) {
            tau = fmodf(tau + a1 + b1 * a1, 2.0 * a1) - a1;
          }
          sinht = sinhf(tau);
          cosht = coshf(tau);
          sins = sinf(sigma);
          coss = cosf(sigma);
          temp = cosht - coss;
          if (temp == 0) {
            return make_float3(0.0, 0.0, 1.0);
          }
          qx += A * qa * sinht / temp;
          qy += A * qa * sins / temp;
        }
        else if   (q == 11) {
          float tau, sigma;
          float temp;
          float cosht, sinht;
          float sins, coss;
          tau = 0.5 * (logf(sqrf(px + 1.0) + sqrf(py)) - logf(sqrf(px - 1.0) + sqrf(py)));
          sigma = M_PI - atan2f(py, px + 1.0) - atan2f(py, 1.0 - px);
          sigma = sigma + tau * b1 + a1 / tau;
          sinht = sinhf(tau);
          cosht = coshf(tau);
          sins = sinf(sigma);
          coss = cosf(sigma);
          temp = cosht - coss;
          if (temp == 0) {
            return make_float3(0.0, 0.0, 1.0);
          }
          qx += A * qa * sinht / temp;
          qy += A * qa * sins / temp;
        }
        else if   (q == 12) {
          float tau, sigma;
          float temp;
          float cosht, sinht;
          float sins, coss;
          tau = 0.5 * (logf(sqrf(px + 1.0) + sqrf(py)) - logf(sqrf(px - 1.0) + sqrf(py))) / a1 + 0;
          sigma = M_PI - atan2f(py, px + 1.0) - atan2f(py, 1.0 - px) + 0;
          sigma = sigma / a1 + (2.0 * M_PI) / a1 * floorf(RANDFLOAT() * a1);
          if (px >= 0.0)
            tau += b1;
          else
            tau -= b1;
          sinht = sinhf(tau);
          cosht = coshf(tau);
          sins = sinf(sigma);
          coss = cosf(sigma);
          temp = cosht - coss;
          qx += A * qa * sinht / temp;
          qy += A * qa * sins / temp;
        }
        else if   (q == 13) {
          float nx = px;
          float ny = py;
          if (nx < 0)
            nx = nx * a1;
          if (ny < 0)
            ny = ny * b1;
          qx += A * qa * nx;
          qy += A * qa * ny;
        }
        else if   (q == 14) {
          float x2y2 = (px * px + py * py);
          float t = x2y2 +  b1;
          float x2 = 2 * px;
          float ps = -(M_PI / 2.0) * a1;
          float yb = 0.5 * atan2f(2.0 * py, x2y2 - 1.0) + ps;
          if (yb > (M_PI / 2.0)) {
            yb = -(M_PI / 2.0) + fmodf(yb + (M_PI / 2.0), M_PI);
          } else if (yb < -(M_PI / 2.0)) {
            yb = (M_PI / 2.0) - fmodf((M_PI / 2.0) - yb, M_PI);
          }
          float f = t + x2;
          float g = t - x2;
          if ((g == 0) || (f / g <= 0))
            return make_float3(0.0, 0.0, 1.0);
          qx += A * qa * 0.25 * (2.0 / M_PI) * logf((t + x2) / (t - x2));
          qy += A * qa * (2.0 / M_PI) * yb;
        }
        else if   (q == 15) {
          float a = atan2f(px, py);
          float r = sqrtf(px * px + py * py);
          r = r * (a1 + (b1 - a1) * (0.5 + 0.5 * sinf(6 * a)));
          float nx = sinf(a) * r;
          float ny = cosf(a) * r;
          qx += A * qa * nx;
          qy += A * qa * ny;
        }
        else if   (q == 16) {
          float wx = A * qa * a1;
          float y2 = py * b1;
          float r = wx * sqrtf(fabsf(py * px) / (1.0e-30 + px * px + y2 * y2));
          qx += r * px;
          qy += r * y2;
        }
        else if   (q == 17) {
          float aaa = atan2f(py, px);
          float r = A * qa * sqrtf(sqrf(px) + sqrf(py));
          int alt;
          if (aaa >= 0.0) {
            alt = (int) (aaa * d_kn_pi);
            if (qd_imod(alt, 2) == 0) {
              aaa = alt * d_pi_kn + fmodf(d_ka_kn + aaa, d_pi_kn);
            } else {
              aaa = alt * d_pi_kn + fmodf(-d_ka_kn + aaa, d_pi_kn);
            }
          } else {
            alt = (int) (-aaa * d_kn_pi);
            if (qd_imod(alt, 2) != 0) {
              aaa = -(alt * d_pi_kn + fmodf(-d_ka_kn - aaa, d_pi_kn));
            } else {
              aaa = -(alt * d_pi_kn + fmodf(d_ka_kn - aaa, d_pi_kn));
            }
          }
          float s = sinf(aaa);
          float c = cosf(aaa);
          qx += r * c;
          qy += r * s;
        }
        else if   (q == 18) {
          float a = atan2f(py, px);
          float lnr = 0.5 * logf((px * px + py * py));
          float va = 2.0 * M_PI / 2;
          float vc = a1 / 2;
          float vd = b1 / 2;
          float ang = vc * a + vd * lnr + va * floorf(2 * RANDFLOAT());
          float m = A * qa * expf(vc * lnr - vd * a);
          float sa = sinf(ang);
          float ca = cosf(ang);
          qx += m * ca;
          qy += m * sa;
        }
        else if   (q == 19) {
          float re = 1 + a1 * px + b1 * (sqrf(px) - sqrf(py));
          float im = a1 * py + b1 * 2 * px * py;
          float r = A * qa / (sqrf(re) + sqrf(im));
          qx += (px * re + py * im) * r;
          qy += (py * re - px * im) * r;
        }
        else if   (q == 20) {
          float xx = px;
          float yy = py;
          float r2 = 1.0 / (xx * xx + yy * yy);
          float r = powf(xx * xx + r2 * 1 * yy * yy, b1) - powf(yy * yy + r2 * 2 * xx * xx, b1);
          if (r > 100)
            r = 100;
          else if (r < -0.24)
            r = -0.24;
          r = a1 * (r);
          qx += qa * xx * (1 + r);
          qy += qa * yy * (1 + r);
        }
        else if   (q == 21) {
          float rPI = M_PI * sqrtf(px * px + py * py)* a1;
          float sinr = sinf(rPI);
          float cosr = cosf(rPI);
          float r = A * qa * atan2f(px, py) / M_PI;
          qx += sinr * r;
          qy += cosr * r;
        }
        else if   (q == 22) {
          float tmp = py * py + px * px + 1.0;
          float tmp2 = 2.0 * px;
          float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
          float sinnu, cosnu;
          int alt;
          if (xmax < 1.0)
            xmax = 1.0;
          float t = px / xmax;
          if (t > 1.0)
            t = 1.0;
          else if (t < -1.0)
            t = -1.0;
          float nu = acosf(t);
          alt = (int) (nu * d_eCn_pi);
          if (qd_imod(alt, 2) == 0)
            nu = alt * d_pi_eCn + fmodf(nu + d_eCa_eCn, d_pi_eCn);
          else
            nu = alt * d_pi_eCn + fmodf(nu - d_eCa_eCn, d_pi_eCn);
          if (py <= 0.0)
            nu *= -1.0;
          sinnu = sinf(nu);
          cosnu = cosf(nu);
          qx += A * qa * xmax * cosnu;
          qy += A * qa * sqrtf(xmax - 1.0) * sqrtf(xmax + 1.0) * sinnu;
        }
        else if   (q == 23) {
          float tmp = (px * px + py * py) + 1.0;
          float tmp2 = 2.0 * px;
          float r1 = sqrtf(tmp + tmp2);
          float r2 = sqrtf(tmp - tmp2);
          float xmax = (r1 + r2) * 0.5;
          float a1 = logf(xmax + sqrtf(xmax - 1.0));
          float a2 = -acosf(px / xmax);
          float w = A * qa / 11.57034632;
          float snv = sinf(a1);
          float csv = cosf(a1);
          float snhu = sinhf(a2);
          float cshu = coshf(a2);
          if (py > 0.0) {
            snv = -snv;
          }
          qx += w * cshu * csv;
          qy += w * snhu * snv;
        }
        else if   (q == 24) {
          float r2 = py * py + px * px;
          float tmp2;
          float x;
          if (d_sign == 1)
            x = px;
          else {
            r2 = 1.0 / r2;
            x = px * r2;
          }
          float tmp = r2 + 1.0;
          tmp2 = 2.0 * x;
          float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
          if (xmax < 1.0)
            xmax = 1.0;
          float sinhmu, coshmu, sinnu, cosnu;
          float mu = acoshf(xmax);
          float t = x / xmax;
          if (t > 1.0)
            t = 1.0;
          else if (t < -1.0)
            t = -1.0;
          float nu = acosf(t);
          if (py < 0)
            nu *= -1.0;
          nu = nu / a1 + (2.0 * M_PI) / a1 * floorf(RANDFLOAT() * a1);
          mu /= a1;
          sinhmu = sinhf(mu);
          coshmu = coshf(mu);
          sinnu = sinf(nu);
          cosnu = cosf(nu);
          qx += A * qa * coshmu * cosnu;
          qy += A * qa * sinhmu * sinnu;
        }
        else if   (q == 25) {
          float tmp = py * py + px * px + 1.0;
          float tmp2 = 2.0 * px;
          float xmax = (sqrtf_safe(tmp + tmp2) + sqrtf_safe(tmp - tmp2)) * 0.5;
          if (xmax < 1.0)
            xmax = 1.0;
          float sinhmu, coshmu;
          float mu = acoshf(xmax);
          float t = px / xmax;
          if (t > 1.0)
            t = 1.0;
          else if (t < -1.0)
            t = -1.0;
          float nu = acosf(t);
          if (py < 0)
            nu *= -1.0;
          if (mu < a1 && -mu < a1) {
            if (nu > 0.0)
              mu = fmodf(mu + a1 + b1 * a1, 2.0 * a1) - a1;
            else
              mu = fmodf(mu - a1 - b1 * a1, 2.0 * a1) + a1;
          }
          sinhmu = sinhf(mu);
          coshmu = coshf(mu);
          qx += A * qa * coshmu * cosf(nu);
          qy += A * qa * sinhmu * sinf(nu);
        }
        else if   (q == 26) {
      if (fabsf(py) <= A) {
        float c_2 = sqrtf(sqrf(A)
                - sqrf(py));
        if (fabsf(px) <= c_2) {
          float x = px + a1 * A * qa;
          if (fabsf(x) >= c_2) {
            qx -= A * qa * px;
          } else {
            qx += A * qa * x;
          }
        } else {
          qx += A * qa * px;
        }
        qy += A * qa * py;
      } else {
        qx += A * qa * px;
        qy += A * qa * py;
  		}
  	  }
        else if   (q == 27) {
      float tmp = py * py + px * px + a1;
      float x2 = 2.0 * px;
      float xmax = 0.5 * (sqrtf(tmp + x2) + sqrtf(tmp - x2));
      float a = px / xmax;
      float b = qd_sqrt_safe_e(b1 - a * a);
      qx += d_v * atan2f(a, b);
      if (RANDFLOAT() < 0.5)
        qy += d_v * logf(xmax + qd_sqrt_safe_e(xmax - 1.0));
      else
        qy -= d_v * logf(xmax + qd_sqrt_safe_e(xmax - 1.0));
  	  }
        else if   (q == 28) {
      float r = sqrtf(px * px + py * py);
      float angle;
      if ((px < -1.0e-30) || (px > 1.0e-30) || (py < -1.0e-30) || (py > 1.0e-30)) {
        angle = atan2f(px, py);
      } else {
        angle = 0.0;
      }
      float dy = b1;
      float dx = M_PI * (a1 * a1) + 1.0e-30;
      float dx2 = dx * 0.5;
      float t = angle + dy - (int) ((angle + dy) / dx) * dx;
      float a;
      if (t > dx2) {
        a = angle - dx2;
      } else {
        a = angle + dx2;
      }
      qx += A * qa * r * sinf(a);
      qy += A * qa * r * cosf(a);
  	  }
        else if   (q == 29) {
      float expx = expf(px) * 0.5;
      float expnx = 0.25 / expx;
      if (expx <= 1.0e-30 || expnx <= 1.0e-30) {
        return make_float3(0.0, 0.0, 1.0);
      }
      float siny = sinf(py);
      float cosy = cosf(py);
      float tmp = (expx + expnx - cosy);
      if (tmp == 0)
        return make_float3(0.0, 0.0, 1.0);
      tmp = A * qa / tmp;
      qx += (expx - expnx) * tmp;
      qy += siny * tmp;
  	  }
        else if   (q == 30) {
      float r = sqrtf(sqrf(px) + sqrf(py));
      float d;
      if (r >= 1.0) {
        if (RANDFLOAT() > 0.5) {
          d = sqrtf(r + px);
          if (d == 0) {
            return make_float3(0.0, 0.0, 1.0);
          }
          qx+= d_vvar2 * d;
          qy -= d_vvar2 / d * py;
        } else {
          d = r + px;
          float dx = sqrtf(r * (sqrf(py) + sqrf(d)));
          if (dx == 0) {
            return make_float3(0.0, 0.0, 1.0);
          }
          r = A * qa  / dx;
          qx += r * d;
          qy += r * py;
        }
      } else {
        if (RANDFLOAT() > 0.5) {
          d = sqrtf(r + px);
          if (d == 0) {
            return make_float3(0.0, 0.0, 1.0);
          }
          qx -= d_vvar2 * d;
          qy -= d_vvar2 / d * py;
        } else {
          d = r + px;
          float dx = sqrtf(r * (sqrf(py) + sqrf(d)));
          if (dx == 0) {
            return make_float3(0.0, 0.0, 1.0);
          }
          r = A * qa  / dx;
          qx -= r * d;
          qy += r * py;
  		}
  		}
  	  }
        else if   (q == 31) {
      float alpha = atan2f(py,px);
      float delta = powf(alpha/M_PI + 1.f, a1);
      float r;
      if (b1!=0)
        r = A * qa *delta/(px*px + py*py + delta);
      else
        r = A * qa *sqrtf(px*px + py*py + delta);
      float s = sinf(alpha);
      float c = cosf(alpha);
      qx += r * c;
      qy += r * s;
  	  }
        else if   (q == 32) {
      float a = M_PI / (sqrtf(sqrf(px) + sqrf(py)) + 1.0);
      float r = atan2f(py, px) * d_v_idisc;
      float sina_v = sinf(a), cosa_v = cosf(a);
      qx += r * cosa_v;
      qy += r * sina_v;
  	  }
        else if   (q == 33) {
      float a = (atan2f(py, px) + 2 * M_PI * qd_rint(absPowJ)) / a1;
      float sina = sinf(a);
      float cosa = cosf(a);
      float r = A * qa * powf(sqrf(px) + sqrf(py), d_cPower_julian);
      qx = qx + r * cosa;
      qy = qy + r * sina;
  	  }
        else if   (q == 34) {
      // Lazy Sensen flips the affine point itself (pAffineTP.x / y), so the caller does that (qd_lazyflip) first
      qx += A * qa * px;
      qy += A * qa * py;
      }
        else if   (q == 35) {
  	float x = 0.0;
  	float y = 0.0;
      float xx = px - x;
      float yy = py + y;
      float rr = sqrtf(xx * xx + yy * yy);
      if (rr < A) {
        float a = atan2f(yy, xx) + b1 + a1 * (A * qa - rr);
        float sina = sinf(a);
        float cosa = cosf(a);
        rr = A * qa * rr;
        qx += rr * cosa + x;
        qy += rr * sina - y;
      } else {
        rr = A * qa * (1.0+0.0 / rr);
        qx += rr * xx + x;
        qy += rr * yy - y;
      }
      }
        else if   (q == 36) {
  	float _p2, _invp, _vp;
  	float _sina, _cosa, _a, _r, _re, _im, _rl;
      _p2 = (float) b1 / 2.0;
      if (b1 != 0) {
        _invp = 1.0 / (float) b1;
        if (a1 == -1) {
          _vp = 0;
        } else {
          _vp = A * qa * powf(a1 + 1, 2.0 / ((float) b1));
        }
      } else {
        _invp = 100000000000.0;
        _vp = A * qa * powf(a1 + 1, 4 );
      }
      _a = atan2f(py, px) * (float) b1;
      _sina = sinf(_a);
      _cosa = cosf(_a);
      _r = a1 * powf(sqrf(px) + sqrf(py), _p2);
      _re = _r * _cosa + 1;
      _im = _r * _sina;
      _r = powf(sqrf(_re) + sqrf(_im), _invp);
      _a = atan2f(_im, _re) * 2.0 * _invp;
      _re = _r * cosf(_a);
      _im = _r * sinf(_a);
      _rl = _vp / sqrf(_r);
      qx += _rl * (px * _re + py * _im);
      qy += _rl * (py * _re - px * _im);
      }
        else if   (q == 37) {
      float r, a, ta;
      float xo;
      float ro;
      float c, s;
      float x, y, tc, ts;
      float theta;
      r = sqrf(px) + sqrf(py);
      if (r < 1.0) {
        if (px >= 0.0) {
          xo = (r + 1.0) / (2.0 * px);
          ro = sqrtf(sqrf(px - xo) + sqrf(py));
          theta = atan2f(1.0, ro);
          a = fmodf(a1 * theta + atan2f(py, xo - px) + theta, 2.0 * theta) - theta;
          s = sinf(a);
          c = cosf(a);
          qx += A * qa * (xo - c * ro);
          qy += A * qa * s * ro;
        } else {
          xo = -(r + 1.0) / (2.0 * px);
          ro = sqrtf(sqrf(-px - xo) + sqrf(py));
          theta = atan2f(1.0, ro);
          a = fmodf(a1 * theta + atan2f(py, xo + px) + theta, 2.0 * theta) - theta;
          s = sinf(a);
          c = cosf(a);
          qx -= A * qa * (xo - c * ro);
          qy += A * qa * s * ro;
        }
      } else {
        r = 1.0 / sqrtf(r);
        ta = atan2f(py, px);
        ts = sinf(ta);
        tc = cosf(ta);
        x = r * tc;
        y = r * ts;
        if (x >= 0.0) {
          xo = (sqrf(x) + sqrf(y) + 1.0) / (2.0 * x);
          ro = sqrtf(sqrf(x - xo) + sqrf(y));
          theta = atan2f(1.0, ro);
          a = fmodf(b1 * theta + atan2f(y, xo - x) + theta, 2.0 * theta) - theta;
          s = sinf(a);
          c = cosf(a);
          x = (xo - c * ro);
          y = s * ro;
          ta = atan2f(y, x);
          ts = sinf(ta);
          tc = cosf(ta);
          r = 1.0 / sqrtf(sqrf(x) + sqrf(y));
          qx += A * qa * r * tc;
          qy += A * qa * r * ts;
        } else {
          xo = -(sqrf(x) + sqrf(y) + 1.0) / (2.0 * x);
          ro = sqrtf(sqrf(-x - xo) + sqrf(y));
          theta = atan2f(1.0, ro);
          a = fmodf(b1 * theta + atan2f(y, xo + x) + theta, 2.0 * theta) - theta;
          s = sinf(a);
          c = cosf(a);
          x = (xo - c * ro);
          y = s * ro;
          ta = atan2f(y, x);
          ts = sinf(ta);
          tc = cosf(ta);
          r = 1.0 / sqrtf(sqrf(x) + sqrf(y));
          qx -= A * qa * r * tc;
          qy += A * qa * r * ts;
        }
      }
      }
        else if   (q == 38) {
      if (fabsf(a1) < 1.0e-8) {
        qx += A * qa * px;
      } else {
        qx += A * qa * ((2 * floorf(px / a1) + 1) * a1 - px);
      }
      if (fabsf(b1) < 1.0e-8) {
        qy += A * qa * py;
      } else {
        qy += A * qa * ((2 * floorf(py / b1) + 1) * b1 - py);
      }
      }
        else if   (q == 39) {
      qx += A * qa * sinf(px);
      qy += A * qa * sinf(py);
      }
        else if   (q == 40) {
      float R = powf(sqrtf(sqrf(px) + sqrf(py)), b1);
      int N = (int) floorf(a1 * RANDFLOAT());
      float alpha = atan2f(py, px) + N * (2.0 * M_PI) / floorf(a1);
      float sina = sinf(alpha);
      float cosa = cosf(alpha);
      if (R > 1.0e-30) {
        qx += A * qa * cosa / R;
        qy += A * qa * sina / R;
      }
      }
        else if   (q == 41) {
      qx += A * qa  * (px + a1 * sinf(py * b1));
      qy += A * qa  * (py + a1 * sinf(px * b1));
      }
        else if   (q == 42) {
  	float x0 = px;
  	float y0 = py;
  	int modex = 0;
      int modey = 0;
  	float sinx;
  	float siny;
  	int px =  (int)2.0;
  	int py =  (int)2.0;
  	if (modex < 0.5){
          sinx = sinf(y0 * b1);
      } else {
          sinx = 0.5 * (1.0 + sinf(y0 * b1));
      }
  	float offsetx = powf(sinx, px) * a1;
  	if (modey < 0.5){
          siny = sinf(x0 * b1);
      } else {
          siny = 0.5 * (1.0 + sinf(x0 * b1));
      }
      float offsety = powf(siny, py) * a1;
      qx += A * qa * (x0 + offsetx);
      qy += A * qa * (y0 + offsety);
      }
        else if   (q == 43) {
  	float x0 = px;
  	float y0 = py;
  	float mx = y0 * b1 * (0.5 / M_PI);
  	float fx = mx - floorf(mx);
  	if (fx > 0.5) fx = 0.5 - fx;
  	float my = x0 * b1 * (0.5 / M_PI);
  	float fy = my - floorf(my);
  	if (fy > 0.5) fy = 0.5 - fy;
      qx += A * qa * (x0 + fx * a1);
      qy += A * qa * (y0 + fy * a1);
      }
        else if   (q == 44) {
  	float x0 = px;
  	float y0 = py;
  	float scalexx = 0.5 * a1 * (1.0 + sinf(y0 * 0.0));
  	float scaleyy = 0.5 * a1 * (1.0 + sinf(x0 * 2.0));
      qx += A * qa * (x0 + sinf(y0 * b1) * scalexx);
      qy += A * qa * (y0 + sinf(x0 * b1) * scaleyy);
      }
        else if   (q == 45) {
  	float x0 = px;
  	float y0 = py;
  	int cont = 0;
  	float ax = floorf(y0 * b1 / (2.0 * M_PI));
      // the hash in double-float (engine/gpu/prelude.js): a float's sin of it is a different number
      ax = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfadd(c_dfmul(c_df(ax), c_dfk(12.9898)), c_dfmul(c_df(ax), c_dfk(78.233))), c_df(1.0)), c_dfmul(c_dfmul(c_df(y0), c_dfk(0.001)), c_dfk(0.1)))), c_dfk(43758.5453)));
      if (cont == 1) ax = (ax > 0.5) ? 1.0 : 0.0;
      qx += A * qa * (x0 + sinf(y0 * b1) * ax * ax * a1);
      qy += A * qa * (y0 + sinf(x0 * b1) * a1);
      }
        else if   (q == 46) {
  	float x0 = px;
  	float y0 = py;
  	int cont = 0;
  	float ax = floorf(y0 * b1);
      // the hash in double-float (engine/gpu/prelude.js): a float's sin of it is a different number
      ax = c_dftfrac(c_dfmul(c_dfsin(c_dfadd(c_dfadd(c_dfadd(c_dfmul(c_df(ax), c_dfk(12.9898)), c_dfmul(c_df(ax), c_dfk(78.233))), c_df(1.0)), c_dfmul(c_dfmul(c_df(y0), c_dfk(0.001)), c_dfk(0.1)))), c_dfk(43758.5453)));
      if (cont == 1) ax = (ax > 0.5) ? 1.0 : 0.0;
      qx += A * qa * (x0 + sinf(y0 * b1) * ax * ax * a1);
      qy += A * qa * (y0 + sinf(x0 * b1) * a1);
      }
        else if   (q == 47) {
      float a = M_PI / (sqrtf(sqrf(px) + sqrf(py)) + a1);
      float r = atan2f(py, px) * (1.0 / M_PI);
      if (r > 0.0)
        a = M_PI - a;
      float sina_v = sinf(a), cosa_v = cosf(a);
      qx += A * qa * r * cosa_v;
      qy += A * qa * r * sina_v;
      }
        else if   (q == 48) {
      float r = sqrtf(px * px + py * py);
      float a;
      if (r < A)
        a = atan2f(py, px) + a1 / (A - r);
      else
        a = atan2f(py, px) + b1 / (A - r);
      float sa = sinf(a);
      float ca = cosf(a);
      qx += A * qa * r * ca;
      qy += A * qa * r * sa;
      }
  return make_float3(qx, qy, 0.0);
}
