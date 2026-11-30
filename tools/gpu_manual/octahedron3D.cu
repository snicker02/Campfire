// octahedron3D: JWildfire's GPU code with its Java's 50 tries (tools/jwf_more/make_gpu_sdf.mjs; JWildfire's GPU code
// makes one try and assigns the point)
int sdf_hit = 0;
for (int sdf_i = 0; sdf_i < 50; sdf_i++) {
  if (sdf_hit == 0) {
    float x = (RANDFLOAT() - 0.5);    float y = (RANDFLOAT() - 0.5);    float z = (RANDFLOAT() - 0.5);        float3 p=make_float3(x,y,z);    float distance=octahedron3D_sdOctahedron(p,__octahedron3D_h);        if(distance <0.0)    { 	    __doHide = false; sdf_hit = 1;    	__px +=__octahedron3D*x;    	__py +=__octahedron3D*y;    	__pz +=__octahedron3D*z;    }
  }
}
if (sdf_hit == 0) __doHide = true;
// helpers
__device__   float  octahedron3D_sdOctahedron (float3 p, float s)    {      p = abs(p);      float m = p.x + p.y + p.z - s;   	float3 q;           if( 3.0*p.x < m )         	   q = make_float3(p.x,p.y,p.z);      else if( 3.0*p.y < m )     	  q = make_float3(p.y,p.z,p.x);      else if( 3.0*p.z < m )     	  q = make_float3(p.z,p.x,p.y);      else     	  return m*0.57735027;      float k = clamp(0.5*(q.z-q.y+s),0.0,s);       return length(make_float3(q.x,q.y-s+k,q.z-k));   }
