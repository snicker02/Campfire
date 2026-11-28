// registry.js — name -> variation class lookup over the validated JWildfire translations.
import { CLASSES } from './generated.js';
import { JWF_ALIASES, JWF_VARIATION_NAMES } from './jwfnames.js';

const byName = new Map();
const aliases = new Map(Object.entries(JWF_ALIASES));

for (const C of Object.values(CLASSES)) {
  if (Object.prototype.hasOwnProperty.call(C, '__abstract')) continue; // own flag only: subclasses inherit statics
  try {
    const inst = new C();
    const name = inst.getName();
    const prio = inst.getPriority();
    if (prio === 2 || prio === -2) continue; // pre/post-inverse variations need invtransform support
    if (!byName.has(name)) byName.set(name, C);
  } catch (e) { /* skip */ }
}

export function hasVariation(name) { return byName.has(resolveName(name)); }
export function resolveName(name) { return byName.has(name) ? name : (aliases.get(name) || name); }
export function variationNames() { return [...byName.keys()].sort(); }
export function createVariation(name) {
  const C = byName.get(resolveName(name));
  return C ? new C() : null;
}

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
  try { inst.randomize(); } catch (e) { /* keep defaults */ }
  const names = inst.getParameterNames() || [];
  const vals = inst.getParameterValues() || [];
  const out = {};
  names.forEach((n, i) => { const v = Number(vals[i]); out[n] = isFinite(v) ? v : 0; });
  return out;
}
export const variationCount = () => byName.size;
// a JWildfire variation name this build does not implement
export function isKnownUnsupported(name) { const n = resolveName(name); return !byName.has(n) && JWF_VARIATION_NAMES.has(n); }
