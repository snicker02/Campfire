// rhombus3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=rhombus3D_sdRhombus(p,__rhombus3D_la,__rhombus3D_lb,__rhombus3D_h,__rhombus3D_r);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__rhombus3D*x;    	__py +=__rhombus3D*y;    	__pz +=__rhombus3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  rhombus3D_ndot (  float2 a, float2 b )  { 	  return a.x*b.x - a.y*b.y;   }__device__  float  rhombus3D_sdRhombus (float3 p, float la, float lb, float h, float ra)  {      p = abs(p);      float2 b = make_float2(la,lb);      float f = clamp( ( rhombus3D_ndot (b,b-(make_float2(p.x,p.z)*(2.0))))/dot(b,b), -1.0, 1.0 );  	float2 q = make_float2(length( make_float2(p.x,p.z)-( b*(make_float2(1.0-f,1.0+f))*(0.5))  )*sign(p.x*b.y+p.z*b.x-b.x*b.y)-ra, p.y-h);      return fminf(fmaxf(q.x,q.y),0.0) + length(max(q,0.0));  }
