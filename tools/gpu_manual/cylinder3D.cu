// cylinder3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=cylinder3D_sdCylinder(p,make_float2(__cylinder3D_d,__cylinder3D_H));         if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__cylinder3D*x;    	__py +=__cylinder3D*y;    	__pz +=__cylinder3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  cylinder3D_sdCylinder ( float3 p, float2 h )  {      float2 d = abs(make_float2(length(make_float2(p.x,p.z)),p.y))-(h);      return fminf(fmaxf(d.x,d.y),0.0) + length(max(d,0.0));  }
