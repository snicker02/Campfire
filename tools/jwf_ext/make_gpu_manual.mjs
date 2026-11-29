// Writes tools/gpu_manual/post_symmetry_group_wf.cu and post_conformal_map_wf.cu: the CUDA of
// PostSymmetryGroupWFFunc / ConformalMapWFFunc.getGPUCode() (tools/jwf_ext/gpu, dumped from the compiled Java by
// tools/build_postsym.sh) with "// set:" lines — the parameters configure() gives for a spread of flames, on
// which tools/gpu_build.mjs checks the GLSL against the JS twins.
//   node tools/jwf_ext/make_gpu_manual.mjs
import fs from 'fs';
import path from 'path';
import { javaFlame, PostSymmetryGroupWFFunc, ConformalMapWFFunc, POST_SYMMETRY_TYPES } from '../../engine/postsym.js';
import { newFlame } from '../../engine/flame.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const W = 320, H = 240;
const base = () => ({ ...newFlame(), width: W, height: H, pixelsPerUnit: 40 });
const sets = { psg: [], conf: [] };
const add = (k, f) => {
  const fn = k === 'psg' ? PostSymmetryGroupWFFunc : ConformalMapWFFunc;
  const jf = javaFlame(f, W, H);
  if (k === 'psg' && !fn.supports(jf.postSymmetryType)) return;
  const cfg = fn.configure(jf, W, H);
  if (!cfg) return;
  const v = cfg[0], names = v.getParameterNames(), vals = v.getParameterValues();
  const o = {};
  names.forEach((n, i) => { o[n] = +Number(vals[i]).toPrecision(12); });
  sets[k].push(o);
};
for (const t of POST_SYMMETRY_TYPES) {
  if (['NONE', 'POINT', 'X_AXIS', 'Y_AXIS'].includes(t)) continue;
  add('psg', { ...base(), postSymmetryType: t, postSymmetryOrder: 5, postSymmetryRotation: 12, postSymmetryCentreX: 0.2, postSymmetryCentreY: -0.1, postSymmetryDistance: t.startsWith('HYPER') ? 2.5 : 1.1, postSymmetryTilt: 0.3 });
}
// cut / gap, other views and pans
for (const t of ['P4M', 'P31M', 'PGG', 'CM', 'FRIEZE_P2MG', 'FRIEZE_P11G', 'DIHEDRAL', 'HYPERBOLIC', 'POLY_OH', 'POLY_I'])
  add('psg', { ...base(), postSymmetryType: t, postSymmetryOrder: 6, postSymmetryDistance: t.startsWith('HYPER') ? 2.5 : 1.3, postSymmetryCut: true, postSymmetryCutAngle: 33, postSymmetryCutOffset: 0.3, postSymmetryGap: 0.05 });
for (const [view, pan, p, q] of [['HALF_PLANE', 0, 5, 4], ['BAND', 0.4, 4, 5], ['DISK', 0.6, 8, 3], ['HALF_PLANE', 0.3, 6, 4]])
  for (const t of ['HYPERBOLIC', 'HYPERBOLIC_M'])
    add('psg', { ...base(), postSymmetryType: t, postSymmetryHyperView: view, postSymmetryPan: pan, postSymmetryPanAngle: 40, postSymmetryHyperP: p, postSymmetryHyperQ: q, postSymmetryDistance: 2.2 });
add('psg', { ...base(), postSymmetryType: 'P2', postSymmetryAspect: 1.6, postSymmetryAngle: 62 });
add('psg', { ...base(), postSymmetryType: 'PMG', postSymmetryAspect: 0.7, camRoll: 20, centreX: 0.5 });
for (const t of ['DROSTE', 'LOG', 'EXP', 'MOBIUS', 'INVERSION']) {
  add('conf', { ...base(), conformalType: t });
  add('conf', { ...base(), conformalType: t, conformalTwist: 2, conformalCut: false, conformalEven: false, conformalCentreX: 0.3, conformalScale: 1.4, conformalRotation: 25, conformalRatio: 3, conformalInnerRadius: 0.4, conformalZoom: 0.5, conformalPoleX: 1.5, conformalPoleY: 0.4 });
}
const head = {
  psg: `// post_symmetry_group_wf (Brad Stefanov's JWildfire extensions v1.15): PostSymmetryGroupWFFunc.getGPUCode(), the GPU
// form of the wallpaper, frieze, dihedral, hyperbolic and polyhedral post symmetries with Cut and Gap. Campfire adds it
// in a final transform for the GPU renderer, as JWildfire's FAFlameWriter does. Written by tools/jwf_ext/make_gpu_manual.mjs.`,
  conf: `// post_conformal_map_wf (Brad Stefanov's JWildfire extensions v1.15): ConformalMapWFFunc.getGPUCode(), the GPU form of
// the conformal post-maps (one copy per point). Written by tools/jwf_ext/make_gpu_manual.mjs.`,
};
for (const [k, name] of [['psg', 'post_symmetry_group_wf'], ['conf', 'post_conformal_map_wf']]) {
  // the one change: a point that is cut away also gets doHide, as the Java transform does (the CUDA only moves
  // it far outside the view, which JWildfire's GPU renderer drops; Campfire's validator compares doHide too)
  const cuda = fs.readFileSync(path.join(root, 'tools/jwf_ext/gpu', name + '.cu'), 'utf8');
  const code = cuda.replace(/(\n(\s*)__px = 1\.0e9f;\n\s*__py = 1\.0e9f;)/, '$1\n$2__doHide = true;');
  if (code === cuda) throw new Error(name + ': cut branch not found');
  fs.writeFileSync(path.join(root, 'tools/gpu_manual', name + '.cu'), head[k] + '\n' + sets[k].map(s => '// set: ' + JSON.stringify(s)).join('\n') + '\n' + code);
  console.log(name, sets[k].length, 'sets');
}
