// Compares Campfire's depth of field (engine/dof.js) with DofRun.java's output for the same cases.
//   node dofcheck.mjs cases.txt java.jsonl
import fs from 'fs';
import '../../../engine/variations/registry.js';
import { createDOF } from '../../../engine/dof.js';

const cases = [];
let cur = null;
for (const line of fs.readFileSync(process.argv[2], 'utf8').split('\n')) {
  const t = line.trim().split(/\s+/);
  if (t[0] === 'case') cur = { id: t[1], shape: t[2], seed: +t[3], set: {}, pts: [] };
  else if (t[0] === 'set') cur.set[t[1]] = +t[2];
  else if (t[0] === 'pt') cur.pts.push(t.slice(1).map(Number));
  else if (t[0] === 'end') cases.push(cur);
}
const java = new Map(fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').map(l => { const o = JSON.parse(l); return [o.case, o]; }));
const close = (a, b) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) || (a !== a && b !== b);
let ok = 0, bad = 0, pts = 0, ptsOk = 0;
const fails = [];
for (const c of cases) {
  const J = java.get(c.id);
  let msg = null;
  try {
    if (!J || J.error) throw new Error('Java: ' + (J ? J.error : 'no result'));
    // the harness context's xorshift (tools/jstub FlameTransformationContext), shared by shape and variation
    let seed = c.seed | 0;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296.0; };
    const ctx = { random: (n) => n === undefined ? rnd() : Math.trunc(rnd() * n), isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0, getRandGen: () => ({ random: rnd }) };
    const S = c.set, f = {
      camDOF: S.camDOF, newCamDOF: !!S.newCamDOF, camZ: S.camZ || 0, focusX: S.focusX || 0, focusY: S.focusY || 0, focusZ: S.focusZ || 0,
      camDOFArea: S.camDOFArea ?? 0.5, camDOFExponent: S.camDOFExponent ?? 2, camDOFShape: c.shape, camDOFScale: S.camDOFScale ?? 1,
      camDOFAngle: S.camDOFAngle || 0, camDOFFade: S.camDOFFade || 0,
    };
    for (let i = 1; i <= 6; i++) f['camDOFParam' + i] = S['p' + i] || 0;
    const w = new Set();
    const dof = createDOF(f, ctx, rnd, w);
    if (!dof) throw new Error('no DOF ' + [...w]);
    const o = new Float64Array(2);
    c.pts.forEach((p, i) => {
      dof.apply(p[0], p[1], p[2], p[3], o);
      pts++;
      const e = J.out[i].map(v => typeof v === 'string' ? NaN : v);
      if (close(o[0], e[0]) && close(o[1], e[1])) ptsOk++;
      else if (!msg) msg = `point ${i}: (${o[0]}, ${o[1]}) vs (${e[0]}, ${e[1]})`;
    });
  } catch (e) { msg = 'error ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | '); }
  if (msg) { bad++; fails.push(c.id + ': ' + msg); } else ok++;
}
console.log(JSON.stringify({ cases: cases.length, ok, bad, points: pts, pointsOk: ptsOk }));
for (const f of fails.slice(0, 40)) console.log('  ' + f);
process.exit(bad ? 1 : 0);
