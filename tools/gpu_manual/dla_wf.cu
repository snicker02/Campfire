// dla_wf (DLAWFFunc.java): a random point of a diffusion-limited-aggregation cluster that init() grows once on the
// CPU. The cluster is the variation's table (engine/gpu/gputables.js: N, x..., y...); getRandomPoint picks
// _points.get((int)(random * N)), or (0, 0) for an empty cluster.
// table
// set: {"seed":1234,"buffer_size":400,"max_iter":2000,"scale":5.0,"jitter":0.05}
// zextra: __pz += __dla_wf * __z;
int n = TABLEI(0);
float qx = 0.0, qy = 0.0;
if (n > 0) {
  int i = (int)(RANDFLOAT() * (float)n);
  if (i >= n) i = n - 1;
  qx = TABLE(1 + i);
  qy = TABLE(1 + n + i);
}
__px += __dla_wf * qx;
__py += __dla_wf * qy;
