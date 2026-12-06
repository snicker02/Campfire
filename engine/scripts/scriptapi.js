// scriptapi.js — the slice of JWildfire's Java API that its built-in random-flame scripts use
// (Flame, Layer, XForm, VariationFuncList, XFormTransformService, palettes, enums), implemented
// on top of Campfire's plain flame model. Script objects ARE model objects with Java-style methods
// on their prototypes; toModel() turns the result back into plain JSON.
// Ported from JWildfire (C) Andreas Maschke, GNU LGPL 2.1 or later.
import { newFlame, newLayer, newXForm, defaultPalette, extensionDefaults, jwfDefaultSize } from '../flame.js';
import { newMaterial, newLight, defaultMaterials, defaultLights, solidDefaults, applySolidRenderingDefaults, withShadows } from '../solid.js';
import { POST_SYMMETRY_TYPES } from '../postsym.js';
import { createVariation, resolveName, variationNames, variationResources, applyResources } from '../variations/registry.js';
import { CLASSES } from '../variations/generated.js';
import { SUBFLAME_CLASSES } from '../variations/subflame.js';
import { flameToXML } from '../flamexml.js';
import { randomPalette } from '../random.js';
import { MathLib, JMath } from '../variations/varbase.js';

const MAX_MOD_WEIGHT_COUNT = 100;
const def = (o, k, v) => Object.defineProperty(o, k, { value: v, writable: true, enumerable: false, configurable: true });

export class ScriptBase { }

// ------------------------------------------------------------------ java.util
export class List extends Array {
  static get [Symbol.species]() { return Array; }
  add(a, b) {
    if (b === undefined) { this.push(a); if (this.__owner) this.__owner.__adopt(a); return true; }
    this.splice(a, 0, b); if (this.__owner) this.__owner.__adopt(b); return undefined;
  }
  get(i) { if (i < 0 || i >= this.length) throw new Error('index ' + i); return this[i]; }
  set(i, v) { const o = this[i]; this[i] = v; if (this.__owner) this.__owner.__adopt(v); return o; }
  size() { return this.length; }
  clear() { this.length = 0; }
  isEmpty() { return this.length === 0; }
  contains(v) { return this.includes(v); }
  remove(x) {
    if (typeof x === 'number') return this.splice(x, 1)[0];
    const i = this.indexOf(x); if (i >= 0) { this.splice(i, 1); return true; } return false;
  }
  addAll(o) { for (const v of o) this.add(v); return true; }
  toArray() { return Array.from(this); }
  iterator() { let i = 0; const a = this; return { hasNext: () => i < a.length, next: () => a[i++] }; }
}
export const ArrayList = List;
function listOf(arr, owner) { const l = new List(); for (const v of arr || []) l.push(v); if (owner) def(l, '__owner', owner); return l; }
export const Arrays = { asList: (...a) => listOf(a.length === 1 && Array.isArray(a[0]) ? a[0] : a) };

export class Random {
  nextInt(n) { return n === undefined ? (Math.random() * 4294967296 | 0) : Math.floor(Math.random() * n); }
  nextDouble() { return Math.random(); }
  nextBoolean() { return Math.random() < 0.5; }
  nextGaussian() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
}
export const RandomNumberGenerator = Random;
export const Double = { parseDouble: (s) => parseFloat(s), valueOf: (s) => +s, isNaN: (x) => x !== x, MAX_VALUE: Number.MAX_VALUE, MIN_VALUE: Number.MIN_VALUE };
export const Integer = { parseInt: (s) => parseInt(s, 10), valueOf: (s) => parseInt(s, 10), MAX_VALUE: 2147483647, MIN_VALUE: -2147483648 };
// files a script writes (FlameWriter.writeFlame) and reads back (Tools.readFile): kept in memory, there are no files here
const SCRIPT_FILES = new Map();
export const Tools = {
  randomInt: (n) => Math.floor(Math.random() * n), FTOI: (x) => Math.trunc(x), roundColor: (x) => Math.max(0, Math.min(255, Math.round(x))),
  readFile: (name) => { if (!SCRIPT_FILES.has(String(name))) throw new Error('no file ' + name); return SCRIPT_FILES.get(String(name)); },
};
// JWildfire's random-flame generators (engine/randgen, registered by runscript.js): AllRandomFlameGenerator for scripts
let RANDGEN = null;
export function __setRandomFlameGenerators(classes) { RANDGEN = classes; }
export class AllRandomFlameGenerator {
  constructor() { if (!RANDGEN || !RANDGEN.AllRandomFlameGenerator) throw new Error('random flame generators not loaded'); return new RANDGEN.AllRandomFlameGenerator(); }
}
export const Prefs = { getPrefs: () => new Proxy({}, { get: () => () => '' }) };

// ------------------------------------------------------------------ enums
const enumOf = (...names) => Object.freeze(Object.fromEntries(names.map(n => [n, n])));
export const EditPlane = enumOf('XY', 'YZ', 'ZX');
export const DrawMode = enumOf('NORMAL', 'HIDDEN', 'OPAQUE');
export const ColorType = enumOf('UNSET', 'NONE', 'DIFFUSION', 'TARGET', 'TARGETG', 'DISTANCE', 'CYCLIC');
export const BGColorType = enumOf('SINGLE_COLOR', 'GRADIENT_2X2', 'GRADIENT_2X2_C', 'GRADIENT_3X3');
export const PostSymmetryType = enumOf(...POST_SYMMETRY_TYPES);
export const HyperbolicView = enumOf('DISK', 'HALF_PLANE', 'BAND');
export const ConformalMapType = enumOf('NONE', 'DROSTE', 'LOG', 'EXP', 'MOBIUS', 'INVERSION');
export const TrailMode = enumOf('OFF', 'LINES', 'CURVES', 'ARCS', 'CHORDS', 'RAYS', 'RIBBONS', 'MOTION');
export const ContourMode = enumOf('OFF', 'LINES', 'OVERLAY');
export const ContourLineColor = enumOf('GRADIENT', 'BLACK', 'WHITE');
// anything else (filter kernels, solid-render settings, ...) is accepted and ignored
const anyEnum = () => new Proxy({}, { get: (t, k) => String(k) });
export const FilterKernelType = anyEnum(), FilteringType = anyEnum();
// solid rendering (engine/solid.js)
export const ShadowType = enumOf('OFF', 'FAST', 'SMOOTH');
export const LightDiffFuncPreset = enumOf('COSA', 'COSA_SQUARE', 'COSA_HALVE', 'COSA_HALVE_SQUARE');
export const ReflectionMapping = enumOf('SPHERICAL', 'BLINN_NEWELL');
// a sink object: every method call is accepted, getters return more sinks (solid rendering is not supported)
function sink() {
  const f = function () { return sink(); };
  return new Proxy(f, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'size' ? () => 0 : sink()), apply: () => sink() });
}
// FlameWriter.getFlameXML: the flame as a .flame file (for a sub-flame's "flame" resource)
export class FlameWriter {
  getFlameXML(f) { return flameToXML(toModel(f)); }
  writeFlame(f, name) { SCRIPT_FILES.set(String(name), this.getFlameXML(f)); }
}
// SubFlameRandomFlameGenerator.embedFlame (JWildfire): the flame becomes the subflame_wf of a new one, with a
// linear3D and a curl3D transform around it ("Wrap into SubFlame"; scripts may subclass it)
export class SubFlameRandomFlameGenerator {
  embedFlame(pSubFlame) {
    const flame = new Flame();
    flame.assign(pSubFlame);
    const layer = flame.getFirstLayer();
    layer.getFinalXForms().clear();
    layer.getXForms().clear();
    flame.getFirstLayer().setPalette(pSubFlame.getFirstLayer().getPalette().makeCopy());
    {
      const xForm = new XForm(); layer.getXForms().add(xForm);
      xForm.setWeight(0.5);
      const v = __newVar('SubFlameWFFunc');
      v.setRessource('flame', new FlameWriter().getFlameXML(pSubFlame));
      xForm.addVariation(1, v);
      xForm.setColor(0); xForm.setColorSymmetry(-0.22);
    }
    for (const [c20, c21, curl] of [[1.5 + Math.random() * 2.5, -0.25 - Math.random() * 0.35, false], [-3.0, 0.3, true]]) {
      const xForm = new XForm(); layer.getXForms().add(xForm);
      xForm.setWeight(0.25 + Math.random() * 0.5);
      xForm.setCoeff00(0.17254603006834707); xForm.setCoeff01(0.6439505508593787);
      xForm.setCoeff10(-0.6439505508593787); xForm.setCoeff11(0.17254603006834707);
      xForm.setCoeff20(c20); xForm.setCoeff21(c21);
      if (!curl) { xForm.addVariation(1, VariationFuncList.getVariationFuncInstance('linear3D', true)); xForm.setColor(Math.random()); xForm.setColorSymmetry(-0.62); }
      else {
        const f = VariationFuncList.getVariationFuncInstance('curl3D', true);
        f.setParameter('cx', -0.2 + 0.4 * Math.random()); f.setParameter('cy', 0); f.setParameter('cz', 0);
        xForm.addVariation(1, f); xForm.setColor(Math.random()); xForm.setColorSymmetry(0);
      }
    }
    return flame;
  }
}
// render settings Campfire has no use for
export const AIPostDenoiserType = anyEnum();
// JWildfire's MaterialSettings / DistantLight over Campfire's plain material and light objects (engine/solid.js)
const accessors = (cls, map, bools = {}) => {
  for (const [J, k] of Object.entries(map)) { cls.prototype['get' + J] = function () { return this[k]; }; cls.prototype['set' + J] = function (v) { this[k] = v; }; }
  for (const [J, k] of Object.entries(bools)) { cls.prototype['is' + J] = function () { return !!this[k]; }; cls.prototype['set' + J] = function (v) { this[k] = !!v; }; }
};
export class MaterialSettings { constructor() { Object.assign(this, newMaterial()); } }
accessors(MaterialSettings, { Diffuse: 'diffuse', Ambient: 'ambient', Phong: 'phong', PhongSize: 'phongSize', PhongRed: 'phongRed', PhongGreen: 'phongGreen', PhongBlue: 'phongBlue',
  ReflMapIntensity: 'reflMapIntensity', ReflMapFilename: 'reflMapFilename', ReflectionMapping: 'reflMapping', LightDiffFunc: 'lightDiffFunc' });
export class DistantLight { constructor() { Object.assign(this, newLight()); } }
accessors(DistantLight, { Altitude: 'altitude', Azimuth: 'azimuth', Intensity: 'intensity', Red: 'red', Green: 'green', Blue: 'blue', ShadowIntensity: 'shadowIntensity' }, { CastShadows: 'castShadows' });
// Flame.getSolidRenderSettings(): a view onto the flame's solid fields; its material and light lists are the flame's own
class SolidRenderSettingsView {
  constructor(f) { def(this, 'f', f); }
  getMaterials() {
    const f = this.f;
    if (!(f.solidMaterials instanceof List)) f.solidMaterials = listOf((f.solidMaterials || []).map(m => Object.setPrototypeOf(m, MaterialSettings.prototype)));
    return f.solidMaterials;
  }
  getLights() {
    const f = this.f;
    if (!(f.solidLights instanceof List)) f.solidLights = listOf((f.solidLights || []).map(l => Object.setPrototypeOf(l, DistantLight.prototype)));
    return f.solidLights;
  }
  getInterpolatedMaterial(i) { const m = this.getMaterials(); return m.length ? m[Math.max(0, Math.min(m.length - 1, Math.trunc(i)))] : null; }
  setupDefaults() { this.setupDefaultPostBokehOptions(); this.setupDefaultAmbientShadowOptions(); this.setupDefaultHardShadowOptions(); this.setupDefaultMaterials(); this.setupDefaultLights(); }
  setupDefaultLights() { const l = this.getLights(); l.clear(); for (const x of defaultLights()) l.add(Object.setPrototypeOf(x, DistantLight.prototype)); }
  setupDefaultMaterials() { const m = this.getMaterials(); m.clear(); for (const x of defaultMaterials()) m.add(Object.setPrototypeOf(x, MaterialSettings.prototype)); }
  setupDefaultAmbientShadowOptions() { const d = solidDefaults(); for (const k of Object.keys(d)) if (k.startsWith('solidAo')) this.f[k] = d[k]; }
  setupDefaultHardShadowOptions() { const d = solidDefaults(); for (const k of ['solidShadowType', 'solidShadowmapBias', 'solidShadowmapSize', 'solidShadowSmoothRadius']) this.f[k] = d[k]; }
  setupDefaultPostBokehOptions() { const d = solidDefaults(); for (const k of Object.keys(d)) if (k.startsWith('postBokeh')) this.f[k] = d[k]; }
}
for (const [J, k] of Object.entries({ AoIntensity: 'solidAoIntensity', AoSearchRadius: 'solidAoSearchRadius', AoBlurRadius: 'solidAoBlurRadius', AoRadiusSamples: 'solidAoRadiusSamples',
  AoAzimuthSamples: 'solidAoAzimuthSamples', AoFalloff: 'solidAoFalloff', AoAffectDiffuse: 'solidAoAffectDiffuse', ShadowType: 'solidShadowType', ShadowmapBias: 'solidShadowmapBias',
  ShadowmapSize: 'solidShadowmapSize', ShadowSmoothRadius: 'solidShadowSmoothRadius', PostBokehFilterKernel: 'postBokehFilterKernel', PostBokehIntensity: 'postBokehIntensity',
  PostBokehBrightness: 'postBokehBrightness', PostBokehSize: 'postBokehSize', PostBokehActivation: 'postBokehActivation' })) {
  SolidRenderSettingsView.prototype['get' + J] = function () { return this.f[k]; };
  SolidRenderSettingsView.prototype['set' + J] = function (v) { this.f[k] = v; };
}
for (const [J, k] of Object.entries({ SolidRenderingEnabled: 'solidRendering', AoEnabled: 'solidAo' })) {
  SolidRenderSettingsView.prototype['is' + J] = function () { return !!this.f[k]; };
  SolidRenderSettingsView.prototype['set' + J] = function (v) { this.f[k] = !!v; };
}

// ------------------------------------------------------------------ variations
// a model variation {name, amount, params, priority} with the JWildfire Variation API
export class Variation {
  // new Variation(amount, func) (JWildfire); new Variation() then setFunc / setAmount
  constructor(amount, func) {
    if (func === undefined) return;
    this.name = func.getName(); this.amount = amount; this.params = {}; this.priority = null;
    def(this, '__func', func);
  }
  getFunc() { return this.__func; }
  setFunc(f) { def(this, '__func', f); this.name = f.getName(); }
  getAmount() { return this.amount; }
  setAmount(a) { this.amount = a; }
  getPriority() { return this.priority === null ? this.__func.getPriority() : this.priority; }
  setPriority(p) { this.priority = p; }
}
export class VariationFunc { }
// old scripts set a few parameters that later JWildfire versions renamed or dropped (JWildfire then
// throws and skips the script); here unknown parameter names are ignored instead
function lenient(f) {
  const set = f.setParameter;
  f.setParameter = function (n, v) { try { set.call(this, n, v); } catch (e) { } };
  return f;
}
export function __newVar(cls) {
  const C = CLASSES[cls] || SUBFLAME_CLASSES[cls];
  if (!C) throw new Error('variation class not available: ' + cls);
  return lenient(new C());
}
export const VariationFuncList = {
  getVariationFuncInstance(name, fixed) {
    const f = createVariation(resolveName(name));
    if (!f) throw new Error('variation not available: ' + name);
    return lenient(f);
  },
  getRandomVariationname() { const n = variationNames(); return n[Math.floor(Math.random() * n.length)]; },
  getNameList() { return listOf(variationNames()); },
};

// ------------------------------------------------------------------ palettes
export class RGBColor {
  constructor(r = 0, g = 0, b = 0) { this.r = r; this.g = g; this.b = b; }
  getRed() { return this.r; } getGreen() { return this.g; } getBlue() { return this.b; }
  setRed(v) { this.r = v; } setGreen(v) { this.g = v; } setBlue(v) { this.b = v; }
}
export class RGBPalette {
  constructor(colors) { this.colors = colors ? colors.map(c => c.slice()) : []; this.name = ''; }
  static get PALETTE_SIZE() { return 256; }
  addColor(r, g, b) { this.colors.push([r, g, b]); }
  setColor(i, r, g, b) { while (this.colors.length <= i) this.colors.push([0, 0, 0]); this.colors[i] = [r, g, b]; }
  getColor(i) { const c = this.colors[i] || [0, 0, 0]; return new RGBColor(c[0], c[1], c[2]); }
  getSize() { return this.colors.length; }
  makeCopy() { const p = new RGBPalette(this.colors); p.name = this.name; return p; }
  setFlam3Name(n) { this.name = n; } getFlam3Name() { return this.name; }
  // gradient-editor curve metadata (not used by Campfire's renderer)
  setGradHue() { } setGradHueX() { } setGradSaturation() { } setGradSaturationX() { } setGradLuminosity() { } setGradLuminosityX() { }
  setModHue() { } setModSaturation() { } setModContrast() { } setModGamma() { } setModBrightness() { } setModShift() { } setModFrequency() { } setModBlur() { } setModRed() { } setModGreen() { } setModBlue() { } setModHueSpeed() { }
  // 256 entries; JWildfire pads/repeats short palettes with black
  toModel() { const out = []; for (let i = 0; i < 256; i++) out.push((this.colors[i] || [0, 0, 0]).map(v => Math.max(0, Math.min(255, Math.round(v))))); return out; }
}

function hsl2rgb(h, s, l) {
  // HSLTransformer.hsl2rgb (hue 0..1)
  h = ((h % 1) + 1) % 1;
  let r, g, b;
  if (s === 0) r = g = b = l;
  else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    r = f(h + 1 / 3); g = f(h); b = f(h - 1 / 3);
  }
  return new RGBColor(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
}
function strongHue() {
  const rnd = Math.random() + Math.random() + Math.random() + Math.random() + Math.random();
  if (rnd > 4.0) return 0.8 + (rnd - 4.0) / 7.0;
  if (rnd > 3.0) return 0.2 + (rnd - 3.0) / 7.0;
  if (rnd > 2.0) return 0.0 + (rnd - 2.0) / 7.0;
  if (rnd > 1.0) return 0.6 + (rnd - 1.0) / 7.0;
  return 0.4 + rnd / 7.0;
}
// RandomGradientGenerator.generateClassicPalette
function classicPalette(keyFrames, fade, uniformWidth) {
  const res = new RGBPalette();
  const N = 256;
  if (keyFrames.length === 1) { const c = keyFrames[0]; for (let i = 0; i < N; i++) res.addColor(c.r, c.g, c.b); return res; }
  const kfCount = new Int32Array(keyFrames.length);
  let sum1 = 0, sum2 = 0;
  const n = keyFrames.length - (fade ? 1 : 0);
  const idxScl = N / n;
  for (let i = 0; i < n; i++) { kfCount[i] = Math.trunc(idxScl); sum1 += kfCount[i]; sum2 += idxScl; if (sum2 - sum1 > 1) { kfCount[i]++; sum1++; } }
  kfCount[n - 1] += N - sum1;
  if (!uniformWidth && idxScl > 3) {
    for (let i = 0; i < n; i++) {
      const j = Math.trunc(Math.random() * n);
      const mn = kfCount[i] < kfCount[j] ? kfCount[i] : kfCount[j];
      const r = Math.trunc(Math.random() * mn - Math.trunc(mn / 2));
      kfCount[i] += r; kfCount[j] -= r;
    }
  }
  let j = 0, l = 0;
  for (let i = 0; i < N; i++) {
    const lc = keyFrames[l];
    if (fade) {
      const rel = j / kfCount[l], rc = keyFrames[l + 1];
      res.addColor(Tools.roundColor(lc.r + (rc.r - lc.r) * rel), Tools.roundColor(lc.g + (rc.g - lc.g) * rel), Tools.roundColor(lc.b + (rc.b - lc.b) * rel));
    } else res.addColor(lc.r, lc.g, lc.b);
    j++;
    if (j >= kfCount[l]) { j = 0; if (l < n - 1) l++; }
  }
  return res;
}
export class StrongHueRandomGradientGenerator {
  generateKeyFrames(n) {
    const out = [], sat = Math.random() * 0.1 + 0.8999;
    for (let i = 0; i < n; i++) { const lum = Math.random() * 0.90; out.push(hsl2rgb(strongHue(), sat, lum)); }
    return listOf(out);
  }
  generatePalette(a, fade, uniform) {
    const kf = typeof a === 'number' ? this.generateKeyFrames(a) : a;
    return classicPalette(kf, fade, uniform);
  }
}
export class StripesRandomGradientGenerator extends StrongHueRandomGradientGenerator {
  generateKeyFrames(n) {
    const stripe = hsl2rgb(strongHue(), Math.random() * 0.1 + 0.8999, Math.random() * 0.1 + 0.8999);
    const base = super.generateKeyFrames(n);
    const res = [];
    const sw = 1 + Tools.randomInt(2), cw = 3 + Tools.randomInt(5);
    let ci = 0;
    while (res.length < 256) {
      for (let i = 0; i < sw; i++) res.push(stripe);
      const L = base[ci++]; if (ci >= base.length) ci = 0;
      const R = base[ci++]; if (ci >= base.length) ci = 0;
      res.push(L);
      for (let i = 1; i < cw; i++) { const s = i / (cw - 1); res.push(new RGBColor(Tools.roundColor(L.r + (R.r - L.r) * s), Tools.roundColor(L.g + (R.g - L.g) * s), Tools.roundColor(L.b + (R.b - L.b) * s))); }
    }
    while (res.length >= 256) res.pop();
    return listOf(res);
  }
}
// RandomGradientMutation picks from JWildfire's random-gradient generators. Strong hue and Stripes are
// ported; the curve-based ones (uneven/uniform curves, smooth, bold, monochrome, two colours) are
// stood in for by Campfire's own random gradients of a similar character.
// AllRandomGradientGenerator: one of the random-gradient generators (as RandomGradientMutation picks them)
export class AllRandomGradientGenerator {
  // key frames from one of the generators (Campfire's own random gradients are sampled at n points)
  generateKeyFrames(n) {
    const r = Math.random() * 26;
    if (r < 4) return new StrongHueRandomGradientGenerator().generateKeyFrames(n);
    if (r < 6) return new StripesRandomGradientGenerator().generateKeyFrames(n);
    const p = randomPalette(r < 7 ? 'mono' : r < 8 ? 'contrast' : r < 11 ? 'wild' : 'harmonic');
    return listOf(Array.from({ length: n }, (_, i) => { const c = p[Math.min(p.length - 1, Math.floor(i * p.length / n))]; return new RGBColor(c[0], c[1], c[2]); }));
  }
  generatePalette(keyFrames, fade, uniform) {
    const r = Math.random() * 26;
    if (r < 4) return new StrongHueRandomGradientGenerator().generatePalette(keyFrames, fade, uniform);
    if (r < 6) return new StripesRandomGradientGenerator().generatePalette(keyFrames, fade, uniform);
    if (r < 7) return new RGBPalette(randomPalette('mono'));
    if (r < 8) return new RGBPalette(randomPalette('contrast'));
    if (r < 11) return new RGBPalette(randomPalette('wild'));
    return new RGBPalette(randomPalette('harmonic'));
  }
}
export class RandomGradientMutation {
  execute(target) {
    const layer = target instanceof Flame ? target.getFirstLayer() : target;
    const keyFrames = 3 + Tools.randomInt(56);
    const fade = Math.random() > 0.33, uniform = Math.random() > 0.75;
    layer.setPalette(new AllRandomGradientGenerator().generatePalette(keyFrames, fade, uniform));
  }
}
// RandomBGColorMutation: a background colour from a random gradient. JWildfire picks a single colour half the time
// and a 2x2 / 3x3 gradient background otherwise; Campfire has single-colour backgrounds only, so it always
// takes one colour of the gradient
export class RandomBGColorMutation {
  execute(target) {
    const flame = target instanceof Flame ? target : target.__owner;
    if (!flame) return;
    const pal = new AllRandomGradientGenerator().generatePalette(3 + Tools.randomInt(56), Math.random() > 0.33, Math.random() > 0.75);
    const c = pal.getColor(Math.floor(Math.random() * pal.getSize()));
    flame.setBgColorRed(c.getRed()); flame.setBgColorGreen(c.getGreen()); flame.setBgColorBlue(c.getBlue());
  }
}

// gradient files shipped with the scripts (carr.ugr, ...), loaded before a script that needs them runs
const GRADIENT_FILES = new Map();
export function registerGradientFile(name, palettes) { GRADIENT_FILES.set(name, palettes); }
export class UniversalPaletteReader {
  getClass() { return { getResourceAsStream: (p) => String(p).split('/').pop() }; }
  readPalettesFromStream(stream, name) {
    // the random generator replaces every layer's gradient afterwards (as JWildfire's sampler does),
    // so the gradient files themselves aren't shipped: hand out random gradients instead
    const pals = GRADIENT_FILES.get(name || stream) || Array.from({ length: 16 }, () => randomPalette());
    return listOf(pals.map(c => new RGBPalette(c)));
  }
}

// ------------------------------------------------------------------ XForm
const PLANE = { XY: ['coefs', 'post'], YZ: ['yz', 'yzPost'], ZX: ['zx', 'zxPost'] };
const IDX = { '00': 0, '01': 1, '10': 2, '11': 3, '20': 4, '21': 5 };

export class XForm {
  constructor() {
    Object.assign(this, newXForm({ variations: [] }));
    this.modWeights = new Array(MAX_MOD_WEIGHT_COUNT).fill(1);
    def(this, '__owner', null);
    def(this, '__drawMode', 'NORMAL');
    def(this, '__opacity', 0);
  }
  __plane() { const L = this.__owner; const f = L && L.__owner; return (f && f.__editPlane) || 'XY'; }
  __fixVars() { def(this.variations, '__x', 1); }
  getOwner() { return this.__owner; }
  setOwner(l) { def(this, '__owner', l); }
  getWeight() { return this.weight; } setWeight(w) { this.weight = w; }
  getColor() { return this.color; } setColor(c) { this.color = Math.max(-1, Math.min(1, c)); }
  getColorSymmetry() { return this.colorSymmetry; } setColorSymmetry(c) { this.colorSymmetry = Math.max(-1, Math.min(1, c)); }
  getName() { return this.name; } setName(n) { this.name = n; }
  getOpacity() { return this.__opacity; } setOpacity(o) { def(this, '__opacity', o); }
  getDrawMode() { return this.__drawMode; } setDrawMode(m) { def(this, '__drawMode', m); }
  setColorType(t) { this.colorType = t === 'UNSET' ? null : t; } getColorType() { return this.colorType || 'UNSET'; }
  // XForm.setTargetColor(RGBColor) / (r, g, b): the TARGET colour type's colour
  setTargetColor(r, g, b) { if (r && typeof r === 'object') { g = r.getGreen(); b = r.getBlue(); r = r.getRed(); } this.targetColor = [r | 0, g | 0, b | 0]; }
  getTargetColor() { const t = this.targetColor || [0, 0, 0]; return new RGBColor(t[0], t[1], t[2]); }
  setMaterial() { } setMaterialSpeed() { } setModHue() { } setModHueSpeed() { } setModGamma() { } setModGammaSpeed() { } setModContrast() { } setModContrastSpeed() { } setModSaturation() { } setModSaturationSpeed() { }
  getModifiedWeights() { return this.modWeights; }
  addVariation(amount, func) {
    if (func === undefined && amount instanceof Variation) { this.variations.push(amount); return amount; } // addVariation(Variation)
    if (func instanceof Variation) { this.variations.push(func); return func; }
    const v = Object.setPrototypeOf({ name: func.getName(), amount, params: {}, priority: null }, Variation.prototype);
    def(v, '__func', func);
    this.variations.push(v);
    return v;
  }
  getVariation(i) { return this.variations[i]; }
  getVariationCount() { return this.variations.length; }
  getVariations() { return listOf(this.variations); }
  hasVariation(name) { return this.variations.some(v => v.name === resolveName(name) || (v.__func && v.__func.getName() === name)); }
  removeVariation(v) { const i = this.variations.indexOf(v); if (i >= 0) this.variations.splice(i, 1); }
  clearVariations() { this.variations.length = 0; }
  makeCopy() { return reviveXForm(JSON.parse(JSON.stringify(finalizeXForm(this, true))), null); }
  assign(o) { const c = o.makeCopy(); for (const k of Object.keys(c)) this[k] = c[k]; }
}
// setCoeffXY / setPostCoeffXY (edit-plane dependent) and setXYCoeffXY, setYZPostCoeffXY, ... (fixed plane)
for (const [suf, i] of Object.entries(IDX)) {
  XForm.prototype['getCoeff' + suf] = function () { return this[PLANE[this.__plane()][0]][i]; };
  XForm.prototype['setCoeff' + suf] = function (v) { this[PLANE[this.__plane()][0]][i] = v; };
  XForm.prototype['getPostCoeff' + suf] = function () { return this[PLANE[this.__plane()][1]][i]; };
  XForm.prototype['setPostCoeff' + suf] = function (v) { this[PLANE[this.__plane()][1]][i] = v; };
  for (const p of ['XY', 'YZ', 'ZX']) {
    XForm.prototype[`get${p}Coeff${suf}`] = function () { return this[PLANE[p][0]][i]; };
    XForm.prototype[`set${p}Coeff${suf}`] = function (v) { this[PLANE[p][0]][i] = v; };
    XForm.prototype[`get${p}PostCoeff${suf}`] = function () { return this[PLANE[p][1]][i]; };
    XForm.prototype[`set${p}PostCoeff${suf}`] = function (v) { this[PLANE[p][1]][i] = v; };
  }
}

// ------------------------------------------------------------------ Layer
export class Layer {
  constructor() {
    Object.assign(this, newLayer());
    this.palette = defaultPalette();
    this.xforms = listOf([], this);
    this.finalXForms = listOf([], this);
    def(this, '__owner', null);
  }
  __adopt(x) { if (x instanceof XForm) x.setOwner(this); }
  getOwner() { return this.__owner; }
  getXForms() { return this.xforms; }
  getFinalXForms() { return this.finalXForms; }
  getWeight() { return this.weight; } setWeight(w) { this.weight = w; }
  getDensity() { return this.density; } setDensity(d) { this.density = d; }
  isVisible() { return this.visible; } setVisible(v) { this.visible = !!v; }
  getName() { return this.name; } setName(n) { this.name = n; }
  getPalette() { const p = new RGBPalette(this.palette); const L = this; p.setColor = function (i, r, g, b) { RGBPalette.prototype.setColor.call(this, i, r, g, b); L.palette = this.toModel(); }; return p; }
  setPalette(p) { this.palette = p instanceof RGBPalette ? p.toModel() : p; }
  randomizeColors() { for (const x of this.xforms) x.setColor(Math.random()); }
  distributeColors() { const n = this.xforms.length; if (n > 1) this.xforms.forEach((x, i) => x.setColor(i / (n - 1))); }
  resetColors() { for (const x of this.xforms) { x.setColor(0); x.setColorSymmetry(0); } }
  randomizeColorSpeed() { for (const x of this.xforms) x.setColorSymmetry(Math.random()); }
  makeCopy() { return reviveLayer(JSON.parse(JSON.stringify(finalizeLayer(this, true))), null); }
}

// ------------------------------------------------------------------ Flame
const FLAME_PROPS = {
  Name: 'name', Width: 'width', Height: 'height', PixelsPerUnit: 'pixelsPerUnit', CamZoom: 'camZoom',
  CamRoll: 'camRoll', CamPitch: 'camPitch', CamYaw: 'camYaw', CamBank: 'camBank', CamPerspective: 'camPerspective',
  CamPosX: 'camPosX', CamPosY: 'camPosY', CamPosZ: 'camPosZ', CamZ: 'camZ',
  CentreX: 'centreX', CentreY: 'centreY', Brightness: 'brightness', Contrast: 'contrast', Gamma: 'gamma',
  GammaThreshold: 'gammaThreshold', Vibrancy: 'vibrancy', WhiteLevel: 'whiteLevel', Saturation: 'saturation',
  LowDensityBrightness: 'lowDensityBrightness', BalanceRed: 'balanceRed', BalanceGreen: 'balanceGreen', BalanceBlue: 'balanceBlue',
  ForegroundOpacity: 'foregroundOpacity', BGTransparency: 'bgTransparency', AntialiasAmount: 'antialiasAmount', AntialiasRadius: 'antialiasRadius',
  PostSymmetryType: 'postSymmetryType', PostSymmetryOrder: 'postSymmetryOrder', PostSymmetryCentreX: 'postSymmetryCentreX',
  PostSymmetryCentreY: 'postSymmetryCentreY', PostSymmetryDistance: 'postSymmetryDistance', PostSymmetryRotation: 'postSymmetryRotation',
  PreserveZ: 'preserveZ', SampleDensity: 'sampleDensity', SpatialFilterRadius: 'spatialFilterRadius',
  // the JWildfire extensions v1.15 (getPostSymmetryAspect / setReliefDepth / isTrailPoints ...)
  ...Object.fromEntries(Object.keys(extensionDefaults()).map(k => [k[0].toUpperCase() + k.slice(1), k])),
};
export class Flame {
  constructor() {
    Object.assign(this, jwfDefaultSize(newFlame()));
    this.postSymmetryDistance = 1.25;
    this.layers = listOf([], this);
    def(this, '__editPlane', 'XY');
    this.layers.add(new Layer());
  }
  __adopt(l) { if (l instanceof Layer) def(l, '__owner', this); }
  getLayers() { return this.layers; }
  getFirstLayer() { return this.layers[0]; }
  getXForms() { return this.layers[0].getXForms(); }
  getFinalXForms() { return this.layers[0].getFinalXForms(); }
  getEditPlane() { return this.__editPlane; } setEditPlane(p) { def(this, '__editPlane', p || 'XY'); }
  setBgColorRed(v) { this.bgColor[0] = v; } setBgColorGreen(v) { this.bgColor[1] = v; } setBgColorBlue(v) { this.bgColor[2] = v; }
  getBgColorRed() { return this.bgColor[0]; } getBgColorGreen() { return this.bgColor[1]; } getBgColorBlue() { return this.bgColor[2]; }
  setBgColorType() { }
  getSolidRenderSettings() { return new SolidRenderSettingsView(this); }
  hashCode() { return (Math.random() * 2147483647) | 0; }
  setDefaultSolidRenderingSettings() { applySolidRenderingDefaults(this); } // Flame.setDefaultSolidRenderingSettings
  isWithShadows() { return withShadows(this); }
  // first-layer shortcuts JWildfire keeps for script compatibility
  getPalette() { return this.layers[0].getPalette(); }
  setPalette(p) { this.layers[0].setPalette(p); }
  makeCopy() { return reviveFlame(toModel(this)); }
  assign(o) {
    const c = o === this ? null : reviveFlame(toModel(o));
    if (!c) return;
    for (const k of Object.keys(this)) delete this[k];
    Object.assign(this, c);
    for (const L of this.layers) def(L, '__owner', this);
    def(this.layers, '__owner', this);
    def(this, '__editPlane', o.__editPlane || 'XY');
  }
}
for (const [J, m] of Object.entries(FLAME_PROPS)) {
  if (!Flame.prototype['set' + J]) Flame.prototype['set' + J] = function (v) { this[m] = v; };
  if (!Flame.prototype['get' + J]) Flame.prototype['get' + J] = function () { return this[m]; };
}
Flame.prototype.isBGTransparency = function () { return this.bgTransparency; };
// boolean settings of the v1.15 extensions: isPostSymmetryCut, isReliefEnabled, isTrailPoints, ...
for (const [k, v] of Object.entries(extensionDefaults())) if (typeof v === 'boolean') Flame.prototype['is' + k[0].toUpperCase() + k.slice(1)] = function () { return this[k]; };
Flame.prototype.isPreserveZ = function () { return this.preserveZ; };
// setters for features Campfire doesn't render (solid rendering, post bokeh, gradient backgrounds, ...) are accepted and
// ignored; depth of field (setCamDOF, setNewCamDOF, setFocusX ...) is real (FLAME_PROPS, from extensionDefaults)
for (const n of ['SpatialFilteringType', 'SpatialFilterKernel', 'PostNoiseFilter', 'PostNoiseFilterThreshold', 'PostBokehSize', 'PostBokehIntensity', 'PostBokehFilterKernel', 'PostBokehBrightness', 'PostBokehActivation',
  'SolidRenderingEnabled', 'AiPostDenoiser', 'BgColorULRed', 'BgColorULGreen', 'BgColorULBlue', 'BgColorURRed', 'BgColorURGreen', 'BgColorURBlue', 'BgColorLLRed', 'BgColorLLGreen', 'BgColorLLBlue', 'BgColorLRRed', 'BgColorLRGreen', 'BgColorLRBlue', 'BgColorCCRed', 'BgColorCCGreen', 'BgColorCCBlue',
  'DimishZ', 'CamDOFRotate', 'BGImageFilename', 'TiltShift', 'MotionBlurLength', 'Frame', 'Fps', 'LowDensityContrast', 'SpatialOversampling', 'ColorOversampling', 'SampleJittering', 'PostBlurRadius', 'ZBufferScale']) {
  Flame.prototype['set' + n] = function () { };
}

// ------------------------------------------------------------------ revive / export
function reviveXForm(o, layer) {
  Object.setPrototypeOf(o, XForm.prototype);
  def(o, '__owner', layer); def(o, '__drawMode', o.opacity === 0 ? 'HIDDEN' : Math.abs(o.opacity - 1) > 1e-8 ? 'OPAQUE' : 'NORMAL'); def(o, '__opacity', o.opacity);
  const mw = new Array(MAX_MOD_WEIGHT_COUNT).fill(1);
  (o.modWeights || []).forEach((v, i) => { if (v !== null && v !== undefined) mw[i] = v; });
  o.modWeights = mw;
  o.variations = o.variations.map(v => {
    const f = createVariation(v.name);
    if (f && v.res) applyResources(f, v.res);
    if (f) for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
    const vv = Object.setPrototypeOf(v, Variation.prototype);
    if (f) def(vv, '__func', f);
    return vv;
  });
  return o;
}
function reviveLayer(o, flame) {
  Object.setPrototypeOf(o, Layer.prototype);
  def(o, '__owner', flame);
  o.xforms = listOf(o.xforms.map(x => reviveXForm(x, o)), o);
  o.finalXForms = listOf(o.finalXForms.map(x => reviveXForm(x, o)), o);
  return o;
}
// a plain model flame -> script Flame (the starting flame for a script)
export function reviveFlame(f) {
  const o = JSON.parse(JSON.stringify(f));
  Object.setPrototypeOf(o, Flame.prototype);
  def(o, '__editPlane', 'XY');
  o.layers = listOf(o.layers.map(L => reviveLayer(L, o)), o);
  return o;
}
function finalizeXForm(x, keepAll) {
  const out = { ...x };
  // JWildfire: opacity only counts in OPAQUE mode
  out.opacity = x.__drawMode === 'HIDDEN' ? 0 : x.__drawMode === 'OPAQUE' ? Math.max(1e-6, Math.min(1, x.__opacity)) : 1;
  out.variations = x.variations.map(v => {
    const o = { name: v.name, amount: v.amount, params: { ...v.params }, priority: v.priority === undefined ? null : v.priority };
    const f = v.__func;
    if (f) {
      o.name = resolveName(f.getName());
      const names = f.getParameterNames() || [], vals = f.getParameterValues() || [];
      o.params = {};
      names.forEach((n, i) => { const val = vals[i]; if (typeof val === 'number' && isFinite(val)) o.params[n] = val; });
      const res = variationResources(f);
      if (res) o.res = res;
    }
    return o;
  });
  out.modWeights = Array.from(x.modWeights);
  return out;
}
function finalizeLayer(L, keepAll) {
  const out = { ...L };
  out.xforms = Array.from(L.xforms, x => finalizeXForm(x));
  out.finalXForms = Array.from(L.finalXForms, x => finalizeXForm(x));
  const n = out.xforms.length;
  for (const x of out.xforms) { x.modWeights = x.modWeights.slice(0, n); while (x.modWeights.length && x.modWeights[x.modWeights.length - 1] === 1) x.modWeights.pop(); }
  for (const x of out.finalXForms) x.modWeights = [];
  return out;
}
// script Flame -> plain JSON model flame
export function toModel(f) {
  const out = { ...f };
  out.layers = Array.from(f.layers, L => finalizeLayer(L));
  out.bgColor = (f.bgColor || [0, 0, 0]).map(v => Math.max(0, Math.min(255, Math.round(v))));
  return JSON.parse(JSON.stringify(out));
}

export const XFormTransformService = {
  rotate(x, angle, post = false) {
    if (Math.abs(angle) < MathLib.SMALL_EPSILON) return;
    const a = angle * Math.PI / 180.0, c = Math.cos(a), s = Math.sin(a);
    const G = post ? 'PostCoeff' : 'Coeff';
    const m00 = x['get' + G + '00'](), m01 = x['get' + G + '01'](), m10 = x['get' + G + '10'](), m11 = x['get' + G + '11']();
    // m2 = [[c00, c01, c20], [c10, c11, c21], [0, 0, 1]] * [[c, -s, 0], [s, c, 0], [0, 0, 1]]  (XFormTransformService.multiply)
    x['set' + G + '00'](m00 * c + m01 * s);
    x['set' + G + '01'](-m00 * s + m01 * c);
    x['set' + G + '10'](m10 * c + m11 * s);
    x['set' + G + '11'](-m10 * s + m11 * c);
  },
  globalTranslate(x, dx, dy, post = false) {
    if (Math.abs(dx) < MathLib.SMALL_EPSILON && Math.abs(dy) < MathLib.SMALL_EPSILON) return;
    const G = post ? 'PostCoeff' : 'Coeff';
    x['set' + G + '20'](dx + x['get' + G + '20']());
    x['set' + G + '21'](dy + x['get' + G + '21']());
  },
  localTranslate(x, dx, dy, post = false) {
    if (Math.abs(dx) < MathLib.SMALL_EPSILON && Math.abs(dy) < MathLib.SMALL_EPSILON) return;
    const G = post ? 'PostCoeff' : 'Coeff';
    const m00 = x['get' + G + '00'](), m01 = x['get' + G + '01'](), m10 = x['get' + G + '10'](), m11 = x['get' + G + '11']();
    x['set' + G + '20'](m00 * dx + m01 * dy + x['get' + G + '20']());
    x['set' + G + '21'](m10 * dx + m11 * dy + x['get' + G + '21']());
  },
  scale(x, f, sx, sy, post = false) {
    if (Math.abs(f - 1.0) < MathLib.SMALL_EPSILON) return;
    const G = post ? 'PostCoeff' : 'Coeff';
    if (sx) { x['set' + G + '00'](x['get' + G + '00']() * f); x['set' + G + '01'](x['get' + G + '01']() * f); }
    if (sy) { x['set' + G + '10'](x['get' + G + '10']() * f); x['set' + G + '11'](x['get' + G + '11']() * f); }
  },
  reset(x, post = false) { const G = post ? 'PostCoeff' : 'Coeff'; [1, 0, 0, 1, 0, 0].forEach((v, i) => x['set' + G + ['00', '01', '10', '11', '20', '21'][i]](v)); },
  flipVertical(x, post = false) { const G = post ? 'PostCoeff' : 'Coeff'; x['set' + G + '01'](-x['get' + G + '01']()); x['set' + G + '11'](-x['get' + G + '11']()); },
  flipHorizontal(x, post = false) { const G = post ? 'PostCoeff' : 'Coeff'; x['set' + G + '00'](-x['get' + G + '00']()); x['set' + G + '10'](-x['get' + G + '10']()); },
};
