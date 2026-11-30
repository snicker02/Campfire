// ocylinder3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=ocylinder3D_sdCylinder(p,make_float3(__ocylinder3D_dx,__ocylinder3D_dy,__ocylinder3D_dz),make_float3(__ocylinder3D_tx,__ocylinder3D_ty,__ocylinder3D_tz),__ocylinder3D_r);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__ocylinder3D*x;    	__py +=__ocylinder3D*y;    	__pz +=__ocylinder3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__ float  ocylinder3D_sdCylinder (float3 p, float3 a, float3 b, float r){    float3 pa = p-(a);    float3 ba = b-(a);    float baba = dot(ba,ba);    float paba = dot(pa,ba);    float x = length(pa*(baba)-(ba*(paba)))-( r*baba);    float y = fabsf(paba-baba*0.5)-baba*0.5;    float x2 = x*x;    float y2 = y*y*baba;    float d = (fmaxf(x,y)<0.0)?-fminf(x2,y2):(((x>0.0)?x2:0.0)+((y>0.0)?y2:0.0));    return sign(d)*sqrtf(fabsf(d))/baba;}
