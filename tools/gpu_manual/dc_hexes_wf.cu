// dc_hexes_wf (DCHexesWFFunc.java): hexes (see hexes.cu, written from HexesFunc.java, which this extends), with the
// colour from the Voronoi ratio: L * color_scale + color_offset, clamped to 0..1 (applyCellCalculation).
// set: {"cellsize":0.5,"power":1.5,"rotate":0.3,"scale":0.8,"color_scale":0.7,"color_offset":0.1}
// set: {"cellsize":2.0,"power":0.6,"rotate":-0.1,"scale":1.4,"color_scale":-0.4,"color_offset":0.9}
// set: {"cellsize":1.0,"power":1.0,"rotate":0.0,"scale":1.0,"color_scale":2.0,"color_offset":-0.5}
float s = __dc_hexes_wf_cellsize;
if (s != 0.0) {
  float rs = sinf(__dc_hexes_wf_rotate * 2.0 * M_PI), rc = cosf(__dc_hexes_wf_rotate * 2.0 * M_PI);
  float ah = 1.0 / 3.0, bh = 1.7320508075688772935 / 3.0, ch = -1.0 / 3.0, dh = 1.7320508075688772935 / 3.0;
  float ac = 1.5, bc = -1.5, cc = 1.7320508075688772935 / 2.0, dc = 1.7320508075688772935 / 2.0;
  float ux = __x, uy = __y;
  int hx = (int)floorf((ah * ux + bh * uy) / s);
  int hy = (int)floorf((ch * ux + dh * uy) / s);
  // the closest of the 9 cell centres around (hx, hy), in the Java's order (di outer, dj inner)
  float dmin = 1.0e32; int bx = 0, by = 0;
  for (int di = -1; di < 2; di++) for (int dj = -1; dj < 2; dj++) {
    float cx = (ac * (float)(hx + di) + bc * (float)(hy + dj)) * s, cy = (cc * (float)(hx + di) + dc * (float)(hy + dj)) * s;
    float d2 = (cx - ux) * (cx - ux) + (cy - uy) * (cy - uy);
    if (d2 < dmin) { dmin = d2; bx = di; by = dj; }
  }
  hx += bx; hy += by;
  float qx[7], qy[7];
  int ox[7], oy[7];
  ox[0] = 0; oy[0] = 0; ox[1] = 0; oy[1] = 1; ox[2] = 1; oy[2] = 1; ox[3] = 1; oy[3] = 0; ox[4] = 0; oy[4] = -1; ox[5] = -1; oy[5] = -1; ox[6] = -1; oy[6] = 0;
  for (int k = 0; k < 7; k++) {
    qx[k] = (ac * (float)(hx + ox[k]) + bc * (float)(hy + oy[k])) * s;
    qy[k] = (cc * (float)(hx + ox[k]) + dc * (float)(hy + oy[k])) * s;
  }
  // voronoi(P, 7, 0, U): the largest vratio(P[i], P[0], U), twice (before and after the turn)
  float l1 = -1.0e20, l2 = -1.0e20;
  float dxo = ux - qx[0], dyo = uy - qy[0];
  float vx = dxo * rc + dyo * rs, vy = -dxo * rs + dyo * rc;
  float u2x = vx + qx[0], u2y = vy + qy[0];
  for (int k = 1; k < 7; k++) {
    float pmx = qx[k] - qx[0], pmy = qy[k] - qy[0];
    float r1 = 1.0, r2 = 1.0;
    if (!(pmx == 0.0 && pmy == 0.0)) {
      r1 = 2.0 * ((ux - qx[0]) * pmx + (uy - qy[0]) * pmy) / (pmx * pmx + pmy * pmy);
      r2 = 2.0 * ((u2x - qx[0]) * pmx + (u2y - qy[0]) * pmy) / (pmx * pmx + pmy * pmy);
    }
    if (r1 > l1) l1 = r1;
    if (r2 > l2) l2 = r2;
  }
  float trgL = powf(l1 + 1.0e-30, __dc_hexes_wf_power) * __dc_hexes_wf_scale;
  float L = l1 > l2 ? l1 : l2;
  float R;
  if (L < 0.5) R = trgL / l1;
  else if (L > 0.8) R = trgL / l2;
  else R = ((trgL / l1) * (0.8 - L) + (trgL / l2) * (L - 0.5)) / 0.3;
  float col = L * __dc_hexes_wf_color_scale + __dc_hexes_wf_color_offset;
  __pal = col < 0.0 ? 0.0 : col > 1.0 ? 1.0 : col;
  __px += __dc_hexes_wf * (vx * R + qx[0]);
  __py += __dc_hexes_wf * (vy * R + qy[0]);
}
