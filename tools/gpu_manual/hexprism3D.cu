// hexprism3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);        float distance=hexprism3D_sdHexPrism(p,make_float2(__hexprism3D_d,__hexprism3D_H));         if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__hexprism3D*x;    	__py +=__hexprism3D*y;    	__pz +=__hexprism3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  hexprism3D_sdHexPrism ( float3 p, float2 h )  {      float3 q = abs(p);      float3 k = make_float3(-0.8660254, 0.5, 0.57735);      p = abs(p);      float2 t0=make_float2(p.x,p.y);      t0 = t0-(make_float2(k.x,k.y)*(2.*fminf(dot(make_float2(k.x,k.y), make_float2(p.x,p.y)), 0.0)));      p.x=t0.x;      p.y=t0.y;      float2 d = make_float2(         length(make_float2(p.x,p.y)-( make_float2(clamp(p.x, -k.z*h.x, k.z*h.x), h.x)))*sign(p.y - h.x),         p.z-h.y );      return fminf(fmaxf(d.x,d.y),0.0) + length(max(d,0.0));  }
