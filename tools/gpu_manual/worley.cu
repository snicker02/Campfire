// worley (WorleyFunc.java): moves a point by its offset from the nearest of the jittered cell sites around it.
// Written from the Java: the cell sites come from fract(sin(...) * 43758.5453) hashes, computed in double-float (see
// engine/gpu/prelude.js) so they match the Java's double-precision sites; JWildfire's GPU code hashes in float, which
// gives different sites almost everywhere.
// set: {"scale":0.3,"jitter":0.7}
// set: {"scale":1.7,"jitter":1.0}
// set: {"scale":0.05,"jitter":0.2}
float wo_s = fmaxf(fabsf(__worley_scale), 0.01);
float wo_j = clamp(__worley_jitter, 0.0, 1.0);
float wo_cx = floorf(__x / wo_s);
float wo_cy = floorf(__y / wo_s);
float wo_min_d = 1e10;
float wo_nx = 0.0;
float wo_ny = 0.0;
for (int di = -1; di <= 1; di++) {
  for (int dj = -1; dj <= 1; dj++) {
    float cell_x = wo_cx + (float)di;
    float cell_y = wo_cy + (float)dj;
    float wo_hx = c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(c_df(cell_x), c_dfk(127.1)), c_dfmul(c_df(cell_y), c_dfk(311.7)))), c_dfk(43758.5453)));
    float wo_hy = c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(c_df(cell_x), c_dfk(269.5)), c_dfmul(c_df(cell_y), c_dfk(183.3)))), c_dfk(43758.5453)));
    float site_x = (cell_x + wo_hx * wo_j + (1.0 - wo_j) * 0.5) * wo_s;
    float site_y = (cell_y + wo_hy * wo_j + (1.0 - wo_j) * 0.5) * wo_s;
    float dx = __x - site_x;
    float dy = __y - site_y;
    float wo_d = sqrtf(dx * dx + dy * dy);
    if (wo_d < wo_min_d) { wo_min_d = wo_d; wo_nx = site_x; wo_ny = site_y; }
  }
}
__px += __worley * ((__x - wo_nx) / (wo_s + 1e-6));
__py += __worley * ((__y - wo_ny) / (wo_s + 1e-6));
