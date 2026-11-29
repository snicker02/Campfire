// Cases for ChainRun.java / chaincheck.mjs: every post symmetry type with default and random settings,
// with and without Cut / Gap, the conformal maps alone and after symmetries, and some 3D cameras.
//   node makecases.mjs cases.txt [points per case]
import fs from 'fs';
import { POST_SYMMETRY_TYPES } from '../../../engine/postsym.js';

let s = 12345;
const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const r = (a, b) => +(a + (b - a) * rnd()).toFixed(4);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const NPTS = +(process.argv[3] || 60);
const out = [];
let n = 0;
function add(tag, sets, opts = {}) {
  const w = opts.w || 320, h = opts.h || 240;
  out.push(`case ${tag}_${n++} ${w} ${h} ${ri(1, 1e9)}`);
  const all = { width: w, height: h, pixelsPerUnit: 40, ...sets };
  for (const [k, v] of Object.entries(all)) out.push(`set ${k} ${v}`);
  for (let i = 0; i < NPTS; i++) out.push(`pt ${r(-3, 3)} ${r(-3, 3)} ${opts.z ? r(-2, 2) : 0}`);
  out.push('end');
}
const HYP = [[7, 3], [5, 4], [4, 5], [6, 4], [8, 3], [3, 7], [5, 5], [4, 6]];
function randomSets(type) {
  const o = { postSymmetryType: type, postSymmetryOrder: ri(1, 8), postSymmetryCentreX: r(-0.5, 0.5), postSymmetryCentreY: r(-0.5, 0.5),
    postSymmetryDistance: r(0.6, 2.2), postSymmetryRotation: r(-90, 90), postSymmetryAspect: r(0.5, 2), postSymmetryAngle: r(55, 110) };
  if (type.startsWith('QUASI')) { o.postSymmetryPhason = r(0, 1); o.postSymmetryPhasonAngle = r(0, 360); }
  if (type.startsWith('HYPER')) { const [p, q] = pick(HYP); o.postSymmetryHyperP = p; o.postSymmetryHyperQ = q; o.postSymmetryHyperView = pick(['DISK', 'HALF_PLANE', 'BAND']); o.postSymmetryPan = r(0, 0.8); o.postSymmetryPanAngle = r(0, 360); o.postSymmetryDistance = r(1, 3); }
  if (type === 'SPACE_GROUP') { o.postSymmetrySpaceGroup = ri(1, 230); o.postSymmetryLayers = ri(1, 3); o.postSymmetryCRatio = r(0.6, 1.6); }
  if (type.startsWith('POLY')) o.postSymmetryTilt = r(0, 1);
  return o;
}
const cutSets = () => ({ postSymmetryCut: true, postSymmetryCutAngle: r(0, 90), postSymmetryCutOffset: r(0.05, 0.45), postSymmetryGap: pick([0, 0, r(0.01, 0.15)]) });
const is3D = t => t === 'SPACE_GROUP' || t.startsWith('POLY');
for (const type of POST_SYMMETRY_TYPES) {
  const z = is3D(type);
  add(type + '_def', { postSymmetryType: type }, { z });
  for (let k = 0; k < 3; k++) add(type + '_rnd', randomSets(type), { z });
  if (type !== 'NONE') for (let k = 0; k < 2; k++) add(type + '_cut', { ...randomSets(type), ...cutSets() }, { z });
}
const CONF = ['DROSTE', 'LOG', 'EXP', 'MOBIUS', 'INVERSION'];
const confSets = t => ({ conformalType: t, conformalTwist: ri(-2, 3), conformalCut: pick(['true', 'false']), conformalEven: pick(['true', 'false']),
  conformalCentreX: r(-0.5, 0.5), conformalCentreY: r(-0.5, 0.5), conformalScale: r(0.5, 2), conformalRotation: r(-90, 90), conformalRatio: r(1.5, 8),
  conformalInnerRadius: r(0.2, 0.9), conformalZoom: r(-1, 1), conformalPoleX: r(0.5, 3), conformalPoleY: r(-1, 1) });
for (const t of CONF) {
  add('CONF_' + t + '_def', { conformalType: t });
  for (let k = 0; k < 4; k++) add('CONF_' + t + '_rnd', confSets(t));
  for (let k = 0; k < 2; k++) { const st = pick(['P4M', 'DIHEDRAL', 'POINT', 'FRIEZE_P2MG', 'HYPERBOLIC', 'QUASI_5', 'P6']); add('CONF_' + t + '_' + st, { ...randomSets(st), ...confSets(t) }); }
}
// cameras: zoom, roll, off-centre, 3D views
for (const type of ['P31M', 'PGG', 'FRIEZE_P11G', 'HYPERBOLIC_M', 'QUASI_12', 'SPACE_GROUP', 'POLY_IH', 'DIHEDRAL']) {
  add('CAM_' + type, { ...randomSets(type), camZoom: r(0.5, 2), camRoll: r(-45, 45), centreX: r(-1, 1), centreY: r(-1, 1) }, { z: is3D(type) });
  add('CAM3D_' + type, { ...randomSets(type), camPitch: r(10, 60), camYaw: r(-40, 40), camPerspective: r(0, 0.3) }, { z: true, w: 400, h: 300 });
}
fs.writeFileSync(process.argv[2], out.join('\n') + '\n');
console.log(n + ' cases');
