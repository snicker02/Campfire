// batch.js — JWildfire's random batch: pick a flame generator, symmetry generator and gradient generator
// by name (as in JWildfire's "Rnd flame-generator" / "Symmetry" / "Gradient" boxes) and make samples.
// Ported from JWildfire (C) Andreas Maschke, GNU LGPL 2.1 or later.
import { CLASSES } from './generated.js';
import * as RT from './randgen_runtime.js';
import { toModel, reviveFlame } from '../scripts/scriptapi.js';
import { SYMMETRY_GROUP_GENERATORS } from './symmetrygroups.js';
import { randomScriptFlame } from '../scripts/runscript.js';
import { GENERATOR_LIST } from './list.js';
import { ensureFlameImages, flameUsesImages } from '../variations/images.js';

// "RunRandomScript" inside the batch: the same script runner as the Random Style list
RT.__setScriptRunner(() => reviveFlame(randomScriptFlame(null, 1)));

const named = (re) => {
  const out = new Map();
  for (const C of Object.values(CLASSES)) {
    if (!re.test(C.name) || /^Abstract/.test(C.name) || !Object.prototype.hasOwnProperty.call(C.prototype, 'getName')) continue;
    try { out.set(new C().getName(), C); } catch (e) { }
  }
  return out;
};
const GENERATORS = named(/RandomFlameGenerator$/);
// generators that can't run here (missing variations, image resources, sub-flames) are also taken out of the
// lists that "(All)", "Black&White", "Layers", ... pick from, so those never land on one
const AVAILABLE = new Set(GENERATOR_LIST.map(g => g.name));
const isOut = (g) => { try { const n = g.getName(); return /^Solid/.test(n) || ['SubFlame', 'Color map', 'Wikimedia commons'].includes(n) || (AVAILABLE.size > 1 && !AVAILABLE.has(n) && n !== 'RunRandomScript'); } catch (e) { return false; } };
for (const C of Object.values(CLASSES)) {
  for (const k of Object.getOwnPropertyNames(C)) {
    const v = C[k];
    if (Array.isArray(v) && v.length && v[0] && typeof v[0].prepareFlame === 'function') {
      for (let i = v.length - 1; i >= 0; i--) if (isOut(v[i])) v.splice(i, 1);
    }
  }
}
GENERATORS.set('RunRandomScript', RT.RunRandomScriptRandomFlameGenerator);
const SYMMETRY = named(/RandomSymmetryGenerator$/);
// the v1.15 symmetry group generators (not translated: they come with Campfire's own port of the extensions)
for (const C of SYMMETRY_GROUP_GENERATORS) SYMMETRY.set(new C().getName(), C);
const GRADIENTS = named(/RandomGradientGenerator$/);

export const generatorNames = () => [...GENERATORS.keys()].sort((a, b) => a === '(All)' ? -1 : b === '(All)' ? 1 : a.localeCompare(b));
export const symmetryNames = () => [...SYMMETRY.keys()];
export const gradientNames = () => [...GRADIENTS.keys()];

// one sample, like RandomFlameGeneratorSampler.createSample(); returns a plain model flame plus its coverage preview
export function createSample(opts) { return finish(sampler(opts).createSample()); }
// the same, fetching the pictures a flame needs (Painterly's brushes) before its preview render: the batch worker's way
export async function createSampleAsync(opts) {
  return finish(await sampler(opts).createSampleAsync(async (flame) => { const m = toModel(flame); if (flameUsesImages(m)) await ensureFlameImages(m); }));
}
function sampler({ generator = '(All)', symmetry = 'None', gradient = '(All)', quality = 'NORMAL', w = 96, h = 72 } = {}) {
  const G = GENERATORS.get(generator) || GENERATORS.get('(All)');
  const S = SYMMETRY.get(symmetry);
  const P = GRADIENTS.get(gradient) || GRADIENTS.get('(All)');
  const gradGen = new P();
  const keyFrames = 3 + Math.floor(Math.random() * 56);
  const fade = Math.random() > 0.33, uniform = Math.random() > 0.75;
  return new RT.RandomFlameGeneratorSampler(w, h, null, new G(), S ? new S() : null, gradGen, null, keyFrames, fade, uniform, RT.RandomBatchQuality[quality] || RT.RandomBatchQuality.NORMAL);
}
function finish(s) {
  const f = s.getFlame();
  if (!f) throw new Error('no flame');
  const m = toModel(f);
  m.extra = m.extra || {};
  return { flame: m, image: s.shot && s.shot.image, w: s.shot && s.shot.w, h: s.shot && s.shot.h, coverage: s.coverage };
}
