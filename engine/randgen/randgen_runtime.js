// randgen_runtime.js — the JWildfire classes the translated random generators (generated.js) use but that
// aren't generators themselves: generator state, the sampler (coverage test), random-variation picks by
// type and cost, HSL helpers, gradient curves, mutations, and stand-ins for features Campfire lacks.
// Ported from JWildfire (C) Andreas Maschke, GNU LGPL 2.1 or later.
import { Layer, List, Tools, Flame, XForm } from '../scripts/scriptapi.js';
import * as API from '../scripts/scriptapi.js';
import { createVariation, resolveName, variationNames } from '../variations/registry.js';
import { VAR_TYPES } from './vartypes.js';
import { FlameIterator } from '../iterator.js';
import { toneMap, achievedDensity } from '../tonemap.js';

let CLASSES = null;
export function __setClasses(c) { CLASSES = c; }

export function __instanceOf(o, name) {
  if (o === null || o === undefined) return false;
  if (name === 'Double' || name === 'Integer' || name === 'Number') return typeof o === 'number';
  if (name === 'String') return typeof o === 'string';
  for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) if (p.constructor && p.constructor.name === name) return true;
  return false;
}

// every translated class without a Java superclass extends this
export class __Base_Object {
  static get class() { return this; }
  getClass() { return this.constructor; }
  equals(o) { return this === o; }
  hashCode() { return (Math.random() * 1e9) | 0; }
}

export const Short = { MAX_VALUE: 32767, MIN_VALUE: -32768 };
export class StringTokenizer {
  constructor(s, d = ' ') { this.t = String(s).split(new RegExp('[' + d.replace(/[\]\\^-]/g, '\\$&') + ']+')).filter(x => x.length); this.i = 0; }
  hasMoreElements() { return this.i < this.t.length; }
  hasMoreTokens() { return this.i < this.t.length; }
  nextToken() { return this.t[this.i++]; }
}
export class HashMap extends Map {
  put(k, v) { const o = this.get(k); this.set(k, v); return o; }
  containsKey(k) { return this.has(k); }
  keySet() { return [...this.keys()]; }
  remove(k) { const o = this.get(k); this.delete(k); return o; }
  size() { return super.size; }
}

// ------------------------------------------------------------------ prefs / context
const PREFS_KNOWN = {
  isTinaDefaultBGTransparency: () => false,
  getTinaRandomBatchBGColorRed: () => 0, getTinaRandomBatchBGColorGreen: () => 0, getTinaRandomBatchBGColorBlue: () => 0,
  // JWildfire's "disable solid random generators" preference, on: "(All)" and the generators that pick among others
  // leave the solid ones out (they render on the CPU only); the Solid generators can be chosen by name
  isTinaDisableSolidFlameRandGens: () => true,
  getTinaRandGenColorMapImagePath: () => '', getTinaRandomBatchRefreshType: () => 'CLEAR',
};
// other preferences: booleans off, numbers 0, text (variation lists, paths) unset
const PREFS = new Proxy(PREFS_KNOWN, {
  get: (t, k) => k in t ? t[k] : (typeof k !== 'string' ? undefined : k.startsWith('is') ? () => false : /(Variation|Path|Name|Dir|String|List)$/.test(k) ? () => null : () => 0),
});
export const Prefs = { getPrefs: () => PREFS };
export const TinaControllerContextService = { getContext: () => ({ isGpuMode: () => false }) };

export class RandomFlameGeneratorState {
  constructor(prefs, gradientGenerator) { this.params = new HashMap(); this.prefs = prefs || PREFS; this.gradientGenerator = gradientGenerator; }
  getParams() { return this.params; }
  getPrefs() { return this.prefs; }
  getGradientGenerator() { return this.gradientGenerator; }
  mergeParams(src) { for (const [k, v] of src.params) this.params.set(k, v); }
}

// RandomFlameGenerator (abstract base)
export class __Base_RandomFlameGenerator extends __Base_Object {
  initState(prefs, gradGen) { return new RandomFlameGeneratorState(prefs, gradGen); }
  createFlame(prefs, state) {
    const flame = this.prepareFlame(state);
    if (!flame.getName() || flame.getName().length === 0) flame.setName(this.getName() + ' - ' + ((Math.random() * 1e9) | 0));
    flame.setBGTransparency(false);
    return flame;
  }
  supportsSymmetry() { return true; }
  supportsWeightingField() { return true; }
  getMaxCoverage() { return 1.0; }
  postProcessFlameBeforeRendering(s, f) { return f; }
  postProcessFlameAfterRendering(s, f) { return f; }
  isUseFilter() { return false; }
}

// ------------------------------------------------------------------ random variation picks
const isValidRandom = (name) => {
  const t = VAR_TYPES[name];
  if (!t || !createVariation(name)) return false;
  const cost = t[1] === null ? Infinity : t[1];
  return (cost < 0.15 || Math.random() < 0.1) && name.indexOf('inflate') !== 0 && name !== 'svg_wf' && name.indexOf('post_') !== 0 &&
    name.indexOf('pre_') !== 0 && name.indexOf('prepost_') !== 0 && name !== 'iflames_wf' && name !== 'flatten' && name.indexOf('colorscale') < 0;
};
let validNames = null, byType = null;
function refresh() {
  validNames = variationNames().filter(n => !n.startsWith('_') && isValidRandom(n));
  byType = new Map();
  for (const n of validNames) for (const t of VAR_TYPES[n][0]) { if (!byType.has(t)) byType.set(t, []); byType.get(t).push(n); }
}
export const VariationFuncType = new Proxy({}, { get: (t, k) => String(k).replace(/^VARTYPE_/, '').replace('SIMULATION', 'SIM').replace('SUPPORTS_GPU', 'GPU') });
export const VariationFuncList = {
  ...API.VariationFuncList,
  getRandomVariationname(type) {
    if (!validNames) refresh();
    const list = type ? (byType.get(type) || []) : validNames;
    return list.length ? list[Math.min(Math.floor(Math.random() * list.length), list.length - 1)] : 'linear3D';
  },
  getRandomVariationnames() { if (!validNames) refresh(); return validNames; },
  isValidRandomVariation: isValidRandom,
  filterVariations(src) { const v = src.filter(isValidRandom); if (src.length && !v.length) v.push('linear3D'); return v; },
  hasVariation: (n) => !!createVariation(resolveName(n)),
};

// ------------------------------------------------------------------ colours
export class Pixel { constructor() { this.r = 0; this.g = 0; this.b = 0; } setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; } }
export class HSLPixel { constructor(h = 0, s = 0, l = 0) { this.hue = h; this.saturation = s; this.luminosity = l; } }
// org.jwildfire.transform.HSLTransformer
export const HSLTransformer = {
  hsl2rgb(hsl, rgb) {
    const L = hsl.luminosity, S = hsl.saturation;
    let hue = hsl.hue;
    const v = L <= 0.5 ? L * (1.0 + S) : L + S - L * S;
    if (v <= 0) { rgb.r = 0; rgb.g = 0; rgb.b = 0; return; }
    hue *= 6.0; if (hue < 0.0) hue = 0.0; else if (hue > 6.0) hue = 6.0;
    const y = L + L - v, f = hue - Math.trunc(hue), x = y + (v - y) * f, z = v - (v - y) * f;
    let r, g, b;
    switch (Math.trunc(hue)) {
      case 0: r = v; g = x; b = y; break;
      case 1: r = z; g = v; b = y; break;
      case 2: r = y; g = v; b = x; break;
      case 3: r = y; g = z; b = v; break;
      case 4: r = x; g = y; b = v; break;
      case 5: r = v; g = y; b = z; break;
      default: r = v; g = y; b = z;
    }
    rgb.r = Tools.roundColor(r * 255.0); rgb.g = Tools.roundColor(g * 255.0); rgb.b = Tools.roundColor(b * 255.0);
  },
  rgb2hsl(rgb, hsl) {
    hsl.hue = 1.0; hsl.saturation = 0.0;
    const r = rgb.r / 255.0, g = rgb.g / 255.0, b = rgb.b / 255.0;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    hsl.luminosity = (min + max) / 2.0;
    if (Math.abs(hsl.luminosity) <= 1e-8) return;
    hsl.saturation = max - min;
    if (Math.abs(hsl.saturation) <= 1e-8) return;
    hsl.saturation /= hsl.luminosity <= 0.5 ? (min + max) : (2.0 - max - min);
    if (Math.abs(r - max) < 1e-8) hsl.hue = g === min ? 5.0 + (max - b) / (max - min) : 1.0 - (max - g) / (max - min);
    else if (Math.abs(g - max) < 1e-8) hsl.hue = b === min ? 1.0 + (max - r) / (max - min) : 3.0 - (max - b) / (max - min);
    else hsl.hue = r === min ? 3.0 + (max - g) / (max - min) : 5.0 - (max - r) / (max - min);
    hsl.hue /= 6.0;
  },
};
// GammaCorrectionFilter.HSLRGBConverter
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
export class HSLRGBConverter {
  fromHsl(h, s, l) {
    this.hue = lim(h, 0, 1); this.saturation = lim(s, 0, 1); this.luminosity = lim(l, 0, 1);
    const L = this.luminosity, S = this.saturation;
    const v = L <= 0.5 ? L * (1.0 + S) : L + S - L * S;
    if (v <= 0) { this.red = this.green = this.blue = 0; return; }
    let hue = this.hue * 6.0; if (hue < 0) hue = 0; else if (hue > 6) hue = 6;
    const y = L + L - v, f = hue - Math.trunc(hue), x = y + (v - y) * f, z = v - (v - y) * f;
    switch (Math.trunc(hue)) {
      case 0: this.red = v; this.green = x; this.blue = y; break;
      case 1: this.red = z; this.green = v; this.blue = y; break;
      case 2: this.red = y; this.green = v; this.blue = x; break;
      case 3: this.red = y; this.green = z; this.blue = v; break;
      case 4: this.red = x; this.green = y; this.blue = v; break;
      case 5: this.red = v; this.green = y; this.blue = z; break;
      default: this.red = v; this.green = x; this.blue = y;
    }
  }
  fromRgb(r, g, b) {
    this.hue = 1.0; this.saturation = 0.0;
    r = lim(r, 0, 1); g = lim(g, 0, 1); b = lim(b, 0, 1);
    this.red = r; this.green = g; this.blue = b;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    this.luminosity = (min + max) / 2.0;
    if (Math.abs(this.luminosity) <= 1e-8) return;
    this.saturation = max - min;
    if (Math.abs(this.saturation) <= 1e-8) return;
    this.saturation /= this.luminosity <= 0.5 ? (min + max) : (2.0 - max - min);
    let h;
    if (Math.abs(r - max) < 1e-8) h = g === min ? 5.0 + (max - b) / (max - min) : 1.0 - (max - g) / (max - min);
    else if (Math.abs(g - max) < 1e-8) h = b === min ? 1.0 + (max - r) / (max - min) : 3.0 - (max - b) / (max - min);
    else h = r === min ? 3.0 + (max - g) / (max - min) : 5.0 - (max - r) / (max - min);
    this.hue = h / 6.0;
  }
  getRed() { return this.red; } getGreen() { return this.green; } getBlue() { return this.blue; }
  getHue() { return this.hue; } getSaturation() { return this.saturation; } getLuminosity() { return this.luminosity; }
}
export class RGBColorKeyFrame extends API.RGBColor {
  constructor() { super(0, 0, 0); this.hue = 0; this.saturation = 0; this.luminosity = 0; this.hueKeyFrame = 0; this.saturationKeyFrame = 0; this.luminosityKeyFrame = 0; }
}
for (const k of ['Hue', 'Saturation', 'Luminosity', 'HueKeyFrame', 'SaturationKeyFrame', 'LuminosityKeyFrame']) {
  const f = k[0].toLowerCase() + k.slice(1);
  RGBColorKeyFrame.prototype['get' + k] = function () { return this[f]; };
  RGBColorKeyFrame.prototype['set' + k] = function (v) { this[f] = v; };
}

// ------------------------------------------------------------------ gradient curves (Layer.refreshGradientFromCurves)
// Envelope.evaluate with JWildfire's default SPLINE interpolation (Catmull-Rom, then linear between samples)
function interpolate(src, subdiv, spline) {
  const n = src.length, dest = [];
  if (!spline) {
    for (let i = 0; i < n - 1; i++) { let x0 = src[i]; const dx = (src[i + 1] - x0) / (subdiv - 1); for (let j = 0; j < subdiv; j++) { dest.push(x0); x0 += dx; } }
    return dest;
  }
  const SMALL = 1.0e-5, du = 1.0 / subdiv, B = 0.5;
  const ev = (u, xa, xb, xc, xd) => u * u * u * (-B * xa + (2.0 - B) * xb + (B - 2.0) * xc + B * xd) + u * u * (2 * B * xa + (B - 3.0) * xb + (3.0 - 2.0 * B) * xc - B * xd) + u * (-B * xa + B * xc) + xb;
  for (let i = 0; i < n - 1; i++) {
    for (let u = 0.0; u < 1.0 + SMALL; u += du) {
      if (i === 0) dest.push(ev(u, src[i], src[i], src[i + 1], src[i + 2]));
      else if (i === n - 2) dest.push(ev(u, src[i - 1], src[i], src[i + 1], src[i + 1]));
      else dest.push(ev(u, src[i - 1], src[i], src[i + 1], src[i + 2]));
    }
  }
  return dest;
}
export function evalEnvelope(xs, ys, t) {
  const n = xs.length;
  if (!n) return 0; if (n === 1) return ys[0];
  if (t <= xs[0]) return ys[0]; if (t >= xs[n - 1]) return ys[n - 1];
  let xdm = xs[1] - xs[0];
  for (let i = 1; i < n - 1; i++) xdm = Math.max(xdm, xs[i + 1] - xs[i]);
  const subdiv = Math.max(3, Math.trunc(1.6 * xdm + 0.5));
  const sx = interpolate(xs, subdiv, n > 2), sy = interpolate(ys, subdiv, n > 2);
  let indl = -1, indr = -1;
  for (let i = 0; i < sx.length; i++) { if (Math.trunc(sx[i]) <= t) indl = i; else { indr = i; break; } }
  if (indl >= 0 && indr >= 0) { const d = sx[indr] - sx[indl]; return d < 1e-8 ? sy[indl] : sy[indl] + (t - sx[indl]) / d * (sy[indr] - sy[indl]); }
  return indl >= 0 ? sy[indl] : indr >= 0 ? sy[indr] : 0;
}
class GradientCurve { constructor(y) { this.x = [0, 255]; this.y = [y, y]; } setPoints(x, y) { this.x = Array.from(x); this.y = Array.from(y); } }
for (const k of ['Hue', 'Saturation', 'Luminosity']) {
  Layer.prototype['getGradientEditor' + k + 'Curve'] = function () {
    const key = '__curve' + k;
    if (!this[key]) Object.defineProperty(this, key, { value: new GradientCurve(k === 'Luminosity' ? 127 : 0), enumerable: false, writable: true });
    return this[key];
  };
}
Layer.prototype.refreshGradientFromCurves = function () {
  const h = this.getGradientEditorHueCurve(), s = this.getGradientEditorSaturationCurve(), l = this.getGradientEditorLuminosityCurve();
  const conv = new HSLRGBConverter(), pal = [];
  for (let i = 0; i < 256; i++) {
    conv.fromHsl(evalEnvelope(h.x, h.y, i) / 255.0, evalEnvelope(s.x, s.y, i) / 255.0, evalEnvelope(l.x, l.y, i) / 255.0);
    pal.push([conv.getRed(), conv.getGreen(), conv.getBlue()].map(v => Math.min(Math.max(Math.trunc(v * 255.0), 0), 255)));
  }
  this.palette = pal;
};
XForm.prototype.randomizeModColorEffects = function () { };

// ------------------------------------------------------------------ mutations
export class RandomParamMutation {
  execute(layer, strength = 1.0) {
    for (const a of [6.0, 5.0, 2.0]) this.setRandomFlameProperty(layer, a * (0.25 + 0.75 * Math.random()) * strength);
  }
  setRandomFlameProperty(layer, amount) {
    const BLACK = ['truchet', 'mandelbrot', 'fract_formula_julia_wf', 'fract_formula_mand_wf', 'dc_perlin', 'snowflake_wf', 'crob', 'tree_js', 'brownian_js', 'dragon_js', 'maurer_lines', 'htree_js', 'gosperisland_js', 'rsquares_js', 'hilbert_js', 'koch_js', 'bubblet3d'];
    const vars = [];
    for (const x of [...layer.getXForms(), ...layer.getFinalXForms()]) for (let i = 0; i < x.getVariationCount(); i++) {
      const f = x.getVariation(i).getFunc();
      if (f && f.getParameterNames() && f.getParameterNames().length && BLACK.indexOf(f.getName().toLowerCase()) < 0) vars.push(f);
    }
    if (vars.length) { const f = vars[Math.floor(Math.random() * vars.length)]; if (f.mutate) f.mutate(amount); }
  }
}
export const RandomGradientMutation = API.RandomGradientMutation;
// local gamma / mod colour effects aren't rendered by Campfire
export class LocalGammaMutation { execute() { } }
export class RandomBackgroundMutation { execute() { } }
// JWildfire's PainterlyStyleMutation: brush strokes over the layer. The last final transform (a new linear3D one
// if there's none) gets post_brush_stroke_wf (65%) or brush_stroke_wf, unless one already has either; then its
// blend, grid and deformation are randomized and it gets 1..5 different random brushes
export class PainterlyStyleMutation {
  static get MAX_BRUSH() { return 245; }
  static formatBrushId(id) { return String(id).padStart(3, '0'); }
  execute(layer, mutationStrength) {
    let brushVar = null;
    for (const xform of layer.getFinalXForms()) {
      for (let i = 0; i < xform.getVariationCount(); i++) {
        const varName = xform.getVariation(i).getFunc().getName();
        if (varName === 'brush_stroke_wf' || varName === 'post_brush_stroke_wf') { brushVar = xform.getVariation(i).getFunc(); break; }
      }
    }
    if (brushVar === null) {
      let xform;
      if (layer.getFinalXForms().isEmpty()) {
        xform = new XForm();
        layer.getFinalXForms().add(xform);
        xform.setWeight(1.0);
        xform.setColor(Math.random());
        xform.setColorSymmetry(Math.random());
        xform.setColorType('DIFFUSION');
        xform.addVariation(1.0, API.VariationFuncList.getVariationFuncInstance('linear3D', true));
      } else {
        xform = layer.getFinalXForms().get(layer.getFinalXForms().size() - 1);
      }
      brushVar = API.VariationFuncList.getVariationFuncInstance(Math.random() > 0.35 ? 'post_brush_stroke_wf' : 'brush_stroke_wf', true);
      xform.addVariation(0.25 + Math.random() * 0.5, brushVar);
    }
    brushVar.setParameter('blend', 0.1 + 0.2 * Math.random());
    brushVar.setParameter('grid_size', 0.015 + 0.02 * Math.random());
    brushVar.setParameter('grid_deform', 0.05 + 0.1 * Math.random());
    const brushCount = 1 + Math.trunc(Math.random() * 5.0);
    const brushIds = [];
    for (let i = 0; i < brushCount; i++) {
      for (;;) {
        const brushId = PainterlyStyleMutation.formatBrushId(1 + Math.trunc(Math.random() * (PainterlyStyleMutation.MAX_BRUSH - 1)));
        if (!brushIds.includes(brushId)) { brushIds.push(brushId); break; }
      }
    }
    brushVar.setRessource('brush_list', brushIds.join(', '));
  }
}
// bokeh sprites aren't in Campfire
export class BokehMutation { execute() { throw new Error('bokeh is not available'); } }
export const WFFuncPresetsStore = new Proxy({}, { get: () => () => ({ getRandomPresetId: () => 0 }) });
export const OBJMeshPrimitiveWFFunc = { LOWPOLY_SHAPE_COUNT: 1 };
export const PrimitivesWFFunc = { SHAPE_COUNT: 1 };

// ------------------------------------------------------------------ generators provided by hand
export class RunRandomScriptRandomFlameGenerator extends __Base_RandomFlameGenerator {
  getName() { return 'RunRandomScript'; }
  prepareFlame() {
    if (!SCRIPT_RUNNER) throw new Error('scripts not loaded');
    return SCRIPT_RUNNER();
  }
  isUseFilter() { return false; }
}
let SCRIPT_RUNNER = null;
// runscript.js registers itself here (it returns a script Flame)
export function __setScriptRunner(fn) { SCRIPT_RUNNER = fn; }
class Unavailable extends __Base_RandomFlameGenerator {
  prepareFlame() { throw new Error(this.getName() + ' is not available in Campfire'); }
}
export class SubFlameRandomFlameGenerator extends Unavailable { getName() { return 'SubFlame'; } embedFlame() { throw new Error('sub-flames are not available'); } }
export class ColorMapRandomFlameGenerator extends Unavailable { getName() { return 'Color map'; } }
export class WikimediaCommonsRandomFlameGenerator extends Unavailable { getName() { return 'Wikimedia commons'; } }

// ------------------------------------------------------------------ lists
export const RandomSymmetryGeneratorList = { NONE: 'None', get: (n) => CLASSES && symmetryByName(n) };
export const RandomWeightingFieldGeneratorList = { NONE: 'None' };
export const RandomBatchQuality = {
  LOW: { getCoverage: () => 0.32, getMaxSamples: () => 8 },
  NORMAL: { getCoverage: () => 0.42, getMaxSamples: () => 16 },
  HIGH: { getCoverage: () => 0.56, getMaxSamples: () => 32 },
};
function symmetryByName(n) {
  for (const C of Object.values(CLASSES)) if (/SymmetryGenerator$/.test(C.name) && new C().getName && new C().getName() === n) return new C();
  return null;
}

// ------------------------------------------------------------------ the sampler (RandomFlameGeneratorSampler)
// renders a small preview with the CPU iterator and measures how much of it is covered
export function toModelFlame(f) { return API.toModel(f); }
export function previewCoverage(scriptFlame, w, h, useFilter, out) {
  const f = API.toModel(scriptFlame);
  const it = new FlameIterator(f, w, h, (Math.random() * 1e9) | 0);
  const v = it.view, acc = new Float64Array(v.rasterW * v.rasterH * 4);
  const target = 22 * v.rasterW * v.rasterH / v.os; // flame.setSampleDensity(22)
  let guard = 0;
  while (it.samples < target && guard++ < 400) it.iterate(4000, acc);
  const img = toneMap(f, acc, v, achievedDensity(it.samples, v));
  if (out) { out.image = img; out.w = v.imageW; out.h = v.imageH; }
  let src = img;
  if (useFilter) {
    // SOBEL_3X3 convolution, as calculateCoverage does with the filter on
    src = new Uint8ClampedArray(img.length);
    const W = v.imageW, H = v.imageH;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) for (let c = 0; c < 3; c++) {
      const p = (xx, yy) => img[((y + yy) * W + x + xx) * 4 + c];
      const gx = -p(-1, -1) - 2 * p(-1, 0) - p(-1, 1) + p(1, -1) + 2 * p(1, 0) + p(1, 1);
      const gy = -p(-1, -1) - 2 * p(0, -1) - p(1, -1) + p(-1, 1) + 2 * p(0, 1) + p(1, 1);
      src[(y * W + x) * 4 + c] = Math.min(255, Math.hypot(gx, gy));
    }
  }
  const [br, bg, bb] = f.bgColor || [0, 0, 0];
  let cov = 0;
  const n = v.imageW * v.imageH;
  for (let i = 0; i < n; i++) {
    const r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
    if (br === 0 && bg === 0 && bb === 0) { if (r > 29 || g > 15 || b > 78) cov++; }
    else if (Math.abs(r - br) > 29 && Math.abs(g - bg) > 15 && Math.abs(b - bb) > 78) cov++;
  }
  return cov / n;
}

export class RandomFlameGeneratorSampler {
  constructor(w, h, prefs, randGen, symGen, gradGen, wfGen, palettePoints, fade, uniform, quality) {
    Object.assign(this, { w, h, prefs, randGen, symGen, gradGen, palettePoints, fade, uniform, quality: quality || RandomBatchQuality.NORMAL });
  }
  createSample() {
    const { randGen, quality } = this;
    const state = randGen.initState(PREFS, this.gradGen);
    let best = null, bestCov = 0, bestShot = null;
    const symGen = typeof this.symGen === 'string' ? symmetryByName(this.symGen) : this.symGen;
    for (let j = 0; j < quality.getMaxSamples(); j++) {
      let flame;
      try {
        flame = randGen.createFlame(PREFS, state);
        if (randGen.supportsSymmetry() && symGen) symGen.addSymmetry(flame);
      } catch (e) { if (j === quality.getMaxSamples() - 1 && !best) throw e; continue; }
      for (const layer of flame.getLayers()) layer.setPalette(this.gradGen.generatePalette(this.palettePoints, this.fade, this.uniform));
      flame = randGen.postProcessFlameBeforeRendering(state, flame);
      if (Math.random() > 0.666) new RandomParamMutation().execute(flame.getFirstLayer(), 0.125 + Math.random() * 0.25);
      let cov = 0;
      const shot = {};
      try { cov = previewCoverage(flame, this.w, this.h, randGen.isUseFilter(state), shot); } catch (e) { cov = 0; }
      flame = randGen.postProcessFlameAfterRendering(state, flame);
      if (cov >= quality.getCoverage() && cov < randGen.getMaxCoverage()) return { getFlame: () => flame, coverage: cov, shot };
      if (!best || cov > bestCov) { best = flame; bestCov = cov; bestShot = shot; }
    }
    return { getFlame: () => best, coverage: bestCov, shot: bestShot };
  }
  // createSample, with `await prepare(flame)` before each preview render (the batch worker fetches the pictures a
  // flame needs there: Painterly's brushes)
  async createSampleAsync(prepare) {
    const { randGen, quality } = this;
    const state = randGen.initState(PREFS, this.gradGen);
    let best = null, bestCov = 0, bestShot = null;
    const symGen = typeof this.symGen === 'string' ? symmetryByName(this.symGen) : this.symGen;
    for (let j = 0; j < quality.getMaxSamples(); j++) {
      let flame;
      try {
        flame = randGen.createFlame(PREFS, state);
        if (randGen.supportsSymmetry() && symGen) symGen.addSymmetry(flame);
      } catch (e) { if (j === quality.getMaxSamples() - 1 && !best) throw e; continue; }
      for (const layer of flame.getLayers()) layer.setPalette(this.gradGen.generatePalette(this.palettePoints, this.fade, this.uniform));
      flame = randGen.postProcessFlameBeforeRendering(state, flame);
      if (Math.random() > 0.666) new RandomParamMutation().execute(flame.getFirstLayer(), 0.125 + Math.random() * 0.25);
      try { await prepare(flame); } catch (e) { }
      let cov = 0;
      const shot = {};
      try { cov = previewCoverage(flame, this.w, this.h, randGen.isUseFilter(state), shot); } catch (e) { cov = 0; }
      flame = randGen.postProcessFlameAfterRendering(state, flame);
      if (cov >= quality.getCoverage() && cov < randGen.getMaxCoverage()) return { getFlame: () => flame, coverage: cov, shot };
      if (!best || cov > bestCov) { best = flame; bestCov = cov; bestShot = shot; }
    }
    return { getFlame: () => best, coverage: bestCov, shot: bestShot };
  }
}

// ------------------------------------------------------------------ name lists
export const RandomFlameGeneratorList = {
  getRandomFlameGeneratorInstance(name) {
    for (const C of Object.values(CLASSES)) if (/RandomFlameGenerator$/.test(C.name)) { try { const g = new C(); if (g.getName && g.getName() === name) return g; } catch (e) { } }
    return null;
  },
};
