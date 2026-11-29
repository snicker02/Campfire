// pre_affine3D: written for Campfire from AbstractAffine3DFunc.java / PreAffine3DFunc.java
float xa = __pre_affine3D_rotateX * M_PI / 180.0, ya = __pre_affine3D_rotateY * M_PI / 180.0, za = __pre_affine3D_rotateZ * M_PI / 180.0;
float sX = sinf(xa), cX = cosf(xa), sY = sinf(ya), cY = cosf(ya), sZ = sinf(za), cZ = cosf(za);
float inX = __x, inY = __y, inZ = __z;
float scX = __pre_affine3D_scaleX, scY = __pre_affine3D_scaleY, scZ = __pre_affine3D_scaleZ;
float ax, ay, az;
if (fabsf(__pre_affine3D_shearXY) > EPSILON || fabsf(__pre_affine3D_shearXZ) > EPSILON || fabsf(__pre_affine3D_shearYX) > EPSILON || fabsf(__pre_affine3D_shearYZ) > EPSILON || fabsf(__pre_affine3D_shearZX) > EPSILON || fabsf(__pre_affine3D_shearZY) > EPSILON) {
  float u = __pre_affine3D_shearXY * scY * inY + __pre_affine3D_shearXZ * scZ * inZ + scX * inX;
  float w = __pre_affine3D_shearYX * scX * inX + __pre_affine3D_shearYZ * scZ * inZ + scY * inY;
  float q = __pre_affine3D_shearZX * scX * inX + __pre_affine3D_shearZY * scY * inY + scZ * inZ;
  ax = __pre_affine3D * (cZ * (cY * u + sY * (sX * w + cX * q)) - sZ * (cX * w - sX * q) + __pre_affine3D_translateX);
  ay = __pre_affine3D * (sZ * (cY * u + sY * (sX * w + cX * q)) + cZ * (cX * w - sX * q) + __pre_affine3D_translateY);
  az = __pre_affine3D * (-sY * u + cY * (sX * w + cX * q) + __pre_affine3D_translateZ);
} else {
  ax = __pre_affine3D * (cZ * (cY * scX * inX + sY * (cX * scZ * inZ + sX * scY * inY)) - sZ * (cX * scY * inY - sX * scZ * inZ) + __pre_affine3D_translateX);
  ay = __pre_affine3D * (sZ * (cY * scX * inX + sY * (cX * scZ * inZ + sX * scY * inY)) + cZ * (cX * scY * inY - sX * scZ * inZ) + __pre_affine3D_translateY);
  az = __pre_affine3D * (-sY * scX * inX + cY * (cX * scZ * inZ + sX * scY * inY) + __pre_affine3D_translateZ);
}
__x = ax; __y = ay; __z = az;
