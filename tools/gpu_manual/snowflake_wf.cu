// snowflake_wf (SnowflakeWFFunc.java): a random point of a snowflake that init() grows once on the CPU (Reiter's
// cellular model). The points are the variation's table (engine/gpu/gputables.js: N, x..., y..., intensity...);
// getRandomPoint picks _points.get(FTOI(random * (N - 1))), or (0, 0) with intensity 0 when N - 1 <= 0.
// table
// set: {"seed":777,"buffer_size":96,"max_iter":300,"dc_color":0}
// set: {"seed":4242,"buffer_size":64,"max_iter":800,"threshold":0.5,"dc_color_scale":1.0,"dc_color_offset":0.3}
// zextra: __pz += __snowflake_wf * __z;
int n = TABLEI(0);
int ps = n - 1;
float qx = 0.0, qy = 0.0, qi = 0.0;
if (ps > 0) {
  int i = (int)(RANDFLOAT() * (float)ps);
  qx = TABLE(1 + i);
  qy = TABLE(1 + n + i);
  qi = TABLE(1 + 2 * n + i);
}
__px += __snowflake_wf * qx;
__py += __snowflake_wf * qy;
if (__snowflake_wf_dc_color > 0.0) __pal = qi * __snowflake_wf_dc_color_scale + __snowflake_wf_dc_color_offset;
