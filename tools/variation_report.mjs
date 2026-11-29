// variation_report.mjs — write VARIATIONS.md: every JWildfire variation, whether Campfire runs it on the
// CPU and on the GPU, whether JWildfire itself has GPU code for it, and why a variation is missing.
// Usage: node tools/variation_report.mjs <JWildfire>/src/org/jwildfire/create/tina/variation [gpu.jsonl]
import fs from 'fs';
import path from 'path';
import { tokenize, parseClass, emitClass, Fail } from './jwf2js.mjs';
import { variationNames, createVariation } from '../engine/variations/registry.js';
import { GPU_VARS } from '../engine/gpu/gpuvars.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [dir, gpuJsonl] = process.argv.slice(2);
if (!dir) { console.error('usage: node tools/variation_report.mjs <variation dir> [gpu.jsonl]'); process.exit(1); }

const ALLOWED = /tina\.base\.XForm;|tina\.base\.XYZPoint;|tina\.base\.Layer;|jwildfire\.base\.Tools;|mathlib\.MathLib|java\.io\.Serializable|DoubleWrapperWF|mathlib\.Complex;|odk\.lang\.FastMath;|java\.util\.(Random|List|ArrayList|LinkedList|Arrays|Map|HashMap|LinkedHashMap|TreeMap|Set|HashSet|Collections|Vector|concurrent\.ConcurrentHashMap);|import static java\.lang\.(Strict)?Math\.|import static org\.jwildfire\.base\.Tools\.|java\.lang\.Math;|hehl\.gl\.(Complex|Msg);|org\.nfunk\.jep\.type\.Complex;/;
const campfire = new Set(variationNames());
const valFail = new Map(JSON.parse(fs.readFileSync(path.join(root, 'tests/variation_fail.json'), 'utf8')));
const gpuFail = new Map(JSON.parse(fs.readFileSync(path.join(root, 'tests/gpu_fail.json'), 'utf8')).validate.map(r => [r.name, r.why || '']));
const gpuSnippet = new Map();
if (gpuJsonl && fs.existsSync(gpuJsonl)) for (const l of fs.readFileSync(gpuJsonl, 'utf8').trim().split('\n')) { const x = JSON.parse(l); if (x.name) gpuSnippet.set(x.name, !!(x.gpu && x.code)); }

// short, readable reasons for imports Campfire's runtime doesn't provide
function importReason(imps) {
  const s = imps.join(' ');
  const r = [];
  if (/janino/.test(s)) r.push('Java compiler (user code)');
  if (/awt|BufferedImage|ImageIO|SimpleImage|RasterTools|ImageReader|Pixel\b/.test(s)) r.push('image');
  if (/font|Font|Text/.test(s)) r.push('text / font');
  if (/mesh|Mesh|obj\b|OBJ|Face|Vertex/i.test(s)) r.push('3D mesh');
  if (/noise|Noise|perlin|Perlin|Voronoi|Cellular/i.test(s)) r.push('noise / Voronoi tools');
  if (/Complex/.test(s)) r.push('Complex numbers');
  if (/glsl|GLSL/.test(s)) r.push('GLSL helpers');
  if (/janino|Janino|Evaluator|parser|Parser|Expression/i.test(s)) r.push('formula parser');
  if (/subflame|SubFlame|Flame;|FlameTransformationContext|FlameRenderer|RenderInfo/.test(s)) r.push('sub-flame / renderer');
  if (/WFFuncPresets|Preset/.test(s)) r.push('presets');
  if (/svg|SVG/i.test(s)) r.push('SVG');
  if (/java\.util\.|java\.math\./.test(s)) r.push('Java collections / BigInteger');
  if (/import static/.test(s) && !r.length) r.push('static helper imports');
  if (/RandomGenerator/.test(s)) r.push("JWildfire's random generators");
  if (!r.length) r.push('JWildfire classes: ' + imps.map(i => i.split('.').pop().replace(';', '')).slice(0, 3).join(', '));
  return 'needs ' + [...new Set(r)].join(', ');
}

const files = fs.readdirSync(dir).filter(f => f.endsWith('Func.java')).sort();
const rows = [];
const parsed = new Map();
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  if (/\babstract\s+class\b/.test(src)) continue;
  const names = [...src.matchAll(/getName\(\)\s*\{\s*return\s+"([^"]+)"/g)].map(m => m[1]);
  const nameConst = src.match(/\bNAME\s*=\s*"([^"]+)"/);
  const name = names[0] || (nameConst && nameConst[1]) || (() => { const m = src.match(/getName\(\)\s*\{\s*return\s+(\w+)\s*;/); if (m) { const c = src.match(new RegExp(m[1] + '\\s*=\\s*"([^"]+)"')); return c && c[1]; } return null; })();
  if (!name) continue;
  const jwfGpu = /VARTYPE_SUPPORTS_GPU/.test(src) || gpuSnippet.get(name) === true;
  const cls = f.replace('.java', '');
  const imps = (src.match(/^import\s+[^;]+;/gm) || []).filter(i => !ALLOWED.test(i));
  let why = '';
  if (!campfire.has(name)) {
    if (/\w+Runner\.compile\(/.test(src) && !/janino/.test(imps.join(' '))) why = 'needs Java compiler (user code)' + (imps.length ? ', ' + importReason(imps).slice(6) : '');
    else if (imps.length) why = importReason(imps);
    else if (valFail.has(cls)) why = 'translation differs from the Java output';
    else if (/getPriority\(\)\s*\{\s*return\s+-?2\s*;/.test(src)) why = 'pre/post inverse (needs inverse-transform support)';
    else {
      try { parsed.set(cls, parseClass(tokenize(src), f)); } catch (e) { why = 'translator: ' + (e instanceof Fail ? e.message : 'crash'); }
      if (!why) why = 'translator: not handled yet';
    }
  }
  rows.push({ name, cpu: campfire.has(name), gpu: !!GPU_VARS[name], jwfGpu, why, cls });
}
// translator reasons for the remaining ones, with every parsed class available as a base
const all = new Map();
for (const f of files) { try { const ci = parseClass(tokenize(fs.readFileSync(path.join(dir, f), 'utf8')), f); all.set(ci.name, ci); } catch (e) { } }
for (const r of rows) {
  if (r.why !== 'translator: not handled yet') continue;
  const ci = all.get(r.cls);
  if (!ci) { r.why = 'translator: parse'; continue; }
  try { emitClass(ci, all); r.why = 'translator: base class not supported'; } catch (e) { r.why = 'translator: ' + (e instanceof Fail ? e.message : 'crash').replace(/ at .*/, '').slice(0, 60); }
}
// names Campfire knows that the file scan missed (e.g. two names in one file)
for (const n of campfire) if (!rows.some(r => r.name === n)) rows.push({ name: n, cpu: true, gpu: !!GPU_VARS[n], jwfGpu: false, why: '' });
rows.sort((a, b) => a.name.localeCompare(b.name));

const yes = (b) => b ? '✓' : '';
const nAuto = rows.filter(r => r.cpu && r.gpu && GPU_VARS[r.name].auto).length;
const nManual = rows.filter(r => r.cpu && r.gpu && GPU_VARS[r.name].manual).length;
const nCpu = rows.filter(r => r.cpu).length, nGpu = rows.filter(r => r.gpu).length, nMiss = rows.filter(r => !r.cpu).length;
const gpuNote = (r) => !r.cpu ? '' : r.gpu ? (GPU_VARS[r.name].auto ? 'GPU: generated by Campfire from the Java code' : GPU_VARS[r.name].manual ? 'GPU: written for Campfire' : '') : r.jwfGpu ? (gpuFail.has(r.name) ? 'GPU: JWildfire GPU code differs from its Java code' : 'GPU: JWildfire GPU code not translated') : 'GPU: no GPU code in JWildfire';
const tally = new Map();
for (const r of rows.filter(r => !r.cpu)) { const k = r.why.replace(/^needs (.*)/, (m, a) => 'needs ' + a.split(',')[0].replace(/^JWildfire classes:.*/, 'other JWildfire classes')).replace(/^translator: .*/, 'translator limits'); tally.set(k, (tally.get(k) || 0) + 1); }
let md = `# Variations

Every JWildfire variation and whether Campfire has it. Generated by \`tools/variation_report.mjs\` from JWildfire's sources.

- **${rows.length}** JWildfire variations
- **${nCpu}** in Campfire (CPU). Each one is a translation of the Java code, checked against the compiled Java on the same inputs.
- **${nGpu}** of those also run on Campfire's GPU renderer, checked against the CPU version. **${nGpu - nAuto - nManual}** are translated from JWildfire's own GPU code; **${nAuto}** have no GPU code in JWildfire and are generated by Campfire from the Java code (\`tools/java2gpu.mjs\`); **${nManual}** written by hand for Campfire (\`tools/gpu_manual.jsonl\`). A flame that uses any other variation renders on the CPU.
- **${nMiss}** are not in Campfire yet. Main reasons:
${[...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `  - ${k}: ${v}`).join('\n')}

Columns: **CPU** / **GPU** = runs in Campfire on that renderer; **JWF GPU** = JWildfire itself has GPU code for it.

| Variation | CPU | GPU | JWF GPU | Notes |
|---|:-:|:-:|:-:|---|
${rows.map(r => `| ${r.name} | ${yes(r.cpu)} | ${yes(r.gpu)} | ${yes(r.jwfGpu)} | ${r.cpu ? gpuNote(r) : r.why} |`).join('\n')}
`;
fs.writeFileSync(path.join(root, 'VARIATIONS.md'), md);
fs.writeFileSync(path.join(root, 'tests/variations.csv'), 'variation,campfire_cpu,campfire_gpu,jwildfire_gpu,notes\n' + rows.map(r => [r.name, r.cpu ? 1 : 0, r.gpu ? 1 : 0, r.jwfGpu ? 1 : 0, JSON.stringify(r.cpu ? gpuNote(r) : r.why)].join(',')).join('\n') + '\n');
console.log(`${rows.length} JWildfire variations, ${nCpu} CPU, ${nGpu} GPU, ${nMiss} missing`);
console.log([...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${v}  ${k}`).join('\n'));
