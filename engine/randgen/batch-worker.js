// batch-worker.js — makes JWildfire random-batch samples off the main thread.
// in:  { id, count, opts: { generator, symmetry, gradient, quality, w, h } }
// out: { id, i, flame, image, w, h, coverage } per sample, { id, done: true } at the end, { id, i, error } on failure
import { createSampleAsync } from './batch.js';

let current = 0;
self.onmessage = async (e) => {
  const { id, count, opts, stop } = e.data;
  if (stop) { current = 0; return; }
  current = id;
  for (let i = 0; i < count; i++) {
    if (current !== id) return;
    try {
      const s = await createSampleAsync(opts);
      const img = s.image ? new Uint8ClampedArray(s.image) : null;
      self.postMessage({ id, i, flame: s.flame, image: img, w: s.w, h: s.h, coverage: s.coverage }, img ? [img.buffer] : []);
    } catch (err) {
      self.postMessage({ id, i, error: String(err && err.message || err) });
    }
    // let a newer request (or stop) in between samples
    await new Promise(r => setTimeout(r, 0));
  }
  if (current === id) self.postMessage({ id, done: true });
};
