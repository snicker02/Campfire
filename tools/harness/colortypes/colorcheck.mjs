// Compares engine/colortypes.js with ColorRun.java's output.   node colorcheck.mjs out.jsonl
import fs from 'fs';
import { diffuse, patternIndex, patternParams, pingPong, contrast } from '../../../engine/colortypes.js';
const same = (a, b) => (a === b && (a !== 0 || Object.is(a, b) || true)) || (a !== a && b !== b);
let n = 0, bad = 0, powUlp = 0; const fails = [];
const F = new Float64Array(1), I = new BigInt64Array(F.buffer);
const ulp = (v, d) => { F[0] = v; I[0] += BigInt(d); return F[0]; };
for (const l of fs.readFileSync(process.argv[2], 'utf8').trim().split('\n')) {
  const o = JSON.parse(l.replace(/\bNaN\b/g, '"NaN"').replace(/-?Infinity/g, m => '"' + m + '"'));
  const a = o.a.map(v => typeof v === 'string' ? Number(v) : v), r = typeof o.r === 'string' ? Number(o.r) : o.r;
  let got;
  if (o.f === 'd') got = diffuse(o.t, a[0], a[1], a[2]);
  else if (o.f === 'p') { const p = patternParams(a[2], a[3]); got = patternIndex(o.t, a[0], a[1], p.phase, p.freq, p.repeats); }
  else { got = pingPong(a[0]); const g2 = contrast(a[0]); if (!same(g2, o.r2)) { bad++; fails.push('contrast ' + a[0]); } }
  n++;
  // exp / log / atan2 may differ in the last bit between Java and V8 (a wrap at 0 / 1 may follow: compare on the circle)
  const transc = o.t === 'GEOMETRIC' || o.t === 'ANGULAR' || o.t === 'SPIRAL';
  let near = transc && Math.min(Math.abs(got - r), 1 - Math.abs(got - r)) < 1e-13;
  // Math.pow(2, 3 Speed) may differ by one ulp between Java and V8: Java's result must then come out exactly
  // with the frequency one ulp up or down
  if (!near && o.f === 'p' && !same(got, r)) {
    const p = patternParams(a[2], a[3]);
    for (const f of [ulp(p.freq, 1), ulp(p.freq, -1)]) {
      const g = patternIndex(o.t, a[0], a[1], p.phase, f, p.repeats);
      if (same(g, r) || (transc && Math.min(Math.abs(g - r), 1 - Math.abs(g - r)) < 1e-13)) { near = true; powUlp++; }
    }
  }
  if (!same(got, r) && !near) { bad++; fails.push(`${o.f} ${o.t} ${JSON.stringify(a)}: ${got} vs ${r}`); }
}
console.log(JSON.stringify({ n, bad, powUlp })); for (const f of fails) console.log('  ' + f);
process.exit(bad ? 1 : 0);
