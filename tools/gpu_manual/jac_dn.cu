// jac_dn (JacDnFunc.java): written from the Java (JWildfire's GPU code returns a struct Campfire's GPU dialect doesn't
// have). jac_ellip(u, m) = (sn, cn, dn), the Jacobi elliptic functions (Jacobi_elliptic, from IROIRO++: AGM, at most
// 8 steps, accuracy CA = 0.0003 squared).
// set: {"k":0.2}
// set: {"k":0.85}
// set: {"k":-0.6}
// set: {"k":1.0}
// zextra: __pz += __jac_dn * __z;
float3 jx = jac_ellip(__x, __jac_dn_k);
float3 jy = jac_ellip(__y, 1.0 - __jac_dn_k);
float NumX = jx.z * jy.y * jy.z;
float NumY = -jx.y * jx.x * jy.x * __jac_dn_k;
float Denom = jx.x * jx.x * jy.x * jy.x * __jac_dn_k + jy.y * jy.y;
Denom = __jac_dn / Denom;
__px += Denom * NumX;
__py += Denom * NumY;
// helpers
__device__ float3 jac_ellip(float uu, float emmc) {
  float sn = 0.0, cn = 0.0, dn = 0.0;
  float a, b, c = 0.0, d = 0.0;
  float em[8];
  float en[8];
  int l = 0;
  float emc = emmc;
  float u = uu;
  if (emc != 0.0) {
    int bo = 0;
    if (emc < 0.0) bo = 1;
    if (bo != 0) {
      d = 1.0 - emc;
      emc = -emc / d;
      d = sqrtf(d);
      u = d * u;
    }
    a = 1.0;
    dn = 1.0;
    for (int i = 0; i < 8; i++) {
      l = i;
      em[i] = a;
      emc = sqrtf(emc);
      en[i] = emc;
      c = 0.5 * (a + emc);
      if (fabsf(a - emc) <= 0.0003 * a) break;
      emc = a * emc;
      a = c;
    }
    u = c * u;
    sn = sinf(u);
    cn = cosf(u);
    if (sn != 0.0) {
      a = cn / sn;
      c = a * c;
      for (int ii = l; ii >= 0; --ii) {
        b = em[ii];
        a = c * a;
        c = dn * c;
        dn = (en[ii] + a) / (b + a);
        a = c / b;
      }
      a = 1.0 / sqrtf(c * c + 1.0);
      if (sn < 0.0) sn = -a;
      else sn = a;
      cn = c * sn;
    }
    if (bo != 0) {
      a = dn;
      dn = cn;
      cn = a;
      sn = sn / d;
    }
  } else {
    cn = 1.0 / coshf(u);
    dn = cn;
    sn = tanhf(u);
  }
  return make_float3(sn, cn, dn);
}
