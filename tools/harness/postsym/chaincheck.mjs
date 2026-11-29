// Compares Campfire's post-processing chain (engine/postsym.js + the point / axis symmetries of
// engine/iterator.js) with ChainRun.java's output for the same cases.
//   node chaincheck.mjs cases.txt java.jsonl
import fs from 'fs';
import { buildChain, javaFlame } from '../../../engine/postsym.js';
import { pointSymmetry } from '../../../engine/iterator.js';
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
const close = (a, b) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) || (a !== a && b !== b);
let ok = 0, bad = 0, ptsOk = 0, ptsAll = 0;
const fails = [];
for (const c of cases) {
  const J = java.get(c.id);
  if (!J) { fails.push(c.id + ': no Java result'); bad++; continue; }
  let msg = null;
  try {
    const rand = new Random(c.seed);
    const rnd = () => rand.nextDouble();
    const jf = javaFlame(c.flame, c.w, c.h);
    let got = [];
    const ch = buildChain(jf, c.w, c.h, rnd, q => got.push(q.x, q.y, q.z), pointSymmetry(c.flame, XYZPoint), XYZPoint);
    if (J.error) msg = 'Java error ' + J.error;
    else {
      if (!close(ch.countScale, J.countScale)) msg = `countScale ${ch.countScale} vs ${J.countScale}`;
      if (!close(ch.k1Div, J.k1Div)) msg = `k1Div ${ch.k1Div} vs ${J.k1Div}`;
      const q = new XYZPoint();
      c.pts.forEach((p, i) => {
        got = [];
        q.x = p[0]; q.y = p[1]; q.z = p[2]; q.doHide = false;
        ch.project(q);
        const e = J.out[i];
        ptsAll++;
        let same = got.length / 3 === e[0];
        for (let k = 0; same && k < got.length; k++) if (!close(got[k], e[k + 1])) same = false;
        if (same) ptsOk++;
        else if (!msg) msg = `point ${i}: ${got.length / 3} copies [${got.slice(0, 6).map(v => v.toPrecision(10))}] vs ${e[0]} [${e.slice(1, 7).map(v => v.toPrecision(10))}]`;
      });
    }
  } catch (e) { msg = 'JS error ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | '); }
  if (msg) { bad++; fails.push(c.id + ': ' + msg); } else ok++;
}
console.log(JSON.stringify({ cases: cases.length, ok, bad, points: ptsAll, pointsOk: ptsOk }));
for (const f of fails.slice(0, 40)) console.log('  ' + f);
process.exit(bad ? 1 : 0);
