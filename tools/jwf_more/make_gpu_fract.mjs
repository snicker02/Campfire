// make_gpu_fract.mjs — GPU snippets for JWildfire's escape-time fractal variations (fract_dragon_wf, fract_julia_wf,
// fract_mandelbrot_wf, fract_meteors_wf, fract_pearls_wf, fract_salamander_wf, and fract_formula_julia_wf /
// fract_formula_mand_wf, whose step runs their formula from the variation's table: engine/gpu/gputables.js
// formulaTable), written to tools/gpu_manual:
//
//   node tools/jwf_more/make_gpu_fract.mjs
//
// Written from the Java (AbstractFractWFFunc.transformIterate and each class's Iterator.nextIteration): JWildfire's
// GPU code keeps the iterator in a per-thread struct, which Campfire's GPU dialect doesn't have. Only the normal
// mode: buddhabrot mode keeps an orbit per walker (current and start point, iteration count, a flag), more state
// than a walker carries, so a flame with buddhabrot_mode > 0 renders on the CPU (glslgen.js gpuUnsupportedReason).
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(here, '../gpu_manual');

// nextIteration: (cx, cy) the current point, (sx, sy) the start point, xs / ys set to cx^2 / cy^2 first (bailout
// reads them); P1 / P2 the class's xseed / yseed, POW its power
const STEP = {
  m2: 'float ny = 2.0 * x1 * y1 + sy; x1 = (xs - ys) + sx; y1 = ny;',
  m3: 'float x2 = xs * x1 - 3.0 * x1 * ys + sx; y1 = 3.0 * xs * y1 - ys * y1 + sy; x1 = x2;',
  m4: 'float x2 = xs * xs + ys * ys - 6.0 * xs * ys + sx; y1 = 4.0 * x1 * y1 * (xs - ys) + sy; x1 = x2;',
  mN: `float x2 = x1 * (xs * xs - 10.0 * xs * ys + 5.0 * ys * ys); float y2 = y1 * (ys * ys - 10.0 * xs * ys + 5.0 * xs * xs);
      for (int k = 5; k < pw; k++) { float xa = x1 * x2 - y1 * y2; float ya = x1 * y2 + x2 * y1; x2 = xa; y2 = ya; }
      x1 = x2 + sx; y1 = y2 + sy;`,
  j2: 'float ny = 2.0 * x1 * y1 + p2; x1 = xs - ys + p1; y1 = ny;',
  j3: 'float x2 = xs * x1 - 3.0 * x1 * ys + p1; y1 = 3.0 * xs * y1 - ys * y1 + p2; x1 = x2;',
  j4: 'float x2 = xs * xs + ys * ys - 6.0 * xs * ys + p1; y1 = 4.0 * x1 * y1 * (xs - ys) + p2; x1 = x2;',
  jN: `float x2 = x1 * (xs * xs - 10.0 * xs * ys + 5.0 * ys * ys); float y2 = y1 * (ys * ys - 10.0 * xs * ys + 5.0 * xs * xs);
      for (int k = 5; k < pw; k++) { float xa = x1 * x2 - y1 * y2; float ya = x1 * y2 + x2 * y1; x2 = xa; y2 = ya; }
      x1 = x2 + p1; y1 = y2 + p2;`,
  dragon: 'float x2 = (x1 - xs + ys) * p1 - (y1 - 2.0 * x1 * y1) * p2; y1 = (x1 - xs + ys) * p2 + (y1 - 2.0 * x1 * y1) * p1; x1 = x2;',
  meteors: 'float x2 = (sx * x1 - sy * y1) - (sx * x1 + sy * y1) / (xs + ys); y1 = (sx * y1 + sy * x1) + (sx * y1 - sy * x1) / (xs + ys); x1 = x2;',
  pearls: 'float x2 = p1 * x1 - p2 * y1 - ((p1 * x1 + p2 * y1) / (xs + ys)); y1 = p1 * y1 + p2 * x1 + ((p1 * y1 - p2 * x1) / (xs + ys)); x1 = x2;',
  salamander: 'float x2 = (xs - ys) * p1 - (2.0 * x1 * y1) * p2 - 1.0; y1 = (xs - ys) * p2 + (2.0 * x1 * y1) * p1; x1 = x2;',
};
// name -> [the step (by power for julia / mandelbrot), the seed parameters, sets to check]
const V = {
  fract_mandelbrot_wf: { pw: ['m2', 'm3', 'm4', 'mN'], seeds: false, sets: [{ power: 3 }, { power: 4 }, { power: 6, max_iter: 40 }] },
  fract_julia_wf: { pw: ['j2', 'j3', 'j4', 'jN'], seeds: true, sets: [{ power: 3, xseed: -0.4, yseed: 0.6 }, { power: 4 }, { power: 5, max_iter: 50 }] },
  fract_dragon_wf: { step: 'dragon', seeds: true, sets: [{ xseed: 1.2, yseed: 0.6 }] },
  fract_meteors_wf: { step: 'meteors', seeds: false, sets: [] },
  fract_pearls_wf: { step: 'pearls', seeds: true, sets: [{ xseed: 0.2, yseed: -0.5 }] },
  fract_salamander_wf: { step: 'salamander', seeds: true, sets: [{ xseed: 0.6, yseed: -0.3 }] },
  // the formula with z the current point and c the seed (julia) or the start point (mand)
  fract_formula_julia_wf: { formula: true, seeds: true, pow: true, sets: [{ power: 2, xseed: -0.4, yseed: 0.6 }, { power: 4, max_iter: 50 }] },
  fract_formula_mand_wf: { formula: true, seeds: false, pow: true, sets: [{ power: 3 }, { power: 5, max_iter: 40 }] },
};
// AbstractFractFormulaWFFunc.perform_formula on the table's postfix characters: a stack of complex numbers
const FORMULA_STEP = (cx, cy) => `{
      float stx[20], sty[20];
      int sp = 0;
      int fn = TABLEBI(tb, 0);
      int fi = 0;
      for (int guard = 0; guard < 200; guard++) {
        if (fi >= fn) break;
        float k = 0.0, pnt = 0.0;
        bool number = false;
        for (int g2 = 0; g2 < 100; g2++) {
          int ch = fi < fn ? TABLEBI(tb, 2 + fi) : 0;
          if (!(ch == 46 || (ch >= 48 && ch <= 57))) break;
          number = true;
          if (ch == 46) { pnt = 0.1; fi++; }
          else if (pnt == 0.0) { k = k * 10.0 + (float)(ch - 48); fi++; }
          else { k = k + pnt * (float)(ch - 48); fi++; pnt *= 0.1; }
        }
        if (number && sp < 20) { stx[sp] = k; sty[sp] = 0.0; sp++; }
        int op = fi < fn ? TABLEBI(tb, 2 + fi) : 0;
        fi++;
        if (op == 122) { stx[sp] = x1; sty[sp] = y1; sp++; }
        else if (op == 99) { stx[sp] = ${cx}; sty[sp] = ${cy}; sp++; }
        else if (op == 105) { stx[sp] = 0.0; sty[sp] = 1.0; sp++; }
        else if (op == 110) { stx[sp] = (float)pw; sty[sp] = 0.0; sp++; }
        else if (op == 120) { stx[sp] = x1; sty[sp] = 0.0; sp++; }
        else if (op == 121) { stx[sp] = 0.0; sty[sp] = y1; sp++; }
        else if (op == 97) { stx[sp] = ${cx}; sty[sp] = 0.0; sp++; }
        else if (op == 98) { stx[sp] = 0.0; sty[sp] = ${cy}; sp++; }
        else if (op == 43 || op == 45 || op == 42 || op == 47 || op == 94) {
          sp--; float hx = stx[sp], hy = sty[sp];
          sp--; float ax = stx[sp], ay = sty[sp];
          float rx = 0.0, ry = 0.0;
          if (op == 43) { rx = ax + hx; ry = ay + hy; }
          else if (op == 45) { rx = ax - hx; ry = ay - hy; }
          else if (op == 42) { rx = hx * ax - hy * ay; ry = hx * ay + ax * hy; }
          else if (op == 47) { float da = hx * hx + hy * hy; rx = (ax * hx + ay * hy) / da; ry = (ay * hx - ax * hy) / da; }
          else {
            // z ^ k: k the exponent's real part; a whole k below 2 or above 3 takes ^4 and multiplies on (JWildfire's)
            float kk = hx;
            if (kk == truncf(kk)) {
              if (kk == 2.0) { rx = ax * ax - ay * ay; ry = 2.0 * ax * ay; }
              else if (kk == 3.0) { rx = ax * ax * ax - 3.0 * ax * ay * ay; ry = 3.0 * ax * ax * ay - ay * ay * ay; }
              else {
                rx = ax * ax * ax * ax + ay * ay * ay * ay - 6.0 * ax * ax * ay * ay;
                ry = 4.0 * ax * ay * (ax * ax - ay * ay);
                for (int j = 4; j < 4096; j++) {
                  if ((float)j >= kk) break;
                  float xa = ax * rx - ay * ry;
                  float ya = ax * ry + rx * ay;
                  rx = xa; ry = ya;
                }
              }
            } else {
              float da = powf(ax * ax + ay * ay, kk / 2.0);
              float v = ax == 0.0 ? (ay >= 0.0 ? 0.5 * M_PI : -0.5 * M_PI) : atan2f(ay, ax);
              rx = da * cosf(v * kk); ry = da * sinf(v * kk);
            }
          }
          stx[sp] = rx; sty[sp] = ry; sp++;
        }
        else if (op == 178) { sp--; float hx = stx[sp], hy = sty[sp]; stx[sp] = hx * hx - hy * hy; sty[sp] = 2.0 * hx * hy; sp++; }
        else if (op == 179) { sp--; float hx = stx[sp], hy = sty[sp]; stx[sp] = hx * hx * hx - 3.0 * hx * hy * hy; sty[sp] = 3.0 * hx * hx * hy - hy * hy * hy; sp++; }
      }
      sp--;
      x1 = stx[sp]; y1 = sty[sp];
    }`;
// the common options, checked on every one of them
const COMMON = [
  { z_logscale: 1, z_fill: 0.5, scalez: 2.0, offsetz: 0.1, direct_color: 1 },
  { clip_iter_max: -3, clip_iter_min: 0, max_clip_iter: 5, direct_color: 1, scalez: 1.5 },
  { color_only: 1, direct_color: 1 },
];

for (const [name, v] of Object.entries(V)) {
  const P = (p) => `__${name}_${p}`;
  const stepCode = v.formula ? FORMULA_STEP(v.seeds ? 'p1' : 'sx', v.seeds ? 'p2' : 'sy')
    : v.pw
    ? `if (pw == 2) { ${STEP[v.pw[0]]} } else if (pw == 3) { ${STEP[v.pw[1]]} } else if (pw == 4) { ${STEP[v.pw[2]]} } else { ${STEP[v.pw[3]]} }`
    : STEP[v.step];
  const fn = `${name}_iter`;
  const cls = { fract_formula_julia_wf: 'FractFormulaJuliaWFFunc', fract_formula_mand_wf: 'FractFormulaMandWFFunc' }[name];
  const src = `// ${name} (${cls ? cls : name.replace(/_wf$/, '').replace(/^fract_/, 'Fract').replace(/^Fract(.)/, (m, c) => 'Fract' + c.toUpperCase()) + "WFFunc"}.java), normal mode: escape-time iteration from a random
// start point, kept if its iteration count passes the clip limits. Generated by tools/jwf_more/make_gpu_fract.mjs from
// the Java (AbstractFractWFFunc.transformIterate, Iterator.iterate / nextIteration).
${v.formula ? '// table\n' : ''}${[...v.sets, ...COMMON].map(s => '// set: ' + JSON.stringify(s)).join('\n')}
__doHide = false;
int maxIter = (int)${P('max_iter')};
int mci = (int)${P('max_clip_iter')};
int cmin = (int)${P('clip_iter_min')};
int cmax = (int)${P('clip_iter_max')};
float x0 = 0.0;
float y0 = 0.0;
int iterCount = 0;
bool hide = false;
for (int i = 0; i < mci; i++) {
  if (${P('color_only')} > 0.0) {
    x0 = __x;
    y0 = __y;
  } else {
    x0 = (${P('xmax')} - ${P('xmin')}) * RANDFLOAT() + ${P('xmin')};
    y0 = (${P('ymax')} - ${P('ymin')}) * RANDFLOAT() + ${P('ymin')};
  }
  iterCount = ${fn}(x0, y0, maxIter, ${v.seeds ? `${P('xseed')}, ${P('yseed')}` : '0.0, 0.0'}, ${v.pw || v.pow ? `(int)${P('power')}` : '2'}${v.formula ? ', TBASE()' : ''});
  if ((cmax < 0 && iterCount >= (maxIter + cmax)) || (cmin > 0 && iterCount <= cmin)) {
    if (i == mci - 1) {
      hide = true;
    }
  } else {
    break;
  }
}
if (hide) {
  __doHide = true;
} else {
  float amt = ${P('scale')} * __${name};
  if (${P('color_only')} <= 0.0) {
    __px += amt * (x0 + ${P('offsetx')});
    __py += amt * (y0 + ${P('offsety')});
  }
  float fr = (float)iterCount / (float)maxIter;
  float frp = (float)(iterCount - 1) / (float)maxIter;
  float z;
  if ((int)${P('z_logscale')} == 1) {
    z = amt * (${P('scalez')} / 10.0 * log10f(1.0 + fr) + ${P('offsetz')});
    if (${P('z_fill')} > 0.00000001 && RANDFLOAT() < ${P('z_fill')}) {
      float prevZ = amt * (${P('scalez')} / 10.0 * log10f(1.0 + frp) + ${P('offsetz')});
      z = (prevZ - z) * RANDFLOAT() + z;
    }
  } else {
    z = amt * (${P('scalez')} / 10.0 * fr + ${P('offsetz')});
    if (${P('z_fill')} > 0.00000001 && RANDFLOAT() < ${P('z_fill')}) {
      float prevZ = amt * (${P('scalez')} / 10.0 * frp + ${P('offsetz')});
      z = (prevZ - z) * RANDFLOAT() + z;
    }
  }
  __pz += z;
  if ((int)${P('direct_color')} != 0) {
    __pal += fr;
    if (__pal > 1.0) __pal -= 1.0;
    if (__pal < 0.0) __pal = 0.0;
    else if (__pal > 1.0) __pal = 1.0;
  }
}
// helpers
// Iterator.iterate: the iteration count (one more than the steps taken), bailing out at |z|^2 >= 4
__device__ int ${fn}(float sx, float sy, int maxIter, float p1, float p2, int pw${v.formula ? ', int tb' : ''}) {
  float x1 = sx;
  float y1 = sy;
  float xs = 0.0;
  float ys = 0.0;
  int cnt = 0;
  for (int g = 0; g < 100000; g++) {
    bool go = cnt < maxIter;
    cnt++;
    if (!go || xs + ys >= 4.0) break;
    xs = x1 * x1;
    ys = y1 * y1;
    ${stepCode}
  }
  return cnt;
}
`;
  fs.writeFileSync(path.join(out, name + '.cu'), src);
  console.log('wrote', name);
}
