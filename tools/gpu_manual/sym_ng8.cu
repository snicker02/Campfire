// sym_ng8: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: {"sepx":0.45,"sepy":-0.35,"skewx":0.45,"skewy":-0.35}
float x,y;float Tx_0_a = 1.0; float Tx_0_b = 0.0; float Tx_0_c = 0.0; float Tx_0_d = 0.0; float Tx_0_e = -1.0; float Tx_0_f = 0.0;
float Tx_1_a = -1.0; float Tx_1_b = 0.0; float Tx_1_c = 0.0; float Tx_1_d = 0.0; float Tx_1_e = 1.0; float Tx_1_f = 0.0;
float Tx_2_a = -1.0; float Tx_2_b = 0.0; float Tx_2_c = 0.0; float Tx_2_d = 0.0; float Tx_2_e = -1.0; float Tx_2_f = 0.0;
float Tx_3_a = 1.0; float Tx_3_b = 0.0; float Tx_3_c = 0.0; float Tx_3_d = 0.0; float Tx_3_e = 1.0; float Tx_3_f = 0.0;
float Tx_4_a = 1.0; float Tx_4_b = 0.0; float Tx_4_c = 0.0; float Tx_4_d = 0.0; float Tx_4_e = -1.0; float Tx_4_f = 0.0;
float Tx_5_a = -1.0; float Tx_5_b = 0.0; float Tx_5_c = 0.0; float Tx_5_d = 0.0; float Tx_5_e = 1.0; float Tx_5_f = 0.0;
float Tx_6_a = -1.0; float Tx_6_b = 0.0; float Tx_6_c = 0.0; float Tx_6_d = 0.0; float Tx_6_e = -1.0; float Tx_6_f = 0.0;
float Tx_7_a = 1.0; float Tx_7_b = 0.0; float Tx_7_c = 0.0; float Tx_7_d = 0.0; float Tx_7_e = 1.0; float Tx_7_f = -0.0;
 Tx_0_c =  -1-__sym_ng8_sepx/2.0 -  __sym_ng8_skewx/2.0; Tx_0_f =   -__sym_ng8_sepy/2.0 -__sym_ng8_skewy/2.0; Tx_1_c =    1 + __sym_ng8_sepx/2.-  __sym_ng8_skewx/2.0; Tx_1_f =  __sym_ng8_sepy/2.0-__sym_ng8_skewy/2.0; Tx_2_c =  1. + __sym_ng8_sepx/2.0-  __sym_ng8_skewx/2.0; Tx_2_f =  -__sym_ng8_sepy/2.0-__sym_ng8_skewy/2.0; Tx_3_c =   -1.0 -__sym_ng8_sepx/2.0-  __sym_ng8_skewx/2.0; Tx_3_f =   __sym_ng8_sepy/2.0-__sym_ng8_skewy/2.0; Tx_4_c =  -1-__sym_ng8_sepx/2.0 +  __sym_ng8_skewx/2.0; Tx_4_f =   -__sym_ng8_sepy/2.0  +  __sym_ng8_skewy/2.0; Tx_5_c =   1 + __sym_ng8_sepx/2. + __sym_ng8_skewx/2.0; Tx_5_f =  __sym_ng8_sepy/2.0    + __sym_ng8_skewy/2.0; Tx_6_c =  1. + __sym_ng8_sepx/2.0 +__sym_ng8_skewx/2.0; Tx_6_f =  -__sym_ng8_sepy/2.0  + __sym_ng8_skewy/2.0; Tx_7_c =   -1.0 -__sym_ng8_sepx/2.0 + __sym_ng8_skewx/2.0; Tx_7_f =   __sym_ng8_sepy/2.0 + __sym_ng8_skewy/2.0;     x= __x;  y =__y;           float2 z =make_float2(x,y);  int index = (int)(8.0 * RANDFLOAT());
float sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;
if (index == 0) { sym_a = Tx_0_a; sym_b = Tx_0_b; sym_c = Tx_0_c; sym_d = Tx_0_d; sym_e = Tx_0_e; sym_f = Tx_0_f; }
else if (index == 1) { sym_a = Tx_1_a; sym_b = Tx_1_b; sym_c = Tx_1_c; sym_d = Tx_1_d; sym_e = Tx_1_e; sym_f = Tx_1_f; }
else if (index == 2) { sym_a = Tx_2_a; sym_b = Tx_2_b; sym_c = Tx_2_c; sym_d = Tx_2_d; sym_e = Tx_2_e; sym_f = Tx_2_f; }
else if (index == 3) { sym_a = Tx_3_a; sym_b = Tx_3_b; sym_c = Tx_3_c; sym_d = Tx_3_d; sym_e = Tx_3_e; sym_f = Tx_3_f; }
else if (index == 4) { sym_a = Tx_4_a; sym_b = Tx_4_b; sym_c = Tx_4_c; sym_d = Tx_4_d; sym_e = Tx_4_e; sym_f = Tx_4_f; }
else if (index == 5) { sym_a = Tx_5_a; sym_b = Tx_5_b; sym_c = Tx_5_c; sym_d = Tx_5_d; sym_e = Tx_5_e; sym_f = Tx_5_f; }
else if (index == 6) { sym_a = Tx_6_a; sym_b = Tx_6_b; sym_c = Tx_6_c; sym_d = Tx_6_d; sym_e = Tx_6_e; sym_f = Tx_6_f; }
else { sym_a = Tx_7_a; sym_b = Tx_7_b; sym_c = Tx_7_c; sym_d = Tx_7_d; sym_e = Tx_7_e; sym_f = Tx_7_f; }
  float2 f = make_float2(sym_a * z.x + sym_b * z.y + sym_c, sym_d * z.x + sym_e * z.y + sym_f);  __px += __sym_ng8* (f.x);  __py += __sym_ng8 * (f.y);
