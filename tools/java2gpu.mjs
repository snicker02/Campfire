// java2gpu.mjs — write GPU snippets (in the same C dialect as JWildfire's own GPU code) for variations
// JWildfire has no GPU code for, straight from their Java source. tools/gpu_build.mjs then translates them
// to GLSL and keeps only the ones that match the CPU version.
// Handles variations whose transform() is plain arithmetic on the points, the parameters and values that
// init() derives from the parameters. Anything else (state kept between iterations, helper objects, arrays,
// other methods) is skipped.
// Usage: node tools/java2gpu.mjs <JWildfire>/src/org/jwildfire/create/tina/variation out.jsonl
import fs from 'fs';
import path from 'path';
import { tokenize, parseClass } from './jwf2js.mjs';
import { variationNames, createVariation, variationInfo } from '../engine/variations/registry.js';
import { GPU_VARS } from '../engine/gpu/gpuvars.js';

const [dir, outFile] = process.argv.slice(2);
if (!dir || !outFile) { console.error('usage: node tools/java2gpu.mjs <variation dir> out.jsonl'); process.exit(1); }

class Skip extends Error {}
const skip = (m) => { throw new Skip(m); };

// MathLib / Math names -> names the GPU dialect (tools/cuda2glsl.mjs) knows
const FN = {
  sin: 'sinf', cos: 'cosf', tan: 'tanf', asin: 'asinf', acos: 'acosf', atan: 'atanf', atan2: 'atan2f', sinh: 'sinhf', cosh: 'coshf', tanh: 'tanhf',
  exp: 'expf', log: 'logf', log10: 'log10f', pow: 'powf', sqrt: 'sqrtf', sqr: 'sqrf', fabs: 'fabsf', abs: 'fabsf', iabs: 'abs', floor: 'floorf', ceil: 'ceilf',
  trunc: 'truncf', frac: 'fracf', fmod: 'fmodf', rint: 'rintf', round: 'j_round', min: 'fminf', max: 'fmaxf', iMin: 'min', iMax: 'max', hypot: 'hypotf',
  asinh: 'asinhf', acosh: 'acoshf', atanh: 'atanhf', cbrt: 'cbrtf', expm1: 'expm1f', log1p: 'log1pf', signum: 'j_signum', sign: 'j_sign', erf: 'erff',
  toRadians: 'j_rad', toDegrees: 'j_deg',
};
const CONST = { M_PI: 'PI', PI: 'PI', M_PI_2: 'M_PI_2_F', M_PI_4: 'M_PI_4_F', M_1_PI: 'M_1_PI_F', M_2_PI: 'M_2_PI_F', M_2PI: '(2.0*PI)', M_1_2PI: '(0.5*M_1_PI_F)', M_SQRT2: 'M_SQRT2', M_E: 'M_E', E: 'M_E', EPSILON: '1.0e-8', SMALL_EPSILON: '1.0e-30' };
const PRECALC = (p) => ({
  getPrecalcSqrt: `sqrtf(${p.x}*${p.x}+${p.y}*${p.y})`, getPrecalcSumsq: `(${p.x}*${p.x}+${p.y}*${p.y})`,
  getPrecalcAtan: `atan2f(${p.x},${p.y})`, getPrecalcAtanYX: `atan2f(${p.y},${p.x})`,
  getPrecalcSinA: `(${p.x}/sqrtf(${p.x}*${p.x}+${p.y}*${p.y}))`, getPrecalcCosA: `(${p.y}/sqrtf(${p.x}*${p.x}+${p.y}*${p.y}))`,
});
const COEF = { '00': 'a', '10': 'b', '20': 'c', '01': 'd', '11': 'e', '21': 'f' };

function closeParen(toks, i) { let d = 0; for (let k = i; k < toks.length; k++) { if (toks[k].v === '(') d++; else if (toks[k].v === ')') { d--; if (d === 0) return k; } } skip('paren'); }

// one Java method body -> GPU C text
function convert(toks, ctx) {
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], v = t.v, nx = toks[i + 1], nn = toks[i + 2];
    if (t.t === 'str' || t.t === 'char') skip('string');
    if (v === 'this' && nx && nx.v === '.') { i++; continue; }
    if (v === 'final') continue;
    if (v === 'double' || v === 'float') { out.push('float'); continue; }
    if (v === 'boolean') { out.push('bool'); continue; }
    if (v === 'long') { out.push('int'); continue; }
    if (v === 'new' || v === '[' || v === 'instanceof' || v === 'switch' && false) skip(v);
    if ((v === 'pAffineTP' || v === 'pVarTP') && nx && nx.v === '.') {
      const pt = v === 'pVarTP' || ctx.post ? { x: '__px', y: '__py', z: '__pz' } : { x: '__x', y: '__y', z: '__z' };
      const m = nn.v;
      if (m === 'x' || m === 'y' || m === 'z') { out.push(pt[m]); i += 2; continue; }
      if (m === 'color') { out.push('__pal'); i += 2; continue; }
      if (m === 'doHide') { out.push('__doHide'); i += 2; continue; }
      const pc = PRECALC(pt)[m];
      if (pc && toks[i + 3] && toks[i + 3].v === '(' && toks[i + 4].v === ')') { out.push(pc); i += 4; continue; }
      if (m === 'invalidate' && toks[i + 3].v === '(') { i = closeParen(toks, i + 3); if (toks[i + 1] && toks[i + 1].v === ';') i++; continue; }
      skip('point ' + m);
    }
    if (v === 'pAmount') { out.push('__' + ctx.name); continue; }
    if (v === 'pContext' && nx && nx.v === '.') {
      const m = nn.v;
      if (m === 'random') {
        const e = closeParen(toks, i + 3);
        if (e === i + 4) { out.push('RANDFLOAT()'); i = e; continue; }
        const inner = convert(toks.slice(i + 4, e), ctx);
        out.push(`((int)(RANDFLOAT()*(${inner})))`); i = e; continue;
      }
      if (m === 'isPreserveZCoordinate') { out.push(ctx.preserveZ ? 'true' : 'false'); i = closeParen(toks, i + 3); continue; }
      skip('context ' + m);
    }
    if (v === 'pXForm' && nx && nx.v === '.') {
      const m = /^get(XY)?(Post)?Coeff(\d\d)$/.exec(nn.v);
      if (!m || !COEF[m[3]]) skip('xform ' + nn.v);
      out.push('xform->' + (m[2] ? 'p' : '') + COEF[m[3]]); i = closeParen(toks, i + 3); continue;
    }
    if ((v === 'MathLib' || v === 'Math' || v === 'FastMath' || v === 'StrictMath') && nx && nx.v === '.') {
      const m = nn.v;
      if (CONST[m]) { out.push(CONST[m]); i += 2; continue; }
      if (FN[m]) { out.push(FN[m]); i += 2; continue; }
      skip('math ' + m);
    }
    if (v === 'Tools' && nx && nx.v === '.') {
      if (nn.v === 'FTOI') { out.push('j_ftoi'); i += 2; continue; }
      skip('Tools.' + nn.v);
    }
    if (t.t === 'id') {
      if (ctx.locals && ctx.locals.has(v)) { out.push(v); continue; }
      if (ctx.params.has(v)) { if (nx && (nx.v === '=' || nx.v === '+=' || nx.v === '-=' || nx.v === '++' || nx.v === '--')) skip('assigns a parameter'); out.push(ctx.inHelper ? `p_${ctx.params.get(v)}` : `__${ctx.name}_${ctx.params.get(v)}`); continue; }
      if (ctx.fields.has(v)) {
        if (ctx.inTransform && nx && /^(=|\+=|-=|\*=|\/=|\+\+|--)$/.test(nx.v)) skip('keeps state in ' + v);
        if (ctx.inTransform && i > 0 && /^(\+\+|--)$/.test(toks[i - 1].v)) skip('keeps state in ' + v);
        out.push('f_' + v); continue;
      }
      if (CONST[v]) { out.push(CONST[v]); continue; }
      // a helper method of the class: h_<name>(its arguments, then the parameters and fields it reads)
      if (ctx.helpers && ctx.helpers.has(v) && nx && nx.v === '(' && !(i > 0 && toks[i - 1].v === '.')) {
        const e = closeParen(toks, i + 1);
        const args = convert(toks.slice(i + 2, e), ctx).trim();
        const extra = ctx.helpers.get(v).uses.map(u => u.param ? (ctx.inHelper ? `p_${u.param}` : `__${ctx.name}_${u.param}`) : `f_${u.field}`);
        out.push(`h_${v}(${[args, ...extra].filter(Boolean).join(', ')})`);
        i = e; continue;
      }
      if (FN[v] && nx && nx.v === '(') { out.push(FN[v]); continue; }
      if (nx && nx.v === '(' && !['if', 'for', 'while', 'return', 'switch', 'sizeof'].includes(v) && !/^(float|int|bool|double)$/.test(v)) skip('call ' + v);
      if (/^[A-Z]/.test(v) && nx && nx.v === '.') skip('static ' + v);
    }
    if (v === '.' && t.t === 'op' && toks[i - 1] && toks[i - 1].t === 'id' && !/^\d/.test(toks[i - 1].v)) skip('member access');
    if (t.t === 'num') { out.push(v.replace(/[dDlL]$/, '').replace(/^(\d+)[fF]$/, '$1.0')); continue; }
    out.push(v);
  }
  return out.join(' ');
}

const names = new Set(variationNames());
const unusedFieldsOk = true;
const files = fs.readdirSync(dir).filter(f => f.endsWith('Func.java'));
const rows = [], why = {};
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  let ci;
  try { ci = parseClass(tokenize(src), f); } catch (e) { continue; }
  let inst;
  try { const C = Object.values(createVariation ? {} : {}); } catch (e) { }
  const nameM = src.match(/getName\(\)\s*\{\s*return\s+"([^"]+)"/);
  const name = nameM && nameM[1];
  if (!name || !names.has(name) || (GPU_VARS[name] && !GPU_VARS[name].auto)) continue;
  try {
    if (!['VariationFunc', 'SimpleVariationFunc'].includes(ci.base)) skip('base ' + ci.base);
    if (ci.innerClasses && ci.innerClasses.length) skip('inner classes');
    if (ci.methods.has('initOnce')) skip('initOnce');
    const tr = ci.methods.get('transform');
    if (!tr) skip('no transform');
    const extra = [...ci.methods.keys()].filter(m => !['transform', 'init', 'getName', 'getParameterNames', 'getParameterValues', 'setParameter', 'getPriority', 'getVariationTypes', 'getParameterAlternativeNames', 'dynamicParameterExpansion', 'getRessourceNames', 'getRessourceValues', 'setRessource', 'getRessourceType', 'getParameter', 'mutate', 'randomize', 'toString', 'getGPUCode', 'getGPUFunctions'].includes(m));
    // helper methods (plain number / bool arguments and result): GPU functions h_<name>; the parameters and fields
    // they read (directly or through other helpers) are passed as extra arguments
    const PRIM = { dbl: 'float', float: 'float', int: 'int', long: 'int', bool: 'bool', 'obj:void': 'void' };
    const helpers = new Map();
    for (const m of extra) {
      const md = ci.methods.get(m);
      if (md.static && false) skip('static helper');
      if (!PRIM[md.ret] || md.params.some(q => !PRIM[q.kind] || q.kind === 'obj:void')) skip('helper type ' + m);
      helpers.set(m, { md, uses: [], calls: new Set() });
    }
    const info = variationInfo(name);
    const pnames = info.params.map(p => p.name);
    // parameter fields, in getParameterValues() order
    const params = new Map();
    const gpv = ci.methods.get('getParameterValues');
    if (gpv) {
      const b = gpv.body;
      const ni = b.findIndex(t => t.v === '{');
      const vals = [];
      if (ni >= 0) { let d = 0, cur = []; for (let k = ni + 1; k < b.length; k++) { const v = b[k].v; if (v === '{' || v === '(') d++; if (v === '}' && d === 0) { if (cur.length) vals.push(cur); break; } if (v === '}' || v === ')') d--; if (v === ',' && d === 0) { vals.push(cur); cur = []; } else cur.push(b[k]); } }
      if (vals.length !== pnames.length) skip('parameter list');
      vals.forEach((tk, i) => { if (tk.length !== 1 || tk[0].t !== 'id' || !ci.fields.has(tk[0].v)) skip('parameter ' + pnames[i]); params.set(tk[0].v, pnames[i]); });
    } else if (pnames.length) skip('no getParameterValues');
    const fields = new Map();
    const decls = [];
    for (const [fn, fd] of ci.fields) {
      if (params.has(fn)) continue;
      if (fd.static && fd.final && (fd.dims || !/^(dbl|int|bool|long)$/.test(fd.kind) || /serialVersionUID|^PARAM_|^RESSOURCE_/.test(fn))) continue; // names, ids
      if (fd.dims) skip('array field ' + fn);
      if (!/^(dbl|int|bool|long)$/.test(fd.kind)) { if (fd.static && fd.final) continue; skip('field type ' + fn); }
      fields.set(fn, fd);
    }
    for (const [m, h] of helpers) {
      const own = new Set(h.md.params.map(q => q.name));
      const b = h.md.body;
      // locals declared in the body shadow fields (a type keyword, then the name)
      for (let k = 0; k + 1 < b.length; k++) if (/^(double|float|int|long|boolean)$/.test(b[k].v) && b[k + 1].t === 'id') own.add(b[k + 1].v);
      h.own = own;
      const seen = new Set();
      for (let k = 0; k < b.length; k++) {
        const t = b[k];
        if (t.t !== 'id' || own.has(t.v) || (k > 0 && b[k - 1].v === '.' && !(k > 1 && b[k - 2].v === 'this'))) continue;
        if (helpers.has(t.v) && b[k + 1] && b[k + 1].v === '(') { h.calls.add(t.v); continue; }
        if (params.has(t.v) && !seen.has('p' + t.v)) { seen.add('p' + t.v); h.uses.push({ param: params.get(t.v) }); }
        else if (fields.has(t.v) && !seen.has('f' + t.v)) { seen.add('f' + t.v); h.uses.push({ field: t.v }); }
      }
    }
    // the callees' needs, transitively; an order with callees first (GLSL has no forward use, no recursion)
    const order = [];
    const visit = (m, stack) => {
      if (stack.includes(m)) skip('recursive helper ' + m);
      if (order.includes(m)) return;
      const h = helpers.get(m);
      for (const c of h.calls) { visit(c, [...stack, m]); for (const u of helpers.get(c).uses) if (!h.uses.some(w => w.param === u.param && w.field === u.field)) h.uses.push(u); }
      order.push(m);
    };
    for (const m of helpers.keys()) visit(m, []);
    const helperFn = () => order.map(m => {
      const h = helpers.get(m);
      const ctx = { name, params, fields, preserveZ: false, post: false, inTransform: true, inHelper: true, helpers, locals: h.own };
      const args = [...h.md.params.map(q => `${PRIM[q.kind]} ${q.name}`), ...h.uses.map(u => u.param ? `float p_${u.param}` : `${fields.get(u.field).kind === 'int' || fields.get(u.field).kind === 'long' ? 'int' : fields.get(u.field).kind === 'bool' ? 'bool' : 'float'} f_${u.field}`)];
      const body = convert(h.md.body, ctx);
      if (/\b(pAffineTP|pVarTP|pContext|pAmount|__x|__y|__px|__py|__z|__pz|__pal|__doHide|RANDFLOAT)\b/.test(body)) skip('helper uses the point or random ' + m);
      return `__device__ ${PRIM[h.md.ret]} h_${m}(${args.join(', ')}) {\n${body}\n}`;
    }).join('\n');
    const prio = createVariation(name).getPriority();
    const build = (preserveZ) => {
      const ctx = { name, params, fields, preserveZ, post: prio > 0, inTransform: false, helpers };
      const lines = [];
      for (const [fn, fd] of fields) {
        const ty = fd.kind === 'int' || fd.kind === 'long' ? 'int' : fd.kind === 'bool' ? 'bool' : 'float';
        lines.push(`${ty} f_${fn} = ${fd.init ? convert(fd.init, ctx) : (ty === 'bool' ? 'false' : ty === 'int' ? '0' : '0.0')};`);
      }
      const init = ci.methods.get('init');
      if (init) {
        const body = convert(init.body, ctx);
        if (/RANDFLOAT/.test(body)) skip('random init');
        lines.push(`{ ${body} }`);
      }
      ctx.inTransform = true;
      let body = convert(tr.body, ctx);
      // an early "return;" with no loops around: run the body once in do { } while (false) and break out
      if (/\breturn\s*;/.test(body)) {
        if (/\b(for|while|do|switch)\b/.test(body)) skip('return inside a loop');
        body = `do { ${body.replace(/\breturn\s*;/g, 'break;')} } while (false);`;
      }
      lines.push(`{ ${body} }`);
      return lines.join('\n');
    };
    const code = build(false), codeZ = build(true);
    if (/\breturn\b/.test(code)) skip('return');
    rows.push({ cls: 'auto:' + ci.name, name, gpu: true, code, codeZ, fn: helpers.size ? helperFn() : '', auto: true });
  } catch (e) {
    if (!(e instanceof Skip)) throw e;
    const k = e.message.replace(/ \S+$/, '').slice(0, 40);
    if (process.env.J2G_WHY) console.log("WHY", name, "::", e.message.slice(0, 80));
    why[k] = (why[k] || 0) + 1;
  }
}
fs.writeFileSync(outFile, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(`wrote ${rows.length} GPU snippets for CPU-only variations`);
console.log(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `  ${v}  ${k}`).join('\n'));
