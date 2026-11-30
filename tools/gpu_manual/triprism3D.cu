// triprism3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=triprism3D_sdTriPrism(p,make_float2( __triprism3D_d ,__triprism3D_h));        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__triprism3D*x;    	__py +=__triprism3D*y;    	__pz +=__triprism3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__    float  triprism3D_sdTriPrism ( float3 p, float2 h )  {      float k = sqrtf(3.0);      h.x *= 0.5*k;      p.x = p.x/h.x;      p.y = p.y/h.x;      p.x = fabsf(p.x) - 1.0;      p.y = p.y + 1.0/k;      if( p.x+k*p.y>0.0 )      {    	  float2 t0=make_float2(p.x-k*p.y,-k*p.x-p.y)/(2.0);    	  p.x=t0.x;    	  p.y=t0.y;      }      p.x = p.x- clamp( p.x, -2.0, 0.0 );      float d1 = length(make_float2(p.x,p.y))*sign(-p.y)*h.x;      float d2 = fabsf(p.z)-h.y;      return length(fmaxf(make_float2(d1,d2),0.0)) + fminf(fmaxf(d1,d2), 0.);  }
