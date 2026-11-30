// pre_prepost_affine (InternalPrePostAffinePreWFFunc.java): an internal half of prepost_affine for JWildfire's GPU renderer;
// its Java transform() is empty, so here it does nothing as well (JWildfire's GPU code applies the affine map, which
// is prepost_affine's job, not this variation's on the CPU).
float unused_pre_prepost_affine = __pre_prepost_affine;
