// chainmail: written for Campfire from ChainmailFunc.java
float cx = __x * __chainmail_scale, cy = __y * __chainmail_scale;
float row = floorf(cy);
float rm = fmodf(row, 2.0);
if (rm < 0.0) rm += 2.0;
float off = rm < 0.5 ? 0.5 : 0.0;
float lx = (cx + off) - floorf(cx + off) - 0.5;
float ly = cy - floorf(cy) - 0.5;
float r = sqrtf(lx * lx + ly * ly);
float s = r < __chainmail_ring_ratio ? __chainmail_ring_ratio / (r + 1e-6) : 1.0;
__px += __chainmail * (lx * s) / __chainmail_scale;
__py += __chainmail * (ly * s) / __chainmail_scale;
