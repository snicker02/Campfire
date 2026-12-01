// post_depth (PostDepthFunc.java, Zyorg): written from the Java (JWildfire's GPU code reads the affine z for the
// coefficient; the Java reads the variation point's)
// set: {"power":1.0}
// set: {"power":2.5}
// set: {"power":0.4}
float coeff = fabsf(__pz);
if (coeff != 0.0 && __post_depth_power != 1.0) coeff = expf(logf(coeff) * __post_depth_power);
__px += __post_depth * (__x + __px * coeff);
__py += __post_depth * (__y + __py * coeff);
__pz += __post_depth * (__z + __pz * coeff);
