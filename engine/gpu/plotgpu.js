// plotgpu.js — the formula plots (parplot2d_wf, yplot2d_wf, yplot3d_wf, polarplot2d_wf, polarplot3d_wf,
// isosfplot3d_wf) on the GPU. Their formulas are only known at render time, so the GLSL is built here per variation
// (as JWildfire builds their CUDA code from the formula): the formulas compile to GLSL expressions
// (formula.js compileFormulaGLSL) inside the transform below, written from engine/variations/plots.js. The numeric
// parameters come from the parameter texture like any variation's ([off] amount, then getParameterValues()), so
// changing one doesn't rebuild the shader; the formulas are part of the shader's key (glslgen.js layerKey).
import { createVariation } from '../variations/registry.js';
import { compileFormulaGLSL, compileFormula } from '../variations/formula.js';

const ARGS = {
  parplot2d_wf: ['u', 'v'], yplot2d_wf: ['x'], yplot3d_wf: ['x', 'z'], polarplot2d_wf: ['t'], polarplot3d_wf: ['t', 'u'], isosfplot3d_wf: ['x', 'y', 'z'],
};
const FORMULAS = { parplot2d_wf: ['xformula', 'yformula', 'zformula'] };
const SKIP_EMPTY = new Set(['yplot2d_wf', 'yplot3d_wf', 'polarplot2d_wf', 'polarplot3d_wf']);

export function isPlot(name) { return !!ARGS[name]; }

// the plot as the CPU instance sees it (a preset fills in its formulas and ranges): { names, values, formulas, on }
// on: false when the CPU instance does nothing (empty formulas, or one that doesn't compile)
const cache = new Map();
export function plotInstance(name, v) {
  const key = name + '|' + JSON.stringify(v.params || {}) + '|' + JSON.stringify(v.res || {});
  if (cache.has(key)) return cache.get(key);
  const f = createVariation(name);
  if (v.res && f.setRessource) for (const [rn, rv] of Object.entries(v.res)) { try { f.setRessource(rn, rv); } catch (e) { } }
  for (let k = 0; k < 2; k++) for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  const names = f.getParameterNames(), values = f.getParameterValues().map(Number);
  const fn = FORMULAS[name] || ['formula'];
  const texts = fn.map(r => (f[r] && f[r].length ? f[r] : '0.0'));
  let on = true, glsl = null, err = null;
  if (SKIP_EMPTY.has(name) && fn.every(r => !f[r])) on = false;
  else {
    try { texts.forEach(t => compileFormula(t, ARGS[name])); } catch (e) { on = false; }
    if (on) { try { glsl = texts.map(t => compileFormulaGLSL(t, ARGS[name])); } catch (e) { err = e.message; } }
  }
  const r = { names, values, texts, on, glsl, err };
  cache.set(key, r);
  if (cache.size > 64) cache.delete(cache.keys().next().value);
  return r;
}

// why this plot can't run on the GPU (null: it can)
export function plotProblem(name, v) {
  const pi = plotInstance(name, v);
  return pi.on && !pi.glsl ? `formula: ${pi.err}` : null;
}

// the GLSL for one plot variation: P(i) reads the parameter texture, off its amount's place
export function plotCode(name, v, off, P) {
  const pi = plotInstance(name, v);
  if (!pi.on) return '';
  const A = P(off);
  const p = (n) => P(off + 1 + pi.names.indexOf(n));
  const L = [];
  L.push(`float v_pi = 3.141592653589793;`);
  ['a', 'b', 'c', 'd', 'e', 'f'].forEach(k => L.push(`float v_param_${k} = ${p('param_' + k)};`));
  // ranges as init() takes them (swapped when min > max)
  const range = (lo, hi, nm) => L.push(`float ${nm}_lo = min(${p(lo)}, ${p(hi)}), ${nm}_d = max(${p(lo)}, ${p(hi)}) - ${nm}_lo;`);
  const dc = `${p('direct_color')} > 0.5`, cm = `int(${p('color_mode')})`;
  const clampC = 'S_pal = clamp(S_pal, 0.0, 1.0);';
  const F = pi.glsl;
  if (name === 'parplot2d_wf') {
    range('umin', 'umax', 'pu'); range('vmin', 'vmax', 'pv');
    L.push(`float ru, rv; if (${p('solid')} < 0.5) { ru = S_x; rv = S_y; } else { ru = rnd(); rv = rnd(); }`);
    L.push(`float v_u = pu_lo + ru * pu_d, v_v = pv_lo + rv * pv_d;`);
    L.push(`float px = ${F[0]}, py = ${F[1]}, pz = ${F[2]};`);
    L.push(`if (${dc}) { int m = ${cm}; if (m == 2) S_pal = (v_v - pv_lo) / pv_d; else if (m == 1) S_pal = (v_u - pu_lo) / pu_d; else if (m != 0) S_pal = (v_v - pv_lo) / pv_d * (v_u - pu_lo) / pu_d; ${clampC} }`);
  } else if (name === 'yplot2d_wf') {
    range('xmin', 'xmax', 'px'); range('ymin', 'ymax', 'py'); range('zmin', 'zmax', 'pz');
    L.push(`float v_x = px_lo + rnd() * px_d; float zz = pz_lo + rnd() * pz_d;`);
    L.push(`float yy = ${F[0]};`);
    L.push(`if (${dc}) { int m = ${cm}; if (m == 2) S_pal = (yy - py_lo) / py_d; else if (m != 0) S_pal = (v_x - px_lo) / px_d; ${clampC} }`);
    L.push(`float px = v_x, py = yy, pz = zz;`);
  } else if (name === 'yplot3d_wf') {
    range('xmin', 'xmax', 'px'); range('ymin', 'ymax', 'py'); range('zmin', 'zmax', 'pz');
    L.push(`float v_x = px_lo + rnd() * px_d; float v_z = pz_lo + rnd() * pz_d;`);
    L.push(`float yy = ${F[0]};`);
    L.push(`if (${dc}) { int m = ${cm}; if (m == 1) S_pal = (v_x - px_lo) / px_d; else if (m == 2) S_pal = (yy - py_lo) / py_d; else if (m == 4) S_pal = (v_x - px_lo) / px_d * (v_z - pz_lo) / pz_d; else if (m != 0) S_pal = (v_z - pz_lo) / pz_d; ${clampC} }`);
    L.push(`float px = v_x, py = yy, pz = v_z;`);
  } else if (name === 'polarplot2d_wf') {
    range('tmin', 'tmax', 'pt'); range('rmin', 'rmax', 'pr'); range('zmin', 'zmax', 'pz');
    L.push(`float v_t = pt_lo + rnd() * pt_d; float zz = pz_lo + rnd() * pz_d;`);
    L.push(`float rr = ${F[0]};`);
    L.push(`if (${dc}) { int m = ${cm}; if (m == 2) S_pal = (rr - pr_lo) / pr_d; else if (m != 0) S_pal = (v_t - pt_lo) / pt_d; ${clampC} }`);
    L.push(`float px = rr * cos(v_t), py = rr * sin(v_t), pz = zz;`);
  } else if (name === 'polarplot3d_wf') {
    range('tmin', 'tmax', 'pt'); range('umin', 'umax', 'pu'); range('rmin', 'rmax', 'pr');
    L.push(`float v_t = pt_lo + rnd() * pt_d; float v_u = pu_lo + rnd() * pu_d;`);
    L.push(`float rr = ${F[0]};`);
    L.push(`float px, py, pz; if (${p('cylindrical')} < 0.5) { px = rr * sin(v_u) * cos(v_t); py = rr * sin(v_u) * sin(v_t); pz = rr * cos(v_u); } else { px = rr * cos(v_t); py = rr * sin(v_t); pz = v_u; }`);
    L.push(`if (${dc}) { int m = ${cm}; if (m == 1) S_pal = (v_t - pt_lo) / pt_d; else if (m == 2) S_pal = (v_u - pu_lo) / pu_d; else if (m == 3) S_pal = (rr - pr_lo) / pr_d; else if (m == 4) S_pal = (v_t - pt_lo) / pt_d * (v_u - pu_lo) / pu_d; ${clampC} }`);
  } else if (name === 'isosfplot3d_wf') {
    range('xmin', 'xmax', 'px'); range('ymin', 'ymax', 'py'); range('zmin', 'zmax', 'pz');
    L.push(`S_doHide = true; float v_x = 0.0, v_y = 0.0, v_z = 0.0; int mi = int(${p('max_iter')}); float th = ${p('thickness')};`);
    L.push(`for (int i = 0; i < 100000; i++) { if (i >= mi) break; v_x = px_lo + rnd() * px_d; v_y = py_lo + rnd() * py_d; v_z = pz_lo + rnd() * pz_d; if (abs(${F[0]}) <= th) { S_doHide = false; break; } }`);
    L.push(`float px = 0.0, py = 0.0, pz = 0.0;`);
    L.push(`if (!S_doHide) { px = v_x; py = v_y; pz = v_z; if (${dc}) { float fx = (v_x - px_lo) / px_d, fy = (v_y - py_lo) / py_d, fz = (v_z - pz_lo) / pz_d; int m = ${cm}; if (m == 3) S_pal = fx; else if (m == 4) S_pal = fy; else if (m == 5) S_pal = fz; else if (m == 6) S_pal = fx * fy; else if (m == 7) S_pal = fy * fz; else if (m == 8) S_pal = fz * fx; else if (m > 8 || m < 0) S_pal = fx * fy * fz; ${clampC} } }`);
  }
  L.push(`S_px += ${A} * px; S_py += ${A} * py; S_pz += ${A} * pz;`);
  return '  {\n' + L.map(l => '    ' + l).join('\n') + '\n  }';
}
