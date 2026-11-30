// box3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float3 d=make_float3( __box3D_dx ,__box3D_dy,__box3D_dz);    float distance=box3D_sdBox(p,d);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__box3D *x;    	__py +=__box3D *y;    	__pz +=__box3D *z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__  float  box3D_sdBox ( float3 p, float3 b )  {    float3 q = abs(p)-b;    return length(max(q,0.0)) + fminf(fmaxf(q.x,fmaxf(q.y,q.z)),0.0);    return 1.0f;  }
