// natural_foam (NaturalFoamFunc.java): pushes the point out of overlapping bubbles, blurs it inside them, shapes it
// by inversion in the nearest bubble and colours it by bubble data. The bubbles (java.util.Random(seed)) are built
// once on the CPU: the variation's table (engine/gpu/gputables.js: N, then x y z radius per bubble). The blur steps
// draw from that same java.util.Random stream on the CPU; here from the GPU's generator (same distribution).
// table
// set: {"density":40,"iterations":3,"blur_radius":0.0,"color_data":1,"shapeAmount":0.0}
// set: {"density":25,"seed":7,"spread":1.5,"blur_radius":0.2,"blur_quality":3,"color_data":2,"shapeAmount":0.5}
// set: {"density":12,"seed":99,"color_data":3,"shapeAmount":1.0,"iterations":0}
int n = TABLEI(0);
float x = __x, y = __y, z = __z;
for (int i = 0; i < (int)__natural_foam_iterations; i++) {
  for (int j = 0; j < n; j++) {
    float bx = TABLE(1 + 4 * j), by = TABLE(2 + 4 * j), bz = TABLE(3 + 4 * j), br = TABLE(4 + 4 * j);
    float dx = x - bx, dy = y - by, dz = z - bz;
    float distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < br * br) {
      float dist = sqrtf(distSq);
      if (dist > 1.0e-6) {
        float pushFactor = (br - dist) / dist;
        x += dx * pushFactor * __natural_foam_scale;
        y += dy * pushFactor * __natural_foam_scale;
        z += dz * pushFactor * __natural_foam_scale;
      }
    }
  }
}
int bq = (int)__natural_foam_blur_quality;
if (__natural_foam_blur_radius > 0.0 && bq > 0) {
  float step_size = __natural_foam_blur_radius / (float)bq;
  for (int i = 0; i < bq; i++) {
    float prev_x = x, prev_y = y, prev_z = z;
    x += (RANDFLOAT() - 0.5) * 2.0 * step_size;
    y += (RANDFLOAT() - 0.5) * 2.0 * step_size;
    z += (RANDFLOAT() - 0.5) * 2.0 * step_size;
    bool is_contained = false;
    for (int j = 0; j < n; j++) {
      float dx = x - TABLE(1 + 4 * j), dy = y - TABLE(2 + 4 * j), dz = z - TABLE(3 + 4 * j), br = TABLE(4 + 4 * j);
      if (dx * dx + dy * dy + dz * dz < br * br) { is_contained = true; break; }
    }
    if (!is_contained) { x = prev_x; y = prev_y; z = prev_z; }
  }
}
if (__natural_foam_shapeAmount > 0.0) {
  int nb = -1;
  float minD = 3.0e38;
  for (int j = 0; j < n; j++) {
    float dx = x - TABLE(1 + 4 * j), dy = y - TABLE(2 + 4 * j), dz = z - TABLE(3 + 4 * j);
    float distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < minD) { minD = distSq; nb = j; }
  }
  if (nb != -1) {
    float nx = TABLE(1 + 4 * nb), ny = TABLE(2 + 4 * nb), nz = TABLE(3 + 4 * nb), nr = TABLE(4 + 4 * nb);
    float lx = x - nx, ly = y - ny, lz = z - nz;
    float inv = nr * nr / (lx * lx + ly * ly + lz * lz + 1.0e-9);
    float s = __natural_foam_shapeAmount;
    x = x * (1.0 - s) + (lx * inv + nx) * s;
    y = y * (1.0 - s) + (ly * inv + ny) * s;
    z = z * (1.0 - s) + (lz * inv + nz) * s;
  }
}
int cd = (int)__natural_foam_color_data;
if (cd > 0) {
  float colorIndex = 0.5;
  int nb = -1;
  float minD = 3.0e38;
  for (int j = 0; j < n; j++) {
    float dx = x - TABLE(1 + 4 * j), dy = y - TABLE(2 + 4 * j), dz = z - TABLE(3 + 4 * j);
    float distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < minD) { minD = distSq; nb = j; }
  }
  if (nb != -1) {
    if (cd == 1) {
      float rr = __natural_foam_maxRadius - __natural_foam_minRadius;
      if (rr > 1.0e-6) colorIndex = (TABLE(4 + 4 * nb) - __natural_foam_minRadius) / rr;
    } else if (cd == 2) {
      int pc = 0;
      for (int j = 0; j < n; j++) {
        float dx = x - TABLE(1 + 4 * j), dy = y - TABLE(2 + 4 * j), dz = z - TABLE(3 + 4 * j), br = TABLE(4 + 4 * j);
        if (dx * dx + dy * dy + dz * dz < br * br) pc++;
      }
      if (n > 0) colorIndex = (float)pc / (float)n;
    } else if (cd == 3) {
      if (n > 1) colorIndex = (float)nb / (float)(n - 1);
    }
  }
  __pal = fmaxf(0.0, fminf(1.0, colorIndex));
}
__px += x * __natural_foam_zoom * __natural_foam;
__py += y * __natural_foam_zoom * __natural_foam;
__pz += z * __natural_foam_zoom * __natural_foam;
