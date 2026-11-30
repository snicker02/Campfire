// rbox3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float3 d=make_float3( __rbox3D_dx ,__rbox3D_dy,__rbox3D_dz);        float distance=rbox3D_sdRoundBox(p,d,__rbox3D_r);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px += __rbox3D*x;    	__py += __rbox3D*y;    	__pz += __rbox3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__  float rbox3D_sdRoundBox( float3 p, float3 b, float r )  {    float3 q = abs(p)-b;    return length(max(q,0.0)) + fminf(fmaxf(q.x,fmaxf(q.y,q.z)),0.0) - r;  }
