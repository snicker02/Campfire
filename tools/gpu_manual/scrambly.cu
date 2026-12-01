// scrambly (ScramblyFunc.java, dark-beam): a grid of cells moved to the places of a scrambled matrix that init() builds
// (from the seed, by rows or whole); the matrix and the cell sizes are the variation's table
// (engine/gpu/gputables.js: L, cell, half size, 1 / cell, then the L * L cell indices).
// table
// set: {"l":5,"seed":12,"cellsize":1.5}
// set: {"l":8,"seed":12345,"byrows":0,"cellsize":2.0}
// set: {"l":6,"seed":999,"byrows":1,"cellsize":1.2}
// set: {"l":-4,"seed":60,"cellsize":0.8}
int L = TABLEI(0);
float cella = TABLE(1), mz = TABLE(2), cinv = TABLE(3);
float vx = (__x + mz) * cinv, vy = (__y + mz) * cinv;
int ix = (int)floorf(vx), iy = (int)floorf(vy);
if (L <= 0 || ix < 0 || ix >= L || iy < 0 || iy >= L) {
  __px += __scrambly * __x;
  __py += __scrambly * __y;
} else {
  vx -= (float)ix; vy -= (float)iy;
  int swp = TABLEI(4 + ix + L * iy);
  iy = swp / L;
  ix = swp - iy * L;
  vx = (vx + (float)ix) * cella - mz;
  vy = (vy + (float)iy) * cella - mz;
  __px += __scrambly * vx;
  __py += __scrambly * vy;
}
// zextra: __pz += __scrambly * __z;
