// variation_report.mjs — write VARIATIONS.md: every JWildfire variation, whether Campfire runs it on the
// CPU and on the GPU, whether JWildfire itself has GPU code for it, and why a variation is missing.
// Usage: node tools/variation_report.mjs <JWildfire>/src/org/jwildfire/create/tina/variation [gpu.jsonl]
import fs from 'fs';
import path from 'path';
import { tokenize, parseClass, emitClass, Fail } from './jwf2js.mjs';
import { variationNames, createVariation } from '../engine/variations/registry.js';
import { GPU_VARS as GPU_VARS0 } from '../engine/gpu/gpuvars.js';
// the formula plots' GPU code is built from their formula at render time (engine/gpu/plotgpu.js): written for Campfire
const GPU_VARS = { ...GPU_VARS0 };
for (const n of ['parplot2d_wf', 'yplot2d_wf', 'yplot3d_wf', 'polarplot2d_wf', 'polarplot3d_wf', 'isosfplot3d_wf']) GPU_VARS[n] = { manual: true, plot: true };
// the sub-flames: their flame's transforms are compiled into the shader at render time (engine/gpu/glslgen.js)
for (const n of ['subflame_wf', 'pre_subflame_wf', 'ringsubflame', 'glynns3subfl']) GPU_VARS[n] = { manual: true, plot: true, subflame: true };
import { EXTRA_CLASSES } from '../engine/variations/extra.js';
// variations written for JWildfire that aren't in its repository yet (tools/jwf_extra): listed on their own
const EXTRA = new Map(Object.entries(EXTRA_CLASSES).map(([cls, C]) => [new C().getName(), cls]));

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [dir, gpuJsonl] = process.argv.slice(2);
if (!dir) { console.error('usage: node tools/variation_report.mjs <variation dir> [gpu.jsonl]'); process.exit(1); }

const ALLOWED = /tina\.base\.XForm;|tina\.base\.XYZPoint;|tina\.base\.Layer;|jwildfire\.base\.Tools;|mathlib\.MathLib|java\.io\.Serializable|DoubleWrapperWF|mathlib\.Complex;|odk\.lang\.FastMath;|java\.util\.(Random|List|ArrayList|LinkedList|Arrays|Map|HashMap|LinkedHashMap|TreeMap|Set|HashSet|Collections|Vector|concurrent\.ConcurrentHashMap);|import static java\.lang\.(Strict)?Math\.|import static org\.jwildfire\.base\.Tools\.|java\.lang\.Math;|hehl\.gl\.(Complex|Msg);|org\.nfunk\.jep\.type\.Complex;|create\.tina\.variation\.FlameTransformationContext;|java\.util\.EnumSet;/;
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
  if (/glsl|GLSL/.test(s)) r.push("JWildfire's GLSL-style helper classes (js.glsl vec2 / vec3 / G)");
  if (/janino|Janino|Evaluator|parser|Parser|Expression/i.test(s)) r.push('formula parser');
  if (/subflame|SubFlame|base\.Flame;|FlameRenderer|RenderInfo/.test(s)) r.push('sub-flames / the renderer');
  if (/WFFuncPresets|Preset/.test(s)) r.push('presets');
  if (/svg|SVG/i.test(s)) r.push('SVG');
  if (/java\.math\.BigInteger/.test(s)) r.push('BigInteger');
  if (/java\.util\.(\*|regex|Stack|Iterator|Deque|Queue)/.test(s)) r.push('more of java.util');
  if (/java\.io\.(\*|File|Reader|Stream)/.test(s)) r.push('file input');
  const other = imps.filter(i => /create\.tina\.variation\.(?!Variation|Flame|Ressource)\w+Func\b/.test(i));
  if (other.length) r.push('code from another variation (' + [...new Set(other.map(i => i.match(/variation\.(\w+)Func/)[1]))].join(', ') + ')');
  if (/import static/.test(s) && !r.length) r.push('static imports from other JWildfire classes');
  if (/RandomGenerator/.test(s)) r.push("JWildfire's seeded random generator (Marsaglia)");
  if (!r.length) r.push('JWildfire classes: ' + imps.map(i => i.split('.').pop().replace(';', '')).slice(0, 3).join(', '));
  return 'needs ' + [...new Set(r)].join('; ');
}

// the variation package and its sub-packages (plot/, mesh/, iflames/)
const files = fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory()
  ? fs.readdirSync(path.join(dir, e.name)).filter(f => /Func\d*\.java$/.test(f)).map(f => e.name + '/' + f)
  : (/Func\d*\.java$/.test(e.name) ? [e.name] : [])).sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
const rows = [];
const parsed = new Map();
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  if (/^public\s+abstract\s+class\b/m.test(src)) continue; // a nested abstract class doesn't count
  const names = [...src.matchAll(/getName\(\)\s*\{\s*return\s+"([^"]+)"/g)].map(m => m[1]);
  const nameConst = src.match(/\bNAME\s*=\s*"([^"]+)"/);
  const name = names[0] || (nameConst && nameConst[1]) || (() => { const m = src.match(/getName\(\)\s*\{\s*return\s+(\w+)\s*;/); if (m) { const c = src.match(new RegExp(m[1] + '\\s*=\\s*"([^"]+)"')); return c && c[1]; } return null; })();
  if (!name) continue;
  const jwfGpu = /VARTYPE_SUPPORTS_GPU/.test(src) || gpuSnippet.get(name) === true;
  const cls = path.basename(f).replace('.java', '');
  const imps = (src.match(/^import\s+[^;]+;/gm) || []).filter(i => !ALLOWED.test(i));
  let why = '';
  if (!campfire.has(name)) {
    if (/\w+Runner\.compile\(/.test(src) && !/janino/.test(imps.join(' '))) why = 'needs Java compiler (user code)' + (imps.length ? '; ' + importReason(imps).slice(6) : '');
    else if (/extends\s+AbstractOBJMeshWFFunc/.test(src)) why = 'needs 3D mesh (builds on the OBJ mesh variation)' + (imps.length ? '; ' + importReason(imps).slice(6) : '');
    else if (imps.length) why = importReason(imps);
    else if (valFail.has(cls)) why = 'translation differs from the Java output';
    else if (/getPriority\(\)\s*\{\s*return\s+-?2\s*;/.test(src)) why = 'pre/post inverse (needs inverse-transform support)';
    else {
      try { parsed.set(cls, parseClass(tokenize(src), f)); } catch (e) { why = 'translator: ' + (e instanceof Fail ? e.message : 'crash'); }
      if (!why) why = 'translator: not handled yet';
    }
  }
  if (why.startsWith('needs ')) {
    let parts = [...new Set(why.slice(6).split('; '))];
    if (parts.some(x => x.startsWith('3D mesh ('))) parts = parts.filter(x => x !== '3D mesh');
    why = 'needs ' + parts.join('; ');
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
// the j2js build's reasons (tools/jwf_more/build.mjs) replace the older translator's
const moreFail = fs.existsSync(path.join(root, 'tests/more_fail.json')) ? new Map(JSON.parse(fs.readFileSync(path.join(root, 'tests/more_fail.json'), 'utf8'))) : new Map();
for (const r of rows) if (!r.cpu && r.why.startsWith('translator') && moreFail.has(r.cls)) r.why = 'translator: ' + moreFail.get(r.cls).slice(0, 70);
// reasons the import scan can't see
const WHY = { SunflowerVoroniFunc: 'needs QuickHull3D (megamu Voronoi) exactly as JWildfire\'s quickhull3d 1.4 jar runs it; the published source differs from that jar',
  MSTruchetFunc: 'needs java.awt drawing (it paints its tiles with antialiased Graphics2D shapes, then reads the picture)' };
for (const r of rows) if (!r.cpu && WHY[r.cls]) r.why = WHY[r.cls];
// names Campfire knows that the file scan missed (e.g. two names in one file)
// Campfire's own variations (not JWildfire's): listed apart, below the counts
const CAMPFIRE_OWN = new Set(['quad_cf']);
for (const n of campfire) if (!EXTRA.has(n) && !CAMPFIRE_OWN.has(n) && !rows.some(r => r.name === n)) rows.push({ name: n, cpu: true, gpu: !!GPU_VARS[n], jwfGpu: false, why: '' });
rows.sort((a, b) => a.name.localeCompare(b.name));

const yes = (b) => b ? '✓' : '';
const nAuto = rows.filter(r => r.cpu && r.gpu && GPU_VARS[r.name].auto).length;
const nManual = rows.filter(r => r.cpu && r.gpu && GPU_VARS[r.name].manual && !GPU_VARS[r.name].plot).length;
const nPlot = rows.filter(r => r.cpu && r.gpu && GPU_VARS[r.name].plot).length;
const nCpu = rows.filter(r => r.cpu).length, nGpu = rows.filter(r => r.gpu).length, nMiss = rows.filter(r => !r.cpu).length;
const gpuNote = (r) => !r.cpu ? '' : r.gpu ? (GPU_VARS[r.name].auto ? 'GPU: generated by Campfire from the Java code' : GPU_VARS[r.name].manual ? 'GPU: written for Campfire' : '') : r.jwfGpu ? (gpuFail.has(r.name) ? 'GPU: JWildfire GPU code differs from its Java code' : 'GPU: JWildfire GPU code not translated') : 'GPU: no GPU code in JWildfire';
const tally = new Map();
const reasonKey = (why) => why.replace(/^needs (.*)/, (m, a) => 'needs ' + a.split('; ')[0].replace(/^JWildfire classes:.*/, 'other JWildfire classes').replace(/^code from another variation.*/, 'code from another variation')).replace(/^translator: .*/, "translator can't handle the code yet");
for (const r of rows.filter(r => !r.cpu)) { const k = reasonKey(r.why); tally.set(k, (tally.get(k) || 0) + 1); }
const version = (fs.readFileSync(path.join(root, 'main.js'), 'utf8').match(/const VERSION = '([^']+)'/) || [])[1] || '?';
const nJwf = nGpu - nAuto - nManual - nPlot;
const gpuSrc = (r) => !r.gpu ? '' : GPU_VARS[r.name].subflame ? 'hand-written, from its flame' : GPU_VARS[r.name].plot ? 'hand-written, from the formula' : GPU_VARS[r.name].auto ? 'generated' : GPU_VARS[r.name].manual ? 'hand-written' : 'JWildfire';
// what of a variation written for JWildfire stays on the CPU
const EXTRA_NOTE = { polyhedral_sphere: '; projection 5 (sphere chain) stays on the CPU: it remembers the variation\'s own recent outputs' };
const FORMULA_PLOTS = new Set(['parplot2d_wf', 'yplot2d_wf', 'yplot3d_wf', 'polarplot2d_wf', 'polarplot3d_wf', 'isosfplot3d_wf']);
// CPU only by nature: what a GPU walker can't reproduce
const CPU_ONLY_WHY = { curliecue2: 'walks one curve a step per call, whatever the input point (the picture grows with the number of steps each CPU thread takes; GPU walkers would each start the curve over)' };
const cpuOnlyWhy = (r) => CPU_ONLY_WHY[r.name] || (FORMULA_PLOTS.has(r.name) ? "JWildfire builds its GPU code from the formula at render time; Campfire doesn't yet" : r.jwfGpu ? (gpuFail.has(r.name) ? "JWildfire's GPU code doesn't match its Java code" : "JWildfire's GPU code doesn't translate yet") : 'no GPU code in JWildfire, not converted yet');
const onGpu = rows.filter(r => r.cpu && r.gpu), cpuOnly = rows.filter(r => r.cpu && !r.gpu), missing = rows.filter(r => !r.cpu);
const tbl = (head, list, cells) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n` + list.map(r => `| ${cells(r).join(' | ')} |`).join('\n');
let md = `# Variations

Every JWildfire variation and what Campfire does with it, for Campfire **v${version}**. Generated by \`tools/variation_report.mjs\` from JWildfire's sources; regenerate it after a build (see *Variations* and *GPU* in the README).

| | Count |
|---|--:|
| JWildfire variations | ${rows.length} |
| In Campfire (CPU) | **${nCpu}** |
| &nbsp;&nbsp;also on the GPU | **${nGpu}** |
| &nbsp;&nbsp;&nbsp;&nbsp;from JWildfire's own GPU code | ${nJwf} |
| &nbsp;&nbsp;&nbsp;&nbsp;generated from the Java code (\`tools/java2gpu.mjs\`, \`tools/j2gpu.mjs\`) | ${nAuto} |
| &nbsp;&nbsp;&nbsp;&nbsp;written by hand for Campfire (\`tools/gpu_manual/\`) | ${nManual} |
| &nbsp;&nbsp;&nbsp;&nbsp;built at render time: the formula plots from their formula (\`engine/gpu/plotgpu.js\`), the sub-flames from their flame (\`engine/gpu/glslgen.js\`) | ${nPlot} |
| &nbsp;&nbsp;CPU only | ${cpuOnly.length} |
| Not in Campfire yet | ${nMiss} |

Every variation in Campfire gave the same output as JWildfire's compiled Java on the same inputs: most are translated from the Java automatically; the six formula plots (parplot2d_wf, yplot2d_wf, yplot3d_wf, polarplot2d_wf, polarplot3d_wf, isosfplot3d_wf) are ported by hand. Every GPU version was checked against the CPU version (the formula plots, whose GPU code is built from the formula at render time, by whole renders of their presets and of custom formulas; the four sub-flame variations, whose GPU code is built from their flame, by whole renders of test flames in \`tests/subflame\`). A flame that uses a CPU-only variation renders on the CPU (the status bar says **CPU (fallback)**).\n\nCampfire's own (not counted above): **quad_cf**, a variation per quadrant (any of the ones above, with its own parameters); it runs on the GPU when its four quadrant variations do.

Jump to: [On the GPU](#on-the-gpu) · [CPU only](#cpu-only) · [Not in Campfire yet](#not-in-campfire-yet) · [Not in JWildfire yet](#not-in-jwildfire-yet)

## On the GPU

${onGpu.length} variations. *GPU code* says where the GPU version comes from.

${tbl(['Variation', 'GPU code'], onGpu, r => [r.name, gpuSrc(r)])}

## CPU only

${cpuOnly.length} variations run in Campfire on the CPU only.

${tbl(['Variation', 'Why not on the GPU'], cpuOnly, r => [r.name, cpuOnlyWhy(r)])}

## Not in Campfire yet

${nMiss} variations. Main reasons:

${[...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

${tbl(['Variation', 'JWildfire has GPU code', 'Why not yet'], missing, r => [r.name, r.jwfGpu ? '✓' : '', r.why])}

## Not in JWildfire yet

${EXTRA.size} variations written for JWildfire (by Brad Stefanov) that aren't in its repository yet. Campfire has their Java sources in \`tools/jwf_extra/\` and translates them with \`tools/j2js.mjs\`; \`tools/build_extra.sh\` checks the translation against the compiled Java (not counted above). When JWildfire includes one, its own translation takes over.

${tbl(['Variation', 'Class', 'GPU'], [...EXTRA].sort((a, b) => a[0].localeCompare(b[0])).map(([name, cls]) => ({ name, cls })), r => [r.name, r.cls, GPU_VARS[r.name] ? (['inversion3D', 'kleinian3D'].includes(r.name) ? 'its own GPU code (in the Java source)' : 'written for Campfire' + (EXTRA_NOTE[r.name] || '')) : 'CPU only'])}
`;
fs.writeFileSync(path.join(root, 'VARIATIONS.md'), md);
fs.writeFileSync(path.join(root, 'tests/variations.csv'), 'variation,campfire_cpu,campfire_gpu,jwildfire_gpu,notes\n' + rows.map(r => [r.name, r.cpu ? 1 : 0, r.gpu ? 1 : 0, r.jwfGpu ? 1 : 0, JSON.stringify(r.cpu ? (r.gpu ? 'GPU code: ' + gpuSrc(r) : cpuOnlyWhy(r)) : r.why)].join(',')).join('\n') + '\n');
console.log(`${rows.length} JWildfire variations, ${nCpu} CPU, ${nGpu} GPU, ${nMiss} missing`);
console.log([...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${v}  ${k}`).join('\n'));
