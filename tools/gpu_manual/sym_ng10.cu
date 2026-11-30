// sym_ng10: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: {"space":0.45,"spacex":-0.35,"spacey":0.45}
float x,y;float Tx_0_a = -1.0; float Tx_0_b = 0.0; float Tx_0_c = 0.0-__sym_ng10_spacex; float Tx_0_d = 0.0; float Tx_0_e = -1.0; float Tx_0_f = 0.0;
float Tx_1_a = 0.0; float Tx_1_b = 1.0; float Tx_1_c = 0.0; float Tx_1_d = -1.0; float Tx_1_e = 0.0; float Tx_1_f = 0.0 - __sym_ng10_spacey;
float Tx_2_a = 0.0; float Tx_2_b = -1.0; float Tx_2_c = 0.0; float Tx_2_d = 1.0; float Tx_2_e = 0.0; float Tx_2_f = 0.0 + __sym_ng10_spacey;
float Tx_3_a = 1.0; float Tx_3_b = 0.0; float Tx_3_c = 0.0+__sym_ng10_spacex; float Tx_3_d = 0.; float Tx_3_e = 1.0; float Tx_3_f = 0.0;
 Tx_0_c =  - __sym_ng10_spacex/2.0; Tx_0_f =  - __sym_ng10_spacey/2.0; Tx_1_c =  - __sym_ng10_spacex/2.0; Tx_1_f =  - __sym_ng10_spacey/2.0; Tx_2_c =    __sym_ng10_spacex/2.0; Tx_2_f =    __sym_ng10_spacey/2.0; Tx_3_c =    __sym_ng10_spacex/2.0; Tx_3_f =    __sym_ng10_spacey/2.0;     x= __x;  y =__y;           float2 z =make_float2(x,y); z=z+(make_float2(__sym_ng10_space,__sym_ng10_space));  int index = (int)(4.0 * RANDFLOAT());
float sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;
if (index == 0) { sym_a = Tx_0_a; sym_b = Tx_0_b; sym_c = Tx_0_c; sym_d = Tx_0_d; sym_e = Tx_0_e; sym_f = Tx_0_f; }
else if (index == 1) { sym_a = Tx_1_a; sym_b = Tx_1_b; sym_c = Tx_1_c; sym_d = Tx_1_d; sym_e = Tx_1_e; sym_f = Tx_1_f; }
else if (index == 2) { sym_a = Tx_2_a; sym_b = Tx_2_b; sym_c = Tx_2_c; sym_d = Tx_2_d; sym_e = Tx_2_e; sym_f = Tx_2_f; }
else { sym_a = Tx_3_a; sym_b = Tx_3_b; sym_c = Tx_3_c; sym_d = Tx_3_d; sym_e = Tx_3_e; sym_f = Tx_3_f; }
  float2 f = make_float2(sym_a * z.x + sym_b * z.y + sym_c, sym_d * z.x + sym_e * z.y + sym_f);  __px += __sym_ng10 * (f.x);  __py += __sym_ng10 * (f.y);
