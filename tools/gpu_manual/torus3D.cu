// torus3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=torus3D_sdTorus(p,make_float2( __torus3D_r1 ,__torus3D_r2));        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__torus3D*x;    	__py +=__torus3D*y;    	__pz +=__torus3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__    float  torus3D_sdTorus ( float3 p, float2 t )  {      return length( make_float2(length(make_float2(p.x,p.z))-t.x,p.y) )-t.y;  }
