// Compares engine/relief.js with ReliefRun.java (JWildfire's DensityHeightMap, ReliefShader, ContourRenderer).
//   node reliefcheck.mjs java.jsonl
import fs from 'fs';
import { densityHeightMap, applyRelief, traceContours, contoursSVG } from '../../../engine/relief.js';
let ok = 0, bad = 0; const fails = [];
for (const l of fs.readFileSync(process.argv[2], 'utf8').trim().split('\n')) {
  const J = JSON.parse(l);
  const { w, h, os, border } = J;
  const rw = w * os + 2 * border, rh = h * os + 2 * border;
  const acc = new Float64Array(rw * rh * 4);
  J.counts.forEach((c, i) => { acc[i * 4 + 3] = c; });
  const view = { rasterW: rw, rasterH: rh, borderWidth: border, os, imageW: w, imageH: h };
  const flame = { ...J, reliefEnabled: true, contourMode: 'LINES', layers: [{ palette: J.palette }] };
  let msg = null;
  const map = densityHeightMap(acc, rw, rh, border, os, w, h, J.reliefSoftness);
  if ((map === null) !== (J.height === null)) msg = 'height map null';
  else if (map && map.h.some((v, i) => v !== J.height[i])) { const i = map.h.findIndex((v, i) => v !== J.height[i]); msg = `height ${i}: ${map.h[i]} vs ${J.height[i]}`; }
  // relief on the RGBA image (Java: ARGB ints)
  const img = new Uint8ClampedArray(w * h * 4);
  J.image.forEach((p, i) => { img[i * 4] = (p >> 16) & 255; img[i * 4 + 1] = (p >> 8) & 255; img[i * 4 + 2] = p & 255; img[i * 4 + 3] = (p >>> 24) & 255; });
  applyRelief(flame, acc, view, img, w);
  if (!msg) for (let i = 0; i < w * h; i++) {
    const p = J.relief[i];
    if (img[i * 4] !== ((p >> 16) & 255) || img[i * 4 + 1] !== ((p >> 8) & 255) || img[i * 4 + 2] !== (p & 255) || img[i * 4 + 3] !== ((p >>> 24) & 255)) { msg = `relief pixel ${i}: ${[...img.slice(i * 4, i * 4 + 4)]} vs ${[(p >> 16) & 255, (p >> 8) & 255, p & 255, (p >>> 24) & 255]}`; break; }
  }
  const lines = traceContours(flame, acc, view, w, h);
  const svg = contoursSVG(flame, lines, w, h).replace('made by Campfire', 'made by JWildfire');
  if (!msg && lines.length !== J.nlines) msg = `${lines.length} lines vs ${J.nlines}`;
  if (!msg && svg !== J.svg) { let i = 0; while (svg[i] === J.svg[i]) i++; msg = `svg differs at ${i}: ...${svg.slice(i - 20, i + 30)}... vs ...${J.svg.slice(i - 20, i + 30)}...`; }
  if (msg) { bad++; fails.push(msg); } else ok++;
}
console.log(JSON.stringify({ ok, bad }));
for (const f of fails.slice(0, 10)) console.log('  ' + f);
process.exit(bad ? 1 : 0);
