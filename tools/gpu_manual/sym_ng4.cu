// sym_ng4: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: {"sepx":0.45,"sepy":-0.35,"stepx":0.45,"stepy":-0.35}
float x,y;float Tx_0_a = 1.0; float Tx_0_b = 0.0; float Tx_0_c = 0.0; float Tx_0_d = 0.; float Tx_0_e = 1.0; float Tx_0_f = 0.0;
float Tx_1_a = -1.0; float Tx_1_b = 0.0; float Tx_1_c = 0.0; float Tx_1_d = 0.; float Tx_1_e = -1.0; float Tx_1_f = 0.0;
float Tx_2_a = 1.0; float Tx_2_b = 0.0; float Tx_2_c = 0.0; float Tx_2_d = 0.; float Tx_2_e = -1.0; float Tx_2_f = 0.0;
float Tx_3_a = -1.0; float Tx_3_b = 0.0; float Tx_3_c = 0.0; float Tx_3_d = 0.; float Tx_3_e = 1.0; float Tx_3_f = 0.0;
 float sx=__sym_ng4_sepx /2.0; float sy=__sym_ng4_sepy /2.0; float stpx=__sym_ng4_stepx /2.0; float stpy=__sym_ng4_stepy /2.0; Tx_0_c =  -sx - 2.0 -stpx; Tx_0_f =   sy - 1.5 -stpy; Tx_1_c =   sx       - stpx; Tx_1_f =  -sy - 0.5 -stpy; Tx_2_c =  -sx       + stpx; Tx_2_f =  -sy + 0.5 + stpy; Tx_3_c =   sx + 2.0 + stpx; Tx_3_f =   sy - 0.5 + stpy;     x= __x;  y =__y;           float2 z =make_float2(x,y);  int index = (int)(4.0 * RANDFLOAT());
float sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;
if (index == 0) { sym_a = Tx_0_a; sym_b = Tx_0_b; sym_c = Tx_0_c; sym_d = Tx_0_d; sym_e = Tx_0_e; sym_f = Tx_0_f; }
else if (index == 1) { sym_a = Tx_1_a; sym_b = Tx_1_b; sym_c = Tx_1_c; sym_d = Tx_1_d; sym_e = Tx_1_e; sym_f = Tx_1_f; }
else if (index == 2) { sym_a = Tx_2_a; sym_b = Tx_2_b; sym_c = Tx_2_c; sym_d = Tx_2_d; sym_e = Tx_2_e; sym_f = Tx_2_f; }
else { sym_a = Tx_3_a; sym_b = Tx_3_b; sym_c = Tx_3_c; sym_d = Tx_3_d; sym_e = Tx_3_e; sym_f = Tx_3_f; }
  float2 f = make_float2(sym_a * z.x + sym_b * z.y + sym_c, sym_d * z.x + sym_e * z.y + sym_f);  __px += __sym_ng4 * (f.x);  __py += __sym_ng4 * (f.y);
