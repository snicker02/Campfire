// registry.js — name -> variation class lookup over the validated JWildfire translations.
import { CLASSES as GENERATED } from './generated.js';
import { PLOT_CLASSES } from './plots.js';
import { EXTRA_CLASSES } from './extra.js';
import { QuadCFFunc, setQuadFactory } from './quadcf.js';
import { SUBFLAME_CLASSES } from './subflame.js';
import { EXTRA_CLASSES as MORE_ALL, MORE_VALIDATED } from './morevars.js';
import { resourceValue, resourceText } from './images.js';
import './meshes.js'; // the mesh variations' texts and knots3D / sattractor3D's formula compiler and presets (hooks into morevars.js)
// morevars.js: the JWildfire variations tools/j2js.mjs translates (with the js.glsl helpers), checked against the
// compiled Java by tools/jwf_more/build.mjs; only the validated classes are registered
const MORE = Object.fromEntries(MORE_VALIDATED.map(c => [c, MORE_ALL[c]]));
// JWildfire's own variations first; extra.js holds variations written for JWildfire that aren't in its
// repository yet (tools/jwf_extra), so a later JWildfire release of the same name takes precedence
// quad_cf (quadcf.js): Campfire's own, a variation per quadrant
// the sub-flame variations (subflame.js): ported by hand
const CLASSES = { ...GENERATED, ...PLOT_CLASSES, ...MORE, ...EXTRA_CLASSES, ...SUBFLAME_CLASSES, QuadCFFunc };
import { JWF_ALIASES, JWF_VARIATION_NAMES } from './jwfnames.js';
import { EXTRA_CLASSES as POSTSYM } from './postsym_gen.js';
// internal variations (JWildfire's FAFlameWriter adds them to a final transform for the GPU renderer): known by
// name, never listed (post_symmetry_group_wf, post_conformal_map_wf)
const INTERNAL = new Set();

const byName = new Map();
const aliases = new Map(Object.entries(JWF_ALIASES));

for (const C of Object.values(CLASSES)) {
  if (Object.prototype.hasOwnProperty.call(C, '__abstract')) continue; // own flag only: subclasses inherit statics
  try {
    const inst = new C();
    const name = inst.getName();
    const prio = inst.getPriority();
    if (!byName.has(name)) byName.set(name, C);
  } catch (e) { /* skip */ }
}

export function hasVariation(name) { return byName.has(resolveName(name)); }
export function resolveName(name) { return byName.has(name) ? name : (aliases.get(name) || name); }
for (const C of [POSTSYM.PostSymmetryGroupWFFunc, POSTSYM.ConformalMapWFFunc]) { const n = new C().getName(); byName.set(n, C); INTERNAL.add(n); }
export const INTERNAL_CLASSES = { PostSymmetryGroupWFFunc: POSTSYM.PostSymmetryGroupWFFunc, ConformalMapWFFunc: POSTSYM.ConformalMapWFFunc };
export function isInternalVariation(name) { return INTERNAL.has(name); }
export function variationNames() { return [...byName.keys()].filter(n => !INTERNAL.has(n)).sort(); }
// a JWildfire variation whose own no-arg constructor does work (knots3D, sattractor3D: random preset, formula
// compile) has it translated as __init$0; `new C()` only runs the field initialisers
export function constructVariation(C) {
  const inst = new C();
  // (or inherits one: fract_formula_julia_wf / fract_formula_mand_wf get their initParams() from
  // AbstractFractFormulaWFFunc's constructor, as Java's implicit super() runs it)
  if (typeof C.prototype.__init$0 === 'function' && C.prototype.__init$0.length === 0 && !INTERNAL.has(inst.getName())) inst.__init$0();
  return inst;
}
export function createVariation(name) {
  const C = byName.get(resolveName(name));
  return C ? constructVariation(C) : null;
}
setQuadFactory(createVariation);

const infoCache = new Map();
// {name, priority, params:[{name, kind:'i'|'d', value}]}
export function variationInfo(name) {
  name = resolveName(name);
  if (infoCache.has(name)) return infoCache.get(name);
  const inst = createVariation(name);
  if (!inst) return null;
  const names = inst.getParameterNames() || [];
  const vals = inst.getParameterValues() || [];
  const kinds = inst.paramKinds();
  const info = { name, priority: inst.getPriority(), params: names.map((n, i) => ({ name: n, kind: kinds[i] || 'd', value: Number(vals[i]) })) };
  infoCache.set(name, info);
  return info;
}
// fresh randomized defaults (JWildfire picks some defaults randomly)
// text resources of an instance (the formulas of the plot variations), or null
export function variationResources(inst) {
  const names = inst && inst.getRessourceNames && inst.getRessourceNames();
  if (!names || !names.length) return null;
  // some variations list documentation resources ("description", "..._reference") without values
  const vals = typeof inst.getRessourceValues === 'function' ? inst.getRessourceValues() : null;
  if (!vals) return null;
  const out = {};
  names.forEach((n, i) => { if (vals[i] !== null && vals[i] !== undefined) out[n] = resourceText(inst, n, vals[i]); });
  return out;
}
// hand a model variation's resources to an instance (a picture resource as its bytes, see images.js)
export function applyResources(inst, res) {
  if (!res || !inst || !inst.setRessource) return;
  for (const [rn, rv] of Object.entries(res)) { try { inst.setRessource(rn, resourceValue(inst, rn, rv)); } catch (e) { } }
}
// a fresh variation as model data: { params, res } (res only for variations with resources)
export function newVariationState(name) {
  const inst = createVariation(name);
  if (!inst) return { params: {} };
  if (inst.pickRandomPreset) inst.pickRandomPreset();
  const names = inst.getParameterNames() || [], vals = inst.getParameterValues() || [];
  const params = {};
  names.forEach((n, i) => { params[n] = Number(vals[i]); });
  const res = variationResources(inst);
  return res ? { params, res } : { params };
}
export function defaultParams(name) {
  const inst = createVariation(name);
  if (!inst) return {};
  const names = inst.getParameterNames() || [];
  const vals = inst.getParameterValues() || [];
  const out = {};
  names.forEach((n, i) => { out[n] = Number(vals[i]); });
  return out;
}
export function randomizedParams(name) {
  const inst = createVariation(name);
  if (!inst) return {};
  try { const m = classMethod(inst, 'randomize'); if (m) m.call(inst); } catch (e) { /* keep defaults */ }
  const names = inst.getParameterNames() || [];
  const vals = inst.getParameterValues() || [];
  const out = {};
  names.forEach((n, i) => { const v = Number(vals[i]); out[n] = isFinite(v) ? v : 0; });
  return out;
}
// JWildfire's randomize button beside each variation (NonlinearControlsDelegate): a click runs the variation's own
// randomize(), a right click its mutate(1), which nudges one parameter picked at random (VariationFunc's defaults: a
// random value in -2.5 .. 2.5 / -5 .. 5 for each parameter; a step of 1 or about 1% / 0.1). 259 variations have their
// own randomize() and 22 their own mutate(), translated with them.
// generated.js comes from an older translation that dropped these two variations' enableRandomizeButton() (false)
const NO_RANDOMIZE_BUTTON = new Set(['elliptic', 'ztwister']);
function classMethod(obj, name) {
  for (let p = Object.getPrototypeOf(obj); p; p = Object.getPrototypeOf(p)) {
    const d = Object.getOwnPropertyDescriptor(p, name);
    if (d && typeof d.value === 'function') return d.value;
  }
  return null;
}
const randCache = new Map();
// JWildfire enables the button when the variation has parameters and doesn't turn it off
export function canRandomize(name) {
  name = resolveName(name);
  if (!randCache.has(name)) {
    let ok = false;
    try {
      const f = createVariation(name);
      ok = !!f && !NO_RANDOMIZE_BUTTON.has(name) && (f.getParameterNames() || []).length > 0 && (!classMethod(f, 'enableRandomizeButton') || classMethod(f, 'enableRandomizeButton').call(f) !== false);
    } catch (e) { ok = false; }
    randCache.set(name, ok);
  }
  return randCache.get(name);
}
// randomize (nudge: mutate one parameter) a model variation ({name, params, res}) in place, as JWildfire does on its
// instance; returns [{name, from, to}] for the parameters that changed, or null if it can't
export function randomizeVariation(v, nudge = false) {
  if (!v || !canRandomize(v.name)) return null;
  const f = createVariation(v.name);
  if (!f) return null;
  const hasRes = !!(f.getRessourceNames && f.getRessourceNames());
  if (hasRes) applyResources(f, v.res);
  for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  const before = {};
  (f.getParameterNames() || []).forEach((n, i) => { before[n] = Number(f.getParameterValues()[i]); });
  // the method from the class: in generated.js a Java field of the same name (hopalong's and starfractal's
  // java.util.Random `randomize`) is an own property that hides it
  const m = classMethod(f, nudge ? 'mutate' : 'randomize');
  if (!m) return null;
  try { if (nudge) m.call(f, 1); else m.call(f); } catch (e) { return null; }
  const names = f.getParameterNames() || [], vals = f.getParameterValues() || [];
  const changes = [];
  v.params = v.params || {};
  names.forEach((n, i) => {
    let x = Number(vals[i]);
    if (!isFinite(x)) return; // keep the old value rather than store NaN / Infinity
    if (Object.is(x, -0)) x = 0;
    if (!(n in before) || before[n] !== x) changes.push({ name: n, from: n in before ? before[n] : (n in v.params ? v.params[n] : null), to: x });
    v.params[n] = x;
  });
  if (hasRes) { const r = variationResources(f); if (r) v.res = r; }
  return changes;
}
// variations whose parameter list depends on their settings (JWildfire's dynamicParameterExpansion):
// only the parameters that apply are shown and saved, the others keep their values
const dynCache = new Map();
export function isDynamicVariation(name) {
  name = resolveName(name);
  if (!dynCache.has(name)) { const f = createVariation(name); let d = false; try { d = !!(f && f.dynamicParameterExpansion()); } catch (e) { } dynCache.set(name, d); }
  return dynCache.get(name);
}
// every parameter name a variation accepts (for a dynamic one also those hidden at its defaults)
export function allParamNames(name) {
  const info = variationInfo(name);
  if (!info) return [];
  const names = info.params.map(p => p.name);
  if (isDynamicVariation(name)) {
    const C = byName.get(resolveName(name));
    for (const n of [...(C.ALL_PARAMS || []), ...(C.paramNames || [])]) if (!names.includes(n)) names.push(n);
  }
  return names;
}
// the parameters of a variation with the given values that apply ([{name, kind, value}])
export function visibleParams(name, params) {
  const f = createVariation(name);
  if (!f) return [];
  for (let pass = 0; pass < 2; pass++) for (const [pn, pv] of Object.entries(params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  const names = f.getParameterNames() || [], vals = f.getParameterValues() || [], kinds = f.paramKinds();
  return names.map((n, i) => ({ name: n, kind: kinds[i] || 'd', value: Number(vals[i]) }));
}
export const variationCount = () => byName.size;
// a JWildfire variation name this build does not implement
export function isKnownUnsupported(name) { const n = resolveName(name); return !byName.has(n) && JWF_VARIATION_NAMES.has(n); }
