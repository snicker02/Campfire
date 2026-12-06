// glslgen.js — builds the WebGL2 iterate shader for one flame layer from the validated
// GPU variation snippets (gpuvars.js), and packs the layer's numbers into a parameter texture.
// The shader structure depends only on the flame's "shape" (which variations, colour types,
// final xforms, preserveZ); every number (affine coefficients, amounts, variation parameters,
// colour speed, opacity) is read from the parameter texture, so editing values never recompiles.
import { GPU_VARS } from './gpuvars.js';
import { GLSL_PRELUDE } from './prelude.js';
import { createVariation, resolveName, applyResources } from '../variations/registry.js';
import { parseFlames } from '../flamexml.js';
import { tableFor, instanceTable, TURTLE_MAX, DRAW_MAX } from './gputables.js';
import { javaFlame, PostSymmetryGroupWFFunc, ConformalMapWFFunc, ConformalMap, POST_SYMMETRY_TYPES, POST_KINDS } from '../postsym.js';
import { COLOR_TYPES, isDiffusionVariant, isPattern } from '../colortypes.js';
import { QUADS, QUAD_NAME, parseSub } from '../variations/quadcf.js';
import { isPlot, plotProblem, plotCode, plotInstance } from './plotgpu.js';
import { PF_GLSL } from '../variations/formula.js';
import { clampTrailSamples } from '../flame.js';
import { DOF_SHAPES, DOF_SHAPE_LABELS, dofActive, dofShapeOf, dofParams, dofVariation } from '../dofshapes.js';

// quad_cf: its four quadrants' variations ({q, name, params, res}) from the model variation's resources
function quadSubs(v) { return QUADS.map(q => ({ q, ...parseSub(v.res && v.res[q + '_variation'], q) })); }
// why a quad_cf can't run on the GPU (a quadrant variation without GPU code, CPU-only settings, a pre / post one)
function quadProblems(v) {
  const bad = [];
  for (const s of quadSubs(v)) {
    const n = resolveName(s.name), g = GPU_VARS[n];
    if (n === QUAD_NAME) continue;
    if (!g) { bad.push(`${v.name} ${s.q}: ${s.name}`); continue; }
    const cw = CPU_ONLY_WHEN[n];
    { const cp = { ...s.params, __name: n, __res: s.res }; const why = cw && cw.test(cp); if (why) { bad.push(`${v.name} ${s.q}: ${s.name} (${typeof why === 'string' ? why : cw.why})`); continue; } }
    if (g.prio !== 0) bad.push(`${v.name} ${s.q}: ${s.name} (pre / post variation)`);
  }
  return bad;
}

const EPS = 1e-8;
export const PAR_W = 4096;
export const TABLE = 1024;
export const FUSE = 256;

export const MAX_STATE = 11; // per-walker floats for variations that remember something between iterations: 3 in the
// plot texture's spare channels, 4 more in a fifth render target and 4 more in a sixth, that only layers needing them get
// (packLayer's stateExtra: how many extra targets)
export const STATE_BASE = 3;

// variations whose GPU code covers only some of their settings: the rest render on the CPU
const BUDDHA = { test: (p) => Math.round(Number(p.buddhabrot_mode) || 0) > 0, why: 'buddhabrot mode' };
// a curve whose point table would be larger than TURTLE_MAX floats (the CPU instance is built to count)
const TURTLE = { test: (p) => { const n = turtleSize(p.__name, p); return !(n > 0) || n > TURTLE_MAX; }, why: 'shape too large for the GPU' };
const turtleSizes = new Map();
function turtleSize(name, params) {
  const key = name + JSON.stringify(params);
  if (!turtleSizes.has(key)) { try { turtleSizes.set(key, instanceTable(name, Object.fromEntries(Object.entries(params).filter(([k]) => !k.startsWith('__')))).length); } catch (e) { turtleSizes.set(key, 0); } if (turtleSizes.size > 64) turtleSizes.delete(turtleSizes.keys().next().value); }
  return turtleSizes.get(key);
}
// ringer's hide_inner puts the point back at the variation's previous output: on the CPU that is one long orbit per
// thread, which can settle on a single point; GPU walkers each keep their own, which doesn't
const RINGER_HIDE = { test: (p) => Math.round(Number(p.hide_inner) || 0) !== 0, why: 'hide_inner (keeps its previous output)' };
// nBlur with stripes: the GPU code gives the CPU's points on the validator's random sequences, but whole renders
// show a faint fill in some stripe gaps that the CPU doesn't have (cause not found yet): striped nBlur stays on the CPU
// mandelbrot with max_points > 0 keeps a growing list of start points (one per CPU instance)
const MANDEL_POINTS = { test: (p) => Math.round(Number(p.max_points) || 0) > 0, why: 'max_points (a growing point list)' };
// point_mirror_symmetry's side crop puts a cropped point on a random one of its last buffer_size points (up to 48
// numbers): more than a walker keeps
const PMS_CROP = { test: (p) => Math.round(Number(p['side crop enable'] === undefined ? 1 : p['side crop enable'])) === 1, why: 'side crop (remembers its last points)' };
const NBLUR_STRIPES = { test: (p) => Math.round(Number(p.numStripes) || 0) !== 0, why: 'stripes' };
// a DrawFunc whose primitive table would pass DRAW_MAX numbers (mandala at a large width)
const DRAWN = { test: (p) => { const n = turtleSize(p.__name, p); return !(n > 0) || n > DRAW_MAX; }, why: 'too many shapes for the GPU' };
// the mesh variations, metaballs3d_wf and dla3d_wf (engine/gpu/gputables.js): what their table says the GPU code
// doesn't cover (a test may return the reason itself)
const meshTab = (p) => { const params = Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('__'))); try { return tableFor(p.__name, { params, res: p.__res }); } catch (e) { return null; } };
const MESH = { test: (p) => {
  if (Math.round(Number(p.receive_only_shadows) || 0) === 1) return 'receive_only_shadows';
  const t = meshTab(p);
  if (!t) return 'mesh not built';
  return t[4] === 1 ? 'colour or displacement map' : t[4] === 2 ? 'mesh too large for the GPU' : t[4] === 3 ? 'broken mesh' : false;
}, why: 'mesh' };
const METABALLS = { test: (p) => {
  const cm = Math.round(Number(p.color_mode ?? 9)), dc = Math.round(Number(p.direct_color ?? 1));
  if (dc <= 0 || cm < 0 || cm > 2) return false;
  const t = meshTab(p);
  return t && t[7] === 1 ? 'colour map' : false;
}, why: 'colour map' };
// the picture variations (engine/gpu/gputables.js imageTable / planeTable): an HDR or very large picture stays on the CPU
const IMAGE = { test: (p) => { const t = meshTab(p); return !t ? 'picture not read' : t[2] !== 1 ? 'HDR or very large picture' : false; }, why: 'picture' };
const PLANE = { test: (p) => {
  if (Math.round(Number(p.receive_only_shadows) || 0) === 1) return 'receive_only_shadows';
  const t = meshTab(p);
  return !t ? 'picture not read' : t[2] < 0 || t[3] < 0 ? 'HDR or very large picture' : false;
}, why: 'picture' };
// fract_formula_*: buddhabrot mode (as the other fract_*), or a formula whose stack the Java would overrun
const FORMULA = { test: (p) => {
  if (BUDDHA.test(p)) return 'buddhabrot mode';
  const t = meshTab(p);
  return !t ? 'formula not read' : t[1] !== 1 ? 'a formula JWildfire can\'t evaluate (unbalanced, or deeper than 20)' : false;
}, why: 'formula' };
const DLA3D = { test: (p) => { const t = meshTab(p); return !t ? 'cluster not built' : t[1] === 1 ? 'node / junction meshes' : false; }, why: 'node / junction meshes' };
// polyhedral_sphere: projection 5 (sphere chain) remembers the variation's own recent outputs
// and, where its Wythoff point lies on a mirror of a group it folds by nearest orbit point (Dnd at its default weights),
// the colour modes that colour by group element or chamber (tile, parity, face modes, chiral pairs, tile shift, Wythoff
// angle): the CPU picks between the two equally near images by rounding, which the GPU can't match
const PS_CHAIN = { test: (p) => {
  const g = Math.round(Number(p.group ?? 2));
  if (g !== 14 && Math.min(5, Math.max(0, Math.round(Number(p.projection ?? 0)))) === 5 && Math.round(Number(p.input_3d ?? 0)) === 0) return 'projection 5 (sphere chain: remembers its own recent outputs)';
  const dc = Math.round(Number(p.direct_color ?? 0));
  if (g !== 14 && [1, 2, 6, 7, 8, 9, 10, 13].includes(dc)) { const t = meshTab(p); if (t && t[127] === 1) return 'this colour mode with the Wythoff point on a symmetry element (the CPU\'s choice of tile there comes down to rounding)'; }
  return false;
}, why: 'projection 5' };
export const CPU_ONLY_WHEN = {
  obj_mesh_wf: MESH, obj_mesh_primitive_wf: MESH, terrain3D: MESH, lsystem3D_js: MESH, knots3D: MESH, sattractor3D: MESH,
  metaballs3d_wf: METABALLS, dla3d_wf: DLA3D,
  fract_formula_julia_wf: FORMULA, fract_formula_mand_wf: FORMULA, polyhedral_sphere: PS_CHAIN,
  colormap_wf: IMAGE, post_colormap_wf: IMAGE, displacemap_wf: IMAGE, post_displacemap_wf: IMAGE, post_bumpmap_wf: IMAGE, plane_wf: PLANE,
  curliecue: DRAWN, gpattern: DRAWN, taprats: DRAWN, mandala: DRAWN, mandala2: DRAWN, pointgrid_wf: DRAWN, pointgrid3d_wf: DRAWN, szubieta: DRAWN, sunflower: DRAWN,
  ringer: RINGER_HIDE, nBlur: NBLUR_STRIPES, mandelbrot: MANDEL_POINTS, point_mirror_symmetry: PMS_CROP,
  koch_js: TURTLE, hilbert_js: TURTLE, dragon_js: TURTLE, gosperisland_js: TURTLE, htree_js: TURTLE, tree_js: TURTLE, rsquares_js: TURTLE, brownian_js: TURTLE, dla_wf: TURTLE, snowflake_wf: TURTLE,
  // the fract_* buddhabrot mode follows one orbit per walker (current and start point, count, a flag): more state
  // than a GPU walker carries (MAX_STATE); the normal mode is on the GPU (tools/jwf_more/make_gpu_fract.mjs)
  fract_dragon_wf: BUDDHA, fract_julia_wf: BUDDHA, fract_mandelbrot_wf: BUDDHA, fract_meteors_wf: BUDDHA, fract_pearls_wf: BUDDHA, fract_salamander_wf: BUDDHA,
};

export function gpuSupportsVariation(name) { const n = resolveName(name); return !!GPU_VARS[n] || isPlot(n) || SUBFLAME.has(n); }

// the problems of one transform's colour type and variations (inSub: a transform of a sub-flame, below)
function xformProblems(xf, bad, inSub) {
  const ct = xf.colorType;
  if (ct && !COLOR_TYPES.includes(ct)) bad.add('color type ' + ct);
  // TARGET / TARGETG blend the point's RGB towards a colour, step by step: more than a walker carries
  if (ct === 'TARGET' || ct === 'TARGETG') bad.add('color type ' + ct + ' (CPU only)');
  // a sub-flame point's RGB (its gradient's colour, which the colour modes read) is worked out afresh from each step's
  // gradient index; a transform with colour type NONE would carry the last one along instead
  if (inSub && !xf.__final && (ct || 'DIFFUSION') === 'NONE') bad.add('a sub-flame transform with colour type NONE');
  for (const v of xf.variations) {
    if (!v.amount && v.amount !== 0) continue;
    const n = resolveName(v.name);
    if (SUBFLAME.has(n)) {
      if (inSub) { bad.add(v.name + ' inside a sub-flame'); continue; }
      for (const pr of subflameProblems(v, n)) bad.add(v.name + ' (' + pr + ')');
      const up = v.priority === null || v.priority === undefined ? null : v.priority;
      if (up !== null && Math.sign(up) !== (n === 'pre_subflame_wf' ? -1 : 0)) bad.add(v.name + ' (priority override)');
      continue;
    }
    if (n === QUAD_NAME) {
      for (const p of quadProblems(v)) bad.add(p);
      if (inSub && quadSubs(v).some(q => GPU_VARS[resolveName(q.name)] && GPU_VARS[resolveName(q.name)].rgb)) bad.add(v.name + ' (direct colour) inside a sub-flame');
      const up = v.priority === null || v.priority === undefined ? 0 : v.priority;
      if (up !== 0) bad.add(v.name + ' (priority override)');
      continue;
    }
    // the formula plots: their GLSL is built from the formula (plotgpu.js)
    if (isPlot(n)) {
      const pr = plotProblem(n, v);
      if (pr) bad.add(v.name + ' (' + pr + ')');
      if (v.priority !== null && v.priority !== undefined && v.priority !== 0) bad.add(v.name + ' (priority override)');
      continue;
    }
    const g = GPU_VARS[n];
    if (!g) { bad.add(v.name); continue; }
    if (inSub && g.rgb) { bad.add(v.name + ' (direct colour) inside a sub-flame'); continue; }
    // settings the GPU code doesn't cover (CPU_ONLY_WHEN)
    const cw = CPU_ONLY_WHEN[n];
    const why = cw && cw.test({ ...(v.params || {}), __name: n, __res: v.res });
    if (why) { bad.add(v.name + ' (' + (typeof why === 'string' ? why : cw.why) + ')'); continue; }
    // a pre/post-inverse variation needs its inverse part too (tools/gpu_manual: "// inverse")
    if (g.prio === -2 || (g.prio === 2 && !g.inv)) { bad.add(v.name + ' (pre/post inverse)'); continue; }
    // a priority override that moves a variation to another group ("enforced") runs as on the CPU (xformFunc);
    // a pre/post-inverse variation can't be moved, nor anything given priority +-2 (it would run in two groups)
    const up = (v.priority === null || v.priority === undefined) ? g.prio : v.priority;
    if (g.prio === 2 ? up !== 2 : Math.abs(up) > 1 && up !== g.prio) bad.add(v.name + ' (priority override)');
  }
}

// trail mode (engine/trail.js) on the GPU: the iterate shader keeps each walker's last two plotted points (two more
// render targets), the plot shader draws the samples along the line from them to the new point as extra instances.
// MOTION re-runs the transform part-way for every sample, and CHORDS further back than two points needs a longer
// history: those stay on the CPU. Returns null (off), { problem } or the settings the shaders bake in.
export function gpuTrail(flame) {
  const mode = flame.trailMode || 'OFF';
  if (mode === 'OFF') return null;
  if (mode === 'MOTION') return { problem: 'trail mode MOTION (CPU only: it re-runs the transform part-way for every sample)' };
  const n = Math.round(Number(flame.trailParam1) || 0), step = n < 1 ? 1 : (n > 64 ? 64 : n);
  if (mode === 'CHORDS' && step > 2) return { problem: 'trail mode CHORDS with Param 1 over 2 (CPU only: the GPU keeps two points back)' };
  if (!['LINES', 'CHORDS', 'RAYS', 'CURVES', 'ARCS', 'RIBBONS'].includes(mode)) return { problem: 'trail mode ' + mode + ' (CPU only)' };
  const ml = Number(flame.trailMaxLength) || 0;
  const c01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));
  return {
    mode, step, samples: clampTrailSamples(flame.trailSamples | 0), points: !!flame.trailPoints,
    maxLength2: ml > 0 ? ml * ml : -1, tail: c01(flame.trailTail), fade: c01(flame.trailFade),
    p1: Number(flame.trailParam1) || 0, p2: Number(flame.trailParam2) || 0,
    // how many points back the plot shader needs (CURVES: the one before the last too; CHORDS 2)
    hist: mode === 'CURVES' || (mode === 'CHORDS' && step === 2) ? 2 : (mode === 'RAYS' ? 0 : 1),
  };
}

// why a flame can't run on the GPU (null = it can)
export function gpuUnsupportedReason(flame) {
  const bad = new Set();
  // the v1.15 post-processing: what JWildfire's GPU renderer leaves out stays on the CPU here
  const t = flame.postSymmetryType || 'NONE', kind = POST_KINDS[POST_SYMMETRY_TYPES.indexOf(t)];
  const basic = t === 'POINT' || t === 'X_AXIS' || t === 'Y_AXIS';
  if (kind === 'QUASI' || kind === 'SPACE') bad.add('post symmetry ' + t + ' (CPU only)');
  if (basic && flame.postSymmetryCut) bad.add('Cut with point / axis symmetry (CPU only)');
  const tr = gpuTrail(flame);
  if (tr && tr.problem) bad.add(tr.problem);
  const dof = gpuDOF(flame);
  if (dof && dof.problem && !flame.solidRendering) bad.add(dof.problem);
  for (const L of flame.layers) {
    if (!L.visible || !L.xforms.length) continue;
    // variations that keep state between iterations share MAX_STATE floats per walker
    let st = flame.solidRendering ? 1 : 0; // solid rendering: the walker's material takes one
    for (const xf of [...L.xforms, ...L.finalXForms]) st += xformStates(xf);
    if (st > MAX_STATE) bad.add('more than ' + MAX_STATE + ' state values (dc_dmodulus, post_point_crop, sub-flames ...' + (flame.solidRendering ? ', the solid material' : '') + ') in one layer');
    for (const xf of [...L.xforms, ...L.finalXForms]) xformProblems(xf, bad, false);
  }
  return bad.size ? [...bad] : null;
}

/**
 * The v1.15 post symmetries (dihedral, wallpaper, frieze, hyperbolic, polyhedral, with Cut and Gap) and conformal
 * maps on the GPU: JWildfire's GPU forms post_symmetry_group_wf / post_conformal_map_wf (FAFlameWriter puts them in
 * a final transform), run in the plot shader instead, one random copy per instance, so that a sample is plotted
 * as often as on the CPU (the post symmetry order, or 2n for dihedral) and the image is as dense. The counts are
 * weighted by configure()'s factors divided by the instances (dihedral: like the CPU, which divides k1 by 2n).
 * Returns { snippets: [{ name, code, values }], kSym, kConf, countScale, k1Div }, or null when there is nothing.
 */
export function gpuPost(flame, imageW, imageH) {
  const conf = flame.conformalType && flame.conformalType !== 'NONE';
  const jf = javaFlame(flame, imageW, imageH);
  const snippets = [];
  let countScale = 1.0, k1Div = 1.0, kSym = 0, kConf = 0;
  const snippet = (cfg) => {
    const f = cfg[0], g = GPU_VARS[f.getName()];
    if (!g) throw new Error(f.getName() + ' has no GPU code');
    const names = f.getParameterNames(), vals = f.getParameterValues(), byName = {};
    names.forEach((n, i) => { byName[n] = Number(vals[i]); });
    const values = new Float32Array(4 * Math.ceil(g.params.length / 4));
    g.params.forEach((n, i) => { values[i] = byName[n] || 0; });
    return { name: f.getName(), code: g.code, params: g.params, values };
  };
  if (PostSymmetryGroupWFFunc.supports(jf.postSymmetryType)) {
    const cfg = PostSymmetryGroupWFFunc.configure(jf, imageW, imageH);
    trimLattice(cfg);
    snippets.push(snippet(cfg));
    if (flame.postSymmetryType === 'DIHEDRAL') { const n = Math.max(1, Math.min(64, flame.postSymmetryOrder | 0)); kSym = 2 * n; countScale = 1.0; k1Div = 2 * n; }
    else { kSym = Math.max(1, Math.min(64, flame.postSymmetryOrder | 0)); countScale = cfg[1] / kSym; } // RandomCopySymmetry.plotsPerSample
  }
  if (conf) {
    const cfg = ConformalMapWFFunc.configure(jf, imageW, imageH);
    if (cfg) {
      snippets.push(snippet(cfg));
      const pointInst = plotSymInstances(flame);
      kConf = Math.max(1, Math.min(16, cfg[0] ? Math.round(maxCopies(jf, imageW, imageH)) : 1, Math.floor(256 / Math.max(1, kSym || pointInst))));
      countScale *= cfg[1] / kConf;
    }
  }
  if (!snippets.length) return null;
  return { snippets, kSym, kConf, countScale, k1Div };
}
// The JWildfire form pads the lattice range by one cell on every side, because JWildfire's GPU view can
// be a little larger than the CPU's. Campfire's GPU and CPU views are the same, so the padding only wastes
// copies outside the view (about half of them for a wallpaper group). Use the exact CPU range.
function trimLattice(cfg) {
  const F = PostSymmetryGroupWFFunc, v = cfg[0].v;
  if (Math.round(v[F.MODE]) !== 0) return;
  const rank2 = v[F.RANK] > 1.5;
  v[F.G1MIN] += 1; v[F.N1] = Math.max(1, v[F.N1] - 2);
  if (rank2) { v[F.G2MIN] += 1; v[F.N2] = Math.max(1, v[F.N2] - 2); }
  cfg[1] = v[F.NOPS] * v[F.N1] * v[F.N2];
}
function maxCopies(jf, w, h) { const m = ConformalMap.create(jf, w, h); return m ? m.maxCopies() : 1; }
// the copies the plot shader draws for the original point / axis symmetries
function plotSymInstances(flame) {
  const sym = flame.postSymmetryType || 'NONE';
  if (sym === 'POINT') { const order = Math.min(64, Math.max(1, flame.postSymmetryOrder | 0)); return order > 1 ? order + 1 : 1; }
  return sym === 'X_AXIS' || sym === 'Y_AXIS' ? 2 : 1;
}

// numeric parameter values in the order the GPU snippet expects
function paramValues(v, g) {
  const f = createVariation(v.name);
  const out = {};
  if (f) {
    for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
    for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
    // a dynamic parameter list (JWildfire's dynamicParameterExpansion): the GPU code reads the hidden ones too
    if (f.constructor.ALL_PARAMS && f.allParameterValues) { const av = f.allParameterValues(); f.constructor.ALL_PARAMS.forEach((n, i) => { out[n] = Number(av[i]); }); }
    else { const names = f.getParameterNames() || [], vals = f.getParameterValues() || []; names.forEach((n, i) => { out[n] = Number(vals[i]); }); }
  }
  return g.params.map(p => {
    if (p.endsWith('__lo')) { const v = out[p.slice(0, -4)]; return v === v && v !== undefined ? v - Math.fround(v) : 0; } // double-float low part
    const x = out[p]; return x === x && x !== undefined ? x : 0;
  });
}

// structure key: changes only when the shader has to change
export function layerKey(flame, L) {
  const vk = (v) => {
    const n = resolveName(v.name);
    if (n === QUAD_NAME) return QUAD_NAME + ':' + quadSubs(v).map(s => resolveName(s.name)).join(',');
    // a sub-flame's transforms are in the shader
    if (SUBFLAME.has(n)) { const sf = subflameOf(v); return n + ':' + (sf ? layerKey(sf.flame, sf.L) : 'none'); }
    // a plot's formulas are in its GLSL
    if (isPlot(n)) { const pi = plotInstance(n, v); return n + ':' + (pi.on ? JSON.stringify(pi.texts) : 'off'); }
    // a priority override changes the group it runs in
    return v.priority === null || v.priority === undefined ? n : n + '@' + Math.sign(v.priority);
  };
  const xk = (xf, fin) => [xf.colorType || (fin ? 'NONE' : 'DIFFUSION'), xf.variations.filter(v => v.amount || v.amount === 0).map(vk)];
  return JSON.stringify([!!flame.preserveZ, !!flame.solidRendering, L.xforms.map(x => xk(x, false)), L.finalXForms.map(x => xk(x, true))]);
}

// ------------------------------------------------------------------ parameter packing
// per xform: [0..5] coefs, [6..11] yz, [12..17] zx, [18..23] post, [24..29] yzPost, [30..35] zxPost,
//            [36] c1, [37] c2, [38] colorSymmetry, [39] opacity, [40] material1, [41] material2 (solid rendering),
//            then per variation: amount, params...

function packXForm(xf, fin, arr, st) {
  const base = arr.length;
  const id = [1, 0, 0, 1, 0, 0];
  for (const k of ['coefs', 'yz', 'zx', 'post', 'yzPost', 'zxPost']) arr.push(...(xf[k] || id).slice(0, 6));
  const colorType = xf.colorType || (fin ? 'NONE' : 'DIFFUSION');
  const sym = Math.max(-1, Math.min(1, xf.colorSymmetry));
  let c1 = (1 + sym) * 0.5, c2 = xf.color * (1 - sym) * 0.5;
  // v1.15 colour types: [36] keeps c1 (the share of the old colour) for the diffusion variants, [37] holds the
  // target (diffusion variants) or the phase (patterns) instead of c2
  if (isDiffusionVariant(colorType)) c2 = xf.color;
  else if (isPattern(colorType)) { c1 = 1; c2 = xf.color; }
  else if (colorType === 'DISTANCE') { c1 = 1; c2 = xf.color; } // [37] = Color, the distance's starting index
  else if (colorType !== 'DIFFUSION') { c1 = 1; c2 = 0; }
  // XForm.material1 / material2: the walker's material moves like the colour (FlameIterator, solid rendering)
  const ms = Number(xf.materialSpeed) || 0;
  arr.push(c1, c2, sym, xf.opacity, (1 + ms) * 0.5, (Number(xf.material) || 0) * (1 - ms) * 0.5);
  const vars = [];
  for (const v of xf.variations) {
    if (!v.amount && v.amount !== 0) continue;
    if (resolveName(v.name) === QUAD_NAME) { vars.push(packQuad(v, arr, st)); continue; }
    if (SUBFLAME.has(resolveName(v.name))) { vars.push(packSubflame(v, resolveName(v.name), arr, st)); continue; }
    if (isPlot(resolveName(v.name))) {
      const off = arr.length;
      arr.push(v.amount, ...plotInstance(resolveName(v.name), v).values);
      vars.push({ g: { prio: 0, plot: true, name: resolveName(v.name), v }, off, slot: -1, tb: -1 });
      continue;
    }
    const g = GPU_VARS[resolveName(v.name)];
    const off = arr.length;
    arr.push(v.amount, ...paramValues(v, g));
    // a variation with a table (numbers its CPU instance computes from the parameters) gets it right after them
    let tb = -1;
    if (g.table) { tb = arr.length; const t = tableFor(resolveName(v.name), v, g.tableFields); for (let i = 0; i < t.length; i++) arr.push(t[i]); }
    const slot = st.init.length;
    if (g.state) st.init.push(...(g.stateReset || g.state));
    // the group it runs in: its own, or the one the transform's priority override puts it in
    const up = v.priority === null || v.priority === undefined || g.prio === 2 ? g.prio : Math.sign(v.priority);
    vars.push({ g, off, slot, tb, prio: up, enforced: g.prio !== 2 && Math.sign(up) !== Math.sign(g.prio) });
  }
  return { base, colorType, vars };
}

// quad_cf: [off] amount, [off + 1] mode, then amount shiftx shifty per quadrant (ul ur ll lr), then color
// colorblend gradient per quadrant, then each quadrant
// variation's parameters (and its table); its state slots follow the others'
function packQuad(v, arr, st) {
  const off = arr.length;
  const f = createVariation(QUAD_NAME);
  for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  arr.push(v.amount, ...f.getParameterValues().map(Number));
  const subs = [];
  quadSubs(v).forEach((s, i) => {
    const n = resolveName(s.name), g = GPU_VARS[n];
    if (!g || n === QUAD_NAME) return;
    const sv = { name: n, params: s.params, res: s.res };
    const poff = arr.length;
    arr.push(...paramValues(sv, g));
    let tb = -1;
    if (g.table) { tb = arr.length; const t = tableFor(n, sv, g.tableFields); for (let k = 0; k < t.length; k++) arr.push(t[k]); }
    const slot = st.init.length;
    if (g.state) st.init.push(...(g.stateReset || g.state));
    subs.push({ q: s.q, g, poff, amt: off + 2 + 3 * i, sx: off + 3 + 3 * i, sy: off + 4 + 3 * i, col: off + 14 + 3 * i, cb: off + 15 + 3 * i, gr: off + 16 + 3 * i, tb, slot });
  });
  const g = { prio: 0, quad: true, rgb: subs.some(s => s.g.rgb) };
  return { g, off, slot: -1, tb: -1, subs };
}

export function packLayer(flame, L) {
  const arr = [];
  sfCount = 0;   // sub-flame function names, per layer (its shader)
  // solid rendering: state slot 0 is the walker's material (W_st0), the variations' slots follow
  const st = { init: flame.solidRendering ? [0] : [] };
  const xfs = L.xforms.map(x => packXForm(x, false, arr, st));
  const fin = L.finalXForms.map(x => packXForm(x, true, arr, st));
  // next-xform tables (same as Layer.refreshModWeightTables)
  const n = L.xforms.length;
  const next = nextTables(L);
  const h = Math.max(1, Math.ceil(arr.length / PAR_W));
  const par = new Float32Array(PAR_W * h);
  par.set(arr);
  const pal = new Float32Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const c = L.palette[i] || [0, 0, 0];
    pal[i * 4] = c[0] * 200.0 / 256.0; pal[i * 4 + 1] = c[1] * 200.0 / 256.0; pal[i * 4 + 2] = c[2] * 200.0 / 256.0; pal[i * 4 + 3] = 1;
  }
  const tr = gpuTrail(flame);
  return { par, parH: h, next, nXf: n, xfs, fin, pal, stateInit: st.init, stateExtra: st.init.length > STATE_BASE + 4 ? 2 : st.init.length > STATE_BASE ? 1 : 0, solid: !!flame.solidRendering, trailHist: tr && !tr.problem ? tr.hist : 0 };
}

// ------------------------------------------------------------------ sub-flames (subflame_wf, pre_subflame_wf)
// SubFlameWFFunc runs a whole flame inside the variation: each transform() takes one step of that flame's chaos game
// from the variation's own point (engine/variations/subflame.js on the CPU). On the GPU each walker keeps its own
// sub-flame point in SF_STATE state slots (x, y, z, colour, then (transform + 2) * 2 + hide; 0 = not started: the
// first call warms it up, as prefuseIter), the sub-flame's transforms are compiled into the shader with the main
// flame's transform code (xformFunc) and its parameters and next-transform tables go into the parameter texture after
// the variation's own. What the GPU leaves out (subflameProblems) keeps the flame on the CPU.
const SUBFLAME = new Set(['subflame_wf', 'pre_subflame_wf', 'ringsubflame', 'glynns3subfl']);
const SF_STATE = 5;
// ringsubflame keeps the last point it made (oldx, oldy: drawn again inside the ring with hide_inner) in two more
const sfStates = (n) => n === 'ringsubflame' ? SF_STATE + 2 : SF_STATE;
const SF_PARAMS = ['scale', 'angle', 'offset_x', 'offset_y', 'offset_z', 'colorscale_z', 'color_mode'];
const sfCache = new Map();
// the sub-flame as the CPU instance reads it: the "flame" resource's first flame (or JWildfire's default), its first
// layer, final transforms without a colour type taking DIFFUSION (SubFlameWFFunc.prefuseIter's quirk)
function subflameOf(v) {
  const n = resolveName(v.name);
  const key = n + '|' + JSON.stringify(v.res || {});
  if (sfCache.has(key)) return sfCache.get(key);
  let r = null;
  try {
    const f = createVariation(n);
    applyResources(f, v.res);
    const flame = f.parseFlame();
    if (flame && flame.layers.length && flame.layers[0].xforms.length) {
      const L = flame.layers[0];
      for (const m of L.finalXForms) if (!m.colorType) m.colorType = 'DIFFUSION';
      r = { flame, L };
    }
  } catch (e) { r = null; }
  if (sfCache.size > 32) sfCache.clear();
  sfCache.set(key, r);
  return r;
}
function sfParams(v) {
  const f = createVariation(resolveName(v.name));
  for (let k = 0; k < 2; k++) for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  const names = f.getParameterNames(), vals = f.getParameterValues();
  const base = SF_PARAMS.map(pn => Number(vals[names.indexOf(pn)]));
  // the ring variations' own values, as their init() derives them (engine/variations/subflame.js), after the base 7
  if (f.getName() === 'ringsubflame') {
    const r1 = f.radius + f.thickness, r2 = (f.radius * f.radius) / r1;
    // [8] radius1 radius2 gamma absPow cA hide radius cropradius contrast zero
    return [...base, r1, r2, r1 / (r1 + r2), Math.abs(f.pow), Math.max(-1.0, Math.min(f.scatter_area, 1.0)), f.hide, f.radius, f.cropradius, f.contrast, f.zero];
  }
  if (f.getName() === 'glynns3subfl') {
    let r1 = 0, r2 = 0, gamma = 0, phi10 = 0, delta = 0;
    if (f.type === 0) { r1 = f.radius + f.thickness; r2 = (f.radius * f.radius) / r1; gamma = r1 / (r1 + r2); }
    else { phi10 = Math.PI * f.phi1 / 180.0; gamma = f.thickness * (2.0 * f.radius + f.thickness) / (f.radius + f.thickness); delta = Math.PI * f.phi2 / 180.0 - phi10; }
    // [8] weight show radius thickness contrast absPow type radius1 radius2 gamma phi10 delta
    return [...base, f.weight, f.show, f.radius, f.thickness, f.contrast, Math.abs(f.pow), f.type, r1, r2, gamma, phi10, delta];
  }
  return base;
}
function subflameProblems(v, n) {
  const sf = subflameOf(v);
  if (!sf) return ['no flame'];
  const bad = new Set();
  const L = sf.L;
  for (const xf of L.xforms) xformProblems(xf, bad, true);
  for (const xf of L.finalXForms) xformProblems({ ...xf, __final: true }, bad, true);
  // JWildfire's sub-flame keeps its last point when no transform follows (a row of zero weights) or every transform
  // is hidden: the CPU's
  const rows = nextTables(L);
  for (let k = 0; k < L.xforms.length; k++) if (rows[k * TABLE] < 0) { bad.add('a transform no other follows'); break; }
  if (L.xforms.every(x => Math.abs(x.opacity) <= EPS)) bad.add('every transform hidden');
  // a pre_subflame_wf's direct colour (colour mode FLAME) would be dropped with the pre variations' (xformFunc)
  if (n === 'pre_subflame_wf' && Math.round(sfParams(v)[6]) === -2) bad.add('colour mode FLAME');
  return [...bad];
}
// the state slots a transform's variations take (a sub-flame: its point, and its transforms' variations')
function xformStates(xf) {
  let st = 0;
  for (const v of xf.variations) {
    if (!v.amount && v.amount !== 0) continue;
    const n = resolveName(v.name);
    if (SUBFLAME.has(n)) {
      st += sfStates(n);
      const sf = subflameOf(v);
      if (sf) for (const x of [...sf.L.xforms, ...sf.L.finalXForms]) st += xformStates(x);
      continue;
    }
    const gs = n === QUAD_NAME ? quadSubs(v).map(s => GPU_VARS[resolveName(s.name)]) : [GPU_VARS[n]];
    for (const g of gs) if (g && g.state) st += g.state.length;
  }
  return st;
}
// next-transform tables (Layer.refreshModWeightTables): TABLE entries per transform, -1 where no transform follows
function nextTables(L) {
  const n = L.xforms.length;
  const next = new Float32Array(TABLE * n);
  for (let k = 0; k < n; k++) {
    const tp = new Float64Array(n);
    let tot = 0;
    for (let i = 0; i < n; i++) {
      const mw = L.xforms[k].modWeights && L.xforms[k].modWeights[i] !== undefined ? L.xforms[k].modWeights[i] : 1.0;
      tp[i] = L.xforms[i].weight * mw; tot += tp[i];
    }
    const row = next.subarray(k * TABLE, (k + 1) * TABLE);
    row.fill(-1);
    if (tot > 0) {
      let loop = 0;
      for (let i = 0; i < TABLE; i++) {
        let total = 0, j = -1;
        do { j++; total += tp[j]; } while (!((total > loop) || (j === n - 1)));
        row[i] = j;
        loop += tot / TABLE;
      }
    }
  }
  return next;
}
// [off] amount, then scale angle offset_x offset_y offset_z colorscale_z color_mode, then the sub-flame's gradient
// (256 x RGB, as the CPU's RenderColors: 0..200), its transforms (packXForm), its finals, its next-transform tables
let sfCount = 0;
function packSubflame(v, n, arr, st) {
  const sf = subflameOf(v);
  const off = arr.length;
  arr.push(v.amount, ...sfParams(v));
  const pb = arr.length;
  for (let i = 0; i < 256; i++) { const c = sf.L.palette[i] || [0, 0, 0]; arr.push(c[0] * 200.0 / 256.0, c[1] * 200.0 / 256.0, c[2] * 200.0 / 256.0); }
  const slot = st.init.length;
  for (let i = 0; i < sfStates(n); i++) st.init.push(0);
  const xfs = sf.L.xforms.map(x => packXForm(x, false, arr, st));
  const fin = sf.L.finalXForms.map(x => packXForm(x, true, arr, st));
  const nb = arr.length;
  const next = nextTables(sf.L);
  for (let i = 0; i < next.length; i++) arr.push(next[i]);
  return { g: { prio: n === 'pre_subflame_wf' ? -1 : 0, subflame: true, name: n, rgb: true }, off, slot, tb: -1, sub: { id: sfCount++, xfs, fin, nb, pb, preserveZ: !!sf.flame.preserveZ } };
}
// the sub-flame's transforms as functions on the T_ point (SF<id>_XF<i>, SF<id>_FIN<i>), with a dispatcher
function subflameFuncs(v) {
  const sb = v.sub, id = sb.id, out = [];
  sb.xfs.forEach((x, i) => out.push(xformFunc(`SF${id}_XF${i}`, x, sb.preserveZ)));
  sb.fin.forEach((x, i) => out.push(xformFunc(`SF${id}_FIN${i}`, x, sb.preserveZ)));
  out.push(`void SF${id}_X(int k) {\n  ${sb.xfs.map((x, i) => `${i ? 'else ' : ''}if (k == ${i}) SF${id}_XF${i}();`).join('\n  ')}\n}`);
  out.push(`float SF${id}_OP(int k) {\n  ${sb.xfs.map((x, i) => `${i ? 'else ' : ''}if (k == ${i}) return ${P(x.base + 39)};`).join('\n  ')}\n  return 1.0;\n}`);
  out.push(`void SF${id}_F() { ${sb.fin.map((x, i) => `SF${id}_FIN${i}();`).join(' ')} }`);
  return out;
}
// one transform() of the variation (SubFlameWFFunc.subflameIter, then transform / PreSubFlameWFFunc.transform and
// setColor) in the middle of a transform: the main transform's S_ / T_ globals are kept aside meanwhile
function subflameCode(v, preserveZ) {
  const sb = v.sub, id = sb.id, o = v.off, s = v.slot, W = (i) => 'W_st' + (s + i), n = v.g.name, A = P(o), X = (i) => P(o + 8 + i);
  const nxt = (cur) => `int(${P(`${sb.nb} + ${cur} * ${TABLE} + int(rnd() * ${TABLE}.0)`)})`;
  // subflameIter: the sub-flame point's next step (Qx Qy Qz after scale, rotation and offsets; q_c, q_h; qR qG qB)
  const step = `{
      float k_x = S_x, k_y = S_y, k_z = S_z, k_px = S_px, k_py = S_py, k_pz = S_pz, k_pal = S_pal, k_x0 = S_x0, k_y0 = S_y0, k_z0 = S_z0;
      float k_r2 = S_r2, k_r = S_r, k_rinv = S_rinv, k_phi = S_phi, k_theta = S_theta, k_cR = S_cR, k_cG = S_cG, k_cB = S_cB, k_cA = S_cA;
      bool k_hide = S_doHide, k_rgb = S_useRgb;
      float k_tx = T_x, k_ty = T_y, k_tz = T_z, k_tcol = T_col, k_trgb = T_rgb; bool k_thide = T_hide;
      // the walker's sub-flame point
      T_x = ${W(0)}; T_y = ${W(1)}; T_z = ${W(2)}; T_col = ${W(3)}; T_rgb = -1.0;
      float sf_c = ${W(4)}; T_hide = mod(sf_c, 2.0) > 0.5; int sf_xf = int(floor(sf_c * 0.5)) - 2;
      if (sf_xf < -1 || isnan(T_x) || isnan(T_y) || isnan(T_z) || isinf(T_x) || isinf(T_y) || isinf(T_z)) {
        // prefuseIter: a fresh point, 42 unplotted steps
        T_x = rnd() - 0.5; T_y = rnd() - 0.5; T_z = 0.0; T_col = rnd(); T_rgb = -1.0; T_hide = false;
        sf_xf = 0;
        for (int i = 0; i < 42; i++) { sf_xf = ${nxt('sf_xf')}; if (sf_xf < 0) break; SF${id}_X(sf_xf); }
      }
      float q_x = 0.0, q_y = 0.0, q_z = 0.0, q_rgb = -1.0;
      // steps until a transform that is drawn (hidden ones skipped, opaque ones by their opacity), then the final
      // transforms on a copy of the point
      for (int it = 0; it < 1000; it++) {
        if (sf_xf < 0) break;
        sf_xf = ${nxt('sf_xf')};
        if (sf_xf < 0) break;
        SF${id}_X(sf_xf);
        float op = SF${id}_OP(sf_xf);
        if (abs(op) <= ${EPS}) continue;
        if (abs(op - 1.0) > ${EPS} && rnd() > op) continue;
        float p_x = T_x, p_y = T_y, p_z = T_z, p_col = T_col, p_rgb = T_rgb; bool p_h = T_hide;
        SF${id}_F();
        q_x = T_x; q_y = T_y; q_z = T_z; q_c = T_col; q_h = T_hide; q_rgb = T_rgb;
        T_x = p_x; T_y = p_y; T_z = p_z; T_col = p_col; T_rgb = p_rgb; T_hide = p_h;
        break;
      }
      ${W(0)} = T_x; ${W(1)} = T_y; ${W(2)} = T_z; ${W(3)} = T_col; ${W(4)} = float((sf_xf + 2) * 2) + (T_hide ? 1.0 : 0.0);
      S_x = k_x; S_y = k_y; S_z = k_z; S_px = k_px; S_py = k_py; S_pz = k_pz; S_pal = k_pal; S_x0 = k_x0; S_y0 = k_y0; S_z0 = k_z0;
      S_r2 = k_r2; S_r = k_r; S_rinv = k_rinv; S_phi = k_phi; S_theta = k_theta; S_cR = k_cR; S_cG = k_cG; S_cB = k_cB; S_cA = k_cA;
      S_doHide = k_hide; S_useRgb = k_rgb;
      T_x = k_tx; T_y = k_ty; T_z = k_tz; T_col = k_tcol; T_rgb = k_trgb; T_hide = k_thide;
      // scale, rotation (degrees), offsets; colorscale_z lifts by the colour
      float sf_s = ${P(o + 1)}, sf_a = ${P(o + 2)} * PI / 180.0;
      float sf_x = sf_s * q_x, sf_y = sf_s * q_y;
      Qx = sf_x * cos(sf_a) - sf_y * sin(sf_a) + ${P(o + 3)};
      Qy = sf_x * sin(sf_a) + sf_y * cos(sf_a) + ${P(o + 4)};
      Qz = sf_s * q_z + ${P(o + 5)} + ${P(o + 6)} * q_c;
      // the sub-flame point's RGB: its gradient's colour at the step's gradient index (the transforms' colour step,
      // T_rgb as the main flame's walkers carry it; black before any)
      if (q_rgb >= 0.0) {
        float sf_v = q_rgb * 254.0 + 0.5;
        int sf_ci = isnan(sf_v) ? 0 : int(clamp(trunc(sf_v), 0.0, 255.0));
        qR = ${P(`${sb.pb} + 3 * sf_ci`)}; qG = ${P(`${sb.pb} + 3 * sf_ci + 1`)}; qB = ${P(`${sb.pb} + 3 * sf_ci + 2`)};
      }
    }`;
  // SubFlameWFFunc.setColor
  const setColor = `if (!q_h) {
      S_doHide = false;
      int sf_cm = int(${P(o + 7)});
      if (sf_cm == -2) { S_useRgb = true; S_cR = (qR + 0.5) / 256.0; S_cG = (qG + 0.5) / 256.0; S_cB = (qB + 0.5) / 256.0; S_pal = q_c; }
      if (sf_cm == 0) S_pal = q_c;
      else if (sf_cm == 1) S_pal = qR / 255.0;
      else if (sf_cm == 2) S_pal = qG / 255.0;
      else if (sf_cm == 3) S_pal = qB / 255.0;
      else if (sf_cm == 4) S_pal = (0.2990 * qR + 0.5880 * qG + 0.1130 * qB) / 255.0;
    } else S_doHide = true;`;
  const L = ['  {', '    float Qx = 0.0, Qy = 0.0, Qz = 0.0, q_c = 0.0, qR = 0.0, qG = 0.0, qB = 0.0; bool q_h = true;'];
  if (n === 'subflame_wf' || n === 'pre_subflame_wf') {
    L.push('    ' + step);
    L.push(n === 'pre_subflame_wf' ? '    S_x = Qx; S_y = Qy; S_z = Qz;' : '    S_px += Qx; S_py += Qy; S_pz += Qz;');
    L.push('    ' + setColor);
  } else if (n === 'ringsubflame') {
    // RingSubFlameFunc.transform: inside the ring a circle (or the last point), outside the sub-flame point,
    // sometimes inverted in the ring, then cropped at outerradius
    L.push('    ' + step);
    L.push(`    float rg_r = sqrt(Qx * Qx + Qy * Qy), rg_al = ${X(6)} / rg_r;
    if (rg_r < ${X(0)}) {
      if (${X(5)} == 0.0) {
        float rg_phi = 2.0 * PI * rnd();
        float rg_rr = rnd() < ${X(2)} ? ${X(0)} : ${X(1)};
        S_px += ${A} * rg_rr * cos(rg_phi); S_py += ${A} * rg_rr * sin(rg_phi);
      } else { S_px = ${W(5)}; S_py = ${W(6)}; }
    } else if (rnd() > ${X(8)} * c_pow(rg_al, ${X(3)})) { S_px += ${A} * Qx; S_py += ${A} * Qy; }
    else { S_px += ${A} * rg_al * rg_al * Qx; S_py += ${A} * rg_al * rg_al * Qy; }
    ${W(5)} = S_px; ${W(6)} = S_py;
    float rg_rad = sqrt(S_px * S_px + S_py * S_py), rg_ang = atan(S_py, S_px);
    float rg_rdc = ${X(7)} + rnd() * 0.5 * ${X(4)};
    bool rg_esc = rg_rad > ${X(7)}, rg_cr0 = ${X(9)} == 1.0;
    S_doHide = false;
    if (rg_cr0 && rg_esc) { S_px = 0.0; S_py = 0.0; q_h = true; }
    else if (rg_cr0) { S_px = ${A} * S_px; S_py = ${A} * S_py; }
    else if (rg_esc) { S_px = ${A} * rg_rdc * cos(rg_ang); S_py = ${A} * rg_rdc * sin(rg_ang); }
    else { S_px = ${A} * S_px; S_py = ${A} * S_py; }`);
    L.push('    ' + setColor);
  } else {
    // GlynnS3SubflWFFunc.transform: glynnSim3's ring on the affine point (weight of the time) or the sub-flame point
    L.push(`    float gs_r = sqrt(S_x * S_x + S_y * S_y), gs_al = ${X(2)} / gs_r;
    float gs_tx = 0.0, gs_ty = 0.0, gs_nx = 0.0, gs_ny = 0.0;
    bool gs_t0 = ${X(6)} == 0.0;
    bool gs_inner = gs_t0 ? gs_r < ${X(7)} : gs_r < ${X(2)};
    if (gs_inner && ${X(1)} == 1.0) {
      if (!gs_t0) {
        float gs_rr = ${X(2)} + ${X(3)} - ${X(9)} * rnd();
        float gs_ph = ${X(10)} + ${X(11)} * rnd();
        gs_tx = gs_rr * cos(gs_ph); gs_ty = gs_rr * sin(gs_ph);
      } else {
        float gs_phi = 2.0 * PI * rnd();
        float gs_rr = rnd() < ${X(9)} ? ${X(7)} : ${X(8)};
        gs_tx = gs_rr * cos(gs_phi); gs_ty = gs_rr * sin(gs_phi);
      }
    }
    if (gs_inner) {
      if (${X(1)} == 1.0) { gs_nx += ${A} * gs_tx; gs_ny += ${A} * gs_ty; }
      else { gs_nx += ${A} * S_x; gs_ny += ${A} * S_y; }
    } else if (rnd() > ${X(4)} * c_pow(gs_al, ${X(5)})) { gs_nx += ${A} * S_x; gs_ny += ${A} * S_y; }
    else { gs_nx += ${A} * gs_al * gs_al * S_x; gs_ny += ${A} * gs_al * gs_al * S_y; }
    if (rnd() < ${X(0)}) {
      S_px = gs_nx; S_py = gs_ny;${preserveZ ? `\n      S_pz += ${A} * S_z;` : ''}
    } else {
      ${step}
      S_px += Qx * ${A}; S_py += Qy * ${A}; S_pz += Qz * ${A};
      ${setColor}
    }`);
  }
  L.push('  }');
  return L.join('\n');
}

// ------------------------------------------------------------------ the v1.15 colour types (engine/colortypes.js)
export const COLOR_GLSL = `
// ColorType.diffuse: 0 MIRROR 1 OPPOSITE 2 CIRCULAR 3 LIGHTEN 4 DARKEN 5 GEOMETRIC 6 QUADRATIC 7 PINGPONG 8 CONTRAST
float cf_rint(float x) { float r = floor(x + 0.5); return (r - x == 0.5 && mod(r, 2.0) != 0.0) ? r - 1.0 : r; }
float cf_circ(float c, float keep, float t) { float d = t - c; d -= cf_rint(d); float r = c + (1.0 - keep) * d; return r - floor(r); }
float cf_diffuse(int type, float c, float pKeep, float t) {
  float keep = clamp(pKeep, 0.0, 1.0);
  if (isnan(c) || isinf(c)) c = t;
  float r;
  if (type == 0) r = keep * (1.0 - c) + (1.0 - keep) * t;
  else if (type == 1) r = cf_circ(c + 0.5, keep, t);
  else if (type == 2) r = cf_circ(c, keep, t);
  else if (type == 3) r = max(t, keep * c + (1.0 - keep) * t);
  else if (type == 4) r = min(t, keep * c + (1.0 - keep) * t);
  else if (type == 5) { float a = max(c, 0.0) + 0.1, b = max(t, 0.0) + 0.1; r = exp(keep * log(a) + (1.0 - keep) * log(b)) - 0.1; }
  else if (type == 6) r = sqrt(keep * c * c + (1.0 - keep) * t * t);
  else r = keep * c + (1.0 - keep) * t;
  return clamp(r, 0.0, 1.0);
}
float cf_contrast(float t) { if (isnan(t)) return 0.5; t = clamp(t, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t); return t * t * (3.0 - 2.0 * t); }
float cf_pingpong(float t) { if (isnan(t) || isinf(t)) return 0.0; t -= floor(t); return t < 0.5 ? 2.0 * t : 2.0 - 2.0 * t; }
// TransformationPatternColorStep.hash01: exact 64-bit arithmetic on uint halves (h.x high, h.y low)
uint cf_mulhi(uint a, uint b) {
  uint a0 = a & 0xffffu, a1 = a >> 16, b0 = b & 0xffffu, b1 = b >> 16;
  uint p00 = a0 * b0, p01 = a0 * b1, p10 = a1 * b0, p11 = a1 * b1;
  uint mid = (p00 >> 16) + (p01 & 0xffffu) + (p10 & 0xffffu);
  return p11 + (p01 >> 16) + (p10 >> 16) + (mid >> 16);
}
uvec2 cf_mul(uvec2 a, uvec2 b) { return uvec2(cf_mulhi(a.y, b.y) + a.y * b.x + a.x * b.y, a.y * b.y); }
uvec2 cf_add(uvec2 a, uvec2 b) { uint lo = a.y + b.y; return uvec2(a.x + b.x + (lo < a.y ? 1u : 0u), lo); }
uvec2 cf_long(int v) { return uvec2(v < 0 ? 0xffffffffu : 0u, uint(v)); }
float cf_hash01(int ix, int iy, int salt) {
  uvec2 h = cf_add(cf_mul(cf_long(ix), uvec2(0x9E3779B9u, 0x7F4A7C15u)), cf_mul(cf_long(iy), uvec2(0xC2B2AE3Du, 0x27D4EB4Fu)));
  if (salt != 0) h = cf_add(h, cf_mul(uvec2(0u, uint(salt)), uvec2(0x165667B1u, 0x9E3779F9u)));
  h.y ^= h.x >> 1; h = cf_mul(h, uvec2(0xff51afd7u, 0xed558ccdu));
  h.y ^= h.x >> 1; h = cf_mul(h, uvec2(0xc4ceb9feu, 0x1a85ec53u));
  h.y ^= h.x >> 1;
  // ((h >>> 11) & (2^52 - 1)) / 2^52, to float precision
  return float(h.x & 0x7fffffffu) / 2147483648.0 + float(h.y >> 11) / 4503599627370496.0;
}
// a grid cell index (the float -> int conversion is undefined out of range: cells that far out are clamped)
int cf_cell(float v) { return int(clamp(floor(v), -1.0e9, 1.0e9)); }
// 0 RADIAL 1 ANGULAR 2 SPIRAL 3 CHECKER 4 MOSAIC 5 VORONOI; Color = phase, Speed = frequency
float cf_pattern(int type, float x, float y, float phase, float speed) {
  float freq = pow(2.0, 3.0 * speed);
  float n = 1.0 + floor(abs(speed) * 11.0 + 0.5), rep = speed < 0.0 ? -n : n;
  float c;
  if (type == 0) c = phase + freq * sqrt(x * x + y * y);
  else if (type == 1) c = phase + rep * atan(y, x) / (2.0 * PI);
  else if (type == 2) c = phase + rep * atan(y, x) / (2.0 * PI) + abs(rep) * sqrt(x * x + y * y);
  else if (type == 3) { int ix = cf_cell(x * freq), iy = cf_cell(y * freq); c = phase + (((ix + iy) & 1) == 0 ? 0.0 : 0.5); }
  else if (type == 4) c = phase + cf_hash01(cf_cell(x * freq), cf_cell(y * freq), 0);
  else {
    float gx = x * freq, gy = y * freq;
    int cx = cf_cell(gx), cy = cf_cell(gy), bx = cx, by = cy;
    float best = 3.4e38;
    for (int j = cy - 1; j <= cy + 1; j++) for (int i = cx - 1; i <= cx + 1; i++) {
      float px = float(i) + 0.1 + 0.8 * cf_hash01(i, j, 1), py = float(j) + 0.1 + 0.8 * cf_hash01(i, j, 2);
      float d = (px - gx) * (px - gx) + (py - gy) * (py - gy);
      if (d < best) { best = d; bx = i; by = j; }
    }
    c = phase + cf_hash01(bx, by, 0);
  }
  if (isnan(c) || isinf(c)) return phase - floor(phase);
  return c - floor(c);
}
`;

// ------------------------------------------------------------------ direct colour (the dc_ variations)
// c_palrgb: gradient entry t * 256 as JWildfire's 0..255 integers / 256 (the palette texture holds them * 200 / 256;
// RGBPalette rounds); c_rgbpack: a direct colour (0..1 channels, as dbl2int) packed into the walker's colour float
export const RGB_GLSL = `
vec4 c_palrgb(float t) {
  int i = isnan(t) ? 0 : int(clamp(floor(t * 256.0 + 0.5), 0.0, 255.0));
  return vec4(floor(texelFetch(uPalI, ivec2(i, 0), 0).rgb * (256.0 / 200.0) + 0.5) / 256.0, 1.0);
}
float c_rgbpack(float r, float g, float b) { return -1.0 - float(c_dc8(r) * 65536 + c_dc8(g) * 256 + c_dc8(b)); }
`;

// ------------------------------------------------------------------ shader source
const P = (k) => `PAR(${k})`;
const fmtF = (v) => { const t = String(Number(v)); return /[.eE]/.test(t) ? t : t + '.0'; };

// a variation's code with its placeholders filled: @AMT@ its amount, @P:name@ its parameters, @ST0..2@ its state,
// @TB@ its table, @XF:..@ the transform's coefficients
const XFI = { a: 0, b: 2, c: 4, d: 1, e: 3, f: 5 };
function fillCode(code, b, amt, poff, params, slot, tb) {
  return code.replace(/@XF:(p?)([a-f])@/g, (m, q, l) => P(b + (q ? 18 : 0) + XFI[l])).replace(/@ST([0-9]|10)@/g, (m, i) => 'W_st' + (slot + +i)).replace(/@TB@/g, String(tb)).replace(/@AMT@/g, amt).replace(/@P:([^@]+)@/g, (m, pn) => P(poff + params.indexOf(pn)));
}
// quad_cf: each quadrant variation the point is in adds into a fresh S_p (the quadrants' sum in q_s), then the
// average (or quad's mode 1) goes onto what the transform's earlier variations left (as QuadCFFunc.transform)
function quadCode(v, b, preserveZ) {
  const o = v.off, A = P(o);
  const L = [];
  L.push('  {');
  L.push('    vec3 q_keep = vec3(S_px, S_py, S_pz), q_s = vec3(0.0); float q_n = 0.0;');
  const test = { ul: (sx, sy) => `S_x < ${sx} && S_y < ${sy}`, ur: (sx, sy) => `S_x > ${sx} && S_y < ${sy}`, ll: (sx, sy) => `S_x < ${sx} && S_y > ${sy}`, lr: (sx, sy) => `S_x > ${sx} && S_y > ${sy}` };
  for (const s of v.subs) {
    let code = preserveZ ? (s.g.codeZ || s.g.code) : s.g.code;
    if (preserveZ && s.g.zAdd) code += '\nS_pz += @AMT@ * S_z;';
    code = fillCode(code, b, P(s.amt), s.poff, s.g.params, s.slot, s.tb);
    L.push(`    if (${test[s.q](P(s.sx), P(s.sy))}) {`);
    L.push('      S_px = 0.0; S_py = 0.0; S_pz = 0.0;');
    L.push('      {', code.split('\n').map(l => '        ' + l).join('\n'), '      }');
    L.push('      q_s += vec3(S_px, S_py, S_pz); q_n += 1.0;');
    // the quadrant's colour (QuadCFFunc.transform, quadColorTarget)
    L.push(`      if (${P(s.cb)} != 0.0) { float q_t = ${P(s.col)}; if (${P(s.gr)} != 0.0) { q_t += ${P(s.gr)} * length(vec2(S_x - ${P(s.sx)}, S_y - ${P(s.sy)})); q_t -= floor(q_t); }`);
    L.push(`        S_pal += ${P(s.cb)} * (q_t - S_pal); }`);
    L.push('    }');
  }
  L.push('    S_px = q_keep.x; S_py = q_keep.y; S_pz = q_keep.z;');
  L.push(`    if (${P(o + 1)} < 0.5) {`);
  L.push(`      if (q_n == 0.0) { S_px += ${A} * S_x; S_py += ${A} * S_y;${preserveZ ? ` S_pz += ${A} * S_z;` : ''} }`);
  L.push(`      else { S_px += ${A} * q_s.x / q_n; S_py += ${A} * q_s.y / q_n; S_pz += ${A} * q_s.z / q_n; }`);
  L.push('    } else {');
  L.push(`      if (q_n == 0.0) { S_px += ${A} / S_y; S_py += ${A} / S_x;${preserveZ ? ` S_pz += ${A} * S_z;` : ''} }`);
  L.push(`      else { S_px += ${A} / (q_s.y / q_n); S_py += ${A} / (q_s.x / q_n); S_pz += ${A} * q_s.z / q_n; }`);
  L.push('    }');
  L.push('  }');
  return L.join('\n');
}

function xformFunc(name, x, preserveZ) {
  const b = x.base;
  const lines = [];
  lines.push(`void ${name}() {`);
  // colour
  const ct = x.colorType, DV = ['MIRROR', 'OPPOSITE', 'CIRCULAR', 'LIGHTEN', 'DARKEN', 'GEOMETRIC', 'QUADRATIC', 'PINGPONG', 'CONTRAST'];
  if (ct === 'CYCLIC') lines.push(`  float aCol = c_fmod(T_col + ${P(b + 38)}, 1.0); if (aCol < 0.0) aCol += 1.0;`);
  else if (DV.includes(ct)) lines.push(`  float aCol = cf_diffuse(${DV.indexOf(ct)}, T_col, ${P(b + 36)}, ${P(b + 37)});`);
  else if (['RADIAL', 'ANGULAR', 'SPIRAL', 'CHECKER', 'MOSAIC', 'VORONOI'].includes(ct)) lines.push('  float aCol = T_col;');
  else if (ct === 'DISTANCE') lines.push('  float aCol = T_col; float dOx = T_x, dOy = T_y, dOz = T_z;   // TransformationInitStep: oldx / oldy / oldz');
  else lines.push(`  float aCol = T_col * ${P(b + 36)} + ${P(b + 37)};`);
  // affine (XY, then YZ, then ZX, then the offsets — as XForm.transformPoint)
  lines.push(`  float x = T_x, y = T_y, z = T_z, nx, ny, nz;
  nx = ${P(b)} * x + ${P(b + 2)} * y; ny = ${P(b + 1)} * x + ${P(b + 3)} * y; x = nx; y = ny;
  ny = ${P(b + 6)} * y + ${P(b + 8)} * z; nz = ${P(b + 7)} * y + ${P(b + 9)} * z; y = ny; z = nz;
  nx = ${P(b + 12)} * x + ${P(b + 14)} * z; nz = ${P(b + 13)} * x + ${P(b + 15)} * z; x = nx; z = nz;
  S_x = x + ${P(b + 4)} + ${P(b + 16)}; S_y = y + ${P(b + 5)} + ${P(b + 10)}; S_z = z + ${P(b + 11)} + ${P(b + 17)};
  S_x0 = S_x; S_y0 = S_y; S_z0 = S_z;
  S_doHide = T_hide; S_pal = aCol; S_useRgb = false;
  S_px = 0.0; S_py = 0.0; S_pz = 0.0;
  precalc();`);
  // pre, normal, post (as XForm.initTransform); a pre/post-inverse variation (priority 2) is in two groups: its
  // inverse part among the pre variations, its forward part among the post ones, in the transform's order
  const pr = (v) => v.prio === undefined ? v.g.prio : v.prio;
  const groups = [x.vars.filter(v => pr(v) < 0 || pr(v) === 2), x.vars.filter(v => pr(v) === 0), x.vars.filter(v => pr(v) > 0)];
  groups.forEach((grp, gi) => {
    for (const v of grp) {
      if (v.g.quad) { lines.push(quadCode(v, b, preserveZ)); continue; }
      if (v.g.plot) { lines.push(plotCode(v.g.name, v.g.v, v.off, P)); continue; }
      if (v.g.subflame) { lines.push(subflameCode(v, preserveZ)); if (gi === 0) lines.push('  precalc(); S_useRgb = false;'); continue; }
      let code = gi === 0 && v.g.prio === 2 ? v.g.inv : preserveZ ? (v.g.codeZ || v.g.code) : v.g.code;
      if (preserveZ && v.g.zAdd) code += '\nS_pz += @AMT@ * S_z;';
      // xform->a..f = x' = a*x + b*y + c, y' = d*x + e*y + f  (coefs[0..5] = 00 01 10 11 20 21)
      const XFI = { a: 0, b: 2, c: 4, d: 1, e: 3, f: 5 };
      code = code.replace(/@XF:(p?)([a-f])@/g, (m, q, l) => P(b + (q ? 18 : 0) + XFI[l])).replace(/@ST([0-9]|10)@/g, (m, i) => 'W_st' + (v.slot + +i)).replace(/@TB@/g, String(v.tb)).replace(/@AMT@/g, P(v.off)).replace(/@P:([^@]+)@/g, (m, pn) => P(v.off + 1 + v.g.params.indexOf(pn)));
      const body = code.split('\n').map(l => '    ' + l).join('\n');
      // a moved variation (iterator.js "enforced", as JWildfire's XForm): among the pre variations it reads a copy
      // of the affine point and writes into the affine point; among the normal / post ones it reads a copy of the
      // variation point and writes into it (whatever it writes to the point it reads is dropped)
      if (v.enforced && gi === 0) lines.push('  { float e_px = S_px, e_py = S_py, e_pz = S_pz; S_px = S_x; S_py = S_y; S_pz = S_z;', '  {', body, '  }', '  S_x = S_px; S_y = S_py; S_z = S_pz; S_px = e_px; S_py = e_py; S_pz = e_pz; }');
      else if (v.enforced) lines.push('  { float e_x = S_x, e_y = S_y, e_z = S_z; S_x = S_px; S_y = S_py; S_z = S_pz; precalc();', '  {', body, '  }', '  S_x = e_x; S_y = e_y; S_z = e_z; precalc(); }');
      else lines.push('  {', body, '  }');
      if (gi === 0) lines.push('  precalc(); S_useRgb = false;');
    }
  });
  // post affine
  lines.push(`  x = S_px; y = S_py; z = S_pz;
  nx = ${P(b + 18)} * x + ${P(b + 20)} * y; ny = ${P(b + 19)} * x + ${P(b + 21)} * y; x = nx; y = ny;
  ny = ${P(b + 24)} * y + ${P(b + 26)} * z; nz = ${P(b + 25)} * y + ${P(b + 27)} * z; y = ny; z = nz;
  nx = ${P(b + 30)} * x + ${P(b + 32)} * z; nz = ${P(b + 31)} * x + ${P(b + 33)} * z; x = nx; z = nz;
  T_x = x + ${P(b + 22)} + ${P(b + 34)}; T_y = y + ${P(b + 23)} + ${P(b + 28)}; T_z = z + ${P(b + 29)} + ${P(b + 35)};
  T_col = S_pal; T_hide = S_doHide;`);
  // the gradient index: the pattern types lay it out in space (TransformationPatternColorStep), PINGPONG and
  // CONTRAST only remap the lookup
  const PT = ['RADIAL', 'ANGULAR', 'SPIRAL', 'CHECKER', 'MOSAIC', 'VORONOI'];
  // a direct colour (the dc_ variations) skips the gradient step, whatever the colour type, as on the CPU
  // (XForm.transformPoint: !rgbColor); it travels in T_rgb as -1 - (R * 65536 + G * 256 + B) (c_rgbpack)
  if (x.vars.some(v => v.g.rgb)) lines.push('  if (S_useRgb) T_rgb = c_rgbpack(S_cR, S_cG, S_cB); else {');
  // DISTANCE (TransformationDistanceColorStep): entry (int)((Color + distance moved * (Symmetry + 1)) * 254 + 0.5) % 256,
  // as an index the plot shader reads back exactly (idx / 254); JWildfire would stop on a negative one: wrapped here
  if (ct === 'DISTANCE') lines.push(`  { vec3 dd = vec3(T_x - dOx, T_y - dOy, T_z - dOz);
    float v = (${P(b + 37)} + length(dd) * (${P(b + 38)} + 1.0)) * 254.0 + 0.5;
    float t = isnan(v) ? 0.0 : v >= 2147483647.0 ? 255.0 : trunc(v);
    T_rgb = (t - 256.0 * floor(t / 256.0)) / 254.0; }`);
  else if (PT.includes(ct)) lines.push(`  T_col = cf_pattern(${PT.indexOf(ct)}, T_x, T_y, ${P(b + 37)}, ${P(b + 38)}); T_rgb = T_col;`);
  else if (ct === 'PINGPONG') lines.push('  T_rgb = cf_pingpong(S_pal);');
  else if (ct === 'CONTRAST') lines.push('  T_rgb = cf_contrast(S_pal);');
  else if (x.colorType !== 'NONE') lines.push('  T_rgb = max(S_pal, 0.0);'); // a negative index is entry 0 (CPU), and never reads as a direct colour
  if (x.vars.some(v => v.g.rgb)) lines.push('  }');
  lines.push('}');
  return lines.join('\n');
}

export function iterateShader(flame, packed) {
  const preserveZ = !!flame.preserveZ;
  const xst = packed.stateExtra > 0, xst2 = packed.stateExtra > 1; // a fifth (state slots 3..6) and sixth (7..10) render target
  // trail mode: the walker's last (and the one before) plotted points, after the state targets
  const th = packed.trailHist | 0, hLoc = 4 + (packed.stateExtra | 0);
  const helpers = new Set();
  const funcs = [];
  const addFn = (v) => {
    if (v.g.fn) helpers.add(v.g.fn); for (const s of v.subs || []) if (s.g.fn) helpers.add(s.g.fn);
    // a sub-flame: its transforms' helpers, and its functions before the transform that calls them
    if (v.sub) { for (const x of [...v.sub.xfs, ...v.sub.fin]) x.vars.forEach(addFn); funcs.push(...subflameFuncs(v)); }
  };
  packed.xfs.forEach((x, i) => { x.vars.forEach(addFn); funcs.push(xformFunc('XF' + i, x, preserveZ)); });
  packed.fin.forEach((x, i) => { x.vars.forEach(addFn); funcs.push(xformFunc('FIN' + i, x, preserveZ)); });
  // solid rendering: the material of the point a transform makes (XForm.transformPoint), kept if the point is good
  const dispatch = packed.xfs.map((x, i) => `${i ? 'else ' : ''}if (k == ${i}) ${packed.solid ? `{ XF${i}(); nmat = W_st0 * ${P(x.base + 40)} + ${P(x.base + 41)}; }` : `XF${i}();`}`).join('\n    ');
  const finals = packed.fin.map((x, i) => `FIN${i}();`).join(' ');
  const opac = packed.xfs.map((x, i) => `${i ? 'else ' : ''}if (k == ${i}) op = ${P(x.base + 39)};`).join(' ');
  return `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uS0, uS1, uPar, uNext, uS3, uPalI${xst ? ', uS4' : ''}${xst2 ? ', uS5' : ''}${th > 0 ? ', uH1' : ''}${th > 1 ? ', uH2' : ''};
uniform uint uSeed;
uniform float uDens2;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
layout(location=2) out vec4 o2;
layout(location=3) out vec4 o3;${xst ? '\nlayout(location=4) out vec4 o4;' : ''}${xst2 ? '\nlayout(location=5) out vec4 o5;' : ''}${th > 0 ? `\nlayout(location=${hLoc}) out vec4 oH1;` : ''}${th > 1 ? `\nlayout(location=${hLoc + 1}) out vec4 oH2;` : ''}
uint g_s;
float rnd() {
  g_s = g_s * 747796405u + 2891336453u;
  uint w = ((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u;
  w = (w >> 22u) ^ w; g_s = w;
  return float(w >> 8) * (1.0 / 16777216.0);
}
float PAR(int k) { return texelFetch(uPar, ivec2(k & ${PAR_W - 1}, k >> ${Math.log2(PAR_W)}), 0).r; }
float PART(int b, int i) { return PAR(b + i); }
${GLSL_PRELUDE}
${PF_GLSL}
${COLOR_GLSL}
${RGB_GLSL}
float S_x, S_y, S_z, S_px, S_py, S_pz, S_pal, S_r2, S_r, S_rinv, S_phi, S_theta, S_x0, S_y0, S_z0;
bool S_doHide, S_useRgb;
float S_cR, S_cG, S_cB, S_cA;   // a direct colour, 0..1 (__colorR ...)
float W_st0, W_st1, W_st2, W_st3, W_st4, W_st5, W_st6, W_st7, W_st8, W_st9, W_st10;   // per-walker variation state: o3.yzw, then o4, o5 (layers with more)
float T_x, T_y, T_z, T_col, T_rgb; bool T_hide;
void precalc() {
  S_r2 = S_x * S_x + S_y * S_y; S_r = sqrt(S_r2); S_rinv = 1.0 / S_r;
  S_phi = atan(S_x, S_y); S_theta = 0.5 * PI - S_phi; if (S_theta > PI) S_theta -= 2.0 * PI;
}
${[...helpers].join('\n')}
${funcs.join('\n')}
bool bad(float v) { return isnan(v) || isinf(v); }
void main() {
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 s0 = texelFetch(uS0, id, 0), s1 = texelFetch(uS1, id, 0), s3 = texelFetch(uS3, id, 0);
  W_st0 = s3.y; W_st1 = s3.z; W_st2 = s3.w;${xst ? ' vec4 s4 = texelFetch(uS4, id, 0); W_st3 = s4.x; W_st4 = s4.y; W_st5 = s4.z; W_st6 = s4.w;' : ' W_st3 = 0.0; W_st4 = 0.0; W_st5 = 0.0; W_st6 = 0.0;'}
  ${xst2 ? 'vec4 s5 = texelFetch(uS5, id, 0); W_st7 = s5.x; W_st8 = s5.y; W_st9 = s5.z; W_st10 = s5.w;' : 'W_st7 = 0.0; W_st8 = 0.0; W_st9 = 0.0; W_st10 = 0.0;'}
  g_s = uint(id.x) | (uint(id.y) << 12);
  g_s = g_s * 747796405u + 2891336453u ^ uSeed; rnd(); g_s ^= uSeed * 2654435761u; rnd();
  float px = s0.x, py = s0.y, pz = s0.z, pcol = s0.w;
  int xf = int(s1.x); float fuse = s1.y, prgb = s1.z; bool phide = mod(s1.w, 2.0) > 0.5; float nbad = floor(s1.w * 0.5);   // s1.w: hide + 2 * bad points in a row
  bool plot = false, called = false, histKill = false;   // called: TrailPlotter.plot would run (the point passed the opacity)${packed.solid ? '\n  float nmat = W_st0;' : ''}
  float qx = 0.0, qy = 0.0, qz = 0.0, qrgb = 0.0;
  bool reset = fuse < 0.0;
  if (!reset && !(fuse <= 0.0 && uDens2 < 1.0 && rnd() > uDens2)) {   // warm-up iterations ignore layer density, like preFuse
    int k = int(texelFetch(uNext, ivec2(int(rnd() * ${TABLE}.0), xf), 0).r);
    if (k < 0) reset = true;
    else {
      T_x = px; T_y = py; T_z = pz; T_col = pcol; T_rgb = prgb; T_hide = phide;
    ${dispatch}
      // a bad point (NaN / infinite). The CPU (FlameIterator) doesn't check them in its warm-up (preFuse), and on one
      // in the plotting phase it warms up a fresh point on the spot, which costs it no samples. Here: in the warm-up
      // a bad point carries on; in the plotting phase the walker stays at its last good point (already on the
      // attractor, like the CPU's fresh one) and tries again, and only restarts (warm-up, ${FUSE} unplotted
      // iterations) after 8 bad points in a row
      bool isBad = bad(T_x) || bad(T_y) || bad(T_z);
      if (isBad && fuse <= 0.0) { nbad += 1.0; histKill = true; if (nbad > 8.0) reset = true; }   // the CPU warms up afresh: its trail history goes
      else {
        if (!isBad) nbad = 0.0;
        xf = k; px = T_x; py = T_y; pz = T_z; pcol = T_col; prgb = T_rgb; phide = T_hide;${packed.solid ? ' W_st0 = nmat;' : ''}
        float op = 1.0;
        ${opac}
        plot = fuse <= 0.0 && abs(op) > ${EPS} && !(abs(op - 1.0) > ${EPS} && rnd() > op);
        called = plot;
        if (plot) {
          ${finals}
          plot = !T_hide && !(bad(T_x) || bad(T_y) || bad(T_z));
          qx = T_x; qy = T_y; qz = T_z; qrgb = T_rgb;
        }
        fuse = max(fuse - 1.0, 0.0);
      }
    }
  }
  if (reset) {
    px = 2.0 * rnd() - 1.0; py = 2.0 * rnd() - 1.0; pz = 0.0; pcol = rnd(); prgb = pcol;
    xf = 0; fuse = ${FUSE}.0; phide = false; plot = false; nbad = 0.0;
    ${(packed.stateInit || []).map((v, i) => `W_st${i} = ${fmtF(v)};`).join(' ')}${packed.solid ? ' W_st0 = rnd();   // a fresh material (FlameIterator.preFuse)' : ''}
  }
${th > 0 ? `  // trail history (TrailPlotter.plot / reset): a hidden or bad point clears it, a plotted one goes to the front.
  // w = 1e30 marks an empty slot (a colour never gets there: palette indices 0..1, direct colours down to -2^24)
  vec4 h1 = texelFetch(uH1, id, 0)${th > 1 ? ', h2 = texelFetch(uH2, id, 0)' : ''};
  if (reset || histKill || (called && !plot)) { h1 = vec4(0.0, 0.0, 0.0, 1e30);${th > 1 ? ' h2 = h1;' : ''} }
  else if (plot) { ${th > 1 ? 'h2 = h1; ' : ''}h1 = vec4(qx, qy, qz, qrgb); }
  oH1 = h1;${th > 1 ? ' oH2 = h2;' : ''}
` : ''}  o0 = vec4(px, py, pz, pcol);
  o1 = vec4(float(xf), fuse, prgb, (phide ? 1.0 : 0.0) + 2.0 * nbad);
  o2 = vec4(qx, qy, qz, plot ? 1.0 : 0.0);
  o3 = vec4(qrgb, W_st0, W_st1, W_st2);${xst ? '\n  o4 = vec4(W_st3, W_st4, W_st5, W_st6);' : ''}${xst2 ? '\n  o5 = vec4(W_st7, W_st8, W_st9, W_st10);' : ''}
}
`;
}

// The trail sample for instance tri (TrailPlotter.plot): the point along the line / curve from the walker's last
// plotted point to the new one, with the colour running from one to the other and faded towards the start. The
// last instance is the point itself when Points is on. A sample with nothing to draw from is dropped.
function trailGLSL(T) {
  const F = (v) => { const t = String(+v); return /[.e]/.test(t) ? t : t + '.0'; };
  const S = T.samples;
  const tooLong = T.maxLength2 >= 0 ? (A, B) => `dot(${B} - ${A}, ${B} - ${A}) > ${F(T.maxLength2)}` : () => 'false';
  const rng = `g_s = uint(gl_VertexID) * 747796405u ^ uint(gl_InstanceID) * 2891336453u ^ (uSeed * 1597334677u); rnd(); rnd();`;
  const tNext = `1.0 - ${F(T.tail)} * rnd()`;
  // emit: position P at t, colours from A (t = 0) to B (t = 1), faded by 1 - fade * (1 - t)
  const emit = (P, A, B) => `x = ${P}.x; y = ${P}.y; z = ${P}.z; tOver = true;
      tRGB = (1.0 - ${F(T.fade)} * (1.0 - tt)) * mix(plotRGB(${A}), plotRGB(${B}), tt);`;
  let body;
  const Q = 'vec3(a.x, a.y, a.z)', qc = 'texelFetch(uP1, t, 0).x';
  if (T.mode === 'RAYS') {
    body = `vec3 q = ${Q}, an = vec3(${F(T.p1)}, ${F(T.p2)}, 0.0);
      if (${tooLong('an', 'q')}) { off(); return; }
      float tt = ${tNext}; vec3 P = an + tt * (q - an); float qcol = ${qc};
      ${emit('P', 'qcol', 'qcol')}`;
  } else {
    const from = T.mode === 'CHORDS' && T.step === 2 ? 'h2' : 'h1';
    let draw;
    if (T.mode === 'LINES' || T.mode === 'CHORDS') draw = `float tt = ${tNext}; vec3 P = f.xyz + tt * (q - f.xyz);`;
    else if (T.mode === 'CURVES') draw = `vec3 p1 = f.xyz, p0 = h2.w < 1e29 ? h2.xyz : p1;
      float k = 0.5 * (1.0 - ${F(Math.min(1, Math.max(0, T.p1)))});
      vec3 m1 = k * (q - p0), m2 = k * 2.0 * (q - p1);
      float tt = ${tNext}, t2 = tt * tt, t3 = t2 * tt;
      vec3 P = (2.0 * t3 - 3.0 * t2 + 1.0) * p1 + (t3 - 2.0 * t2 + tt) * m1 + (-2.0 * t3 + 3.0 * t2) * q + (t3 - t2) * m2;`;
    else if (T.mode === 'ARCS') draw = `vec3 A = f.xyz; float dx = q.x - A.x, dy = q.y - A.y;
      float cx = 0.5 * (A.x + q.x) - ${F(T.p1)} * dy, cy = 0.5 * (A.y + q.y) + ${F(T.p1)} * dx;
      float tt = ${tNext}, u = 1.0 - tt;
      vec3 P = vec3(u * u * A.x + 2.0 * u * tt * cx + tt * tt * q.x, u * u * A.y + 2.0 * u * tt * cy + tt * tt * q.y, A.z + tt * (q.z - A.z));`;
    else draw = `vec3 A = f.xyz, d = q - A; float len = sqrt(d.x * d.x + d.y * d.y);
      float nx = len > 1.0e-12 ? -d.y / len : 0.0, ny = len > 1.0e-12 ? d.x / len : 0.0;
      float tt = ${tNext};
      float profile = 1.0 - ${F(Math.min(1, Math.max(0, T.p2)))} + ${F(Math.min(1, Math.max(0, T.p2)))} * sin(3.141592653589793 * tt);
      float o = (rnd() - 0.5) * ${F(T.p1)} * profile;
      vec3 P = vec3(A.x + tt * d.x + o * nx, A.y + tt * d.y + o * ny, A.z + tt * d.z);`;
    body = `vec4 h1 = texelFetch(uH1, t, 0);${T.hist > 1 ? ' vec4 h2 = texelFetch(uH2, t, 0);' : ''}
      vec4 f = ${from};
      if (f.w > 1e29) { off(); return; }
      vec3 q = ${Q}; float qcol = ${qc};
      if (${tooLong('f.xyz', 'q')}) { off(); return; }
      ${draw}
      ${emit('P', 'f.w', 'qcol')}`;
  }
  return `  if (tri < ${S}) {
    {
      ${rng}
      ${body}
    }
  }
`;
}

// ------------------------------------------------------------------ depth of field
// FlameRendererView.project's DOF in the plot shader, with the blur shapes whose variation has table-free GPU
// code (the rest stay on the CPU, engine/dof.js). Returns null (DOF off), { problem }, or { name, sh, g, values }.
const DOF_GPU_KINDS = new Set(['bubble', 'add', 'rect', 'unit', 'flower', 'taurus']);
export function gpuDOF(flame) {
  if (!dofActive(flame)) return null;
  const name = dofShapeOf(flame), sh = DOF_SHAPES[name];
  const no = { problem: 'DOF shape ' + (DOF_SHAPE_LABELS[name] || name) + ' (CPU only)' };
  if (!DOF_GPU_KINDS.has(sh.kind)) return no;
  if (!sh.v) return { name, sh, g: null, values: new Float32Array(4) };
  const g = GPU_VARS[resolveName(sh.v)];
  if (!g || g.table || g.fn || g.state || g.manual && g.table) return no;
  const pv = paramValues(dofVariation(flame), g);
  const values = new Float32Array(4 * Math.max(1, Math.ceil(g.params.length / 4)));
  pv.forEach((v, i) => { values[i] = v; });
  return { name, sh, g, values };
}
// the uniforms: uDof0 = (camDOF / 10, scale, sin, cos of the rotation), uDof1 = (fade, area, fade band, 1 / exponent),
// uDof2 = (focus x, y, z, camZ), uDofP = the variation's parameters (GPU order)
export function dofUniforms(flame, dof) {
  const rot = Number(flame.camDOFAngle) || 0, a = rot * 2 * Math.PI / 360.0;
  let fade = Number(flame.camDOFFade) || 0; fade = fade < 0 ? 0 : fade > 1 ? 1 : fade;
  const area = Number(flame.camDOFArea ?? 0.5);
  return {
    d0: [0.1 * flame.camDOF, (Number(flame.camDOFScale ?? 1) || 0) * (dof.sh.scaleMod || 1), Math.sin(a), Math.cos(a)],
    d1: [fade, area, area / 2.25, 1.0 / (Number(flame.camDOFExponent ?? 2) || 2)],
    d2: [Number(flame.focusX) || 0, Number(flame.focusY) || 0, Number(flame.focusZ) || 0, Number(flame.camZ) || 0],
    p: dof.values,
  };
}
function dofGLSL(flame, dof) {
  const { sh, g } = dof;
  const E = 1e-8;
  let fade = Number(flame.camDOFFade) || 0; fade = fade < 0 ? 0 : fade > 1 ? 1 : fade;
  const fadeCode = fade <= E ? 'return 1.0;' : fade >= 1.0 - E ? 'return rnd();' : 'return rnd() <= uDof1.x ? rnd() : 1.0;';
  const rotate = Math.abs(Number(flame.camDOFAngle) || 0) > E && sh.rot;
  const P = (n) => { const i = g.params.indexOf(n); return `uDofP[${i >> 2}].${'xyzw'[i & 3]}`; };
  const varCode = g ? g.code.replace(/@AMT@/g, 'AMT').replace(/@P:([^@]+)@/g, (m, n) => P(n)).split('\n').map(l => '    ' + l).join('\n') : '';
  const pre = `S_r2 = S_x * S_x + S_y * S_y; S_r = sqrt(S_r2); S_rinv = 1.0 / S_r;
  S_phi = atan(S_x, S_y); S_theta = 0.5 * PI - S_phi; if (S_theta > PI) S_theta -= 2.0 * PI;`;
  let body;
  const dr = 'uDof0.x * dist * uDof0.y';
  if (sh.kind === 'bubble') {
    body = `float dr = dofFade() * ${dr};
  float a = 6.283185307179586 * rnd();
  return (c.xy + dr * vec2(cos(a), sin(a))) / zr;`;
  } else {
    let setup;
    if (sh.kind === 'add' || sh.kind === 'rect') setup = `float AMT = ${sh.abs ? `abs(${dr} * dofFade())` : `${dr} * dofFade()`};
  S_x = c.x; S_y = c.y; S_z = c.z;`;
    else if (sh.kind === 'unit') setup = `float f = dofFade();
  float AMT = abs(${dr} * ${sh.fadeOnce ? 'f' : 'dofFade()'});
  S_x = (1.0 - 2.0 * rnd()) * f; S_y = (1.0 - 2.0 * rnd()) * f; S_z = c.z;`;
    else if (sh.kind === 'flower') setup = `float AMT = abs(${dr} * dofFade()) * 2.0;
  S_x = 1.0 - 2.0 * rnd(); S_y = 1.0 - 2.0 * rnd(); S_z = 0.0;`;
    else setup = `float f = dofFade();
  float AMT = abs(${dr} * f) * 0.25;
  S_x = (2.0 * PI - 4.0 * rnd() * PI) * f; S_y = (2.0 * PI - 4.0 * rnd() * PI) * f; S_z = c.z;`;
    body = `float S_x, S_y, S_z, S_px = c.x, S_py = c.y, S_pz = c.z, S_pal = 0.0, S_r2, S_r, S_rinv, S_phi, S_theta; bool S_doHide = false;
  ${setup}
  ${pre}
  {
${varCode}
  }
  ${sh.kind === 'rect' ? `S_px = S_x + (S_px - S_x) * ${fmtF(dofParams(flame).width)};` : ''}
  ${rotate ? 'vec2 dd = vec2(S_px, S_py) - c.xy; S_px = c.x + dd.x * uDof0.w - dd.y * uDof0.z; S_py = c.y + dd.x * uDof0.z + dd.y * uDof0.w;' : ''}
  return vec2(S_px, S_py) / zr;`;
  }
  const legacy = !flame.newCamDOF;
  const project = legacy ? `float zd = uDof2.w - c.z;
  if (zd > 0.0) return dofBlur(c, zd, zr);` : `vec3 dd = c - uDof2.xyz;
  float dist = pow(dot(dd, dd), uDof1.w);
  if (dist > uDof1.y) return dofBlur(c, dist, zr);
  float am = uDof1.y - uDof1.z;
  if (dist > am) { float t = clamp((dist - am) / uDof1.z, 0.0, 1.0); return dofBlur(c, t * t * t * (t * (t * 6.0 - 15.0) + 10.0) * dist, zr); }`;
  return {
    decl: `uniform vec4 uDof0, uDof1, uDof2;${g ? `\nuniform vec4 uDofP[${dof.values.length / 4}];` : ''}`,
    funcs: `float dofFade() { ${fadeCode} }
vec2 dofBlur(vec3 c, float dist, float zr) {
  ${body}
}
vec2 dofProject(vec3 c, float zr) {
  ${project}
  return c.xy / zr;
}`,
  };
}

// ------------------------------------------------------------------ plot shaders
// one vertex per walker (x one instance per post-symmetry copy); projection and binning match
// FlameIterator.projectSym/project exactly, raster row sy lands in readPixels row sy.
// solid ({ withDOF, legacy }): FlameIterator.projectSolid instead, in three passes chosen by uPass: 0 = the z-buffer
// (camera z, MAX blending), 1 = the nearest point's attributes (only where its z is the z-buffer's), 2 = a light's
// shadow map (light-space z, MAX blending)
export function plotShaders(flame, view, post = null, dof = null, solid = null, trail = null) {
  const sym = flame.postSymmetryType || 'NONE';
  // trail mode: instances = trail samples (+ the point itself) x symmetry copies x post copies
  const TR = trail && !trail.problem ? trail : null;
  const trN = TR ? TR.samples + (TR.points ? 1 : 0) : 1;
  const F = (v) => { const t = String(+v); return /[.e]/.test(t) ? t : t + '.0'; };
  const D = !solid && dof && !dof.problem && view.project3D ? dofGLSL(flame, dof) : null;
  // v1.15 post symmetry / conformal map snippets (gpuPost): parameters in vec4 uniform arrays, read by constant index
  const snips = post ? post.snippets : [];
  const postDecl = snips.map((sn, k) => `uniform vec4 uPost${k}[${sn.values.length / 4}];`).join('\n');
  const postCode = snips.map((sn, k) => {
    const P = (n) => { const i = sn.params.indexOf(n); return `uPost${k}[${i >> 2}].${'xyzw'[i & 3]}`; };
    const body = sn.code.replace(/@AMT@/g, '1.0').replace(/@P:([^@]+)@/g, (m, n) => P(n));
    return `  {\n${body.split('\n').map(l => '    ' + l).join('\n')}\n  }\n  if (S_doHide) { off(); return; }`;
  }).join('\n');
  const vs = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uP0, uP1, uPal${TR && TR.hist > 0 ? ', uH1' : ''}${TR && TR.hist > 1 ? ', uH2' : ''};
uniform int uW;
uniform float uLw;
uniform vec3 uA, uB;          // fx = px*ax + py*bx + cx ; fy = py*ay - px*by + cy
uniform float uRW, uRH, uTile0, uTileH;
uniform mat3 uCam; uniform vec3 uCamPos; uniform float uPersp; uniform int u3D;
uniform int uSym; uniform vec2 uSymC; uniform float uSymHalf, uSymCa, uSymSa; uniform int uSymRot; uniform float uSymDa; uniform int uSymN;
uniform float uAA, uAAr, uBws, uBhs; uniform uint uSeed;
${solid ? `uniform int uPass;
uniform mat3 uLM; uniform vec4 uLS; uniform float uLN;   // shadow pass: light rows, map scale (xs, ys, xc, yc), size
uniform vec3 uGP; uniform float uGN;                     // a light globe's cube map pass: its position, face size
uniform vec4 uSd; uniform vec3 uSf;   // solid DOF: (area, fade band, 1 / exponent, camZ), focus
flat out float vZ; flat out vec4 vA, vB;` : 'out vec4 vCol;'}
${postDecl}
${D ? D.decl : ''}
${snips.length || D ? GLSL_PRELUDE : ''}
uint g_s;
float rnd() {
  g_s = g_s * 747796405u + 2891336453u;
  uint w = ((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u;
  w = (w >> 22u) ^ w; g_s = w;
  return float(w >> 8) * (1.0 / 16777216.0);
}
void off() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0;${solid ? ' vZ = 0.0; vA = vec4(0.0); vB = vec4(0.0);' : ' vCol = vec4(0.0);'} }
// a plotted point's colour (0..255, before the layer weight): a direct colour (c_rgbpack) or a palette entry
vec3 plotRGB(float c) {
  if (c <= -0.5) { int p = int(round(-c)) - 1; return vec3(float(p >> 16), float((p >> 8) & 255), float(p & 255)); }
  float fi = trunc(c * 254.0 + 0.5);
  int idx = isnan(fi) ? 0 : int(clamp(fi, 0.0, 255.0));
  return texelFetch(uPal, ivec2(idx, 0), 0).rgb;
}
${D ? D.funcs : ''}
void main() {
  ivec2 t = ivec2(gl_VertexID % uW, gl_VertexID / uW);
  vec4 a = texelFetch(uP0, t, 0);
  if (a.w < 0.5) { off(); return; }
  float x = a.x, y = a.y, z = a.z;
  // instance = trail sample + ${trN} * (point / axis symmetry copy + uSymN * (post symmetry and conformal copy))
  int tri = gl_InstanceID % ${trN}, rest = gl_InstanceID / ${trN};
  int inst = rest % uSymN, pinst = rest / uSymN;
  bool tOver = false; vec3 tRGB = vec3(0.0);   // a trail sample's own colour (TrailPlotter.emit)
${TR ? trailGLSL(TR) : ''}
  if (uSym == 1) {            // POINT: original, then 'order' rotations (the first is the identity, as on the CPU)
    if (inst > 0) {
      float an = float(inst - 1) * uSymDa, c = cos(an), s = sin(an);
      float dx = x - uSymC.x, dy = y - uSymC.y;
      x = uSymC.x + dx * c + dy * s; y = uSymC.y + dy * c - dx * s;
    }
  } else if (uSym == 2 || uSym == 3) {   // X_AXIS / Y_AXIS mirror pair
    bool second = inst == 1;
    if (uSym == 2) { float dx = x - uSymC.x; x = second ? uSymC.x - dx - uSymHalf : uSymC.x + dx + uSymHalf; }
    else { float dy = y - uSymC.y; y = second ? uSymC.y - dy - uSymHalf : uSymC.y + dy + uSymHalf; }
    if (uSymRot == 1) {
      float dx = x - uSymC.x, dy = y - uSymC.y;
      float sa = second ? -uSymSa : uSymSa;
      x = uSymC.x + dx * uSymCa + dy * sa; y = uSymC.y + dy * uSymCa - dx * sa;
    }
  }
${snips.length ? `  // v1.15 post symmetry, then conformal map: one random copy each (post_symmetry_group_wf, post_conformal_map_wf)
  g_s = uint(gl_VertexID) * 2654435761u ^ uint(gl_InstanceID) * 2246822519u ^ (uSeed * 3266489917u); rnd(); rnd();
  float S_px = x, S_py = y, S_pz = z; bool S_doHide = false;
${postCode}
  x = S_px; y = S_py; z = S_pz;` : ''}
${solid ? `  if (uPass == 3) {
    // a light globe's cube shadow map (engine/solid.js cubeCell): six faces side by side, the nearest distance
    vec3 d = vec3(x, y, z) - uGP, ad = abs(d);
    float face, mm, u, w;
    if (ad.x >= ad.y && ad.x >= ad.z) { face = d.x > 0.0 ? 0.0 : 1.0; mm = ad.x; u = d.y; w = d.z; }
    else if (ad.y >= ad.z) { face = d.y > 0.0 ? 2.0 : 3.0; mm = ad.y; u = d.x; w = d.z; }
    else { face = d.z > 0.0 ? 4.0 : 5.0; mm = ad.z; u = d.x; w = d.y; }
    if (!(mm > 1e-12)) { off(); return; }
    float cx = min(floor((u / mm * 0.5 + 0.5) * uGN), uGN - 1.0), cy = min(floor((w / mm * 0.5 + 0.5) * uGN), uGN - 1.0);
    vZ = -length(d); vA = vec4(0.0); vB = vec4(0.0);
    gl_Position = vec4(-1.0 + 2.0 * (face * uGN + cx + 0.5) / (6.0 * uGN), -1.0 + 2.0 * (cy + 0.5) / uGN, 0.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  if (uPass == 2) {
    // ShadowCalculator.addShadowMapSamples: every point, wherever the camera sees it
    vec3 l = vec3(x, y, z) * uLM;
    float lx = trunc(uLS.x * l.x + uLS.z + 0.5), ly = trunc(uLS.y * l.y + uLS.w + 0.5);
    if (!(lx >= 0.0 && lx < uLN && ly >= 0.0 && ly < uLN)) { off(); return; }
    vZ = l.z; vA = vec4(0.0); vB = vec4(0.0);
    gl_Position = vec4(-1.0 + 2.0 * (lx + 0.5) / uLN, -1.0 + 2.0 * (ly + 0.5) / uLN, 0.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  vec3 c = uCam * vec3(x, y, z) + uCamPos;
  float zr = 1.0 - uPersp * c.z + uCamPos.z;
  if (zr < 1e-8) { off(); return; }
  float dofDist = 0.0;   // the distance the post DOF blurs by (FlameRendererView.project without a blur)
${!solid.withDOF ? '' : solid.legacy ? '  { float zd = uSd.w - c.z; dofDist = zd > 0.0 ? zd : 0.0; }' : `  {
    vec3 dd = c - uSf;
    float dist = pow(dot(dd, dd), uSd.z), am = uSd.x - uSd.y;
    if (dist > uSd.x) dofDist = dist;
    else if (dist > am) { float t = clamp((dist - am) / uSd.y, 0.0, 1.0); dofDist = t * t * t * (t * (t * 6.0 - 15.0) + 10.0) * dist; }
  }`}
  float px = c.x / zr, py = c.y / zr;
  float fx = px * uA.x + py * uA.y + uA.z;
  float fy = py * uB.x - px * uB.y + uB.z;
  if (!(fx >= 0.0 && fx <= uRW && fy >= 0.0 && fy <= uRH)) { off(); return; }
  float sx = floor(fx + 0.5), sy = floor(fy + 0.5);
  if (sx >= uRW || sy >= uRH) { off(); return; }
  float ty = sy - uTile0;
  if (ty < 0.0 || ty >= uTileH) { off(); return; }
  vec4 s3 = texelFetch(uP1, t, 0);
  vec3 col;
  if (tOver) col = tRGB * uLw;
  else if (s3.x <= -0.5) {
    int p = int(round(-s3.x)) - 1;   // a direct colour (c_rgbpack)
    col = vec3(float(p >> 16), float((p >> 8) & 255), float(p & 255)) * uLw;
  } else {
    float fi = trunc(s3.x * 254.0 + 0.5);
    int idx = isnan(fi) ? 0 : int(clamp(fi, 0.0, 255.0));
    col = texelFetch(uPal, ivec2(idx, 0), 0).rgb * uLw;
  }
  if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) col = vec3(0.0);
  vZ = c.z * uBws;
  vA = vec4(col, s3.y);   // colour, the walker's material (state slot 0)
  vB = vec4(x, y, z, dofDist);
  gl_Position = vec4(-1.0 + 2.0 * (sx + 0.5) / uRW, -1.0 + 2.0 * (ty + 0.5) / uTileH, 0.0, 1.0);
` : `  float px = x, py = y;
  if (u3D == 1) {
    vec3 c = uCam * vec3(x, y, z) + uCamPos;
    float zr = 1.0 - uPersp * c.z + uCamPos.z;
    if (zr < 1e-8) { off(); return; }
${D ? `    g_s = uint(gl_VertexID) * 2246822519u ^ uint(gl_InstanceID) * 3266489917u ^ (uSeed * 668265263u); rnd(); rnd();
    vec2 pp = dofProject(c, zr); px = pp.x; py = pp.y;` : '    px = c.x / zr; py = c.y / zr;'}
  }
  float fx = px * uA.x + py * uA.y + uA.z;
  float fy = py * uB.x - px * uB.y + uB.z;
  if (!(fx >= 0.0 && fx <= uRW && fy >= 0.0 && fy <= uRH)) { off(); return; }
  float sx, sy;
  g_s = uint(gl_VertexID) * 9781u + uint(gl_InstanceID) * 6271u + uSeed; rnd();
  if (uAA > 0.0 && rnd() > 1.0 - uAA) {
    float dr = exp(uAAr * sqrt(-log(rnd()))) - 1.0;
    float da = rnd() * 6.283185307179586;
    sx = trunc(fx + dr * cos(da) + 0.5); sy = trunc(fy + dr * sin(da) + 0.5);
    if (sx < 0.0 || sy < 0.0) { off(); return; }
  } else { sx = floor(fx + 0.5); sy = floor(fy + 0.5); }
  if (sx >= uRW || sy >= uRH) { off(); return; }
  float ty = sy - uTile0;
  if (ty < 0.0 || ty >= uTileH) { off(); return; }
  float c = texelFetch(uP1, t, 0).x;
  if (tOver) vCol = vec4(tRGB * uLw, 1.0);
  else if (c <= -0.5) {
    // a direct colour (c_rgbpack): JWildfire's 0..255 integers go to the raster as they are (FlameIterator)
    int p = int(round(-c)) - 1;   // -c is 1 + the packed value, an exact integer up to 2^24 (white): no fractions
    vCol = vec4(float(p >> 16), float((p >> 8) & 255), float(p & 255), 1.0) * vec4(uLw, uLw, uLw, 1.0);
  } else {
    float fi = trunc(c * 254.0 + 0.5);
    int idx = isnan(fi) ? 0 : int(clamp(fi, 0.0, 255.0));
    vCol = vec4(texelFetch(uPal, ivec2(idx, 0), 0).rgb * uLw, 1.0);
  }
  gl_Position = vec4(-1.0 + 2.0 * (sx + 0.5) / uRW, -1.0 + 2.0 * (ty + 0.5) / uTileH, 0.0, 1.0);
`}  gl_PointSize = 1.0;
}`;
  const fs = solid ? `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform int uPass;
uniform sampler2D uZ;
flat in float vZ; flat in vec4 vA, vB;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
void main() {
  if (uPass != 1) { o0 = vec4(vZ, 0.0, 0.0, 0.0); o1 = vec4(0.0); return; }
  // RasterFloatIntForSolidRendering.addSamples: the attributes of the point the z-buffer kept
  if (vZ != texelFetch(uZ, ivec2(gl_FragCoord.xy), 0).r) discard;
  o0 = vA; o1 = vB;
}` : `#version 300 es
precision highp float;
in vec4 vCol; out vec4 o;
void main() { o = vCol; }`;
  let instances = 1, symCode = 0;
  if (sym === 'POINT') { const order = Math.min(64, Math.max(1, flame.postSymmetryOrder | 0)); if (order > 1) { instances = order + 1; symCode = 1; } }
  else if (sym === 'X_AXIS') { instances = 2; symCode = 2; }
  else if (sym === 'Y_AXIS') { instances = 2; symCode = 3; }
  const symN = instances;
  if (post) instances *= Math.max(1, post.kSym) * Math.max(1, post.kConf);
  instances *= trN;
  return { vs, fs, instances, symCode, symN };
}
