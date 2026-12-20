// makecases.mjs — writes the parameter sets CaseRun.java runs Brad's variations on (tools/jwf_extra):
//   node makecases.mjs cases.txt
// Each line: Class TAB name=value;... TAB resource=hex;...  Systematic sweeps over the modes plus seeded random mixes.
import fs from 'fs';
let s = 12345;
const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const hex = t => Buffer.from(t, 'utf8').toString('hex');
const L = [];
const add = (cls, p, res) => L.push([cls, Object.entries(p).map(([k, v]) => k + '=' + v).join(';'), res ? Object.entries(res).map(([k, v]) => k + '=' + hex(v)).join(';') : ''].join('\t'));
// random mix: each listed parameter takes one of its values
const mix = (cls, n, space, fixed = {}) => { for (let i = 0; i < n; i++) { const p = {}; for (const [k, vs] of Object.entries(space)) if (rnd() < 0.7) p[k] = pick(vs); add(cls, { ...p, ...fixed }); } };

// friezeGroups: every group in every mode
for (let g = 1; g <= 7; g++) for (let m = 0; m <= 2; m++) add('FriezeGroupsFunc', { group: g, mode: m, period: pick([0.7, 1, 1.6]), cells: pick([1, 3, 9]) });

// inversion3D
for (let sh = 0; sh <= 7; sh++) for (const cm of [0, 1, 4, 5, 6, 7]) add('Inversion3DFunc', { shape: sh, color_measure: cm, a: sh === 3 ? pick([4, 6, 8, 12, 20]) : 1.3, b: 0.8, c: sh === 4 ? 0.3 : 1.1, d: 2, e: 0.7, f: 1.5, m2: 3, truncate: pick([0, 0.5, 1, 1.4]), rotation: 0.2, tilt_x: 0.1, tilt_y: -0.15, color_gradient: pick([1, 2]), color_low_threshold: 0.1, color_high_threshold: 1.7 });
mix('Inversion3DFunc', 40, {
  scale: [0.5, 1, 1.7], rotation: [0, 0.3, -0.7], tilt_x: [0, 0.25], tilt_y: [0, -0.4], center_x: [0, 0.3], center_y: [0, -0.2], center_z: [0, 0.15],
  shape: [0, 1, 2, 3, 4, 5, 6, 7], shape2: [0, 1, 3, 5, 6, 7], morph: [0, 0, 0.4, 1], imode: [0, 1, 2], hide_uninverted: [0, 1],
  a: [0.6, 1, 1.8, 4, 6, 8, 12, 20, 5], b: [0.5, 1, 2, 3], c: [0.4, 1, 1.5, -0.3, 5], d: [0.3, 1, 2, 4], e: [0.2, 1, 2.5], f: [0.5, 1, 3], m2: [0, 2, 5], truncate: [0, 0.3, 1, 1.5],
  ring_mode: [0, 1, 2], ring_scale: [0.5, 1, 1.8], pnorm_point: [2, 1, 3.5], pnorm_shape: [2, 1.5, 4], pnorm_pmod: [1, 0.5, 1.7], pnorm_smod: [1, 0.4, 2.5],
  draw_shape: [0, 0, 0.3], shape_thickness: [0, 5], passthrough: [0, 0, 0.2], color_measure: [0, 1, 2, 3, 4, 5, 6, 7], color_gradient: [1, 2], color_low_threshold: [0, 0.3], color_high_threshold: [1, 2.5],
});

// kleinian3D
for (let a = 0; a <= 8; a++) for (const mir of [0, 1, 2]) add('Kleinian3DFunc', { space: 0, arrangement: a, mirrors: mir, n: 7, poles: a === 7 ? 0.9 : 0, height: 1.2, color_mode: pick([1, 2]), mode: pick([0, 1]) });
for (let lat = 0; lat <= 2; lat++) for (const fm of [0, 1, 2, 3, 4]) add('Kleinian3DFunc', { space: 1, lattice: lat, fill: 0.3, fill_mode: fm, show_seeds: 1, translate: pick([0, 0.5]), tiles: pick([2, 5]), radius: pick([0.8, 1]), inner: pick([0, 1]), inner_radius: 0.8, screw: pick([0, 0.5]) });
for (const fm of [0, 1, 2, 3, 4]) for (const a of [0, 2, 4, 7, 8]) add('Kleinian3DFunc', { space: 0, arrangement: a, mirrors: pick([0, 2]), fill: 0.4, fill_mode: fm, fill_size: 0.7, show_seeds: pick([0, 1]), inner: pick([0, 1]), outer: pick([0, 0.5]), n: 6 });
mix('Kleinian3DFunc', 50, {
  space: [0, 0, 1], arrangement: [0, 1, 2, 3, 4, 5, 6, 7, 8], n: [3, 5, 9, 16], height: [1, 0.7, 1.4], poles: [0, 0.8], scale: [1, 0.6, 1.5], radius: [1, 0.9, 1.05],
  alternate: [1, 0.7, 1.3], rotation: [0, 0.3], tilt: [0, -0.2], stretch: [1, 0.7, 1.4], mirrors: [0, 1, 2], inner: [0, 1, 0.5], inner_radius: [1, 0.8], outer: [0, 0.4], outer_radius: [1, 1.3],
  squareness: [1, 0.6, 2, 2.6], align: [0, 1], screw: [0, 0.6], screw_scale: [1.5, 1.2], screw_angle: [0.25, -0.1], screw_tilt: [0, 0.3], screw_turn: [0, 0.5], lattice: [0, 1, 2], period: [1, 0.7],
  translate: [0, 0.4], tiles: [5, 3], mode: [0, 1], fill: [0, 0.2], fill_mode: [0, 1, 2, 3, 4], fill_size: [1, 0.5], show_seeds: [0, 1], cutaway: [0, 1, 2, 3], cut_offset: [0, 0.2], color_mode: [0, 1, 2], color_speed: [0.5, 0.2],
});

// polyhedral_sphere: every group, projection and colour mode, then mixes
for (let g = 0; g <= 15; g++) for (const pr of [0, 4]) add('PolyhedralSphereFunc', { group: g, projection: pr, order: pick([3, 5, 7]), tri_q: 4, tri_r: 3, direct_color: pick([1, 2, 3, 6, 9]), wythoff_a: pick([1, 0, 0.5]), wythoff_b: 1, wythoff_c: pick([1, 0]) });
for (let dc = 0; dc <= 13; dc++) add('PolyhedralSphereFunc', { group: pick([0, 2, 3, 9, 14]), direct_color: dc, projection: pick([0, 1, 2, 3, 4]), dc_wrap: pick([0, 1, 2, 3]), dc_scale: 1.3, dc_offset: 0.1, dc_blend: pick([1, 0.5]) });
for (let pr = 0; pr <= 5; pr++) for (const g of [1, 6, 13]) add('PolyhedralSphereFunc', { group: g, projection: pr, ortho_back: pick([0, 1]), lift: pick([0, 1]), lift_scale: pick([0, 1.5]), view_x: 20, view_y: -35, spin: pick([0, 0.4]) });
for (const tq of [3, 4, 7]) for (const tr of [2, 3]) for (const order of [3, 4, 5, 7]) add('PolyhedralSphereFunc', { group: 14, order, tri_q: tq, tri_r: tr, tri_model: pick([0, 1, 2]), tri_depth: pick([10, 40]), boost: pick([0, 0.3]), direct_color: pick([0, 11, 12]) });
mix('PolyhedralSphereFunc', 60, {
  group: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], order: [2, 3, 5, 8], radius: [1, 0.6, 2], rot_x: [0, 25], rot_y: [0, -40], rot_z: [0, 15], view_x: [0, 30], view_y: [0, 50],
  snap: [0, 0.4, 1], wythoff_a: [1, 0, 0.3], wythoff_b: [1, 0, 2], wythoff_c: [1, 0, 0.5], tiles: [0, 1, 2], spin: [0, 0.5], projection: [0, 1, 2, 3, 4, 5], direct_color: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  input_3d: [0, 1], facet: [0, 1, 0.5], relief: [0, 0.3], relief_freq: [1, 3], thickness: [0, 0.5, 1], layers: [0, 3], depth_twist: [0, 30], stellation: [0, 1, 2], edges: [0, 0.6, 1], edge_mode: [0, 1],
  boost: [0, 0.4, -0.3], boost_twist: [0, 45], boost_tilt: [0, 20], tri_q: [3, 4, 5], tri_r: [2, 3], tri_depth: [40, 8], tri_model: [0, 1, 2], dc_scale: [1, 2], dc_offset: [0, 0.3], dc_wrap: [0, 1, 2, 3], dc_blend: [1, 0.6],
  ortho_back: [0, 1], lift: [0, 1], lift_scale: [0, 1.5, 3],
});

// space_group: a spread of all 230 groups in every mode
for (let g = 1; g <= 230; g += 3) add('SpaceGroupFunc', { group: g, mode: g % 4, direct_color: g % 4, angle: pick([100, 75, 110]), b_ratio: pick([1, 1.3]), c_ratio: pick([1, 0.8]), cells_a: 2, cells_b: 2, cells_c: pick([1, 2]) });
mix('SpaceGroupFunc', 40, {
  group: [1, 2, 14, 19, 62, 136, 141, 166, 194, 221, 225, 227, 229, 230], mode: [0, 1, 2, 3], cell_a: [1, 0.7], b_ratio: [1, 1.5, 0.6], c_ratio: [1, 2], angle: [100, 60, 120], cells_a: [1, 3], cells_b: [1, 4], cells_c: [1, 2],
  ref_a: [0.13, 0], ref_b: [0.07, 0.3], ref_c: [0.03, 0.2], gap: [0, 0.2], rot_x: [0, 30], rot_y: [0, -20], rot_z: [0, 45], scale: [1, 0.5], off_x: [0, 0.2], off_y: [0, -0.1], off_z: [0, 0.3], direct_color: [0, 1, 2, 3], dc_blend: [1, 0.5],
});

// aperiodic_tiles: every tiling in every mode and colour, then mixes
for (let t = 0; t <= 4; t++) for (const m of [0, 1, 2]) for (const dc of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) if ((dc + m + t) % 3 === 0 || dc === 1) add('AperiodicTilesFunc', { tiling: t, mode: m, direct_color: dc, depth: t === 4 ? 2 : pick([2, 3]), dc_level: pick([0, 1, 2]), dc_wrap: pick([0, 1, 2, 3]) });
for (let t = 0; t <= 4; t++) for (const p of [0, 1]) add('AperiodicTilesFunc', { tiling: t, patch: p, depth: t === 1 ? 2 : 3, root: pick([0, 1, 2, 3, 5]), mode: 0, clip: pick([0, 0.5]), gap: 0.1, edges: pick([0, 0.5, 1]), curve: pick([0, 0.5, -1]), rotate: 30 });
mix('AperiodicTilesFunc', 40, {
  tiling: [0, 1, 2, 3, 4], depth: [1, 2, 3], root: [0, 1, 2, 3, 4, 8], patch: [0, 1], order: [4, 5, 7, 8], seed: [1, 7], grid_sum: [0, 0.3], mode: [0, 1, 2], size: [2, 1, 3.5], rotate: [0, 18],
  clip: [0, 0.6, 0.2], gap: [0, 0.15, -0.2], edges: [0, 0.4, 1], curve: [0, 0.7], tile_clip: [0, 1, 2], direct_color: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], dc_level: [0, 1, 3], dc_scale: [1, 1.5], dc_offset: [0, 0.2], dc_wrap: [0, 1, 2, 3], dc_blend: [1, 0.4],
});

// ifs_tile: every preset, then modes / colours, then the spec resource (ring tiles with #tile lines, a pasted .aifs)
for (let p = 1; p <= 50; p++) add('IfsTileFunc', { preset: p, seed: pick([0, 1, 2]), mode: p % 3, direct_color: p % 11, level: pick([2, 3]) });
for (const m of [0, 1, 2]) for (let dc = 0; dc <= 10; dc++) add('IfsTileFunc', { preset: pick([1, 3, 10, 11, 12, 27, 33, 35, 44]), mode: m, direct_color: dc, set: pick([-1, 0, 1]), level: pick([1, 3, 4]), gap: pick([0, 0.1]), edges: pick([0, 0.5, 1]), rotate: pick([0, 20]), dc_level: pick([1, 2]), dc_wrap: pick([0, 1, 2, 3]) });
const RING = [
  '[a.6a2]C6[x^2-3x+3]\n#tile 4 0 0 | 3 1 -1 | 5 -1 1 | 0 -2 1 | 2 1 0 | 1 2 -1 | 2 -1 0',
  '[2a]C4[x^2-2x+2]\n#tile 3 -2 1 | 2 -1 -1\n#tile 1 0 0 | 2 -1 -1\n#tile 1 0 0 | 0 -1 -2',
  '[2a]C2[x^2-x+2]\n#tile 0 0 0 | 1 -1 0',
  '[a.a3]C2[x^3+x-1]\n#tile 0 1 0 -2 | 1 0 0 1\n#tile 1 1 0 0 | 0 0 0 0\n#tile 1 0 0 0 | 1 0 0 1',
];
for (const sp of RING) for (const m of [0, 1, 2]) L.push(['IfsTileFunc', `preset=0;seed=${pick([0, 1])};mode=${m};direct_color=${pick([1, 2, 5, 9])}`, 'spec=' + hex(sp)].join('\t'));

// hopf_fibration, tpms, miura_ori, braid3D, hankin_stars (0.12.0): every mode / style / surface / tiling, then mixes
for (const m of [0, 1, 2]) for (const dc of [0, 1, 2, 3]) add('HopfFibrationFunc', { mode: m, direct_color: dc, rings: pick([1, 3, 6]), fibers: pick([5, 18, 40]), band: pick([0, 0.5, 1]), twist: pick([0, 0.4]), thickness: pick([0, 0.03]), rotate: pick([0, 0.5]), rotate2: pick([0, 1.2]), input_scale: pick([0.5, 1, 2]) });
mix('HopfFibrationFunc', 20, { mode: [0, 1, 2], rings: [1, 2, 5, 9], fibers: [1, 7, 30], band: [0, 0.3, 0.8, 1], twist: [0, 0.7, -1], thickness: [0, 0.01, 0.08], rotate: [0, 0.3, -1.2], rotate2: [0, 2], input_scale: [1, 0.3], direct_color: [0, 1, 2, 3] });
for (let s = 0; s <= 6; s++) for (const m of [0, 1]) add('TpmsFunc', { surface: s, mode: m, bounds: pick([0, 1]), direct_color: (s + m) % 5, cell: pick([0.6, 1, 1.5]), size: pick([0.8, 1.5]), level: pick([0, 0.3]), thickness: pick([0, 0.05]), steps: pick([4, 6, 10]) });
mix('TpmsFunc', 24, { surface: [0, 1, 2, 3, 4, 5, 6], mode: [0, 1], cell: [0.5, 1, 2], size: [0.5, 1, 2], bounds: [0, 1], level: [0, -0.5, 0.4], thickness: [0, 0.02, 0.1], steps: [1, 3, 6, 12], direct_color: [0, 1, 2, 3, 4] });
for (const m of [0, 1]) for (const dc of [0, 1, 2, 3]) add('MiuraOriFunc', { mode: m, direct_color: dc, fold: pick([0, 0.4, 0.8, 1]), angle: pick([45, 60, 75]), a: pick([0.2, 0.35]), b: pick([0.15, 0.3]), cells: pick([3, 10]) });
mix('MiuraOriFunc', 16, { mode: [0, 1], fold: [0, 0.2, 0.6, 1, 1.3, -0.2], angle: [10, 30, 60, 85, 0, 95], a: [0.1, 0.5, -0.3], b: [0.1, 0.4], cells: [1, 4, 25], direct_color: [0, 1, 2, 3] });
for (let st = 0; st <= 3; st++) for (const ring of [0, 1]) for (const dc of [0, 1, 2, 3]) if ((st + ring + dc) % 2 === 0) add('Braid3DFunc', { style: st, ring, direct_color: dc, strands: pick([1, 3, 5]), length: pick([2, 4.5]), twist: pick([0.3, 1.1]), spread: pick([0.2, 0.4]), thickness: pick([0.05, 0.12]), ply: pick([1, 3, 4]), ply_twist: pick([2, 5]) });
mix('Braid3DFunc', 20, { style: [0, 1, 2, 3], strands: [1, 2, 3, 7], length: [1, 4, 9, -3], twist: [0, 0.2, 1.5, -0.7], spread: [0, 0.2, 0.5], thickness: [0, 0.04, 0.2], ply: [1, 2, 5], ply_twist: [0, 3, -2], ring: [0, 1], direct_color: [0, 1, 2, 3] });
for (let ti = 0; ti <= 5; ti++) for (const m of [0, 1]) add('HankinStarsFunc', { tiling: ti, mode: m, direct_color: (ti + m) % 5, contact_angle: pick([30, 60, 67.5, 80]), delta: pick([0, 0.1]), width: pick([0, 0.02]), edges: pick([0, 0.3]), size: pick([0.4, 1]), cells: pick([1, 4, 7]) });
mix('HankinStarsFunc', 20, { tiling: [0, 1, 2, 3, 4, 5], contact_angle: [0, 20, 45, 72, 90], delta: [0, 0.05, 0.3], width: [0, 0.01, 0.05], edges: [0, 0.2, 1], size: [0.3, 1, -0.5], cells: [1, 3, 8], mode: [0, 1], direct_color: [0, 1, 2, 3, 4] });

fs.writeFileSync(process.argv[2], L.join('\n') + '\n');
console.log(L.length + ' cases');
