// c_symmetry: JWildfire's GPU code (ZSymmetryFunc.java), with z set as its Java sets it (pVarTP.z = amount * z;
// JWildfire's GPU code adds it)
// zextra: __pz = __c_symmetry * __z;
float2 uv = make_float2(__x, __y);
float t = __c_symmetry_p1 * atan2(uv.y, uv.x);
uv = make_float2(cosf(t), sinf(t)) * (powf(length(uv), __c_symmetry_p2));
__px = __c_symmetry * (uv.x);
__py = __c_symmetry * (uv.y);
