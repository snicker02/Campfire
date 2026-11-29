// postsym.js — JWildfire's post symmetries, Cut / Gap and conformal post-maps on the CPU, as in Brad
// Stefanov's JWildfire extensions v1.15 (DefaultRenderIterationState): every plotted point goes through
//
//   cut -> post symmetry -> conformal map -> camera
//
// The geometry classes (wallpaper, frieze, quasiperiodic, hyperbolic, space and polyhedral groups,
// SymmetryCut, ConformalMap) are JWildfire's own Java, translated by tools/j2js.mjs into
// variations/postsym_gen.js; the projectors below are line-by-line twins of the Java ones.
import { EXTRA_CLASSES as P } from './variations/postsym_gen.js';
import { is3dProjectionRequired } from './flame.js';

export const PostSymmetryType = P.PostSymmetryType;
export const { RandomCopySymmetry, Symmetry3D, SymmetryCut, ConformalMap, WallpaperSymmetry, PostSymmetryGroupWFFunc, ConformalMapWFFunc } = P;

// the flame fields the Java classes read, with JWildfire's defaults (Flame.resetPostSymmetrySettings,
// resetConformalSettings); Campfire's flame uses the same names
export const POST_DEFAULTS = {
  postSymmetryAspect: 1.0, postSymmetryAngle: 75.0, postSymmetryCut: false, postSymmetryHyperP: 7, postSymmetryHyperQ: 3,
  postSymmetrySpaceGroup: 225, postSymmetryLayers: 1, postSymmetryCRatio: 1.0, postSymmetryPhason: 0.0, postSymmetryPhasonAngle: 0.0,
  postSymmetryHyperView: 'DISK', postSymmetryTilt: 0.0, postSymmetryPan: 0.0, postSymmetryPanAngle: 0.0, postSymmetryCutAngle: 20.0,
  postSymmetryCutOffset: 0.25, postSymmetryGap: 0.0,
};
export const CONFORMAL_DEFAULTS = {
  conformalType: 'NONE', conformalTwist: 1, conformalCut: true, conformalEven: true, conformalCentreX: 0.0, conformalCentreY: 0.0,
  conformalScale: 1.0, conformalRotation: 0.0, conformalRatio: 4.0, conformalInnerRadius: 0.5, conformalZoom: 0.0, conformalPoleX: 2.0, conformalPoleY: 0.0,
};
const ENUMS = { postSymmetryType: P.PostSymmetryType, postSymmetryHyperView: P.HyperbolicView, conformalType: P.ConformalMapType };
const COPY = ['postSymmetryType', 'postSymmetryOrder', 'postSymmetryCentreX', 'postSymmetryCentreY', 'postSymmetryDistance', 'postSymmetryRotation',
  ...Object.keys(POST_DEFAULTS), ...Object.keys(CONFORMAL_DEFAULTS), 'camPerspective', 'camPitch', 'camRoll', 'camYaw', 'camZoom', 'centreX', 'centreY'];

// all post symmetry type names, in JWildfire's order
export const POST_SYMMETRY_TYPES = P.PostSymmetryType.values().map(t => t.name());
// their kinds (BASIC, ROSETTE, WALLPAPER, FRIEZE, QUASI, HYPERBOLIC, SPACE, POLYHEDRAL)
export const POST_KINDS = P.PostSymmetryType.values().map(t => t.getKind().name());

/**
 * JWildfire's Flame for a Campfire flame rendered at imageW x imageH: the pixels per unit are those of the
 * render (Campfire scales them with the render width), the enum settings are enum constants.
 */
export function javaFlame(flame, imageW, imageH) {
  const jf = new P.Flame();
  for (const k of COPY) {
    let v = flame[k];
    if (v === undefined) v = k in POST_DEFAULTS ? POST_DEFAULTS[k] : CONFORMAL_DEFAULTS[k];
    if (v === undefined) continue;
    if (ENUMS[k]) { const E = ENUMS[k]; v = E.$values.find(e => e.name() === v) || E.$values[0]; }
    jf[k] = v;
  }
  jf.pixelsPerUnit = flame.pixelsPerUnit * (imageW / flame.width);
  jf.pixelsPerUnitScale = 1.0;
  jf.width = imageW | 0; jf.height = imageH | 0;
  // Campfire also views in 3D for bank and camera position; the Java tests pitch, yaw and perspective only
  // (RandomCopySymmetry.localViewBox): give it a 3D view so the copies still cover the picture
  if (is3dProjectionRequired(flame) && Math.abs(jf.camPitch) < 1e-9 && Math.abs(jf.camYaw) < 1e-9 && Math.abs(jf.camPerspective) < 1e-9) jf.camPerspective = 1e-6;
  return jf;
}

const clampOrder = n => Math.max(1, Math.min(64, n | 0));

/**
 * The post-processing chain for a flame (javaFlame), as DefaultRenderIterationState builds it.
 *   sink(q):   plots q (the camera projection); q is never kept
 *   point(q):  the original point / axis symmetries (Campfire's own code), or null
 *   rand():    uniform random number in [0, 1), the render's generator
 * Returns { project(q), countScale, k1Div } — countScale weights the counts (LogScaleCalculator: copies
 * spread over the view, conformal copies), k1Div divides the brightness k1 (dihedral, as LogScaleCalculator).
 */
export function buildChain(jf, imageW, imageH, rand, sink, point, XYZPoint) {
  const randGen = { random: rand };
  let projector = sink;
  let countScale = 1.0, k1Div = 1.0;
  // conformal post-map: applied to everything the post symmetry plots
  const map = ConformalMap.create(jf, imageW, imageH);
  if (map !== null) {
    const parent = projector, ps = new XYZPoint(), xy = new Float64Array(2 * Math.max(1, map.maxCopies()));
    projector = q => {
      if (q.doHide) return;
      const n = map.mapAll(q.x, q.y, randGen, xy);
      for (let i = 0; i < n; i++) {
        ps.assign(q);
        ps.x = xy[2 * i];
        ps.y = xy[2 * i + 1];
        parent(ps);
      }
    };
    countScale *= map.getBrightnessFactor();
  }
  const type = jf.postSymmetryType;
  const T = P.PostSymmetryType;
  let randomCopies = null;
  if (type === T.POINT || type === T.X_AXIS || type === T.Y_AXIS) {
    if (point) { const parent = projector; projector = q => point(q, parent); }
  } else if (type === T.DIHEDRAL) {
    const parent = projector, order = clampOrder(jf.postSymmetryOrder);
    const centreX = jf.postSymmetryCentreX, centreY = jf.postSymmetryCentreY;
    const cosa = new Float64Array(order), sina = new Float64Array(order);
    for (let i = 0; i < order; i++) { const a = 2.0 * Math.PI * i / order; cosa[i] = Math.cos(a); sina[i] = Math.sin(a); }
    const m = 2.0 * jf.postSymmetryRotation * Math.PI / 180.0;
    const c2 = Math.cos(m), s2 = Math.sin(m);
    const ps = new XYZPoint();
    projector = q => {
      if (q.doHide) return;
      const dx = q.x - centreX, dy = q.y - centreY;
      // the mirror image in the first mirror
      const mx = c2 * dx + s2 * dy, my = s2 * dx - c2 * dy;
      for (let i = 0; i < order; i++) {
        ps.assign(q);
        ps.x = centreX + cosa[i] * dx - sina[i] * dy;
        ps.y = centreY + sina[i] * dx + cosa[i] * dy;
        parent(ps);
        ps.assign(q);
        ps.x = centreX + cosa[i] * mx - sina[i] * my;
        ps.y = centreY + sina[i] * mx + cosa[i] * my;
        parent(ps);
      }
    };
    k1Div = 2.0 * order;
  } else if (type !== T.NONE) {
    randomCopies = RandomCopySymmetry.create(jf, imageW, imageH);
    if (randomCopies instanceof Symmetry3D) {
      const parent = projector, sym = randomCopies, plots = sym.getPlotsPerSample(), ps = new XYZPoint(), xyz = new Float64Array(3);
      projector = q => {
        if (q.doHide || !sym.keep(q.x, q.y, q.z)) return;
        for (let i = 0; i < plots; i++) {
          sym.copy3D(q.x, q.y, q.z, rand(), rand(), rand(), rand(), xyz);
          ps.assign(q);
          ps.x = xyz[0];
          ps.y = xyz[1];
          ps.z = xyz[2];
          parent(ps);
        }
      };
    } else if (randomCopies !== null) {
      const parent = projector, sym = randomCopies, plots = sym.getPlotsPerSample(), ps = new XYZPoint(), xy = new Float64Array(2);
      projector = q => {
        if (q.doHide) return;
        for (let i = 0; i < plots; i++) {
          if (!sym.copy(q.x, q.y, rand(), rand(), rand(), xy)) continue;
          ps.assign(q);
          ps.x = xy[0];
          ps.y = xy[1];
          parent(ps);
        }
      };
    }
    if (randomCopies !== null && type.isTiling()) countScale *= randomCopies.getBrightnessFactor();
  }
  if (SymmetryCut.isActive(jf) && type !== T.NONE) {
    const cut = SymmetryCut.create(jf, randomCopies);
    if (cut !== null) {
      const parent = projector;
      projector = q => { if (q.doHide || !cut.keep(q.x, q.y)) return; parent(q); };
    }
  }
  return { project: projector, countScale, k1Div, randomCopies, conformal: map };
}

/** whether a flame needs the chain (anything beyond Campfire's original point / axis symmetries) */
export function needsChain(flame) {
  const t = flame.postSymmetryType || 'NONE';
  if (!['NONE', 'POINT', 'X_AXIS', 'Y_AXIS'].includes(t)) return true;
  if (flame.conformalType && flame.conformalType !== 'NONE') return true;
  return t !== 'NONE' && !!flame.postSymmetryCut;
}

/** the brightness weights of a flame (LogScaleCalculator), cached by the settings they depend on (tonemap) */
let lastKey = null, lastWeights = null;
export function brightness(flame, imageW, imageH) {
  if (!needsChain(flame)) return { countScale: 1.0, k1Div: 1.0 };
  const key = JSON.stringify([imageW, imageH, flame.width, flame.pixelsPerUnit, flame.camBank, flame.camPosX, flame.camPosY, flame.camPosZ, ...COPY.map(k => flame[k])]);
  if (key === lastKey) return lastWeights;
  lastWeights = weights(flame, imageW, imageH); lastKey = key;
  return lastWeights;
}
function weights(flame, imageW, imageH) {
  const jf = javaFlame(flame, imageW, imageH);
  let countScale = 1.0, k1Div = 1.0;
  const type = jf.postSymmetryType;
  if (type === P.PostSymmetryType.DIHEDRAL) k1Div = 2.0 * clampOrder(jf.postSymmetryOrder);
  else if (type.isTiling()) { const c = RandomCopySymmetry.create(jf, imageW, imageH); if (c !== null) countScale = c.getBrightnessFactor(); }
  const map = ConformalMap.create(jf, imageW, imageH);
  if (map !== null) countScale *= map.getBrightnessFactor();
  return { countScale, k1Div };
}
