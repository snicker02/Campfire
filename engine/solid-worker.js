// solid-worker.js — finishes solid flames off the main thread (engine/solid.js). It owns the merged z-buffer:
// the render workers' records come here (via the Renderer), or a GPU render's buffers (GPURenderer), and each image
// request returns the shaded image, so normals, ambient occlusion, shadows and the post DOF never hold up the page.
import { SolidRaster, solidImage, loadGPURaster } from './solid.js';

let gen = -1, R = null, view = null;
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') {
    gen = m.gen; view = m.view;
    R = new SolidRaster(view, { mode: 'full', ...m.opts });
  } else if (m.type === 'merge') {
    if (m.gen === gen && R) R.merge(m.d);
  } else if (m.type === 'load') {
    // a GPU render's z-buffer, attributes and shadow maps so far (engine/gpu/gpurenderer.js)
    if (m.gen === gen && R) loadGPURaster(R, m.d);
  } else if (m.type === 'tone') {
    if (m.gen !== gen || !R) { self.postMessage({ type: 'image', gen: m.gen, id: m.id, img: null }); return; }
    const t0 = performance.now();
    const img = solidImage(m.flame, R, view, null, m.final);
    self.postMessage({ type: 'image', gen, id: m.id, img, ms: performance.now() - t0 }, [img.buffer]);
  }
};
