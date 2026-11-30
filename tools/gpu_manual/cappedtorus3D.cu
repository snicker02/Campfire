// cappedtorus3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=cappedtorus3D_sdCappedTorus(p,make_float2( __cappedtorus3D_dx ,__cappedtorus3D_dy),__cappedtorus3D_R1,__cappedtorus3D_R2);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__cappedtorus3D*x;    	__py +=__cappedtorus3D*y;    	__pz +=__cappedtorus3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  cappedtorus3D_sdCappedTorus ( float3 p,  float2 sc,  float ra,  float rb)  {      p.x = fabsf(p.x);      float k = (sc.y*p.x>sc.x*p.y) ? dot(make_float2(p.x,p.y),sc) : length(make_float2(p.x,p.y));      return sqrtf( dot(p,p) + ra*ra - 2.0*ra*k ) - rb;  }
