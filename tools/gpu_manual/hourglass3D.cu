// hourglass3D: written for Campfire from Hourglass3DFunc.java
float vkx = __hourglass3D * __hourglass3D_kx, vky = __hourglass3D * __hourglass3D_ky, vkz = __hourglass3D * __hourglass3D_kz;
float h = sqrtf(1.0 + sqrf(__hourglass3D_maxheight / __hourglass3D_ky));
float hb = sqrtf(sqrf(h) - 1.0);
float sn = sinf(__x), cn = cosf(__x), sh = sinhf(__y), ch = coshf(__y);
if (__hourglass3D_limit == 0.0) {
  __px += vkx * ch * sn; __py += vky * sh; __pz += vkz * ch * cn;
} else if (__hourglass3D_zero == 0.0) {
  if (ch <= h) { __px += vkx * ch * sn; __py += vky * sh; __pz += vkz * ch * cn; }
  else { __px += vkx * h * sn; __py += vky * (sh < 0.0 ? -1.0 : sh > 0.0 ? 1.0 : 0.0) * hb; __pz += vkz * h * cn; }
} else if (ch <= h) {
  __px += vkx * ch * sn; __py += vky * sh; __pz += vkz * ch * cn;
}
