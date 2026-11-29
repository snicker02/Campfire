// post_dcztransl: written for Campfire from PostDCZTranslFunc.java (the colour is the walker's colour)
float x0 = __post_dcztransl_x0 < __post_dcztransl_x1 ? __post_dcztransl_x0 : __post_dcztransl_x1;
float x1 = __post_dcztransl_x0 > __post_dcztransl_x1 ? __post_dcztransl_x0 : __post_dcztransl_x1;
float dx = x1 - x0 == 0.0 ? 1.0e-100 : x1 - x0;
float zf = __post_dcztransl_factor * (__pal - x0) / dx;
if ((int) __post_dcztransl_clamp != 0) zf = zf < 0.0 ? 0.0 : zf > 1.0 ? 1.0 : zf;
__px = __post_dcztransl * __px;
__py = __post_dcztransl * __py;
if ((int) __post_dcztransl_overwrite == 0) __pz = __post_dcztransl * __pz * zf;
else __pz = __post_dcztransl * zf;
