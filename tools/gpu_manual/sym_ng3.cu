// sym_ng3: JWildfire's GPU code without FARender's Mathc table and transfhcf() (tools/jwf_more/make_gpu_sym.mjs)
// set: {"sepx":0.95,"sepy":-0.35,"step":2.45}
float x,y;float Tx_0_a = 1.0; float Tx_0_b = 0.0; float Tx_0_c = 0.0; float Tx_0_d = 0.; float Tx_0_e = 1.0; float Tx_0_f = 0.0;
float Tx_1_a = -1.0; float Tx_1_b = 0.0; float Tx_1_c = 0.0; float Tx_1_d = 0.; float Tx_1_e = -1.0; float Tx_1_f = 0.0;
 Tx_0_c =  - __sym_ng3_sepx - __sym_ng3_step  /2.0; Tx_0_f =  - __sym_ng3_sepy - __sym_ng3_step  /2.0; Tx_1_c =    __sym_ng3_sepx + __sym_ng3_step  /2.0; Tx_1_f =    __sym_ng3_sepy + __sym_ng3_step  /2.0;     x= __x;  y =__y;           float2 z =make_float2(x,y);  int index = (int)(2.0 * RANDFLOAT());
float sym_a, sym_b, sym_c, sym_d, sym_e, sym_f;
if (index == 0) { sym_a = Tx_0_a; sym_b = Tx_0_b; sym_c = Tx_0_c; sym_d = Tx_0_d; sym_e = Tx_0_e; sym_f = Tx_0_f; }
else { sym_a = Tx_1_a; sym_b = Tx_1_b; sym_c = Tx_1_c; sym_d = Tx_1_d; sym_e = Tx_1_e; sym_f = Tx_1_f; }
  float2 f = make_float2(sym_a * z.x + sym_b * z.y + sym_c, sym_d * z.x + sym_e * z.y + sym_f);  __px += __sym_ng3 * (f.x);  __py += __sym_ng3 * (f.y);
