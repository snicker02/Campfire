// random.js — random flame generators, mutations, random gradients and view fitting.
import { newFlame, newXForm, newVariation, gradientPalette, cloneFlame } from './flame.js';
import { hasVariation, variationNames, randomizedParams, defaultParams, variationInfo } from './variations/registry.js';
import { FlameIterator } from './iterator.js';

const R = Math.random;
const rr = (a, b) => a + (b - a) * R();
const pick = (arr) => arr[Math.floor(R() * arr.length)];

// variations that reliably look good in the classic generator
export const NICE = ['linear', 'sinusoidal', 'spherical', 'swirl', 'horseshoe', 'polar', 'handkerchief', 'heart', 'disc', 'spiral', 'hyperbolic',
  'diamond', 'julia', 'bent', 'waves', 'fisheye', 'popcorn', 'exponential', 'power', 'cosine', 'rings', 'fan', 'blob', 'pdj', 'fan2', 'rings2',
  'eyefish', 'bubble', 'cylinder', 'julian', 'juliascope', 'radial_blur', 'pie', 'ngon', 'curl', 'rectangles', 'tangent', 'cross', 'disc2',
  'super_shape', 'flower', 'conic', 'parabola', 'bent2', 'bipolar', 'butterfly', 'cell', 'cpow', 'curve', 'edisc', 'elliptic', 'escher', 'foci',
  'loonie', 'modulus', 'oscilloscope', 'polar2', 'popcorn2', 'scry', 'separation', 'split', 'splits', 'stripes', 'wedge', 'wedge_julia', 'wedge_sph',
  'whorl', 'waves2', 'exp', 'log', 'sin', 'cos', 'tan', 'sinh', 'cosh', 'tanh', 'auger', 'flux', 'mobius', 'spirograph', 'epispiral', 'hypertile',
  'hypertile1', 'hypertile2', 'xheart', 'bwraps', 'eclipse', 'collideoscope', 'circlize', 'checks', 'truchet', 'waffle', 'glynnia', 'blade', 'twintrian',
  'arch', 'square', 'rays', 'secant2', 'lazysusan', 'boarders', 'gaussian_blur', 'blur'].filter(hasVariation);
const FINALS = ['spherical', 'julian', 'juliascope', 'bubble', 'polar', 'disc', 'eyefish', 'fisheye', 'hyperbolic', 'swirl', 'cylinder', 'julia', 'curl', 'heart', 'cpow', 'elliptic', 'exp', 'log', 'mobius'].filter(hasVariation);
const BLURS = ['gaussian_blur', 'blur', 'radial_blur', 'pre_blur'].filter(hasVariation);

function randomAffine(scaleMin = 0.25, scaleMax = 0.95) {
  const a = rr(0, 2 * Math.PI), s = rr(scaleMin, scaleMax), s2 = s * rr(0.6, 1.2);
  const shear = R() < 0.3 ? rr(-0.4, 0.4) : 0;
  const ca = Math.cos(a), sa = Math.sin(a);
  return [s * ca, s * sa, -s2 * sa + shear, s2 * ca, rr(-1.2, 1.2), rr(-1.2, 1.2)];
}

export function randomVariation(pool, amount) {
  const name = pick(pool);
  return newVariation(name, amount, randomizedParams(name));
}

// HSV -> RGB
function hsv(h, s, v) {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export function randomPalette(style) {
  style = style || pick(['harmonic', 'harmonic', 'contrast', 'mono', 'wild']);
  const keys = [];
  const n = 3 + Math.floor(R() * 6);
  const baseH = R();
  for (let i = 0; i < n; i++) {
    let h, s, v;
    if (style === 'mono') { h = baseH + rr(-0.04, 0.04); s = rr(0.4, 1); v = rr(0.15, 1); }
    else if (style === 'contrast') { h = baseH + (i % 2) * 0.5 + rr(-0.05, 0.05); s = rr(0.6, 1); v = rr(0.4, 1); }
    else if (style === 'wild') { h = R(); s = rr(0.5, 1); v = rr(0.3, 1); }
    else { h = baseH + rr(-0.18, 0.18); s = rr(0.45, 1); v = rr(0.25, 1); }
    keys.push([i / (n - 1), hsv(h, s, v)]);
  }
  return gradientPalette(keys);
}

export const PALETTE_PRESETS = {
  'Fire': [[0, [0, 0, 0]], [0.25, [120, 10, 30]], [0.5, [230, 80, 10]], [0.75, [255, 200, 60]], [1, [255, 255, 230]]],
  'Ice': [[0, [5, 10, 40]], [0.35, [30, 90, 200]], [0.7, [140, 220, 255]], [1, [255, 255, 255]]],
  'Aurora': [[0, [10, 20, 60]], [0.3, [20, 160, 120]], [0.6, [120, 255, 160]], [0.8, [200, 80, 255]], [1, [255, 220, 255]]],
  'Ember': [[0, [40, 0, 0]], [0.4, [200, 30, 0]], [0.7, [255, 140, 0]], [1, [255, 240, 180]]],
  'Ocean': [[0, [0, 20, 40]], [0.4, [0, 110, 140]], [0.7, [60, 200, 200]], [1, [230, 255, 240]]],
  'Neon': [[0, [255, 0, 128]], [0.33, [0, 255, 255]], [0.66, [255, 255, 0]], [1, [128, 0, 255]]],
  'Gold': [[0, [30, 15, 0]], [0.4, [160, 100, 20]], [0.75, [250, 210, 90]], [1, [255, 250, 220]]],
  'Toxic': [[0, [0, 20, 0]], [0.5, [80, 255, 0]], [0.8, [220, 255, 60]], [1, [255, 255, 200]]],
  'Rainbow': [[0, [255, 0, 0]], [0.17, [255, 160, 0]], [0.33, [255, 255, 0]], [0.5, [0, 220, 0]], [0.67, [0, 120, 255]], [0.83, [120, 0, 255]], [1, [255, 0, 160]]],
  'Grayscale': [[0, [0, 0, 0]], [1, [255, 255, 255]]],
  'Plasma': [[0, [13, 8, 135]], [0.25, [126, 3, 168]], [0.5, [204, 71, 120]], [0.75, [248, 149, 64]], [1, [240, 249, 33]]],
  'Viridis': [[0, [68, 1, 84]], [0.25, [59, 82, 139]], [0.5, [33, 145, 140]], [0.75, [94, 201, 98]], [1, [253, 231, 37]]],
};
export const presetPalette = (name) => gradientPalette(PALETTE_PRESETS[name]);

// ------------------------------------------------------------------ generators
export const GENERATORS = ['Classic', 'Symmetric', 'Spiral', 'Blur-lit', 'Exotic'];

export function randomFlame(style = 'Classic') {
  const f = newFlame();
  f.width = 800; f.height = 600;
  const L = f.layers[0];
  L.palette = randomPalette();
  const nx = style === 'Spiral' ? 2 + Math.floor(R() * 2) : 2 + Math.floor(R() * 3);
  const pool = style === 'Exotic' ? variationNames().filter(n => { const i = variationInfo(n); return i && i.priority === 0 && !/^(dc_|post_|pre_|t_|bg_|z|lazyTravis|sattractor|plot|parplot|isosfplot|yplot|polarplot|obj|svg|text|image|ifs_|lsystem|post|pre)/i.test(n); }) : NICE;
  for (let i = 0; i < nx; i++) {
    const xf = newXForm({ weight: rr(0.2, 1), color: i / Math.max(1, nx - 1), colorSymmetry: R() < 0.5 ? 0 : rr(-0.5, 0.9), variations: [] });
    xf.coefs = randomAffine();
    if (style === 'Spiral' && i === 0) {
      const a = rr(0.1, 0.5) * (R() < 0.5 ? -1 : 1), s = rr(0.85, 0.97);
      xf.coefs = [s * Math.cos(a), s * Math.sin(a), -s * Math.sin(a), s * Math.cos(a), rr(-0.3, 0.3), rr(-0.3, 0.3)];
      xf.weight = rr(2, 6);
      xf.variations.push(newVariation('linear', 1));
    } else {
      const nv = R() < 0.55 ? 1 : 2;
      for (let k = 0; k < nv; k++) {
        const v = randomVariation(pool, nv === 1 ? rr(0.5, 1.2) : rr(0.2, 0.9));
        xf.variations.push(v);
      }
      if (R() < 0.25) xf.post = randomAffine(0.6, 1.3).map((c, j) => j >= 4 ? c * 0.3 : c);
    }
    L.xforms.push(xf);
  }
  if (style === 'Symmetric') {
    f.postSymmetryType = R() < 0.75 ? 'POINT' : (R() < 0.5 ? 'X_AXIS' : 'Y_AXIS');
    f.postSymmetryOrder = pick([2, 3, 4, 5, 6, 6, 8, 12]);
    f.postSymmetryDistance = 0; f.postSymmetryRotation = 0;
  }
  if (style === 'Blur-lit' && BLURS.length) {
    const xf = newXForm({ weight: rr(0.05, 0.3), color: R(), colorSymmetry: rr(0.5, 0.95), variations: [newVariation(pick(BLURS), rr(0.3, 1))] });
    xf.coefs = randomAffine(0.2, 0.6);
    L.xforms.push(xf);
  }
  if (R() < (style === 'Classic' ? 0.35 : 0.2) && FINALS.length) {
    const fx = newXForm({ weight: 0, colorSymmetry: 1, variations: [randomVariation(FINALS, rr(0.6, 1.1))] });
    if (R() < 0.5) fx.coefs = [1, 0, 0, 1, rr(-0.3, 0.3), rr(-0.3, 0.3)];
    L.finalXForms.push(fx);
  }
  f.name = style.toLowerCase() + '-' + Math.floor(R() * 1e6).toString(36);
  return f;
}

// sample the attractor (post-final, pre-camera) to judge quality and fit the view
export function sampleAttractor(flame, n = 30000) {
  const it = new FlameIterator(flame, 64, 48, (R() * 1e9) | 0);
  if (!it.layers.length) return null;
  const xs = new Float64Array(n), ys = new Float64Array(n);
  let k = 0;
  const orig = it.projectSym.bind(it);
  it.projectSym = (q) => { if (k < n && isFinite(q.x) && isFinite(q.y)) { xs[k] = q.x; ys[k] = q.y; k++; } };
  let guard = 0;
  while (k < n && guard++ < 50) it.iterate(Math.min(n, 5000), null);
  it.projectSym = orig;
  return { xs: xs.subarray(0, k), ys: ys.subarray(0, k), n: k };
}

// fit centre/scale to the 2%..98% box of the attractor
export function fitView(flame) {
  const s = sampleAttractor(flame, 20000);
  if (!s || s.n < 100) return false;
  const sx = Array.from(s.xs).sort((a, b) => a - b), sy = Array.from(s.ys).sort((a, b) => a - b);
  const q = (arr, t) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(t * arr.length)))];
  const x0 = q(sx, 0.02), x1 = q(sx, 0.98), y0 = q(sy, 0.02), y1 = q(sy, 0.98);
  const w = Math.max(1e-6, x1 - x0), h = Math.max(1e-6, y1 - y0);
  flame.centreX = (x0 + x1) / 2; flame.centreY = (y0 + y1) / 2;
  flame.camZoom = 1; flame.camRoll = 0;
  flame.pixelsPerUnit = 0.9 * Math.min(flame.width / w, flame.height / h);
  return true;
}

// reject flames that collapse to a point/line or explode
export function flameQuality(flame) {
  const s = sampleAttractor(flame, 12000);
  if (!s || s.n < 6000) return 0;
  const G = 48;
  const sx = Array.from(s.xs).sort((a, b) => a - b), sy = Array.from(s.ys).sort((a, b) => a - b);
  const x0 = sx[Math.floor(0.02 * sx.length)], x1 = sx[Math.floor(0.98 * sx.length)], y0 = sy[Math.floor(0.02 * sy.length)], y1 = sy[Math.floor(0.98 * sy.length)];
  const w = x1 - x0, h = y1 - y0;
  if (!(w > 1e-4 && h > 1e-4)) return 0;
  const grid = new Float64Array(G * G);
  for (let i = 0; i < s.n; i++) {
    const gx = Math.floor((s.xs[i] - x0) / w * G), gy = Math.floor((s.ys[i] - y0) / h * G);
    if (gx < 0 || gy < 0 || gx >= G || gy >= G) continue;
    grid[gy * G + gx]++;
  }
  const occ = Array.from(grid).filter(c => c > 0);
  const frac = occ.length / (G * G);
  const mean = occ.reduce((a, b) => a + b, 0) / occ.length;
  const cv = Math.sqrt(occ.reduce((a, b) => a + (b - mean) * (b - mean), 0) / occ.length) / mean;
  // sparse dust, single hot spots and featureless fog all look poor
  if (frac < 0.18 || frac > 0.97 || cv < 0.7 || cv > 6) return 0;
  return frac;
}

export function goodRandomFlame(style, tries = 25) {
  let best = null, bestQ = -1;
  for (let i = 0; i < tries; i++) {
    const f = randomFlame(style);
    let q = 0;
    try { q = flameQuality(f); } catch (e) { q = 0; }
    if (q > 0) { fitView(f); return f; }
    if (q > bestQ) { bestQ = q; best = f; }
  }
  if (best) fitView(best);
  return best;
}

// ------------------------------------------------------------------ mutations
export function mutateFlame(src, strength = 0.5) {
  const f = cloneFlame(src);
  const L = f.layers[0];
  const all = [...L.xforms, ...L.finalXForms];
  const n = 1 + Math.floor(R() * 2 + strength * 2);
  for (let k = 0; k < n; k++) {
    const xf = pick(all);
    const op = R();
    if (op < 0.35) {
      // nudge the affine
      const a = rr(-0.3, 0.3) * strength;
      const c = xf.coefs, ca = Math.cos(a), sa = Math.sin(a);
      const n0 = c[0] * ca - c[1] * sa, n1 = c[0] * sa + c[1] * ca, n2 = c[2] * ca - c[3] * sa, n3 = c[2] * sa + c[3] * ca;
      const s = 1 + rr(-0.15, 0.15) * strength;
      xf.coefs = [n0 * s, n1 * s, n2 * s, n3 * s, c[4] + rr(-0.25, 0.25) * strength, c[5] + rr(-0.25, 0.25) * strength];
    } else if (op < 0.6 && xf.variations.length) {
      const v = pick(xf.variations);
      const pn = Object.keys(v.params);
      if (pn.length && R() < 0.7) { const p = pick(pn); v.params[p] = +(v.params[p] + (Math.abs(v.params[p]) * 0.25 + 0.1) * rr(-1, 1) * strength).toFixed(6); }
      else v.amount = +(v.amount * (1 + rr(-0.3, 0.3) * strength)).toFixed(6);
    } else if (op < 0.75) {
      // swap a variation for another one
      const pool = NICE;
      if (xf.variations.length && R() < 0.6) xf.variations[Math.floor(R() * xf.variations.length)] = randomVariation(pool, rr(0.3, 1));
      else xf.variations.push(randomVariation(pool, rr(0.1, 0.5)));
    } else if (op < 0.9) {
      xf.color = R();
    } else {
      xf.weight = Math.max(0.01, xf.weight * rr(0.5, 1.6));
    }
  }
  if (R() < 0.2 * strength) L.palette = randomPalette();
  return f;
}
