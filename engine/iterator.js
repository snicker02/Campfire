// iterator.js — chaos-game core. Port of JWildfire's XForm.transformPoint pipeline,
// Layer.refreshModWeightTables, DefaultRenderIterationState and FlameRendererView.
// Runs inside workers (and in Node for tests).
import { XYZPoint } from './variations/varbase.js';
import { createVariation, applyResources } from './variations/registry.js';
import { is3dProjectionRequired, trailPlotsPerIteration } from './flame.js';
import { filterSize } from './filters.js';
import { buildChain, javaFlame, needsChain } from './postsym.js';
import { COLOR_TYPES, isDiffusionVariant, isPattern, diffuse, patternIndex, patternParams, pingPong, contrast } from './colortypes.js';
import { TrailPlotter } from './trail.js';
import { createDOF } from './dof.js';
import { SolidRaster, solidActive, withShadows, shadowMapSizes, lightView, globeShadows } from './solid.js';

const EPS = 1e-8;
const TABLE = 1024;
const INITIAL_ITERATIONS = 42;

// ------------------------------------------------------------------ RNG (xoshiro128**)
// fast inline version used everywhere
function makeRandom(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const sm = () => { s = (s + 0x9e3779b9) | 0; let z = s; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); return (z ^ (z >>> 16)) >>> 0; };
  let a = sm(), b = sm(), c = sm(), d = sm();
  const INV = 1 / 4294967296;
  return function rnd() {
    const t = b << 9;
    let r = Math.imul(b, 5); r = Math.imul((r << 7) | (r >>> 25), 9);
    c ^= a; d ^= b; b ^= c; a ^= d; c ^= t; d = (d << 11) | (d >>> 21);
    return (r >>> 0) * INV;
  };
}

// ------------------------------------------------------------------ xform proxy (what variations see as pXForm)
function xformProxy(m, owner) {
  const c = m.coefs, p = m.post;
  const o = {
    getXYCoeff00: () => c[0], getXYCoeff01: () => c[1], getXYCoeff10: () => c[2], getXYCoeff11: () => c[3], getXYCoeff20: () => c[4], getXYCoeff21: () => c[5],
    getXYPostCoeff00: () => p[0], getXYPostCoeff01: () => p[1], getXYPostCoeff10: () => p[2], getXYPostCoeff11: () => p[3], getXYPostCoeff20: () => p[4], getXYPostCoeff21: () => p[5],
    getColor: () => m.color, getColorSymmetry: () => m.colorSymmetry, getWeight: () => m.weight, getOpacity: () => m.opacity,
    getOwner: () => owner,
  };
  // the YZ / ZX affines and JWildfire's "has coefficients" flags (polyhedral_sphere's projection 5 reads them)
  const ID = [1, 0, 0, 1, 0, 0];
  for (const [nm, key] of [['XY', 'coefs'], ['XYPost', 'post'], ['YZ', 'yz'], ['YZPost', 'yzPost'], ['ZX', 'zx'], ['ZXPost', 'zxPost']]) {
    const arr = () => m[key] || ID;
    ['00', '01', '10', '11', '20', '21'].forEach((sfx, i) => { o['get' + nm + 'Coeff' + sfx] = () => arr()[i]; });
    o['isHas' + nm + 'Coeffs'] = () => hasCoeffs(arr());
  }
  return o;
}

function hasCoeffs(c) {
  return Math.abs(c[0] - 1) > EPS || Math.abs(c[1]) > EPS || Math.abs(c[2]) > EPS || Math.abs(c[3] - 1) > EPS || Math.abs(c[4]) > EPS || Math.abs(c[5]) > EPS;
}

// compile one model xform into the runtime structure
function compileXForm(m, isFinal, ctx, layerProxy, warnings) {
  let colorType = m.colorType || (isFinal ? 'NONE' : 'DIFFUSION');
  if (!COLOR_TYPES.includes(colorType)) { warnings.add('color_type ' + colorType + ' rendered as DIFFUSION'); colorType = 'DIFFUSION'; }
  const sym = Math.max(-1, Math.min(1, m.colorSymmetry));
  let c1 = (1 + sym) * 0.5, c2 = m.color * (1 - sym) * 0.5;
  const variant = isDiffusionVariant(colorType), pattern = isPattern(colorType);
  if (colorType !== 'DIFFUSION' && colorType !== 'TARGETG' && !variant) { c1 = 1; c2 = 0; }
  // JWildfire's TARGET / TARGETG (TransformationTargetColorStep: the point's colour moves towards a fixed colour,
  // the transform's own for TARGET, the gradient's at Color for TARGETG) and DISTANCE (TransformationDistanceColorStep:
  // the gradient at Color + the distance the transform moved the point, times Symmetry + 1)
  let tgt = null;
  if (colorType === 'TARGET') { const t = m.targetColor || [0, 0, 0]; tgt = t.map(v => v * 200.0 / 256.0); } // RenderColor
  else if (colorType === 'TARGETG') {
    let ci = Math.trunc(m.color * 254 + 0.5); if (!(ci >= 0)) ci = 0; else if (ci > 255) ci = 255;
    tgt = [ci, -1, 0]; // the gradient entry, resolved against the layer's palette in transformPoint
  }
  const rt = {
    colorType, c1, c2, colorSymmetry: sym,
    kind: colorType === 'DISTANCE' ? 1 : colorType === 'TARGET' || colorType === 'TARGETG' ? 2 : 0, tgt, tgtT: (sym + 1.0) / 2.0, distMult: sym + 1, color: m.color,
    // v1.15 colour types: 1 = diffusion variant (ColorType.diffuse), pattern 1 = lookup remap (PINGPONG, CONTRAST), 2 = spatial pattern
    variant, pattern: pattern ? (colorType === 'PINGPONG' || colorType === 'CONTRAST' ? 1 : 2) : 0, target: m.color, pat: pattern ? patternParams(m.color, sym) : null,
    c: Float64Array.from(m.coefs), pc: Float64Array.from(m.post),
    yz: Float64Array.from(m.yz || [1, 0, 0, 1, 0, 0]), yzp: Float64Array.from(m.yzPost || [1, 0, 0, 1, 0, 0]),
    zx: Float64Array.from(m.zx || [1, 0, 0, 1, 0, 0]), zxp: Float64Array.from(m.zxPost || [1, 0, 0, 1, 0, 0]),
    hasXY: hasCoeffs(m.coefs), hasYZ: hasCoeffs(m.yz || [1, 0, 0, 1, 0, 0]), hasZX: hasCoeffs(m.zx || [1, 0, 0, 1, 0, 0]),
    hasXYP: hasCoeffs(m.post), hasYZP: hasCoeffs(m.yzPost || [1, 0, 0, 1, 0, 0]), hasZXP: hasCoeffs(m.zxPost || [1, 0, 0, 1, 0, 0]),
    drawMode: Math.abs(m.opacity) <= EPS ? 1 : (Math.abs(m.opacity - 1) > EPS ? 2 : 0), // 0 normal 1 hidden 2 opaque
    opacity: m.opacity,
    // XForm.material1 / material2 (the material index moves like the colour)
    m1: (1 + (m.materialSpeed || 0)) * 0.5, m2: (m.material || 0) * (1 - (m.materialSpeed || 0)) * 0.5,
    pre: [], norm: [], postv: [],
    next: null,
  };
  const proxy = xformProxy(m, layerProxy);
  for (const v of m.variations) {
    if (!v.amount && v.amount !== 0) continue;
    const f = createVariation(v.name);
    if (!f) { warnings.add('unknown variation ' + v.name); continue; }
    try {
      // text resources (the plot variations' formulas) first, then the parameters, as JWildfire's reader does
      applyResources(f, v.res);
      for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { /* unknown param */ } }
      // second pass for variations whose parameter list depends on other params
      for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
      f.initOnce(ctx, layerProxy, proxy, v.amount);
      f.init(ctx, layerProxy, proxy, v.amount);
      if (f.formulaError) warnings.add(`${v.name}: formula error (${f.formulaError})`);
    } catch (e) { warnings.add('variation ' + v.name + ' failed to init'); continue; }
    const fp = f.getPriority();
    const up = (v.priority === null || v.priority === undefined) ? fp : v.priority;
    // as XForm.initTransform: a pre/post-inverse variation (priority 2 or -2) runs in both phases, the same
    // instance: priority 2 as its inverse before the normal variations (PreInvVariationTransformationStep) and
    // forward after them; -2 forward before and inverse after (PostInvVariationTransformationStep)
    if (up < 0 || up === 2) rt.pre.push({ f, amount: v.amount, proxy, inv: fp === 2, enforced: fp >= 0 && fp !== 2 });
    if (up === 0) rt.norm.push({ f, amount: v.amount, proxy, inv: false, enforced: fp !== 0 });
    if (up > 0 || up === -2) rt.postv.push({ f, amount: v.amount, proxy, inv: fp === -2, enforced: fp <= 0 && fp !== -2 });
  }
  rt.proxy = proxy;
  return rt;
}

// ------------------------------------------------------------------ transform (XForm.transformPoint)
const affineT = new XYZPoint(), varT = new XYZPoint(), tmpP0 = new XYZPoint();
const TEMPS = { aT: affineT, vT: varT, tmp: tmpP0 };
// working points for a transformPoint call made from inside a variation (subflame_wf runs its own flame), so the
// outer call's points stay intact
export function newTemps() { return { aT: new XYZPoint(), vT: new XYZPoint(), tmp: new XYZPoint() }; }

function transformPoint(xf, ctx, src, dst, pal, T = TEMPS) {
  const aT = T.aT, vT = T.vT, tmpP = T.tmp;
  const ox = src.x, oy = src.y, oz = src.z; // TransformationInitStep's oldx / oldy / oldz (DISTANCE): src may be dst
  // TransformationInitStep
  // lean version of aT.clear(): every field a step reads is (re)set below
  aT.validSumsq = aT.validSqrt = aT.validAtan = aT.validAtanYX = aT.validSinA = aT.validCosA = false;
  aT.modGamma = aT.modContrast = aT.modSaturation = aT.modHue = 0.0;
  aT.weightMapValue = 0.0;
  aT.doHide = src.doHide;
  aT.receiveOnlyShadows = false;
  if (xf.variant) aT.color = diffuse(xf.colorType, src.color, xf.c1, xf.target);
  else if (xf.colorType !== 'CYCLIC') aT.color = src.color * xf.c1 + xf.c2;
  else { let c = (src.color + xf.colorSymmetry) % 1.0; if (c < 0) c += 1.0; aT.color = c; }
  aT.rgbColor = false;
  aT.redColor = src.redColor; aT.greenColor = src.greenColor; aT.blueColor = src.blueColor;
  aT.material = src.material * xf.m1 + xf.m2;
  // affine
  let x = src.x, y = src.y, z = src.z;
  if (xf.hasXY || xf.hasYZ || xf.hasZX) {
    const c = xf.c;
    if (xf.hasXY) { const nx = c[0] * x + c[2] * y, ny = c[1] * x + c[3] * y; x = nx; y = ny; }
    if (xf.hasYZ) { const q = xf.yz; const ny = q[0] * y + q[2] * z, nz = q[1] * y + q[3] * z; y = ny; z = nz; }
    if (xf.hasZX) { const q = xf.zx; const nx = q[0] * x + q[2] * z, nz = q[1] * x + q[3] * z; x = nx; z = nz; }
    aT.x = x + c[4] + xf.zx[4]; aT.y = y + c[5] + xf.yz[4]; aT.z = z + xf.yz[5] + xf.zx[5];
  } else { aT.x = x; aT.y = y; aT.z = z; }
  // TransformationPreparePreVariationsStep
  vT.invalidate();
  vT.x = vT.y = vT.z = 0.0;
  vT.color = aT.color; vT.material = aT.material; vT.receiveOnlyShadows = aT.receiveOnlyShadows;
  vT.modGamma = vT.modContrast = vT.modSaturation = vT.modHue = 0;
  vT.rgbColor = aT.rgbColor; vT.redColor = aT.redColor; vT.greenColor = aT.greenColor; vT.blueColor = aT.blueColor; vT.doHide = aT.doHide;
  // pre variations
  const pre = xf.pre;
  for (let i = 0; i < pre.length; i++) {
    const s = pre[i];
    if (s.inv) s.f.invtransform(ctx, s.proxy, aT, vT, s.amount);
    else if (s.enforced) { tmpP.assign(aT); s.f.transform(ctx, s.proxy, tmpP, aT, s.amount); }
    else s.f.transform(ctx, s.proxy, aT, vT, s.amount);
    aT.invalidate();
  }
  // TransformationPrepareVariationsStep
  vT.color = aT.color; vT.material = aT.material; vT.receiveOnlyShadows = aT.receiveOnlyShadows;
  vT.rgbColor = aT.rgbColor; vT.redColor = aT.redColor; vT.greenColor = aT.greenColor; vT.blueColor = aT.blueColor; vT.doHide = aT.doHide;
  const norm = xf.norm;
  for (let i = 0; i < norm.length; i++) {
    const s = norm[i];
    if (s.enforced) { tmpP.assign(vT); s.f.transform(ctx, s.proxy, tmpP, vT, s.amount); } // EnforcedVariationTransformationStep
    else s.f.transform(ctx, s.proxy, aT, vT, s.amount);
  }
  const post = xf.postv;
  for (let i = 0; i < post.length; i++) {
    const s = post[i];
    if (s.inv) s.f.invtransform(ctx, s.proxy, aT, vT, s.amount);
    else if (s.enforced) { tmpP.assign(vT); s.f.transform(ctx, s.proxy, tmpP, vT, s.amount); }
    else s.f.transform(ctx, s.proxy, aT, vT, s.amount);
  }
  // TransformationPreparePostAffineStep
  dst.color = vT.color; dst.material = vT.material; dst.receiveOnlyShadows = vT.receiveOnlyShadows;
  dst.rgbColor = vT.rgbColor; dst.redColor = vT.redColor; dst.greenColor = vT.greenColor; dst.blueColor = vT.blueColor; dst.doHide = vT.doHide;
  // post affine
  if (xf.hasXYP || xf.hasYZP || xf.hasZXP) {
    let px = vT.x, py = vT.y, pz = vT.z;
    const c = xf.pc;
    if (xf.hasXYP) { const nx = c[0] * px + c[2] * py, ny = c[1] * px + c[3] * py; px = nx; py = ny; }
    if (xf.hasYZP) { const q = xf.yzp; const ny = q[0] * py + q[2] * pz, nz = q[1] * py + q[3] * pz; py = ny; pz = nz; }
    if (xf.hasZXP) { const q = xf.zxp; const nx = q[0] * px + q[2] * pz, nz = q[1] * px + q[3] * pz; px = nx; pz = nz; }
    dst.x = px + c[4] + xf.zxp[4]; dst.y = py + c[5] + xf.yzp[4]; dst.z = pz + xf.yzp[5] + xf.zxp[5];
  } else { dst.x = vT.x; dst.y = vT.y; dst.z = vT.z; }
  dst.invalidate();
  // gradient colour step (TransformationPatternColorStep first for the pattern types)
  if (xf.kind !== 0) {
    if (dst.rgbColor) return;
    if (xf.kind === 1) {
      // TransformationDistanceColorStep: (int) truncates (saturating), then % PALETTE_SIZE
      const d = Math.sqrt((ox - dst.x) * (ox - dst.x) + (oy - dst.y) * (oy - dst.y) + (oz - dst.z) * (oz - dst.z));
      const v = (xf.color + d * xf.distMult) * 254 + 0.5;
      let idx = v !== v ? 0 : v >= 2147483647 ? 2147483647 : v <= -2147483648 ? -2147483648 : Math.trunc(v);
      idx %= 256; if (idx < 0) idx += 256; // a negative index would stop JWildfire's renderer: wrapped here
      const k = idx * 3;
      dst.redColor = pal[k]; dst.greenColor = pal[k + 1]; dst.blueColor = pal[k + 2];
    } else {
      // TransformationTargetColorStep: lerp(target, colour, (Symmetry + 1) / 2)
      const g = xf.tgt, t = xf.tgtT;
      let tr = g[0], tg = g[1], tb = g[2];
      if (tg < 0) { const k = tr * 3; tr = pal[k]; tg = pal[k + 1]; tb = pal[k + 2]; }
      dst.redColor = (1 - t) * tr + t * dst.redColor;
      dst.greenColor = (1 - t) * tg + t * dst.greenColor;
      dst.blueColor = (1 - t) * tb + t * dst.blueColor;
    }
    return;
  }
  if (xf.colorType !== 'NONE' && !dst.rgbColor) {
    let ci = dst.color;
    if (xf.pattern === 1) ci = xf.colorType === 'PINGPONG' ? pingPong(ci) : contrast(ci); // only the lookup is remapped
    else if (xf.pattern === 2) { const P = xf.pat; ci = dst.color = patternIndex(xf.colorType, dst.x, dst.y, P.phase, P.freq, P.repeats); }
    let idx = Math.trunc(ci * 254 + 0.5);
    if (idx < 0) idx = 0; else if (idx > 255) idx = 255;
    if (idx !== idx) idx = 0;
    const k = idx * 3;
    dst.redColor = pal[k]; dst.greenColor = pal[k + 1]; dst.blueColor = pal[k + 2];
  }
}

// a layer's palette (scaled as RenderColor), compiled xforms and next-xform tables (Layer.refreshModWeightTables)
export function compileLayer(L, ctx, warnings) {
  const pal = new Float64Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const c = L.palette[i] || [0, 0, 0];
    pal[i * 3] = c[0] * 200.0 / 256.0; pal[i * 3 + 1] = c[1] * 200.0 / 256.0; pal[i * 3 + 2] = c[2] * 200.0 / 256.0;
  }
  const layerProxy = { getXForms: () => L.xforms, getFinalXForms: () => L.finalXForms, getPalette: () => L.palette, getWeight: () => L.weight };
  const xfs = L.xforms.map(m => compileXForm(m, false, ctx, layerProxy, warnings));
  const fin = L.finalXForms.map(m => compileXForm(m, true, ctx, layerProxy, warnings));
  const n = xfs.length;
  for (let k = 0; k < n; k++) {
    const tp = new Float64Array(n);
    let tot = 0;
    for (let i = 0; i < n; i++) {
      const mw = L.xforms[k].modWeights && L.xforms[k].modWeights[i] !== undefined ? L.xforms[k].modWeights[i] : 1.0;
      tp[i] = L.xforms[i].weight * mw; tot += tp[i];
    }
    const table = new Int32Array(TABLE).fill(-1);
    if (tot > 0) {
      let loop = 0;
      for (let i = 0; i < TABLE; i++) {
        let total = 0, j = -1;
        do { j++; total += tp[j]; } while (!((total > loop) || (j === n - 1)));
        table[i] = j;
        loop += tot / TABLE;
      }
    }
    xfs[k].next = table;
  }
  return { pal, xfs, fin };
}
export const NEXT_TABLE_SIZE = TABLE;

// ------------------------------------------------------------------ view (FlameRendererView)
export function computeView(flame, imageW, imageH) {
  const os = Math.max(1, flame.spatialOversampling | 0);
  const fsz = filterSize(flame);
  const borderWidth = Math.max(fsz - os, 0) >> 1;
  const rasterW = os * imageW + 2 * borderWidth, rasterH = os * imageH + 2 * borderWidth;
  // pixels-per-unit scales with the render width relative to the flame's own size
  const ppu = flame.pixelsPerUnit * flame.camZoom * (imageW / flame.width);
  const cornerX = flame.centreX - imageW / ppu / 2.0;
  const cornerY = flame.centreY - imageH / ppu / 2.0;
  const border = borderWidth / ppu;
  const camX0 = cornerX - border, camY0 = cornerY - border;
  const camX1 = cornerX + imageW / ppu + border, camY1 = cornerY + imageH / ppu + border;
  const camW = camX1 - camX0, camH = camY1 - camY0;
  const v = {
    os, borderWidth, rasterW, rasterH, imageW, imageH, ppu, camX0, camY0, camW, camH,
    trailPlots: trailPlotsPerIteration(flame), // points plotted per iteration (tonemap keeps the brightness)
    bws: rasterW / camW, bhs: rasterH / camH,
    project3D: is3dProjectionRequired(flame),
    m: new Float64Array(9),
  };
  if (!v.project3D) {
    v.cosa = Math.cos(-Math.PI * flame.camRoll / 180.0);
    v.sina = Math.sin(-Math.PI * flame.camRoll / 180.0);
    v.rcX = flame.centreX * (1 - v.cosa) - flame.centreY * v.sina - camX0;
    v.rcY = flame.centreY * (1 - v.cosa) + flame.centreX * v.sina - camY0;
  } else {
    v.cosa = 1; v.sina = 0; v.rcX = -camX0; v.rcY = -camY0;
    const yaw = -flame.camYaw * Math.PI / 180, pitch = flame.camPitch * Math.PI / 180, roll = flame.camRoll * Math.PI / 180, bank = flame.camBank * Math.PI / 180;
    const { cos, sin } = Math;
    const m = v.m; // m[i*3+j] = cameraMatrix[i][j]
    m[0] = -cos(pitch) * sin(roll) * sin(yaw) - (sin(pitch) * sin(bank) * sin(roll) - cos(bank) * cos(roll)) * cos(yaw);
    m[3] = -cos(pitch) * cos(yaw) * sin(roll) + (sin(pitch) * sin(bank) * sin(roll) - cos(bank) * cos(roll)) * sin(yaw);
    m[6] = cos(bank) * sin(pitch) * sin(roll) + cos(roll) * sin(bank);
    m[1] = cos(pitch) * cos(roll) * sin(yaw) + (cos(roll) * sin(pitch) * sin(bank) + cos(bank) * sin(roll)) * cos(yaw);
    m[4] = cos(pitch) * cos(roll) * cos(yaw) - (cos(roll) * sin(pitch) * sin(bank) + cos(bank) * sin(roll)) * sin(yaw);
    m[7] = -cos(bank) * cos(roll) * sin(pitch) + sin(bank) * sin(roll);
    m[2] = -cos(pitch) * cos(yaw) * sin(bank) + sin(pitch) * sin(yaw);
    m[5] = cos(pitch) * sin(bank) * sin(yaw) + cos(yaw) * sin(pitch);
    m[8] = cos(pitch) * cos(bank);
    v.persp = flame.camPerspective; v.camPosX = flame.camPosX; v.camPosY = flame.camPosY; v.camPosZ = flame.camPosZ;
  }
  return v;
}

// world -> raster float coordinates (2D path), used by the triangle editor overlay
export function worldToRaster(v, x, y) {
  return [(x * v.cosa + y * v.sina + v.rcX) * v.bws, (y * v.cosa - x * v.sina + v.rcY) * v.bhs];
}
export function rasterToWorld(v, rx, ry) {
  const px = rx / v.bws - v.rcX, py = ry / v.bhs - v.rcY;
  // inverse rotation
  return [px * v.cosa - py * v.sina, px * v.sina + py * v.cosa];
}

// ------------------------------------------------------------------ the original post symmetries
// JWildfire's PointSymmetryProjector / X- and YAxisSymmetryProjector: (q, parent) => plots q's copies with
// parent, or null for none
export function pointSymmetry(flame, XYZ = XYZPoint) {
  const type = flame.postSymmetryType || 'NONE';
  const cx = flame.postSymmetryCentreX, cy = flame.postSymmetryCentreY;
  if (type === 'POINT') {
    if (!(flame.postSymmetryOrder > 1)) return null;
    const order = Math.min(64, flame.postSymmetryOrder | 0);
    const sina = new Float64Array(order), cosa = new Float64Array(order), ps = new XYZ();
    const da = 2 * Math.PI / order;
    let angle = 0.0;
    for (let i = 0; i < order; i++) { sina[i] = Math.sin(angle); cosa[i] = Math.cos(angle); angle += da; }
    return (q, parent) => {
      if (q.doHide) return;
      const dx = q.x - cx, dy = q.y - cy;
      parent(q);
      for (let i = 0; i < order; i++) {
        ps.assign(q);
        ps.x = cx + dx * cosa[i] + dy * sina[i];
        ps.y = cy + dy * cosa[i] - dx * sina[i];
        parent(ps);
      }
    };
  }
  if (type !== 'X_AXIS' && type !== 'Y_AXIS') return null;
  const an = flame.postSymmetryRotation * 2 * Math.PI / 180.0 / 2.0;
  const doRotate = Math.abs(an) > EPS, sa = Math.sin(an), ca = Math.cos(an), half = flame.postSymmetryDistance / 2.0;
  const a = new XYZ(), b = new XYZ(), xAxis = type === 'X_AXIS';
  return (q, parent) => {
    if (q.doHide) return;
    a.assign(q); b.assign(q);
    if (xAxis) { const dx = q.x - cx; a.x = cx + dx + half; b.x = cx - dx - half; }
    else { const dy = q.y - cy; a.y = cy + dy + half; b.y = cy - dy - half; }
    if (doRotate) {
      let dx = a.x - cx, dy = a.y - cy;
      a.x = cx + dx * ca + dy * sa; a.y = cy + dy * ca - dx * sa;
      dx = b.x - cx; dy = b.y - cy;
      b.x = cx + dx * ca - dy * sa; b.y = cy + dy * ca + dx * sa;
    }
    parent(a);
    parent(b);
  };
}

// ------------------------------------------------------------------ the iterator
export class FlameIterator {
  // flame: model; acc: Float32Array(rasterW*rasterH*4)
  // opts.solid: for a solid flame, { mode: 'full' | 'records', bounds } (engine/solid.js SolidRaster); default 'full'
  constructor(flame, imageW, imageH, seed = 1, opts = {}) {
    this.flame = flame;
    this.view = computeView(flame, imageW, imageH);
    this.rnd = makeRandom(seed);
    const rnd = this.rnd;
    this.warnings = new Set();
    this.ctx = {
      random: (n) => n === undefined ? rnd() : Math.trunc(rnd() * n),
      isPreserveZCoordinate: () => !!flame.preserveZ,
      isPreview: () => false, getFrame: () => 1, getThreadId: () => 0,
      getRandGen: () => ({ random: (n) => n === undefined ? rnd() : Math.trunc(rnd() * n) }),
      // what the image variations read from the renderer: the flame's white level
      // and hamid_js turns antialiasing off (setAntialiasAmount)
      getFlameRenderer: () => ({ getFlame: () => ({ getWhiteLevel: () => flame.whiteLevel ?? 200, setAntialiasAmount: (a) => { this.aaOverride = a; } }) }),
    };
    this.layers = [];
    for (const L of flame.layers) {
      if (!L.visible || !L.xforms.length) continue;
      const { pal, xfs, fin } = compileLayer(L, this.ctx, this.warnings);
      const layer = { xfs, fin, pal, weight: L.weight, density: L.density, p: new XYZPoint(), q: new XYZPoint(), xf: 0, fused: false, trail: null };
      // trail mode: one plotter per layer (each layer has its own iteration state in JWildfire)
      if (flame.trailMode && flame.trailMode !== 'OFF')
        layer.trail = new TrailPlotter(flame, rnd, q => this.projectSym(q, this.acc, this.lw), { ctx: this.ctx, transformPoint, pal });
      this.layers.push(layer);
    }
    // post-processing: cut -> post symmetry -> conformal map -> camera (engine/postsym.js); flames with only
    // the original point / axis symmetries skip the chain
    this.sink = q => this.project(q, this.acc, this.lw);
    const point = pointSymmetry(flame, XYZPoint);
    this.post = null;
    this.countScale = 1.0;
    if (needsChain(flame)) {
      const ch = buildChain(javaFlame(flame, imageW, imageH), imageW, imageH, rnd, this.sink, point, XYZPoint);
      this.post = ch.project; this.countScale = ch.countScale;
    } else if (point) { const sink = this.sink; this.post = q => point(q, sink); }
    // solid rendering: a z-buffer instead of the density (engine/solid.js); its own DOF (post DOF) and no antialiasing
    this.solidR = null; this.solidCubes = null;
    if (solidActive(flame)) {
      const so = opts.solid || {};
      const ppuScale = imageW / flame.width;
      this.solidR = new SolidRaster(this.view, { mode: so.mode || 'full', withDOF: Math.abs(flame.camDOF || 0) > EPS, shadowSizes: shadowMapSizes(flame, ppuScale), bounds: so.bounds || null });
      this.view.solid = this.solidR;
      this.solidLights = withShadows(flame) ? lightView(flame).map(l => l.m) : null;
      // light globes that cast shadows: [map index, x, y, z] (their cube maps follow the lights' maps)
      const nL = (flame.solidLights || []).length;
      this.solidCubes = withShadows(flame) && globeShadows(flame) ? flame.solidGlobes.map((g, i) => g.castShadows ? [nL + i, g.x, g.y, g.z] : null).filter(Boolean) : null;
      this.solidDOF = Math.abs(flame.camDOF || 0) > EPS ? { legacy: !flame.newCamDOF, camZ: Number(flame.camZ) || 0, fx: Number(flame.focusX) || 0, fy: Number(flame.focusY) || 0, fz: Number(flame.focusZ) || 0, area: Number(flame.camDOFArea ?? 0.5), expo: Number(flame.camDOFExponent ?? 2) || 2 } : null;
    }
    this.curP = null;
    // depth of field (FlameRendererView: the blur shape is prepared with the render's generator)
    this.dof = this.view.project3D && !this.solidR ? createDOF(flame, this.ctx, rnd, this.warnings) : null;
    this.dofOut = new Float64Array(2);
    this.aaAmount = this.aaOverride !== undefined ? this.aaOverride : flame.antialiasAmount; this.aaRadius = flame.antialiasRadius;
    this.aa = this.aaAmount > EPS && this.aaRadius > EPS && !this.solidR; // FlameRenderer turns it off for solid flames
    const vw = this.view;
    vw.ax = vw.cosa * vw.bws; vw.bx = vw.sina * vw.bws; vw.cx = vw.rcX * vw.bws;
    vw.ay = vw.cosa * vw.bhs; vw.by = vw.sina * vw.bhs; vw.cy = vw.rcY * vw.bhs;
    this.samples = 0;
  }

  preFuse(L) {
    const p = L.p, rnd = this.rnd;
    p.clear();
    p.x = 2.0 * rnd() - 1.0; p.y = 2.0 * rnd() - 1.0; p.z = 0.0;
    p.color = rnd(); p.material = rnd();
    L.xf = 0;
    if (L.trail) L.trail.reset();
    transformPoint(L.xfs[0], this.ctx, p, p, L.pal);
    for (let i = 0; i <= INITIAL_ITERATIONS; i++) {
      const nx = L.xfs[L.xf].next[Math.trunc(rnd() * TABLE)];
      if (nx < 0) { L.xf = 0; break; }
      L.xf = nx;
      transformPoint(L.xfs[nx], this.ctx, p, p, L.pal);
    }
    L.fused = true;
  }

  // run n iterations per visible layer; plot into acc
  iterate(n, acc) {
    const rnd = this.rnd, ctx = this.ctx;
    for (let li = 0; li < this.layers.length; li++) {
      const L = this.layers[li];
      if (!L.fused) this.preFuse(L);
      const p = L.p, q = L.q, pal = L.pal, xfs = L.xfs, fin = L.fin, trail = L.trail;
      this.curP = p; // its material and receive-only-shadows flag go with each plotted point (solid rendering)
      const lw = L.weight, dens = L.density, d2 = dens * dens;
      this.acc = acc; this.lw = lw;
      for (let it = 0; it < n; it++) {
        if (dens < 1 && rnd() > d2) continue;
        const nx = xfs[L.xf].next[Math.trunc(rnd() * TABLE)];
        if (nx < 0) { this.preFuse(L); continue; }
        L.xf = nx;
        const xf = xfs[nx];
        if (trail !== null && trail.needsSource()) trail.setSource(p);
        transformPoint(xf, ctx, p, p, pal);
        if (p.x !== p.x || p.y !== p.y || p.z !== p.z || p.x === Infinity || p.x === -Infinity || p.y === Infinity || p.y === -Infinity || p.z === Infinity || p.z === -Infinity) { this.preFuse(L); continue; }
        if (xf.drawMode === 1) continue;
        if (xf.drawMode === 2 && rnd() > xf.opacity) continue;
        if (fin.length) {
          transformPoint(fin[0], ctx, p, q, pal);
          for (let f = 1; f < fin.length; f++) transformPoint(fin[f], ctx, q, q, pal);
          if (trail !== null) trail.plot(q, xf, p, fin); else this.projectSym(q, acc, lw);
        } else if (trail !== null) trail.plot(p, xf, p, fin); else this.projectSym(p, acc, lw); // the projectors never modify their point
      }
    }
    this.samples += n * this.layers.length;
  }

  projectSym(q, acc, lw) {
    if (q.doHide) return;
    if (this.post === null) { this.project(q, acc, lw); return; }
    this.acc = acc; this.lw = lw;
    this.post(q);
  }

  project(q, acc, lw) {
    if (this.solidR !== null) { this.projectSolid(q, acc, lw); return; }
    const v = this.view;
    let px = q.x, py = q.y;
    if (v.project3D) {
      const m = v.m;
      let cx = m[0] * q.x + m[3] * q.y + m[6] * q.z;
      let cy = m[1] * q.x + m[4] * q.y + m[7] * q.z;
      let cz = m[2] * q.x + m[5] * q.y + m[8] * q.z;
      cx += v.camPosX; cy += v.camPosY; cz += v.camPosZ;
      const zr = 1.0 - v.persp * cz + v.camPosZ;
      if (zr < EPS) return;
      if (this.dof !== null) { const o = this.dofOut; this.dof.apply(cx, cy, cz, zr, o); px = o[0]; py = o[1]; }
      else { px = cx / zr; py = cy / zr; }
    }
    // raster coords: (px*cosa + py*sina + rcX) * bws, folded into one affine map
    const fx = px * v.ax + py * v.bx + v.cx;
    if (!(fx >= 0 && fx <= v.rasterW)) return; // also drops NaN
    const fy = py * v.ay - px * v.by + v.cy;
    if (!(fy >= 0 && fy <= v.rasterH)) return;
    let sx, sy;
    if (this.aa && this.rnd() > 1.0 - this.aaAmount) {
      const prx = fx / v.bws, pry = fy / v.bhs;
      const dr = Math.exp(this.aaRadius * Math.sqrt(-Math.log(this.rnd()))) - 1.0;
      const da = this.rnd() * 2.0 * Math.PI;
      sx = Math.trunc(v.bws * prx + dr * Math.cos(da) + 0.5);
      if (sx < 0 || sx >= v.rasterW) return;
      sy = Math.trunc(v.bhs * pry + dr * Math.sin(da) + 0.5);
      if (sy < 0 || sy >= v.rasterH) return;
    } else {
      sx = (fx + 0.5) | 0;
      if (sx >= v.rasterW) return;
      sy = (fy + 0.5) | 0;
      if (sy >= v.rasterH) return;
    }
    const k = (sy * v.rasterW + sx) << 2;
    acc[k] += q.redColor * lw;
    acc[k + 1] += q.greenColor * lw;
    acc[k + 2] += q.blueColor * lw;
    acc[k + 3] += 1;
  }
}

FlameIterator.prototype.projectSolid = function (q, acc, lw) {
  // FlameRendererView.project + DefaultPointProjector + plotPoint for a solid flame: the point in each shadow
  // caster's view (plotted even outside the image), then the camera without a blur (the DOF distance is kept for
  // the post DOF), then the nearest point per raster cell
  const v = this.view, m = v.m, R = this.solidR, p = this.curP || q;
  const x = q.x, y = q.y, z = q.z;
  if (this.solidLights !== null && !p.receiveOnlyShadows && x === x && y === y && z === z) {
    const ls = this.solidLights;
    for (let i = 0; i < ls.length; i++) {
      const a = ls[i];
      if (a !== null) R.plotShadow(i, x * a[0] + y * a[1] + z * a[2], x * a[3] + y * a[4] + z * a[5], x * a[6] + y * a[7] + z * a[8]);
    }
  }
  if (this.solidCubes !== null && !p.receiveOnlyShadows && x === x && y === y && z === z) {
    const cs = this.solidCubes;
    for (let i = 0; i < cs.length; i++) { const g = cs[i]; R.plotCube(g[0], x - g[1], y - g[2], z - g[3]); }
  }
  let cx = m[0] * x + m[3] * y + m[6] * z, cy = m[1] * x + m[4] * y + m[7] * z, cz = m[2] * x + m[5] * y + m[8] * z;
  cx += v.camPosX; cy += v.camPosY; cz += v.camPosZ;
  const zr = 1.0 - v.persp * cz + v.camPosZ;
  if (zr < EPS) return;
  let dofDist = 0.0;
  const D = this.solidDOF;
  if (D !== null) {
    if (D.legacy) { const zd = D.camZ - cz; dofDist = zd > 0.0 ? zd : 0.0; }
    else {
      const xd = cx - D.fx, yd = cy - D.fy, zd = cz - D.fz;
      const dist = Math.pow(xd * xd + yd * yd + zd * zd, 1.0 / D.expo);
      const fade = D.area / 2.25, amf = D.area - fade;
      if (dist > D.area) dofDist = dist;
      else if (dist > amf) { let t = (dist - amf) / fade; t = t < 0 ? 0 : t > 1 ? 1 : t; dofDist = t * t * t * (t * (t * 6 - 15) + 10) * dist; }
    }
  }
  const px = cx / zr, py = cy / zr;
  const fx = px * v.ax + py * v.bx + v.cx;
  if (!(fx >= 0 && fx <= v.rasterW)) return;
  const fy = py * v.ay - px * v.by + v.cy;
  if (!(fy >= 0 && fy <= v.rasterH)) return;
  const sx = (fx + 0.5) | 0; if (sx >= v.rasterW) return;
  const sy = (fy + 0.5) | 0; if (sy >= v.rasterH) return;
  const k = sy * v.rasterW + sx;
  R.plot(k, cz * v.bws, q.redColor * lw, q.greenColor * lw, q.blueColor * lw, x, y, z, p.material, dofDist, !!p.receiveOnlyShadows);
  if (acc) acc[(k << 2) + 3] += 1; // hits, for the density readout and the random batch's checks
};

// for tests/run.mjs
export { compileXForm as _compileXForm, transformPoint as _transformPoint };
