// plotcheck.mjs — compares Campfire's plot variations (engine/variations/plots.js) with JWildfire's Java
// classes on the cases PlotRun.java writes: node tools/harness/plot/plotcheck.mjs java_plots.jsonl
import fs from 'fs';
import { PLOT_CLASSES } from '../../../engine/variations/plots.js';
import { XYZPoint } from '../../../engine/variations/varbase.js';
const lines = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l));
const num = (x) => x === 'NaN' ? NaN : x === 'Inf' ? Infinity : x === '-Inf' ? -Infinity : x;
const same = (a, b) => (a !== a && b !== b) || a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
let ok = 0; const bad = [];
for (const L of lines) {
  if (L.error) { bad.push([L.cls, L.case, 'java error ' + L.error]); continue; }
  const f = new PLOT_CLASSES[L.cls]();
  // as Campfire's iterator: resources, then parameters (twice)
  for (const [rn, rv] of Object.entries(L.res)) f.setRessource(rn, rv);
  for (let pass = 0; pass < 2; pass++) for (const [pn, pv] of Object.entries(L.params)) f.setParameter(pn, num(pv));
  const names = f.getParameterNames(), vals = f.getParameterValues();
  let why = null;
  names.forEach((n, i) => { if (!why && !same(vals[i], num(L.params[n]))) why = `param ${n} js=${vals[i]} java=${L.params[n]}`; });
  for (const [rn, rv] of Object.entries(L.res)) if (!why && (f[rn] || '') !== rv) why = `res ${rn} differs`;
  if (!why) {
    let seed = 12345;
    const ctx = { random(n) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; const r = (seed >>> 0) / 4294967296; return n === undefined ? r : Math.trunc(r * n); }, isPreserveZCoordinate: () => false };
    f.init(ctx, null, null, 0.8);
    for (let k = 0; k < L.out.length && !why; k++) {
      const a = new XYZPoint(), v = new XYZPoint();
      a.x = -0.9 + 0.047 * k; a.y = 0.8 - 0.039 * k; a.z = 0.1 * (k % 5); a.color = 0.5;
      v.x = 0.1; v.y = 0.2; v.z = 0.05; v.color = 0.3;
      f.transform(ctx, null, a, v, 0.8);
      const got = [v.x, v.y, v.z, v.color, v.doHide ? 1 : 0], exp = L.out[k].map(num);
      for (let q = 0; q < 5; q++) if (!same(got[q], exp[q])) { why = `t${k} f${q} js=${got[q]} java=${exp[q]}`; break; }
    }
  }
  if (why) bad.push([L.cls, L.case, why]); else ok++;
}
console.log(`plot variations: ${ok} / ${lines.length} cases match JWildfire`);
for (const b of bad) console.log('  ' + b.join(' | '));
process.exit(bad.length ? 1 : 0);
