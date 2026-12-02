// casecheck.mjs — compares Campfire's JS variations with the Java classes on the cases CaseRun.java wrote:
//   node casecheck.mjs java_cases.jsonl[.gz] [module.js]   (module defaults to engine/variations/morevars.js)
// The tools/harness/extra version, plus: the stub layer's palette and pXForm.getOwner(), pContext.getRandGen(),
// Math.random() swapped for the harness's seeded sequence (as the Java copies use), and the direct colour compared.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
const here = path.dirname(new URL(import.meta.url).pathname);
const modPath = process.argv[3] ? path.resolve(process.argv[3]) : path.join(here, '../../engine/variations/morevars.js');
const mod = await import(pathToFileURL(modPath).href);
const CLASSES = mod.CLASSES || mod.EXTRA_CLASSES;
// JWildfire's own pictures (wangtiles' icons, the brushes) from assets/jwildfire, as the Java reads them from its class path
(await import(pathToFileURL(path.join(here, '../../engine/variations/images.js')).href)).hookBundled(CLASSES);
// the mesh variations' texts (JWildfire's primitives) from assets/jwildfire/mesh, as the Java reads them from its class path
(await import(pathToFileURL(path.join(here, '../../engine/variations/meshes.js')).href)).hookTexts(CLASSES);
const { XYZPoint } = await import(pathToFileURL(path.join(path.dirname(modPath), 'varbase.js')).href);
import zlib from 'zlib';
const raw = fs.readFileSync(process.argv[2]);
const lines = (process.argv[2].endsWith('.gz') ? zlib.gunzipSync(raw) : raw).toString('utf8').trim().split('\n').map(l => JSON.parse(l));
const num = v => v === 'NaN' ? NaN : v === 'Inf' ? Infinity : v === '-Inf' ? -Infinity : v;
const close = (a, b) => (a !== a && b !== b) || a === b || (isFinite(a) && isFinite(b) && Math.abs(a - b) <= 1e-9 + 1e-7 * Math.max(Math.abs(a), Math.abs(b)));
const unhex = h => Buffer.from(h, 'hex').toString('utf8');
// the xform the Java harness uses (tools/jstub XForm)
const C = { c: [0.9, 0.1, -0.15, 0.8, 0.3, -0.25], p: [1, 0, 0, 1, 0, 0], y: [1, 0, 0, 1, 0, 0], yp: [1, 0, 0, 1, 0, 0], z: [1, 0, 0, 1, 0, 0], zp: [1, 0, 0, 1, 0, 0] };
const has = a => Math.abs(a[0] - 1) > 1e-6 || Math.abs(a[1]) > 1e-6 || Math.abs(a[2]) > 1e-6 || Math.abs(a[3] - 1) > 1e-6 || Math.abs(a[4]) > 1e-6 || Math.abs(a[5]) > 1e-6;
// the stub Layer's fixed test palette (tools/jstub RGBPalette), as Campfire's layers hold it: [r, g, b] 0..255
const PAL = Array.from({ length: 256 }, (_, i) => [(i * 37) % 256, (i * 91 + 17) % 256, 255 - (i * 3) % 256]);
const layer = { getPalette: () => PAL, getXForms: () => [], getFinalXForms: () => [], getWeight: () => 1 };
const xf = { getOwner: () => layer, getColor: () => 0.4, getColorSymmetry: () => 0.2, getWeight: () => 0.5, getOpacity: () => 1.0 };
for (const [pre, k] of [['XY', 'c'], ['XYPost', 'p'], ['YZ', 'y'], ['YZPost', 'yp'], ['ZX', 'z'], ['ZXPost', 'zp']]) {
  ['00', '01', '10', '11', '20', '21'].forEach((s, i) => { xf['get' + pre + 'Coeff' + s] = () => C[k][i]; });
  xf['isHas' + pre + 'Coeffs'] = () => has(C[k]);
}
// java.util.Random(42 + case) for the inputs
class JRandom {
  constructor(seed) { this.s = (BigInt(seed) ^ 0x5DEECE66Dn) & ((1n << 48n) - 1n); }
  next(bits) { this.s = (this.s * 0x5DEECE66Dn + 0xBn) & ((1n << 48n) - 1n); return Number(BigInt.asIntN(32, this.s >> BigInt(48 - bits))); }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
}
// Math.random(): the Java was compiled with it replaced by Tools.harnessRandom (tools/jstub), the same xorshift
let hSeed = 1;
Math.random = () => { let s = hSeed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; hSeed = s; return (s >>> 0) / 4294967296; };
let ok = 0; const bad = []; const times = {}; const fast = [];
const only = process.env.ONLY;
for (const L of lines) {
  if (only && L.cls !== only) continue;
  if (L.error) { bad.push([L.cls, L.case, 'java error ' + L.error]); continue; }
  const K = CLASSES[L.cls];
  if (!K) { bad.push([L.cls, L.case, 'missing']); continue; }
  let why = null;
  const t0 = performance.now();
  try {
    hSeed = 777; // (as CaseRun: random defaults chosen in the constructor)
    const f = new K();
    if (Object.prototype.hasOwnProperty.call(K.prototype, '__init$0') && K.prototype.__init$0.length === 0 && !/PostSymmetry|ConformalMap/.test(L.cls)) f.__init$0();
    const p = L.in.split('\t');
    if (p[2]) for (const kv of p[2].split(';')) { const e = kv.indexOf('='); f.setRessource(kv.slice(0, e), unhex(kv.slice(e + 1))); }
    for (let pass = 0; pass < 2; pass++) if (p[1]) for (const kv of p[1].split(';')) { const e = kv.indexOf('='); f.setParameter(kv.slice(0, e), parseFloat(kv.slice(e + 1))); }
    const names = f.getParameterNames(), vals = f.getParameterValues();
    if (names.length !== L.params.length) why = 'param names ' + names.join(',') + ' vs ' + L.params.map(q => q[0]).join(',');
    else L.params.forEach(([n, v], i) => { if (!why && (names[i] !== n || !close(Number(vals[i]), num(v)))) why = `param ${i} ${names[i]}=${vals[i]} java ${n}=${v}`; });
    const ctx = { seed: 777, preserveZ: false,
      random(n) { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; const r = (s >>> 0) / 4294967296; return n === undefined ? r : Math.trunc(r * n); },
      isPreserveZCoordinate() { return this.preserveZ; }, getRandGen() { return { random: (n) => n === undefined ? this.random() : Math.trunc(this.random() * n) }; }, isPreview() { return false; }, getFrame() { return 1; }, getThreadId() { return 0; } };
    hSeed = 4242;
    if (!why) { f.initOnce(ctx, layer, xf, 0.8); f.init(ctx, layer, xf, 0.8); }
    const R = new JRandom(42 + L.case + 1);
    let A = new XYZPoint();
    for (let t = 0; t < L.out.length && !why; t++) {
      ctx.preserveZ = (t % 2) === 1;
      const V = new XYZPoint();
      const sc = t % 3 === 0 ? 0.5 : t % 3 === 1 ? 1.5 : 3.0;
      if (t % 4 !== 3) { A = new XYZPoint(); A.x = (R.nextDouble() * 2 - 1) * sc; A.y = (R.nextDouble() * 2 - 1) * sc; A.z = (R.nextDouble() * 2 - 1) * sc; A.color = R.nextDouble(); }
      V.x = 0.1; V.y = 0.2; V.z = 0.05; V.color = A.color;
      ctx.seed = (1000 + t * 7919) | 0;
      hSeed = (5000 + t * 104729) | 0;
      const exp = L.out[t].map(num);
      if (!close(A.x, exp[0]) || !close(A.y, exp[1])) { why = `t${t} input differs`; break; }
      f.transform(ctx, xf, A, V, 0.8);
      const got = [V.x, V.y, V.z, V.color, A.x, A.y, A.z, V.doHide ? 1 : 0];
      // the direct colour, when the case file records it (tools/jwf_more/CaseRun.java); only compared when set
      if (exp.length > 12) { got.push(V.rgbColor ? 1 : 0); if (exp[12] || V.rgbColor) got.push(V.redColor, V.greenColor, V.blueColor); else exp.length = 13; }
      // far-out points (|p| > 1e8): a colour computed from the position modulo 1 keeps only position-ulp accuracy
      const huge = Math.max(Math.abs(exp[4]), Math.abs(exp[5]), Math.abs(exp[6])) > 1e8;
      for (let q = 0; q < got.length; q++) if (!close(got[q], exp[4 + q]) && !(huge && q === 3 && Math.abs(got[q] - exp[4 + q]) < 1e-4)) { why = `t${t} f${q} js=${got[q]} java=${exp[4 + q]}`; break; }
      // invtransform of the pre/post-inverse variations, when recorded: same input, same random numbers
      if (!why && L.inv) {
        const A2 = new XYZPoint(); A2.x = exp[0]; A2.y = exp[1]; A2.z = exp[2]; A2.color = exp[3];
        const V2 = new XYZPoint(); V2.x = 0.1; V2.y = 0.2; V2.z = 0.05; V2.color = exp[3];
        ctx.seed = (1000 + t * 7919) | 0; hSeed = (5000 + t * 104729) | 0;
        f.invtransform(ctx, xf, A2, V2, 0.8);
        const gi = [V2.x, V2.y, V2.z, V2.color, A2.x, A2.y, A2.z, V2.doHide ? 1 : 0], ei = L.inv[t].map(num);
        for (let q = 0; q < gi.length; q++) if (!close(gi[q], ei[q])) { why = `t${t} inv f${q} js=${gi[q]} java=${ei[q]}`; break; }
      }
      const nA = new XYZPoint(); nA.x = V.x; nA.y = V.y; nA.z = V.z; nA.color = Math.max(0, Math.min(1, V.color)); A = nA;
    }
  } catch (e) { why = 'js error ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' / ').slice(0, 300); }
  if (why) bad.push([L.cls, L.case, p1(L.in), why]); else { ok++; if (performance.now() - t0 < 300) fast.push(L.id ?? L.case); }
  times[L.cls] = (times[L.cls] || 0) + (performance.now() - t0);
  if (process.env.SLOW && performance.now() - t0 > +process.env.SLOW) console.log("slow", L.case, (performance.now() - t0).toFixed(0) + "ms", p1(L.in));
}
function p1(s) { return s.split('\t')[1].slice(0, 120); }
if (process.env.FAST_OUT) fs.writeFileSync(process.env.FAST_OUT, JSON.stringify(fast));
if (process.env.TIMES) console.log(Object.entries(times).map(([k, v]) => k + ' ' + (v / 1000).toFixed(1) + 's').join(', '));
console.log(`variation cases: ${ok} / ${ok + bad.length} match the Java`);
for (const b of bad.slice(0, +(process.env.SHOW || 40))) console.log('  ' + b.join(' | '));
process.exit(bad.length ? 1 : 0);
