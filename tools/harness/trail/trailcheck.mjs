// Compares engine/trail.js with TrailRun.java (JWildfire's TrailPlotter) on the same random point sequences.
//   node trailcheck.mjs cases.txt java.jsonl         node trailcheck.mjs --cases cases.txt  (writes the cases)
import fs from 'fs';
import { TrailPlotter } from '../../../engine/trail.js';
import { XYZPoint } from '../../../engine/variations/varbase.js';
import { Random } from '../../../engine/variations/j2jsrt.js';

if (process.argv[2] === '--cases') {
  const out = [];
  let seed = 1;
  const modes = ['LINES', 'CURVES', 'ARCS', 'CHORDS', 'RAYS', 'RIBBONS', 'MOTION'];
  const r = new Random(99n);
  for (const m of modes) for (let k = 0; k < 10; k++) {
    const samples = [1, 3, 8, 20][k % 4];
    const maxLen = k % 3 === 0 ? 0 : +(r.nextDouble() * 3).toFixed(3);
    const tail = [1, 0.5, 0, 1.3, -0.2][k % 5], fade = [0, 0.5, 1, 1.5][k % 4];
    const points = k % 2;
    const p1 = m === 'CHORDS' ? [3, 1, 7, 70, 0.4][k % 5] : +(r.nextDouble() * 2 - 0.5).toFixed(3);
    const p2 = +(r.nextDouble() * 1.4 - 0.2).toFixed(3);
    out.push([m, seed++, samples, maxLen, tail, fade, points, p1, p2, k % 3].join(' '));
  }
  fs.writeFileSync(process.argv[3], out.join('\n') + '\n');
  process.exit(0);
}

const LINEAR = (ctx, xf, a, v, amt) => { v.x += amt * a.x; v.y += amt * a.y; v.z += amt * a.z; };
const SPHERICAL = (ctx, xf, a, v, amt) => { const r = amt / (a.x * a.x + a.y * a.y + 1e-6); v.x += r * a.x; v.y += r * a.y; };
const SWIRL = (ctx, xf, a, v, amt) => { const r2 = a.x * a.x + a.y * a.y, s = Math.sin(r2), c = Math.cos(r2); v.x += amt * (s * a.x - c * a.y); v.y += amt * (c * a.x + s * a.y); };
// the final transforms: affine only (TrailRun.XForm.transformPoint)
const finalT = (xf, ctx, src, dst) => {
  const a = xf.c, x = a[0] * src.x + a[2] * src.y + a[4], y = a[1] * src.x + a[3] * src.y + a[5];
  dst.x = x; dst.y = y; dst.z = src.z; dst.color = src.color; dst.redColor = src.redColor; dst.greenColor = src.greenColor; dst.blueColor = src.blueColor; dst.doHide = src.doHide;
};
const java = fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').map(l => JSON.parse(l.replace(/\bNaN\b/g, 'null')));
let ok = 0, bad = 0, steps = 0, plotted = 0;
const fails = [];
const close = (a, b) => (b === null && a !== a) || a === b || Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b));
for (const J of java) {
  const t = J.case.split(' ');
  const flame = { trailMode: t[0], trailSamples: +t[2], trailMaxLength: +t[3], trailTail: +t[4], trailFade: +t[5], trailPoints: t[6] === '1', trailParam1: +t[7], trailParam2: +t[8] };
  const seed = BigInt(t[1]), nFinals = +t[9];
  const in2 = new Random(BigInt.asIntN(64, seed * 31n + 7n)), rnd = new Random(seed);
  let got = [];
  const tp = new TrailPlotter(flame, () => rnd.nextDouble(), q => got.push(q.x, q.y, q.z, q.color, q.redColor, q.greenColor, q.blueColor), { ctx: null, transformPoint: finalT, pal: null });
  tp.reset();
  const d = () => in2.nextDouble();
  const fs3 = [LINEAR, SPHERICAL, SWIRL];
  const xfs = [];
  for (let k = 0; k < 3; k++) {
    const c = [d() * 2 - 1, d() * 2 - 1, d() * 2 - 1, d() * 2 - 1, d() - 0.5, d() - 0.5];
    const pc = [d() * 2 - 1, d() * 2 - 1, d() * 2 - 1, d() * 2 - 1, d() - 0.5, d() - 0.5];
    const norm = [];
    for (let j = 0; j <= k; j++) {
      const f = fs3[(j + k) % 3], amount = d() * 1.5;
      if (!(k === 2 && j === 0)) norm.push({ f: { transform: f }, proxy: null, amount }); // priority 1: not a normal variation
    }
    xfs.push({ c, pc, norm });
  }
  const finals = [];
  for (let k = 0; k < nFinals; k++) finals.push({ c: [d() * 2 - 1, d() * 2 - 1, d() * 2 - 1, d() * 2 - 1, d() - 0.5, d() - 0.5] });
  const p = new XYZPoint(), q = new XYZPoint(), src = new XYZPoint();
  let msg = null;
  for (let i = 0; i < J.steps.length; i++) {
    src.x = d() * 4 - 2; src.y = d() * 4 - 2; src.z = d() - 0.5; src.color = d();
    if (in2.nextInt(80) === 0) src.y = NaN;
    const k = in2.nextInt(3);
    p.x = d() * 4 - 2; p.y = d() * 4 - 2; p.z = d() - 0.5; p.color = d();
    p.redColor = d() * 200; p.greenColor = d() * 200; p.blueColor = d() * 200;
    p.doHide = in2.nextInt(40) === 0;
    if (in2.nextInt(60) === 0) p.x = NaN;
    if (finals.length) { finalT(finals[0], null, p, q); for (let j = 1; j < finals.length; j++) finalT(finals[j], null, q, q); }
    else q.assign(p);
    got = [];
    if (tp.needsSource()) tp.setSource(src);
    tp.plot(q, xfs[k], p, finals);
    const e = J.steps[i];
    steps++; plotted += e.length / 7;
    if (got.length !== e.length || got.some((v, n) => !close(v, e[n]))) { if (!msg) msg = `step ${i}: ${got.length / 7} points vs ${e.length / 7} [${got.slice(0, 7).map(v => +v.toPrecision(8))}] vs [${e.slice(0, 7).map(v => v === null ? NaN : +v.toPrecision(8))}]`; }
  }
  if (msg) { bad++; fails.push(J.case + ': ' + msg); } else ok++;
}
console.log(JSON.stringify({ cases: java.length, ok, bad, steps, plotted }));
for (const f of fails.slice(0, 20)) console.log('  ' + f);
process.exit(bad ? 1 : 0);
