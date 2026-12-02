// solid-ao-worker.js — a helper of the solid finisher (engine/solid-worker.js): the ambient occlusion of one band of
// raster rows (engine/solid.js aoRows). Each cell's result depends only on its surroundings, so the bands put
// together are the same as one pass over the whole raster.
import { aoRows } from './solid.js';

self.onmessage = (e) => {
  const m = e.data;
  const rows = aoRows(m.P, m.z, m.zy0, m.nx, m.ny, m.nz, m.todo, m.y0, m.y1);
  self.postMessage({ id: m.id, rows }, [rows.buffer]);
};
