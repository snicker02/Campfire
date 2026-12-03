// render-worker.js — runs FlameIterator in a loop and ships histogram deltas to the main thread.
import { FlameIterator } from './iterator.js';
import { registerImages } from './variations/images.js';
import { missingTexts, ensureFlameMeshes } from './variations/meshes.js';

let gen = -1, it = null, acc = null, running = false, spare = [];
let inFlight = 0; // deltas posted and not yet handed back: at most one, so a worker holds two histograms at most
let lastPost = 0, postEvery = 120, maxPost = 600, chunk = 20000, samplesSincePost = 0;
const yieldChan = new MessageChannel();
yieldChan.port1.onmessage = () => loop();

function freshBuffer(n) {
  while (spare.length) { const b = spare.pop(); if (b.length === n) return b; }
  return new Float32Array(n);
}

function post(force) {
  if (!it || !acc || (!force && samplesSincePost === 0)) return;
  // the last delta isn't back yet (the main thread is busy): keep adding to this one rather than allocate another
  if (!force && inFlight > 0 && !spare.some(b => b.length === acc.length)) return;
  const buf = acc;
  // a solid flame: the z-buffer's new nearest points too (engine/solid.js), for the Renderer's finisher
  if (it.solidR) {
    const d = it.solidR.takeRecords(), tr = [buf.buffer, d.idx.buffer, d.rec.buffer];
    d.maps.forEach(u => { if (u) tr.push(u.cells.buffer, u.zs.buffer); });
    self.postMessage({ type: 'delta', gen, samples: samplesSincePost, buf, solid: d }, tr);
  } else self.postMessage({ type: 'delta', gen, samples: samplesSincePost, buf }, [buf.buffer]);
  inFlight++;
  acc = freshBuffer(it.view.rasterW * it.view.rasterH * 4);
  samplesSincePost = 0;
  lastPost = performance.now();
}

function loop() {
  if (!running || !it) return;
  const t0 = performance.now();
  // ~25ms of work per slice keeps the worker responsive to messages
  while (performance.now() - t0 < 25) {
    it.iterate(chunk, acc);
    samplesSincePost += chunk * it.layers.length;
  }
  const now = performance.now();
  if (now - lastPost > postEvery) {
    post(false);
    postEvery = Math.min(postEvery * 1.25, maxPost);
  }
  yieldChan.port2.postMessage(0);
}

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'start') {
    gen = m.gen;
    // JWildfire's own meshes (obj_mesh_primitive_wf, lsystem3D_js's presets) are fetched here before the first start
    // that needs them; the start goes on once they're in (or failed: the variation's default mesh)
    if (!m.meshesReady && missingTexts(m.flame).length) {
      running = false;
      ensureFlameMeshes(m.flame).catch(() => false).then(() => { if (gen === m.gen) self.onmessage({ data: { ...m, meshesReady: true } }); });
      return;
    }
    try {
      registerImages(m.images);
      it = new FlameIterator(m.flame, m.width, m.height, m.seed, m.solid ? { solid: m.solid } : {});
    } catch (err) {
      it = null; running = false;
      self.postMessage({ type: 'error', gen, message: String(err && err.message || err) });
      return;
    }
    const n = it.view.rasterW * it.view.rasterH * 4;
    spare = spare.filter(b => b.length === n);
    acc = freshBuffer(n); acc.fill(0);
    samplesSincePost = 0; lastPost = performance.now(); postEvery = m.postEvery || 120; maxPost = Math.max(600, postEvery);
    if (!it.layers.length) { running = false; self.postMessage({ type: 'empty', gen }); return; }
    self.postMessage({ type: 'started', gen, warnings: [...it.warnings] });
    if (!running) { running = true; loop(); }
  } else if (m.type === 'stop') {
    if (m.flush && it) post(true);
    running = false;
  } else if (m.type === 'resume') {
    if (it && !running) { running = true; loop(); }
  } else if (m.type === 'flush') {
    post(true);
  } else if (m.type === 'return') {
    // main thread hands back a zeroed buffer for reuse
    inFlight = Math.max(0, inFlight - 1);
    if (spare.length < 1) spare.push(m.buf); // one spare is enough (a delta is in flight at most once at a time)
  }
};
