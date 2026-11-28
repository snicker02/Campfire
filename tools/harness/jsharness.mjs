import fs from 'fs';
const gen = process.argv[2];
const { CLASSES } = await import(gen);
const { XYZPoint } = await import(new URL('./varbase.js', gen).href);
const lines = fs.readFileSync('java_out.jsonl', 'utf8').trim().split('\n').map(l => JSON.parse(l));
const num = v => v === 'NaN' ? NaN : v === 'Inf' ? Infinity : v === '-Inf' ? -Infinity : v;
const xf = { getXYCoeff00:()=>0.9, getXYCoeff01:()=>0.1, getXYCoeff10:()=>-0.15, getXYCoeff11:()=>0.8, getXYCoeff20:()=>0.3, getXYCoeff21:()=>-0.25,
  getXYPostCoeff00:()=>1, getXYPostCoeff01:()=>0, getXYPostCoeff10:()=>0, getXYPostCoeff11:()=>1, getXYPostCoeff20:()=>0, getXYPostCoeff21:()=>0,
  getColor:()=>0.4, getColorSymmetry:()=>0.2, getWeight:()=>0.5, getOpacity:()=>1.0 };
function close(a, b) {
  if (a !== a) return b !== b;
  if (b !== b) return false;
  if (!isFinite(a) || !isFinite(b)) return a === b;
  const d = Math.abs(a - b);
  return d <= 1e-9 || d <= 1e-6 * Math.max(Math.abs(a), Math.abs(b));
}
const pass = [], fail = [];
for (const L of lines) {
  if (L.error) { fail.push([L.cls, 'java error ' + L.error]); continue; }
  const C = CLASSES[L.cls];
  if (!C) { fail.push([L.cls, 'missing']); continue; }
  try {
    const f = new C();
    if (f.getName() !== L.name) { fail.push([L.cls, 'name ' + f.getName()]); continue; }
    for (const [pn, pv] of L.params) f.setParameter(pn, num(pv));
    const kinds = C.__paramKinds || '';
    const jk = L.params.map(p => p[2]).join('');
    // parameter values built at run time (a list, not new Object[]{...}): take the kinds from Java
    const javaKinds = !kinds && jk ? jk : null;
    if (L.params.length && !javaKinds && kinds !== jk) { fail.push([L.cls, 'kinds ' + kinds + ' vs ' + jk]); continue; }
    const ctx = { seed: 777, preserveZ: false,
      random(n) { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; const r = (s >>> 0) / 4294967296; return n === undefined ? r : Math.trunc(r * n); },
      isPreserveZCoordinate() { return this.preserveZ; }, isPreview() { return false; }, getFrame() { return 1; }, getThreadId() { return 0; } };
    f.init(ctx, {}, xf, 0.8);
    let bad = null;
    L.tests.forEach((t, ti) => {
      if (bad) return;
      ctx.preserveZ = (ti % 2) === 1;
      const A = new XYZPoint(), V = new XYZPoint();
      [A.x, A.y, A.z, A.color] = t.slice(0, 4).map(num);
      V.x = 0.1; V.y = 0.2; V.z = 0.05; V.color = A.color;
      ctx.seed = (1000 + ti * 7919) | 0;
      f.transform(ctx, xf, A, V, 0.8);
      const got = [V.x, V.y, V.z, V.color, A.x, A.y, A.z, V.doHide ? 1 : 0];
      const exp = t.slice(4).map(num);
      for (let q = 0; q < got.length; q++) if (!close(got[q], exp[q])) { bad = `t${ti} f${q} js=${got[q]} java=${exp[q]}`; break; }
    });
    if (bad) fail.push([L.cls, bad]); else pass.push({ cls: L.cls, name: L.name, prio: L.prio, ...(javaKinds ? { kinds: javaKinds } : {}) });
  } catch (e) { fail.push([L.cls, 'js error ' + e.message.slice(0, 100)]); }
}
fs.writeFileSync('pass.json', JSON.stringify(pass));
fs.writeFileSync('fail.json', JSON.stringify(fail, null, 1));
console.log('pass', pass.length, 'fail', fail.length);
