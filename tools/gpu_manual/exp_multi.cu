// exp_multi: written for Campfire from ExpMultiFunc.java, with the FARender kernel's Complex_* functions
Complex z, z2, z3, k;
Complex_Init(&z, __x, __y);
Complex_Init(&z2, __exp_multi_re, __exp_multi_im);
Complex_Init(&z3, __exp_multi_re_add, __exp_multi_im_add);
Complex_Exp(&z);
Complex_Div(&z, &z2);
if (__exp_multi_sqr != 0.0) { Complex_Sqr(&z); Complex_Init(&k, __exp_multi_sqr, 0.0); Complex_Mul(&z, &k); }
Complex_Add(&z, &z3);
Complex_Sqrt(&z);
if (__exp_multi_asech != 0.0) { Complex_AsecH(&z); Complex_Init(&k, __exp_multi_asech, 0.0); Complex_Mul(&z, &k); }
if (__exp_multi_acosech != 0.0) { Complex_AcosecH(&z); Complex_Init(&k, __exp_multi_acosech, 0.0); Complex_Mul(&z, &k); }
if (__exp_multi_acoth != 0.0) { Complex_AcotH(&z); Complex_Init(&k, __exp_multi_acoth, 0.0); Complex_Mul(&z, &k); }
Complex_Scale(&z, __exp_multi * M_2_PI_F);
if (RANDFLOAT() < 0.5) { __px += z.re; __py += z.im; }
else { __px -= z.re; __py -= z.im; }
