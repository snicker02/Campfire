// Complex-number helpers used by JWildfire's GPU variation code, from FARenderJWF/Flam4_3dKernal_TemplateJWF.cu
// (Fractal Architect Render Engine, Copyright 2008 Steven Brodhead Jr., 2011-2016 Steven Brodhead Sr., Centcom Inc.;
// JWildfire extensions Copyright 2021 Andreas Maschke, with contributions by Jesus Sosa). GNU LGPL 2.1 or later.
// tools/cuda2glsl.mjs compiles the functions below into engine/gpu/complexlib.js; the struct is written by hand there.
__device__ void Complex_Init(Complex *c, float Rp, float Ip) {
  c->re = Rp;
  c->im = Ip;
  c->save_re = 0.f;
  c->save_im = 0.f;
  c->per_fix = 0.f;  
}


	
__device__ float Complex_Mag2(Complex *c) {
    return c->re * c->re + c->im * c->im;
}
  
__device__ float Complex_MagInv(Complex *c) {
    float M2 = Complex_Mag2(c);
    return (M2 < 1e-10 ? 1.0f : 1.0f / M2);
}
  
__device__ void Complex_Recip(Complex *c) {
    float mi = Complex_MagInv(c);
    c->re = c->re * mi;
    c->im = -c->im * mi;
}

__device__ void Complex_Dec(Complex *c) {
  c->re -= 1.0f;
}

__device__ void Complex_Inc(Complex *c) {
  c->re += 1.0f;
}

__device__ void Complex_Neg(Complex *c) {
  c->re = -c->re;
  c->im = -c->im;
}
  
__device__ void Complex_Div(Complex *c, Complex *zz) {
  float r2 = c->im * zz->im + c->re * zz->re;
  float i2 = c->im * zz->re - c->re * zz->im;
  float M2 = Complex_MagInv(zz);
  c->re = r2 * M2;
  c->im = i2 * M2;
}
  
  __device__ void Complex_DivR(Complex *T,Complex *zz) {
	float r2 = zz->im * T->im + zz->re * T->re;
	float i2 = zz->im * T->re - zz->re * T->im;
	float M2 = Complex_MagInv(T);
	T->re = r2 * M2;
	T->im = i2 * M2;
} 

__device__ void Complex_Copy(Complex *c, Complex *zz) {
  c->re = zz->re;
  c->im = zz->im;
}
  
__device__ float Complex_Mag2eps(Complex *c) {
    return c->re * c->re + c->im * c->im + 1e-10;
}

__device__ float Complex_Arg(Complex *c) {
  return (c->per_fix + atan2f(c->im, c->re));
}

__device__ void Complex_Log(Complex *c) {
  Complex L_eps;
  Complex_Init(&L_eps, 0.5f * logf(Complex_Mag2eps(c)), Complex_Arg(c));
  Complex_Copy(c, &L_eps);
}

__device__ void Complex_Scale(Complex *c, float mul) {
    c->re = c->re * mul;
    c->im = c->im * mul;
}
  
__device__ void Complex_AtanH(Complex *c) {
    Complex D;
	Complex_Init(&D, c->re, c->im);
    Complex_Dec(&D);
    Complex_Neg(&D);
    Complex_Inc(c);
    Complex_Div(c, &D);
    Complex_Log(c);
    Complex_Scale(c, 0.5f);
}

__device__ void Complex_AcotH(Complex *c) {
   Complex_Recip(c);
   Complex_AtanH(c);
}

__device__ void Complex_Flip(Complex *c) {
    float r2 = c->im;
    float i2 = c->re;
    c->re = r2;
    c->im = i2;
  }
  
__device__ void Complex_Sqr(Complex *c) {
  float r2 = c->re * c->re - c->im * c->im;
  float i2 = 2.f * c->re * c->im;
  c->re = r2;
  c->im = i2;
}  

  
__device__ void Complex_Add(Complex *c, Complex *zz) {
  c->re += zz->re;
  c->im += zz->im;
}

__device__ void Complex_Sub(Complex *c, Complex *zz) {
  c->re -= zz->re;
  c->im -= zz->im;
}


__device__ void Complex_Mul(Complex *c, Complex *zz) {
   if (zz->im == 0.0) {
      Complex_Scale(c, zz->re);
      return;
   }
   float  r2 = c->re * zz->re - c->im * zz->im;
   float  i2 = c->re * zz->im + c->im * zz->re;
   c->re = r2;
   c->im = i2;
}
    
  
__device__ void Complex_One(Complex *c) {
  c->re = 1.0f;
  c->im = 0.0f;
}

__device__ void Complex_Conj(Complex *c) {
  c->im = -c->im;
}


__device__ float Complex_Radius(Complex *c) {
    return hypotf(c->re, c->im);
}

__device__ void Complex_Sqrt(Complex *c) {
  float Rad = Complex_Radius(c);
  float sb = (c->im < 0) ? -1.f : 1.f;
  c->im = sb * sqrtf(0.5f * (Rad - c->re));
  c->re = sqrtf(0.5f * (Rad + c->re));
  if (c->per_fix < 0)
    Complex_Neg(c);
}
  
  
__device__ void Complex_ToP(Complex *c, Complex *dst) {
  Complex_Init(dst, Complex_Radius(c), Complex_Arg(c));
}
  
  
__device__ void Complex_UnP(Complex *c, Complex *dst) {
  Complex_Init(dst, c->re * cosf(c->im), c->re * sinf(c->im));
}  
  
__device__ void Complex_Pow(Complex *c, float exp) {
    if (exp == 0.0f) {
      Complex_One(c);
      return;
    }
    float ex = fabsf(exp);
    if (exp < 0) {
      Complex_Recip(c);
    }
    if (ex == 0.5f) {
      Complex_Sqrt(c);
      return;
    }
    if (ex == 1.0f) {
      return;
    }
    if (ex == 2.0f) {
      Complex_Sqr(c);
      return;
    }
    // In general we need sin, cos etc
    Complex PF;
    Complex_ToP(c, &PF);
    PF.re = powf(PF.re, ex);
    PF.im = PF.im * ex;
	
	Complex PFU;	
	Complex_UnP(&PF, &PFU);	
    Complex_Copy(c, &PFU);
  }
  
 
__device__ void Complex_AsinH(Complex *c) {
  Complex D;
  Complex_Init(&D, c->re, c->im);
  Complex_Sqr(&D);
  Complex_Inc(&D);
  Complex_Pow(&D, 0.5f);
  Complex_Add(c, &D);
  Complex_Log(c);
}

__device__ void Complex_AsecH(Complex *c) {
   Complex_Recip(c);
   Complex_AsinH(c);
}

__device__ void Complex_Exp(Complex *c) {
   c->re = expf(c->re);
   Complex unp;
   Complex_UnP(c, &unp);
   Complex_Copy(c, &unp);
}

__device__ void Complex_AcosH(Complex *c) {
  Complex D;
  Complex_Init(&D, c->re, c->im);
  Complex_Sqr(&D);
  Complex_Dec(&D);
  Complex_Pow(&D, 0.5f);
  Complex_Add(c, &D);
  Complex_Log(c);
}

__device__ void Complex_AcosecH(Complex *c) {
   Complex_Recip(c);
   Complex_AcosH(c);
}

__device__ void Complex_SinH(Complex *c) {
    float rr = 0.0;
    float ri = 0.0;
    float er = 1.0;
    c->re = expf(c->re);
    er /= c->re;
    rr = 0.5 * (c->re - er);
    ri = rr + er;
    c->re = cosf(c->im) * rr;
    c->im = sinf(c->im) * ri;
}
  
__device__ void Complex_CosH(Complex *c) {
    float rr = 0.0;
    float ri = 0.0;
    float er = 1.0;
    c->re = expf(c->re);
    er /= c->re;
    rr = 0.5 * (c->re - er);
    ri = rr + er;
    c->re = cosf(c->im) * ri;
    c->im = sinf(c->im) * rr;
}

__device__ void Complex_Sin(Complex *c) {
    Complex_Flip(c);
    Complex_SinH(c);
    Complex_Flip(c);
}

__device__ void Complex_Cos(Complex *c) {
    Complex_Flip(c);
    Complex_CosH(c);
    Complex_Flip(c);
}

__device__ void Complex_Asin(Complex *c) {
    Complex_Flip(c);
    Complex_AsinH(c);
    Complex_Flip(c);
}

__device__ void Complex_Acos(Complex *c) {
    Complex_Flip(c);
    Complex_AsinH(c);
    Complex_Flip(c); 
    c->re = (M_PI_F/2.0) - (c->re);
    c->im = -(c->im); 
}

__device__ void Complex_Atan(Complex *c) { 
    Complex_Flip(c);
    Complex_AtanH(c);
    Complex_Flip(c);
} 


// Additional complex Functions

__device__ float Complex_arg (Complex z) {
    float result;
    result = atan2f(z.im, z.re);
    return result;
  }
  
__device__ float Complex_norm(Complex z) {
    double u = z.re;
    double v = z.im;
    return (u * u + v * v);
  }
  
__device__ float Complex_mag (Complex z) {
    return sqrtf(z.re*z.re + z.im*z.im);
 }
__device__ Complex Complex_plus (Complex a,Complex z) {
   Complex tmp;
   Complex_Init(&tmp, a.re+ z.re, a.im + z.im);
   return tmp;
  }
  
__device__ Complex Complex_minus (Complex a,Complex z) {
   Complex tmp;
   Complex_Init(&tmp, a.re - z.re, a.im - z.im);
   return tmp;
  }

__device__ Complex Complex_times (Complex a, float x) {
    Complex tmp;
    Complex_Init(&tmp,x*a.re,x*a.im);
	return tmp;
}

__device__ Complex Complex_times (Complex a, Complex z) {
   Complex tmp;
   Complex_Init(&tmp, a.re*z.re - a.im*z.im,a.re*z.im + a.im*z.re);
   return tmp;
}

__device__ Complex Complex_divideBy (Complex a, Complex z) {
    Complex tmp;
    float rz = Complex_mag(z);
    if(fabsf(rz) > 1.0e-12)
    {
	  Complex_Init(&tmp,(a.re * z.re + a.im * z.im)/(rz * rz),
                        (a.im * z.re - a.re * z.im)/(rz * rz));
    }	
	return tmp;
}

__device__ Complex Complex_sqrt(Complex z) {
    Complex tmp;
	float r = sqrtf(Complex_mag(z));
    float phi = Complex_arg(z)/2.0;
	Complex_Init(&tmp,r*cosf(phi),r*sinf(phi));
	return tmp;
}

__device__ Complex Complex_ln(Complex z) {
    Complex tmp;
    float rr = logf(Complex_mag(z))/logf(2.718);
    float ii = Complex_arg(z);
    Complex_Init(&tmp,rr,ii);
	return tmp;
}
  
__device__ Complex Complex_sin(Complex z) { 
    float r = sinf(z.re) * coshf(z.im);
    float i = cosf(z.re) * sinhf(z.im);
	Complex tmp;
	Complex_Init(&tmp,r,i);
    return tmp;
  }

__device__ Complex Complex_asinh(Complex zz)  {
    Complex i,z;
	Complex_Init(&i,1.0,0.0);
	z = Complex_plus(i,Complex_times(zz,zz));
    z = Complex_sqrt(z);
    z = Complex_plus(zz,z);
    z = Complex_ln(z);
    return z;
}

__device__ Complex Complex_asin(Complex z) {
    Complex j,zz;
	Complex_Init(&j,0.0, 1.0);
	Complex one;
	Complex_Init(&one,1.0,0.0);
	zz = Complex_minus(one , Complex_times(z,z));
    zz = Complex_sqrt(zz);
    zz = Complex_plus(zz,Complex_times(j,z));
    zz = Complex_times(Complex_times(j,Complex_ln(zz)), -1.0);
    return zz;
  }

__device__ Complex Complex_acos(Complex z) {
      Complex i,j,zz;
	  Complex_Init(&i,1.0,0.0);
	  Complex_Init(&j,0.0,1.0);
	  zz=Complex_minus(Complex_times(z,z),i);
      zz = Complex_sqrt(zz);
      zz = Complex_plus(z,zz);
      zz = Complex_times(Complex_times(j,Complex_ln(zz)),-1.0);
      return zz;
}

__device__ Complex Complex_tan(Complex z) {
    Complex tmp;
    float nenner = cosf(2.*z.re) + coshf(2*z.im);
    float r = sinf(2.*z.re) / nenner;
    float i = sinhf(2.*z.im) / nenner;
	Complex_Init(&tmp,r,i);
    return tmp;;
}


  
