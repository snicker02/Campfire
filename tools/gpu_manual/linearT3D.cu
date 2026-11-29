// linearT3D: written for Campfire from LinearT3DFunc.java (JWildfire's GPU code handles z differently)
__px += (__x > 0.0 ? 1.0 : -1.0) * powf(fabsf(__x), __linearT3D_powX) * __linearT3D;
__py += (__y > 0.0 ? 1.0 : -1.0) * powf(fabsf(__y), __linearT3D_powY) * __linearT3D;
__pz += (__z > 0.0 ? 1.0 : -1.0) * powf(fabsf(__z), __linearT3D_powZ) * __linearT3D;
