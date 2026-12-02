// gputables.js — tables for GPU variations that need more than their parameters: numbers the CPU instance
// computes in init() from the parameters (space_group's symmetry operations, ...). The GPU code reads them
// with TABLE(i) (tools/gpu_manual/*.cu with a "// table" line); glslgen.js packs them after the parameters.
import { createVariation, applyResources } from '../variations/registry.js';
import { XYZPoint } from '../variations/varbase.js';
import { RGBtoHSB } from '../variations/j2jsrt.js';
import { meshGeneration } from '../variations/meshes.js';
import { imageGeneration } from '../variations/images.js';
import { EXTRA_CLASSES } from '../variations/extra.js';
const { IfsTileFunc } = EXTRA_CLASSES;
import { EXTRA_CLASSES as MORE_CLASSES } from '../variations/morevars.js';

const CTX = { random: () => 0.5, isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
const ID = [1, 0, 0, 1, 0, 0];
const XF = new Proxy({}, { get: (o, k) => /^isHas/.test(k) ? () => false : /Coeff(\d\d)$/.test(k) ? () => ID[['00', '01', '10', '11', '20', '21'].indexOf(k.slice(-2))] : () => 0 });

// the cut_* offset (x0, y0) = seed * Random(seed).nextDouble() (their init()), as double-float hi / lo pairs
const cutOffset = (f) => { const hl = (v) => [Math.fround(v), Math.fround(v - Math.fround(v))]; return Float32Array.from([...hl(f.x0 || 0), ...hl(f.y0 || 0)]); };
// the turtle-drawn curves (koch_js, hilbert_js, dragon_js, gosperisland_js, htree_js): the point list the CPU instance
// draws (setParameter('level') / init()), [N, x0 .. x(N-1), y0 .. y(N-1)]; the GPU code walks it like Turtle.getPoint()
export function turtlePoints(f) {
  // the curve is drawn by setParameter('level'): an instance nobody set the level on hasn't drawn it yet
  const has = () => { const t0 = f.turtle || f.rsquares || (f.hilbert && f.hilbert.getTurtle && f.hilbert.getTurtle()) || f; return t0 && t0.xpoints && t0.xpoints.f$size > 0; };
  if (!has() && f.level !== undefined) { try { f.setParameter('level', f.level); } catch (e) { } }
  const t = f.turtle || f.rsquares || (f.hilbert && f.hilbert.getTurtle && f.hilbert.getTurtle()) || f;
  const xp = t.xpoints, yp = t.ypoints, n = xp ? xp.f$size : 0;
  const out = new Float32Array(1 + 2 * n);
  out[0] = n;
  for (let i = 0; i < n; i++) { out[1 + i] = xp.data[i]; out[1 + n + i] = yp.data[i]; }
  return out;
}
// dla_wf / snowflake_wf: the points their init() grows (N, x..., y..., and snowflake_wf's intensity...)
function pointList(f, withI) {
  const P = f._points, n = P ? P.size() : 0;
  const out = new Float32Array(1 + (withI ? 3 : 2) * n);
  out[0] = n;
  for (let i = 0; i < n; i++) { const q = P.get(i); out[1 + i] = q.x; out[1 + n + i] = q.y; if (withI) out[1 + 2 * n + i] = q.intensity; }
  return out;
}
// hopalong, macmillan, threeply: their orbit (a variation whose output depends only on its own state), as the CPU
// instance gives it for amount 1 on a fresh point each call: N, x..., y..., z...
export const ORBIT_N = 1 << 20;
function orbitPoints(f) {
  const n = ORBIT_N, t = new Float32Array(1 + 3 * n);
  const a = new XYZPoint(), v = new XYZPoint();
  t[0] = n;
  for (let i = 0; i < n; i++) {
    v.clear(); a.clear();
    f.transform(CTX, XF, a, v, 1);
    t[1 + i] = v.x; t[1 + n + i] = v.y; t[1 + 2 * n + i] = v.z;
  }
  return t;
}
// a DrawFunc's primitives: N, line thickness, three values of the variation's own, then 10 numbers each: type,
// colour, and point x y / line x1 y1 x2 y2 / triangle x1 y1 x2 y2 x3 y3 / polygon sides fill scale cos sin x y,
// with the polygon's direct colour packed as r * 65536 + g * 256 + b at the end
export const DRAW_MAX = 1 << 22;
function drawPrimitives(f, extra) {
  const P = f.primitives, n = P.size(), t = new Float32Array(5 + 10 * n);
  t[0] = n; t[1] = f.line_thickness || 0; t[2] = extra[0]; t[3] = extra[1]; t[4] = extra[2];
  for (let i = 0; i < n; i++) {
    const p = P.get(i), b = 5 + 10 * i;
    t[b] = p.type; t[b + 1] = p.color || 0;
    if (p.type === 1) { t[b + 2] = p.x; t[b + 3] = p.y; }
    else if (p.type === 2) { t[b + 2] = p.x; t[b + 3] = p.y; t[b + 4] = p.x2; t[b + 5] = p.y2; }
    else if (p.type === 3) { const q = [p.p1, p.p2, p.p3]; q.forEach((v, k) => { t[b + 2 + 2 * k] = v.x; t[b + 3 + 2 * k] = v.y; }); }
    else if (p.type === 4) {
      t[b + 2] = p.sides; t[b + 3] = p.fill; t[b + 4] = p.scale; t[b + 5] = p.rcosa; t[b + 6] = p.rsina; t[b + 7] = p.pos.x; t[b + 8] = p.pos.y;
      const c = p.rgbColor || { r: 0, g: 0, b: 0 }; t[b + 9] = (c.r & 255) * 65536 + (c.g & 255) * 256 + (c.b & 255);
    }
  }
  return t;
}
// the mesh variations (AbstractOBJMeshWFFunc: obj_mesh_wf, obj_mesh_primitive_wf, terrain3D, lsystem3D_js, knots3D,
// sattractor3D): the mesh their init() builds. JWildfire's face list repeats each face in proportion to its area
// (SimpleMesh.distributeFaces); Campfire keeps it run-length (runEnd[k]: entries up to and including face k), and so
// does the table: header [N entries, U faces, V vertices, colours?, CPU-only reason, 0, 0, 0], then runEnd[U],
// the faces' vertex indexes [3U], with colours (FaceWithColor) [4U: 0 none / 1 gradient index / 2 RGB, r, g, b],
// then the vertices [3V]. CPU-only reason: 1 a colour or displacement map (UV-mapped), 2 more than MESH_MAX numbers, 3 faces naming
// vertices the mesh doesn't have
export const MESH_MAX = 1 << 23;
export const MESH_GPU_VARS = ['obj_mesh_wf', 'obj_mesh_primitive_wf', 'terrain3D', 'lsystem3D_js', 'knots3D', 'sattractor3D'];
const INIT_ONCE = new Set([...MESH_GPU_VARS, 'metaballs3d_wf', 'dla3d_wf', 'brush_stroke_wf', 'post_brush_stroke_wf',
  'colormap_wf', 'post_colormap_wf', 'displacemap_wf', 'post_displacemap_wf', 'post_bumpmap_wf', 'plane_wf',
  'fract_formula_julia_wf', 'fract_formula_mand_wf']);
const MESH_HDR = 8;
export function meshTable(f) {
  const m = f.mesh, hdr = new Float32Array(MESH_HDR);
  if (!m || m.getFaceCount() === 0) return hdr;
  const U = m.faces.size(), V = m.vertices.size(), N = m.getFaceCount();
  const FWC = MORE_CLASSES.FaceWithColor, UVV = MORE_CLASSES.VertexWithUV;
  let hc = 0;
  for (let k = 0; k < U && !hc; k++) if (m.faces.get(k) instanceof FWC) hc = 1;
  const mapped = ((f.colorMapHolder && f.colorMapHolder.isActive()) || (f.displacementMapHolder && f.displacementMapHolder.isActive())) && m.vertices.get(0) instanceof UVV;
  hdr[0] = N; hdr[1] = U; hdr[2] = V; hdr[3] = hc;
  const len = MESH_HDR + U * (hc ? 8 : 4) + 3 * V;
  // a face naming a vertex the mesh doesn't have (sattractor3D whose orbit ran off to NaN: its vertices merged into
  // one or two) throws on the CPU, as in JWildfire; the GPU leaves such a mesh to the CPU
  let broken = false;
  for (let k = 0; k < U && !broken; k++) { const fc = m.faces.get(k); if (fc.v1 >= V || fc.v2 >= V || fc.v3 >= V || fc.v1 < 0 || fc.v2 < 0 || fc.v3 < 0) broken = true; }
  if (mapped || broken || len > MESH_MAX) { hdr[4] = mapped ? 1 : broken ? 3 : 2; return hdr; }
  const t = new Float32Array(len);
  t.set(hdr);
  const re = m.runEnd, fb = MESH_HDR + U, cb = fb + 3 * U, vb = cb + (hc ? 4 * U : 0);
  for (let k = 0; k < U; k++) {
    t[MESH_HDR + k] = re ? re[k] : k + 1;
    const fc = m.faces.get(k);
    t[fb + 3 * k] = fc.v1; t[fb + 3 * k + 1] = fc.v2; t[fb + 3 * k + 2] = fc.v3;
    if (hc && fc instanceof FWC) { t[cb + 4 * k] = fc.rgbColor ? 2 : 1; t[cb + 4 * k + 1] = fc.redColor; t[cb + 4 * k + 2] = fc.greenColor; t[cb + 4 * k + 3] = fc.blueColor; }
  }
  for (let i = 0; i < V; i++) { const v = m.vertices.get(i); t[vb + 3 * i] = v.x; t[vb + 3 * i + 1] = v.y; t[vb + 3 * i + 2] = v.z; }
  return t;
}
// metaballs3d_wf: the box (_xmin, _dx, _ymin, _dy, _zmin, _dz), the count, whether a colour map is active (its
// colour-map modes stay on the CPU then), then x y z influence per metaball
function metaballsTable(f) {
  const B = f.metaballs || [], n = B.length, t = new Float32Array(8 + 4 * n);
  t.set([f._xmin, f._dx, f._ymin, f._dy, f._zmin, f._dz, n, f.colorMapHolder && f.colorMapHolder.isActive() ? 1 : 0]);
  for (let i = 0; i < n; i++) { const b = B[i]; t[8 + 4 * i] = b.x; t[9 + 4 * i] = b.y; t[10 + 4 * i] = b.z; t[11 + 4 * i] = b.influence; }
  return t;
}
// dla3d_wf: the cluster its init() grows: N, whether node / junction meshes are loaded (then it stays on the CPU),
// then x y z relDepth parent-index (-1: the root) per point
function dla3dTable(f) {
  const P = f._points, n = P ? P.size() : 0, t = new Float32Array(2 + 5 * n);
  const meshes = (f.nodeMesh && f.nodeMesh.getFaceCount() > 0) || (f.junctMesh && f.junctMesh.getFaceCount() > 0);
  t[0] = n; t[1] = meshes ? 1 : 0;
  const idx = new Map();
  for (let i = 0; i < n; i++) idx.set(P.get(i), i);
  for (let i = 0; i < n; i++) {
    const q = P.get(i), b = 2 + 5 * i;
    t[b] = q.x; t[b + 1] = q.y; t[b + 2] = q.z; t[b + 3] = q.relDepth;
    t[b + 4] = q.parent ? (idx.has(q.parent) ? idx.get(q.parent) : -2) : -1;
  }
  return t;
}
// brush_stroke_wf / post_brush_stroke_wf: the brush points of each generation (AbstractBrushStrokeWFFunc's
// _pointsMap, 0..variation_batch_size), and the six grid-noise linear forms as exact pieces. Each noise is
// discretNoise(FTOI(s * (gridPosX + c * gridPosY))) of the grid cell (k, m) = (gridPosX, gridPosY) / grid_size:
// a * k + b * m with a, b split into six 9-bit pieces, so that the GPU's float products with the cell numbers are
// exact and FTOI (an integer hash input) comes out as JWildfire's double arithmetic gives it. Layout: [0] B,
// [1] points too many (CPU), [2..73] the forms (a pieces 6, b pieces 6 each), [74..] start, count per generation,
// then x y per point
export const BRUSH_MAX = 1 << 23;
const BRUSH_FORMS = (() => {
  const S1 = 32768.0 * 0.666, SX = 32768.0, SY = SX * 0.42 + Math.PI;
  // [scale, coefficient of gridPosX, coefficient of gridPosY]
  return [[S1, 1, 1235.767], [SY, 17.85263, 1], [SX, 1, -73.547321], [SY, 31.67891, 1], [SX, 1, -17.236612], [SY, 76.32561, 1]];
})();
function pieces9(v) {
  const out = [];
  let r = v;
  for (let i = 0; i < 6; i++) {
    if (r === 0 || !isFinite(r)) { out.push(0); continue; }
    const e = Math.floor(Math.log2(Math.abs(r))) - 8;
    const c = Math.trunc(r / 2 ** e) * 2 ** e;
    out.push(c); r -= c;
  }
  return out;
}
function brushTable(f) {
  const B = Math.max(0, f.variation_batch_size | 0), m = f._pointsMap;
  const gens = [];
  let n = 0;
  for (let g = 0; g <= B; g++) { const l = m ? m.get(g) : null; const c = l ? l.size() : 0; gens.push([l, c]); n += c; }
  const H = 74 + 2 * (B + 1), len = H + 2 * n;
  if (len > BRUSH_MAX) { const t = new Float32Array(2); t[0] = B; t[1] = 1; return t; }
  const t = new Float32Array(len);
  t[0] = B;
  const g = f.grid_size;
  BRUSH_FORMS.forEach(([sc, cx, cy], i) => { t.set(pieces9(sc * cx * g), 2 + 12 * i); t.set(pieces9(sc * cy * g), 8 + 12 * i); });
  let at = H;
  gens.forEach(([l, c], gi) => {
    t[74 + 2 * gi] = at; t[75 + 2 * gi] = c;
    for (let i = 0; i < c; i++) { const q = l.get(i); t[at++] = q.x; t[at++] = q.y; }
  });
  return t;
}
// the picture variations (colormap_wf, post_colormap_wf, displacemap_wf, post_displacemap_wf, post_bumpmap_wf,
// plane_wf): the picture the CPU instance reads, as [width, height, ok (a SimpleImage: 1; an HDR picture, which
// stays on the CPU, or none: 0), 0], then per pixel its RGB as one number (R * 65536 + G * 256 + B, exact in a
// float) and its alpha. Pictures over IMAGE_MAX numbers stay on the CPU (ok = 0, no pixels)
export const IMAGE_MAX = 1 << 23;
function imageBlock(img, w, h) {
  const ok = img && img.pixels && img.imageWidth === w && img.imageHeight === h && w > 0 && h > 0 && 4 + 2 * w * h <= IMAGE_MAX;
  const t = new Float32Array(4 + (ok ? 2 * w * h : 0));
  t[0] = w; t[1] = h; t[2] = ok ? 1 : 0;
  if (ok) {
    const px = img.pixels;
    for (let i = 0; i < w * h; i++) { const v = px[i]; t[4 + 2 * i] = v & 0xFFFFFF; t[5 + 2 * i] = (v >>> 24) & 255; }
  }
  return t;
}
function imageTable(f) {
  const img = f.colorMap || f.bumpMap;
  return imageBlock(img, img ? img.imageWidth : 0, img ? img.imageHeight : 0);
}
// plane_wf: [colour-map block offset, displacement-map block offset, colour map active, displacement map active],
// then the two blocks (a holder without a picture: a 0 x 0 block)
function planeTable(f) {
  const C = f.colorMapHolder, D = f.displacementMapHolder;
  const cb = imageBlock(C.colorMap, C.colorMapWidth | 0, C.colorMapHeight | 0);
  const db = imageBlock(D.displacementMap, D.displacementMapWidth | 0, D.displacementMapHeight | 0);
  const t = new Float32Array(4 + cb.length + db.length);
  // a holder with a picture the GPU can't take (HDR, too large): -1, the flame stays on the CPU
  t[0] = 4; t[1] = 4 + cb.length; t[2] = C.colorMap && !cb[2] ? -1 : C.isActive() ? 1 : 0; t[3] = D.displacementMap && !db[2] ? -1 : D.isActive() ? 1 : 0;
  t.set(cb, 4); t.set(db, 4 + cb.length);
  return t;
}
// fract_formula_julia_wf / fract_formula_mand_wf: the formula as prepare_formula() leaves it (AbstractFractFormulaWFFunc:
// postfix, one character each, numbers in digits), which the GPU code runs as perform_formula() does. [0] length,
// [1] 1 if its stack stays within JWildfire's 20 complex numbers and never runs short (else the CPU: the Java would
// throw), then the characters
function formulaTable(f) {
  const form = f.form || [];
  let n = 0;
  while (n < form.length && form[n] !== 0) n++;
  // the stack depth, as perform_formula walks it
  let d = 0, ok = true, max = 0;
  const isNum = (c) => c === 46 || (c >= 48 && c <= 57);
  for (let i = 0; i < n && ok;) {
    let num = false;
    while (i < n && isNum(form[i])) { num = true; i++; }
    if (num) d++;
    const c = i < n ? form[i] : 0; i++;
    const ch = String.fromCharCode(c);
    if ('zcinxyab'.includes(ch) && c !== 0) d++;
    else if ('+-*/^'.includes(ch) && c !== 0) { if (d < 2) ok = false; d--; }
    else if (c === 0xb2 || c === 0xb3) { if (d < 1) ok = false; }
    max = Math.max(max, d);
  }
  if (d < 1 || max > 20) ok = false;
  const t = new Float32Array(2 + n);
  t[0] = n; t[1] = ok ? 1 : 0;
  for (let i = 0; i < n; i++) t[2 + i] = form[i];
  return t;
}
export const TURTLE_MAX = 1 << 20; // floats: larger curves render on the CPU (glslgen.js CPU_ONLY_WHEN)
export const GPU_TABLES = {
  // crackle: its cell-centre cache (21 x 21 cells around the origin, x y; what init() computes), then JWildfire's
  // simplex-noise tables (NoiseTools p, 2050 ints, and grad3, 1024 x 3) for the cells outside the cache
  crackle(f) {
    const N = MORE_CLASSES.NoiseTools;
    const t = new Float32Array(882 + N.p.length + N.grad3.length * 3);
    for (let x = 0; x < 21; x++) for (let y = 0; y < 21; y++) { t[(x * 21 + y) * 2] = f.C[x][y][0]; t[(x * 21 + y) * 2 + 1] = f.C[x][y][1]; }
    t.set(N.p, 882);
    for (let i = 0; i < N.grad3.length; i++) for (let k = 0; k < 3; k++) t[882 + N.p.length + i * 3 + k] = N.grad3[i][k];
    return t;
  },
  dc_crackle_wf(f) { return GPU_TABLES.crackle(f); },
  // the cut_* variations whose GPU code leaves out the Java's seed offset
  cut_bricks(f) { return cutOffset(f); },
  koch_js: turtlePoints, hilbert_js: turtlePoints, dragon_js: turtlePoints, gosperisland_js: turtlePoints, htree_js: turtlePoints, tree_js: turtlePoints, rsquares_js: turtlePoints,
  hopalong: orbitPoints, macmillan: orbitPoints, threeply: orbitPoints,
  dla_wf(f) { return pointList(f, false); },
  obj_mesh_wf: meshTable, obj_mesh_primitive_wf: meshTable, terrain3D: meshTable, lsystem3D_js: meshTable, knots3D: meshTable, sattractor3D: meshTable,
  metaballs3d_wf: metaballsTable, dla3d_wf: dla3dTable,
  brush_stroke_wf: brushTable, post_brush_stroke_wf: brushTable,
  colormap_wf: imageTable, post_colormap_wf: imageTable, displacemap_wf: imageTable, post_displacemap_wf: imageTable, post_bumpmap_wf: imageTable,
  plane_wf: planeTable,
  fract_formula_julia_wf: formulaTable, fract_formula_mand_wf: formulaTable,
  // mobius3D_with_inverse: the matrix a b c d and its inverse (quaternions n0..n3)
  mobius3D_with_inverse(f) { const t = []; for (const m of [f.mobius, f.mobius_inverse]) for (const q of m) t.push(q.n0, q.n1, q.n2, q.n3); return Float32Array.from(t); },
  // brownian_js: its path's moveTo / lineTo list (N, x..., y..., code...)
  brownian_js(f) {
    const A = f.canvas.xyPoints, n = A.size(), t = new Float32Array(1 + 3 * n);
    t[0] = n;
    for (let i = 0; i < n; i++) { const p = A.get(i); t[1 + i] = p.x; t[1 + n + i] = p.y; t[1 + 2 * n + i] = p.code; }
    return t;
  },
  // neuron3D: its Perlin permutation (p, 512 ints)
  neuron3D(f) { return Float32Array.from(f.perlin.p); },
  // dc_triTile: init()'s start triangle (type col x1 y1 x2 y2 x3 y3) and alfa
  dc_triTile(f) { const o = f.orig; return Float32Array.from([o.type, o.col, o.x1, o.y1, o.x2, o.y2, o.x3, o.y3, f.alfa]); },
  // the DrawFunc variations: their primitives (see drawPrimitives)
  curliecue(f) { return drawPrimitives(f, [f.scale, 0, 0]); },
  gpattern(f) { return drawPrimitives(f, [0, 0, 0]); },
  nsudoku(f) { return drawPrimitives(f, [0, 0, 0]); },
  taprats(f) { return drawPrimitives(f, [0, 0, 0]); },
  // gumowski_mira: m and a, as its setParameter leaves them
  gumowski_mira(f) { return Float32Array.from([f.m, f.a]); },
  mandala(f) { return drawPrimitives(f, [f.size, Math.trunc(f.width / 2), f.colorid]); },
  szubieta(f) { return drawPrimitives(f, [0, 0, 0]); },
  sunflower(f) { return drawPrimitives(f, [0, 0, 0]); },
  // maurer_lines: init()'s derived values, the filters (mode measure operator low high each) and the five sorted
  // samples of 1000 lines (line lengths, line angles, point angles, speeds, thetas) the percentile thresholds read
  maurer_lines(f) {
    const n = (v) => { v = Number(v); return v === v ? v : 0; };
    const fc = Math.max(0, Math.min(f.filter_count | 0, f.filters ? f.filters.size() : 0));
    const sb = 16 + 5 * fc;
    const out = new Float32Array(sb + 5000);
    out.set([f.theta_step_radians, f.initial_theta_radians, f.cycles, f.coset_step_size, f.cycles_to_close_polyline, f.coset_gcd, f.coset_z, f.cycles_to_close_curve, f.meta_steps, f.line_thickness, f.point_thickness, f.curve_thickness, fc, sb].map(n));
    for (let i = 0; i < fc; i++) { const q = f.filters.get(i); out.set([q.mode, q.measure, q.operator, q.low_thresh, q.high_thresh].map(n), 16 + 5 * i); }
    [f.sampled_line_lengths, f.sampled_line_angles, f.sampled_point_angles, f.sampled_speeds, f.sampled_thetas].forEach((a, k) => { for (let i = 0; i < 1000; i++) out[sb + 1000 * k + i] = n(a[i]); });
    return out;
  },
  // pre_stabilize: the n points init() draws with java.util.Random(seed): n, x..., y..., colour...
  pre_stabilize(f) { const n = f.x.length; const t = new Float32Array(1 + 3 * n); t[0] = n; t.set(f.x, 1); t.set(f.y, 1 + n); t.set(f.c, 1 + 2 * n); return t; },
  // scrambly: the cell matrix init() scrambles (L, cell, half size, 1 / cell, then L * L cell indices)
  scrambly(f) { const L = f._current_l, n = L * L; const t = new Float32Array(4 + n); t.set([L, f._cella, f._mzcella, f._cellainv]); for (let i = 0; i < n; i++) t[4 + i] = f._mx_rd[i]; return t; },
  // mandala2: the map initOnce() draws, as each pixel's colour: W, H, 1 when the colours are direct (color id 1..3:
  // R * 65536 + G * 256 + B) or 0 (the hue, as transform takes it), then pixel (x, y) at 3 + x * H + y
  mandala2(f) {
    if (!f.step_counts) { try { f.initOnce(CTX, null, XF, 1); } catch (e) { } }
    const sc = f.step_counts;
    if (!sc) return Float32Array.from([0, 0, 0]);
    const W = sc.length, H = W ? sc[0].length : 0, rgb = f.colorid >= 1 && f.colorid <= 3;
    const t = new Float32Array(3 + W * H);
    t.set([W, H, rgb ? 1 : 0]);
    const hsb = new Float32Array(3), cache = new Map();
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      const k = sc[x][y];
      let v = cache.get(k);
      if (v === undefined) {
        const c = f.colors[k];
        v = rgb ? c.getRed() * 65536 + c.getGreen() * 256 + c.getBlue() : RGBtoHSB(c.getRed(), c.getGreen(), c.getBlue(), hsb)[0];
        cache.set(k, v);
      }
      t[3 + x * H + y] = v;
    }
    return t;
  },
  // pointgrid_wf / pointgrid3d_wf: each cell's distortion, which transform draws from a generator re-seeded from the
  // cell's indices (so fixed per cell): [X, Y, dist x (x * Y + y)..., dist y (x * Y + y)...] / [X, Y, Z, dist x
  // (x * Z + z)..., dist y (y * X + x)..., dist z (z * Y + y)...]
  pointgrid_wf(f) {
    const X = f.xcount | 0, Y = f.ycount | 0, on = f.distortion > 0 && X > 0 && Y > 0;
    const t = new Float32Array(2 + (on ? 2 * X * Y : 0));
    t[0] = X; t[1] = Y;
    if (on) {
      const g = f._shapeRandGen, d = (s) => { g.randomize(BigInt(s | 0)); return (0.5 - g.random$()) * f.distortion; };
      for (let x = 0; x < X; x++) for (let y = 0; y < Y; y++) {
        t[2 + x * Y + y] = d(Math.imul((f.seed + 1563) | 0, x) + y);
        t[2 + X * Y + x * Y + y] = d(Math.imul((f.seed + 6715) | 0, y) + x);
      }
    }
    return t;
  },
  pointgrid3d_wf(f) {
    const X = f.xcount | 0, Y = f.ycount | 0, Z = f.zcount | 0, on = f.distortion > 0 && X > 0 && Y > 0 && Z > 0;
    const t = new Float32Array(3 + (on ? X * Z + Y * X + Z * Y : 0));
    t[0] = X; t[1] = Y; t[2] = Z;
    if (on) {
      const g = f._shapeRandGen, d = (s) => { g.randomize(BigInt(s | 0)); return (0.5 - g.random$()) * f.distortion; };
      for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) t[3 + x * Z + z] = d(Math.imul((f.seed + 1563) | 0, x) + z);
      for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) t[3 + X * Z + y * X + x] = d(Math.imul((f.seed + 6715) | 0, y) + x);
      for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) t[3 + X * Z + Y * X + z * Y + y] = d(Math.imul((f.seed + 4761) | 0, z) + y);
    }
    return t;
  },
  // rhodonea: k and the cycles init() works out (BigInteger gcd)
  rhodonea(f) { return Float32Array.from([f.k, f.cycles, f.cycles_to_close].map(Number)); },
  // klein_group: its four Möbius matrices (a, inverse a, b, inverse b; init() builds them from the recipe), each as
  // a b c d complex (re, im)
  klein_group(f) { const out = []; for (const m of f.all_matrices) for (const c of m) out.push(c.re(), c.im()); return Float32Array.from(out); },
  // camouflage: Ken Perlin's permutation (the class's static p, 512 ints)
  camouflage(f) { return Float32Array.from(f.constructor.p); },
  // nBlur: init()'s derived values
  nBlur(f) { return Float32Array.from([f._midAngle, f._angStripes, f._angStart, f._tan90_m_2, f._sina, f._cosa, f._hasStripes ? 1 : 0, f._negStripes ? 1 : 0, f._speedCalc1, f._speedCalc2, f._maxStripes, f._arc_tan1, f._arc_tan2, f._nb_ratioComplement, f.numEdges, f.exactCalc, f.ratioHole, f.ratioStripes].map(Number)); },
  // arctruchet: N, each tile's quarter turns
  arctruchet(f) { const a = f.tiltArray; const t = new Float32Array(1 + a.length); t[0] = a.length; t.set(a, 1); return t; },
  // triantruchet: the four blocks' quarter turns (from the "string" resource when seed is 0, as transform does), tile size
  triantruchet(f) {
    let n = [f.n1, f.n2, f.n3, f.n4];
    if (f.seed === 0) { try { const s = String(f.string); const m = [0, 1, 2, 3].map(k => parseInt(s.substring(k, k + 1), 10)); if (m.every(v => Number.isInteger(v))) n = m; } catch (e) { } }
    return Float32Array.from([...n, Math.fround(f.tileSize)]);
  },
  // natural_foam: its bubbles (built on the first transform; N, then x y z radius each)
  natural_foam(f) {
    if (!f.bubbles || f.density !== f.lastDensity || f.seed !== f.lastSeed || f.spread !== f.lastSpread) f.initializeBubbles();
    const n = f.bubbles.length, t = new Float32Array(1 + 4 * n);
    t[0] = n;
    f.bubbles.forEach((b, j) => { t[1 + 4 * j] = b.x; t[2 + 4 * j] = b.y; t[3 + 4 * j] = b.z; t[4 + 4 * j] = b.radius; });
    return t;
  },
  snowflake_wf(f) { return pointList(f, true); },
  cut_fun(f) { return cutOffset(f); },
  cut_spots(f) { return cutOffset(f); },
  dc_cracklep_wf(f) { return GPU_TABLES.crackle(f); },
  // dc_perlin: the noise tables, laid out as crackle's (its noise reads them at the same offsets)
  dc_perlin(f) { return GPU_TABLES.crackle({ C: Array.from({ length: 21 }, () => Array.from({ length: 21 }, () => [0, 0])) }); },
  // header (64): rot, m, mi, u, ui (9 each), nOps, nRep, idRep, ref x y z, na nb nc la lb lc, mode;
  // then per operation W (9), w (3), its representative; then per representative A (9), b (3)
  space_group(f) {
    const t = [...f._rot, ...f._m, ...f._mi, ...f._u, ...f._ui, f._ops.length, f._nRep, f._idRep, f._rx, f._ry, f._rz, f._na, f._nb, f._nc, f._la, f._lb, f._lc, f._mode];
    while (t.length < 64) t.push(0);
    f._ops.forEach((o, i) => { for (let k = 0; k < 12; k++) t.push(o[k]); t.push(f._opClass[i]); });
    for (let j = 0; j < f._nRep; j++) t.push(...f._repA[j], ...f._repB[j]);
    return Float32Array.from(t);
  },
  // header (32): n, nProto, nClasses, nActive, cosR, sinR, curve amplitude, grid x0 y0 cell nx ny, offsets of
  // the prototile directory, tiles, active list, fill weights, per-prototile active lists, grid starts, grid
  // indices, total fill weight. Prototile directory: polygon offset, vertices, triangles offset, triangles,
  // cumulative areas offset (6 each). Tile (21 each): prototile, m (6), mi (6), class, reflected, orientation,
  // random, supertile colour, centre x y, active.
  aperiodic_tiles(f) {
    const p = f._p;
    if (!p || !f._active || !f._active.length) return new Float32Array(32);
    const h = new Array(32).fill(0);
    const body = [];
    const at = () => 32 + body.length;
    const push = a => { for (let i = 0; i < a.length; i++) body.push(a[i]); };
    h[0] = p.n; h[1] = p.nProto; h[2] = p.nClasses; h[3] = f._active.length; h[4] = f._cosR; h[5] = f._sinR; h[6] = f._curveAmp;
    h[7] = p.gx0; h[8] = p.gy0; h[9] = p.gcell; h[10] = p.gnx; h[11] = p.gny;
    h[12] = at(); const dir = body.length; for (let q = 0; q < p.nProto; q++) body.push(0, 0, 0, 0, 0, 0);
    for (let q = 0; q < p.nProto; q++) {
      body[dir + 6 * q] = at(); body[dir + 6 * q + 1] = p.protoPoly[q].length / 2; push(p.protoPoly[q]);
      body[dir + 6 * q + 2] = at(); body[dir + 6 * q + 3] = p.protoTri[q].length / 6; push(p.protoTri[q]);
      body[dir + 6 * q + 4] = at(); push(p.protoTriCum[q]);
    }
    const sup = f.direct_color === 5;
    h[13] = at();
    for (let t = 0; t < p.n; t++) {
      body.push(p.proto[t]);
      for (let k = 0; k < 6; k++) body.push(p.m[t * 6 + k]);
      for (let k = 0; k < 6; k++) body.push(p.mi[t * 6 + k]);
      body.push(p.cls[t], p.refl[t] ? 1 : 0, p.ang[t], p.rnd[t], sup ? f.superColour(p, t) : 0, p.cx[t], p.cy[t], f._isActive[t] ? 1 : 0);
    }
    h[14] = at(); push(f._active);
    h[15] = at(); push(f._fillCum); h[19] = f._fillCum[f._fillCum.length - 1];
    h[16] = at(); const bp = body.length; for (let q = 0; q < p.nProto; q++) body.push(0, 0);
    for (let q = 0; q < p.nProto; q++) { body[bp + 2 * q] = at(); body[bp + 2 * q + 1] = f._activeByProto[q].length; push(f._activeByProto[q]); }
    h[17] = at(); push(p.gstart);
    h[18] = at(); push(p.gidx);
    const out = new Float32Array(32 + body.length);
    out.set(h); out.set(body, 32);
    return out;
  },
  // inversion: the shape's period (the rhodonea's depends on a / b, from init()), ring_rmin, ring_rmax
  inversion(f) { return Float32Array.from([f.shape ? f.shape.getPeriod() : 2 * Math.PI, f.ring_rmin, f.ring_rmax]); },
  // polyhedral_sphere (groups 0-15, projections 0-4; projection 5 stays on the CPU). Header (160): see PS_HEADER in
  // tools/gpu_manual/polyhedral_sphere.cu; then the group elements (9 each), odd flags, rotation indices, orbit
  // g^T U (3 each), chiral keys, facet planes (3 each), edge normals (3 each), at the offsets in 128..133
  polyhedral_sphere(f) {
    const h = new Array(160).fill(0);
    const size = f._size || 0, b = (x) => x ? 1 : 0;
    const m9 = (a) => a ? Array.from(a) : [1, 0, 0, 0, 1, 0, 0, 0, 1], v3 = (a) => a ? Array.from(a) : [0, 0, 0];
    const head = [size, f._rotSize || 0, f._foldMode, f._foldIter, f._nx, f._ny, f._nz, f._wedge, f._ux, f._uy, f._uz,
      f._maxDist, f._faceDist, f._shellCube, f._liftChart, f._liftR, b(f._facetClosed), b(f._boostOn), f._bScale, f._bTwC, f._bTwS,
      f._bTiltC, f._bTiltS, b(f._parentAxial), b(f._sideN), f._edgeNormals ? f._edgeNormals.length : 0, b(f._edgeAbs),
      f._planes ? f._planes.length : 0, b(f._rotKey), f._dUA, f._dUB, f._dUC, f._aUA, f._aUB, f._aUC,
      ...m9(f._orient), ...m9(f._view), ...v3(f._vA), ...v3(f._vB), ...v3(f._vC), ...v3(f._tanE1), ...v3(f._tanE2)];
    head.forEach((x, i) => { h[i] = Number(x) || 0; });
    if (f._sideN) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { h[68 + 3 * i + k] = f._sideN[i][k]; h[77 + 3 * i + k] = f._sideE1[i][k]; h[86 + 3 * i + k] = f._sideE2[i][k]; }
    if (f._sideOn) for (let i = 0; i < 3; i++) h[95 + i] = b(f._sideOn[i]);
    [f._tgGeom, f._tgSinA, f._tgCosA, f._tgBx, f._tgCx, f._tgCy, f._tgOx, f._tgOy, f._tgR2, f._tgR, f._tgNx, f._tgNy, f._tgUx, f._tgUy,
      f._tgMaxDist, f._tgBoostX, f._tgBoostY, f._tgRotC, f._tgRotS, f._tgSA, f._tgSB, f._tgSC, f._tgDA, f._tgDB, f._tgDC,
      b(f._edgeAB), b(f._edgeAC), b(f._edgeBC), b(f._elems)].forEach((x, i) => { h[98 + i] = Number(x) || 0; });
    // the Java's double values that the tiles' colour hash depends on, as float pairs (hi, lo), at 136..155: cos 2a,
    // sin 2a, the third mirror's centre (2) and radius squared, B x, its normal (2), the Wythoff point (2)
    if (f.group === 14) {
      const ca = f._tgCosA, sa = f._tgSinA;
      [ca * ca - sa * sa, 2.0 * sa * ca, f._tgOx, f._tgOy, f._tgR2, f._tgBx, f._tgNx, f._tgNy, f._tgUx, f._tgUy].forEach((v, i) => {
        v = Number(v) || 0; const hi = Math.fround(v); h[136 + 2 * i] = hi; h[137 + 2 * i] = Math.fround(v - hi);
      });
    }
    // 127: a fold by nearest orbit point where the Wythoff point is fixed by more than the identity (it lies on a
    // mirror, say): orbit points repeat, and the CPU's pick between equally near images comes down to rounding
    if (f.group !== 14 && f._foldMode === 2 && f._orbitT) {
      const o = f._orbitT;
      outer: for (let i = 0; i < size; i++) for (let j = 0; j < i; j++) if (Math.abs(o[i][0] - o[j][0]) + Math.abs(o[i][1] - o[j][1]) + Math.abs(o[i][2] - o[j][2]) < 1e-9) { h[127] = 1; break outer; }
    }
    const body = [], at = () => 160 + body.length;
    if (f.group !== 14 && f._elems) {
      for (let k = 0; k < size; k++) body.push(...f._elems[k]);
      h[128] = at(); for (let k = 0; k < size; k++) body.push(b(f._odd[k]));
      h[129] = at(); for (let k = 0; k < f._rotSize; k++) body.push(f._rotIdx[k]);
      h[130] = at(); for (let k = 0; k < size; k++) body.push(...f._orbitT[k]);
      h[131] = at(); if (f._rotKey) for (let k = 0; k < size; k++) body.push(f._rotKey[k]);
      h[132] = at(); if (f._planes) for (const p of f._planes) body.push(...p);
      h[133] = at(); if (f._edgeNormals) for (const n of f._edgeNormals) body.push(...n);
    }
    const out = new Float32Array(160 + body.length);
    out.set(h); out.set(body, 160);
    return out;
  },
  // ifs_tile. Maps are stored as 3x4 rows (x' = M x + t, unused rows zero). Header (32): valid, D, nSets, shown
  // set, scale, cosR, sinR, centre (3), subtiles, offsets of the set directory, subtiles, iterate directory,
  // boundary nodes. Set (8): pieces, pieces offset, centre (3), radius, boundary-node list offset, length.
  // Piece (16): target, cumulative weight, scale, map (12). Subtile (15): map (12), cumulative area, type,
  // colour. Iterate list per set: count, offset; entries (4): cumulative weight, set, piece, colour.
  // Boundary node (6): edges, edges offset, point (3), -; edge (3): cumulative weight, piece (global, -1 =
  // identity), child.
  ifs_tile(f) {
    const t = f._t;
    if (!t) return new Float32Array(32);
    const D = t.D;
    const rows = (m) => {
      const r = new Array(12).fill(0);
      for (let i = 0; i < D; i++) { for (let k = 0; k < D; k++) r[4 * i + k] = m[i * D + k]; r[4 * i + 3] = m[D * D + i]; }
      return r;
    };
    const h = new Array(32).fill(0);
    const body = [];
    const at = () => 32 + body.length;
    h[0] = 1; h[1] = D; h[2] = t.nSets; h[3] = f._set; h[4] = f._scale; h[5] = f._cosR; h[6] = f._sinR;
    for (let k = 0; k < D; k++) h[7 + k] = f._cen[k];
    h[10] = f._nt;
    // sets and their pieces
    h[11] = at(); const sd = body.length; for (let i = 0; i < t.nSets; i++) body.push(0, 0, 0, 0, 0, 0, 0, 0);
    const pieceIndex = [];
    let pieces = 0;
    for (let i = 0; i < t.nSets; i++) {
      const o = sd + 8 * i;
      body[o] = t.target[i].length; body[o + 1] = at();
      for (let k = 0; k < D; k++) body[o + 2 + k] = t.cen[i][k];
      body[o + 5] = t.rad[i];
      pieceIndex[i] = [];
      for (let a = 0; a < t.target[i].length; a++) { pieceIndex[i][a] = at(); pieces++; body.push(t.target[i][a], t.pieceCum[i][a], t.pieceScale[i][a], ...rows(t.map[i][a]), 0); }
    }
    // subtiles (fill / map)
    h[12] = at();
    for (let s = 0; s < f._nt; s++) body.push(...rows(f._sub[s]), f._acum[s], f._atype[s], f._acol[s]);
    // iterate mode: per current set, the pieces that take its points, with their colours
    h[13] = at(); const idir = body.length; for (let c = 0; c < t.nSets; c++) body.push(0, 0);
    const dc = f.direct_color;
    for (let c = 0; c < t.nSets; c++) {
      body[idir + 2 * c] = f._iterCum[c].length; body[idir + 2 * c + 1] = at();
      for (let k = 0; k < f._iterCum[c].length; k++) {
        const i = f._iterSet[c][k], a = f._iterPiece[c][k];
        const col = dc === 1 ? (i + 0.5) / t.nSets : (dc === 2 || dc === 9) ? (a + 0.5) / t.target[i].length : dc === 3 ? IfsTileFunc.orientation(D, t.map[i][a]) : dc === 10 ? t.pieceScale[i][a] : IfsTileFunc.hash01(BigInt(i * 1024 + a));
        body.push(f._iterCum[c][k], i, a, col);
      }
    }
    // boundary graph (fill mode's edges)
    if (t.bBySet && t.bn > 0) {
      h[14] = at(); const nd = body.length; for (let b = 0; b < t.bn; b++) body.push(0, 0, 0, 0, 0, 0);
      for (let b = 0; b < t.bn; b++) {
        body[nd + 6 * b] = t.bCum[b].length; body[nd + 6 * b + 1] = at();
        for (let k = 0; k < D; k++) body[nd + 6 * b + 2 + k] = f._b[b][k];
        for (let e = 0; e < t.bCum[b].length; e++) {
          const mp = t.bMap[b][e];
          body.push(t.bCum[b][e], mp >= 0 ? pieceIndex[mp >> 10][mp & 1023] : -1, t.bChild[b][e]);
        }
      }
      for (let i = 0; i < t.nSets; i++) { body[sd + 8 * i + 6] = at(); body[sd + 8 * i + 7] = t.bBySet[i].length; for (const b of t.bBySet[i]) body.push(b); }
      h[15] = 1;
    }
    const out = new Float32Array(32 + body.length);
    out.set(h); out.set(body, 32);
    return out;
  },
};

// the table of model variation v (name resolved); cached, since the parameter texture is repacked on every edit
const cache = new Map();
export function tableFor(name, v, fields) {
  const key = name + '|' + JSON.stringify(v.params || {}) + '|' + JSON.stringify(v.res || {})
    + (INIT_ONCE.has(name) ? '|' + meshGeneration() + '|' + imageGeneration() : '');
  if (cache.has(key)) return cache.get(key);
  const t = instanceTable(name, v.params, v.res, undefined, fields);
  cache.set(key, t);
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  return t;
}
// fields: a j2gpu variation's "seeded" fields (values its init() / setParameter() draws from a java.util.Random,
// tools/j2gpu.mjs): the table is their values on the CPU instance, in that order
export function instanceTable(name, params, res, inst, fields) {
  const f = inst || createVariation(name);
  if (!inst) {
    applyResources(f, res);
    for (let p = 0; p < 2; p++) for (const [pn, pv] of Object.entries(params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  }
  // the mesh variations build their mesh in initOnce (terrain3D, dla3d_wf's cluster), as the renderer calls it first
  if (INIT_ONCE.has(name)) f.initOnce(CTX, null, XF, 1);
  f.init(CTX, null, XF, 1);
  if (fields && !GPU_TABLES[name]) return Float32Array.from(fields.map(k => Number(f[k]) || 0));
  return GPU_TABLES[name](f);
}
