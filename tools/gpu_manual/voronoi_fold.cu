// voronoi_fold (VoronoiFoldFunc.java): pulls a point toward the nearest hashed cell site by 'fold'.
// Written from the Java: the cell sites come from fract(sin(...) * 43758.5453) hashes, computed in double-float (see
// engine/gpu/prelude.js) so they match the Java's double-precision sites; JWildfire's GPU code hashes in float, which
// gives different sites almost everywhere.
// set: {"scale":0.3,"fold":0.7}
// set: {"scale":1.7,"fold":1.3}
// set: {"scale":0.05,"fold":-0.4}
float vf_scale = fmaxf(fabsf(__voronoi_fold_scale), 0.01);
float vf_cx = floorf(__x / vf_scale);
float vf_cy = floorf(__y / vf_scale);
float nearest_x = 0.0;
float nearest_y = 0.0;
float vf_min_d = 1e10;
for (int di = -1; di <= 1; di++) {
  for (int dj = -1; dj <= 1; dj++) {
    float cell_x = vf_cx + (float)di;
    float cell_y = vf_cy + (float)dj;
    float vf_hx = c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(c_df(cell_x), c_dfk(127.1)), c_dfmul(c_df(cell_y), c_dfk(311.7)))), c_dfk(43758.5453)));
    float vf_hy = c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(c_df(cell_x), c_dfk(269.5)), c_dfmul(c_df(cell_y), c_dfk(183.3)))), c_dfk(43758.5453)));
    float site_x = (cell_x + vf_hx) * vf_scale;
    float site_y = (cell_y + vf_hy) * vf_scale;
    float dx = __x - site_x;
    float dy = __y - site_y;
    float vf_d = sqrtf(dx * dx + dy * dy);
    if (vf_d < vf_min_d) { vf_min_d = vf_d; nearest_x = site_x; nearest_y = site_y; }
  }
}
__px += __voronoi_fold * (nearest_x + (__x - nearest_x) * (1.0 - __voronoi_fold_fold));
__py += __voronoi_fold * (nearest_y + (__y - nearest_y) * (1.0 - __voronoi_fold_fold));
