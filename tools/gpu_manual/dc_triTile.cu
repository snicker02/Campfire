// dc_triTile (DCTriTileFunc.java, after eralex61's FiveFold): picks a random tile of a substitution tiling (five-fold,
// trihex, equithirds, orthogonal, pinwheel, golden) by dividing a start triangle itt (+ depth) times, then a random
// point of it; colour from the tile path. Translated mechanically from the Java (the triangle class as two
// float4: type col x1 y1 / x2 y2 x3 y3). Its blur's exact equality tests of vertices (a vertical edge, a
// degenerate triangle) allow float rounding (1e-5): vertices equal in double come out a few ulps apart in float. The start triangle and alfa come from init() on the CPU: the variation's
// table (engine/gpu/gputables.js: type col x1 y1 x2 y2 x3 y3, alfa).
// table
// loose: about 1 point in 30 takes the other side of an ill-conditioned test in the pinwheel tiling (a nearly vertical
// edge: the slope through x2 - x1 ~ 0), where float and double disagree
// set: {"type":1,"t":1,"col1":0.3,"col2":0.7,"on":0,"itt":4,"eq":1,"depth":2,"on1":1,"itt1":3,"eq1":2,"depth1":1,"on2":0,"itt2":2,"eq2":1,"depth2":3}
// set: {"type":2,"t":2,"col1":0.2,"col2":0.6,"on":1,"itt":3,"eq":2,"depth":1,"on1":0,"itt1":2,"eq1":1,"depth1":2,"on2":1,"itt2":4,"eq2":2,"depth2":0}
// set: {"type":3,"t":1,"col1":0.45,"col2":0.9,"on":0,"itt":5,"eq":2,"depth":3,"on1":0,"itt1":1,"eq1":1,"depth1":0,"on2":1,"itt2":3,"eq2":1,"depth2":2}
// set: {"type":4,"t":2,"col1":0.1,"col2":0.55,"on":1,"itt":2,"eq":1,"depth":2,"on1":1,"itt1":4,"eq1":2,"depth1":3,"on2":0,"itt2":1,"eq2":2,"depth2":1}
// set: {"type":5,"t":1,"col1":0.35,"col2":0.8,"on":0,"itt":3,"eq":2,"depth":1,"on1":0,"itt1":3,"eq1":1,"depth1":2,"on2":1,"itt2":2,"eq2":1,"depth2":3}
// set: {"type":6,"t":2,"col1":0.25,"col2":0.65,"on":1,"itt":4,"eq":1,"depth":0,"on1":1,"itt1":2,"eq1":2,"depth1":1,"on2":0,"itt2":3,"eq2":2,"depth2":2}
int tiling = (int)__dc_triTile_type;
float col1 = __dc_triTile_col1, col2 = __dc_triTile_col2, alfa = TABLE(8);
float4 oa = make_float4(TABLE(0), TABLE(1), TABLE(2), TABLE(3)), ob = make_float4(TABLE(4), TABLE(5), TABLE(6), TABLE(7));
float4 t1a = oa, t1b = ob, t2a = oa, t2b = ob;
t1a.y = 0.25; t2a.y = 0.0;
int itt = (int)__dc_triTile_itt, depth = (int)__dc_triTile_depth, eq = (int)__dc_triTile_eq, on = (int)__dc_triTile_on;
int n = itt, k = 1;
for (int g = 0; g < 4096 && n > 0; g++) {
  dct_devis(tiling, t1a, t1b, &t2a, &t2b, col1, col2, alfa);
  t1a = t2a; t1b = t2b;
  if (on == 0) { if ((k == itt) && ((int)t1a.x != eq)) n = n + depth; }
  else { if ((k >= itt) && (k < itt + depth) && ((int)t1a.x != eq)) n = n + 1; }
  n = n - 1; k = k + 1;
}
int m = 0;
int tt = (int)t1a.x;
if (tt == 1 || tt == 2) {
  int ittS = tt == 1 ? (int)__dc_triTile_itt1 : (int)__dc_triTile_itt2;
  int onS = tt == 1 ? (int)__dc_triTile_on1 : (int)__dc_triTile_on2;
  int eqS = tt == 1 ? (int)__dc_triTile_eq1 : (int)__dc_triTile_eq2;
  int dS = tt == 1 ? (int)__dc_triTile_depth1 : (int)__dc_triTile_depth2;
  n = ittS; k = 1;
  for (int g = 0; g < 4096 && n > 0; g++) {
    dct_devis(tiling, t1a, t1b, &t2a, &t2b, col1, col2, alfa);
    t1a = t2a; t1b = t2b;
    m = 2 * m + (int)t2a.x - 1;
    if (onS == 0) { if ((k == ittS) && ((int)t1a.x != eqS)) n = n + dS; }
    else { if ((k >= ittS) && (k < ittS + dS) && ((int)t1a.x != eqS)) n = n + 1; }
    n = n - 1; k = k + 1;
  }
  t1a.y = dct_noise(m + (tt == 1 ? 43 : 31));
}
float2 q = dct_blur(t2a, t2b);
__px += __dc_triTile * q.x;
__py += __dc_triTile * q.y;
__pal = fmodf(t1a.y + t2a.y, 1.0);
// helpers
__device__ float dct_noise(int x) {
  int n = x;
  n = (n << 13) ^ n;
  return (float)((n * (n * n * 15731 + 789221) + 1376312589) & 2147483647) / 2147483647.0;
}
__device__ void dct_fiveFoldDevis(float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
    
    
    float x4, y4, x5, y5;
    float w;

    switch (((int)ia.x)) {
      case 1:
        x4 = ib.x + alfa * (ib.z - ib.x);
        y4 = ib.y + alfa * (ib.w - ib.y);

        w = RANDFLOAT();

        if (w < alfa * alfa) {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = ib.z;
          oa->w = ib.w;
          ob->x = ia.z;
          ob->y = ia.w;
          ob->z = x4;
          ob->w = y4;
        } else {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.x;
          oa->w = ib.y;
          ob->x = x4;
          ob->y = y4;
          ob->z = ia.z;
          ob->w = ia.w;
        }
        break;
      case 2:
        x4 = ib.z + alfa * (ia.z - ib.z);
        y4 = ib.w + alfa * (ia.w - ib.w);
        x5 = ib.z + alfa * (ib.x - ib.z);
        y5 = ib.w + alfa * (ib.y - ib.w);

        w = RANDFLOAT();

        if (w < alfa * alfa) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.x;
          oa->w = ib.y;
          ob->x = x4;
          ob->y = y4;
          ob->z = ia.z;
          ob->w = ia.w;
        } else if (w < 2 * alfa * alfa) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.z;
          oa->w = ib.w;
          ob->x = x5;
          ob->y = y5;
          ob->z = x4;
          ob->w = y4;
        } else {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = ib.x;
          oa->w = ib.y;
          ob->x = x4;
          ob->y = y4;
          ob->z = x5;
          ob->w = y5;
        }
        break;
    }
  }
__device__ void dct_trihexDevis(float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
    
    float x4, y4, x5, y5, x6, y6;
    float w;

    x4 = (ia.z + ib.z) / 2;
    y4 = (ia.w + ib.w) / 2;
    x5 = (ib.x + ib.z) / 2;
    y5 = (ib.y + ib.w) / 2;
    x6 = (ia.z + x5) / 2;
    y6 = (ia.w + y5) / 2;

    w = RANDFLOAT();
    if (w < 0.25) {
      oa->x = (float)(((int)ia.x));
      oa->y = ((int)ia.x) == 1 ? col1 : col2;
      oa->z = x4;
      oa->w = y4;
      ob->x = x5;
      ob->y = y5;
      ob->z = ib.z;
      ob->w = ib.w;
    } else if (w < 0.5) {
      oa->x = (float)(3 - ((int)ia.x));
      oa->y = ((int)ia.x) == 1 ? col2 : col1;
      oa->z = x4;
      oa->w = y4;
      ob->x = x5;
      ob->y = y5;
      ob->z = ia.z;
      ob->w = ia.w;
    } else if (w < 0.75) {
      oa->x = (float)(3 - ((int)ia.x));
      oa->y = ((int)ia.x) == 1 ? col2 : col1;
      oa->z = x6;
      oa->w = y6;
      ob->x = x5;
      ob->y = y5;
      ob->z = ib.x;
      ob->w = ib.y;
    } else {
      oa->x = (float)(((int)ia.x));
      oa->y = ((int)ia.x) == 1 ? col1 : col2;
      oa->z = x6;
      oa->w = y6;
      ob->x = ia.z;
      ob->y = ia.w;
      ob->z = ib.x;
      ob->w = ib.y;
    }

  }
__device__ void dct_equiThirdsDevis(float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
    
    float x4, y4, x5, y5;
    float w;

    switch (((int)ia.x)) {
      case 1:
        x4 = ia.z + 0.5 * (ib.z - ia.z);
        y4 = ia.w + 0.5 * (ib.w - ia.w);
        x5 = x4 + alfa * (ib.x - x4);
        y5 = y4 + alfa * (ib.y - y4);

        w = RANDFLOAT();

        if (w < alfa) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.x;
          oa->w = ib.y;
          ob->x = x5;
          ob->y = y5;
          ob->z = ia.z;
          ob->w = ia.w;
        } else if (w < 2 * alfa) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.z;
          oa->w = ib.w;
          ob->x = x5;
          ob->y = y5;
          ob->z = ib.x;
          ob->w = ib.y;
        } else {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ia.z;
          oa->w = ia.w;
          ob->x = x5;
          ob->y = y5;
          ob->z = ib.z;
          ob->w = ib.w;
        }
        break;
      case 2:
        x4 = ia.z + alfa * (ib.z - ia.z);
        y4 = ia.w + alfa * (ib.w - ia.w);
        x5 = ib.z + alfa * (ia.z - ib.z);
        y5 = ib.w + alfa * (ia.w - ib.w);

        w = RANDFLOAT();

        if (w < alfa) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.x;
          oa->w = ib.y;
          ob->x = x4;
          ob->y = y4;
          ob->z = ia.z;
          ob->w = ia.w;
        } else if (w < 2 * alfa) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.z;
          oa->w = ib.w;
          ob->x = x5;
          ob->y = y5;
          ob->z = ib.x;
          ob->w = ib.y;
        } else {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = x4;
          oa->w = y4;
          ob->x = ib.x;
          ob->y = ib.y;
          ob->z = x5;
          ob->w = y5;
        }
        break;
    }
  }
__device__ void dct_ortDevis(float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
    
    float x4, y4, x5, y5, x6, y6;
    float w;

    x4 = ib.x + alfa * (ia.z - ib.x);
    y4 = ib.y + alfa * (ia.w - ib.y);
    x5 = ia.z + alfa * (ib.x - ia.z);
    y5 = ia.w + alfa * (ib.y - ia.w);
    x6 = ib.x + alfa * (ib.z - ib.x);
    y6 = ib.y + alfa * (ib.w - ib.y);

    w = RANDFLOAT();
    if (w < 0.3) {
      oa->x = (float)(2);
      oa->y = col2;
      oa->z = x4;
      oa->w = y4;
      ob->x = ib.x;
      ob->y = ib.y;
      ob->z = x6;
      ob->w = y6;
    } else if (w < 0.63) {
      oa->x = (float)(3 - ((int)ia.x));
      oa->y = ((int)ia.x) == 1 ? col2 : col1;
      oa->z = x6;
      oa->w = y6;
      ob->x = ia.z;
      ob->y = ia.w;
      ob->z = x5;
      ob->w = y5;
    } else {
      oa->x = (float)(1);
      oa->y = col1;
      oa->z = ib.z;
      oa->w = ib.w;
      ob->x = ia.z;
      ob->y = ia.w;
      ob->z = x6;
      ob->w = y6;
    }

  }
__device__ void dct_pinwheelDevis(float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
    
    float x4, y4, x5, y5, x6, y6, x7, y7;
    int w;

    switch (((int)ia.x)) {
      case 1:
        x4 = ib.x + 0.2 * (ib.z - ib.x);
        y4 = ib.y + 0.2 * (ib.w - ib.y);
        x5 = ib.x + 0.6 * (ib.z - ib.x);
        y5 = ib.y + 0.6 * (ib.w - ib.y);
        x6 = ia.z + 0.5 * (ib.z - ia.z);
        y6 = ia.w + 0.5 * (ib.w - ia.w);
        x7 = ia.z + 0.5 * (x4 - ia.z);
        y7 = ia.w + 0.5 * (y4 - ia.w);

        w = (int) (RANDFLOAT() * 5);
        switch (w) {
          case 0:
            oa->x = (float)(2);
            oa->y = col2;
            oa->z = x4;
            oa->w = y4;
            ob->x = ia.z;
            ob->y = ia.w;
            ob->z = ib.x;
            ob->w = ib.y;
            break;
          case 1:
            oa->x = (float)(2);
            oa->y = col2;
            oa->z = x7;
            oa->w = y7;
            ob->x = x6;
            ob->y = y6;
            ob->z = ia.z;
            ob->w = ia.w;
            break;
          case 2:
            oa->x = (float)(1);
            oa->y = col1;
            oa->z = x7;
            oa->w = y7;
            ob->x = x4;
            ob->y = y4;
            ob->z = x6;
            ob->w = y6;
            break;
          case 3:
            oa->x = (float)(1);
            oa->y = col1;
            oa->z = x5;
            oa->w = y5;
            ob->x = x6;
            ob->y = y6;
            ob->z = x4;
            ob->w = y4;
            break;
          case 4:
            oa->x = (float)(2);
            oa->y = col2;
            oa->z = x5;
            oa->w = y5;
            ob->x = ib.z;
            ob->y = ib.w;
            ob->z = x6;
            ob->w = y6;
            break;
        }
        break;
      case 2:
        x4 = ib.z + 0.2 * (ib.x - ib.z);
        y4 = ib.w + 0.2 * (ib.y - ib.w);
        x5 = ib.z + 0.6 * (ib.x - ib.z);
        y5 = ib.w + 0.6 * (ib.y - ib.w);
        x6 = ia.z + 0.5 * (ib.x - ia.z);
        y6 = ia.w + 0.5 * (ib.y - ia.w);
        x7 = ia.z + 0.5 * (x4 - ia.z);
        y7 = ia.w + 0.5 * (y4 - ia.w);

        w = (int) (RANDFLOAT() * 5);
        switch (w) {
          case 0:
            oa->x = (float)(1);
            oa->y = col1;
            oa->z = x4;
            oa->w = y4;
            ob->x = ib.z;
            ob->y = ib.w;
            ob->z = ia.z;
            ob->w = ia.w;
            break;
          case 1:
            oa->x = (float)(1);
            oa->y = col1;
            oa->z = x7;
            oa->w = y7;
            ob->x = ia.z;
            ob->y = ia.w;
            ob->z = x6;
            ob->w = y6;
            break;
          case 2:
            oa->x = (float)(2);
            oa->y = col2;
            oa->z = x7;
            oa->w = y7;
            ob->x = x6;
            ob->y = y6;
            ob->z = x4;
            ob->w = y4;
            break;
          case 3:
            oa->x = (float)(2);
            oa->y = col2;
            oa->z = x5;
            oa->w = y5;
            ob->x = x4;
            ob->y = y4;
            ob->z = x6;
            ob->w = y6;
            break;
          case 4:
            oa->x = (float)(1);
            oa->y = col1;
            oa->z = x5;
            oa->w = y5;
            ob->x = x6;
            ob->y = y6;
            ob->z = ib.x;
            ob->w = ib.y;
            break;
        }
        break;
    }
  }
__device__ void dct_goldDevis(float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
    
    float x4, y4, x5, y5, x6, y6, x7, y7, x8, y8, x9, y9, x10, y10;
    float w;

    switch (((int)ia.x)) {
      case 1:
        x4 = ia.z + alfa * (ib.x - ia.z);
        y4 = ia.w + alfa * (ib.y - ia.w);
        x5 = ib.x + alfa * (ia.z - ib.x);
        y5 = ib.y + alfa * (ia.w - ib.y);
        x6 = ib.z + alfa * (ib.x - ib.z);
        y6 = ib.w + alfa * (ib.y - ib.w);
        x7 = ia.z + alfa * (ib.z - ia.z);
        y7 = ia.w + alfa * (ib.w - ia.w);

        w = RANDFLOAT();
        if (w < 0.146) {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = ia.z;
          oa->w = ia.w;
          ob->x = x4;
          ob->y = y4;
          ob->z = x7;
          ob->w = y7;
        } else if (w < 0.382) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x4;
          oa->w = y4;
          ob->x = x7;
          ob->y = y7;
          ob->z = x6;
          ob->w = y6;
        } else if (w < 0.618) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = ib.z;
          oa->w = ib.w;
          ob->x = x6;
          ob->y = y6;
          ob->z = x7;
          ob->w = y7;
        } else if (w < 0.764) {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = x4;
          oa->w = y4;
          ob->x = x6;
          ob->y = y6;
          ob->z = x5;
          ob->w = y5;
        } else {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x5;
          oa->w = y5;
          ob->x = x6;
          ob->y = y6;
          ob->z = ib.x;
          ob->w = ib.y;
        }
        break;
      case 2:
        x4 = ib.x + alfa * (ia.z - ib.x);
        y4 = ib.y + alfa * (ia.w - ib.y);
        x5 = ib.x + alfa * (ib.z - ib.x);
        y5 = ib.y + alfa * (ib.w - ib.y);
        x6 = ib.z + alfa * (ib.x - ib.z);
        y6 = ib.w + alfa * (ib.y - ib.w);
        x7 = ia.z + alfa * (ib.z - ia.z);
        y7 = ia.w + alfa * (ib.w - ia.w);
        x8 = ib.z + alfa * (ia.z - ib.z);
        y8 = ib.w + alfa * (ia.w - ib.w);
        x9 = x4 + alfa * (x7 - x4);
        y9 = y4 + alfa * (y7 - y4);
        x10 = x7 + alfa * (x4 - x7);
        y10 = y7 + alfa * (y4 - y7);

        w = RANDFLOAT();
        if (w < 0.146) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x4;
          oa->w = y4;
          ob->x = ib.x;
          ob->y = ib.y;
          ob->z = x5;
          ob->w = y5;
        } else if (w < 0.236) {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = x4;
          oa->w = y4;
          ob->x = x5;
          ob->y = y5;
          ob->z = x9;
          ob->w = y9;
        } else if (w < 0.382) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x10;
          oa->w = y10;
          ob->x = ia.z;
          ob->y = ia.w;
          ob->z = x4;
          ob->w = y4;
        } else if (w < 0.472) {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = x7;
          oa->w = y7;
          ob->x = ia.z;
          ob->y = ia.w;
          ob->z = x10;
          ob->w = y10;
        } else if (w < 0.618) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x9;
          oa->w = y9;
          ob->x = x5;
          ob->y = y5;
          ob->z = x7;
          ob->w = y7;
        } else if (w < 0.764) {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x6;
          oa->w = y6;
          ob->x = x5;
          ob->y = y5;
          ob->z = x7;
          ob->w = y7;
        } else if (w < 0.854) {
          oa->x = (float)(1);
          oa->y = col1;
          oa->z = x7;
          oa->w = y7;
          ob->x = x6;
          ob->y = y6;
          ob->z = x8;
          ob->w = y8;
        } else {
          oa->x = (float)(2);
          oa->y = col2;
          oa->z = x8;
          oa->w = y8;
          ob->x = x6;
          ob->y = y6;
          ob->z = ib.z;
          ob->w = ib.w;
        }
        break;
    }
  }
__device__ bool dct_eq(float a, float b) { return fabsf(a - b) <= 1.0e-5 * fmaxf(1.0, fmaxf(fabsf(a), fabsf(b))); }
__device__ float2 dct_blur(float4 ta, float4 tb) {
      float u = 0.0, v = 0.0, v1 = 0.0, v2 = 0.0, w = 0.0, x = 0.0, x0 = 0.0, x1 = 0.0, x2 = 0.0, x3 = 0.0, x4 = 0.0, x5 = 0.0, x6 = 0.0, y = 0.0, y0 = 0.0, y1 = 0.0, y2 = 0.0, y3 = 0.0, y4 = 0.0, y5 = 0.0, y6 = 0.0;

      if (ta.z <= tb.x && ta.z <= tb.z) {
        if (tb.x <= tb.z) {
          x1 = ta.z;
          y1 = ta.w;
          x2 = tb.x;
          y2 = tb.y;
          x3 = tb.z;
          y3 = tb.w;
        } else {
          x1 = ta.z;
          y1 = ta.w;
          x2 = tb.z;
          y2 = tb.w;
          x3 = tb.x;
          y3 = tb.y;
        }
      } else if (tb.x <= ta.z && tb.x <= tb.z) {
        if (ta.z <= tb.z) {
          x1 = tb.x;
          y1 = tb.y;
          x2 = ta.z;
          y2 = ta.w;
          x3 = tb.z;
          y3 = tb.w;
        } else {
          x1 = tb.x;
          y1 = tb.y;
          x2 = tb.z;
          y2 = tb.w;
          x3 = ta.z;
          y3 = ta.w;
        }
      } else {
        if (ta.z <= tb.x) {
          x1 = tb.z;
          y1 = tb.w;
          x2 = ta.z;
          y2 = ta.w;
          x3 = tb.x;
          y3 = tb.y;
        } else {
          x1 = tb.z;
          y1 = tb.w;
          x2 = tb.x;
          y2 = tb.y;
          x3 = ta.z;
          y3 = ta.w;
        }
      }

      float r1 = RANDFLOAT(), r2 = RANDFLOAT();

      if (dct_eq(x1, x2) && dct_eq(x2, x3)) {
        u = x1;
        if (y1 <= y2 && y1 <= y3) {
          v1 = y1;
          v2 = (y3 > y2) ? y2 : y3;
        } else if (y2 <= y1 && y2 <= y3) {
          v1 = y2;
          v2 = (y3 > y1) ? y1 : y3;
        } else {
          v1 = y3;
          v2 = (y2 > y1) ? y1 : y2;
        }
        v = v1 + r1 * (v2 - v1);
      } else if (dct_eq(x1, x2)) {
        x4 = (x1 + x3) / 2;
        y4 = (y1 + y3) / 2;
        x5 = x3 + x2 - x4;
        y5 = y3 + y2 - y4;
        x6 = x1 + x2 - x4;
        y6 = y1 + y2 - y4;

        x = x3 + r1 * (x4 - x3);
        y = y3 + r1 * (y4 - y3);
        x0 = x5 + r1 * (x2 - x5);
        y0 = y5 + r1 * (y2 - y5);
        u = x + r2 * (x0 - x);
        v = y + r2 * (y0 - y);
        w = y3 + (y2 - y3) / (x2 - x3) * (u - x3);

        if (y2 > y3 + (y3 - y1) / (x3 - x1) * (x2 - x3)) {
          if (v > w) {
            x = x4 + r1 * (x1 - x4);
            y = y4 + r1 * (y1 - y4);
            x0 = x2 + r1 * (x6 - x2);
            y0 = y2 + r1 * (y6 - y2);
            u = x0 + r2 * (x - x0);
            v = y0 + r2 * (y - y0);
          }
        } else {
          if (v < w) {
            x = x4 + r1 * (x1 - x4);
            y = y4 + r1 * (y1 - y4);
            x0 = x2 + r1 * (x6 - x2);
            y0 = y2 + r1 * (y6 - y2);
            u = x0 + r2 * (x - x0);
            v = y0 + r2 * (y - y0);
          }
        }
      } else {
        x4 = (x1 + x3) / 2;
        y4 = (y1 + y3) / 2;
        x5 = x1 + x2 - x4;
        y5 = y1 + y2 - y4;
        x6 = x3 + x2 - x4;
        y6 = y3 + y2 - y4;

        x = x1 + r1 * (x4 - x1);
        y = y1 + r1 * (y4 - y1);
        x0 = x5 + r1 * (x2 - x5);
        y0 = y5 + r1 * (y2 - y5);
        u = x + r2 * (x0 - x);
        v = y + r2 * (y0 - y);
        w = y1 + (y2 - y1) / (x2 - x1) * (u - x1);

        if (y2 > y1 + (y3 - y1) / (x3 - x1) * (x2 - x1)) {
          if (v > w) {
            x = x4 + r1 * (x3 - x4);
            y = y4 + r1 * (y3 - y4);
            x0 = x2 + r1 * (x6 - x2);
            y0 = y2 + r1 * (y6 - y2);
            u = x0 + r2 * (x - x0);
            v = y0 + r2 * (y - y0);
          }
        } else {
          if (v < w) {
            x = x4 + r1 * (x3 - x4);
            y = y4 + r1 * (y3 - y4);
            x0 = x2 + r1 * (x6 - x2);
            y0 = y2 + r1 * (y6 - y2);
            u = x0 + r2 * (x - x0);
            v = y0 + r2 * (y - y0);
          }
        }
      }

      if (dct_eq(x1, x2) && dct_eq(y1, y2)) {
        u = x1 + r1 * (x3 - x1);
        v = y1 + r1 * (y3 - y1);
      }
      if (dct_eq(x1, x3) && dct_eq(y1, y3)) {
        u = x1 + r1 * (x2 - x1);
        v = y1 + r1 * (y2 - y1);
      }
      if (dct_eq(x2, x3) && dct_eq(y2, y3)) {
        u = x1 + r1 * (x2 - x1);
        v = y1 + r1 * (y2 - y1);
      }

      
      
      return make_float2(u, v);
    }
__device__ void dct_devis(int tiling, float4 ia, float4 ib, float4 *oa, float4 *ob, float col1, float col2, float alfa) {
  if (tiling == 1) dct_fiveFoldDevis(ia, ib, oa, ob, col1, col2, alfa);
  else if (tiling == 2) dct_trihexDevis(ia, ib, oa, ob, col1, col2, alfa);
  else if (tiling == 3) dct_equiThirdsDevis(ia, ib, oa, ob, col1, col2, alfa);
  else if (tiling == 4) dct_ortDevis(ia, ib, oa, ob, col1, col2, alfa);
  else if (tiling == 5) dct_pinwheelDevis(ia, ib, oa, ob, col1, col2, alfa);
  else if (tiling == 6) dct_goldDevis(ia, ib, oa, ob, col1, col2, alfa);
}
