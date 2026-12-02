// toon.js — Toon effect: the flame as a cartoon / sticker print. The density becomes a few flat colour bands with
// thick outlines where one band meets the next, the see-through glow turns into solid colour, and the white
// background can take on the flame's colours (a soft pastel wash). Works on the accumulated raster after tone
// mapping, like relief and contours, so the CPU and GPU renderers share it.
import { densityHeightMap, boxBlur } from './relief.js';

export const toonActive = f => !!f.toonEnabled;

const clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
const toByte = v => { const i = v * 255.0 + 0.5; return i >= 255 ? 255 : (i >= 1 ? Math.trunc(i) : 0); };

/** box blur 3 times (close to a gaussian) with radius r pixels */
function blur3(a, w, h, r) {
  if (r < 1) return a;
  for (let i = 0; i < 3; i++) a = boxBlur(a, w, h, r);
  return a;
}

/** square max filter by separable passes: any pixel within r of a set pixel becomes set */
function dilate(src, w, h, r) {
  if (r < 1) return src;
  const tmp = new Float32Array(src.length), dst = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = 0;
      const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
      for (let i = x0; i <= x1; i++) { const v = src[row + i]; if (v > m) { m = v; if (m >= 1) break; } }
      tmp[row + x] = m;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let m = 0;
      const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
      for (let i = y0; i <= y1; i++) { const v = tmp[i * w + x]; if (v > m) { m = v; if (m >= 1) break; } }
      dst[y * w + x] = m;
    }
  }
  return dst;
}

/**
 * Applies the toon look to the top left w x h pixels of the RGBA image (imgW wide) in place.
 * acc / view as applyRelief. Sizes (softness, line width) are in 1/800 of the image's shorter side, so a small
 * preview and a large render look the same.
 */
export function applyToon(flame, acc, view, img, imgW, w = view.imageW, h = view.imageH) {
  if (!toonActive(flame) || !acc || !img || w < 3 || h < 3) return;
  const unit = Math.min(w, h) / 800;
  const levels = clamp(Math.trunc(flame.toonLevels), 1, 24);
  const thr = clamp(flame.toonThreshold, 0.0, 0.95);
  const map = densityHeightMap(acc, view.rasterW, view.rasterH, view.borderWidth, view.os, w, h, flame.toonSoftness * unit);
  if (map === null) return;
  const hm = map.h, covered = map.covered;
  const n = w * h;

  // band of each pixel: -1 = background (or fainter than the lowest band), else 0..levels-1; t = place within the band
  const band = new Int16Array(n), tIn = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!covered[i] || hm[i] < thr) { band[i] = -1; continue; }
    const v = (hm[i] - thr) / (1.0 - thr) * levels;
    const b = Math.min(levels - 1, Math.trunc(v));
    band[i] = b; tIn[i] = v - b > 1 ? 1 : v - b;
  }

  // the flame's own colour at each pixel (the average colour of the cells, not blended with the background)
  const os = view.os < 1 ? 1 : view.os, rw = view.rasterW, rh = view.rasterH, bwd = view.borderWidth;
  let cr = new Float64Array(n), cg = new Float64Array(n), cb = new Float64Array(n), cw = new Float64Array(n);
  let sr = 0, sg = 0, sb = 0, sw = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, c = 0;
      for (let py = 0; py < os; py++) {
        const ry = y * os + py + bwd; if (ry < 0 || ry >= rh) continue;
        for (let px = 0; px < os; px++) {
          const rx = x * os + px + bwd; if (rx < 0 || rx >= rw) continue;
          const k = (ry * rw + rx) << 2;
          r += acc[k]; g += acc[k + 1]; b += acc[k + 2]; c += acc[k + 3];
        }
      }
      if (c > 0) {
        const i = y * w + x, wt = band[i] >= 0 ? 1.0 : 0.0; // only the solid parts give colour
        cr[i] = r / c * wt; cg[i] = g / c * wt; cb[i] = b / c * wt; cw[i] = wt;
        sr += cr[i]; sg += cg[i]; sb += cb[i]; sw += wt;
      }
    }
  }
  if (sw === 0) return;
  const meanR = sr / sw, meanG = sg / sw, meanB = sb / sw;
  // normalised blur: smooth colour fill without darkening at the edges (gaps in the flame are filled from around)
  const fillR = Math.max(1, Math.round(flame.toonSoftness * unit * 0.8));
  const bgR = Math.max(2, Math.round(0.07 * Math.min(w, h)));
  const fr = blur3(cr, w, h, fillR), fg = blur3(cg, w, h, fillR), fb = blur3(cb, w, h, fillR), fw = blur3(cw, w, h, fillR);
  const wantBg = flame.toonBackground > 0.001;
  let br, bg, bb, bw2;
  if (wantBg) { br = blur3(cr, w, h, bgR); bg = blur3(cg, w, h, bgR); bb = blur3(cb, w, h, bgR); bw2 = blur3(cw, w, h, bgR); }

  // outlines: where the band changes (also against the background)
  let edge = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, b0 = band[i];
      if ((x + 1 < w && band[i + 1] !== b0) || (y + 1 < h && band[i + w] !== b0)) edge[i] = 1;
    }
  }
  const lw = flame.toonLineWidth > 0 ? Math.max(1.5, flame.toonLineWidth * unit) : 0; // never thinner than a pixel and a half
  const lr = Math.round(lw / 2);
  edge = dilate(edge, w, h, lr);
  // soft edge (anti-aliasing)
  edge = blur3(edge, w, h, 1);
  const lineCol = flame.toonLineColor === 'WHITE' ? 1.0 : 0.0;
  const lineAmt = flame.toonLineWidth > 0 ? 1.0 : 0.0;

  const flat = clamp(flame.toonFlat, 0, 1), sat = Math.max(0, flame.toonSaturation);
  const bgAmt = clamp(flame.toonBackground, 0, 1), pastel = clamp(flame.toonPastel, 0, 1);
  const boost = (r, g, b, s) => { const l = 0.299 * r + 0.587 * g + 0.114 * b; return [l + (r - l) * s, l + (g - l) * s, l + (b - l) * s]; };
  const mixTo = (r, g, b, s) => [r + (1 - r) * s, g + (1 - g) * s, b + (1 - b) * s];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = (y * imgW + x) * 4;
      let r = img[k] / 255.0, g = img[k + 1] / 255.0, b = img[k + 2] / 255.0, a = img[k + 3];
      if (band[i] >= 0) {
        // solid colour of the band, brighter towards its inner edge, then mixed with the original look
        let c = fw[i] > 1e-4 ? [fr[i] / fw[i] / 255.0, fg[i] / fw[i] / 255.0, fb[i] / fw[i] / 255.0] : [meanR / 255.0, meanG / 255.0, meanB / 255.0];
        c = boost(c[0], c[1], c[2], sat);
        const shade = 0.86 + 0.28 * tIn[i];
        c = [clamp(c[0] * shade, 0, 1), clamp(c[1] * shade, 0, 1), clamp(c[2] * shade, 0, 1)];
        r += (c[0] - r) * flat; g += (c[1] - g) * flat; b += (c[2] - b) * flat;
        a = 255;
      } else if (wantBg) {
        let c = bw2[i] > 1e-4 ? [br[i] / bw2[i] / 255.0, bg[i] / bw2[i] / 255.0, bb[i] / bw2[i] / 255.0] : [meanR / 255.0, meanG / 255.0, meanB / 255.0];
        c = boost(c[0], c[1], c[2], sat);
        c = mixTo(clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1), pastel);
        r += (c[0] - r) * bgAmt; g += (c[1] - g) * bgAmt; b += (c[2] - b) * bgAmt;
        a = Math.max(a, Math.trunc(bgAmt * 255));
      }
      const e = edge[i] * lineAmt;
      if (e > 0) {
        r += (lineCol - r) * e; g += (lineCol - g) * e; b += (lineCol - b) * e;
        a = Math.max(a, Math.trunc(e * 255));
      }
      img[k] = toByte(clamp(r, 0, 1)); img[k + 1] = toByte(clamp(g, 0, 1)); img[k + 2] = toByte(clamp(b, 0, 1)); img[k + 3] = a;
    }
  }
}
