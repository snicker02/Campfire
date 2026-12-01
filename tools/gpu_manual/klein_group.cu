// klein_group (KleinGroupFunc.java, CozyG / Gregg Helt): a random one of two Möbius generators and their inverses,
// built by init() from the recipe (Indra's Pearls). The four matrices are the variation's table
// (engine/gpu/gputables.js: a, A, b, B, each a b c d complex). avoid_reversal never picks the inverse of the previous
// matrix (the state, its index; the CPU instance starts at a).
// table
// state: 0
// set: {"recipe":0,"a_re":1.87,"a_im":0.1,"b_re":1.87,"b_im":-0.1}
// set: {"recipe":1,"a_re":1.91,"a_im":0.05,"avoid_reversal":1}
// set: {"recipe":2,"a_re":2.1,"a_im":0.3,"b_re":1.9,"b_im":0.2}
// set: {"recipe":3,"a_re":0.5,"a_im":1.2}
// set: {"recipe":4,"a_re":0.3,"a_im":1.7,"b_re":2.0,"b_im":0.4,"avoid_reversal":1}
// set: {"recipe":5,"a_re":0.2,"a_im":1.95,"b_re":2.0,"b_im":0.1}
// set: {"recipe":6,"a_re":0.1,"a_im":1.9,"b_re":5.0,"b_im":0.0}
// zextra: __pz += __klein_group * __z;
int mi;
if ((int)__klein_group_avoid_reversal == 1) {
  int ex = ((int)__st0) ^ 1;
  mi = (int)(RANDFLOAT() * 3.0);
  if (mi > 2) mi = 2;
  if (mi >= ex) mi++;
} else {
  mi = (int)(RANDFLOAT() * 4.0);
  if (mi > 3) mi = 3;
}
__st0 = (float)mi;
int o = mi * 8;
float ar = TABLE(o), ai = TABLE(o + 1), br = TABLE(o + 2), bi = TABLE(o + 3);
float cr = TABLE(o + 4), ci = TABLE(o + 5), dr = TABLE(o + 6), di = TABLE(o + 7);
float xin = __x / __klein_group, yin = __y / __klein_group;
float nr = xin * ar - yin * ai + br, ni = xin * ai + yin * ar + bi;
float er = xin * cr - yin * ci + dr, ei = xin * ci + yin * cr + di;
float dd = er * er + ei * ei;
__px += __klein_group * (nr * er + ni * ei) / dd;
__py += __klein_group * (ni * er - nr * ei) / dd;
