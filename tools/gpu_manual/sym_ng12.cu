// sym_ng12: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: {"space":0.45,"spacex":-0.35,"spacey":0.45}
float x,y;  float spacex=__sym_ng12_spacex;  float spacey=__sym_ng12_spacey;float Tx_0_a = 1.0; float Tx_0_b = 0.0; float Tx_0_c = 0.0+spacex; float Tx_0_d = 0.0; float Tx_0_e = 1.0; float Tx_0_f = 0.0+spacey;
float Tx_1_a = -1.0; float Tx_1_b = 0.0; float Tx_1_c = 0.0-spacex; float Tx_1_d = 0.0; float Tx_1_e = -1.0; float Tx_1_f = 0.0-spacey;
float Tx_2_a = 0.0; float Tx_2_b = 1.0; float Tx_2_c = 0.0+spacex; float Tx_2_d = -1.0; float Tx_2_e = 0.0; float Tx_2_f = 0.0-spacey;
float Tx_3_a = 0.0; float Tx_3_b = -1.0; float Tx_3_c = 0.0-spacex; float Tx_3_d = 1.; float Tx_3_e = 0.0; float Tx_3_f = 0.0+spacey;
float Tx_4_a = -1.0; float Tx_4_b = 0.0; float Tx_4_c = 0.0-spacex; float Tx_4_d = 0.; float Tx_4_e = 1.0; float Tx_4_f = 0.0+spacey;
float Tx_5_a = 0.0; float Tx_5_b = -1.0; float Tx_5_c = 0.0-spacex; float Tx_5_d = -1.; float Tx_5_e = 0.0; float Tx_5_f = 0.0-spacey;
float Tx_6_a = 0.0; float Tx_6_b = 1.0; float Tx_6_c = 0.0+spacex; float Tx_6_d = 1.; float Tx_6_e = 0.0; float Tx_6_f = 0.0+spacey;
float Tx_7_a = 1.0; float Tx_7_b = 0.0; float Tx_7_c = 0.0+spacex; float Tx_7_d = 0.; float Tx_7_e = -1.0; float Tx_7_f = 0.0-spacey;
 Tx_0_c =    spacex; Tx_0_f =    spacey; Tx_1_c =  - spacex; Tx_1_f =  - spacey; Tx_2_c =    spacex; Tx_2_f =  - spacey; Tx_3_c =  - spacex; Tx_3_f =    spacey; Tx_4_c =  - spacex; Tx_4_f =    spacey; Tx_5_c =  - spacex; Tx_5_f =  - spacey; Tx_6_c =    spacex; Tx_6_f =    spacey; Tx_7_c =    spacex; Tx_7_f =  - spacey;     x= __x;  y =__y;           float2 z =make_float2(x,y); z=z+(make_float2(__sym_ng12_space,__sym_ng12_space));  int index = (int)(8.0 * RANDFLOAT());
float sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;
if (index == 0) { sym_a = Tx_0_a; sym_b = Tx_0_b; sym_c = Tx_0_c; sym_d = Tx_0_d; sym_e = Tx_0_e; sym_f = Tx_0_f; }
else if (index == 1) { sym_a = Tx_1_a; sym_b = Tx_1_b; sym_c = Tx_1_c; sym_d = Tx_1_d; sym_e = Tx_1_e; sym_f = Tx_1_f; }
else if (index == 2) { sym_a = Tx_2_a; sym_b = Tx_2_b; sym_c = Tx_2_c; sym_d = Tx_2_d; sym_e = Tx_2_e; sym_f = Tx_2_f; }
else if (index == 3) { sym_a = Tx_3_a; sym_b = Tx_3_b; sym_c = Tx_3_c; sym_d = Tx_3_d; sym_e = Tx_3_e; sym_f = Tx_3_f; }
else if (index == 4) { sym_a = Tx_4_a; sym_b = Tx_4_b; sym_c = Tx_4_c; sym_d = Tx_4_d; sym_e = Tx_4_e; sym_f = Tx_4_f; }
else if (index == 5) { sym_a = Tx_5_a; sym_b = Tx_5_b; sym_c = Tx_5_c; sym_d = Tx_5_d; sym_e = Tx_5_e; sym_f = Tx_5_f; }
else if (index == 6) { sym_a = Tx_6_a; sym_b = Tx_6_b; sym_c = Tx_6_c; sym_d = Tx_6_d; sym_e = Tx_6_e; sym_f = Tx_6_f; }
else { sym_a = Tx_7_a; sym_b = Tx_7_b; sym_c = Tx_7_c; sym_d = Tx_7_d; sym_e = Tx_7_e; sym_f = Tx_7_f; }
  float2 f = make_float2(sym_a * z.x + sym_b * z.y + sym_c, sym_d * z.x + sym_e * z.y + sym_f);  __px += __sym_ng12 * (f.x);  __py += __sym_ng12 * (f.y);
