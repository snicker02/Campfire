// sym_ng15: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: {"radius":0.45,"stepx":-0.35,"stepy":0.45}
float x,y;  float spacex=sqrtf(__sym_ng15_radius*__sym_ng15_radius/2.0);  float spacey=spacex;  float sx=__sym_ng15_stepx/2.0;  float sy=__sym_ng15_stepy/2.0;float Tx_0_a = 0.0; float Tx_0_b = 1.0; float Tx_0_c = 0.0; float Tx_0_d = -1.00; float Tx_0_e = 0.000; float Tx_0_f = 0.0;
float Tx_1_a = 0.0; float Tx_1_b = -1.0; float Tx_1_c = 0.0; float Tx_1_d = -1.00; float Tx_1_e = 0.000; float Tx_1_f = 0.0;
float Tx_2_a = 0.866; float Tx_2_b = -0.50; float Tx_2_c = 0.0; float Tx_2_d = 0.50; float Tx_2_e = 0.866; float Tx_2_f = 0.0;
float Tx_3_a = 0.866; float Tx_3_b = 0.50; float Tx_3_c = -0.0; float Tx_3_d = 0.50; float Tx_3_e = -0.866; float Tx_3_f = 0.0;
float Tx_4_a = -0.866; float Tx_4_b = -0.50; float Tx_4_c = -0.0; float Tx_4_d = 0.50; float Tx_4_e = -0.866; float Tx_4_f = 0.0;
float Tx_5_a = -0.866; float Tx_5_b = 0.50; float Tx_5_c = -0.0; float Tx_5_d = 0.50; float Tx_5_e = 0.866; float Tx_5_f = 0.0;
float Tx_6_a = 0.0; float Tx_6_b = 1.0; float Tx_6_c = 0.0; float Tx_6_d = -1.00; float Tx_6_e = 0.000; float Tx_6_f = 0.0;
float Tx_7_a = 0.0; float Tx_7_b = -1.0; float Tx_7_c = 0.0; float Tx_7_d = -1.00; float Tx_7_e = 0.000; float Tx_7_f = 0.0;
float Tx_8_a = 0.866; float Tx_8_b = -0.50; float Tx_8_c = 0.0; float Tx_8_d = 0.50; float Tx_8_e = 0.866; float Tx_8_f = 0.0;
float Tx_9_a = 0.866; float Tx_9_b = 0.50; float Tx_9_c = -0.0; float Tx_9_d = 0.50; float Tx_9_e = -0.866; float Tx_9_f = 0.0;
float Tx_10_a = -0.866; float Tx_10_b = -0.50; float Tx_10_c = -0.0; float Tx_10_d = 0.50; float Tx_10_e = -0.866; float Tx_10_f = 0.0;
float Tx_11_a = -0.866; float Tx_11_b = 0.50; float Tx_11_c = -0.0; float Tx_11_d = 0.50; float Tx_11_e = 0.866; float Tx_11_f = 0.0;
 Tx_0_c =  - sx; Tx_0_f =  - sy; Tx_1_c =  - sx; Tx_1_f =  - sy; Tx_2_c =  - sx; Tx_2_f =  - sy; Tx_3_c =  - sx; Tx_3_f =  - sy; Tx_4_c =  - sx; Tx_4_f =  - sy; Tx_5_c =  - sx; Tx_5_f =  - sy; Tx_6_c =    sx; Tx_6_f =    sy; Tx_7_c =    sx; Tx_7_f =    sy; Tx_8_c =    sx; Tx_8_f =    sy; Tx_9_c =    sx; Tx_9_f =    sy; Tx_10_c =   sx; Tx_10_f =   sy; Tx_11_c =   sx; Tx_11_f =   sy;     x= __x;  y =__y;           float2 z =make_float2(x,y); z=z+(make_float2(spacex,spacey));  int index = (int)(12.0 * RANDFLOAT());
float sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;
if (index == 0) { sym_a = Tx_0_a; sym_b = Tx_0_b; sym_c = Tx_0_c; sym_d = Tx_0_d; sym_e = Tx_0_e; sym_f = Tx_0_f; }
else if (index == 1) { sym_a = Tx_1_a; sym_b = Tx_1_b; sym_c = Tx_1_c; sym_d = Tx_1_d; sym_e = Tx_1_e; sym_f = Tx_1_f; }
else if (index == 2) { sym_a = Tx_2_a; sym_b = Tx_2_b; sym_c = Tx_2_c; sym_d = Tx_2_d; sym_e = Tx_2_e; sym_f = Tx_2_f; }
else if (index == 3) { sym_a = Tx_3_a; sym_b = Tx_3_b; sym_c = Tx_3_c; sym_d = Tx_3_d; sym_e = Tx_3_e; sym_f = Tx_3_f; }
else if (index == 4) { sym_a = Tx_4_a; sym_b = Tx_4_b; sym_c = Tx_4_c; sym_d = Tx_4_d; sym_e = Tx_4_e; sym_f = Tx_4_f; }
else if (index == 5) { sym_a = Tx_5_a; sym_b = Tx_5_b; sym_c = Tx_5_c; sym_d = Tx_5_d; sym_e = Tx_5_e; sym_f = Tx_5_f; }
else if (index == 6) { sym_a = Tx_6_a; sym_b = Tx_6_b; sym_c = Tx_6_c; sym_d = Tx_6_d; sym_e = Tx_6_e; sym_f = Tx_6_f; }
else if (index == 7) { sym_a = Tx_7_a; sym_b = Tx_7_b; sym_c = Tx_7_c; sym_d = Tx_7_d; sym_e = Tx_7_e; sym_f = Tx_7_f; }
else if (index == 8) { sym_a = Tx_8_a; sym_b = Tx_8_b; sym_c = Tx_8_c; sym_d = Tx_8_d; sym_e = Tx_8_e; sym_f = Tx_8_f; }
else if (index == 9) { sym_a = Tx_9_a; sym_b = Tx_9_b; sym_c = Tx_9_c; sym_d = Tx_9_d; sym_e = Tx_9_e; sym_f = Tx_9_f; }
else if (index == 10) { sym_a = Tx_10_a; sym_b = Tx_10_b; sym_c = Tx_10_c; sym_d = Tx_10_d; sym_e = Tx_10_e; sym_f = Tx_10_f; }
else { sym_a = Tx_11_a; sym_b = Tx_11_b; sym_c = Tx_11_c; sym_d = Tx_11_d; sym_e = Tx_11_e; sym_f = Tx_11_f; }
  float2 f = make_float2(sym_a * z.x + sym_b * z.y + sym_c, sym_d * z.x + sym_e * z.y + sym_f);  __px += __sym_ng15 * (f.x);  __py += __sym_ng15 * (f.y);
