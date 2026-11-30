// post_prepost_affine (InternalPrePostAffinePostWFFunc.java): an internal half of prepost_affine for JWildfire's GPU renderer;
// its Java transform() is empty, so here it does nothing as well (JWildfire's GPU code applies the affine map, which
// is prepost_affine's job, not this variation's on the CPU).
float unused_post_prepost_affine = __post_prepost_affine;
