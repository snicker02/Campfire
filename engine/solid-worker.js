// solid-worker.js — finishes solid flames off the main thread (engine/solid.js). It owns the merged z-buffer:
// the render workers' records come here (via the Renderer), or a GPU render's buffers (GPURenderer), and each image
// request returns the shaded image, so normals, ambient occlusion, shadows and the post DOF never hold up the page.
// Ambient occlusion, the costly part, is worked out only near the cells that changed since the last image, and
// shared out between a few helper workers (engine/solid-ao-worker.js) when there is enough of it.
import { SolidRaster, solidImage, loadGPURaster, computeNormals, aoParams, aoPlan, aoRows, aoStore, aoBlur, pickSurface, ZMIN } from './solid.js';

let gen = -1, R = null, view = null, helperCount = null, minShared = 30000;
let busy = false;
const queue = [];

// helper workers: as many as leave a core or two for the rendering, at most 4 (none where a worker can't start one)
const helpers = [];
let nextId = 0;
const waiting = new Map();
function ensureHelpers() {
  if (helpers.length || ensureHelpers.failed) return helpers.length;
  const k = helperCount !== null ? helperCount : Math.max(0, Math.min(4, ((self.navigator && navigator.hardwareConcurrency) || 4) - 2));
  try {
    for (let i = 0; i < k; i++) {
      const w = new Worker(new URL('./solid-ao-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { const r = waiting.get(e.data.id); if (r) { waiting.delete(e.data.id); r.resolve(e.data.rows); } };
      // a helper that fails (or can't load: some browsers can't start a worker from a worker) ends the sharing: the
      // finisher works the AO out itself from then on
      w.onerror = (e) => { for (const r of waiting.values()) r.reject(e); waiting.clear(); helpers.forEach(h => h.terminate()); helpers.length = 0; ensureHelpers.failed = true; };
      helpers.push(w);
    }
  } catch (e) { helpers.length = 0; ensureHelpers.failed = true; }
  return helpers.length;
}
function helperRun(w, msg, transfer) {
  return new Promise((resolve, reject) => { const id = ++nextId; waiting.set(id, { resolve, reject }); w.postMessage({ ...msg, id }, transfer); });
}

// the occlusion of the cells the plan names: in bands of about equal work, one per helper plus one here
async function aoShared(P, plan, Rr, N) {
  const { W, H } = P, todo = plan.todo;
  const work = new Float64Array(H);
  let total = 0;
  for (let i = 0; i < H; i++) {
    let c = 0;
    for (let j = 0, k = i * W; j < W; j++, k++) if ((!todo || todo[k]) && Rr.z[k] !== ZMIN && N.nx[k] !== ZMIN) c++;
    work[i] = c; total += c;
  }
  const nh = total > minShared ? ensureHelpers() : 0;
  if (!nh) { aoStore(P, plan, aoRows(P, Rr.z, 0, N.nx, N.ny, N.nz, todo, 0, H), 0); return; }
  const bands = [], per = total / (nh + 1);
  let y0 = 0, acc = 0;
  for (let i = 0; i < H; i++) {
    acc += work[i];
    if (acc >= per * (bands.length + 1) && bands.length < nh) { bands.push([y0, i + 1]); y0 = i + 1; }
  }
  bands.push([y0, H]);
  const own = bands.pop();
  const jobs = bands.filter(b => b[1] > b[0]).map(([a, b], i) => {
    const zy0 = Math.max(0, a - P.reach), zy1 = Math.min(H, b + P.reach);
    const z = Rr.z.slice(zy0 * W, zy1 * W), nx = N.nx.slice(a * W, b * W), ny = N.ny.slice(a * W, b * W), nz = N.nz.slice(a * W, b * W);
    const t = todo ? todo.slice(a * W, b * W) : null;
    const tr = [z.buffer, nx.buffer, ny.buffer, nz.buffer]; if (t) tr.push(t.buffer);
    return helperRun(helpers[i], { P, z, zy0, nx, ny, nz, todo: t, y0: a, y1: b }, tr).then(rows => aoStore(P, plan, rows, a));
  });
  if (own[1] > own[0]) {
    const [a, b] = own;
    aoStore(P, plan, aoRows(P, Rr.z, 0, N.nx.subarray(a * W, b * W), N.ny.subarray(a * W, b * W), N.nz.subarray(a * W, b * W), todo ? todo.subarray(a * W, b * W) : null, a, b), a);
  }
  await Promise.all(jobs);
}

async function tone(m) {
  const Rr = R, v = view, g = gen;
  const t0 = performance.now();
  const N = computeNormals(Rr);
  let ao = null;
  if (m.flame.solidAo) {
    const P = aoParams(m.flame, Rr.W, Rr.H), plan = aoPlan(P, Rr);
    if (!plan.same) {
      try { await aoShared(P, plan, Rr, N); }
      catch (e) { aoStore(P, plan, aoRows(P, Rr.z, 0, N.nx, N.ny, N.nz, plan.todo, 0, Rr.H), 0); } // a helper failed: here
    }
    ao = aoBlur(P, Rr, N, plan);
  }
  const img = solidImage(m.flame, Rr, v, null, m.final, { N, ao });
  self.postMessage({ type: 'image', gen: g, id: m.id, img, ms: performance.now() - t0 }, [img.buffer]);
}

function handle(m) {
  if (m.type === 'merge') {
    if (m.gen === gen && R) R.merge(m.d);
  } else if (m.type === 'load') {
    // a GPU render's z-buffer, attributes and shadow maps so far (engine/gpu/gpurenderer.js)
    if (m.gen === gen && R) loadGPURaster(R, m.d);
  } else if (m.type === 'tone') {
    if (m.gen !== gen || !R) { self.postMessage({ type: 'image', gen: m.gen, id: m.id, img: null }); return; }
    busy = true;
    tone(m).catch((e) => { console.error('solid tone', e); self.postMessage({ type: 'image', gen: m.gen, id: m.id, img: null }); })
      .finally(() => { busy = false; while (queue.length && !busy) handle(queue.shift()); });
  }
}

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') {
    // a new render: what was queued for the old one no longer matters (an image being made for it is ignored)
    gen = m.gen; view = m.view;
    if (m.aoHelpers !== undefined) { helperCount = m.aoHelpers; minShared = 0; } // tests: a fixed number of helpers
    R = new SolidRaster(view, { mode: 'full', ...m.opts });
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].gen !== gen) queue.splice(i, 1);
    return;
  }
  // the surface under a point of the image (placing a light globe): only reads the raster, so it never waits.
  // u, v: the point as a fraction of the image's width and height
  if (m.type === 'pick') {
    let hit = null;
    if (R && view && m.gen === gen) hit = pickSurface(R, view, m.u * view.imageW * view.os + view.borderWidth, m.v * view.imageH * view.os + view.borderWidth, 6 * view.os);
    self.postMessage({ type: 'pick', id: m.id, hit });
    return;
  }
  // merges and loads wait while an image is being made, so the raster holds still under it
  if (busy) queue.push(m); else handle(m);
};
