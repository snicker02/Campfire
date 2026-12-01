// mobius3D_with_inverse (Mobius3DWithInverseFunc.java): f(z) = (z a + b) / (z c + d) on quaternions, with the matrix
// or its inverse picked at random. The (normalised) matrix and its inverse come from init() on the CPU: the
// variation's table (engine/gpu/gputables.js: a b c d, then the inverse's, 4 quaternion components each).
// Quaternion product as the Java's mul(); div1(q) = reciprocal(q) * this.
// table
// set: {"a_re":1.0,"a_im":0.5,"aj":0.3,"ak":-0.2,"b_re":0.2,"b_im":-1.0,"bj":0.1,"bk":0.0,"c_re":0.1,"c_im":-0.7,"cj":0.2,"ck":0.3,"d_re":1.0,"d_im":0.1,"dj":0.0,"dk":0.2,"normalize":1}
// set: {"a_re":1.5,"a_im":0.2,"b_re":0.3,"b_im":-0.4,"c_re":0.2,"c_im":0.6,"d_re":0.8,"d_im":0.1,"normalize":0}
int o = RANDFLOAT() < 0.5 ? 0 : 16;
float4 a = make_float4(TABLE(o + 0), TABLE(o + 1), TABLE(o + 2), TABLE(o + 3));
float4 b = make_float4(TABLE(o + 4), TABLE(o + 5), TABLE(o + 6), TABLE(o + 7));
float4 c = make_float4(TABLE(o + 8), TABLE(o + 9), TABLE(o + 10), TABLE(o + 11));
float4 d = make_float4(TABLE(o + 12), TABLE(o + 13), TABLE(o + 14), TABLE(o + 15));
float4 zin = make_float4(__x, __y, __z, 0.0);
float4 num = mobq_mul(zin, a) + b;
float4 den = mobq_mul(zin, c) + d;
float nn = den.x * den.x + den.y * den.y + den.z * den.z + den.w * den.w;
float4 rec = make_float4(den.x / nn, -den.y / nn, -den.z / nn, -den.w / nn);
float4 zout = mobq_mul(rec, num);
__px += __mobius3D_with_inverse * zout.x;
__py += __mobius3D_with_inverse * zout.y;
__pz += __mobius3D_with_inverse * zout.z;
// helpers
__device__ float4 mobq_mul(float4 p, float4 q) {
  return make_float4(p.x * q.x - p.y * q.y - p.z * q.z - p.w * q.w,
                     p.x * q.y + p.y * q.x + p.z * q.w - p.w * q.z,
                     p.x * q.z - p.y * q.w + p.z * q.x + p.w * q.y,
                     p.x * q.w + p.y * q.z - p.z * q.y + p.w * q.x);
}
