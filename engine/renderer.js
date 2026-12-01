// renderer.js — main-thread controller: a pool of render workers, histogram accumulation,
// tone mapping and progress. Used for both the live preview and final renders.
import { computeView } from './iterator.js';
import { toneMap, achievedDensity } from './tonemap.js';
import { imagePayload } from './variations/images.js';

const WORKER_URL = new URL('./render-worker.js', import.meta.url);

export class Renderer {
  constructor({ workers, onImage, onProgress, onWarnings, toneLive = true, postEvery = 80, float32 = false }) {
    const hc = navigator.hardwareConcurrency || 4;
    this.nWorkers = Math.max(1, Math.min(workers || hc, 16));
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

  ensureWorkers() {
    while (this.workers.length < this.nWorkers) {
      const w = new Worker(WORKER_URL, { type: 'module' });
      w.onmessage = (e) => this.onMessage(w, e.data);
      w.onerror = (e) => { console.error('worker error', e.message || e); };
      this.workers.push(w);
    }
  }

  // start (or restart) rendering flame at width x height
  start(flame, width, height, targetDensity) {
    this.ensureWorkers();
    this.gen++;
    this.flame = flame;
    this.targetDensity = targetDensity;
    this.view = computeView(flame, width, height);
    const n = this.view.rasterW * this.view.rasterH * 4;
    const AT = this.float32 ? Float32Array : Float64Array;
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
    this.workers.forEach((w, i) => w.postMessage({ type: 'start', gen: this.gen, flame: plain, images, width, height, seed: this.seedBase + this.gen * 101 + i * 7919, postEvery: this.postEvery + i * 15 }));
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

  destroy() {
    this.workers.forEach(w => w.terminate());
    this.workers = [];
  }

  density() { return this.view ? achievedDensity(this.samples, this.view) : 0; }

  onMessage(w, m) {
    if (m.gen !== this.gen) {
      if (m.type === 'delta') { m.buf.fill(0); w.postMessage({ type: 'return', buf: m.buf }, [m.buf.buffer]); }
      return;
    }
    if (m.type === 'delta') {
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
    // don't spend more than ~1/4 of the time tone mapping
    const minGap = force ? 0 : Math.max(60, this.toneCost * 4);
    const wait = Math.max(0, this.lastTone + minGap - now);
    this.toneTimer = setTimeout(() => { this.toneTimer = null; this.doTone(); }, wait);
  }

  doTone() {
    if (!this.view) return;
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
