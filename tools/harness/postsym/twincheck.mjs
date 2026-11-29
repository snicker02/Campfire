// Compares the translated PostSymmetryGroupWFFunc / ConformalMapWFFunc (engine/variations/postsym_gen.js)
// with TwinRun.java: configure() parameters and weights, and transform() on the same points and random numbers.
//   node twincheck.mjs cases.txt java.jsonl
import fs from 'fs';
import { javaFlame, PostSymmetryGroupWFFunc, ConformalMapWFFunc } from '../../../engine/postsym.js';
import { XYZPoint } from '../../../engine/variations/varbase.js';
import { Random } from '../../../engine/variations/j2jsrt.js';
const ENUM_FIELDS = new Set(['postSymmetryType', 'postSymmetryHyperView', 'conformalType']);
const cases = [];
let cur = null;
for (const line of fs.readFileSync(process.argv[2], 'utf8').split('\n')) {
  const t = line.trim().split(/\s+/);
  if (t[0] === 'case') cur = { id: t[1], w: +t[2], h: +t[3], seed: BigInt(t[4]), flame: { camZoom: 1, centreX: 0, centreY: 0, camRoll: 0, camPitch: 0, camYaw: 0, camBank: 0, camPerspective: 0, camPosX: 0, camPosY: 0, camPosZ: 0, postSymmetryType: 'NONE', postSymmetryOrder: 3, postSymmetryCentreX: 0, postSymmetryCentreY: 0, postSymmetryDistance: 1.25, postSymmetryRotation: 6 }, pts: [] };
  else if (t[0] === 'set') cur.flame[t[1]] = ENUM_FIELDS.has(t[1]) ? t[2] : t[2] === 'true' ? true : t[2] === 'false' ? false : +t[2];
  else if (t[0] === 'pt') cur.pts.push([+t[1], +t[2], +t[3]]);
  else if (t[0] === 'end') cases.push(cur);
}
const java = new Map(fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').map(l => { const o = JSON.parse(l); return [o.case, o]; }));
const close = (a, b) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
let ok = 0, bad = 0, checked = 0; const fails = [];
for (const c of cases) {
  const J = java.get(c.id);
  let msg = J.error ? 'Java error ' + J.error : null;
  try {
    const rnd = new Random(c.seed);
    const ctx = { random: () => rnd.nextDouble(), isPreserveZCoordinate: () => false };
    const jf = javaFlame(c.flame, c.w, c.h);
    const cfgs = { psg: PostSymmetryGroupWFFunc.supports(jf.postSymmetryType) ? PostSymmetryGroupWFFunc.configure(jf, c.w, c.h) : null, conf: ConformalMapWFFunc.configure(jf, c.w, c.h) };
    for (const k of ['psg', 'conf']) {
      if (!!cfgs[k] !== !!J[k]) { msg = msg || k + ' configured ' + !!cfgs[k] + ' vs ' + !!J[k]; continue; }
      if (!cfgs[k]) continue;
      checked++;
      const [f, weight] = cfgs[k], E = J[k];
      if (!close(weight, E.weight)) msg = msg || `${k} weight ${weight} vs ${E.weight}`;
      const vals = f.getParameterValues().map(Number);
      vals.forEach((v, i) => { if (!close(v, E.params[i])) msg = msg || `${k} param ${f.getParameterNames()[i]} ${v} vs ${E.params[i]}`; });
      const a = new XYZPoint(), v = new XYZPoint();
      c.pts.forEach((p, i) => {
        a.x = v.x = p[0]; a.y = v.y = p[1]; a.z = v.z = p[2]; v.doHide = false;
        f.transform(ctx, null, a, v, 1.0);
        const e = E.out.slice(i * 4, i * 4 + 4);
        if (!close(v.x, e[0]) || !close(v.y, e[1]) || !close(v.z, e[2]) || (v.doHide ? 1 : 0) !== e[3]) msg = msg || `${k} point ${i}: ${v.x},${v.y},${v.z},${v.doHide} vs ${e}`;
      });
    }
  } catch (e) { msg = 'JS error ' + String(e.stack || e).split('\n').slice(0, 3).join(' | '); }
  if (msg) { bad++; fails.push(c.id + ': ' + msg); } else ok++;
}
console.log(JSON.stringify({ cases: cases.length, ok, bad, configured: checked }));
for (const f of fails.slice(0, 20)) console.log('  ' + f);
process.exit(bad ? 1 : 0);
