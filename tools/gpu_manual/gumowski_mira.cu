// gumowski_mira (GumowskiMiraFunc.java): the Gumowski-Mira map, ignoring the input point. Its m and a come from
// setParameter (m adds up the steps, a is drawn from a java.util.Random): the variation's table
// (engine/gpu/gputables.js: m, a). The Java keeps the orbit per instance; here each walker has its own
// (state: x0, y0).
// table
// state: 5 5
// set: {"random":3,"step":0.01,"b":0.1}
// set: {"random":0,"step":0.2,"b":0.03}
float m = TABLE(0), a = TABLE(1), b = __gumowski_mira_b;
float x0 = __st0, y0 = __st1;
float xx = x0 * x0;
float xn = y0 + (a * (1.0 - (b * y0 * y0)) * y0) + (m * x0 + ((2.0 * (1.0 - m) * xx) / (1.0 + xx)));
float xn2 = xn * xn;
float yn = -x0 + (m * xn + ((2.0 * (1.0 - m) * xn2) / (1.0 + xn2)));
__px = xn * __gumowski_mira;
__py = yn * __gumowski_mira;
__st0 = xn;
__st1 = yn;
// zextra: __pz += __gumowski_mira * __z;
