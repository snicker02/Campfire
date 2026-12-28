// motion.js — JWildfire's motion curves (MotionCurve / Envelope / AnimationService), for Campfire's animations.
//
// A curve animates one numeric property over the frames of the flame's animation (frame 1 … frame_count, at fps):
//   { enabled, viewXMin, viewXMax, viewYMin, viewYMax, interpolation: 'SPLINE' | 'BEZIER' | 'LINEAR',
//     selectedIdx, locked, x: [frame, …] (integers, ascending), y: [value, …], parent: curve | null }
// Its value at a frame is JWildfire's Envelope.evaluate (the curve sampled into short line segments), plus the
// parent curve's, and so on up the chain (AnimationService.evalCurve).
//
// Curves live on what they animate, under JWildfire's property names, in a `curves` object:
//   flame.curves   — FLAME_PROPS (brightness, centreX, camPitch, …), in Campfire's units (JWildfire's in-memory
//                    units: the camera angles in degrees, as in its editor)
//   layer.curves   — weight, density
//   xform.curves   — weight, color, colorSymmetry, material, materialSpeed, opacity, the affine coefficients
//                    (xyCoeff00 … zxPostCoeff21), and the relative ones xyRotate / xyScale / xyPostRotate /
//                    xyPostScale (and yz…, zx…), which rotate or scale the transform's affine by the curve's value
//   variation.curves — amount and any of its parameters
// In a .flame file they are attributes on the element of what they animate, named after JWildfire's Java fields:
// "<name>Curve_enabled", "<name>Curve_point_count", "<name>Curve_x0", "<name>Curve_y0", … (brightnessCurve_…,
// weightCurve_…, xyRotateCurve_…); a variation's amount "<variation>_amountCurve_…", its parameters
// "<variation>_<param>_…" (no suffix: Variation keeps those in a map).
//
// Campfire keeps every animated value "materialized": the flame's fields hold the curves' values at the current
// frame (applyFrame), so the editor shows them and the renderers draw them; the relative curves (rotate / scale) are
// applied to a copy for rendering (frameFlame). An edit at a frame records a key there, as JWildfire's editor does
// (FrameControlsUtil.updateKeyFrame): snapshot() before, record() after.

import { createVariation } from './variations/registry.js';

export const DEFAULT_FRAME_COUNT = 100;   // JWildfire's Prefs.tinaDefaultFrameCount
export const DEFAULT_FPS = 25;            // JWildfire's Prefs.tinaDefaultFPS
export const INTERPOLATIONS = ['SPLINE', 'BEZIER', 'LINEAR'];

// ------------------------------------------------------------------ curves
export function newCurve(x = [], y = [], interpolation = 'SPLINE') {
  const c = { enabled: true, viewXMin: -10, viewXMax: 310, viewYMin: -120, viewYMax: 120, interpolation, selectedIdx: 0, locked: false, x: x.slice(), y: y.slice(), parent: null };
  if (c.x.length) autoFitRange(c);
  return c;
}
export const isEmptyCurve = (c) => !c || !c.x || !c.x.length;

// Tools.FTOI: round half away from zero
const ftoi = (v) => v > 0 ? Math.trunc(v + 0.5) : v < 0 ? -Math.trunc(-v + 0.5) : 0;

// Interpolation.calcSubDivPRV
function subDiv(x) {
  let dmax = x[1] - x[0];
  for (let i = 1; i < x.length - 1; i++) { const d = x[i + 1] - x[i]; if (d > dmax) dmax = d; }
  const s = Math.trunc(1.6 * dmax + 0.5);
  return s < 3 ? 3 : s;
}
const SMALL = 1.0e-5;
// SplineInterpolation (Catmull-Rom, B = 0.5)
function spline(src, subdiv) {
  const n = src.length, du = 1.0 / subdiv, out = [];
  const ev = (u, xa, xb, xc, xd) => {
    const B = 0.5;
    let c = u * u * u * (-B * xa + (2.0 - B) * xb + (B - 2.0) * xc + B * xd);
    c = c + u * u * (2 * B * xa + (B - 3.0) * xb + (3.0 - 2.0 * B) * xc - B * xd);
    c = c + u * (-B * xa + B * xc);
    return c + xb;
  };
  let i = 0;
  do {
    let u = 0.0;
    do {
      if (i === 0) out.push(ev(u, src[i], src[i], src[i + 1], src[i + 2]));
      else if (i === n - 2) out.push(ev(u, src[i - 1], src[i], src[i + 1], src[i + 1]));
      else out.push(ev(u, src[i - 1], src[i], src[i + 1], src[i + 2]));
      u += du;
    } while (u < 1.0 + SMALL);
    i++;
  } while (i < n - 1);
  return out;
}
// BezierInterpolation (quadratic through the midpoints)
function bezier(src, subdiv) {
  const n = src.length, du = 1.0 / subdiv, out = [];
  const ev = (u, xa, xb, xc) => {
    let h = u * u, c = xa - xb - xb + xc;
    c *= h; h = -xa - xa + xb + xb; h *= u; c += h; c += xa;
    return c;
  };
  let i = 1;
  do {
    let u = 0.0;
    do {
      const xm1 = i === 1 ? src[i - 1] : 0.5 * (src[i - 1] + src[i]);
      const xm3 = i === n - 2 ? src[i + 1] : 0.5 * (src[i] + src[i + 1]);
      out.push(ev(u, xm1, src[i], xm3));
      u += du;
    } while (u < 1.0 + SMALL);
    i++;
  } while (i < n - 1);
  return out;
}
// LinearInterpolation
function linear(src, subdiv) {
  const out = [];
  for (let i = 0; i < src.length - 1; i++) {
    let x0 = src[i];
    const dx = (src[i + 1] - x0) / (subdiv - 1);
    for (let j = 0; j < subdiv; j++) { out.push(x0); x0 += dx; }
  }
  return out;
}
// Envelope.InterpolatedPoints, cached per curve shape
const cache = new Map();
function samples(x, y, interp) {
  const key = interp + '|' + x.join(',') + '|' + y.join(',');
  let s = cache.get(key);
  if (s) return s;
  const sub = subDiv(x);
  const f = x.length > 2 ? (interp === 'BEZIER' ? bezier : interp === 'LINEAR' ? linear : spline) : linear;
  s = { sx: f(x, sub), sy: f(y, sub) };
  if (cache.size > 2000) cache.clear();
  cache.set(key, s);
  return s;
}
// Envelope.evaluate (the linear scan, not the bisection)
export function evalEnvelope(c, t) {
  const x = c.x, y = c.y, n = x.length;
  if (n === 0) return 0.0;
  if (n === 1) return y[0];
  let xmin = x[0], xmax = x[0];
  for (let i = 1; i < n; i++) { if (x[i] < xmin) xmin = x[i]; else if (x[i] > xmax) xmax = x[i]; }
  if (t <= xmin) return y[0];
  if (t >= xmax) return y[n - 1];
  const { sx, sy } = samples(x, y, c.interpolation || 'SPLINE');
  let l = -1, r = -1;
  for (let i = 0; i < sx.length; i++) {
    if (ftoi(sx[i]) <= t) l = i;
    else { r = i; break; }
  }
  if (l >= 0 && r >= 0) {
    const d = sx[r] - sx[l];
    return d < 0.00000001 ? sy[l] : sy[l] + (t - sx[l]) / d * (sy[r] - sy[l]);
  }
  if (l >= 0) return sy[l];
  if (r >= 0) return sy[r];
  return 0.0;
}
// AnimationService.evalCurve: the curve plus its parents
export function evalCurve(c, t) {
  let v = 0.0;
  for (let cur = c; cur; cur = cur.parent) v += evalEnvelope(cur, t);
  return v;
}

// MotionCurve.autoFitRange
export function autoFitRange(c) {
  let xmin, xmax, ymin, ymax;
  if (c.x.length > 0) {
    xmin = xmax = c.x[0]; ymin = ymax = c.y[0];
    for (let i = 1; i < c.x.length; i++) {
      if (c.x[i] < xmin) xmin = c.x[i]; else if (c.x[i] > xmax) xmax = c.x[i];
      if (c.y[i] < ymin) ymin = c.y[i]; else if (c.y[i] > ymax) ymax = c.y[i];
    }
  } else { xmin = 1; xmax = 9; ymin = -0.5; ymax = 0.5; }
  c.viewXMin = xmin - Math.max(1, ftoi((xmax - xmin) * 0.1));
  c.viewXMax = xmax + Math.max(1, ftoi((xmax - xmin) * 0.1));
  c.viewYMin = ymin - (ymax - ymin) * 0.1;
  c.viewYMax = ymax + (ymax - ymin) * 0.1;
}
export const keyIndex = (c, frame) => c.x.indexOf(frame);
// MotionCurve.addKeyFrame / updateKeyFrame: set the key at a frame (kept in frame order)
export function setKey(c, frame, value) {
  frame = Math.round(frame);
  const i = c.x.indexOf(frame);
  if (i >= 0) { c.y[i] = value; return i; }
  let k = 0;
  while (k < c.x.length && c.x[k] < frame) k++;
  c.x.splice(k, 0, frame); c.y.splice(k, 0, value);
  return k;
}
export function deleteKey(c, frame) {
  const i = c.x.indexOf(frame);
  if (i < 0) return false;
  c.x.splice(i, 1); c.y.splice(i, 1);
  if (c.selectedIdx >= c.x.length) c.selectedIdx = Math.max(0, c.x.length - 1);
  return true;
}
// move key i to another frame (and value); keeps the frames in order and distinct; returns its new index
export function moveKey(c, i, frame, value) {
  frame = Math.round(frame);
  const lo = i > 0 ? c.x[i - 1] + 1 : -Infinity, hi = i < c.x.length - 1 ? c.x[i + 1] - 1 : Infinity;
  c.x[i] = Math.max(lo, Math.min(hi, frame));
  c.y[i] = value;
  return i;
}

// ------------------------------------------------------------------ properties
// [JWildfire name, label, int]: the flame's animatable properties that Campfire has (Flame.java's *Curve fields;
// all but the channel mixer and dimishZ / dimZDistance, which Campfire doesn't render)
export const FLAME_PROPS = [
  ['pixelsPerUnit', 'Scale (zoom)'], ['camZoom', 'Camera zoom'], ['centreX', 'Centre X'], ['centreY', 'Centre Y'],
  ['camRoll', 'Rotate (roll)'], ['camPitch', 'Pitch'], ['camYaw', 'Yaw'], ['camBank', 'Bank'], ['camPerspective', 'Perspective'],
  ['camPosX', 'Camera X'], ['camPosY', 'Camera Y'], ['camPosZ', 'Camera Z'], ['camZ', 'Camera Z position'],
  ['brightness', 'Brightness'], ['contrast', 'Contrast'], ['gamma', 'Gamma'], ['gammaThreshold', 'Gamma threshold'], ['vibrancy', 'Vibrancy'],
  ['saturation', 'Saturation'], ['whiteLevel', 'White level'], ['lowDensityBrightness', 'Low density brightness'],
  ['balanceRed', 'Balance red'], ['balanceGreen', 'Balance green'], ['balanceBlue', 'Balance blue'], ['foregroundOpacity', 'Foreground opacity'],
  ['focusX', 'Focus X'], ['focusY', 'Focus Y'], ['focusZ', 'Focus Z'], ['camDOF', 'DOF amount'], ['camDOFArea', 'DOF area'], ['camDOFExponent', 'DOF exponent'],
  ['camDOFScale', 'DOF shape scale'], ['camDOFAngle', 'DOF shape angle'], ['camDOFFade', 'DOF shape fade'],
  ['camDOFParam1', 'DOF shape param 1'], ['camDOFParam2', 'DOF shape param 2'], ['camDOFParam3', 'DOF shape param 3'],
  ['camDOFParam4', 'DOF shape param 4'], ['camDOFParam5', 'DOF shape param 5'], ['camDOFParam6', 'DOF shape param 6'],
  ['postSymmetryOrder', 'Symmetry order', true], ['postSymmetryCentreX', 'Symmetry centre X'], ['postSymmetryCentreY', 'Symmetry centre Y'],
  ['postSymmetryDistance', 'Symmetry distance'], ['postSymmetryRotation', 'Symmetry rotation'], ['postSymmetryAspect', 'Symmetry aspect'],
  ['postSymmetryAngle', 'Symmetry angle'], ['postSymmetryCRatio', 'Symmetry c ratio'], ['postSymmetryTilt', 'Symmetry tilt'],
  ['postSymmetryPan', 'Symmetry pan'], ['postSymmetryPanAngle', 'Symmetry pan angle'], ['postSymmetryPhason', 'Symmetry phason'],
  ['postSymmetryPhasonAngle', 'Symmetry phason angle'], ['postSymmetryCutAngle', 'Cut angle'], ['postSymmetryCutOffset', 'Cut offset'], ['postSymmetryGap', 'Gap'],
  ['conformalCentreX', 'Conformal centre X'], ['conformalCentreY', 'Conformal centre Y'], ['conformalScale', 'Conformal scale'],
  ['conformalRotation', 'Conformal rotation'], ['conformalRatio', 'Conformal ratio'], ['conformalInnerRadius', 'Conformal inner radius'],
  ['conformalZoom', 'Conformal zoom'], ['conformalPoleX', 'Conformal pole X'], ['conformalPoleY', 'Conformal pole Y'],
  ['reliefDepth', 'Relief depth'], ['reliefSoftness', 'Relief softness'], ['reliefAzimuth', 'Relief azimuth'], ['reliefElevation', 'Relief elevation'],
  ['reliefAmbient', 'Relief ambient'], ['reliefSpecular', 'Relief specular'], ['reliefShininess', 'Relief shininess'], ['reliefTint', 'Relief tint'],
  ['contourSoftness', 'Contour softness'], ['contourThreshold', 'Contour threshold'], ['contourLineWidth', 'Contour line width'],
  ['trailMaxLength', 'Trail max length'], ['trailTail', 'Trail tail'], ['trailFade', 'Trail fade'], ['trailParam1', 'Trail param 1'], ['trailParam2', 'Trail param 2'],
];
export const LAYER_PROPS = [['weight', 'Layer weight'], ['density', 'Layer density']];
// the transform's: [JWildfire name, label, get(xf), set(xf, v)]
const COEF_KEYS = { xyCoeff: 'coefs', xyPostCoeff: 'post', yzCoeff: 'yz', yzPostCoeff: 'yzPost', zxCoeff: 'zx', zxPostCoeff: 'zxPost' };
const COEF_IDX = ['00', '01', '10', '11', '20', '21'];
const field = (k) => [(xf) => xf[k], (xf, v) => { xf[k] = v; }];
export const XFORM_PROPS = [
  ['weight', 'Weight', ...field('weight')], ['color', 'Color', ...field('color')], ['colorSymmetry', 'Color speed', ...field('colorSymmetry')],
  ['opacity', 'Opacity', ...field('opacity')], ['material', 'Material', ...field('material')], ['materialSpeed', 'Material speed', ...field('materialSpeed')],
];
for (const [pre, key] of Object.entries(COEF_KEYS)) {
  const plane = pre.slice(0, 2).toUpperCase(), post = pre.includes('Post') ? ' post' : '';
  COEF_IDX.forEach((ix, i) => XFORM_PROPS.push([pre + ix, `${plane}${post} ${['a', 'b', 'c', 'd', 'e', 'f'][i]} (${ix})`,
    (xf) => (xf[key] || [1, 0, 0, 1, 0, 0])[i], (xf, v) => { if (!Array.isArray(xf[key]) || xf[key].length < 6) xf[key] = [1, 0, 0, 1, 0, 0]; xf[key][i] = v; }]));
}
// the relative ones (Rotate / Scale / PostRotate / PostScale MotionValueChangeHandler): applied when rendering
export const XFORM_RELATIVE = [];
for (const pl of ['xy', 'yz', 'zx']) {
  const P = pl.toUpperCase();
  XFORM_RELATIVE.push([pl + 'Rotate', `${P} rotate°`, pl, false, 'rotate'], [pl + 'Scale', `${P} scale`, pl, false, 'scale'],
    [pl + 'PostRotate', `${P} post rotate°`, pl, true, 'rotate'], [pl + 'PostScale', `${P} post scale`, pl, true, 'scale']);
}
const XFORM_PROP_MAP = new Map(XFORM_PROPS.map(p => [p[0], p]));
const XFORM_REL_MAP = new Map(XFORM_RELATIVE.map(p => [p[0], p]));
export const xformCurveNames = () => [...XFORM_PROPS.map(p => p[0]), ...XFORM_RELATIVE.map(p => p[0])];
export const FLAME_INT = new Set(FLAME_PROPS.filter(p => p[2]).map(p => p[0]));

// XFormTransformService.rotate / scale on one plane's affine (the editor's plane, as the handlers set it)
const PLANE_COEFS = { xy: ['coefs', 'post'], yz: ['yz', 'yzPost'], zx: ['zx', 'zxPost'] };
function relative(xf, plane, post, kind, v) {
  const k = PLANE_COEFS[plane][post ? 1 : 0];
  const c = Array.isArray(xf[k]) && xf[k].length >= 6 ? xf[k] : (xf[k] = [1, 0, 0, 1, 0, 0]);
  if (kind === 'rotate') {
    if (Math.abs(v) < 1e-10) return;   // MathLib.SMALL_EPSILON
    const a = v * Math.PI / 180.0, ca = Math.cos(a), sa = Math.sin(a);
    // m2 * m1 with m2 = [[c00, c01, c20], [c10, c11, c21]], m1 the rotation
    const c00 = c[0] * ca + c[1] * sa, c01 = -c[0] * sa + c[1] * ca;
    const c10 = c[2] * ca + c[3] * sa, c11 = -c[2] * sa + c[3] * ca;
    c[0] = c00; c[1] = c01; c[2] = c10; c[3] = c11;
  } else {
    if (Math.abs(v - 1.0) < 1e-10) return;
    c[0] *= v; c[1] *= v; c[2] *= v; c[3] *= v;
  }
}

// a variation parameter as the variation's own setParameter stores it (an int parameter is rounded its way, as
// AnimationService.evalMotionCurves → func.setParameter does in JWildfire)
const probes = new Map();
function paramValue(name, pn, v) {
  let p = probes.get(name);
  if (p === undefined) {
    try { const inst = createVariation(name); p = inst ? { inst, names: inst.getParameterNames() || [] } : null; } catch (e) { p = null; }
    probes.set(name, p);
  }
  if (!p) return v;
  const i = p.names.indexOf(pn);
  if (i < 0) return v;
  try { p.inst.setParameter(pn, v); const r = Number(p.inst.getParameterValues()[i]); return isFinite(r) ? r : v; } catch (e) { return v; }
}

// ------------------------------------------------------------------ walking a flame's curves
// every (owner, curves, name, get, set) a flame has a property for; kind 'flame' | 'layer' | 'xform' | 'var'
function* targets(f) {
  for (const [n, , int] of FLAME_PROPS) yield { kind: 'flame', owner: f, name: n, get: () => f[n], set: (v) => { f[n] = int ? Math.round(v) : v; } };
  for (let li = 0; li < f.layers.length; li++) {
    const L = f.layers[li];
    for (const [n] of LAYER_PROPS) yield { kind: 'layer', owner: L, li, name: n, get: () => L[n], set: (v) => { L[n] = v; } };
    for (const [list, fin] of [[L.xforms, false], [L.finalXForms, true]]) {
      for (let xi = 0; xi < list.length; xi++) {
        const xf = list[xi];
        for (const [n, , g, s] of XFORM_PROPS) yield { kind: 'xform', owner: xf, li, xi, fin, name: n, get: () => g(xf), set: (v) => s(xf, v) };
        for (let vi = 0; vi < xf.variations.length; vi++) {
          const v = xf.variations[vi];
          yield { kind: 'var', owner: v, li, xi, fin, vi, name: 'amount', get: () => v.amount, set: (a) => { v.amount = a; } };
          for (const pn of Object.keys(v.params || {})) yield { kind: 'var', owner: v, li, xi, fin, vi, name: pn, get: () => v.params[pn], set: (a) => { v.params[pn] = paramValue(v.name, pn, a); } };
        }
      }
    }
  }
}
const curveOf = (t) => t.owner.curves && t.owner.curves[t.name];
const active = (c) => !!(c && c.enabled && c.x && c.x.length);

export function hasCurves(f) {
  if (!f) return false;
  for (const t of targets(f)) if (active(curveOf(t))) return true;
  return relativeCurves(f).length > 0;
}
function relativeCurves(f) {
  const out = [];
  for (const L of f.layers) for (const xf of [...L.xforms, ...L.finalXForms]) {
    if (!xf.curves) continue;
    for (const [n, , plane, post, kind] of XFORM_RELATIVE) { const c = xf.curves[n]; if (active(c)) out.push({ xf, c, plane, post, kind }); }
  }
  return out;
}

// the fields take the curves' values at this frame (AnimationService.evalMotionCurves, on the flame itself)
export function applyFrame(f, frame) {
  for (const t of targets(f)) { const c = curveOf(t); if (active(c)) t.set(evalCurve(c, frame)); }
}
// what the renderers get: the flame (already at the frame), or a copy with the rotate / scale curves applied
export function renderFlame(f, frame) {
  const rel = relativeCurves(f);
  if (!rel.length) return f;
  const g = JSON.parse(JSON.stringify(f));
  for (const r of relativeCurves(g)) relative(r.xf, r.plane, r.post, r.kind, evalCurve(r.c, frame));
  return g;
}
// a copy of the flame at a frame, ready to render
export function frameFlame(f, frame) {
  const g = JSON.parse(JSON.stringify(f));
  applyFrame(g, frame);
  g.frame = frame;
  const r = renderFlame(g, frame);
  return r;
}

// ------------------------------------------------------------------ recording keys from edits
// the values of every animatable property, per object (an edit is found by comparing with this afterwards)
export function snapshot(f) {
  const snap = new Map();
  for (const t of targets(f)) {
    let m = snap.get(t.owner);
    if (!m) snap.set(t.owner, m = new Map());
    m.set(t.name, t.get());
  }
  return snap;
}
// FrameControlsUtil.updateKeyFrame for every property that changed since the snapshot: on a frame after 1, the
// property gets a curve (with a key at frame 1 holding the value it had) and a key here; on frame 1, a property that
// already has a curve gets its key at 1 updated; one without a curve just changes. Returns the changes [{t, curve}].
export function record(f, snap, frame) {
  const out = [];
  if (!snap) return out;
  for (const t of targets(f)) {
    const m = snap.get(t.owner);
    if (!m || !m.has(t.name)) continue;
    const old = m.get(t.name), now = t.get();
    if (typeof now !== 'number' || !isFinite(now) || now === old || (typeof old === 'number' && Math.abs(now - old) < 1e-12)) continue;
    let c = curveOf(t);
    if (!c && frame <= 1) continue;
    if (!t.owner.curves) t.owner.curves = {};
    if (!c) c = t.owner.curves[t.name] = newCurve();
    if (frame > 1 && !c.enabled) c.enabled = true;
    if (frame > 1 && c.x.indexOf(1) < 0 && typeof old === 'number') setKey(c, 1, old);
    c.selectedIdx = setKey(c, frame, now);
    autoFitRange(c);
    out.push({ t, curve: c });
  }
  return out;
}
// remove the keys at a frame from every curve (AnimationService.deleteKeyFrame: a curve's last key resets it)
export function deleteKeysAt(f, frame) {
  let n = 0;
  for (const { c, owner, name } of allCurves(f)) {
    if (!c.x.includes(frame)) continue;
    n++;
    if (c.x.length === 1) delete owner.curves[name];
    else deleteKey(c, frame);
  }
  return n;
}
// the next / previous frame any enabled curve has a key on (AnimationService.getNextKeyFrame), or -1
export function nextKeyFrame(f, from, forward) {
  let best = -1;
  for (const { c } of allCurves(f)) {
    if (!c.enabled) continue;
    for (const x of c.x) {
      if (forward ? x > from && (best < 0 || x < best) : x < from && (best < 0 || x > best)) best = x;
    }
  }
  return best;
}
export function hasKeyAt(f, frame) { for (const { c } of allCurves(f)) if (c.enabled && c.x.includes(frame)) return true; return false; }

// every curve of the flame with where it is and a label, for the editor's list
export function allCurves(f) {
  const out = [];
  const push = (owner, name, label, where, extra = {}) => { const c = owner.curves && owner.curves[name]; if (c && c.x) out.push({ c, owner, name, label, where, ...extra }); };
  const fl = new Map(FLAME_PROPS.map(p => [p[0], p[1]]));
  for (const n of Object.keys(f.curves || {})) push(f, n, fl.get(n) || n, 'Flame', { kind: 'flame' });
  const multi = f.layers.length > 1;
  f.layers.forEach((L, li) => {
    const lw = multi ? `Layer ${li + 1}` : '';
    for (const [n, l] of LAYER_PROPS) push(L, n, l, lw || 'Layer', { kind: 'layer', li });
    for (const [list, fin] of [[L.xforms, false], [L.finalXForms, true]]) list.forEach((xf, xi) => {
      const xw = (lw ? lw + ' · ' : '') + (fin ? 'Final ' : 'Transform ') + (xi + 1);
      for (const n of Object.keys(xf.curves || {})) {
        const p = XFORM_PROP_MAP.get(n) || XFORM_REL_MAP.get(n);
        push(xf, n, p ? p[1] : n, xw, { kind: 'xform', li, xi, fin, relative: XFORM_REL_MAP.has(n) });
      }
      xf.variations.forEach((v, vi) => { for (const n of Object.keys(v.curves || {})) push(v, n, `${v.name} ${n}`, xw, { kind: 'var', li, xi, fin, vi }); });
    });
  });
  return out;
}
// the value a property has now (for a new curve's keys), or null
export function propertyValue(owner, kind, name) {
  if (kind === 'flame' || kind === 'layer') return typeof owner[name] === 'number' ? owner[name] : null;
  if (kind === 'var') return name === 'amount' ? owner.amount : (owner.params && typeof owner.params[name] === 'number' ? owner.params[name] : null);
  const p = XFORM_PROP_MAP.get(name);
  if (p) return p[2](owner);
  const r = XFORM_REL_MAP.get(name);
  if (r) return r[4] === 'rotate' ? 0 : 1;
  return null;
}

// ------------------------------------------------------------------ .flame attributes
// read the curve with this attribute prefix ("brightness_", "julian_power_") out of an attribute getter; `take`
// marks each attribute used. A curve needs its point count (as JWildfire's writer always gives it)
export function readCurve(get, prefix, take, depth = 0) {
  const pc = get(prefix + 'point_count');
  if (pc === null || pc === undefined || depth > 8) return null;
  const c = newCurve();
  const str = (k) => { const v = get(prefix + k); if (v !== null && v !== undefined) take(prefix + k); return v; };
  let v;
  if ((v = str('enabled')) !== null && v !== undefined) c.enabled = String(v).trim().toLowerCase() === 'true';
  else c.enabled = false;
  if ((v = str('view_xmin')) != null) c.viewXMin = parseInt(v, 10) || 0;
  if ((v = str('view_xmax')) != null) c.viewXMax = parseInt(v, 10) || 0;
  if ((v = str('view_ymin')) != null) c.viewYMin = parseFloat(v) || 0;
  if ((v = str('view_ymax')) != null) c.viewYMax = parseFloat(v) || 0;
  if ((v = str('interpolation')) != null) c.interpolation = INTERPOLATIONS.includes(v) ? v : 'SPLINE';
  if ((v = str('selected_idx')) != null) c.selectedIdx = parseInt(v, 10) || 0;
  if ((v = str('locked')) != null) c.locked = String(v).trim().toLowerCase() === 'true';
  const n = Math.max(0, parseInt(str('point_count'), 10) || 0);
  c.x = []; c.y = [];
  for (let i = 0; i < n; i++) {
    const xs = str('x' + i), ys = str('y' + i);
    c.x.push(xs != null ? parseInt(xs, 10) || 0 : 0);
    c.y.push(ys != null ? parseFloat(ys) || 0 : 0);
  }
  const pn = str('parent_curve');
  if (pn) c.parent = readCurve(get, pn + '_', take, depth + 1);
  return c;
}
// the attributes of a curve ([name, value] pairs), as AbstractFlameWriter.addMotionCurveAttributes; parents get
// names of their own ("parent<n>Curve", unique within the file)
let parentSeq = 0;
const num = (v) => (Number.isFinite(v) ? String(v) : '0');
export function curveAttrs(prefix, c, out = []) {
  // AbstractFlameWriter.writeMotionCurve: nothing for an empty curve, or a switched-off one with one key at most
  if (!c || !c.x || !c.x.length || (!c.enabled && c.x.length <= 1)) return out;
  writeCurve(prefix, c, out);
  return out;
}
function writeCurve(prefix, c, out) {
  out.push([prefix + 'enabled', c.enabled ? 'true' : 'false'], [prefix + 'view_xmin', String(c.viewXMin | 0)], [prefix + 'view_xmax', String(c.viewXMax | 0)],
    [prefix + 'view_ymin', num(c.viewYMin)], [prefix + 'view_ymax', num(c.viewYMax)], [prefix + 'interpolation', c.interpolation || 'SPLINE'],
    [prefix + 'selected_idx', String(c.selectedIdx | 0)], [prefix + 'locked', c.locked ? 'true' : 'false'], [prefix + 'point_count', String(c.x.length)]);
  for (let i = 0; i < c.x.length; i++) out.push([prefix + 'x' + i, String(c.x[i] | 0)], [prefix + 'y' + i, num(c.y[i])]);
  if (c.parent && c.parent.x) {
    const pn = 'parent' + (++parentSeq) + 'Curve';
    out.push([prefix + 'parent_curve', pn]);
    writeCurve(pn + '_', c.parent, out);
  }
}
// read curves for the given names out of a plain object of attributes (a flame's / transform's `extra`), deleting
// what was used; returns { name: curve } or null
export const curvePrefix = (name) => name + 'Curve_';
export const varCurvePrefix = (raw, name) => raw + '_' + (name === 'amount' ? 'amountCurve' : name) + '_';
export function takeCurves(extra, names, prefixOf = curvePrefix) {
  let out = null;
  const get = (k) => (Object.prototype.hasOwnProperty.call(extra, k) ? extra[k] : null);
  const used = new Set();
  for (const n of names) {
    const c = readCurve(get, prefixOf(n), (k) => used.add(k));
    if (c) { (out || (out = {}))[n] = c; used.add(prefixOf(n) + 'point_count'); }
  }
  for (const k of used) delete extra[k];
  return out;
}
