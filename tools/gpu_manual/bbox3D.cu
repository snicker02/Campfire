// bbox3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float3 d=make_float3( __bbox3D_dx ,__bbox3D_dy,__bbox3D_dz);    float distance=bbox3D_sdBoundingBox(p,d,__bbox3D_r);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__bbox3D*x;    	__py +=__bbox3D*y;    	__pz +=__bbox3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__    float  bbox3D_sdBoundingBox ( float3 p, float3 b, float e )  {    p = abs(p  )-b;    float3 q = abs(p+e)-e;    return fminf(fminf(        length(max(make_float3(p.x,q.y,q.z),0.0))+fminf(fmaxf(p.x,fmaxf(q.y,q.z)),0.0),        length(max(make_float3(q.x,p.y,q.z),0.0))+fminf(fmaxf(q.x,fmaxf(p.y,q.z)),0.0)),        length(max(make_float3(q.x,q.y,p.z),0.0))+fminf(fmaxf(q.x,fmaxf(q.y,p.z)),0.0));  }
