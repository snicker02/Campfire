// boxfold: written for Campfire from BoxfoldFunc.java
float F = __boxfold_foldLimit;
float ax = __boxfold_rotateX * M_PI / 180.0, ay = __boxfold_rotateY * M_PI / 180.0, az = __boxfold_rotateZ * M_PI / 180.0;
float px = __x, py = __y, pz = __z, t1, t2;
// rotate by -angles (z, then y, then x)
t1 = px * cosf(-az) - py * sinf(-az); t2 = px * sinf(-az) + py * cosf(-az); px = t1; py = t2;
t1 = px * cosf(-ay) + pz * sinf(-ay); t2 = -px * sinf(-ay) + pz * cosf(-ay); px = t1; pz = t2;
t1 = py * cosf(-ax) - pz * sinf(-ax); t2 = py * sinf(-ax) + pz * cosf(-ax); py = t1; pz = t2;
if (px > F) px = 2.0 * F - px; else if (px < -F) px = -2.0 * F - px;
if (py > F) py = 2.0 * F - py; else if (py < -F) py = -2.0 * F - py;
if (pz > F) pz = 2.0 * F - pz; else if (pz < -F) pz = -2.0 * F - pz;
// and back
t1 = px * cosf(az) - py * sinf(az); t2 = px * sinf(az) + py * cosf(az); px = t1; py = t2;
t1 = px * cosf(ay) + pz * sinf(ay); t2 = -px * sinf(ay) + pz * cosf(ay); px = t1; pz = t2;
t1 = py * cosf(ax) - pz * sinf(ax); t2 = py * sinf(ax) + pz * cosf(ax); py = t1; pz = t2;
__px += px * __boxfold;
__py += py * __boxfold;
__pz += pz * __boxfold;
