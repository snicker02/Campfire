// ellipsoid3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float3 d=make_float3( __ellipsoid3D_dx ,__ellipsoid3D_dy,__ellipsoid3D_dz);      float distance=ellipsoid3D_sdEllipsoid(p,d);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__ellipsoid3D*x;    	__py +=__ellipsoid3D*y;    	__pz +=__ellipsoid3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  ellipsoid3D_sdEllipsoid (  float3 p, float3 r )   {      float k0 = length(p/r);      float k1 = length(p/(r*r));      return k0*(k0-1.0)/k1;  }
