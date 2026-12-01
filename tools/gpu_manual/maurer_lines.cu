// maurer_lines (MaurerLinesFunc.java, CozyG / Gregg Helt): Maurer lines along a parametric curve (rhodonea and 18
// others), each line drawn as a line, circle, ellipse, sine wave, Bezier or spline, with strokes / fills, cosets,
// meta modes, filters and direct colour. Written from the Java. init()'s derived values, the filters and the sorted
// samples the percentile thresholds read are the variation's table (engine/gpu/gputables.js): [0] theta step,
// [1] initial theta, [2] cycles, [3] coset step, [4] cycles to close the polyline, [5] coset gcd, [6] coset z,
// [7] cycles to close the curve, [8] meta steps, [9..11] line / point / curve thickness, [12] filter count,
// [13] SB, [16 + 5i] filter i (mode measure operator low high), [SB + 1000k] sample k (line lengths, line angles,
// point angles, speeds, thetas). The curve's speed (direct colour, filters) is only known for the rhodonea, as in
// the Java (its other curves have no derivative: speed 0, and the Hermite modes leave the point where it was).
// The percent thresholds read init()'s random sample of 1000 lines, so two instances (CPU or GPU) put them a little
// apart; the parameter sets check percent thresholds only on the measures that don't use the sample.
// table
// set: {"curve_mode":3,"a":5,"b":3,"render_mode":0,"line_thickness":0.5}
// set: {"curve_mode":3,"a":7,"b":2,"c":0.3,"render_mode":5,"render_modifier1":0.4,"render_modifier2":0.8,"show_points":0.2,"show_curve":0.2}
// set: {"curve_mode":0,"a":1.5,"render_mode":2,"render_submode":15,"theta_step_size":97}
// set: {"curve_mode":2,"a":1.2,"b":0.7,"render_mode":3,"render_submode":2,"render_modifier1":0.7,"render_modifier2":0.6}
// set: {"curve_mode":4,"a":3,"b":1,"c":0.5,"render_mode":4,"render_submode":17,"render_modifier1":0.6,"render_modifier2":3}
// set: {"curve_mode":5,"a":5,"b":3,"c":1,"render_mode":9,"line_count":120}
// set: {"curve_mode":1,"a":5,"render_mode":11,"render_modifier1":0.3,"render_submode":5}
// set: {"curve_mode":3,"a":4,"b":1,"render_mode":12,"render_submode":9}
// set: {"curve_mode":3,"a":3,"b":5,"render_mode":14,"render_submode":6}
// set: {"curve_mode":3,"a":2,"b":7,"render_mode":13,"render_modifier2":0.3,"render_submode":10}
// set: {"curve_mode":6,"a":3,"b":2,"c":0.5,"render_mode":16,"render_modifier1":0.2,"render_modifier2":-0.3,"render_modifier3":0.4,"render_submode":7}
// set: {"curve_mode":8,"a":6,"b":1,"c":1,"d":1,"render_mode":22,"render_submode":11}
// set: {"curve_mode":3,"a":5,"b":4,"render_mode":10,"tangent_submode":2,"render_submode":3}
// set: {"curve_mode":3,"a":5,"b":4,"render_mode":10,"tangent_submode":9,"render_modifier2":30,"render_modifier3":-20,"render_submode":4}
// set: {"curve_mode":3,"a":6,"b":5,"render_mode":19,"tangent_submode":6,"render_submode":8}
// set: {"curve_mode":3,"a":6,"b":5,"render_mode":21,"tangent_submode":11,"render_modifier2":2,"render_submode":12}
// set: {"curve_mode":3,"a":5,"b":2,"render_mode":25,"render_submode":13}
// set: {"curve_mode":9,"a":4,"b":7,"c":3,"render_mode":6,"render_submode":14}
// set: {"curve_mode":10,"a":1,"b":2,"c":3,"render_mode":7,"render_submode":16}
// set: {"curve_mode":11,"a":3,"b":5,"c":2,"render_mode":8,"render_submode":18}
// set: {"curve_mode":12,"render_mode":23,"render_submode":0,"line_count":200}
// set: {"curve_mode":13,"a":3,"b":1.5,"render_mode":24}
// set: {"curve_mode":14,"a":4,"b":1.25,"render_mode":17,"render_submode":15}
// set: {"curve_mode":15,"a":5,"b":3,"c":2,"render_mode":18}
// set: {"curve_mode":16,"a":5,"b":3,"c":3,"render_mode":20}
// set: {"curve_mode":17,"a":1,"b":0.8,"c":0.6,"d":3,"render_mode":1}
// set: {"curve_mode":18,"a":5,"b":2,"c":6,"d":2,"e":1,"f":1,"g":1,"h":1.2,"render_mode":1}
// set: {"curve_mode":7,"a":3,"b":1,"c":0.5,"render_mode":1}
// set: {"curve_mode":3,"a":5,"b":3,"cosets_mode":1,"theta_step_size":72,"line_count":360}
// set: {"curve_mode":3,"a":5,"b":3,"cosets_mode":2,"theta_step_size":60,"line_count":180}
// set: {"curve_mode":3,"a":5,"b":3,"cosets_mode":3,"theta_step_size":45,"line_count":120}
// set: {"curve_mode":3,"a":4,"b":3,"meta_mode":1,"meta_min_step":30,"meta_max_step":45,"meta_step_diff":1,"irrationalize":2}
// set: {"curve_mode":3,"a":4,"b":3,"meta_mode":9,"meta_min_step":2,"meta_max_step":6,"meta_step_diff":1}
// set: {"curve_mode":3,"a":4,"b":3,"meta_mode":8,"meta_min_step":0,"meta_max_step":20,"meta_step_diff":2,"direct_color_measure":4,"direct_color_gradient":1}
// set: {"curve_mode":3,"a":4,"b":3,"meta_mode":10,"meta_min_step":0,"meta_max_step":1,"meta_step_diff":0.1,"render_mode":5}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":1,"direct_color_gradient":1,"direct_color_thresholding":1,"color_low_threshold":0.6,"color_high_threshold":1.3}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":2,"direct_color_gradient":2,"direct_color_thresholding":1,"color_low_threshold":0.2,"color_high_threshold":0.6}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":10,"direct_color_gradient":3,"direct_color_thresholding":1,"color_low_threshold":1.0,"color_high_threshold":4.0}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":11,"direct_color_gradient":4,"direct_color_thresholding":1,"color_low_threshold":-20,"color_high_threshold":20}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":8,"direct_color_gradient":5,"render_mode":2}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":9,"direct_color_gradient":1,"render_mode":4}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":6,"direct_color_gradient":2,"direct_color_thresholding":1,"color_low_threshold":0.1,"color_high_threshold":0.9,"render_mode":2,"render_submode":15}
// set: {"curve_mode":3,"a":5,"b":3,"direct_color_measure":3,"direct_color_gradient":1,"direct_color_thresholding":1,"color_low_threshold":0.5,"color_high_threshold":2.5}
// set: {"curve_mode":3,"a":5,"b":3,"number_of_filters":1,"filter1_mode":1,"filter1_measure":1,"filter1_low_threshold":0.5,"filter1_high_threshold":1.5}
// set: {"curve_mode":3,"a":5,"b":3,"number_of_filters":2,"filter1_mode":1,"filter1_measure":2,"filter1_low_threshold":0.2,"filter1_high_threshold":0.7,"filter2_operator":1,"filter2_mode":4,"filter2_measure":7,"filter2_low_threshold":0.3,"filter2_high_threshold":0.6}
// set: {"curve_mode":3,"a":5,"b":3,"number_of_filters":3,"filter1_mode":2,"filter1_measure":3,"filter1_low_threshold":0.5,"filter1_high_threshold":2,"filter2_operator":2,"filter2_mode":3,"filter2_measure":8,"filter2_low_threshold":0.1,"filter2_high_threshold":0.5,"filter3_operator":3,"filter3_mode":4,"filter3_measure":9,"filter3_low_threshold":0.0,"filter3_high_threshold":0.3}
// set: {"curve_mode":3,"a":5,"b":3,"number_of_filters":2,"filter1_mode":1,"filter1_measure":5,"filter1_low_threshold":0.3,"filter1_high_threshold":0.9,"filter2_operator":4,"filter2_mode":1,"filter2_measure":6,"filter2_low_threshold":0.1,"filter2_high_threshold":1.0,"render_mode":2,"render_submode":15}
// set: {"curve_mode":3,"a":5,"b":3,"randomize":1,"diff_mode":1}
float tStep = TABLE(0), tInit = TABLE(1), cyc = TABLE(2);
float ca = __maurer_lines_a, cb = __maurer_lines_b, cc = __maurer_lines_c, cd = __maurer_lines_d;
float ce = __maurer_lines_e, cf = __maurer_lines_f, cg = __maurer_lines_g, ch = __maurer_lines_h;
float rm1 = __maurer_lines_render_modifier1, rm2 = __maurer_lines_render_modifier2, rm3 = __maurer_lines_render_modifier3;
int cmode = (int)__maurer_lines_curve_mode, rmode = (int)__maurer_lines_render_mode, smode = (int)__maurer_lines_render_submode;
int tmode = (int)__maurer_lines_tangent_submode;
// setValues(): cosets, then the meta mode
int cosets = (int)__maurer_lines_cosets_mode;
if (cosets != 0) {
  tStep = TABLE(3);
  cyc = TABLE(4);
  float cgcd = TABLE(5);
  if (cgcd == 1.0) tInit = 0.0;
  else if (cosets == 1) {
    float cid = floorf(RANDFLOAT() * cgcd);
    tInit = 2.0 * M_PI * (cid / TABLE(6));
  } else if (cosets == 2 || cosets == 3) {
    float cid = floorf(RANDFLOAT() * cgcd);
    tInit = TABLE(7) * 2.0 * M_PI * (cid / TABLE(6));
  }
}
int meta = (int)__maurer_lines_meta_mode;
float metaStep = 0.0;
if (meta != 0) {
  metaStep = (float)(int)(RANDFLOAT() * TABLE(8));
  float mv = __maurer_lines_meta_min_step + metaStep * __maurer_lines_meta_step_diff;
  if (meta == 1) {
    float lo = mv;
    if (__maurer_lines_irrationalize != 0.0) lo += __maurer_lines_irrationalize * 0.01 * 2.718281828459045;
    tStep = 2.0 * M_PI * (lo / 360.0);
    cyc = (__maurer_lines_line_count * tStep) / (2.0 * M_PI);
  } else if (meta == 8) tInit = 2.0 * M_PI * (mv / 360.0);
  else if (meta == 2) ca = mv;
  else if (meta == 3) cb = mv;
  else if (meta == 4) cc = mv;
  else if (meta == 5) cd = mv;
  else if (meta == 6) ce = mv;
  else if (meta == 7) cf = mv;
  else if (meta == 9) { ca = mv; cb = __maurer_lines_b + metaStep * __maurer_lines_meta_step_diff; }
  else if (meta == 10) rm1 = mv;
  else if (meta == 11) rm2 = mv;
  else if (meta == 12) rm3 = mv;
}
float xin = __x, yin = __y;
float tin = (int)__maurer_lines_randomize >= 1 ? RANDFLOAT() * 2.0 * M_PI : atan2f(yin, xin);
float t = cyc * tin;
float2 cp = ml_curve(cmode, t, ca, cb, cc, cd, ce, cf, cg, ch);
float stepNum = floorf(t / tStep);
float theta1 = stepNum * tStep + tInit;
float theta2 = theta1 + tStep;
float2 e1 = ml_curve(cmode, theta1, ca, cb, cc, cd, ce, cf, cg, ch);
float2 e2 = ml_curve(cmode, theta2, ca, cb, cc, cd, ce, cf, cg, ch);
float x1 = e1.x, y1 = e1.y, x2 = e2.x, y2 = e2.y;
float ydiff = y2 - y1, xdiff = x2 - x1;
float slope = ydiff / xdiff;
float icpt = y1 - slope * x1;
float pa1 = atan2f(y1, x1), pa2 = atan2f(y2, x2);
if (pa1 < 0.0) pa1 += 2.0 * M_PI;
if (pa2 < 0.0) pa2 += 2.0 * M_PI;
float pointAngle = fabsf(pa2 - pa1);
if (pointAngle > M_PI) pointAngle = 2.0 * M_PI - pointAngle;
float rawAngle = atan2f(ydiff, xdiff);
float lineAngle = fabsf(fabsf(rawAngle) - M_PI / 2.0) / (M_PI / 2.0);
float lineLen = sqrtf(xdiff * xdiff + ydiff * ydiff);
float lineDelta = 0.0;
float midlen = lineLen / 2.0;
float xmid = (x1 + x2) / 2.0, ymid = (y1 + y2) / 2.0;
float xout = 0.0, yout = 0.0, zout = 0.0;
int useRender = 1;
float showP = __maurer_lines_show_points, showC = __maurer_lines_show_curve;
if (showP > 0.0 || showC > 0.0) {
  float rnd = RANDFLOAT();
  float rand2 = RANDFLOAT();
  if (rand2 <= showP) {
    useRender = 0;
    float xo = 0.0, yo = 0.0, pth = TABLE(10);
    if (pth != 0.0) { float ro = RANDFLOAT() * pth; float ra = RANDFLOAT() * 2.0 * M_PI; xo = ro * cosf(ra); yo = ro * sinf(ra); }
    if (rnd <= showP / 2.0) { xout = x1 + xo; yout = y1 + yo; } else { xout = x2 + xo; yout = y2 + yo; }
    zout = 0.0;
  } else if (rand2 <= showP + showC) {
    useRender = 0;
    float cth = TABLE(11);
    if (cth != 0.0) { xout = cp.x + (RANDFLOAT() - 0.5) * cth; yout = cp.y + (RANDFLOAT() - 0.5) * cth; }
    else { xout = cp.x; yout = cp.y; }
    zout = 0.0;
  } else { useRender = 1; xout = 0.0; yout = 0.0; }
}
if (useRender == 1) {
  float t1 = RANDFLOAT();
  float mx = x1 * (1.0 - t1) + x2 * t1, my = y1 * (1.0 - t1) + y2 * t1;
  lineDelta = t1 * lineLen;
  if (rmode == 1 || rmode == 0) { xout = mx; yout = my; }
  else if (rmode == 2) {
    float ang = t1 * 2.0 * M_PI, rad = midlen;
    if (smode == 15) {
      float md = rad * cosf(ang);
      zout = rad * sinf(ang);
      xout = xmid + md * cosf(rawAngle);
      yout = ymid + md * sinf(rawAngle);
    } else {
      xout = xmid + rad * sinf(ang);
      yout = ymid + rad * cosf(ang);
    }
    lineDelta = sqrtf((x1 - xout) * (x1 - xout) + (y1 - yout) * (y1 - yout));
  } else if (rmode == 5) {
    float bt = t1, ax, ay;
    if (rm1 != 1.0 || rm2 != 1.0) {
      float mrad = sqrtf(xmid * xmid + ymid * ymid), mang = atan2f(ymid, xmid);
      float crad = (1.0 - rm1) * mrad, cang = mang + (2.0 * M_PI - rm2 * 2.0 * M_PI);
      float cx = crad * cosf(cang), cy = crad * sinf(cang);
      ax = (1.0 - bt) * (1.0 - bt) * x1 + 2.0 * (1.0 - bt) * bt * cx + bt * bt * x2;
      ay = (1.0 - bt) * (1.0 - bt) * y1 + 2.0 * (1.0 - bt) * bt * cy + bt * bt * y2;
    } else {
      ax = (1.0 - bt) * (1.0 - bt) * x1 + bt * bt * x2;
      ay = (1.0 - bt) * (1.0 - bt) * y1 + bt * bt * y2;
    }
    if (smode == 15) {
      zout = ay;
      float xo = lineDelta / sqrtf(1.0 + slope * slope);
      if (x2 < x1) xo = -xo;
      float yo = fabsf(slope * xo);
      if (y2 < y1) yo = -yo;
      xout = x1 + xo; yout = y1 + yo;
    } else if (smode == 17) {
      xout = ax;
      yout = slope * xout + icpt;
      zout = (ax - x1) * sinf(-rawAngle) + (ay - y1) * cosf(-rawAngle);
    } else { xout = ax; yout = ay; }
  } else if (rmode == 3) {
    float ang = t1 * 2.0 * M_PI;
    if (smode == 15) {
      float dfm = (midlen * rm1) * cosf(ang);
      lineDelta = midlen - dfm;
      float rpo = (midlen * (rm2 / 2.0)) * sinf(ang);
      float lo = dfm + x1 - midlen;
      xout = x1 + (lo - x1) * cosf(rawAngle + M_PI);
      yout = y1 + (lo - x1) * sinf(rawAngle + M_PI);
      zout = rpo;
    } else {
      float rlo = (midlen * rm1) * cosf(ang);
      lineDelta = midlen * cosf(ang);
      float rpo = (midlen * (rm2 / 2.0)) * sinf(ang);
      float lo = rlo + x1 - midlen, po = rpo + y1;
      xout = x1 + (lo - x1) * cosf(rawAngle + M_PI) - (po - y1) * sinf(rawAngle + M_PI);
      yout = y1 + (lo - x1) * sinf(rawAngle + M_PI) + (po - y1) * cosf(rawAngle + M_PI);
    }
  } else if (rmode == 4) {
    float amp = (lineLen / 4.0) * rm1, freq = rm2, ang = t1 * 2.0 * M_PI;
    float rlo = ang * (lineLen / (2.0 * M_PI));
    lineDelta = rlo;
    float epo = amp * cosf(M_PI * freq);
    float rpo = amp * cosf((ang - M_PI) * freq) - epo;
    float lo = rlo + x1, po = rpo + y1;
    float nx = x1 + (lo - x1) * cosf(rawAngle) - (po - y1) * sinf(rawAngle);
    float ny = y1 + (lo - x1) * sinf(rawAngle) + (po - y1) * cosf(rawAngle);
    if (smode == 15) {
      xout = x1 + rlo * cosf(rawAngle); yout = slope * xout + icpt; zout = rpo;
    } else if (smode == 17) {
      xout = x1 + rlo * cosf(rawAngle); yout = slope * xout + icpt;
      zout = RANDFLOAT() < 0.5 ? rpo : -rpo;
    } else { xout = nx; yout = ny; }
  } else if (rmode == 9) {
    float2 e0 = ml_curve(cmode, theta1 - tStep, ca, cb, cc, cd, ce, cf, cg, ch);
    float2 e3 = ml_curve(cmode, theta2 + tStep, ca, cb, cc, cd, ce, cf, cg, ch);
    float x0 = e0.x, y0 = e0.y, x3 = e3.x, y3 = e3.y;
    float n10 = sqrtf((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
    float n21 = sqrtf((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1));
    float n20 = sqrtf((x2 - x0) * (x2 - x0) + (y2 - y0) * (y2 - y0));
    float n32 = sqrtf((x3 - x2) * (x3 - x2) + (y3 - y2) * (y3 - y2));
    float n31 = sqrtf((x3 - x1) * (x3 - x1) + (y3 - y1) * (y3 - y1));
    float vax = (x1 - x0) / n10, vay = (y1 - y0) / n10;
    float vcx = (x2 - x0) / n20, vcy = (y2 - y0) / n20;
    float vdx = (x3 - x2) / n32, vdy = (y3 - y2) / n32;
    float vex = (x3 - x1) / n31, vey = (y3 - y1) / n31;
    float a1 = acosf(vax * vcx + vay * vcy);
    float a2 = acosf(vex * vdx + vey * vdy);
    float u = t1, cu = cosf(u * M_PI / 2.0), su = sinf(u * M_PI / 2.0);
    float au = a1 * cu * cu + a2 * su * su;
    float pd = n21 * sinf(u * au) / sinf(au);
    float pa = -((1.0 - u) * au);
    float lx = x1 + (x2 - x1) * pd / n21, ly = y1 + (y2 - y1) * pd / n21;
    xout = x1 + (lx - x1) * cosf(pa) - (ly - y1) * sinf(pa);
    yout = y1 + (lx - x1) * sinf(pa) + (ly - y1) * cosf(pa);
  } else if (rmode == 11 || rmode == 12 || rmode == 6 || rmode == 7 || rmode == 8 || rmode == 13 || rmode == 14 || rmode == 15 || rmode == 16 || rmode == 22 || rmode == 23 || rmode == 24) {
    float tt2 = t1 * t1, tt3 = t1 * t1 * t1;
    float h00 = 2.0 * tt3 - 3.0 * tt2 + 1.0, h10 = tt3 - 2.0 * tt2 + t1, h01 = -2.0 * tt3 + 3.0 * tt2, h11 = tt3 - tt2;
    float2 e0 = ml_curve(cmode, theta1 - tStep, ca, cb, cc, cd, ce, cf, cg, ch);
    float2 e3 = ml_curve(cmode, theta2 + tStep, ca, cb, cc, cd, ce, cf, cg, ch);
    float x0 = e0.x, y0 = e0.y, x3 = e3.x, y3 = e3.y;
    if (rmode == 6 || rmode == 22) { x0 = e0.y; y0 = e0.x; x3 = e3.y; y3 = e3.x; }
    else if (rmode == 7 || rmode == 23) { x0 = e3.x; y0 = e3.y; x3 = e0.x; y3 = e0.y; }
    else if (rmode == 8 || rmode == 24) { x0 = e3.y; y0 = e3.x; x3 = e0.y; y3 = e0.x; }
    float m1x, m1y, m2x, m2y;
    if (rmode == 13 || rmode == 14 || rmode == 15) {
      float alpha = rmode == 15 ? 0.5 : rmode == 14 ? 1.0 : rm2;
      float dt0 = powf((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0), alpha / 2.0);
      float dt1 = powf((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1), alpha / 2.0);
      float dt2 = powf((x3 - x2) * (x3 - x2) + (y3 - y2) * (y3 - y2), alpha / 2.0);
      m1x = (x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1;
      m1y = (y1 - y0) / dt0 - (y2 - y0) / (dt0 + dt1) + (y2 - y1) / dt1;
      m2x = (x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2;
      m2y = (y2 - y1) / dt1 - (y3 - y1) / (dt1 + dt2) + (y3 - y2) / dt2;
      float ts = dt1 * (1.0 - rm1);
      m1x *= ts; m1y *= ts; m2x *= ts; m2y *= ts;
    } else if (rmode == 16 || rmode == 22 || rmode == 23 || rmode == 24) {
      float c110 = (1.0 - rm1) * (1.0 + rm3) * (1.0 + rm2) / 2.0;
      float c121 = (1.0 - rm1) * (1.0 - rm3) * (1.0 - rm2) / 2.0;
      float c221 = (1.0 - rm1) * (1.0 + rm3) * (1.0 - rm2) / 2.0;
      float c232 = (1.0 - rm1) * (1.0 - rm3) * (1.0 + rm2) / 2.0;
      m1x = c110 * (x1 - x0) + c121 * (x2 - x1);
      m2x = c221 * (x2 - x1) + c232 * (x3 - x2);
      m1y = c110 * (y1 - y0) + c121 * (y2 - y1);
      m2y = c221 * (y2 - y1) + c232 * (y3 - y2);
    } else {
      m1x = 0.5 * (x2 - x0); m2x = 0.5 * (x3 - x1); m1y = 0.5 * (y2 - y0); m2y = 0.5 * (y3 - y1);
      float ts = rmode == 12 ? 1.0 : 1.0 - rm1;
      m1x *= ts; m1y *= ts; m2x *= ts; m2y *= ts;
    }
    xout = h00 * x1 + h10 * m1x + h01 * x2 + h11 * m2x;
    yout = h00 * y1 + h10 * m1y + h01 * y2 + h11 * m2y;
  } else if (rmode == 10 || (rmode >= 17 && rmode <= 21)) {
    float tt2 = t1 * t1, tt3 = t1 * t1 * t1;
    float h00 = 2.0 * tt3 - 3.0 * tt2 + 1.0, h10 = tt3 - 2.0 * tt2 + t1, h01 = -2.0 * tt3 + 3.0 * tt2, h11 = tt3 - tt2;
    float dt1 = theta1, dt2 = theta2;
    if (tmode == 10) { dt1 = theta1 - (rm2 / 360.0) * 2.0 * M_PI; dt2 = theta2 + (rm2 / 360.0) * 2.0 * M_PI; }
    else if (tmode == 11) { dt1 = theta1 - rm2 * tStep; dt2 = theta2 + rm2 * tStep; }
    float tan1x, tan1y, tan2x, tan2y;
    int hasTan = 1;
    if (rmode >= 17) {
      float k = ca / cb;
      tan1x = -(cosf(k * dt1) + cc) * sinf(dt1); tan1y = (cosf(k * dt1) + cc) * cosf(dt1);
      tan2x = -(cosf(k * dt2) + cc) * sinf(dt2); tan2y = (cosf(k * dt2) + cc) * cosf(dt2);
      if (rmode == 18) { tan1x = -tan1x; tan2x = -tan2x; }
      else if (rmode == 19) { tan1y = -tan1y; tan2y = -tan2y; }
      else if (rmode == 20) { tan1x = -tan1x; tan2x = -tan2x; tan1y = -tan1y; tan2y = -tan2y; }
      else if (rmode == 21) { float q = tan1x; tan1x = tan2x; tan2x = q; q = tan1y; tan1y = tan2y; tan2y = q; }
    } else if (cmode == 3) {
      float2 d1 = ml_deriv(dt1, ca, cb, cc), d2 = ml_deriv(dt2, ca, cb, cc);
      tan1x = d1.x; tan1y = d1.y; tan2x = d2.x; tan2y = d2.y;
    } else { hasTan = 0; tan1x = 0.0; tan1y = 0.0; tan2x = 0.0; tan2y = 0.0; }
    if (hasTan == 0) { xout = xin; yout = yin; }
    else {
      float ts = (tmode == 3 || tmode == 4 || tmode == 7 || tmode == 8) ? 1.0 : theta2 - theta1;
      float dx1, dy1, dx2, dy2;
      if (tmode == 5 || tmode == 6 || tmode == 7 || tmode == 8) {
        float ro = -M_PI / 2.0;
        dx1 = x1 + (tan1x - x1) * cosf(ro) - (tan1y - y1) * sinf(ro);
        dy1 = y1 + (tan1x - x1) * sinf(ro) + (tan1y - y1) * cosf(ro);
        dx2 = x2 + (tan2x - x2) * cosf(ro) - (tan2y - y2) * sinf(ro);
        dy2 = y2 + (tan2x - x2) * sinf(ro) + (tan2y - y2) * cosf(ro);
      } else if (tmode == 9) {
        float r1 = (rm2 / 360.0) * 2.0 * M_PI, r2 = (rm3 / 360.0) * 2.0 * M_PI;
        dx1 = x1 + (tan1x - x1) * cosf(r1) - (tan1y - y1) * sinf(r1);
        dy1 = y1 + (tan1x - x1) * sinf(r1) + (tan1y - y1) * cosf(r1);
        dx2 = x2 + (tan2x - x2) * cosf(r2) - (tan2y - y2) * sinf(r2);
        dy2 = y2 + (tan2x - x2) * sinf(r2) + (tan2y - y2) * cosf(r2);
      } else if (tmode == 12) {
        dx1 = tan1x * rm2; dx2 = tan2x * rm2; dy1 = tan1y * rm3; dy2 = tan2y * rm3;
      } else { dx1 = tan1x; dy1 = tan1y; dx2 = tan2x; dy2 = tan2y; }
      if (tmode == 2 || tmode == 6 || tmode == 4 || tmode == 8) {
        float s1 = sqrtf(dx1 * dx1 + dy1 * dy1), s2 = sqrtf(dx2 * dx2 + dy2 * dy2);
        dx1 /= s1; dy1 /= s1; dx2 /= s2; dy2 /= s2;
      }
      ts = (1.0 - rm1) * ts;
      xout = h00 * x1 + h10 * dx1 * ts + h01 * x2 + h11 * dx2 * ts;
      yout = h00 * y1 + h10 * dy1 * ts + h01 * y2 + h11 * dy2 * ts;
    }
  } else if (rmode == 25) {
    if (cmode != 3) { xout = xin; yout = yin; }
    else {
      float w0 = theta1, w1 = theta2;
      float2 d1 = ml_deriv(w0, ca, cb, cc), d2 = ml_deriv(w1, ca, cb, cc);
      float w = theta1 + t1 * (theta2 - theta1);
      float tw = (w - w0) / (w1 - w0), tw1 = (w1 - w) / (w1 - w0), tw0 = (w0 - w) / (w0 - w1);
      xout = (1.0 + 2.0 * tw) * tw1 * tw1 * x1 + (w - w0) * tw1 * tw1 * d1.x + (1.0 + 2.0 * tw1) * tw0 * tw0 * x2 + (w - w1) * tw0 * tw0 * d2.x;
      yout = (1.0 + 2.0 * tw) * tw1 * tw1 * y1 + (w - w0) * tw1 * tw1 * d1.y + (1.0 + 2.0 * tw1) * tw0 * tw0 * y2 + (w - w1) * tw0 * tw0 * d2.y;
    }
  } else { xout = mx; yout = my; }
  // render submodes
  int odd = fabsf(stepNum - 2.0 * floorf(stepNum * 0.5)) > 0.5 ? 1 : 0;
  float den = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  if (smode == 2 || (smode == 3 && RANDFLOAT() < 0.5) || (smode == 4 && odd == 1)) {
    float bc = ((x2 - x1) * (xout - x1) + (y2 - y1) * (yout - y1)) / den;
    xout = 2.0 * (x1 + (x2 - x1) * bc) - xout;
    yout = 2.0 * (y1 + (y2 - y1) * bc) - yout;
  } else if (smode == 5 || smode == 9) {
    float ox = smode == 9 ? cp.x : mx, oy = smode == 9 ? cp.y : my;
    float rf = RANDFLOAT();
    xout = xout * (1.0 - rf) + ox * rf; yout = yout * (1.0 - rf) + oy * rf;
  } else if (smode == 13) {
    float rf = RANDFLOAT();
    xout = mx * (1.0 - rf) + cp.x * rf; yout = my * (1.0 - rf) + cp.y * rf;
  } else if (smode == 14) {
    float rf = RANDFLOAT();
    xout = mx * (1.0 - rf) + cp.y * rf; yout = my * (1.0 - rf) + cp.x * rf;
  } else if (smode == 6 || smode == 10 || smode == 7 || smode == 11 || smode == 8 || smode == 12) {
    float ox = (smode == 10 || smode == 11 || smode == 12) ? cp.x : mx, oy = (smode == 10 || smode == 11 || smode == 12) ? cp.y : my;
    int refl = 1;
    if (smode == 7 || smode == 11) refl = RANDFLOAT() < 0.5 ? 1 : 0;
    else if (smode == 8 || smode == 12) refl = odd;
    if (refl == 1) {
      float bc = ((x2 - x1) * (xout - x1) + (y2 - y1) * (yout - y1)) / den;
      xout = 2.0 * (x1 + (x2 - x1) * bc) - xout;
      yout = 2.0 * (y1 + (y2 - y1) * bc) - yout;
    }
    float rf = RANDFLOAT();
    xout = xout * (1.0 - rf) + ox * rf; yout = yout * (1.0 - rf) + oy * rf;
  }
  float lth = TABLE(9);
  if (lth != 0.0) { xout += (RANDFLOAT() - 0.5) * lth; yout += (RANDFLOAT() - 0.5) * lth; }
}
// filters
int SB = TABLEI(13);
int fcount = TABLEI(12);
int pass = 1;
for (int fi = 0; fi < fcount; fi++) {
  int fo = 16 + 5 * fi;
  int fmode = TABLEI(fo);
  if (fmode == 0) continue;
  int fmeas = TABLEI(fo + 1), fop = TABLEI(fo + 2);
  float flow = TABLE(fo + 3), fhigh = TABLE(fo + 4);
  float val = lineLen;
  int arr = 0;
  if (fmeas == 2) { val = lineAngle; arr = 1; }
  else if (fmeas == 3) { val = pointAngle; arr = 2; }
  else if (fmeas == 7) { val = lineDelta; arr = -1; }
  else if (fmeas == 8) { val = fabsf(lineDelta - midlen); arr = -1; }
  else if (fmeas == 9) { val = fminf(lineDelta, lineLen - lineDelta); arr = -1; }
  else if (fmeas == 5) val = zout + lineLen / 2.0;
  else if (fmeas == 6) val = fabsf(zout) * 2.0;
  float lt = flow, ht = fhigh;
  if (fmode == 3 || fmode == 4) {
    if (fmeas == 7) { lt = flow * lineLen; ht = fhigh * lineLen; }
    else if (fmeas == 8 || fmeas == 9) { lt = flow * midlen; ht = fhigh * midlen; }
    else {
      int li = (flow <= 0.0 || flow >= 1.0) ? 0 : (int)(flow * 1000.0);
      int hi = (fhigh >= 1.0 || fhigh <= 0.0) ? 999 : (int)(fhigh * 1000.0);
      lt = TABLE(SB + 1000 * arr + li); ht = TABLE(SB + 1000 * arr + hi);
    }
  }
  int inband = (val >= lt && val <= ht) ? 1 : 0;
  int cur = (fmode == 2 || fmode == 4) ? 1 - inband : inband;
  if (fi == 0) pass = cur;
  else if (fop == 1) pass = (pass == 1 || cur == 1) ? 1 : 0;
  else if (fop == 2) pass = pass != cur ? 1 : 0;
  else if (fop == 3) pass = (pass == 1 && cur == 0) ? 1 : 0;
  else if (fop == 4) pass = (pass == 0 && cur == 1) ? 1 : 0;
  else pass = (pass == 1 && cur == 1) ? 1 : 0;
}
__doHide = pass == 0;
if ((int)__maurer_lines_diff_mode >= 1) {
  __px = __x + __maurer_lines * (xout - __x);
  __py = __y + __maurer_lines * (yout - __y);
  __pz = __z + __maurer_lines * (zout - __z);
} else {
  __px += __maurer_lines * xout;
  __py += __maurer_lines * yout;
  __pz += __maurer_lines * zout;
}
// direct colour
int dcm = (int)__maurer_lines_direct_color_measure, dcg = (int)__maurer_lines_direct_color_gradient;
if (dcm != 0 && dcg != 0) {
  float val = lineLen;
  int arr = 0;
  if (dcm == 10) { float2 sd = ml_deriv(theta1, ca, cb, cc); val = cmode == 3 ? sqrtf(sd.x * sd.x + sd.y * sd.y) : 0.0; arr = 3; }
  else if (dcm == 11) { val = theta1 / (2.0 * M_PI); arr = 4; }
  else if (dcm == 2) { val = lineAngle; arr = 1; }
  else if (dcm == 3) { val = pointAngle; arr = 2; }
  else if (dcm == 7) { val = lineDelta; arr = -1; }
  else if (dcm == 8) { val = fabsf(lineDelta - midlen); arr = -1; }
  else if (dcm == 4 && meta != 0) { val = metaStep; arr = -1; }
  else if (dcm == 5) val = zout + lineLen / 2.0;
  else if (dcm == 6) val = fabsf(zout) * 2.0;
  else if (dcm == 9) { val = fminf(lineDelta, lineLen - lineDelta); arr = -1; }
  float clo = __maurer_lines_color_low_threshold, chi = __maurer_lines_color_high_threshold;
  float lowv, highv;
  if (dcm == 4 && meta != 0) { lowv = 0.0; highv = TABLE(8); }
  else {
    if ((int)__maurer_lines_direct_color_thresholding == 0) {
      if (dcm == 7) { lowv = clo * lineLen; highv = chi * lineLen; }
      else if (dcm == 8 || dcm == 9) { lowv = clo * midlen; highv = chi * midlen; }
      else {
        int li = (clo < 0.0 || clo >= 1.0) ? 0 : (int)(clo * 1000.0);
        int hi = (chi >= 1.0 || chi < 0.0) ? 999 : (int)(chi * 999.0);
        lowv = TABLE(SB + 1000 * arr + li); highv = TABLE(SB + 1000 * arr + hi);
      }
    } else { lowv = clo; highv = chi; }
    if (lowv > highv) { float q = lowv; lowv = highv; highv = q; }
  }
  float base;
  if (val < lowv) base = 0.0;
  else if (val >= highv) base = 255.0;
  else base = ((val - lowv) / (highv - lowv)) * 255.0;
  if (dcg == 1) {
    __useRgb = false;
    __pal = fminf(fmaxf(base / 255.0, 0.0), 1.0);
  } else if (dcg == 2) {
    __useRgb = false;
    float rng = highv - lowv;
    if (val < lowv) { float q = lowv - val; val = highv - (q - rng * truncf(q / rng)); }
    else if (val > highv) { float q = val - lowv; val = lowv + (q - rng * truncf(q / rng)); }
    __pal = fminf(fmaxf((val - lowv) / rng, 0.0), 1.0);
  } else if (dcg >= 3 && dcg <= 5) {
    // 0..255 channels, as the shader carries them (c_dc8: floor(v * 256)), rounded
    float lo8 = (base + 0.5) / 256.0, hi8 = (255.0 - base + 0.5) / 256.0, z8 = 0.5 / 256.0;
    __useRgb = true;
    if (dcg == 3) { __colorR = lo8; __colorG = hi8; __colorB = z8; }
    else if (dcg == 4) { __colorR = lo8; __colorG = z8; __colorB = hi8; }
    else { __colorR = z8; __colorG = hi8; __colorB = lo8; }
  }
}
// helpers
__device__ float2 ml_curve(int m, float t, float a, float b, float c, float d, float e, float f, float g, float h) {
  float x, y;
  if (m == 1) {
    float n = floorf(a);
    float th = fabsf(fmodf(t, 2.0 * M_PI));
    float r = cosf(M_PI / n) / cosf(fmodf(th, 2.0 * M_PI / n) - M_PI / n);
    x = r * cosf(th); y = r * sinf(th);
  } else if (m == 2) { x = a * cosf(t); y = b * sinf(t); }
  else if (m == 3) { float k = a / b; float r = cosf(k * t) + c; x = r * cosf(t); y = r * sinf(t); }
  else if (m == 4) { x = (a + b) * cosf(t) - c * cosf(((a + b) / b) * t); y = (a + b) * sinf(t) - c * sinf(((a + b) / b) * t); }
  else if (m == 5) { x = (a - b) * cosf(t) + c * cosf(((a - b) / b) * t); y = (a - b) * sinf(t) - c * sinf(((a - b) / b) * t); }
  else if (m == 6) { x = sinf(a * t + c); y = sinf(b * t); }
  else if (m == 7) { float k = a / b; float r = 1.0 / cosf(k * t) + c; x = r * cosf(t); y = r * sinf(t); }
  else if (m == 8) {
    float r = powf(powf(fabsf(cosf(a * t / 4.0)), c) + powf(fabsf(sinf(a * t / 4.0)), d), -1.0 / b);
    x = r * cosf(t); y = r * sinf(t);
  } else if (m == 9) { float r = 2.0 + sinf(a * t) / 2.0; float t2 = t + sinf(b * t) / c; x = r * cosf(t2); y = r * sinf(t2); }
  else if (m == 10) { x = cosf(t) / a + cosf(6.0 * t) / b + sinf(14.0 * t) / c; y = sinf(t) / a + sinf(6.0 * t) / b + cosf(14.0 * t) / c; }
  else if (m == 11) { x = sinf(a * t) * cosf(c * t); y = sinf(b * t) * sinf(c * t); }
  else if (m == 12) { float s12 = sinf(t / 12.0); float r = 0.5 * (expf(cosf(t)) - 2.0 * cosf(4.0 * t) - s12 * s12 * s12 * s12 * s12); x = r * sinf(t); y = r * cosf(t); }
  else if (m == 13) { float r = (1.0 - cosf(a * t)) + (1.0 - cosf(a * b * t)); x = r * cosf(t); y = r * sinf(t); }
  else if (m == 14) { float r = (1.0 - cosf(a * t)) - (1.0 - cosf(a * b * t)); x = r * cosf(t); y = r * sinf(t); }
  else if (m == 15) { float k = a / b; float r = (cosf(k * t) + cosf(c * k * t)) / 2.0; x = r * cosf(t); y = r * sinf(t); }
  else if (m == 16) { float k = a / b; float r = (cosf(k * t) - cosf(c * k * t)) / 2.0; x = r * cosf(t); y = r * sinf(t); }
  else if (m == 17) {
    float ct = cosf(t), st = sinf(t);
    x = powf(fabsf(ct), 2.0 / c) * a * (ct > 0.0 ? 1.0 : ct < 0.0 ? -1.0 : 0.0);
    y = powf(fabsf(st), 2.0 / d) * b * (st > 0.0 ? 1.0 : st < 0.0 ? -1.0 : 0.0);
  } else if (m == 18) {
    float k = a / b;
    float ss = powf(powf(fabsf(cosf(c * t / 4.0) / g), e) + powf(fabsf(sinf(c * t / 4.0) / h), f), -1.0 / d);
    float r = cosf(k * t) * ss;
    x = r * cosf(t); y = r * sinf(t);
  } else { x = a * cosf(t); y = a * sinf(t); }
  return make_float2(x, y);
}
// the rhodonea's first derivative (the only curve the Java gives one)
__device__ float2 ml_deriv(float t, float a, float b, float c) {
  float k = a / b;
  return make_float2(-k * sinf(k * t) * cosf(t) - (cosf(k * t) + c) * sinf(t), -k * sinf(k * t) * sinf(t) + (cosf(k * t) + c) * cosf(t));
}
