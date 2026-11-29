// ifstile_fill.mjs — checks the GPU version of ifs_tile's fill mode (tools/gpu_manual/ifs_tile.cu), which draws each
// interior point by composing random pieces instead of keeping the CPU's chaos-game walkers, against long CPU runs.
// The same algorithm in JS, on the same float32 table, against 10^6 CPU samples per preset and axis (two-sample
// Kolmogorov-Smirnov with the GPU validator's 2e-3 tolerance):  node tools/harness/extra/ifstile_fill.mjs [presets]
import { EXTRA_CLASSES } from '../../../engine/variations/extra.js';
import { instanceTable } from '../../../engine/gpu/gputables.js';
import { XYZPoint } from '../../../engine/variations/varbase.js';
const presets = (process.argv[2] || '3,11,12,27,33,44,46').split(',').map(Number);
const N = 1000000;
let worst = 0;
for (const preset of presets) {
  const f = new EXTRA_CLASSES.IfsTileFunc();
  f.setParameter('preset', preset); f.setParameter('mode', 1);
  const T = instanceTable('ifs_tile', null, null, f);
  let s = 12345 + preset;
  const R = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const ctx = { random: R, isPreserveZCoordinate: () => false };
  const TI = i => T[i] | 0;
  const D = TI(1), oS = TI(11), oSub = TI(12), nt = TI(10);
  const cpu = [[], [], []], gpu = [[], [], []];
  for (let i = 0; i < N; i++) { const a = new XYZPoint(), v = new XYZPoint(); f.transform(ctx, null, a, v, 1); cpu[0].push(v.x); cpu[1].push(v.y); cpu[2].push(v.z); }
  for (let i = 0; i < N; i++) {
    const u = R() * T[oSub + 15 * (nt - 1) + 12];
    let lo = 0, hi = nt - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (T[oSub + 15 * mid + 12] < u) lo = mid + 1; else hi = mid; }
    const so = oSub + 15 * lo;
    let c = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], fr = 3, cur = TI(so + 13);
    for (let st = 0; st < 200 && fr > 9e-8; st++) {
      const np = TI(oS + 8 * cur), po = TI(oS + 8 * cur + 1);
      const uu = R() * T[po + 16 * (np - 1) + 1];
      let a = 0; while (a < np - 1 && T[po + 16 * a + 1] < uu) a++;
      const pc = po + 16 * a, m = pc + 3, n = new Array(12);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) n[4 * r + k] = Math.fround(c[4 * r] * T[m + k] + c[4 * r + 1] * T[m + 4 + k] + c[4 * r + 2] * T[m + 8 + k] + (k === 3 ? c[4 * r + 3] : 0));
      c = n; fr = c[0] ** 2 + c[1] ** 2 + c[2] ** 2 + c[4] ** 2 + c[5] ** 2 + c[6] ** 2 + c[8] ** 2 + c[9] ** 2 + c[10] ** 2; cur = TI(pc);
    }
    const b = [T[oS + 8 * cur + 2], T[oS + 8 * cur + 3], T[oS + 8 * cur + 4]];
    const l = [0, 1, 2].map(r => c[4 * r] * b[0] + c[4 * r + 1] * b[1] + c[4 * r + 2] * b[2] + c[4 * r + 3]);
    if (D < 3) l[2] = 0; if (D < 2) l[1] = 0;
    const p = [0, 1, 2].map(r => T[so + 4 * r] * l[0] + T[so + 4 * r + 1] * l[1] + T[so + 4 * r + 2] * l[2] + T[so + 4 * r + 3]);
    const wx = p[0] - T[7], wy = D > 1 ? p[1] - T[8] : 0;
    gpu[0].push((T[5] * wx - T[6] * wy) * T[4]); gpu[1].push((T[6] * wx + T[5] * wy) * T[4]); gpu[2].push(D > 2 ? (p[2] - T[9]) * T[4] : 0);
  }
  const Ds = [0, 1, 2].map(ax => {
    const A = cpu[ax].sort((x, y) => x - y), B = gpu[ax].sort((x, y) => x - y);
    let ia = 0, ib = 0, d = 0;
    while (ia < N && ib < N) { const v = Math.min(A[ia], B[ib]), tol = 2e-3 * Math.max(1, Math.abs(v)); while (ia < N && A[ia] <= v + tol) ia++; while (ib < N && B[ib] <= v + tol) ib++; d = Math.max(d, Math.abs(ia - ib) / N); }
    return d;
  });
  worst = Math.max(worst, ...Ds);
  console.log(`preset ${preset} (D=${D}): KS x ${Ds[0].toFixed(4)} y ${Ds[1].toFixed(4)} z ${Ds[2].toFixed(4)}`);
}
console.log(worst < 0.02 ? 'ok' : 'MISMATCH', 'worst', worst.toFixed(4));
process.exit(worst < 0.02 ? 0 : 1);
