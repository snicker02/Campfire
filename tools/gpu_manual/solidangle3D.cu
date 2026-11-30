// solidangle3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=solidangle3D_sdSolidAngle(p,make_float2( __solidangle3D_p1 ,__solidangle3D_p2),__solidangle3D_p3);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__solidangle3D*x;    	__py +=__solidangle3D*y;    	__pz +=__solidangle3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  solidangle3D_sdSolidAngle (float3 pos, float2 c, float ra)  {      float2 p = make_float2( length(make_float2(pos.x,pos.z)), pos.y );      float l = length(p) - ra;  	float m = length(p-( c*(clamp(dot(p,c),0.0,ra)) ));      return max(l,m*sign(c.y*p.x-c.x*p.y));  }
