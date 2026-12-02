// meshes.js — the text files the 3D mesh variations read: OBJ meshes (obj_mesh_primitive_wf's primitives, the OBJ
// files of obj_mesh_wf and dla3d_wf) and lsystem3D_js's presets.
//
// JWildfire reads its primitives (and the L-system presets) from its class path and a user's OBJ file from the disk.
// Campfire has the primitives in assets/jwildfire/mesh (gzipped, as JWildfire ships them), and a user's OBJ file is
// picked in the Transforms panel and kept for this session under its file name, which is all a flame file holds
// (as JWildfire's). The translated variations ask RessourceManager (tools/jwf_more/stub/.../RessourceManager.java)
// for the texts: getBundledText(class path) and getObjText(file name). Fetching is asynchronous in a browser, so a
// flame's texts are fetched before it renders (ensureFlameMeshes, in the page and in every render worker); in node
// (tests, tools/jwf_more) they're read on the spot. A text that isn't there makes the variation use its default
// mesh (a cube), as a missing file does in JWildfire.
import { EXTRA_CLASSES as MORE } from './morevars.js';
import { PLOT_PRESETS } from './plotpresets.js';
import { compileJavaMethods } from './formula.js';

const NODE = typeof process !== 'undefined' && !!(process.versions && process.versions.node) && typeof window === 'undefined' && typeof self === 'undefined';
const nodeLib = NODE ? { fs: await import('node:fs'), zlib: await import('node:zlib') } : null;

const ASSETS = new URL('../../assets/jwildfire/mesh/', import.meta.url);
// obj_mesh_primitive_wf's primitives, in JWildfire's order (its "primitive" parameter)
export const MESH_PRIMITIVES = ['ball', 'capsule', 'cone', 'diamond', 'torus', 'box', 'gear15', 'icosahedron', 'tetrahedron', 'octahedron', 'dodecahedron', 'wedge',
  'icosidodecahedron', 'cubeoctahedron', 'gears6a', 'gears6s', 'gears8a', 'gears8s', 'gears12a', 'gears12s', 'gears16a', 'gears16s', 'gears24a', 'gears24s', 'mandelbulb', 'drop'];
// the variations that read texts, and the resource that names a user's OBJ file
export const MESH_VARS = new Set(['obj_mesh_primitive_wf', 'obj_mesh_wf', 'lsystem3D_js', 'dla3d_wf']);
export const OBJ_RES = 'OBJ_MESH';

const PREFIX = 'org/jwildfire/create/tina/variation/mesh/';
const bundleKey = (p) => { const i = String(p).indexOf('org/jwildfire/'); return i >= 0 ? String(p).slice(i) : String(p); };
const bundled = new Map();   // class path -> text
const user = new Map();      // file name -> text (this session)
const missing = new Set(), bad = new Set(); // asked for and not here (browser) / failed to load
const fetching = new Map();

function registerBundled(key, text) {
  bundled.set(key, text);
  if (MORE.RessourceManager && MORE.RessourceManager.addText) MORE.RessourceManager.addText(key, text);
}
function registerUser(name, text) {
  user.set(name, text);
  if (MORE.RessourceManager && MORE.RessourceManager.addText) MORE.RessourceManager.addText(name, text);
}
// the meshes the variations built from texts that weren't there yet (their default cube) go
let generation = 0;
function dropCaches() { generation++; try { MORE.RessourceManager.clearRessources(''); } catch (e) { } }
// changes whenever a text arrives (the GPU's mesh tables, engine/gpu/gputables.js, are kept per generation)
export function meshGeneration() { return generation; }

const assetName = (key) => key.startsWith(PREFIX) && !key.slice(PREFIX.length).includes('/') ? key.slice(PREFIX.length) + '.gz' : null;
function loadSync(key) {
  const f = assetName(key);
  if (!f) return;
  try { registerBundled(key, nodeLib.zlib.gunzipSync(nodeLib.fs.readFileSync(new URL(f, ASSETS))).toString('latin1')); } catch (e) { }
}
async function gunzipText(r) {
  if (typeof DecompressionStream === 'function') return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  throw new Error('no gzip decoder here');
}
async function loadAsync(key) {
  const f = assetName(key);
  if (!f) throw new Error('not bundled: ' + key);
  if (!fetching.has(key)) fetching.set(key, (async () => {
    const r = await fetch(new URL(f, ASSETS));
    if (!r.ok) throw new Error(f);
    registerBundled(key, await gunzipText(r));
  })().finally(() => fetching.delete(key)));
  return fetching.get(key);
}

// RessourceManager.getBundledText / getObjText: note (browser) or load (node) a text that isn't there yet; and what the
// JavaScript of knots3D / sattractor3D gets in place of JWildfire's janino and preset files (tools/jwf_more/jsonly):
// the formula compiler (formula.js compileJavaMethods) and the presets JWildfire parsed (plotpresets.js). M: the
// translated classes (morevars.js; tools/jwf_more/casecheck.mjs hooks the module it checks the same way)
export function hookTexts(M) {
  hookFormulas(M);
  const R = M && M.RessourceManager;
  if (!R || !R.getBundledText || R.getBundledText.campfireHook) return;
  const origB = R.getBundledText, origO = R.getObjText;
  R.getBundledText = function (p) {
    const key = bundleKey(p);
    if (!bundled.has(key)) { if (nodeLib) loadSync(key); else missing.add(key); }
    if (M !== MORE && bundled.has(key) && !R.hasText(key)) R.addText(key, bundled.get(key));
    return origB.call(this, p);
  };
  R.getObjText = function (name) {
    if (M !== MORE && user.has(name) && !R.hasText(name)) R.addText(name, user.get(name));
    return origO.call(this, name);
  };
  R.getBundledText.campfireHook = true;
}
function hookFormulas(M) {
  if (!M) return;
  const D = M.PresetData;
  if (D && !D.campfireHook) {
    const pre = (t, id) => PLOT_PRESETS[t] && PLOT_PRESETS[t].presets[String(id)];
    D.has = (t, id) => !!pre(t, id);
    D.num = (t, id, k) => { const p = pre(t, id); return p && typeof p[k] === 'number' ? p[k] : 0.0; };
    D.str = (t, id, k) => { const p = pre(t, id); return p && typeof p[k] === 'string' ? p[k] : null; };
    D.minId = (t) => (PLOT_PRESETS[t] ? PLOT_PRESETS[t].minId : 0) | 0;
    D.maxId = (t) => (PLOT_PRESETS[t] ? PLOT_PRESETS[t].maxId : 0) | 0;
    D.campfireHook = true;
  }
  for (const n of ['Knots3DFormulaEvaluator', 'SAttractor3DFormulaEvaluator']) {
    const E = M[n];
    if (!E || E.compile.campfireHook) continue;
    E.compile = function (code) {
      const m = compileJavaMethods(code);
      const ev = new E();
      for (const k of ['evaluateX', 'evaluateY', 'evaluateZ']) if (m[k]) ev[k] = m[k];
      return ev;
    };
    E.compile.campfireHook = true;
  }
}
hookTexts(MORE);

function meshVars(flame) {
  const out = [];
  for (const L of flame.layers || []) for (const xf of [...(L.xforms || []), ...(L.finalXForms || [])]) for (const v of xf.variations || []) if (MESH_VARS.has(v.name)) out.push([v, L]);
  return out;
}
export function flameUsesMeshes(flame) { return meshVars(flame).length > 0; }

// the texts of JWildfire's the flame's variations read: obj_mesh_primitive_wf's primitive, lsystem3D_js's presets
// (when a preset is chosen)
export function flameBundledTexts(flame) {
  const out = new Set();
  for (const [v] of meshVars(flame)) {
    const p = v.params || {};
    if (v.name === 'obj_mesh_primitive_wf') {
      const i = Math.trunc(Number(p.primitive ?? 0));
      if (i >= 0 && i < MESH_PRIMITIVES.length) out.add(PREFIX + MESH_PRIMITIVES[i] + '.obj');
    } else if (v.name === 'lsystem3D_js' && Number(p.presetId ?? 0) > 0) out.add(PREFIX + 'lsystems3D.txt');
  }
  return [...out];
}
// what of that isn't here yet
export function missingTexts(flame) { return flameBundledTexts(flame).filter(k => !bundled.has(k) && !bad.has(k)); }
// fetch it; resolves true when something new arrived (render again)
export async function ensureFlameMeshes(flame) {
  const want = missingTexts(flame);
  if (!want.length) return false;
  await Promise.all(want.map(k => loadAsync(k).catch(() => { bad.add(k); })));
  dropCaches();
  return true;
}

// a user's OBJ file (obj_mesh_wf's obj_filename): its text under the file name, for this session
export async function loadObjFile(name, file) {
  const text = await file.text();
  registerUser(name, text);
  dropCaches();
  return objInfo(name);
}
// what an OBJ text holds (for the panel): vertices and faces, or null if it isn't loaded
export function objInfo(name) {
  const t = name && user.get(name);
  if (t === undefined || t === null) return null;
  let v = 0, f = 0;
  for (const m of t.matchAll(/^[ \t]*(v|f)[ \t]/gm)) { if (m[1] === 'v') v++; else f++; }
  return { vertices: v, faces: f };
}
// the user's OBJ files the flame names (sent to the render workers with the flame; JWildfire's own the workers fetch)
export function meshPayload(flame) {
  const out = [];
  const seen = new Set();
  for (const [v] of meshVars(flame)) for (const val of Object.values(v.res || {})) if (typeof val === 'string' && user.has(val) && !seen.has(val)) { seen.add(val); out.push({ name: val, text: user.get(val) }); }
  return out;
}
export function registerMeshes(list) {
  let fresh = false;
  for (const e of list || []) if (user.get(e.name) !== e.text) { registerUser(e.name, e.text); fresh = true; }
  if (fresh) dropCaches();
}
