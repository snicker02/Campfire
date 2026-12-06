// renderer.js — main-thread controller: a pool of render workers, histogram accumulation,
// tone mapping and progress. Used for both the live preview and final renders.
import { computeView, FlameIterator } from './iterator.js';
import { solidActive, withShadows, shadowMapSizes } from './solid.js';
import { toneMap, achievedDensity } from './tonemap.js';
import { imagePayload } from './variations/images.js';

const WORKER_URL = new URL('./render-worker.js', import.meta.url);
const SOLID_URL = new URL('./solid-worker.js', import.meta.url);

// a solid flame with shadows: the shadow maps' scales from the first 40960 points of a quick run, as JWildfire
// takes them from its render's first points, so that every worker's maps line up
export function probeShadowBounds(flame, w, h, seed) {
  const it = new FlameIterator(flame, w, h, seed, { solid: { mode: 'probe' } });
  const R = it.solidR, need = R.maps.map(m => !!m);
  for (let k = 0; k < 500; k++) {
    it.iterate(2000, null);
    const b = R.bounds();
    if (need.every((x, i) => !x || b[i])) return b;
  }
  return R.bounds(); // a flame whose points rarely land: the maps that didn't fill keep JWildfire's empty scale
}

export class Renderer {
  // memBudget (bytes): what the histograms may take, the workers' and the main thread's together; the pool shrinks to
  // fit for a render that would need more (a large raster: oversampling, solid rendering) and grows back after
  constructor({ workers, onImage, onProgress, onWarnings, toneLive = true, postEvery = 80, float32 = false, memBudget = 0 }) {
    const hc = navigator.hardwareConcurrency || 4;
    this.nWorkers = Math.max(1, Math.min(workers || hc, 16));
    this.memBudget = memBudget;
    this.active = this.nWorkers;
    this.toneLive = toneLive;
    this.postEvery = postEvery;
    this.float32 = float32;
    this.workers = [];
    this.onImage = onImage || (() => {});
    this.onProgress = onProgress || (() => {});
    this.onWarnings = onWarnings || (() => {});
    this.gen = 0;
    this.acc = null;
    this.samples = 0;
    this.running = false;
    this.targetDensity = 50;
    this.flame = null;
    this.view = null;
    this.image = null;
    this.lastTone = 0;
    this.toneCost = 10;
    this.dirtyTone = false;
    this.rateSamples = 0; this.rateT0 = 0; this.rate = 0;
    this.seedBase = (Math.random() * 1e9) | 0;
  }

  ensureWorkers(n = this.nWorkers) {
    while (this.workers.length > n) this.workers.pop().terminate();
    while (this.workers.length < n) {
      const w = new Worker(WORKER_URL, { type: 'module' });
      w.onmessage = (e) => this.onMessage(w, e.data);
      w.onerror = (e) => { console.error('worker error', e.message || e); };
      this.workers.push(w);
    }
  }

  // start (or restart) rendering flame at width x height
  // budgetSize: [w, h] the pool is sized for (the preview's full size, so its quick draft frames don't spin up
  // workers the full-size frame then has to drop)
  start(flame, width, height, targetDensity, budgetSize = null) {
    this.gen++;
    this.flame = flame;
    this.targetDensity = targetDensity;
    this.view = computeView(flame, width, height);
    const n = this.view.rasterW * this.view.rasterH * 4;
    // memory: each worker holds about two Float32 histograms (one filling, one on its way back), a solid flame's
    // z-buffer and colour layers besides (engine/solid.js: 9 floats a pixel); the main thread one histogram
    const px = this.view.rasterW * this.view.rasterH;
    const big = this.memBudget > 0 && px * 32 > 64e6;
    const AT = this.float32 || big ? Float32Array : Float64Array;
    let k = this.nWorkers;
    if (this.memBudget > 0) {
      const bv = budgetSize ? computeView(flame, budgetSize[0], budgetSize[1]) : this.view;
      const bpx = Math.max(px, bv.rasterW * bv.rasterH);
      // ~30 MB a worker before any histogram (its own copy of the engine and the variations)
      const perWorker = bpx * (2 * 16 + (solidActive(flame) ? 48 : 0)) + 30e6;
      k = Math.max(1, Math.min(this.nWorkers, Math.floor((this.memBudget - bpx * 4 * AT.BYTES_PER_ELEMENT) / perWorker)));
    }
    this.active = k;
    this.ensureWorkers(k);
    if (!this.acc || this.acc.length !== n || !(this.acc instanceof AT)) { this.acc = null; this.acc = new AT(n); }
    else this.acc.fill(0);
    this.samples = 0;
    this.image = null;
    this.running = true;
    this.done = false;
    this.rateSamples = 0; this.rateT0 = performance.now(); this.rate = 0;
    this.startTime = performance.now();
    this.warnings = new Set();
    const plain = JSON.parse(JSON.stringify(flame));
    const images = imagePayload(flame); // the image variations' pictures (engine/variations/images.js)
    // solid rendering: the workers send their z-buffers' new points, the finisher worker merges and shades them
    this.solid = solidActive(flame) ? { bounds: withShadows(flame) ? probeShadowBounds(flame, width, height, this.seedBase + this.gen) : null } : null;
    if (this.solid) {
      if (!this.finisher) {
        this.finisher = new Worker(SOLID_URL, { type: 'module' });
        this.finisher.onmessage = (e) => this.onFinished(e.data);
        this.finisher.onerror = (e) => { console.error('solid worker error', e.message || e); this.finBusy = false; };
      }
      this.finBusy = false; this.finPending = false;
      const { solid, ...view } = this.view;
      this.finisher.postMessage({ type: 'init', gen: this.gen, view, opts: { withDOF: Math.abs(flame.camDOF || 0) > 1e-8, shadowSizes: shadowMapSizes(flame, width / flame.width), bounds: this.solid.bounds } });
    }
    const solidMsg = this.solid ? { mode: 'records', bounds: this.solid.bounds } : null;
    this.workers.forEach((w, i) => w.postMessage({ type: 'start', gen: this.gen, flame: plain, images, width, height, seed: this.seedBase + this.gen * 101 + i * 7919, postEvery: this.postEvery + i * 15, solid: solidMsg }));
  }

  // change the pool size; the next start() uses it
  setWorkers(n) {
    n = Math.max(1, Math.min(n, 16));
    while (this.workers.length > n) this.workers.pop().terminate();
    this.nWorkers = n;
  }

  stop() {
    this.running = false;
    this.workers.forEach(w => w.postMessage({ type: 'stop' }));
  }

  resume() {
    if (!this.flame || this.done) return;
    this.running = true;
    this.workers.forEach(w => w.postMessage({ type: 'resume' }));
  }

  // free the workers and the histogram (a later start() brings them back)
  release() {
    this.running = false; this.done = true;
    this.gen++;
    this.workers.forEach(w => w.terminate());
    this.workers = [];
    this.acc = null; this.image = null;
  }

  destroy() {
    this.workers.forEach(w => w.terminate());
    this.workers = [];
    if (this.finisher) { this.finisher.terminate(); this.finisher = null; }
  }

  density() { return this.view ? achievedDensity(this.samples, this.view) : 0; }

  onMessage(w, m) {
    if (m.gen !== this.gen) {
      if (m.type === 'delta') { m.buf.fill(0); w.postMessage({ type: 'return', buf: m.buf }, [m.buf.buffer]); }
      return;
    }
    if (m.type === 'delta') {
      if (m.solid && this.finisher) {
        const d = m.solid, tr = [d.idx.buffer, d.rec.buffer];
        d.maps.forEach(u => { if (u) tr.push(u.cells.buffer, u.zs.buffer); });
        this.finisher.postMessage({ type: 'merge', gen: this.gen, d }, tr);
      }
      const a = this.acc, b = m.buf;
      if (b.length === a.length) for (let i = 0; i < b.length; i++) { const v = b[i]; if (v !== 0) a[i] += v; }
      this.samples += m.samples;
      this.rateSamples += m.samples;
      b.fill(0);
      w.postMessage({ type: 'return', buf: b }, [b.buffer]);
      if (this.density() >= this.targetDensity && !this.done) {
        this.done = true;
        this.stop();
      }
      if (this.toneLive || this.done) this.scheduleTone(this.done);
      else this.reportProgress();
    } else if (m.type === 'started') {
      if (m.warnings && m.warnings.length) { m.warnings.forEach(x => this.warnings.add(x)); this.onWarnings([...this.warnings]); }
    } else if (m.type === 'empty') {
      this.done = true; this.running = false;
      this.scheduleTone(true);
    } else if (m.type === 'error') {
      this.onWarnings(['render error: ' + m.message]);
    }
  }

  reportProgress() {
    const t = performance.now();
    const dt = (t - this.rateT0) / 1000;
    if (dt > 0.5) { this.rate = this.rateSamples / dt; this.rateSamples = 0; this.rateT0 = t; }
    this.onProgress({ samples: this.samples, density: this.density(), target: this.targetDensity, rate: this.rate, done: this.done, elapsed: (t - this.startTime) / 1000 });
  }

  // re-run tone mapping only (brightness, gamma, ... changed)
  retone(flame) {
    if (flame) this.flame = flame;
    this.scheduleTone(true);
  }

  scheduleTone(force) {
    if (this.toneTimer) return;
    const now = performance.now();
    // don't spend more than ~1/4 of the time tone mapping; a solid flame is shaded in its own worker, one image at a
    // time, so it can ask again as soon as the last one is back
    const minGap = force ? 0 : this.solid ? Math.max(60, this.toneCost) : Math.max(60, this.toneCost * 4);
    const wait = Math.max(0, this.lastTone + minGap - now);
    this.toneTimer = setTimeout(() => { this.toneTimer = null; this.doTone(); }, wait);
  }

  // a solid flame's image comes from the finisher worker; one request at a time, the newest state when it's free
  solidTone() {
    if (this.finBusy) { this.finPending = true; return; }
    this.finBusy = true; this.finPending = false;
    this.toneT0 = performance.now();
    this.reqFinal = !!this.done;
    this.finisher.postMessage({ type: 'tone', gen: this.gen, flame: JSON.parse(JSON.stringify(this.flame)), final: this.reqFinal });
  }
  // a solid flame: the surface point and its normal under (u, v), fractions of the image's width and height (or null)
  pickSolid(u, v) {
    if (!this.finisher) return Promise.resolve(null);
    if (!this.picks) { this.picks = new Map(); this.pickId = 0; }
    const id = ++this.pickId;
    return new Promise((resolve) => {
      this.picks.set(id, resolve);
      this.finisher.postMessage({ type: 'pick', gen: this.gen, id, u, v });
      setTimeout(() => { if (this.picks.has(id)) { this.picks.delete(id); resolve(null); } }, 3000);
    });
  }
  onFinished(m) {
    if (m.type === 'pick') { const r = this.picks && this.picks.get(m.id); if (r) { this.picks.delete(m.id); r(m.hit); } return; }
    if (m.type !== 'image') return;
    this.finBusy = false;
    if (m.gen === this.gen && m.img && this.view) {
      const t1 = performance.now();
      this.image = m.img;
      this.toneCost = this.toneCost * 0.7 + (m.ms || 0) * 0.3;
      this.lastTone = t1;
      const dt = (t1 - this.rateT0) / 1000;
      if (dt > 0.5) { this.rate = this.rateSamples / dt; this.rateSamples = 0; this.rateT0 = t1; }
      // a render that only wants its finished image (toneLive off) gets only an image asked for once it was done
      if (this.toneLive || this.reqFinal) this.onImage(this.image, this.view.imageW, this.view.imageH);
      this.onProgress({ samples: this.samples, density: this.density(), target: this.targetDensity, rate: this.rate, done: this.done, elapsed: (t1 - this.startTime) / 1000 });
    }
    if (this.finPending) this.solidTone();
  }

  doTone() {
    if (!this.view || !this.acc) return;
    if (this.solid && this.finisher) { this.solidTone(); return; }
    const t0 = performance.now();
    const dens = Math.max(this.density(), 1e-6);
    this.image = toneMap(this.flame, this.acc, this.view, dens, this.image && this.image.length === this.view.imageW * this.view.imageH * 4 ? this.image : null);
    const t1 = performance.now();
    this.toneCost = this.toneCost * 0.7 + (t1 - t0) * 0.3;
    this.lastTone = t1;
    const dt = (t1 - this.rateT0) / 1000;
    if (dt > 0.5) { this.rate = this.rateSamples / dt; this.rateSamples = 0; this.rateT0 = t1; }
    this.onImage(this.image, this.view.imageW, this.view.imageH);
    this.onProgress({ samples: this.samples, density: this.density(), target: this.targetDensity, rate: this.rate, done: this.done, elapsed: (t1 - this.startTime) / 1000 });
  }
}
