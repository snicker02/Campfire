// formulacheck.mjs — compares formula.js with JWildfire (janino) on every preset formula: node formulacheck.mjs formulas.tsv java_formulas.tsv
import fs from 'fs';
import { compileFormula } from '../../../engine/variations/formula.js';
const tsv = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => l.split('\t'));
const jv = new Map(fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').map(l => l.split('\t')));
let ok = 0, bad = 0;
for (const [key, an, pv, formula] of tsv) {
  const args = an ? an.split(',') : [];
  const P = pv.split(',').map(Number);
  let js;
  try {
    // knots3D / sattractor3D: their code declares pi and param_a..param_h (compileJavaMethods compiles it bare)
    const eight = /^(Knots3D|SAttractor3D)\//.test(key);
    const PN = ['param_a', 'param_b', 'param_c', 'param_d', 'param_e', 'param_f', 'param_g', 'param_h'];
    const g = eight ? compileFormula(formula, [...args, 'pi', ...PN], { bare: true }) : null;
    const f = eight ? (...a) => g(...a.slice(0, args.length), Math.PI, ...a[args.length]) : compileFormula(formula, args);
    js = [];
    for (let k = 0; k < 24; k++) {
      const a = -2.3 + 0.21 * k, b = 1.7 - 0.13 * k, c = 0.4 + 0.07 * k * (k % 3 - 1);
      let v; try { v = f(...[a, b, c].slice(0, args.length), P); v = v !== v ? 'NaN' : v === Infinity ? 'Inf' : v === -Infinity ? '-Inf' : v; } catch (e) { v = 'EXC'; }
      js.push(v);
    }
  } catch (e) { js = 'COMPILE ' + e.message; }
  const jj = jv.get(key);
  if (typeof js === 'string' || jj.startsWith('COMPILE')) { if ((typeof js === 'string') !== jj.startsWith('COMPILE')) { bad++; console.log('MISMATCH', key, js, '|', jj.slice(0, 80), '|', formula); } else ok++; continue; }
  const jvals = jj.split(',');
  let fine = true, where = '';
  jvals.forEach((s, i) => { const a = js[i]; if (typeof a === 'string' || ['NaN', 'Inf', '-Inf', 'EXC'].includes(s)) { if (String(a) !== s) { fine = false; where = where || `${i}: js=${a} java=${s}`; } return; } const b = +s; if (Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(b))) { fine = false; where = where || `${i}: js=${a} java=${b}`; } });
  if (fine) ok++; else { bad++; console.log('DIFF', key, where, '|', formula); }
}
console.log(`plot formulas: ${ok} / ${ok + bad} match JWildfire`);
process.exit(bad ? 1 : 0);
