// main.js — Campfire app controller.
import { newFlame, newLayer, newXForm, newVariation, cloneFlame, identity6, PALETTE_SIZE } from './engine/flame.js';
import { parseFlames, flameToXML, parseGradientFile } from './engine/flamexml.js';
import { Renderer } from './engine/renderer.js';
import { GPURenderer, gpuSupport, gpuFlameProblems } from './engine/gpu/gpurenderer.js';
import { gpuDOF } from './engine/gpu/glslgen.js';
import { DOF_SHAPES, DOF_SHAPE_NAMES, DOF_SHAPE_LABELS, dofActive, dofShapeOf, applyDOFShapeDefaults } from './engine/dofshapes.js';
import { buildSolid } from './ui/solidpanel.js';
import { QUADS, QUAD_LABELS, QUAD_NAME, parseSub, subText, QUAD_COLOR_DEFAULTS } from './engine/variations/quadcf.js';
import { variationNames, variationInfo, defaultParams, variationCount, hasVariation, resolveName, createVariation, newVariationState, variationResources, applyResources, isDynamicVariation, canRandomize, randomizeVariation } from './engine/variations/registry.js';
import { ensureFlameImages, flameUsesImages, imageInfo, fileToHex, resType, loadNamedImage, namedImageInfo, IMAGE_RES, IMAGE_NAME_RES } from './engine/variations/images.js';
import { loadObjFile, objInfo, MESH_PRIMITIVES, OBJ_RES } from './engine/variations/meshes.js';
import { paramChoices, choiceText } from './engine/variations/choices.js';
import { SCRIPT_LIST } from './engine/scripts/list.js';
import { GENERATOR_LIST, SYMMETRY_LIST, GRADIENT_LIST } from './engine/randgen/list.js';
import { GENERATORS, goodRandomFlame, mutateFlame, fitView, randomPalette, PALETTE_PRESETS, presetPalette, NICE, randomVariation, flameQuality } from './engine/random.js';
import { buildBar, buildTriStrip, buildStart, buildSaving, FlameGallery, NO_PICTURE } from './ui/simple.js';
import { MutationGrid } from './ui/mutgrid.js';
import { KERNEL_NAMES } from './engine/filters.js';
import { el, numRow, selectRow, toast, download, fmtNum } from './ui/widgets.js';
import { initTabs } from './ui/tabs.js';
import { buildSymmetry, buildConformal, buildEffects } from './ui/extpanels.js';
import { traceContours, contoursSVG } from './engine/relief.js';
import { COLOR_TYPES } from './engine/colortypes.js';
import { Overlay } from './ui/overlay.js';
import { openVarRef } from './ui/varref.js';
import { GRID_TYPES, GRID_DEFAULTS, GRID_USES } from './ui/grid.js';
import { applyFrame, renderFlame, frameFlame, snapshot, record, deleteKeysAt, DEFAULT_FRAME_COUNT } from './engine/motion.js';
import { AnimPanel } from './ui/animpanel.js';
import { pickEncoder, VideoWriter, videoBitrate, canEncodeVideo } from './engine/video/video.js';
import { ZipWriter } from './engine/video/zip.js';

const VERSION = '0.14.0';
const LS_LAST = 'campfire.last';
const VIEW_KEYS = ['centreX', 'centreY', 'pixelsPerUnit', 'camZoom', 'camRoll', 'camPitch', 'camYaw', 'camBank', 'camPerspective'];
const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ app state
const app = {
  flame: null,
  layerIdx: 0,
  sel: { kind: 'x', i: 0 },
  showTriangles: false,
  editPost: false,
  editPlane: 'XY',             // which 2D slice of the 3D affine the triangles and fields edit (JWildfire's XY / YZ / ZX)
  triMode: 'move',
  // JWildfire's Fine edit (EditingPrecision / FlamePanel.fineMovement): drags go at a fraction of the speed
  fine: false,
  paused: false,
  history: [], hpos: -1,
  palBase: null, palAdj: { shift: 0, hue: 0, sat: 0, bri: 0 },
  previewQ: 50, previewRes: 1,
  frame: 1,                    // the animation's current frame (engine/motion.js: the flame's fields hold its values)
};
let anim = null;              // the Animation section (ui/animpanel.js)
// the editing grid over the render (ui/grid.js): an editor setting, kept in the browser, not in the flame
const LS_GRID = 'campfire.grid';
app.grid = { ...GRID_DEFAULTS };
try { const g = JSON.parse(localStorage.getItem(LS_GRID) || 'null'); if (g && typeof g === 'object') for (const k of Object.keys(GRID_DEFAULTS)) if (k in g) app.grid[k] = g[k]; } catch (e) { }
app.layer = () => app.flame.layers[Math.min(app.layerIdx, app.flame.layers.length - 1)];
// The affine being edited: JWildfire keeps three 2D affines per transform, applied in turn (XY, then YZ on (y, z),
// then ZX on (x, z)), each with a pre and a post version; the XY / YZ / ZX buttons pick which one the triangles edit
const PLANE_KEYS = { XY: ['coefs', 'post'], YZ: ['yz', 'yzPost'], ZX: ['zx', 'zxPost'] };
const PLANE_AXES = { XY: ['x', 'y'], YZ: ['y', 'z'], ZX: ['x', 'z'] };
app.affOf = (xf) => {
  const k = PLANE_KEYS[app.editPlane][app.editPost ? 1 : 0];
  if (!Array.isArray(xf[k]) || xf[k].length < 6) xf[k] = identity6();
  return xf[k];
};
app.planeAxes = () => PLANE_AXES[app.editPlane];
app.curXf = () => {
  const L = app.layer();
  const list = app.sel.kind === 'f' ? L.finalXForms : L.xforms;
  return list[app.sel.i] || null;
};

// ------------------------------------------------------------------ rendering
const cRender = $('cRender');
const g2d = cRender.getContext('2d');
let imgData = null;
function threadCount() {
  const hc = navigator.hardwareConcurrency || 4;
  return app.threads > 0 ? Math.min(app.threads, hc) : hc;
}
try { app.threads = +localStorage.getItem('campfire.threads') || 0; } catch (e) { app.threads = 0; }
const previewOpts = {
  onImage: (rgba, w, h) => {
    if (cRender.width !== w || cRender.height !== h) { cRender.width = w; cRender.height = h; imgData = null; }
    if (!imgData || imgData.width !== w || imgData.height !== h) imgData = new ImageData(w, h);
    imgData.data.set(rgba);
    g2d.putImageData(imgData, 0, 0);
    app.imageAt = performance.now();   // (the animation's Play waits for each frame to show)
  },
  onProgress: (p) => {
    app.previewDensity = p.density;
    $('stDensity').textContent = `density ${p.density.toFixed(1)} / ${p.target}${p.done ? ' ✓' : ''}`;
    $('stRate').textContent = p.rate ? `${(p.rate / 1e6).toFixed(1)} M it/s` : '';
  },
  onWarnings: (w) => showRenderWarnings(w),
};
// CPU (web workers) and GPU (WebGL2) previews; exactly one is active
// the preview's memory: at most ~12 % of the machine's (navigator.deviceMemory, which browsers cap at 8 GB) and 800 MB;
// a large raster (oversampling, solid rendering) runs on fewer workers rather than running Chrome out of memory
const MEM = (navigator.deviceMemory || 4) * 1024 * 1024 * 1024;
const PREVIEW_BUDGET = Math.min(8e8, MEM * 0.12);
const cpuPreview = new Renderer({ workers: threadCount(), memBudget: PREVIEW_BUDGET, ...previewOpts });
let gpuPreview = null;
let preview = cpuPreview;
try { app.device = localStorage.getItem('campfire.device') === 'gpu' ? 'gpu' : 'cpu'; } catch (e) { app.device = 'cpu'; }
// the device a render actually runs on: GPU mode falls back to the CPU (with a visible note) for flames the GPU can't do
function setDeviceStatus(dev, why) {
  const st = $('stDevice'), note = $('devNote');
  st.textContent = dev === 'gpu' ? 'GPU' : (app.device === 'gpu' ? 'CPU (fallback)' : 'CPU');
  st.className = dev === 'gpu' ? 'dev gpu' : (app.device === 'gpu' ? 'dev fallback' : 'dev');
  st.title = why || '';
  note.hidden = !(app.device === 'gpu' && why);
  note.textContent = why ? 'Rendering on the CPU: ' + why : '';
}
// the GPU preview's context was lost: it restarts by itself once the GPU is back, or falls back to the CPU
function previewContext(state) {
  if (preview !== gpuPreview) return;
  if (state === 'lost') { toast('GPU reset — restarting the render…'); return; }
  if (state === 'failed') toast('The GPU reset 3 times in a minute — rendering on the CPU');
  restart();
}
function startPreview(w, h, q) {
  if (app.device === 'gpu') {
    const sup = gpuSupport();
    if (sup.ok) {
      if (!gpuPreview) gpuPreview = new GPURenderer({ ...previewOpts, walkers: 256, onContext: previewContext });
      if (gpuPreview.start(renderSrc(), w, h, q)) {
        cpuPreview.stop();
        preview = gpuPreview;
        setDeviceStatus('gpu');
        return;
      }
      setDeviceStatus('cpu', gpuPreview.lastError);
    } else setDeviceStatus('cpu', 'this browser has no GPU support (' + sup.reason + ')');
  } else setDeviceStatus('cpu');
  if (gpuPreview) gpuPreview.stop();
  preview = cpuPreview;
  cpuPreview.start(renderSrc(), w, h, q, renderSize(false));
}

let stageW = 1, stageH = 1;
let restartPending = null;
// preview size in CSS pixels (like JWildfire's preview); the 'device pixels' option renders at full HiDPI resolution
function renderSize(draft) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let s = (app.previewRes > 0 ? app.previewRes : dpr) * (draft ? 0.5 : 1);
  let w = Math.max(16, Math.round(stageW * s)), h = Math.max(16, Math.round(stageH * s));
  // the image at most 2.4 Mpx, and its raster (the image times the oversampling squared) at most 4.8 Mpx: a flame
  // with oversample 2-6 (solid rendering sets 2) previews a little softer instead of taking gigabytes
  const os = app.flame ? Math.max(1, app.flame.spatialOversampling | 0) : 1;
  const maxSide = 2048, maxArea = 2.4e6, maxRaster = 4.8e6;
  const k = Math.min(1, maxSide / Math.max(w, h), Math.sqrt(maxArea / (w * h)), Math.sqrt(maxRaster / (w * h * os * os)));
  return [Math.max(16, Math.round(w * k)), Math.max(16, Math.round(h * k))];
}
function restart(draft = false) {
  if (restartPending) cancelAnimationFrame(restartPending);
  restartPending = requestAnimationFrame(() => {
    restartPending = null;
    if (!app.flame) return;
    const go = () => {
      if (mutGrid && mutGrid.isOpen) return;   // the mutation grid has the workers; it restarts the preview when it closes
      const [w, h] = renderSize(draft);
      app.startedAt = performance.now(); app.previewDensity = 0;
      startPreview(w, h, draft ? Math.min(10, app.previewQ) : app.previewQ);
      if (app.paused) setPaused(false);
    };
    // a flame with pictures (the image variations, wangtiles, the brushes): decoded / fetched first, so the render
    // workers get them with the flame
    if (!flameUsesImages(app.flame)) { go(); return; }
    const fl = app.flame;
    ensureFlameImages(fl).catch(() => false).then(any => { if (app.flame !== fl) return; if (any) buildVars(); go(); });
  });
}
function retone() { preview.retone(renderSrc()); }

function layout() {
  const box = $('viewbox');
  const bw = box.clientWidth, bh = box.clientHeight;
  if (!app.flame || bw < 4 || bh < 4) return;
  const aspect = app.flame.width / app.flame.height;
  // Simple / My setup: the picture stays clear of the bar under it (and of the triangles' strip, where there's room)
  const under = (n) => (n && n.offsetHeight ? n.offsetHeight + 10 : 0), low = bh < 420 && bw > bh;   // (a phone on its side has no height to spare)
  const pad = low ? 0 : under(simple.bar) + under(simple.strip);
  const ah = bh - pad;
  let w = bw, h = bw / aspect;
  if (h > ah) { h = ah; w = ah * aspect; }
  w = Math.floor(w); h = Math.floor(h);
  const st = $('stage');
  st.style.width = w + 'px'; st.style.height = h + 'px';
  st.style.left = Math.floor((bw - w) / 2) + 'px'; st.style.top = Math.floor((ah - h) / 2) + 'px';
  const changed = w !== stageW || h !== stageH;
  stageW = w; stageH = h;
  overlay.resize(w, h);
  if (changed) restart();
}

// ------------------------------------------------------------------ change plumbing
function pushHistory() {
  animRecord();
  const s = JSON.stringify(app.flame);
  if (app.history[app.hpos] === s) return;
  app.history = app.history.slice(0, app.hpos + 1);
  app.history.push(s);
  if (app.history.length > 120) app.history.shift();
  app.hpos = app.history.length - 1;
  updateUndo();
  saveSession();
}
let saveT = null;
function saveSession() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(LS_LAST, flameToXML(app.flame, VERSION)); } catch (e) { } }, 500);
}
function updateUndo() {
  $('bUndo').disabled = app.hpos <= 0;
  $('bRedo').disabled = app.hpos >= app.history.length - 1;
  if (window.__kit) window.__kit.syncHistory();
}
function undo() {
  if (app.hpos <= 0) return;
  app.hpos--; app.flame = JSON.parse(app.history[app.hpos]);
  afterLoad(false);
}
function redo() {
  if (app.hpos >= app.history.length - 1) return;
  app.hpos++; app.flame = JSON.parse(app.history[app.hpos]);
  afterLoad(false);
}

// kind: 'render' (re-iterate), 'tone' (re-tonemap only)
function changed(kind, final) {
  if (kind === 'tone') retone(); else restart(!final);
  if (final) pushHistory();
}
app.cameraChanged = (final) => { app.viewMoved = true; syncSimple(); changed('render', final); overlay.draw(); refreshCamera(); };
app.affineChanged = (final) => { app.shapeMoved = true; syncSimple(); changed('render', final); overlay.draw(); refreshAffine(); };
app.select = (kind, i) => {
  if (app.sel.kind === kind && app.sel.i === i) return;
  app.sel = { kind, i };
  buildXforms(); buildVars(); overlay.draw();
  if (anim) anim.buildAddList();
};
function saveGrid() { try { localStorage.setItem(LS_GRID, JSON.stringify(app.grid)); } catch (e) { } }
app.toggleGrid = () => {
  app.grid.on = !app.grid.on; saveGrid();
  $('bGrid').classList.toggle('on', app.grid.on);
  buildGrid(); updateHint(); overlay.draw();
};
// the Grid rows under Drag mode: on / snap, type, and the settings the type uses
function buildGrid() {
  const box = $('gridBox'); box.innerHTML = '';
  const G = app.grid;
  const upd = () => { saveGrid(); overlay.draw(); };
  const chk = (key, label, title, after) => el('label', { class: 'inline', title }, el('input', { type: 'checkbox', checked: !!G[key] || null, onchange: (e) => { G[key] = e.target.checked; upd(); if (after) after(); } }), ' ' + label);
  box.append(el('div', { class: 'row gridtop' }, el('label', { text: 'Grid' }),
    chk('on', 'Show', 'An editing aid over the render (G): never rendered or saved in the flame', () => { $('bGrid').classList.toggle('on', G.on); buildGrid(); updateHint(); }),
    chk('snap', 'Snap', 'Dragged triangle corners (or the whole triangle, by its O corner) snap to the grid; rotating snaps to its angles, scaling to its spacing. Hold Alt to drag freely.')));
  if (!G.on) return;
  box.append(selectRow('Grid type', GRID_TYPES, () => G.type, (v) => { G.type = v; upd(); buildGrid(); }));
  const uses = (k) => GRID_USES[k].includes(G.type);
  const num = (key, label, o) => box.append(numRow(label, { get: () => G[key], set: (v) => { G[key] = v; upd(); }, slider: true, ...o }));
  if (uses('size')) num('size', 'Grid size', { min: 0.001, max: 1000, step: 0.05, smin: 0.05, smax: 4, digits: 4 });
  if (uses('sub')) num('sub', 'Subdivisions', { min: 1, max: 20, int: true, smin: 1, smax: 10 });
  if (uses('spokes')) num('spokes', 'Spokes', { min: 4, max: 360, int: true, smin: 4, smax: 72 });
  if (uses('angle')) num('angle', 'Grid angle°', { min: -360, max: 360, step: 1, smin: -180, smax: 180 });
  num('opacity', 'Grid opacity', { min: 0.05, max: 1, step: 0.01, smin: 0.05, smax: 1 });
  if (G.snap) num('strength', 'Snap strength', { min: 0, max: 1, step: 0.01, smin: 0, smax: 1 });
}
app.toggleTriangles = () => {
  app.showTriangles = !app.showTriangles;
  $('bTri').classList.toggle('on', app.showTriangles);
  syncSimple(); layout();
  updateHint();
  overlay.draw();
};

const overlay = new Overlay($('cOverlay'), app);
app.overlay = overlay; // for debugging and the tests

// ------------------------------------------------------------------ loading
function setFlame(f, { fit = false, keepSel = false } = {}) {
  if (gpuPreview && f !== app.flame) gpuPreview.retryGPU();   // a new flame may run on the GPU after resets
  app.flame = f;
  app.frame = Math.max(1, Math.min(f.frameCount || DEFAULT_FRAME_COUNT, Math.round(f.frame) || 1));
  if (fit) fitView(f);
  if (!keepSel) { app.sel = { kind: 'x', i: 0 }; app.layerIdx = 0; }
  resetPalAdjust();
  afterLoad(true);
}
function afterLoad(push) {
  // the animation: the flame's fields take its curves' values at the current frame
  app.frame = Math.max(1, Math.min(app.flame.frameCount || DEFAULT_FRAME_COUNT, app.frame || 1));
  animSync();
  // where this flame's view started, for Reset view
  app.view0 = Object.fromEntries(VIEW_KEYS.map((k) => [k, app.flame[k]]));
  app.viewMoved = app.shapeMoved = false;
  const L = app.layer();
  if (app.sel.kind === 'x' && app.sel.i >= L.xforms.length) app.sel = { kind: 'x', i: Math.max(0, L.xforms.length - 1) };
  if (app.sel.kind === 'f' && app.sel.i >= L.finalXForms.length) app.sel = { kind: 'x', i: 0 };
  buildAll();
  stageW = stageH = 0;
  layout();
  overlay.draw();
  if (push) pushHistory(); else { updateUndo(); saveSession(); }
  syncSimple();
}

function showWarnings(list, title) {
  const w = $('warn');
  if (!list || !list.length) { w.hidden = true; return; }
  w.innerHTML = '';
  const close = el('button', { text: '✕', onclick: () => { w.hidden = true; } });
  w.append(close, el('b', { text: title }), el('div', { text: list.join(', ') }));
  w.hidden = false;
}
function showRenderWarnings(list) {
  const shown = list.filter(x => !/^unknown variation/.test(x));
  if (shown.length) showWarnings(shown, 'Render notes: ');
}

function loadXML(text, fileName = '') {
  let res;
  try { res = parseFlames(text); } catch (e) { toast('Could not read flame: ' + e.message); return; }
  if (!res.flames.length) { toast('No flames found in ' + (fileName || 'text')); return; }
  const unsupported = res.warnings;
  if (res.flames.length === 1) {
    setFlame(res.flames[0]);
    showWarnings(unsupported, 'Not supported yet (kept in the file, not rendered): ');
    toast('Loaded ' + (res.flames[0].name || fileName || 'flame'));
  } else {
    const list = $('flameList');
    list.innerHTML = '';
    res.flames.forEach((f, i) => list.append(el('div', { text: `${i + 1}. ${f.name || 'unnamed'}`, onclick: () => { setFlame(cloneFlame(f)); showWarnings(unsupported, 'Not supported yet (kept in the file, not rendered): '); } })));
    list.hidden = false;
    setFlame(res.flames[0]);
    toast(`${res.flames.length} flames in file — pick one from the list`);
  }
}

// ------------------------------------------------------------------ panels: Flame
function buildFlamePanel() {
  $('fName').value = app.flame.name || '';
}
$('fName').addEventListener('change', () => { app.flame.name = $('fName').value; pushHistory(); });
$('fName').addEventListener('input', () => { app.flame.name = $('fName').value; });

function openFile() { $('fileFlame').value = ''; $('fileFlame').click(); }
$('bOpen').onclick = openFile; $('bOpenTop').onclick = openFile;
$('fileFlame').addEventListener('change', async () => {
  const f = $('fileFlame').files[0];
  if (!f) return;
  loadXML(await f.text(), f.name);
});
function saveFile() {
  const name = (app.flame.name || 'campfire').replace(/[^\w\-.]+/g, '_');
  download(name + '.flame', flameToXML(app.flame, VERSION), 'application/xml');
}
$('bSave').onclick = saveFile; $('bSaveTop').onclick = saveFile;
$('bCopyXml').onclick = async () => {
  try { await navigator.clipboard.writeText(flameToXML(app.flame, VERSION)); toast('Flame XML copied'); }
  catch (e) { toast('Clipboard not available'); }
};
$('bPasteXml').onclick = async () => {
  let text = '';
  try { text = await navigator.clipboard.readText(); } catch (e) { }
  if (!text) text = prompt('Paste flame XML here:') || '';
  if (text.trim()) loadXML(text, 'clipboard');
};

let exampleList = null;
const examplesList = () => exampleList || (exampleList = fetch('examples/index.json').then((r) => r.json()).catch((e) => { exampleList = null; throw e; }));
async function loadExample(f) {
  try { loadXML(await (await fetch('examples/' + f)).text(), f); } catch (e) { toast('Could not load example'); }
}
async function loadExamplesList() {
  const sel = $('selExample');
  sel.append(el('option', { value: '', text: 'Choose an example…' }));
  try {
    const list = await examplesList();
    for (const it of list) sel.append(el('option', { value: it.file, text: it.name }));
  } catch (e) { sel.append(el('option', { value: '', text: '(examples unavailable)' })); }
}
$('selExample').addEventListener('change', async () => {
  const f = $('selExample').value;
  if (f) loadExample(f);
});

for (const g of GENERATORS) $('selGen').append(el('option', { value: g, text: g }));
// JWildfire's script-based random generator ("RunRandomScript"): any script, or one chosen script
{
  const grp = el('optgroup', { label: 'JWildfire scripts' });
  grp.append(el('option', { value: 'script:', text: 'Scripts: any (random)' }));
  for (const s of SCRIPT_LIST) grp.append(el('option', { value: 'script:' + s.name, text: s.name.replace(/\s+/g, ' ').trim() + (s.credit ? ' — ' + s.credit : '') }));
  $('selGen').append(grp);
  try { const g = localStorage.getItem('campfire.gen'); if (g && [...$('selGen').options].some(o => o.value === g)) $('selGen').value = g; } catch (e) { }
  $('selGen').addEventListener('change', () => { try { localStorage.setItem('campfire.gen', $('selGen').value); } catch (e) { } });
}
// ---------------------------------------------------------------- JWildfire random batch
// The generators run in a module worker; each sample arrives with the small preview JWildfire's
// sampler rendered to test its coverage, shown as a thumbnail. Click a thumbnail to load it.
{
  const fill = (id, list, key, def) => {
    const sel = $(id);
    for (const it of list) {
      const name = typeof it === 'string' ? it : it.name;
      sel.append(el('option', { value: name, text: name + (it.solid ? ' (no solid shading)' : '') }));
    }
    let v = def;
    try { const sv = localStorage.getItem(key); if (sv && list.some(it => (it.name || it) === sv)) v = sv; } catch (e) { }
    sel.value = v;
    sel.addEventListener('change', () => { try { localStorage.setItem(key, sel.value); } catch (e) { } });
  };
  fill('rbGen', GENERATOR_LIST, 'campfire.rbGen', '(All)');
  fill('rbSym', SYMMETRY_LIST, 'campfire.rbSym', 'None');
  fill('rbGrad', GRADIENT_LIST, 'campfire.rbGrad', '(All)');
  for (const [id, key] of [['rbQual', 'campfire.rbQual'], ['rbCount', 'campfire.rbCount']]) {
    try { const sv = localStorage.getItem(key); if (sv && [...$(id).options].some(o => o.value === sv)) $(id).value = sv; } catch (e) { }
    $(id).addEventListener('change', () => { try { localStorage.setItem(key, $(id).value); } catch (e) { } });
  }
}
let batchWorker = null, batchId = 0, batchDone = null;
function stopBatch() {
  if (batchWorker) batchWorker.postMessage({ stop: true });
  batchId++;
  if (batchDone) { const d = batchDone; batchDone = null; d(); }
}
// count random flames from JWildfire's generators as thumbnails in grid; o: opts for the generators, status(done, count),
// done(), pick() after one is chosen, cls of a tile
function batchInto(grid, count, o) {
  if (batchId) stopBatch();
  if (!batchWorker) {
    batchWorker = new Worker(new URL('./engine/randgen/batch-worker.js', import.meta.url), { type: 'module' });
    batchWorker.onerror = (e) => { console.warn(e); toast('Random batch failed to start'); stopBatch(); };
  }
  const id = ++batchId, cls = o.cls || 'thumb';
  batchDone = o.done;
  grid.textContent = '';
  const cells = [];
  for (let i = 0; i < count; i++) { const b = el('button', { class: cls + ' pending', title: 'working…' }); b.disabled = true; grid.append(b); cells.push(b); }
  let done = 0;
  o.status(0, count);
  batchWorker.onmessage = (e) => {
    const m = e.data;
    if (m.id !== batchId) return;
    if (m.done) { batchDone = null; o.done(done, count); return; }
    const b = cells[m.i];
    done++;
    o.status(done, count);
    if (m.error || !m.flame) { b.className = cls + ' fail'; b.title = m.error || 'failed'; return; }
    b.className = cls; b.disabled = false; b.title = m.flame.name || '';
    b.setAttribute('aria-label', 'Random flame ' + (m.i + 1));
    if (m.image && m.w) {
      const c = el('canvas'); c.width = m.w; c.height = m.h;
      c.getContext('2d').putImageData(new ImageData(m.image, m.w, m.h), 0, 0);
      b.append(c);
    }
    b.onclick = () => { for (const x of cells) x.classList.remove('on'); b.classList.add('on'); setFlame(JSON.parse(JSON.stringify(m.flame))); showWarnings([], ''); if (o.pick) o.pick(); };
  };
  batchWorker.postMessage({ id, count, opts: { generator: '(All)', symmetry: 'None', gradient: '(All)', quality: 'NORMAL', w: o.w || 96, h: o.h || 72, ...o.opts } });
}
function runBatch() {
  const status = $('rbStatus');
  batchInto($('batchGrid'), +$('rbCount').value || 12, {
    opts: { generator: $('rbGen').value, symmetry: $('rbSym').value, gradient: $('rbGrad').value, quality: $('rbQual').value },
    status: (d, n) => { status.hidden = false; status.textContent = `${d} / ${n}`; },
    done: (d, n) => { if (n) status.textContent = `${d} of ${n} done`; $('bBatch').disabled = false; $('bBatchStop').disabled = true; },
  });
  $('bBatch').disabled = true; $('bBatchStop').disabled = false;
}
$('bBatch').onclick = runBatch;
$('bBatchStop').onclick = () => { stopBatch(); $('rbStatus').textContent += ' — stopped'; };

let scriptMod = null;
async function randomFlameAction() { await generateFlame($('selGen').value || 'Classic'); }
// g: a style, 'script:<name>' or 'script:' (any script); good: only one that passes the quality check, or false
async function generateFlame(g, good = false) {
  let f;
  if (g.startsWith('script:')) {
    try {
      if (!scriptMod) { toast('Loading JWildfire scripts…'); scriptMod = await import('./engine/scripts/runscript.js'); }
      f = scriptMod.randomScriptFlame(g.slice(7) || null);
    } catch (e) { console.warn(e); if (!good) toast('Script failed: ' + (e.message || e)); return false; }
    if (!f) { if (!good) toast('That script did not produce a flame — try again'); return false; }
  } else f = goodRandomFlame(g);
  if (!f) return false;
  if (good) { let q = 0; try { q = flameQuality(f); } catch (e) { } if (!(q > 0)) return false; }
  // keep the viewer's size: a generated flame is fitted to it again; a script's keeps its horizontal framing
  if (app.flame && (f.width !== app.flame.width || f.height !== app.flame.height)) {
    const w0 = f.width;
    f.width = app.flame.width; f.height = app.flame.height;
    if (g.startsWith('script:') || !fitView(f)) f.pixelsPerUnit *= f.width / w0;
  }
  setFlame(f); showWarnings([], '');
  return true;
}
$('bRandom').onclick = () => randomFlameAction(); $('bRandomTop').onclick = () => randomFlameAction();
// start from scratch: default camera, colouring and gradient, one linear3D transform; the image size is kept
// a blank flame with one linear3D transform (New, and how each visit starts)
function blankFlame() {
  const f = newFlame();
  f.layers[0].xforms.push(newXForm({ weight: 0.5, color: 0, variations: [newVariation('linear3D', 1)] }));
  return f;
}
function newFlameAction() {
  const f = blankFlame();
  // the image size is kept, at the default framing (newFlame's scale is for its width)
  f.pixelsPerUnit *= app.flame.width / f.width;
  f.width = app.flame.width; f.height = app.flame.height;
  setFlame(f);
  showWarnings([], '');
  toast('New flame — add transforms and variations in the Transforms panel (undo restores the previous flame)');
}
$('bNewTop').onclick = newFlameAction;
$('bMutSmall').onclick = () => { setFlame(mutateFlame(app.flame, 0.35), { keepSel: true }); };
$('bMutBig').onclick = () => { setFlame(mutateFlame(app.flame, 1.0), { keepSel: true }); };

$('bMutGrid').onclick = () => { if (needFlame()) mutGrid.open(); };
$('bFlames').onclick = () => gallery.open('examples');

// ------------------------------------------------------------------ Simple / My setup: the controls on the picture
// (ui/simple.js, ui/mutgrid.js; kit-glue.js decides which ones show)
function isBlank(f) {
  const L = f && f.layers.length === 1 && f.layers[0], x = L && L.xforms.length === 1 && !L.finalXForms.length && L.xforms[0];
  return !!x && x.variations.length === 1 && x.variations[0].name === 'linear3D' && String(x.coefs) === String(identity6());
}
function needFlame() {
  if (!isBlank(app.flame)) return true;
  toast('This flame is still blank. Pick one or make a random one first.');
  return false;
}
// Surprise me: half the time one of Campfire's own styles, half the time one of JWildfire's scripts
async function surpriseMe() {
  if (app.surprising) return;
  app.surprising = true; simple.btn.surprise.disabled = true;
  try {
    for (let k = 0; k < 6; k++) if (await generateFlame(Math.random() < 0.5 ? 'script:' : GENERATORS[Math.floor(Math.random() * GENERATORS.length)], true)) return;
    await generateFlame('Classic');
  } finally { app.surprising = false; simple.btn.surprise.disabled = false; }
}
// Evolve: a small change that leaves a flame worth looking at
function evolveFlame() {
  if (!needFlame()) return;
  const q = (f) => { try { return flameQuality(f); } catch (e) { return 0; } }, q0 = q(app.flame);
  let f = null;
  for (let k = 0; k < 8; k++) { f = mutateFlame(app.flame, 0.6); const v = q(f); if (v > 0 ? v > q0 * 0.4 : !(q0 > 0)) break; f = null; }
  setFlame(f || mutateFlame(app.flame, 0.3), { keepSel: true });
}
// Reset view: a view that was only moved goes back to where it was; a reshaped flame is fitted again
function resetView() {
  if (app.shapeMoved) fitView(app.flame); else Object.assign(app.flame, app.view0);
  afterLoad(true);
}
const simple = buildBar($('viewbox'), {
  flames: () => gallery.open(),
  more: () => { if (needFlame()) mutGrid.open(true); },
  evolve: evolveFlame, surprise: surpriseMe, view: resetView,
  tri: () => app.toggleTriangles(),
});
const triStrip = buildTriStrip($('viewbox'), {
  mode: (m) => document.querySelector(`#triMode [data-m=${m}]`).click(),
  add: () => $('bAddXf').click(), remove: () => $('bDelXf').click(),
});
simple.strip = triStrip.strip;
const startCard = buildStart($('viewbox'), { flames: () => gallery.open('examples'), surprise: surpriseMe });
const saving = buildSaving($('viewbox'), () => $('bRenderCancel').click());
const gallery = new FlameGallery({
  host: $('viewbox'), version: VERSION, examples: () => examplesList().catch(() => []), scripts: SCRIPT_LIST.filter((s) => !NO_PICTURE.includes(s.name)),
  onExample: loadExample, onScript: (n) => generateFlame('script:' + n), batch: batchInto, stopBatch,
});
const mutGrid = new MutationGrid({
  host: $('viewbox'), getFlame: () => app.flame, onPick: (f) => setFlame(f, { keepSel: true }),
  workers: () => Math.min(4, threadCount()),
  onOpen: () => { preview.stop(); cpuPreview.release(); }, onClose: () => restart(),
});
function syncSimple() {
  if (!app.flame) return;
  const on = app.showTriangles;
  simple.btn.tri.classList.toggle('on', on); simple.btn.tri.setAttribute('aria-pressed', String(on));
  simple.btn.view.hidden = !(app.viewMoved || app.shapeMoved);
  startCard.hidden = !isBlank(app.flame) || on;
  triStrip.sync(on, app.triMode, !$('bDelXf').disabled);
}

// ------------------------------------------------------------------ panels: Transforms
function xfColorCss(xf) {
  const c = app.layer().palette[Math.max(0, Math.min(255, Math.round(xf.color * 255)))] || [0, 0, 0];
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function paletteGradientCss() {
  const p = app.layer().palette, stops = [];
  for (let i = 0; i <= 16; i++) { const c = p[Math.min(255, i * 16)]; stops.push(`rgb(${c[0]},${c[1]},${c[2]}) ${(i / 16 * 100).toFixed(1)}%`); }
  return `linear-gradient(90deg, ${stops.join(',')})`;
}

let affineRows = [];
function buildXforms() {
  const f = app.flame;
  // layers (JWildfire's Layer: name, visible, weight, density)
  app.layerIdx = Math.min(app.layerIdx, f.layers.length - 1);
  const s = $('selLayer'); s.innerHTML = '';
  f.layers.forEach((L, i) => s.append(el('option', { value: i, text: `${i + 1}${L.name ? ' · ' + L.name : ''}${L.visible ? '' : ' (hidden)'}` })));
  s.value = app.layerIdx;
  $('bDelLayer').disabled = f.layers.length < 2;
  const L = app.layer();
  const lp = $('layerProps'); lp.innerHTML = '';
  if (f.layers.length > 1) {
    const nm = el('input', { type: 'text', value: L.name || '', placeholder: 'name (optional)', maxlength: 60 });
    nm.addEventListener('change', () => { L.name = nm.value.trim(); pushHistory(); buildXforms(); });
    const vis = el('input', { type: 'checkbox', checked: L.visible || null });
    vis.addEventListener('change', () => {
      L.visible = vis.checked; changed('render', true); buildXforms();
      if (!f.layers.some(q => q.visible)) toast('All layers are hidden: nothing is drawn');
    });
    lp.append(el('div', { class: 'row', title: 'The layer\'s name (saved in the .flame file)' }, el('label', { text: 'Name' }), nm),
      el('div', { class: 'row', title: 'A hidden layer isn\'t iterated or drawn (it stays in the flame)' }, el('label', { text: 'Visible' }), el('label', { class: 'inline' }, vis, ' drawn')));
    const w = numRow('Layer weight', { get: () => L.weight, set: (v, fin) => { L.weight = v; changed('render', fin); }, min: 0, max: 1000, step: 0.05, slider: true, smin: 0, smax: 4 });
    w.title = 'How bright this layer is drawn, against the others (JWildfire: Layer weight)';
    const d = numRow('Layer density', { get: () => L.density, set: (v, fin) => { L.density = v; changed('render', fin); }, min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1 });
    d.title = 'The share of points this layer plots: below 1 it is thinner (JWildfire: Layer density)';
    lp.append(w, d);
  }
  const list = $('xfList'); list.innerHTML = '';
  L.xforms.forEach((xf, i) => {
    const on = app.sel.kind === 'x' && app.sel.i === i;
    list.append(el('button', { class: on ? 'on' : '', title: xf.variations.map(v => v.name).join(' + '), onclick: () => app.select('x', i) },
      el('span', { class: 'sw', style: `background:${xfColorCss(xf)}` }), String(i + 1)));
  });
  L.finalXForms.forEach((xf, i) => {
    const on = app.sel.kind === 'f' && app.sel.i === i;
    list.append(el('button', { class: 'final' + (on ? ' on' : ''), title: 'final: ' + xf.variations.map(v => v.name).join(' + '), onclick: () => app.select('f', i) }, 'F' + (i + 1)));
  });
  $('bDelXf').disabled = !(app.sel.kind === 'f' || L.xforms.length > 1);
  syncSimple();
  // props
  const props = $('xfProps'); props.innerHTML = '';
  const xf = app.curXf();
  if (!xf) return;
  const isF = app.sel.kind === 'f';
  if (!isF) props.append(numRow('Weight', { get: () => xf.weight, set: (v, fin) => { xf.weight = v; changed('render', fin); }, min: 0, max: 1e6, step: 0.05, slider: true, smin: 0, smax: 5 }));
  const colorRow = numRow('Color', { get: () => xf.color, set: (v, fin) => { xf.color = v; changed('render', fin); if (fin) buildXforms(); }, min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1 });
  const rng = colorRow.querySelector('input[type=range]');
  if (rng) { rng.classList.add('palrange'); rng.style.background = paletteGradientCss(); }
  props.append(colorRow);
  props.append(numRow('Symmetry', { get: () => xf.colorSymmetry, set: (v, fin) => { xf.colorSymmetry = v; changed('render', fin); }, min: -1, max: 1, step: 0.01, slider: true }));
  props.append(numRow('Opacity', { get: () => xf.opacity, set: (v, fin) => { xf.opacity = v; changed('render', fin); }, min: 0, max: 1, step: 0.01, slider: true }));
  // solid rendering: which material the points take (as Color / Symmetry for the gradient)
  if (app.flame.solidRendering) {
    const nm = Math.max(1, (app.flame.solidMaterials || []).length);
    const mr = numRow('Material', { get: () => xf.material || 0, set: (v, fin) => { xf.material = v; changed('render', fin); }, min: 0, step: 0.01, slider: true, smin: 0, smax: Math.max(1, nm - 1) });
    mr.title = 'Solid rendering: the material (Solid panel) this transform\'s points take; between two numbers the materials blend';
    const ms = numRow('Material speed', { get: () => xf.materialSpeed || 0, set: (v, fin) => { xf.materialSpeed = v; changed('render', fin); }, min: -1, max: 1, step: 0.01, slider: true });
    ms.title = 'How much of the point\'s previous material it keeps (as Symmetry for the colour)';
    props.append(mr, ms);
  }
  // the colour types (DIFFUSION, NONE, CYCLIC and the v1.15 diffusion variants and patterns)
  const CT_LABEL = { TARGET: 'target (colour)', TARGETG: 'target (gradient)' };
  const ctOpts = [['', isF ? 'default (none)' : 'default (diffusion)'], ...COLOR_TYPES.map(c => [c, CT_LABEL[c] || c.toLowerCase()])];
  if (xf.colorType && !COLOR_TYPES.includes(xf.colorType)) ctOpts.push([xf.colorType, xf.colorType.toLowerCase() + ' (as diffusion)']);
  const ctRow = selectRow('Color mode', ctOpts, () => xf.colorType || '', (v) => { const was = xf.colorType; xf.colorType = v || null; changed('render', true); if ((was === 'TARGET') !== (v === 'TARGET')) buildXforms(); });
  ctRow.title = 'JWildfire: distance = the gradient at Color plus the distance this transform moves the point (times Symmetry + 1); target (colour) / target (gradient) = the point\'s colour moves towards a colour (Target colour, or the gradient at Color), Symmetry = how much of the old colour is kept. Diffusion variants (mirror, opposite, circular, lighten, darken, pingpong, contrast, geometric, quadratic): Color = target, Speed = how much of the old colour is kept. Patterns (radial, angular, spiral, checker, mosaic, voronoi): Color = phase, Speed = frequency';
  props.append(ctRow);
  if (xf.colorType === 'TARGET') {
    // XForm.targetColor (0..255)
    const hx = (v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0');
    const tc = () => xf.targetColor || [0, 0, 0];
    const inp = el('input', { type: 'color', value: '#' + tc().map(hx).join('') });
    const read = () => [1, 3, 5].map(i => parseInt(inp.value.slice(i, i + 2), 16));
    inp.addEventListener('input', () => { xf.targetColor = read(); changed('render', false); });
    inp.addEventListener('change', () => { xf.targetColor = read(); changed('render', true); });
    const tr = el('div', { class: 'row' }, el('label', { text: 'Target colour' }), inp);
    tr.title = 'The colour this transform\'s points move towards (color type target)';
    props.append(tr);
  }
  buildAffine();
}
$('selLayer').addEventListener('change', () => { app.layerIdx = +$('selLayer').value; app.sel = { kind: 'x', i: 0 }; resetPalAdjust(); buildAll(); overlay.draw(); });
// adding, copying and deleting layers
function gotoLayer(i) { app.layerIdx = i; app.sel = { kind: 'x', i: 0 }; resetPalAdjust(); buildAll(); overlay.draw(); changed('render', true); }
$('bAddLayer').onclick = () => {
  const L = newLayer();
  L.palette = JSON.parse(JSON.stringify(app.layer().palette));
  L.xforms.push(newXForm({ weight: 0.5, color: 0, variations: [newVariation('linear3D', 1)] }));
  app.flame.layers.push(L);
  gotoLayer(app.flame.layers.length - 1);
  toast('New layer ' + app.flame.layers.length + ': add transforms and variations to it');
};
$('bDupLayer').onclick = () => {
  const copy = JSON.parse(JSON.stringify(app.layer()));
  app.flame.layers.splice(app.layerIdx + 1, 0, copy);
  gotoLayer(app.layerIdx + 1);
};
$('bDelLayer').onclick = () => {
  if (app.flame.layers.length < 2) return;
  app.flame.layers.splice(app.layerIdx, 1);
  gotoLayer(Math.max(0, app.layerIdx - 1));
};

function buildAffine() {
  const box = $('affine'); box.innerHTML = '';
  affineRows = [];
  const xf = app.curXf();
  if (!xf) return;
  const c = () => app.affOf(xf);
  const [a1, a2] = app.planeAxes();
  const labels = [[a1.toUpperCase(), 0, 1], [a2.toUpperCase(), 2, 3], ['O', 4, 5]];
  box.append(el('span'), el('span', { text: a1 }), el('span', { text: a2 }));
  for (const [lab, a, b] of labels) {
    box.append(el('span', { text: lab }));
    for (const idx of [a, b]) {
      const inp = el('input', { type: 'number', step: 0.01 });
      inp.value = fmtNum(c()[idx], 7);
      inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (isFinite(v)) { c()[idx] = v; changed('render', false); overlay.draw(); } });
      inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (isFinite(v)) { c()[idx] = v; changed('render', true); overlay.draw(); } });
      box.append(inp);
      affineRows.push([inp, idx]);
    }
  }
}
function refreshAffine() {
  const xf = app.curXf(); if (!xf) return;
  const c = app.affOf(xf);
  for (const [inp, idx] of affineRows) if (document.activeElement !== inp) inp.value = fmtNum(c[idx], 7);
}
$('cbPost').addEventListener('change', () => { app.editPost = $('cbPost').checked; buildAffine(); overlay.draw(); });
document.querySelectorAll('#editPlane button').forEach(b => b.addEventListener('click', () => {
  app.editPlane = b.dataset.p;
  document.querySelectorAll('#editPlane button').forEach(x => x.classList.toggle('on', x === b));
  buildAffine(); overlay.draw();
}));
document.querySelectorAll('[data-aff]').forEach(b => b.addEventListener('click', () => {
  const xf = app.curXf(); if (!xf) return;
  const c = app.affOf(xf);
  const op = b.dataset.aff;
  const rot = (deg) => { const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); const n = [c[0] * ca - c[1] * sa, c[0] * sa + c[1] * ca, c[2] * ca - c[3] * sa, c[2] * sa + c[3] * ca]; c[0] = n[0]; c[1] = n[1]; c[2] = n[2]; c[3] = n[3]; };
  if (op === 'rotL') rot(-15); else if (op === 'rotR') rot(15);
  else if (op === 'up' || op === 'down') { const s = op === 'up' ? 1.1 : 1 / 1.1; for (let i = 0; i < 4; i++) c[i] *= s; }
  else if (op === 'flipX') { c[0] = -c[0]; c[1] = -c[1]; }
  else if (op === 'flipY') { c[2] = -c[2]; c[3] = -c[3]; }
  else if (op === 'reset') { const id = identity6(); for (let i = 0; i < 6; i++) c[i] = id[i]; }
  for (let i = 0; i < 6; i++) c[i] = +c[i].toPrecision(12);
  refreshAffine(); overlay.draw(); changed('render', true);
}));
document.querySelectorAll('#triMode button').forEach(b => b.addEventListener('click', () => {
  app.triMode = b.dataset.m;
  document.querySelectorAll('#triMode button').forEach(x => x.classList.toggle('on', x === b));
  if (!app.showTriangles) app.toggleTriangles(); else syncSimple();
}));

// "Scatter new transforms" (on by default, remembered): a new transform at half size and a random offset, a duplicate
// shifted by 0.1; off: a new transform is the identity and a duplicate an exact copy in the same place
try { app.xfScatter = localStorage.getItem('campfire.xfScatter') !== '0'; } catch (e) { app.xfScatter = true; }
$('cbXfScatter').checked = app.xfScatter;
$('cbXfScatter').addEventListener('change', () => { app.xfScatter = $('cbXfScatter').checked; try { localStorage.setItem('campfire.xfScatter', app.xfScatter ? '1' : '0'); } catch (e) { } });
$('bAddXf').onclick = () => {
  const L = app.layer();
  const xf = newXForm({ weight: 0.5, color: Math.random(), variations: [newVariation('linear3D', 1)] });
  xf.coefs = app.xfScatter ? [0.5, 0, 0, 0.5, +(Math.random() - 0.5).toFixed(3), +(Math.random() - 0.5).toFixed(3)] : identity6();
  L.xforms.push(xf);
  app.sel = { kind: 'x', i: L.xforms.length - 1 };
  buildAll(); overlay.draw(); changed('render', true);
};
$('bDupXf').onclick = () => {
  const L = app.layer(), xf = app.curXf(); if (!xf) return;
  const copy = JSON.parse(JSON.stringify(xf));
  if (app.sel.kind === 'f') { L.finalXForms.push(copy); app.sel = { kind: 'f', i: L.finalXForms.length - 1 }; }
  else { if (app.xfScatter) { copy.coefs[4] += 0.1; copy.coefs[5] += 0.1; } L.xforms.push(copy); app.sel = { kind: 'x', i: L.xforms.length - 1 }; }
  buildAll(); overlay.draw(); changed('render', true);
};
$('bDelXf').onclick = () => {
  const L = app.layer();
  if (app.sel.kind === 'f') { L.finalXForms.splice(app.sel.i, 1); app.sel = { kind: 'x', i: 0 }; }
  else {
    if (L.xforms.length <= 1) return;
    const k = app.sel.i;
    L.xforms.splice(k, 1);
    for (const x of L.xforms) if (x.modWeights && x.modWeights.length > k) x.modWeights.splice(k, 1);
    app.sel = { kind: 'x', i: Math.max(0, k - 1) };
  }
  buildAll(); overlay.draw(); changed('render', true);
};
$('bAddFinal').onclick = () => {
  const L = app.layer();
  L.finalXForms.push(newXForm({ weight: 0, colorSymmetry: 1, variations: [newVariation('linear3D', 1)] }));
  app.sel = { kind: 'f', i: L.finalXForms.length - 1 };
  buildAll(); overlay.draw(); changed('render', true);
};

// ------------------------------------------------------------------ panels: Variations
const allNames = variationNames();
{
  $('varCount').textContent = `${variationCount()} variations available (validated against JWildfire's Java code).`;
  $('aboutVars').textContent = `This build includes ${variationCount()} of JWildfire's variations, each checked against the original Java code on the same inputs.`;
}
// JWildfire's randomize button: a click randomizes, a right click (a long press on touch) nudges one parameter.
// onUse(nudge) does the work; the button ignores the click that follows a long press
function randomButton(text, title, onUse) {
  const b = el('button', { class: 'vrand', text, title });
  let timer = 0, longDone = false, sx = 0, sy = 0;
  const cancel = () => { if (timer) { clearTimeout(timer); timer = 0; } };
  b.addEventListener('pointerdown', (e) => {
    longDone = false;
    if (e.pointerType === 'mouse' || e.button !== 0) return;
    sx = e.clientX; sy = e.clientY;
    cancel();
    timer = setTimeout(() => { timer = 0; longDone = true; if (navigator.vibrate) { try { navigator.vibrate(15); } catch (err) { } } onUse(true); }, 500);
  });
  b.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, cancel);
  b.addEventListener('click', (e) => { if (longDone) { longDone = false; e.preventDefault(); return; } onUse(false); });
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (longDone) return; onUse(true); });
  return b;
}
const fmtChange = (c) => `${c.name} ${c.from === null || c.from === undefined ? '' : fmtNum(c.from, 4) + ' → '}${fmtNum(c.to, 4)}`;
// the header's Randomize: off when no variation of the transform can be randomized (it is made further down)
function refreshRandParams(xf) {
  const b = document.getElementById('bRandParams');
  if (b) b.disabled = !(xf && xf.variations.some(v => resolveName(v.name) !== QUAD_NAME && canRandomize(v.name)));
}
// randomize (or nudge one parameter of) variation k of the transform; false if it has nothing to randomize
function randomizeVar(xf, k, nudge, quiet) {
  const v = xf.variations[k];
  const ch = randomizeVariation(v, nudge);
  if (!ch) return false;
  if (!quiet) toast(nudge ? (ch.length ? `${v.name}: ${ch.map(fmtChange).join(', ')}` : `${v.name}: no change`) : `🎲 ${v.name}`);
  return true;
}
function buildVars() {
  const box = $('varList'); box.innerHTML = '';
  const xf = app.curXf();
  $('varTarget').textContent = xf ? `Transform ${app.sel.kind === 'f' ? 'F' : ''}${app.sel.i + 1}` : '';
  refreshRandParams(xf);
  if (!xf) return;
  xf.variations.forEach((v, k) => {
    const info = variationInfo(v.name);
    const card = el('div', { class: 'var' });
    const prSel = el('select', { title: 'Where this variation runs' },
      el('option', { value: '', text: info && Math.abs(info.priority) === 2 ? 'pre + post*' : info && info.priority < 0 ? 'pre*' : info && info.priority > 0 ? 'post*' : 'normal' }),
      el('option', { value: '-1', text: 'pre' }), el('option', { value: '0', text: 'normal' }), el('option', { value: '1', text: 'post' }));
    prSel.value = v.priority === null || v.priority === undefined ? '' : String(v.priority);
    prSel.addEventListener('change', () => { v.priority = prSel.value === '' ? null : parseInt(prSel.value, 10); changed('render', true); });
    const up = el('button', { text: '↑', title: 'Move up', disabled: k === 0 ? true : null, onclick: () => { [xf.variations[k - 1], xf.variations[k]] = [xf.variations[k], xf.variations[k - 1]]; buildVars(); changed('render', true); } });
    const del = el('button', { text: '✕', title: 'Remove', onclick: () => { xf.variations.splice(k, 1); buildVars(); buildXforms(); changed('render', true); } });
    // the name: click to replace it with another variation (same place, amount and priority)
    const nm = el('button', { class: 'vname', title: 'Replace with another variation (keeps its place, amount and pre / normal / post)', onclick: () => app.pickVariation((n) => replaceVariation(xf, k, n), `Replace ${v.name} with…`) }, el('b', { text: v.name }), el('span', { class: 'caret', text: ' ▾' }));
    const rnd = randomButton('🎲', `Randomize ${v.name}'s variables (right-click or long-press: nudge one of them)`, (nudge) => {
      if (randomizeVar(xf, k, nudge)) { buildVars(); changed('render', true); }
    });
    if (resolveName(v.name) === QUAD_NAME || !canRandomize(v.name)) { rnd.disabled = true; rnd.title = `${v.name} has nothing to randomize`; }
    card.append(el('div', { class: 'vh', 'data-sk': 'keep' }, nm, prSel, rnd, up, del));   // the snicker-kit leaves the header as it is
    card.append(numRow('amount', { get: () => v.amount, set: (val, fin) => { v.amount = val; changed('render', fin); }, step: 0.01, slider: true, smin: -2, smax: 2 }));
    if (resolveName(v.name) === QUAD_NAME) { buildQuadCard(card, v); box.append(card); return; }
    const inst = info ? syncVariation(v) : null; // also fills v.res for the formula variations
    const formulaVar = !!(inst && inst.isFormulaRessource);
    // text resources beside a preset parameter (knots3D / sattractor3D's formulas, lsystem3D_js's grammar): the preset
    // loads them, and an edited one goes in after the parameters (JWildfire then unlinks the preset)
    const textPreset = !!(inst && inst.getRessourceNames && inst.getRessourceNames() && inst.getRessourceNames().some(rn => resType(inst, rn) === 'BYTEARRAY') && inst.getParameterNames().some(n => /^preset_?id$/i.test(n)));
    if (formulaVar) {
      // the plot variations' formulas: Java expressions over their own variables (see formulaArgs())
      const err = el('div', { class: 'muted ferr' });
      const showErr = () => { const e = inst.checkFormulas(); err.textContent = e ? '⚠ ' + e : ''; err.hidden = !e; };
      for (const rn of inst.getRessourceNames().filter(r => inst.isFormulaRessource(r))) {
        const ta = el('textarea', { class: 'formula', rows: 2, spellcheck: false, title: `Java expression in ${inst.formulaArgs().join(', ')}, param_a … param_f and pi; MathLib functions (sin, cos, sqr, pow, fabs, …)` });
        ta.value = (v.res && v.res[rn]) || '';
        ta.addEventListener('change', () => {
          v.res = { ...(v.res || {}), [rn]: ta.value.trim() };
          syncVariation(v, true);
          buildVars(); changed('render', true);
        });
        card.append(el('label', { class: 'frow' }, el('span', { text: rn }), ta));
      }
      showErr();
      card.append(err);
    } else if (inst && inst.getRessourceNames && inst.getRessourceNames()) {
      // text resources (ifs_tile's spec: an IFStile name, a pasted .aifs file or IFStile flames); pictures (the image
      // variations) get a picture row instead
      const rnames = inst.getRessourceNames();
      if (rnames.some(rn => [IMAGE_RES, IMAGE_NAME_RES].includes(resType(inst, rn)))) { buildImageRows(card, v, inst); }
      for (const rn of rnames) {
        if (resType(inst, rn) === OBJ_RES) { buildObjRow(card, v, rn); continue; }
        if ([IMAGE_RES, IMAGE_NAME_RES, 'HREF', 'REFERENCE', 'FLAME_FILENAME'].includes(resType(inst, rn))) continue;
        // a sub-flame variation's flame: load one from a file, or take the flame being edited (its XML)
        if (rn === 'flame' && SUBFLAME_VARS.has(v.name)) {
          const setXml = (xml) => { v.res = { ...(v.res || {}), flame: xml }; syncVariation(v); buildVars(); changed('render', true); };
          const load = el('button', { text: 'Load .flame…', title: 'Use the first flame of a .flame file as the sub-flame', onclick: () => {
            const fi = el('input', { type: 'file', accept: '.flame,.xml,text/xml' });
            fi.addEventListener('change', async () => {
              const f = fi.files[0]; if (!f) return;
              try { const r = parseFlames(await f.text()); if (!r.flames.length) throw new Error('no flame'); setXml(flameToXML(r.flames[0])); } catch (e) { toast('No flame in ' + f.name); }
            });
            fi.click();
          } });
          const cur = el('button', { text: 'Use this flame', title: 'Use a copy of the flame being edited (as it is now) as the sub-flame', onclick: () => setXml(flameToXML(app.flame)) });
          let nm = '';
          try { const r = parseFlames((v.res && v.res.flame) || ''); nm = r.flames.length ? `${r.flames[0].name || 'flame'}, ${r.flames[0].layers[0].xforms.length} transforms` : 'no flame: fails to init'; } catch (e) { nm = 'unreadable'; }
          card.append(el('div', { class: 'row' }, el('label', { text: 'sub-flame' }), el('span', { class: 'muted', text: nm }), load, cur));
        }
        const ta = el('textarea', { class: 'formula', rows: 3, spellcheck: false, title: RES_HELP[v.name] || rn });
        ta.value = (v.res && v.res[rn]) || '';
        ta.addEventListener('change', () => {
          v.res = { ...(v.res || {}), [rn]: ta.value };
          syncVariation(v, textPreset);
          buildVars(); changed('render', true);
        });
        card.append(el('label', { class: 'frow' }, el('span', { text: rn }), ta));
      }
    }
    if (info) {
      // a dynamic variation shows the parameters that apply to its current settings
      const dyn = isDynamicVariation(v.name);
      const plist = dyn && inst ? inst.getParameterNames().map((n, i) => ({ name: n, kind: inst.paramKinds()[i] || 'd', value: Number(inst.getParameterValues()[i]) })) : info.params;
      for (const p of plist) {
        if (!(p.name in v.params)) v.params[p.name] = p.value;
        const isInt = p.kind === 'i';
        const cur = v.params[p.name];
        const span = Math.max(1, Math.abs(cur) * 2);
        const set = (val, fin) => {
          v.params[p.name] = val;
          // a preset id loads that preset's formulas and ranges; editing a range unlinks the preset (the plot
          // variations; knots3D, sattractor3D and lsystem3D_js load their formulas / grammar the same way)
          if ((formulaVar || (textPreset && /^preset_?id$/i.test(p.name))) && fin) { syncVariation(v); buildVars(); }
          else if (dyn && fin && inst.dynamicParameterExpansion(p.name)) { syncVariation(v); buildVars(); }
          else if (fin && syncLinked(v, p.name)) buildVars();
          changed('render', fin);
        };
        const smin = p.name === 'preset_id' ? -1 : isInt ? Math.min(-10, Math.floor(cur) - 5) : -span;
        const smax = p.name === 'preset_id' && formulaVar ? inst.presetCount() - 1 : isInt ? Math.max(10, Math.ceil(cur) + 5) : span;
        // a parameter that picks one of a list (polyhedral_sphere's group, projection, ...): the slider spans the list,
        // and a line under it names the current choice
        const choices = paramChoices(v.name, p.name);
        let hint = null;
        const setP = choices ? (val, fin) => { set(val, fin); if (hint) hint.textContent = choiceText(choices, val); } : set;
        card.append(numRow(p.name, { get: () => v.params[p.name], set: setP, int: isInt, step: isInt ? 1 : 0.01, slider: true, smin: choices ? 0 : smin, smax: choices ? choices.length - 1 : smax }));
        if (choices) { hint = el('div', { class: 'muted', text: choiceText(choices, v.params[p.name]) }); card.append(hint); }
        // obj_mesh_primitive_wf: which of JWildfire's shapes the number picks
        if (v.name === 'obj_mesh_primitive_wf' && p.name === 'primitive') {
          const i = Math.trunc(v.params.primitive);
          card.append(el('div', { class: 'muted', text: i >= 0 && i < MESH_PRIMITIVES.length ? `${i}: ${MESH_PRIMITIVES[i]} (0 – ${MESH_PRIMITIVES.length - 1}: ${MESH_PRIMITIVES.join(', ')})` : `no such primitive: a cube (0 – ${MESH_PRIMITIVES.length - 1})` }));
        }
      }
    }
    box.append(card);
  });
  if (xf.unsupported && xf.unsupported.length) box.append(el('div', { class: 'muted', text: 'Not supported (kept on save): ' + xf.unsupported.map(u => u.raw).join(', ') }));
}
// apply a model variation to a fresh instance and read its state back (a preset id sets formulas and
// ranges; an edited formula or range clears the preset id). Returns the instance.
// formulaEdited: a formula was just typed, so it goes in after the parameters (and unlinks the preset);
// otherwise resources first, as when a file is read, so a changed preset id loads its formulas
// quad_cf: the mode, then per quadrant its variation (click the name to choose another), its amount and split
// point, and that variation's own parameters (kept in the quadrant's resource, see engine/variations/quadcf.js)
function buildQuadCard(card, v) {
  if (!v.res) v.res = newVariationState(QUAD_NAME).res;
  if (!('mode' in v.params)) v.params.mode = 0;
  card.append(numRow('mode', { get: () => v.params.mode, set: (val, fin) => { v.params.mode = val; changed('render', fin); }, int: true, min: 0, max: 1, step: 1, slider: true, smin: 0, smax: 1 }));
  card.append(el('div', { class: 'muted qhelp', text: 'Mode 0: the average of the quadrants the point is in (linear in a gap). Mode 1: quad\'s inverted form. Raise a quadrant\'s colorblend to give it its own colour; gradient shifts that colour along the palette away from the split point.' }));
  for (const q of QUADS) {
    const sub = parseSub(v.res[q + '_variation'], q);
    const save = () => { v.res = { ...v.res, [q + '_variation']: subText(sub) }; };
    const qb = el('div', { class: 'quad' });
    const pick = el('button', {
      class: 'vname', title: `Choose the ${QUAD_LABELS[q].toLowerCase()} quadrant's variation`,
      onclick: () => app.pickVariation((n) => {
        n = resolveName(String(n).trim());
        if (!hasVariation(n)) { toast(`Unknown variation “${n}”`); return; }
        if (n === QUAD_NAME) { toast('quad_cf can\'t hold another quad_cf'); return; }
        const st = newVariationState(n);
        sub.name = n; sub.params = st.params; sub.res = st.res || null;
        save(); buildVars(); changed('render', true);
      }, `${QUAD_LABELS[q]} quadrant…`),
    }, el('b', { text: sub.name }), el('span', { class: 'caret', text: ' ▾' }));
    qb.append(el('div', { class: 'vh', 'data-sk': 'keep' }, el('span', { class: 'qlab', text: QUAD_LABELS[q] }), pick));
    for (const k of ['amount', 'shiftx', 'shifty']) {
      const pn = q + '_' + k;
      if (!(pn in v.params)) v.params[pn] = k === 'amount' ? 1 : 0;
      qb.append(numRow(k, { get: () => v.params[pn], set: (val, fin) => { v.params[pn] = val; changed('render', fin); }, step: 0.01, slider: true, smin: -2, smax: 2 }));
    }
    // the quadrant's colour: a palette position (the slider shows the palette), how strongly points take it on, and
    // how far it shifts along the palette with distance from the split point
    for (const k of ['color', 'colorblend', 'gradient']) {
      const pn = q + '_' + k;
      if (!(pn in v.params)) v.params[pn] = k === 'color' ? QUAD_COLOR_DEFAULTS[q] : 0;
      const o = k === 'gradient' ? { step: 0.01, slider: true, smin: -2, smax: 2 } : { min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1 };
      const row = numRow(k, { get: () => v.params[pn], set: (val, fin) => { v.params[pn] = val; changed('render', fin); }, ...o });
      const rng = k === 'color' && row.querySelector('input[type=range]');
      if (rng) { rng.classList.add('palrange'); rng.style.background = paletteGradientCss(); }
      qb.append(row);
    }
    const info = variationInfo(sub.name);
    if (info) {
      // every parameter is stored (some variations pick random defaults, and the GPU must see the same values)
      let filled = false;
      for (const p of info.params) {
        if (!(p.name in sub.params)) { sub.params[p.name] = p.value; filled = true; }
        const isInt = p.kind === 'i', cur = sub.params[p.name], span = Math.max(1, Math.abs(cur) * 2);
        qb.append(numRow(p.name, { get: () => sub.params[p.name], set: (val, fin) => { sub.params[p.name] = val; save(); changed('render', fin); }, int: isInt, step: isInt ? 1 : 0.01, slider: true, smin: isInt ? Math.min(-10, Math.floor(cur) - 5) : -span, smax: isInt ? Math.max(10, Math.ceil(cur) + 5) : span }));
      }
      if (filled) save();
    } else qb.append(el('div', { class: 'muted', text: `Unknown variation ${sub.name}: this quadrant does nothing` }));
    card.append(qb);
  }
}
// the picture of an image variation (colormap_wf, displacemap_wf, post_bumpmap_wf, kaleidoimg, plane_wf, ...).
// "inlined_image" keeps the picture file in the flame, as JWildfire does when it inlines one; Load puts the picked
// file there. A variation with only a file-name resource (plane_wf), or a JWildfire flame that names a file on its
// author's disk instead of inlining it, gets the picture by that name for this session (the flame keeps the name).
function buildImageRows(card, v, inst) {
  const rnames = inst.getRessourceNames();
  const inl = rnames.find(rn => resType(inst, rn) === IMAGE_RES);
  const nameRes = rnames.filter(rn => resType(inst, rn) === IMAGE_NAME_RES);
  const pick = (accept, cb) => { const fi = el('input', { type: 'file', accept }); fi.addEventListener('change', () => { if (fi.files[0]) cb(fi.files[0]); }); fi.click(); };
  const done = () => { syncVariation(v); buildVars(); changed('render', true); };
  if (inl) {
    const hex = v.res && v.res[inl];
    const ii = hex ? imageInfo(hex) : null;
    const fname = nameRes.map(rn => v.res && v.res[rn]).find(Boolean);
    const what = !hex ? (fname ? `file ${fname} (not in the flame: load it)` : 'none: the default gradient') : ii && ii.w ? `${ii.w} × ${ii.h}, in the flame (${Math.round(hex.length / 2048)} KB)` : ii && ii.error ? 'can\'t read this picture: the default gradient' : 'decoding…';
    const load = el('button', { text: 'Load…', title: 'Pick a picture (PNG, JPEG, GIF, WebP); it is saved inside the flame, as JWildfire inlines it', onclick: () => pick('image/*', async (file) => {
      // JWildfire's setRessource: a file name clears the inlined picture, so the name goes
      const res = { ...(v.res || {}) };
      for (const rn of nameRes) delete res[rn];
      res[inl] = await fileToHex(file);
      v.res = res;
      done();
    }) });
    const clear = el('button', { text: 'Clear', title: 'Use the default gradient', disabled: hex ? null : true, onclick: () => { v.res = { ...(v.res || {}), [inl]: '' }; done(); } });
    card.append(el('div', { class: 'row' }, el('label', { text: 'image' }), el('span', { class: 'muted', text: what }), load, clear));
    return;
  }
  // file names only (plane_wf): the picture for this session
  for (const rn of nameRes) {
    const name = v.res && v.res[rn];
    const ni = name ? namedImageInfo(name) : null;
    const what = !name ? 'none' : ni ? `${name}, ${ni.w} × ${ni.h} (this session only: the flame keeps the name)` : `${name} (not loaded: load it)`;
    const load = el('button', { text: 'Load…', title: 'Pick a picture; the flame keeps only its file name, as in JWildfire', onclick: () => pick('image/*', async (file) => {
      try { await loadNamedImage(file.name, file); } catch (e) { toast('Can\'t read ' + file.name); return; }
      v.res = { ...(v.res || {}), [rn]: file.name };
      done();
    }) });
    const clear = el('button', { text: 'Clear', disabled: name ? null : true, onclick: () => { v.res = { ...(v.res || {}), [rn]: '' }; done(); } });
    card.append(el('div', { class: 'row' }, el('label', { text: rn.replace(/_filename$/, '') }), el('span', { class: 'muted', text: what }), load, clear));
  }
}
// an OBJ file a mesh variation reads (obj_mesh_wf, dla3d_wf's node and junction meshes): the flame keeps only its
// file name, as JWildfire's; Load reads the file for this session (engine/variations/meshes.js)
function buildObjRow(card, v, rn) {
  const name = v.res && v.res[rn];
  const oi = name ? objInfo(name) : null;
  const what = !name ? 'none (a cube)' : oi ? `${name}: ${oi.vertices} vertices, ${oi.faces} faces` : `${name} (not loaded: a cube)`;
  const tip = !name ? 'No OBJ file: JWildfire\'s default cube' : oi ? `${name}: ${oi.vertices} vertices, ${oi.faces} faces. Kept for this session only: the flame saves just the file name, as JWildfire does` : `${name} isn't loaded in this session: load it (until then the variation uses a cube)`;
  const load = el('button', { text: 'Load…', title: 'Pick an OBJ mesh file; the flame keeps only its file name, as in JWildfire', onclick: () => {
    const fi = el('input', { type: 'file', accept: '.obj,text/plain' });
    fi.addEventListener('change', async () => {
      const file = fi.files[0]; if (!file) return;
      try { await loadObjFile(file.name, file); } catch (e) { toast('Can\'t read ' + file.name); return; }
      v.res = { ...(v.res || {}), [rn]: file.name };
      syncVariation(v); buildVars(); changed('render', true);
    });
    fi.click();
  } });
  const clear = el('button', { text: 'Clear', disabled: name ? null : true, onclick: () => { v.res = { ...(v.res || {}), [rn]: '' }; syncVariation(v); buildVars(); changed('render', true); } });
  card.append(el('div', { class: 'row' }, el('label', { text: rn.replace(/_filename$/, '').replace(/_/g, ' ') }), load, clear),
    el('div', { class: 'muted', text: what, title: tip, style: 'margin:-2px 0 4px 98px;font-size:12px;overflow-wrap:anywhere' }));
}
// the variations that run a flame of their own (engine/variations/subflame.js)
const SUBFLAME_VARS = new Set(['subflame_wf', 'pre_subflame_wf', 'ringsubflame', 'glynns3subfl']);
const RES_HELP = { ifs_tile: 'preset 0: an IFStile name such as [a2.b2-b.2a.b2]B4[x^4+x^2-2x+1] (searched for tiles), a pasted .aifs file, or pasted IFStile flames' };
function syncVariation(v, formulaEdited = false) {
  const f = createVariation(v.name);
  if (!f) return null;
  const hasRes = !!(f.getRessourceNames && f.getRessourceNames());
  if (!hasRes && !isDynamicVariation(v.name)) return f;
  const setRes = () => applyResources(f, v.res);
  if (!formulaEdited) setRes();
  for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
  if (formulaEdited) setRes();
  const names = f.getParameterNames(), vals = f.getParameterValues();
  names.forEach((n, i) => { v.params[n] = Number(vals[i]); });
  if (hasRes) v.res = variationResources(f);
  return f;
}
// a parameter whose setParameter changes others too (attractor_flow's preset loads a set of values, and changing
// any other value clears the preset): set it last on a fresh instance with the rest, and take every value back
function syncLinked(v, pname) {
  const f = createVariation(v.name);
  if (!f) return false;
  for (const [pn, pv] of Object.entries(v.params || {})) if (pn !== pname) { try { f.setParameter(pn, pv); } catch (e) { } }
  try { f.setParameter(pname, v.params[pname]); } catch (e) { return false; }
  const names = f.getParameterNames(), vals = f.getParameterValues();
  let any = false;
  names.forEach((n, i) => { const x = Number(vals[i]); if (n !== pname && n in v.params && x === x && x !== v.params[n]) { v.params[n] = x; any = true; } });
  return any;
}
function addVariation(name) {
  const xf = app.curXf(); if (!xf) return;
  name = resolveName(name.trim());
  if (!hasVariation(name)) { toast(`Unknown variation “${name}”`); return; }
  const st = newVariationState(name);
  const nv = newVariation(name, xf.variations.length ? 0.5 : 1, st.params);
  if (st.res) nv.res = st.res;
  xf.variations.push(nv);
  $('varSearch').value = '';
  buildVars(); buildXforms(); changed('render', true);
}
// swap a transform's variation for another: same position, amount and priority; the new one's parameters at
// their defaults
function replaceVariation(xf, k, name) {
  name = resolveName(String(name).trim());
  if (!hasVariation(name)) { toast(`Unknown variation “${name}”`); return; }
  const old = xf.variations[k];
  if (!old || old.name === name) return;
  const st = newVariationState(name);
  const nv = newVariation(name, old.amount, st.params);
  if (st.res) nv.res = st.res;
  if (old.priority !== null && old.priority !== undefined) nv.priority = old.priority;
  xf.variations[k] = nv;
  buildVars(); buildXforms(); changed('render', true);
  toast(`${old.name} → ${name}`);
}
$('bAddVar').onclick = () => addVariation($('varSearch').value);
// searchable list of every variation (a <datalist> shows at most 512 entries in Chrome, and there are more)
{
  const inp = $('varSearch'), list = $('varPick');
  let shown = [], active = -1;
  const sorted = allNames.slice().sort((a, b) => a.localeCompare(b));
  // on a desktop the list opens large over the image view (left of the side panel, so the search box stays in
  // sight), the names in columns; on phones it is the dropdown under the search box
  // in a snicker-kit pop-out window (the Variations palette moved to its own window) it is the dropdown too
  const big = () => inp.ownerDocument === document && !document.body.classList.contains('tabbed') && matchMedia('(pointer: fine)').matches && innerWidth >= 900;
  const place = () => {
    const isBig = big();
    list.classList.toggle('big', isBig);
    list.classList.remove('up'); list.style.maxHeight = '';
    // the big list covers the image view only: between the two bars on a wide screen
    const pal = inp.closest('.sk-pal');
    if (isBig && pal) {   // snicker-kit: palettes blur what is behind them, which traps position:fixed, so the list goes to the page
      if (list.parentElement !== document.body) document.body.append(list);
      const pr = pal.getBoundingClientRect(), roomR = innerWidth - pr.right, roomL = pr.left;
      if (roomR >= roomL) { list.style.left = Math.round(pr.right + 8) + 'px'; list.style.right = '12px'; }
      else { list.style.left = '12px'; list.style.right = Math.round(innerWidth - pr.left + 8) + 'px'; }
      return;
    }
    if (list.parentElement !== inp.parentElement) inp.parentElement.append(list);
    if (isBig) {
      list.style.right = Math.max(8, innerWidth - $('panel').getBoundingClientRect().left + 8) + 'px';
      const L = $('panelL'); list.style.left = (L.hidden ? 12 : Math.round(L.getBoundingClientRect().right) + 8) + 'px';
      return;
    }
    list.style.left = '';
    list.style.right = '';
    // the dropdown opens upward when there is more room above the search box, and stays on the screen
    const r = inp.getBoundingClientRect(), below = innerHeight - r.bottom - 10, above = r.top - 10;
    const up = below < 240 && above > below;
    list.classList.toggle('up', up);
    list.style.maxHeight = Math.max(120, Math.min(320, up ? above : below)) + 'px';
  };
  const cols = () => { if (!list.classList.contains('big')) return 1; const o = list.querySelector('.opt'); return o ? Math.max(1, Math.round(list.clientWidth / o.offsetWidth)) : 1; };
  const render = () => {
    const q = inp.value.trim().toLowerCase();
    // names starting with the query first, then names containing it
    shown = q ? [...sorted.filter(n => n.toLowerCase().startsWith(q)), ...sorted.filter(n => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q))] : sorted;
    list.textContent = '';
    const frag = document.createDocumentFragment();
    if (list.classList.contains('big')) frag.append(el('div', { class: 'head' + (onPick ? ' replace' : ''), text: `${pickTitle ? pickTitle + ' · ' : ''}${shown.length} of ${sorted.length} variations${q ? ` matching “${inp.value.trim()}”` : ''} · type to filter · click or Enter to ${onPick ? 'choose' : 'add'} · Esc closes` }));
    shown.forEach((n, i) => frag.append(el('div', { class: 'opt' + (i === active ? ' on' : ''), role: 'option', text: n, title: n, 'data-i': String(i) })));
    if (!shown.length) frag.append(el('div', { class: 'none', text: 'no match' }));
    list.append(frag);
  };
  // onPick: what a pick does instead of adding (replacing a variation), with its title; cleared when the list closes
  let onPick = null, pickTitle = '';
  const open = () => { active = -1; place(); render(); list.hidden = false; list.scrollTop = 0; inp.setAttribute('aria-expanded', 'true'); };
  const close = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); onPick = null; pickTitle = ''; };
  const pick = (n) => { const f = onPick; close(); inp.value = ''; if (f) f(n); else addVariation(n); };
  const move = (d) => {
    if (list.hidden) open();
    active = Math.max(0, Math.min(shown.length - 1, active + d));
    for (const o of list.querySelectorAll('.opt.on')) o.classList.remove('on');
    const o = list.querySelector(`.opt[data-i="${active}"]`); if (o) { o.classList.add('on'); o.scrollIntoView({ block: 'nearest' }); }
  };
  inp.addEventListener('input', () => { active = -1; if (list.hidden) open(); else render(); });
  inp.addEventListener('focus', () => { if (!useSheet()) open(); });
  inp.addEventListener('pointerdown', () => { if (!useSheet() && list.hidden) setTimeout(open, 0); }); // already focused (e.g. right after adding one)
  inp.addEventListener('keydown', (e) => {
    // in the big list: up / down a row, left / right a name (the caret moves as usual while nothing is chosen)
    if (e.key === 'ArrowDown') { e.preventDefault(); move(active < 0 ? 1 : cols()); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-cols()); }
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && active >= 0 && list.classList.contains('big')) { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter') { e.preventDefault(); const n = active >= 0 ? shown[active] : (hasVariation(inp.value.trim()) ? inp.value : shown.length === 1 ? shown[0] : inp.value); pick(n); }
  });
  // pointerdown keeps the input focused while choosing (and while scrolling the list or clicking between names)
  list.addEventListener('pointerdown', (e) => { e.preventDefault(); const o = e.target.closest('.opt'); if (o) pick(shown[+o.dataset.i]); });
  // (the big list is placed for the window; a phone's keyboard resizes the window too, so only the big one closes)
  addEventListener('resize', () => { if (list.classList.contains('big')) close(); });
  $('bVarDrop').addEventListener('pointerdown', (e) => { e.preventDefault(); if (useSheet()) return; if (list.hidden) { inp.focus(); open(); } else close(); });
  $('bVarDrop').addEventListener('click', () => { if (useSheet()) openSheet(); });
  // ? next to Variations: the JWildfire variations sheet, on the current transform's variations
  $('bVarRef').addEventListener('click', async () => { const xf = app.curXf(); if (!(await openVarRef(xf ? xf.variations.map(v => resolveName(v.name)) : []))) toast('Could not load the variations sheet'); });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) close(); }, 120));

  // phones / touch: the box opens a full-screen list instead (a dropdown under the box sits behind the keyboard).
  // Its search field is at the top and gets the keyboard only when tapped; the list fills the space above the
  // keyboard (visualViewport); a tap on a name adds it (a scroll that starts on a name doesn't).
  const useSheet = () => !big() && (document.body.classList.contains('tabbed') || matchMedia('(pointer: coarse)').matches);
  const sheet = el('div', { id: 'varSheet', class: 'varsheet', role: 'dialog', 'aria-label': 'Add a variation', hidden: '' });
  const sq = el('input', { type: 'search', placeholder: `Search ${sorted.length} variations`, spellcheck: 'false', autocomplete: 'off', enterkeyhint: 'search' });
  const sx = el('button', { class: 'x', title: 'Close', text: '✕' });
  const scount = el('div', { class: 'count' });
  const slist = el('div', { class: 'items', role: 'listbox' });
  sheet.append(el('div', { class: 'top' }, sq, sx), scount, slist);
  document.body.append(sheet);
  let sshown = [], sheetPick = null, sheetTitle = '';
  const sRender = () => {
    const q = sq.value.trim().toLowerCase();
    sshown = q ? [...sorted.filter(n => n.toLowerCase().startsWith(q)), ...sorted.filter(n => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q))] : sorted;
    const xf = app.curXf();
    scount.textContent = `${sheetTitle ? sheetTitle + ' · ' : ''}${sshown.length} of ${sorted.length}${q ? ` matching “${sq.value.trim()}”` : ''} · tap one to ${sheetPick ? 'choose it' : 'add it'}${xf ? '' : ' (select a transform first)'}`;
    slist.textContent = '';
    const frag = document.createDocumentFragment();
    sshown.forEach((n, i) => frag.append(el('div', { class: 'opt', role: 'option', text: n, 'data-i': String(i) })));
    if (!sshown.length) frag.append(el('div', { class: 'none', text: 'no match' }));
    slist.append(frag);
    slist.scrollTop = 0;
  };
  const fit = () => {
    const v = window.visualViewport;
    sheet.style.top = (v ? v.offsetTop : 0) + 'px';
    sheet.style.height = (v ? v.height : innerHeight) + 'px';
  };
  const openSheet = (cb = null, title = '') => { inp.blur(); close(); sheetPick = cb; sheetTitle = title; sq.value = ''; sRender(); fit(); sheet.hidden = false; };
  const closeSheet = () => { sq.blur(); sheet.hidden = true; sheetPick = null; sheetTitle = ''; };
  const sheetChoose = (n) => { const f = sheetPick; closeSheet(); if (f) f(n); else addVariation(n); };
  if (window.visualViewport) { visualViewport.addEventListener('resize', () => { if (!sheet.hidden) fit(); }); visualViewport.addEventListener('scroll', () => { if (!sheet.hidden) fit(); }); }
  sq.addEventListener('input', sRender);
  sq.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    else if (e.key === 'Enter') { e.preventDefault(); sq.blur(); if (sshown.length === 1) sheetChoose(sshown[0]); }
  });
  sx.addEventListener('click', closeSheet);
  slist.addEventListener('click', (e) => { const o = e.target.closest('.opt'); if (!o) return; sheetChoose(sshown[+o.dataset.i]); });
  // the box: on phones a button for the sheet (read-only, so tapping it doesn't bring up the keyboard)
  // choose a variation for something other than adding (replace): the big list on a desktop, else the sheet
  app.pickVariation = (cb, title) => {
    if (big()) { inp.focus({ preventScroll: true }); onPick = cb; pickTitle = title || ''; inp.value = ''; open(); }
    else openSheet(cb, title);
  };
  const sheetMode = () => { const m = useSheet(); inp.readOnly = m; inp.placeholder = m ? 'Add variation… (tap for the list)' : 'Add variation… (type to search)'; return m; };
  sheetMode();
  addEventListener('resize', () => { if (sheet.hidden) sheetMode(); });
  // opened on the click: opened on pointerdown, the tap's click would land on the sheet (on a name)
  inp.addEventListener('pointerdown', (e) => { if (sheetMode()) e.preventDefault(); }, true);
  inp.addEventListener('click', (e) => { if (sheetMode()) { e.preventDefault(); openSheet(); } }, true);
  inp.addEventListener('focus', () => { if (useSheet()) { inp.blur(); openSheet(); } }, true);
}
// the header's Randomize: every variation of the transform (right-click / long-press: nudge one variable of one of them)
{
  const hb = randomButton('🎲 Randomize', "Randomize the variables of this transform's variations (right-click or long-press: nudge one variable)", (nudge) => {
    const xf = app.flame ? app.curXf() : null; if (!xf) return;
    const ks = xf.variations.map((v, k) => k).filter(k => resolveName(xf.variations[k].name) !== QUAD_NAME && canRandomize(xf.variations[k].name));
    if (!ks.length) { toast('Nothing to randomize here'); return; }
    if (nudge) randomizeVar(xf, ks[Math.floor(Math.random() * ks.length)], true);
    else { for (const k of ks) randomizeVar(xf, k, false, true); toast(`🎲 ${ks.map(k => xf.variations[k].name).join(', ')}`); }
    buildVars(); changed('render', true);
  });
  hb.id = 'bRandParams';
  const tgt = $('varTarget');
  const head = el('div', { class: 'varhead' });
  tgt.replaceWith(head);
  head.append(tgt, hb);
  hb.disabled = true; // buildVars() sets it once a flame is loaded
}
$('bRandVar').onclick = () => {
  const xf = app.curXf(); if (!xf) return;
  xf.variations.push(randomVariation(NICE, xf.variations.length ? 0.4 : 1));
  buildVars(); buildXforms(); changed('render', true);
};

// ------------------------------------------------------------------ panels: Xaos
function buildXaos() {
  const L = app.layer(), n = L.xforms.length;
  const g = $('xaosGrid'); g.innerHTML = '';
  g.style.gridTemplateColumns = `32px repeat(${n}, 56px)`;
  g.append(el('span', { text: '' }));
  for (let j = 0; j < n; j++) g.append(el('span', { text: '→' + (j + 1) }));
  for (let i = 0; i < n; i++) {
    g.append(el('span', { text: String(i + 1) }));
    const xf = L.xforms[i];
    for (let j = 0; j < n; j++) {
      const inp = el('input', { type: 'number', step: 0.1, min: 0 });
      inp.value = fmtNum(xf.modWeights && xf.modWeights[j] !== undefined ? xf.modWeights[j] : 1, 5);
      inp.addEventListener('change', () => {
        const v = Math.max(0, parseFloat(inp.value) || 0);
        if (!xf.modWeights) xf.modWeights = [];
        while (xf.modWeights.length < n) xf.modWeights.push(1);
        xf.modWeights[j] = v;
        changed('render', true);
      });
      g.append(inp);
    }
  }
}
$('bXaosReset').onclick = () => { for (const xf of app.layer().xforms) xf.modWeights = []; buildXaos(); changed('render', true); };

// ------------------------------------------------------------------ image size presets (viewer and final render)
const SIZE_PRESETS = [
  ['16:9', [[3840, 2160, '4K'], [2560, 1440, 'QHD'], [1920, 1080, 'Full HD'], [1600, 900], [1280, 720, 'HD'], [960, 540], [640, 360]]],
  ['16:10', [[2560, 1600], [1920, 1200], [1440, 900], [1280, 800]]],
  ['4:3', [[1600, 1200], [1024, 768], [800, 600, 'JWildfire default'], [640, 480]]],
  ['3:2', [[1800, 1200], [1200, 800]]],
  ['1:1', [[2048, 2048], [1080, 1080], [1024, 1024], [800, 800], [512, 512]]],
  ['4:5 portrait', [[1080, 1350], [800, 1000]]],
  ['9:16 portrait', [[1080, 1920], [720, 1280]]],
  ['21:9', [[2560, 1080]]],
];
// the flame's image size: the viewer's shape and the final render's size (one size, as in JWildfire). The visible
// scale is kept when the width changes; the preview renders at the screen's size whatever this is.
function setFlameSize(w, h) {
  const f = app.flame;
  w = Math.max(16, Math.min(16000, Math.round(w) || f.width)); h = Math.max(16, Math.min(16000, Math.round(h) || f.height));
  if (w === f.width && h === f.height) { syncRenderSize(); return; }
  f.pixelsPerUnit *= w / f.width;
  f.width = w; f.height = h;
  stageW = stageH = 0; layout(); changed('render', true); buildCamera(); syncRenderSize();
}
// a size <select>: the preset matching the flame, or "Custom"
function showPreset(sel, f) {
  sel.value = f.width + 'x' + f.height;
  if (sel.value !== f.width + 'x' + f.height) sel.value = '';
}
// fill a <select> with the presets, grouped by aspect (values "WxH")
function fillSizePresets(sel) {
  for (const [group, sizes] of SIZE_PRESETS) {
    const g = el('optgroup', { label: group });
    for (const [w, h, note] of sizes) g.append(el('option', { value: w + 'x' + h, text: `${w}×${h}${note ? ' (' + note + ')' : ''}` }));
    sel.append(g);
  }
}

// ------------------------------------------------------------------ panels: Camera
let camRows = [];
function buildCamera() {
  const box = $('camProps'); box.innerHTML = '';
  const f = app.flame;
  const row = (label, key, o) => { const r = numRow(label, { get: () => f[key], set: (v, fin) => { f[key] = v; changed('render', fin); overlay.draw(); updateCamHint(); }, ...o }); camRows.push(r); box.append(r); };
  camRows = [];
  row('Centre X', 'centreX', { step: 0.01 });
  row('Centre Y', 'centreY', { step: 0.01 });
  row('Scale', 'pixelsPerUnit', { min: 0.0001, step: 1, slider: true, smin: 5, smax: 600 });
  row('Zoom', 'camZoom', { min: 0.0001, step: 0.01, slider: true, smin: 0.1, smax: 5 });
  row('Rotate', 'camRoll', { step: 1, slider: true, smin: -180, smax: 180 });
  row('Pitch', 'camPitch', { step: 1, slider: true, smin: -90, smax: 90 });
  row('Yaw', 'camYaw', { step: 1, slider: true, smin: -180, smax: 180 });
  row('Bank', 'camBank', { step: 1, slider: true, smin: -180, smax: 180 });
  row('Perspective', 'camPerspective', { step: 0.01, slider: true, smin: 0, smax: 1 });
  const sz = el('div', { class: 'row' }, el('label', { text: 'Aspect size' }));
  const wI = el('input', { type: 'number', min: 16, step: 1, value: f.width }), hI = el('input', { type: 'number', min: 16, step: 1, value: f.height });
  const setSize = () => setFlameSize(parseInt(wI.value, 10) || f.width, parseInt(hI.value, 10) || f.height);
  wI.addEventListener('change', setSize); hI.addEventListener('change', setSize);
  sz.append(wI, el('span', { text: '×' }), hI);
  // presets: the viewer takes the preset's shape; "Custom" when the size is none of them
  const pr = el('div', { class: 'row' }, el('label', { text: 'Preset' }));
  const sel = el('select', { id: 'selViewSize' });
  sel.append(el('option', { value: '', text: 'Custom' }));
  fillSizePresets(sel);
  showPreset(sel, f);
  sel.addEventListener('change', () => {
    if (!sel.value) return;
    const [w, h] = sel.value.split('x').map(Number);
    setFlameSize(w, h);
  });
  pr.append(sel);
  box.append(sz, pr);
  buildDOF(box);
  updateCamHint();
}
// depth of field (JWildfire's DOF tab): the amount; legacy DOF blurs by depth in front of the focus depth (camZ),
// "Focus point" by distance from a point, sharp within the area; the blur shape and its parameters
// (engine/dofshapes.js; the shapes without GPU code render on the CPU)
function buildDOF(box) {
  const f = app.flame;
  const sub = el('div', { id: 'dofProps' });
  let subRows = [];
  const mk = (label, key, o) => { const r = numRow(label, { get: () => f[key], set: (v, fin) => { f[key] = v; changed('render', fin); updateCamHint(); if (key === 'camDOF') syncOn(); }, ...o }); if (o.tip) r.title = o.tip; return r; };
  const srow = (label, key, o) => { const r = mk(label, key, o); subRows.push(r); sub.append(r); return r; };
  const fill = () => {
    camRows = camRows.filter(r => !subRows.includes(r));
    subRows = []; sub.innerHTML = '';
    if (!dofActive(f)) return;
    const mode = el('div', { class: 'row' }, el('label', { text: 'Focus' }));
    const ms = el('select', { id: 'selDofMode' });
    ms.append(el('option', { value: '0', text: 'Depth (legacy)' }), el('option', { value: '1', text: 'Point (new DOF)' }));
    ms.value = f.newCamDOF ? '1' : '0';
    ms.title = 'Depth: points nearer than the focus depth blur. Point: points blur with their distance from the focus point, sharp within the area.';
    ms.addEventListener('change', () => { f.newCamDOF = ms.value === '1'; fill(); changed('render', true); });
    mode.append(ms); sub.append(mode);
    if (f.newCamDOF) {
      srow('Focus X', 'focusX', { step: 0.01, slider: true, smin: -3, smax: 3 });
      srow('Focus Y', 'focusY', { step: 0.01, slider: true, smin: -3, smax: 3 });
      srow('Focus Z', 'focusZ', { step: 0.01, slider: true, smin: -3, smax: 3 });
      srow('Area', 'camDOFArea', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2, tip: 'Radius around the focus point that stays sharp' });
      srow('Exponent', 'camDOFExponent', { min: 0.1, step: 0.05, slider: true, smin: 0.5, smax: 4, tip: 'How fast the blur grows with distance' });
    } else srow('Focus depth', 'camZ', { step: 0.01, slider: true, smin: -3, smax: 3, tip: 'Points nearer the camera than this depth blur (JWildfire\'s cam_zpos)' });
    const shr = el('div', { class: 'row' }, el('label', { text: 'Shape' }));
    const ss = el('select', { id: 'selDofShape' });
    for (const n of DOF_SHAPE_NAMES) ss.append(el('option', { value: n, text: DOF_SHAPE_LABELS[n] }));
    ss.value = dofShapeOf(f);
    ss.title = 'The shape of the blur (bokeh). Picking one sets its default scale, rotation, fade and parameters, as JWildfire does.';
    ss.addEventListener('change', () => { applyDOFShapeDefaults(f, ss.value); fill(); changed('render', true); });
    shr.append(ss); sub.append(shr);
    srow('Scale', 'camDOFScale', { step: 0.01, slider: true, smin: 0, smax: 3 });
    srow('Rotation', 'camDOFAngle', { step: 1, slider: true, smin: -180, smax: 180 });
    srow('Fade', 'camDOFFade', { min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1, tip: 'Spreads points inside the shape: 0 = on its outline, 1 = filled' });
    const sh = DOF_SHAPES[dofShapeOf(f)];
    sh.params.forEach((pn, i) => {
      const key = 'camDOFParam' + (i + 1);
      if (sh.brushes && i < sh.brushes) srow('Brush ' + (i + 1), key, { min: 0, max: 245, int: true, step: 1, slider: true, smin: 0, smax: 245, tip: 'JWildfire brush number (1..245, 0 = none)' });
      else srow(pn.replace(/_/g, ' '), key, { step: 0.01 });
    });
    const gp = gpuDOF(f);
    if (f.solidRendering) sub.append(el('p', { class: 'muted', text: 'Solid flames blur the finished image instead, with bokeh highlights (Solid panel); the shape settings don\'t apply to them.' }));
    else if (gp && gp.problem) sub.append(el('p', { class: 'muted', text: 'This shape renders on the CPU (it has no GPU version).' }));
    camRows.push(...subRows);
  };
  // the amount shows or hides the rest (only when it crosses 0, so a drag isn't interrupted)
  let was = dofActive(f);
  const syncOn = () => { if (dofActive(f) !== was) { was = dofActive(f); fill(); if (f.solidRendering) buildSolid($('solidProps'), solidCtx); } };
  box.append(el('h3', { text: 'Depth of field' }));
  const amt = mk('Amount', 'camDOF', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2, tip: 'How strong the blur is; 0 = off. Turns the 3D camera on.' });
  camRows.push(amt); box.append(amt, sub);
  fill();
}
function refreshCamera() { for (const r of camRows) r.refresh(); }
function updateCamHint() {
  const f = app.flame;
  const is3d = Math.abs(f.camPitch) > 1e-8 || Math.abs(f.camYaw) > 1e-8 || Math.abs(f.camBank) > 1e-8 || Math.abs(f.camPerspective) > 1e-8 || dofActive(f) || !!f.solidRendering;
  $('camHint').textContent = is3d ? '3D camera active: triangles are drawn in flat 2D and will not line up with the image.' : '';
}
$('bFit').onclick = () => { if (fitView(app.flame)) { refreshCamera(); overlay.draw(); changed('render', true); } };
$('bFit2').onclick = $('bFit').onclick;
$('bCamReset').onclick = () => { const f = app.flame; f.camPitch = f.camYaw = f.camBank = f.camPerspective = 0; f.camPosX = f.camPosY = f.camPosZ = 0; f.camDOF = 0; buildCamera(); overlay.draw(); updateCamHint(); changed('render', true); };

// ------------------------------------------------------------------ panels: Coloring
let toneRows = [];
function buildColoring() {
  const f = app.flame;
  const box = $('toneProps'); box.innerHTML = '';
  toneRows = [];
  const t = (label, key, o, kind = 'tone') => { const r = numRow(label, { get: () => f[key], set: (v, fin) => { f[key] = v; changed(kind, fin); }, ...o }); toneRows.push(r); return r; };
  box.append(
    t('Brightness', 'brightness', { min: 0, step: 0.1, slider: true, smin: 0, smax: 20 }),
    t('Contrast', 'contrast', { min: 0.01, step: 0.05, slider: true, smin: 0.1, smax: 5 }),
    t('Gamma', 'gamma', { min: 0.01, step: 0.05, slider: true, smin: 0.5, smax: 10 }),
    t('Gamma thresh.', 'gammaThreshold', { min: 0, step: 0.001, slider: true, smin: 0, smax: 0.2 }),
    t('Vibrancy', 'vibrancy', { min: 0, max: 1, step: 0.01, slider: true }),
    t('White level', 'whiteLevel', { min: 1, step: 1, slider: true, smin: 20, smax: 500 }),
    t('Saturation', 'saturation', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }),
    t('Low density', 'lowDensityBrightness', { min: 0, step: 0.01, slider: true, smin: 0, smax: 1 }),
    t('Balance R', 'balanceRed', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }),
    t('Balance G', 'balanceGreen', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }),
    t('Balance B', 'balanceBlue', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }),
    t('FG opacity', 'foregroundOpacity', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }),
  );
  const c = f.bgColor;
  $('bgColor').value = '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  $('bgTrans').checked = !!f.bgTransparency;
  const fb = $('filterProps'); fb.innerHTML = '';
  fb.append(selectRow('Kernel', KERNEL_NAMES, () => f.spatialFilterKernel, (v) => { f.spatialFilterKernel = v; changed('render', true); }));
  fb.append(t('Filter radius', 'spatialFilterRadius', { min: 0, step: 0.05, slider: true, smin: 0, smax: 3 }, 'render'));
  fb.append(t('Oversample', 'spatialOversampling', { min: 1, max: 4, int: true, slider: true, smin: 1, smax: 4 }, 'render'));
  fb.append(t('Antialias amt', 'antialiasAmount', { min: 0, max: 1, step: 0.01, slider: true }, 'render'));
  fb.append(t('Antialias rad', 'antialiasRadius', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }, 'render'));
}

// ------------------------------------------------------------------ panels: Symmetry, Conformal, Effects (JWildfire extensions v1.15)
const extCtx = { flame: () => app.flame, changed: (kind, fin) => changed(kind, fin), exportContours: () => { ensureFlameImages(app.flame).catch(() => false).then(() => startFinalRender(true)); } };
const solidCtx = { ...extCtx, solidToggled: () => { buildColoring(); buildXforms(); } };
// light globes: "Place on the image" waits for a tap on the render, then puts the globe just in front of the surface
// there (its point and normal come from the solid raster in the finisher worker)
app.globePick = null;
// the width of the flame the view shows, in flame units (a new globe's reach and size, the sliders' ranges)
solidCtx.viewWidth = () => preview && preview.view && preview.view.camW ? preview.view.camW : 0;
solidCtx.pickGlobe = (i, done, kind) => {
  app.globePick = { i, done, kind };
  $('cOverlay').style.cursor = 'crosshair';
  toast('Tap the flame where globe ' + (i + 1) + ' should go (Esc cancels)');
};
function endGlobePick() { app.globePick = null; $('cOverlay').style.cursor = ''; }
app.pickAt = async (u, v) => {
  const gp = app.globePick, f = app.flame;
  if (!gp || !f.solidGlobes || !f.solidGlobes[gp.i]) { endGlobePick(); return; }
  const hit = preview && preview.pickSolid ? await preview.pickSolid(u, v) : null;
  if (!hit) { toast('No surface there: tap on the flame (or wait for the render)'); return; }
  const G = f.solidGlobes[gp.i];
  // in front of the surface by a little more than the globe's size (at least 3% of the view's width)
  const camW = preview.view && preview.view.camW ? preview.view.camW : 2;
  const off = Math.max(G.size * 2.5, 0.03 * camW);
  G.x = +(hit.p[0] + hit.n[0] * off).toFixed(5); G.y = +(hit.p[1] + hit.n[1] * off).toFixed(5); G.z = +(hit.p[2] + hit.n[2] * off).toFixed(5);
  endGlobePick();
  if (gp.done) gp.done();
  // (a globe that casts shadows renders again: its shadow map is made while rendering)
  changed(gp.kind ? gp.kind() : 'tone', true);
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.globePick) { endGlobePick(); toast('Placing cancelled'); } });
function buildExtPanels() {
  buildSymmetry($('symProps'), extCtx);
  buildConformal($('confProps'), extCtx);
  buildEffects($('fxProps'), extCtx);
  buildSolid($('solidProps'), solidCtx);
}
$('bgColor').addEventListener('input', () => { const h = $('bgColor').value; app.flame.bgColor = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); changed('tone', false); });
$('bgColor').addEventListener('change', () => changed('tone', true));
$('bgTrans').addEventListener('change', () => { app.flame.bgTransparency = $('bgTrans').checked; changed('tone', true); });

// ------------------------------------------------------------------ panels: Palette
function drawPalStrip() {
  const cv = $('palStrip'), g = cv.getContext('2d');
  const id = g.createImageData(256, 1), p = app.layer().palette;
  for (let i = 0; i < 256; i++) { id.data[i * 4] = p[i][0]; id.data[i * 4 + 1] = p[i][1]; id.data[i * 4 + 2] = p[i][2]; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0);
}
function setPalette(pal, final = true) {
  app.layer().palette = pal;
  drawPalStrip(); buildXforms();
  // quad_cf's colour sliders show the palette
  if (final && (app.curXf()?.variations || []).some(v => resolveName(v.name) === QUAD_NAME)) buildVars();
  changed('render', final);
}
function resetPalAdjust() {
  app.palBase = null; app.palAdj = { shift: 0, hue: 0, sat: 0, bri: 0 };
  for (const r of palRows) r.refresh();
}
for (const n of Object.keys(PALETTE_PRESETS)) $('selPalPreset').append(el('option', { value: n, text: n }));
$('selPalPreset').prepend(el('option', { value: '', text: 'Choose…' }));
$('selPalPreset').value = '';
$('selPalPreset').addEventListener('change', () => { const n = $('selPalPreset').value; if (n) { resetPalAdjust(); setPalette(presetPalette(n)); } $('selPalPreset').value = ''; });
$('bPalRandom').onclick = () => { resetPalAdjust(); setPalette(randomPalette($('selPalStyle').value || undefined)); };
$('bPalReverse').onclick = () => { resetPalAdjust(); setPalette(app.layer().palette.slice().reverse()); };
$('bPalImport').onclick = () => { $('filePal').value = ''; $('filePal').click(); };
$('filePal').addEventListener('change', async () => {
  const file = $('filePal').files[0]; if (!file) return;
  const grads = parseGradientFile(await file.text(), file.name);
  if (!grads.length) { toast('No gradients found'); return; }
  if (grads.length === 1) { resetPalAdjust(); setPalette(grads[0].palette); return; }
  const list = $('gradList'); list.innerHTML = '';
  for (const gr of grads) {
    const sw = el('canvas', { width: 128, height: 1, style: 'width:100%;height:14px;display:block;image-rendering:pixelated' });
    const gg = sw.getContext('2d'), id = gg.createImageData(128, 1);
    for (let i = 0; i < 128; i++) { const c = gr.palette[i * 2]; id.data.set([c[0], c[1], c[2], 255], i * 4); }
    gg.putImageData(id, 0, 0);
    list.append(el('div', { onclick: () => { resetPalAdjust(); setPalette(gr.palette); } }, el('span', { text: gr.name }), sw));
  }
  list.hidden = false;
});

// Iris: the shared snicker02 gradient library (your gradients saved in Iris + its community collections).
// Picks load as the layer's 256-colour palette; "Save to Iris" puts the current palette into the library.
{
  const SG = window.SnickerGradients, box = $('palIris');
  if (!SG || !SG.buttons) box.hidden = true;
  else {
    const [pick, rand] = SG.buttons({
      title: 'Palette for this flame',
      onPick: (rec, how) => {
        resetPalAdjust(); setPalette(SG.rgb(rec));
        toast(`${how === 'random' ? '🎲 ' : ''}${rec.name}${rec.collection ? ' — ' + rec.collection + ' · ' + rec.author : ''}`);
      },
      onError: e => toast(e.message),
    });
    const save = el('button', { text: 'Save to Iris', title: 'Put this palette in your shared Iris gradient library' });
    save.onclick = () => {
      try {
        const r = SG.saveLut(`Campfire · ${app.flame.name || 'palette'}`, app.layer().palette, ['campfire']);
        toast(`Saved “${r.name}” to your Iris library`);
      } catch (e) { toast(e.message); }
    };
    box.append(pick, rand, save);
  }
}

const palRows = [];
function applyPalAdjust(final) {
  const L = app.layer();
  if (!app.palBase) app.palBase = L.palette.map(c => c.slice());
  const { shift, hue, sat, bri } = app.palAdj;
  const out = [];
  for (let i = 0; i < PALETTE_SIZE; i++) {
    const c = app.palBase[((i - Math.round(shift)) % 256 + 256) % 256];
    let [h, s, l] = rgb2hsl(c);
    h = (h + hue / 360 + 1) % 1; s = Math.max(0, Math.min(1, s + sat)); l = Math.max(0, Math.min(1, l + bri * (bri > 0 ? 1 - l : l)));
    out.push(hsl2rgb(h, s, l));
  }
  L.palette = out;
  drawPalStrip();
  changed('render', final);
  if (final) buildXforms();
}
{
  const box = $('palAdjust');
  const mk = (label, key, o) => { const r = numRow(label, { get: () => app.palAdj[key], set: (v, fin) => { app.palAdj[key] = v; applyPalAdjust(fin); }, ...o }); palRows.push(r); box.append(r); };
  mk('Shift', 'shift', { min: -255, max: 255, int: true, slider: true, smin: -128, smax: 128 });
  mk('Hue', 'hue', { min: -180, max: 180, step: 1, slider: true });
  mk('Saturation', 'sat', { min: -1, max: 1, step: 0.01, slider: true });
  mk('Lightness', 'bri', { min: -1, max: 1, step: 0.01, slider: true });
}
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hsl2rgb(h, s, l) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}

// ------------------------------------------------------------------ panels: Render
$('selPrevQ').addEventListener('change', () => { app.previewQ = +$('selPrevQ').value; try { localStorage.setItem('campfire.prevQ', app.previewQ); } catch (e) { } restart(); });
{
  const sel = $('selThreads'), hc = navigator.hardwareConcurrency || 4;
  sel.append(el('option', { value: '0', text: `Auto (${hc})` }));
  for (let i = 1; i <= hc; i++) sel.append(el('option', { value: String(i), text: String(i) }));
  sel.value = String(app.threads || 0);
  sel.addEventListener('change', () => {
    app.threads = +sel.value;
    try { localStorage.setItem('campfire.threads', app.threads); } catch (e) { }
    cpuPreview.setWorkers(threadCount());
    restart();
  });
}
{
  const sel = $('selDevice'), sup = gpuSupport();
  if (!sup.ok) { sel.querySelector('option[value="gpu"]').textContent = 'GPU (not available)'; sel.querySelector('option[value="gpu"]').disabled = true; if (app.device === 'gpu') app.device = 'cpu'; }
  sel.value = app.device;
  $('rowThreads').hidden = app.device === 'gpu';
  sel.addEventListener('change', () => {
    app.device = sel.value === 'gpu' ? 'gpu' : 'cpu';
    try { localStorage.setItem('campfire.device', app.device); } catch (e) { }
    if (app.device === 'gpu' && gpuPreview) gpuPreview.retryGPU();
    $('rowThreads').hidden = app.device === 'gpu';
    restart();
  });
}
$('selPrevRes').addEventListener('change', () => { app.previewRes = +$('selPrevRes').value; try { localStorage.setItem('campfire.prevRes', app.previewRes); } catch (e) { } restart(); });
// the final image is the flame's size (setFlameSize: the viewer follows)
function syncRenderSize() {
  $('rW').value = app.flame.width; $('rH').value = app.flame.height;
  if (anim) anim.refreshSize();
  $('rQ').value = app.flame.sampleDensity;
  showPreset($('selSize'), app.flame);
}
$('rW').addEventListener('change', () => setFlameSize(+$('rW').value, app.flame.height));
$('rH').addEventListener('change', () => setFlameSize(app.flame.width, +$('rH').value));
$('rQ').addEventListener('change', () => { const q = parseFloat($('rQ').value); if (q > 0) { app.flame.sampleDensity = q; pushHistory(); } });
fillSizePresets($('selSize'));
$('selSize').addEventListener('change', () => {
  const v = $('selSize').value;
  if (!v) return;
  const [w, h] = v.split('x').map(Number);
  setFlameSize(w, h);
});

let finalR = null, finalSize = null, finalSvg = false, previewReleased = false;
$('bRender').onclick = async () => { await ensureFlameImages(app.flame).catch(() => false); startFinalRender(false); };
// svg: render, then save the contour lines as SVG instead of the PNG
// size (snicker-kit Export): [w, h] instead of the Render section's size
function startFinalRender(svg, size) {
  const w = Math.round(size ? size[0] : +$('rW').value), h = Math.round(size ? size[1] : +$('rH').value), q = Math.max(1, +$('rQ').value || app.flame.sampleDensity);
  if (!(w >= 16 && h >= 16 && w <= 16000 && h <= 16000)) { toast('Size must be 16…16000 px'); kitFail('size must be 16…16000 px'); return; }
  const os = Math.max(1, app.flame.spatialOversampling | 0);
  const rasterBytes = w * h * os * os * 4 * 4;
  const hc = navigator.hardwareConcurrency || 4;
  const budget = Math.min(1.5e9, MEM * 0.3);
  let workers = Math.max(1, Math.min(threadCount(), Math.floor(budget / (rasterBytes * 2.2)) - 1));
  if (rasterBytes * 4 > budget) { if (!confirm(`This render needs about ${(rasterBytes * 4 / 1e9).toFixed(1)} GB of memory and may fail. Continue?`)) { kitFail('cancelled'); return; } workers = 1; }
  preview.stop();
  // the CPU preview's workers and histograms go while the final render runs (it gets the memory); back after
  if (preview === cpuPreview) { cpuPreview.release(); previewReleased = true; }
  if (finalR) finalR.destroy();
  finalSize = [w, h]; finalSvg = svg;
  $('bRender').disabled = true; $('bRenderCancel').hidden = false; $('rProg').hidden = false; $('rResult').hidden = true;
  const t0 = performance.now();
  const finalOpts = {
    onProgress: (p) => {
      const frac = Math.min(1, p.density / p.target);
      $('rProg').firstElementChild.style.width = (frac * 100).toFixed(1) + '%';
      saving.set(frac);
      const el2 = (performance.now() - t0) / 1000;
      const eta = frac > 0.02 ? el2 * (1 - frac) / frac : 0;
      $('rProg').lastElementChild.textContent = `${p.gpu ? 'GPU' : 'CPU'}  ·  ${(frac * 100).toFixed(1)}%  ·  ${(p.rate / 1e6).toFixed(1)} M it/s${eta ? '  ·  ~' + Math.ceil(eta) + ' s left' : ''}`;
    },
    onImage: (rgba, iw, ih) => finishRender(rgba, iw, ih),
    onWarnings: (w) => showRenderWarnings(w),
  };
  const fl = renderFlame(cloneFlame(app.flame), app.frame);
  renderXml = flameToXML(app.flame, VERSION);
  const cpuFinal = () => {
    finalR = new Renderer({ workers, toneLive: false, postEvery: 1500, float32: rasterBytes > 64e6, memBudget: rasterBytes * 4 > budget ? 0 : budget, ...finalOpts });
    finalR.start(fl, w, h, q);
  };
  if (app.device === 'gpu' && gpuSupport().ok) {
    const gr = finalR = new GPURenderer({ ...finalOpts, toneLive: false, walkers: 512, onContext: (state) => {
      if (finalR !== gr) return;
      if (state === 'lost') { $('rProg').lastElementChild.textContent = 'GPU reset — restarting…'; return; }
      // the render starts over on a fresh context, or on the CPU after repeated resets
      if (state === 'restored' && gr.start(fl, w, h, q)) return;
      toast('Rendering on the CPU: ' + (gr.lastError || 'the GPU reset'));
      gr.destroy(); cpuFinal();
    } });
    if (gr.start(fl, w, h, q)) return;
    toast('Rendering on the CPU: ' + gr.lastError);
    gr.destroy();
  }
  cpuFinal();
}
$('bRenderCancel').onclick = () => { if (finalR) { finalR.destroy(); finalR = null; } endRender(); kitFail('cancelled'); toast('Render cancelled'); };
let kitJob = null;   // { res, rej } while a snicker-kit Export is rendering
function kitFail(msg) { if (kitJob) { const j = kitJob; kitJob = null; j.rej(new Error(msg)); } }
function endRender() {
  $('bRender').disabled = false; $('bRenderCancel').hidden = true; $('rProg').hidden = true;
  if (previewReleased) { previewReleased = false; restart(); }
  else if (!app.paused) preview.resume();
}
let lastRender = null, renderXml = ''; // { blob, xml } of the last finished PNG render (xml as at its start), for the shelf
// "Also save the .flame file": a saved render (PNG or contour SVG) gets the flame it was rendered from, same base name
try { $('cbSaveFlame').checked = localStorage.getItem('campfire.saveFlame') !== '0'; } catch (e) { $('cbSaveFlame').checked = true; }
$('cbSaveFlame').addEventListener('change', () => { try { localStorage.setItem('campfire.saveFlame', $('cbSaveFlame').checked ? '1' : '0'); } catch (e) { } });
function saveFlameWith(imageName, xml) {
  if (!$('cbSaveFlame').checked || !xml) return;
  // a moment after the image: some browsers drop a second download started in the same tick
  setTimeout(() => download(imageName.replace(/\.[^.]+$/, '') + '.flame', xml, 'application/xml'), 400);
}
$('rDl').addEventListener('click', () => { if (lastRender) saveFlameWith($('rDl').download, lastRender.xml); });
function finishRender(rgba, w, h) {
  if (finalSvg && finalR) {
    // the contour lines of the finished render (ContourRenderer.trace + writeSVG)
    const lines = traceContours(app.flame, finalR.acc, finalR.view);
    const name = (app.flame.name || 'campfire').replace(/[^\w\-.]+/g, '_') + `_${w}x${h}_contours.svg`;
    saveFlameWith(download(name, contoursSVG(app.flame, lines, w, h), 'image/svg+xml'), renderXml);
    toast(`Contours saved: ${lines.length} lines`);
    finalR.destroy(); finalR = null; finalSvg = false;
    endRender();
    return;
  }
  const cv = el('canvas', { width: w, height: h });
  cv.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
  if (kitJob) {   // the kit's Export saves it (its own name and format)
    const j = kitJob; kitJob = null; j.res(cv);
    cv.toBlob((blob) => { lastRender = { blob, xml: renderXml }; }, 'image/png');
    if (finalR) { finalR.destroy(); finalR = null; }
    endRender();
    return;
  }
  cv.toBlob((blob) => {
    lastRender = { blob, xml: renderXml };
    const url = URL.createObjectURL(blob);
    const name = (app.flame.name || 'campfire').replace(/[^\w\-.]+/g, '_') + `_${w}x${h}.png`;
    $('rImg').src = url; $('rDl').href = url; $('rDl').download = name;
    $('rResult').hidden = false;
    saveFlameWith(download(name, blob), renderXml);
    toast('Render finished');
  }, 'image/png');
  if (finalR) { finalR.destroy(); finalR = null; }
  endRender();
}

// ------------------------------------------------------------------ animation (JWildfire's motion curves)
// The flame's fields hold its curves' values at app.frame (engine/motion.js applyFrame); an edit on a frame is keyed
// there (record, from pushHistory), as in JWildfire's editor. Desktop only: the Animation section is hidden on phones
// and touch-only tablets (a flame's curves still apply there, at its own frame).
let animSnap = null;
function renderSrc() { return app.flame ? renderFlame(app.flame, app.frame) : app.flame; }
function animSync() {
  if (!app.flame) return;
  applyFrame(app.flame, app.frame);
  app.flame.frame = app.frame;
  animSnap = snapshot(app.flame);
}
function animRecord() {
  if (!app.flame) return;
  if (animSnap && anim && anim.keying && app.animDesktop()) {
    const ch = record(app.flame, animSnap, app.frame);
    if (ch.length) {
      anim.buildList();
      if (!app.keyedOnce && app.frame > 1) { app.keyedOnce = true; toast(`Keyed on frame ${app.frame}: ${ch.map(c => c.t.name).slice(0, 3).join(', ')}${ch.length > 3 ? '…' : ''} (Animation section)`); }
    }
  }
  animSnap = snapshot(app.flame);
}
function setFrame(n, quick = false) {
  if (!app.flame) return;
  n = Math.max(1, Math.min(app.flame.frameCount || DEFAULT_FRAME_COUNT, Math.round(n) || 1));
  app.frame = n;
  app.frameSetAt = performance.now();
  animSync();
  if (quick) { restart(true); overlay.draw(); if (anim) anim.refreshFrame(); return; }
  buildAll(); overlay.draw(); restart(); saveSession();
}
const ANIM_MQ = window.matchMedia('(max-width: 760px), (max-height: 500px) and (orientation: landscape)');
const TOUCH_ONLY = window.matchMedia('(hover: none) and (pointer: coarse)');
app.animDesktop = () => !ANIM_MQ.matches && !TOUCH_ONLY.matches;
function syncAnimAllowed() {
  const ok = app.animDesktop();
  if (!ok && anim) anim.stopPlay();
  const sec = document.querySelector('.sec[data-sec="anim"]');
  if (window.__kit && window.__kit.setSectionHidden) window.__kit.setSectionHidden('cf-anim', !ok);
  else if (sec) sec.hidden = !ok;   // ui/tabs.js rebuilds its tabs when a section's hidden changes
}
for (const m of [ANIM_MQ, TOUCH_ONLY]) m.addEventListener('change', syncAnimAllowed);

// rendering the animation: every frame a final render (GPU, or the CPU), into an MP4 / WebM (WebCodecs, engine/video)
// or a .zip of PNGs
let animJob = null;
const stamp = (ext) => {
  if (ext && window.SnickerUI && window.SnickerUI.fileName) return window.SnickerUI.fileName(ext);
  const d = new Date(), p = (v) => String(v).padStart(2, '0');
  return `Campfire ${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${ext ? '.' + ext : ''}`;
};
function renderOne(job, fl, w, h, q) {
  return new Promise((res, rej) => {
    job.res = res; job.rej = rej; job.fl = fl; job.size = [w, h, q];
    const opts = {
      onProgress: (p) => { if (job.onFrac) job.onFrac(Math.min(1, p.density / p.target), !!p.gpu); },
      onImage: (rgba) => { const r = job.res; job.res = null; if (r) r(new Uint8ClampedArray(rgba)); },
      onWarnings: (wn) => showRenderWarnings(wn),
    };
    const cpu = () => {
      if (!job.cpu) {
        const os = Math.max(1, fl.spatialOversampling | 0), rasterBytes = w * h * os * os * 16, budget = Math.min(1.5e9, MEM * 0.3);
        job.cpu = new Renderer({ workers: Math.max(1, Math.min(threadCount(), Math.floor(budget / (rasterBytes * 2.2)) - 1)), toneLive: false, postEvery: 1500, float32: rasterBytes > 64e6, memBudget: rasterBytes * 4 > budget ? 0 : budget, ...opts });
      }
      job.cpu.start(job.fl, w, h, q);
    };
    if (app.device === 'gpu' && !job.noGPU && gpuSupport().ok) {
      if (!job.gpu) job.gpu = new GPURenderer({ ...opts, toneLive: false, walkers: 512, onContext: (state) => {
        if (state === 'lost' || animJob !== job) return;
        if (state === 'restored' && job.res && job.gpu.start(job.fl, ...job.size)) return;
        job.noGPU = true; if (job.res) cpu();
      } });
      if (job.gpu.start(fl, w, h, q)) return;
      job.gpuNote = job.gpu.lastError;
    }
    cpu();
  });
}
async function renderAnimation(o) {
  if (animJob || finalR || kitJob) { toast('A render is already running'); return; }
  const f = app.flame, fps = f.fps || 25;
  let w = f.width, h = f.height;
  let writer = null, zip = null;
  if (o.format === 'png') zip = new ZipWriter();
  else {
    w -= w % 2; h -= h % 2;   // H.264 / VP9 want even sizes
    if (!canEncodeVideo()) { toast('This browser can\'t encode video (no WebCodecs). PNG frames work everywhere.'); return; }
    const enc = await pickEncoder(o.format === 'webm' ? 1 : 0, w, h, fps, videoBitrate(w, h, fps, o.quality)).catch(() => null);
    if (!enc) { toast(`This browser can't encode ${w} × ${h} video: try a smaller size, or PNG frames`); return; }
    if (enc.kind !== o.format) toast(`No ${o.format.toUpperCase()} encoder in this browser: making ${enc.kind.toUpperCase()} instead`);
    writer = new VideoWriter(enc, fps);
  }
  const job = animJob = { cancelled: false };
  anim.rendering(true);
  preview.stop();
  let released = false;
  if (preview === cpuPreview) { cpuPreview.release(); released = true; }
  const cv = el('canvas', { width: w, height: h }), g = cv.getContext('2d');
  const total = o.to - o.from + 1, t0 = performance.now();
  const base = (f.name || 'campfire').replace(/[^\w\-.]+/g, '_');
  try {
    await ensureFlameImages(f).catch(() => false);
    for (let fr = o.from; fr <= o.to; fr++) {
      if (job.cancelled) throw new Error('cancelled');
      const k = fr - o.from;
      job.onFrac = (frac, gpu) => {
        const done = (k + frac) / total, el2 = (performance.now() - t0) / 1000, eta = done > 0.01 ? el2 * (1 - done) / done : 0;
        anim.progress(done, `Frame ${fr} of ${o.from}–${o.to}  ·  ${gpu ? 'GPU' : 'CPU'}  ·  ${(done * 100).toFixed(1)}%${eta ? '  ·  ~' + (eta > 90 ? Math.ceil(eta / 60) + ' min' : Math.ceil(eta) + ' s') + ' left' : ''}`);
      };
      const rgba = await renderOne(job, frameFlame(f, fr), w, h, o.q);
      if (job.cancelled) throw new Error('cancelled');
      g.putImageData(new ImageData(rgba, w, h), 0, 0);
      if (zip) {
        const b = await new Promise((r) => cv.toBlob(r, 'image/png'));
        zip.add(`${base}_${String(fr).padStart(4, '0')}.png`, new Uint8Array(await b.arrayBuffer()));
      } else await writer.add(cv);
    }
    anim.progress(1, zip ? 'Packing the frames…' : 'Finishing the video…');
    const blob = zip ? zip.blob() : await writer.finish();
    const ext = zip ? 'zip' : writer.kind;
    // snicker-ui.js renames a video download to "Campfire YYMMDDHHmm.mp4" itself; the .zip gets that name here
    download(zip ? stamp('zip') : (window.SnickerUI ? 'campfire' : stamp('')) + '.' + ext, blob);
    toast(`Animation saved: ${total} frames, ${(blob.size / 1e6).toFixed(1)} MB${job.gpuNote ? ' (CPU: ' + job.gpuNote + ')' : ''}`);
  } catch (e) {
    if (writer) writer.abort();
    toast(e.message === 'cancelled' ? 'Animation render cancelled' : 'Animation render failed: ' + e.message);
  } finally {
    if (job.gpu) job.gpu.destroy();
    if (job.cpu) job.cpu.destroy();
    animJob = null;
    anim.rendering(false);
    if (released) restart(); else if (!app.paused) preview.resume();
  }
}
function cancelAnimation() {
  const job = animJob; if (!job) return;
  job.cancelled = true;
  if (job.gpu) job.gpu.stop();
  if (job.cpu) job.cpu.stop();
  if (job.rej) { const r = job.rej; job.rej = null; job.res = null; r(new Error('cancelled')); }
}
anim = new AnimPanel($('animProps'), {
  flame: () => app.flame,
  frame: () => app.frame,
  size: () => app.flame ? [app.flame.width, app.flame.height] : [0, 0],
  setFrame,
  curvesChanged: (final) => {
    animSync();
    if (final) { buildAll(); overlay.draw(); restart(); pushHistory(); }
    else { restart(true); overlay.draw(); }
  },
  flameChanged: () => { app.frame = Math.min(app.frame, app.flame.frameCount || DEFAULT_FRAME_COUNT); animSync(); restart(); pushHistory(); },
  deleteKeysHere: () => {
    const n = deleteKeysAt(app.flame, app.frame);
    toast(n ? `Deleted ${n} key${n > 1 ? 's' : ''} on frame ${app.frame}` : `No keys on frame ${app.frame}`);
    if (n) { animSync(); buildAll(); overlay.draw(); restart(); pushHistory(); }
  },
  selection: () => ({ layer: app.layer(), li: app.layerIdx, xf: app.curXf(), xfLabel: (app.sel.kind === 'f' ? 'Final ' : 'Transform ') + (app.sel.i + 1) }),
  render: (o) => renderAnimation(o),
  // the preview has drawn this frame (started after the frame was set, and painted since)
  painted: () => app.startedAt > app.frameSetAt && app.imageAt > app.startedAt && app.previewDensity > 0,
  cancelRender: cancelAnimation,
});
syncAnimAllowed();

// ------------------------------------------------------------------ misc UI
function setPaused(p) {
  app.paused = p;
  $('bPause').textContent = p ? '▶' : '⏸';
  if (p) preview.stop(); else preview.resume();
}
$('bPause').onclick = () => setPaused(!app.paused);
$('bTri').onclick = () => app.toggleTriangles();
$('bGrid').onclick = () => app.toggleGrid();
// Fine edit, as in JWildfire: dragging triangles (ui/overlay.js), the view, sliders (ui/widgets.js) and the kit's
// fields goes at a fraction of the speed. Not kept between visits, as in JWildfire
app.setFine = (on) => {
  app.fine = !!on;
  $('bFine').classList.toggle('on', app.fine);
  document.body.classList.toggle('fine-edit', app.fine);
  updateHint();
};
$('bFine').onclick = () => { app.setFine(!app.fine); toast(app.fine ? 'Fine edit on: drags go slower' : 'Fine edit off'); };
// the kit's scrub fields already have a fine speed (Shift: a tenth); in Fine edit a drag or wheel on one acts as if
// Shift were held
for (const type of ['pointermove', 'wheel']) {
  window.addEventListener(type, (e) => {
    if (app.fine && !e.shiftKey && e.target && e.target.closest && e.target.closest('.sk-num')) {
      try { Object.defineProperty(e, 'shiftKey', { value: true }); } catch (err) { }
    }
  }, { capture: true, passive: true });
}
$('bGrid').classList.toggle('on', app.grid.on);
buildGrid();
$('bUndo').onclick = undo; $('bRedo').onclick = redo;
function updateHint() {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (app.fine && coarse) { $('hint').textContent = 'Fine edit: drags go slower'; return; }
  $('hint').textContent = (app.fine ? 'FINE EDIT · ' : '') + (coarse
    ? (app.showTriangles ? 'drag corners / inside · two fingers pan · pinch zoom' + (app.grid.on && app.grid.snap ? ' · snaps to the grid' : '') : 'drag / pinch / two fingers · double-tap: triangles')
    : (app.showTriangles ? 'triangle: left-drag moves (corners reshape) · right-drag rotates · wheel over the selected one scales' + (app.grid.on && app.grid.snap ? ' · snaps to the grid (Alt: free)' : '') + ' · elsewhere: drag pans, wheel zooms' : 'drag to pan · wheel to zoom · T triangles · G grid'));
}
document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    if (e.key === 'z' || e.key === 'Z') { if (typing) return; e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (e.key === 'y') { if (typing) return; e.preventDefault(); redo(); return; }
    if (e.key === 's') { e.preventDefault(); saveFile(); return; }
    if (e.key === 'o') { e.preventDefault(); openFile(); return; }
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 't' || e.key === 'T') app.toggleTriangles();
  else if (e.key === 'g' || e.key === 'G') app.toggleGrid();
  else if (e.key === 'r' || e.key === 'R') randomFlameAction();
  else if (e.key === 'f' || e.key === 'F') $('bFit').click();
  // the animation (desktop): , / . a frame back / on
  else if ((e.key === ',' || e.key === '.') && app.animDesktop() && !animJob) { if (anim) anim.stopPlay(); setFrame(app.frame + (e.key === '.' ? 1 : -1)); }
});
// drop .flame files onto the page
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) {
    const text = await f.text();
    if (/\.(map|ugr|gradient)$/i.test(f.name)) { const g = parseGradientFile(text, f.name); if (g.length) { resetPalAdjust(); setPalette(g[0].palette); } }
    else loadXML(text, f.name);
  }
});

function buildAll() {
  buildFlamePanel(); buildXforms(); buildVars(); buildXaos(); buildCamera(); buildColoring(); buildExtPanels(); drawPalStrip(); syncRenderSize();
  for (const r of palRows) r.refresh();
  if (anim) anim.refresh();
}

// ------------------------------------------------------------------ boot
function boot() {
  // carry over storage from the app's earlier names (Ekpyrosis, Spark)
  try {
    for (const k of ['last', 'prevQ', 'prevRes', 'tab']) {
      if (localStorage.getItem('campfire.' + k) !== null) continue;
      const old = localStorage.getItem('spark.' + k) ?? localStorage.getItem('ekpyrosis.' + k);
      if (old !== null) localStorage.setItem('campfire.' + k, old);
    }
  } catch (e) { }
  try {
    const q = +localStorage.getItem('campfire.prevQ'); if (q) { app.previewQ = q; $('selPrevQ').value = String(q); }
    const r = +localStorage.getItem('campfire.prevRes'); if (r) { app.previewRes = r; $('selPrevRes').value = String(r); }
  } catch (e) { }
  if (!window.SnickerKit) initTabs(() => { layout(); updateHint(); });   // with the kit, kit-glue.js makes palettes and phone tabs
  new ResizeObserver(() => layout()).observe($('viewbox'));
  loadExamplesList();
  updateHint();
  // every visit starts with a blank flame, as New makes; the last session's flame (kept as it was when the page opened) is
  // one tap away: Flame → Reopen last flame
  try { lastSession = localStorage.getItem(LS_LAST); } catch (e) { lastSession = null; }
  $('bLastFlame').hidden = !lastSession;
  setFlame(blankFlame());
}
let lastSession = null;
$('bLastFlame').onclick = () => {
  let f = null;
  try { f = lastSession ? parseFlames(lastSession).flames[0] || null : null; } catch (e) { f = null; }
  if (!f) { toast('The last flame could not be read'); return; }
  setFlame(f);
  toast('Reopened the last session\'s flame');
};
boot();
// shared shelf (snicker02.github.io/shared/bridge.js, v1.1+): images and flames.
// Images: "Save current" takes the last finished render of this flame, otherwise the live preview; Campfire doesn't
// take images in. Flames: "＋ Save flame" / "Send current flame to" put this flame's XML on the shelf (with the same
// picture as its thumbnail), so Nephele, Syntaxis… can open it; a flame from the shelf ("Load here", or an app
// opening Campfire with ?shelf=<id>) loads like an opened .flame file.
if (window.SnickerShelf) {
  const bShelf = $('bShelf');
  bShelf.hidden = false;
  const currentPicture = () => {
    if (lastRender && lastRender.xml === flameToXML(app.flame, VERSION)) return lastRender.blob; // unchanged since the render
    return new Promise((res, rej) => cRender.toBlob(b => b ? res(b) : rej(new Error('encode failed')), 'image/png'));
  };
  window.SnickerShelf.mount({
    app: 'Campfire',
    button: bShelf,
    getImage: currentPicture,
    getMeta: () => ({ name: (app.flame.name || 'campfire').replace(/[^\w\-.]+/g, '_') + '.png' }),
    getFlame: () => ({ xml: flameToXML(app.flame, VERSION), name: app.flame.name || 'Campfire flame', preview: currentPicture() }),
    onFlame: (xml, item) => loadXML(xml, (item && item.name) || 'shelf flame'),
  });
}
window.campfire = app; // for debugging
// snicker-kit (kit-glue.js) builds the desktop palettes and the phone tabs from this
window.campfireKit = {
  size: () => [app.flame.width, app.flame.height],
  exportCanvas: (w, h) => new Promise(async (res, rej) => {
    if (kitJob || finalR) { rej(new Error('a render is already running')); return; }
    kitJob = { res, rej };
    await ensureFlameImages(app.flame).catch(() => false);
    startFinalRender(false, [w, h]);
  }),
  history: () => ({ undo: app.hpos > 0, redo: app.hpos < app.history.length - 1 }),
  undo, redo,
  relayout: () => layout(),
  simple: { btn: simple.btn, strip: triStrip.strip, start: startCard, saving },
  busy: () => !!(kitJob || finalR || animJob),
  animAllowed: () => syncAnimAllowed(),
};
