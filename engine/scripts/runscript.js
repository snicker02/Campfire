// runscript.js — JWildfire's "RunRandomScript" random flame generator: build a small base flame,
// run one of JWildfire's built-in scripts on it, and keep the result if it looks good.
// Ported from RunRandomScriptRandomFlameGenerator / RandomFlameGeneratorSampler,
// JWildfire (C) Andreas Maschke, GNU LGPL 2.1 or later.
import { SCRIPTS } from './generated.js';
import { Flame, XForm, VariationFuncList, XFormTransformService as T, toModel, __setRandomFlameGenerators } from './scriptapi.js';
import { CLASSES as RANDGEN } from '../randgen/generated.js';
// scripts may ask JWildfire's random generators for a flame (AllRandomFlameGenerator)
__setRandomFlameGenerators(RANDGEN);
import { randomPalette, flameQuality, sampleAttractor } from '../random.js';
import { is3dProjectionRequired } from '../flame.js';

export const SCRIPT_NAMES = SCRIPTS.map(s => s.name);
export function scriptCredit(name) { const s = SCRIPTS.find(x => x.name === name); return s ? s.credit : ''; }

// RunRandomScriptRandomFlameGenerator.prepareFlame
function baseFlame() {
  const flame = new Flame();
  const layer = flame.getFirstLayer();
  flame.setCentreX(0.0); flame.setCentreY(0.0); flame.setPixelsPerUnit(200);
  layer.getFinalXForms().clear(); layer.getXForms().clear();
  {
    const xf = new XForm();
    layer.getXForms().add(xf);
    xf.setWeight(0.5 + Math.random());
    xf.addVariation(1.5 + Math.random(), VariationFuncList.getVariationFuncInstance(Math.random() < 0.12 ? VariationFuncList.getRandomVariationname() : 'spherical', true));
    xf.setColorSymmetry(-0.5);
    T.localTranslate(xf, 0.75 - 5.50 * Math.random(), 0.75 - 1.50 * Math.random(), false);
    T.rotate(xf, -60.0 + Math.random() * 30.0, false);
    T.scale(xf, 0.1 + Math.random() * 0.4, true, true, false);
  }
  {
    const xf = new XForm();
    layer.getXForms().add(xf);
    xf.setWeight(1.0 + Math.random() * 100.0);
    const f = VariationFuncList.getVariationFuncInstance(Math.random() < 0.8 ? 'juliascope' : 'julian', true);
    f.setParameter('power', Math.random() < 0.8 ? 2 : 2 + Math.random() * 10.0);
    f.setParameter('dist', Math.random() < 0.8 ? 1.0 : -2.0 + 4.0 * Math.random());
    xf.addVariation(0.5 + Math.random(), f);
    xf.setColorSymmetry(0.5);
    T.rotate(xf, Math.random() * 360.0, false);
    T.localTranslate(xf, 1.75 - 3.50 * Math.random(), 0.75 - 5.50 * Math.random(), false);
    T.scale(xf, 1.1 + Math.random() * 2.0, true, true, false);
  }
  const X = layer.getXForms();
  X.get(0).getModifiedWeights()[0] = 0.0;
  X.get(0).getModifiedWeights()[1] = 1.0;
  if (Math.random() > 0.667) {
    let xf = new XForm();
    X.add(xf);
    xf.setWeight(1.0 + Math.random() * 100.0);
    xf.addVariation(0.25 + 1.25 * Math.random(), VariationFuncList.getVariationFuncInstance(VariationFuncList.getRandomVariationname(), true));
    T.rotate(xf, -12.0 + Math.random() * 24.0, true);
    T.localTranslate(xf, -0.125 + Math.random() * 0.25, -0.125 + Math.random() * 0.25, true);
    T.scale(xf, 0.9 + Math.random() * 0.2, true, true, true);
    X.get(0).getModifiedWeights()[1] = 0.0;
    X.get(1).getModifiedWeights()[2] = 0.0;
    X.get(2).getModifiedWeights()[2] = 0.0;
    if (Math.random() > 0.667) {
      xf = new XForm();
      X.add(xf);
      xf.setWeight(0.50 + Math.random() * 50.0);
      xf.addVariation(0.125 + 0.75 * Math.random(), VariationFuncList.getVariationFuncInstance(VariationFuncList.getRandomVariationname(), true));
      T.rotate(xf, -24.0 + Math.random() * 48.0, true);
      T.localTranslate(xf, -0.25 + Math.random() * 0.5, -0.25 + Math.random() * 0.5, true);
      T.scale(xf, 0.5 + Math.random() * 0.25, true, true, true);
      X.get(0).getModifiedWeights()[2] = 0.0;
      X.get(2).getModifiedWeights()[2] = 0.0;
      X.get(1).getModifiedWeights()[3] = 0.0;
      X.get(2).getModifiedWeights()[3] = 0.0;
      X.get(3).getModifiedWeights()[3] = 0.0;
    }
  }
  layer.randomizeColors();
  return flame;
}

// run one script; returns a plain model flame (throws if the script fails)
export function runScript(name) {
  const entry = SCRIPTS.find(s => s.name === name);
  if (!entry) throw new Error('no script ' + name);
  let flame = baseFlame();
  const env = {
    getCurrFlame: () => flame,
    setCurrFlame: (f) => { if (f) flame = f; },
    getCurrLayer: () => flame.getFirstLayer(),
    refreshUI: () => { },
    getParamByName: () => null,
  };
  new entry.cls().run(env);
  const m = toModel(flame);
  // like RandomFlameGenerator.createFlame / RandomFlameGeneratorSampler: opaque background and a
  // fresh random gradient for every layer
  m.bgTransparency = false;
  for (const L of m.layers) L.palette = randomPalette();
  m.name = `RunRandomScript[${entry.name}${entry.credit ? ', by ' + entry.credit : ''}]`;
  m.extra = m.extra || {};
  return m;
}

// how much of the current view the flame covers (2D views only; 3D cameras are trusted)
export function inViewFraction(f) {
  if (is3dProjectionRequired(f) || f.layers.length !== 1) return 1;
  const s = sampleAttractor(f, 8000);
  if (!s || !s.n) return 0;
  const ppu = f.pixelsPerUnit * f.camZoom;
  const hw = f.width / ppu / 2, hh = f.height / ppu / 2;
  const a = -f.camRoll * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  let inside = 0;
  for (let i = 0; i < s.n; i++) {
    const dx = s.xs[i] - f.centreX, dy = s.ys[i] - f.centreY;
    const x = dx * c - dy * sn, y = dx * sn + dy * c;
    if (Math.abs(x) <= hw && Math.abs(y) <= hh) inside++;
  }
  return inside / s.n;
}

// RandomFlameGeneratorSampler: try scripts until one gives a flame that looks good
export function randomScriptFlame(only = null, tries = 12) {
  let best = null, bestQ = -1;
  for (let i = 0; i < tries; i++) {
    const name = only || SCRIPT_NAMES[Math.floor(Math.random() * SCRIPT_NAMES.length)];
    let f;
    try { f = runScript(name); } catch (e) { if (only && i === tries - 1 && !best) throw e; continue; }
    let q = 0;
    try { q = (f.layers.length > 1 ? 0.5 : flameQuality(f)) * Math.min(1, inViewFraction(f) / 0.3); } catch (e) { q = 0; }
    if (q > 0.15) return f;
    if (q > bestQ) { bestQ = q; best = f; }
  }
  return best;
}
