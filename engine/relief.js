// relief.js — relief shading and contour lines of Brad Stefanov's JWildfire extensions v1.15 (DensityHeightMap,
// ReliefShader, ContourRenderer): the flame's density as a height map, lit from a direction, or traced as lines
// of equal density (marching squares, Ramer-Douglas-Peucker), drawn over the image or written as SVG for pen
// plotters. They work on the accumulated raster after tone mapping, so the CPU and GPU renderers share them.

// ------------------------------------------------------------------ DensityHeightMap
/**
 * Height = log(1 + count / mean count) of each output pixel (all its oversampled raster cells), divided by its
 * 99.5th percentile, smoothed by three box blurs of about Softness pixels. acc: raster (r, g, b, count per
 * cell), rasterW wide. Returns { width, height, h, covered } or null.
 */
export function densityHeightMap(acc, rasterW, rasterH, borderWidth, oversample, width, height, softness) {
  const bw = width, bh = height;
  if (!acc || bw < 3 || bh < 3) return null;
  const os = oversample < 1 ? 1 : oversample;
  const cnt = new Float64Array(bw * bh);
  let sum = 0.0, nonZero = 0;
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let c = 0;
      for (let py = 0; py < os; py++) {
        const ry = y * os + py + borderWidth;
        if (ry < 0 || ry >= rasterH) continue; // readRasterPointSafe: outside counts 0
        for (let px = 0; px < os; px++) {
          const rx = x * os + px + borderWidth;
          if (rx < 0 || rx >= rasterW) continue;
          c += acc[((ry * rasterW + rx) << 2) + 3];
        }
      }
      cnt[y * bw + x] = c;
      if (c > 0) { sum += c; nonZero++; }
    }
  }
  if (nonZero === 0) return null;
  const mean = sum / nonZero;
  let h = new Float64Array(bw * bh);
  const covered = new Uint8Array(bw * bh);
  const nz = new Float64Array(nonZero);
  let k = 0;
  for (let i = 0; i < h.length; i++) {
    if (cnt[i] > 0) { h[i] = Math.log1p(cnt[i] / mean); covered[i] = 1; nz[k++] = h[i]; }
  }
  nz.sort();
  let top = nz[Math.min(nz.length - 1, Math.trunc(0.995 * (nz.length - 1)))];
  if (!(top > 0.0)) top = 1.0;
  for (let i = 0; i < h.length; i++) h[i] = Math.min(1.0, h[i] / top);
  if (softness > 0.05) {
    const r = Math.max(1, Math.round(softness * 0.6));
    for (let pass = 0; pass < 3; pass++) h = boxBlur(h, bw, bh, r);
  }
  return { width: bw, height: bh, h, covered };
}

/** separable box blur with radius r, edges clamped */
export function boxBlur(src, w, h, r) {
  const tmp = new Float64Array(src.length), dst = new Float64Array(src.length);
  const norm = 1.0 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    let acc = 0.0;
    const row = y * w;
    for (let i = -r; i <= r; i++) acc += src[row + Math.min(w - 1, Math.max(0, i))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc * norm;
      acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0.0;
    for (let i = -r; i <= r; i++) acc += tmp[Math.min(h - 1, Math.max(0, i)) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = acc * norm;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return dst;
}

const clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
// (int) (v * 255.0 + 0.5), clamped (NaN -> 0, as Java's cast)
const toByte = v => { const i = v * 255.0 + 0.5; return i >= 255 ? 255 : (i >= 1 ? Math.trunc(i) : 0); };

export const reliefActive = f => !!f.reliefEnabled;
export const contourActive = f => !!f.contourMode && f.contourMode !== 'OFF';

// ------------------------------------------------------------------ ReliefShader
/**
 * Shades the top left w x h pixels of the RGBA image (imgW wide) in place. Flat parts keep their colour; slopes
 * facing the light get brighter, slopes facing away darker, and a highlight appears where the surface mirrors
 * the light towards the viewer. Pixels the flame did not reach are left alone. scale > 1: the image is that many
 * times larger than the raster's image (the height map is scaled up to it).
 */
export function applyRelief(flame, acc, view, img, imgW, scale = 1, w = view.imageW, h = view.imageH) {
  if (!reliefActive(flame) || !acc || !img) return;
  scale = scale < 1 ? 1 : scale;
  const bw = Math.trunc(w / scale), bh = Math.trunc(h / scale);
  if (bw < 3 || bh < 3) return;
  const map = densityHeightMap(acc, view.rasterW, view.rasterH, view.borderWidth, view.os, bw, bh, flame.reliefSoftness);
  if (map === null) return;
  const height = map.h, covered = map.covered;
  const depth = flame.reliefDepth;
  const az = flame.reliefAzimuth * Math.PI / 180, el = clamp(flame.reliefElevation, 1.0, 90.0) * Math.PI / 180;
  const lx = Math.cos(el) * Math.cos(az), ly = -Math.cos(el) * Math.sin(az), lz = Math.sin(el);
  let hx = lx, hy = ly, hz = lz + 1.0;
  const hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
  hx /= hl; hy /= hl; hz /= hl;
  const ambient = clamp(flame.reliefAmbient, 0.0, 1.0);
  const specular = Math.max(0.0, flame.reliefSpecular);
  const shininess = clamp(flame.reliefShininess, 1.0, 1000.0);
  const tint = clamp(flame.reliefTint, 0.0, 1.0);
  const flatSpec = Math.pow(hz, shininess);
  const flatDiffuse = lz;
  for (let y = 0; y < h; y++) {
    const by = Math.min(bh - 1, Math.trunc(y / scale));
    const ym = Math.max(0, by - 1), yp = Math.min(bh - 1, by + 1);
    for (let x = 0; x < w; x++) {
      const bx = Math.min(bw - 1, Math.trunc(x / scale));
      if (!covered[by * bw + bx]) continue;
      const xm = Math.max(0, bx - 1), xp = Math.min(bw - 1, bx + 1);
      const dhx = (height[by * bw + xp] - height[by * bw + xm]) / Math.max(1, xp - xm);
      const dhy = (height[yp * bw + bx] - height[ym * bw + bx]) / Math.max(1, yp - ym);
      let nx = -depth * dhx, ny = -depth * dhy, nzz = 1.0;
      const nl = Math.sqrt(nx * nx + ny * ny + nzz * nzz);
      nx /= nl; ny /= nl; nzz /= nl;
      const diffuse = Math.max(0.0, nx * lx + ny * ly + nzz * lz);
      const shade = ambient + (1.0 - ambient) * diffuse / flatDiffuse;
      const spec = specular * Math.max(0.0, Math.pow(Math.max(0.0, nx * hx + ny * hy + nzz * hz), shininess) - flatSpec);
      const k = (y * imgW + x) * 4;
      let r = img[k] / 255.0, g = img[k + 1] / 255.0, b = img[k + 2] / 255.0;
      if (tint > 0.0) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r += tint * (lum - r); g += tint * (lum - g); b += tint * (lum - b);
      }
      img[k] = toByte(r * shade + spec); img[k + 1] = toByte(g * shade + spec); img[k + 2] = toByte(b * shade + spec);
    }
  }
}

// ------------------------------------------------------------------ ContourRenderer
/** lines shorter than this (pixels) are left out: specks from render noise, useless to a pen plotter */
const MIN_LENGTH = 3.0;
export const clampLevels = n => n < 1 ? 1 : (n > 200 ? 200 : n);

/** the contours of the flame's density in pixels of a width x height image: [{ level, pts: [x0, y0, ...], closed }] */
export function traceContours(flame, acc, view, width = view.imageW, height = view.imageH) {
  const map = densityHeightMap(acc, view.rasterW, view.rasterH, view.borderWidth, view.os, width, height, flame.contourSoftness);
  if (map === null) return [];
  return traceMap(map, clampLevels(flame.contourLevels | 0), flame.contourThreshold);
}

/** Levels lines evenly spaced between Threshold and the top: level k at threshold + (1 - threshold) (k + 0.5) / levels */
export function traceMap(map, levels, threshold) {
  const thr = threshold < 0.0 ? 0.0 : (threshold > 0.99 ? 0.99 : threshold);
  const res = [];
  for (let k = 0; k < levels; k++) traceLevel(map, thr + (1.0 - thr) * (k + 0.5) / levels, k, res);
  return res;
}

/** marching squares on the pixel centres for one iso value, segments joined through shared cell edges */
function traceLevel(m, iso, level, res) {
  const w = m.width, h = m.height, v = m.h;
  // segments as pairs of edge ids; edge id = 2 * (y * w + x) (+1 for the vertical edge below (x, y))
  const segs = [];
  const edgePoint = new Map();
  const putPoint = (id, x0, y0, v0, x1, y1, v1) => {
    if (edgePoint.has(id)) return;
    if ((v0 >= iso) === (v1 >= iso)) return;
    const t = (iso - v0) / (v1 - v0);
    edgePoint.set(id, [x0 + 0.5 + t * (x1 - x0), y0 + 0.5 + t * (y1 - y0)]);
  };
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const a = v[y * w + x], b = v[y * w + x + 1], c = v[(y + 1) * w + x + 1], d = v[(y + 1) * w + x];
      const idx = (a >= iso ? 8 : 0) | (b >= iso ? 4 : 0) | (c >= iso ? 2 : 0) | (d >= iso ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const top = 2 * (y * w + x), bottom = 2 * ((y + 1) * w + x), left = 2 * (y * w + x) + 1, right = 2 * (y * w + x + 1) + 1;
      switch (idx) {
        case 1: case 14: segs.push(left, bottom); break;
        case 2: case 13: segs.push(bottom, right); break;
        case 3: case 12: segs.push(left, right); break;
        case 4: case 11: segs.push(top, right); break;
        case 6: case 9: segs.push(top, bottom); break;
        case 7: case 8: segs.push(left, top); break;
        case 5: case 10: {
          // saddle: decided by the cell centre
          const centreHigh = (a + b + c + d) * 0.25 >= iso;
          const aHigh = idx === 10;
          if (aHigh === centreHigh) { segs.push(left, bottom); segs.push(top, right); }
          else { segs.push(left, top); segs.push(bottom, right); }
          break;
        }
      }
      putPoint(top, x, y, a, x + 1, y, b);
      putPoint(bottom, x, y + 1, d, x + 1, y + 1, c);
      putPoint(left, x, y, a, x, y + 1, d);
      putPoint(right, x + 1, y, b, x + 1, y + 1, c);
    }
  }
  // join segments into polylines
  const nSeg = segs.length / 2;
  const byEdge = new Map();
  const addIndex = (e, i) => { let l = byEdge.get(e); if (!l) byEdge.set(e, l = []); l.push(i); };
  for (let i = 0; i < nSeg; i++) { addIndex(segs[2 * i], i); addIndex(segs[2 * i + 1], i); }
  const used = new Uint8Array(nSeg);
  const extend = (chain, atEnd) => {
    for (;;) {
      const e = atEnd ? chain[chain.length - 1] : chain[0];
      const cand = byEdge.get(e);
      let next = -1;
      if (cand) for (const c of cand) if (!used[c]) { next = c; break; }
      if (next < 0) return;
      used[next] = 1;
      const s0 = segs[2 * next], s1 = segs[2 * next + 1];
      const other = s0 === e ? s1 : s0;
      if (atEnd) chain.push(other); else chain.unshift(other);
    }
  };
  for (let i = 0; i < nSeg; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const chain = [segs[2 * i], segs[2 * i + 1]];
    extend(chain, true);
    extend(chain, false);
    const closed = chain.length > 3 && chain[0] === chain[chain.length - 1];
    const pts = new Float64Array(chain.length * 2);
    for (let j = 0; j < chain.length; j++) { const p = edgePoint.get(chain[j]); pts[2 * j] = p[0]; pts[2 * j + 1] = p[1]; }
    const simple = simplify(pts, 0.3);
    if (simple.length >= 4 && polyLength(simple) >= MIN_LENGTH) res.push({ level, pts: simple, closed });
  }
}

function polyLength(pts) {
  let l = 0.0;
  for (let i = 2; i < pts.length; i += 2) l += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return l;
}

/** Ramer-Douglas-Peucker on a flat point list */
function simplify(pts, tol) {
  const n = pts.length / 2;
  if (n <= 2) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = new Int32Array(2 * n);
  let sp = 0;
  stack[sp++] = 0; stack[sp++] = n - 1;
  const tol2 = tol * tol;
  while (sp > 0) {
    const b = stack[--sp], a = stack[--sp];
    const ax = pts[2 * a], ay = pts[2 * a + 1], bx = pts[2 * b], by = pts[2 * b + 1];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let best = -1.0, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[2 * i] - ax, py = pts[2 * i + 1] - ay;
      let d2;
      if (len2 < 1e-12) d2 = px * px + py * py;
      else { const cr = px * dy - py * dx; d2 = cr * cr / len2; }
      if (d2 > best) { best = d2; bi = i; }
    }
    if (bi >= 0 && best > tol2) { keep[bi] = 1; stack[sp++] = a; stack[sp++] = bi; stack[sp++] = bi; stack[sp++] = b; }
  }
  let c = 0;
  for (let i = 0; i < n; i++) if (keep[i]) c++;
  const out = new Float64Array(2 * c);
  let j = 0;
  for (let i = 0; i < n; i++) if (keep[i]) { out[j++] = pts[2 * i]; out[j++] = pts[2 * i + 1]; }
  return out;
}

/** colour of a level as 0xRRGGBB: from the first layer's gradient, or black / white */
export function levelColor(flame, level, levels) {
  const lc = flame.contourLineColor || 'GRADIENT';
  if (lc === 'BLACK') return 0x000000;
  if (lc === 'WHITE') return 0xffffff;
  const pal = flame.layers[0].palette;
  const idx = Math.trunc((level + 0.5) / levels * 255 + 0.5);
  const c = pal[Math.max(0, Math.min(255, idx))] || [0, 0, 0];
  return (c[0] << 16) | (c[1] << 8) | c[2];
}

/**
 * Draws the contours into the RGBA image (w x h, scale as applyRelief) with a 2D canvas; LINES mode first
 * clears the area (white for Paper, else black). Without a canvas (headless) the image is left as it is.
 */
export function applyContours(flame, acc, view, img, w = view.imageW, h = view.imageH, scale = 1) {
  if (!contourActive(flame) || !acc || !img) return null;
  scale = scale < 1 ? 1 : scale;
  const lines = traceContours(flame, acc, view, Math.trunc(w / scale), Math.trunc(h / scale));
  if (typeof OffscreenCanvas === 'undefined') return lines;
  const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d');
  const id = new ImageData(new Uint8ClampedArray(img.buffer, img.byteOffset, w * h * 4), w, h);
  g.putImageData(id, 0, 0);
  if (flame.contourMode === 'LINES') { g.fillStyle = flame.contourPaper ? '#fff' : '#000'; g.fillRect(0, 0, w, h); }
  g.lineWidth = Math.max(0.1, flame.contourLineWidth * scale);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const levels = clampLevels(flame.contourLevels | 0);
  for (const l of lines) {
    g.strokeStyle = '#' + levelColor(flame, l.level, levels).toString(16).padStart(6, '0');
    g.beginPath();
    g.moveTo(l.pts[0] * scale, l.pts[1] * scale);
    for (let i = 2; i < l.pts.length; i += 2) g.lineTo(l.pts[i] * scale, l.pts[i + 1] * scale);
    if (l.closed) g.closePath();
    g.stroke();
  }
  img.set(g.getImageData(0, 0, w, h).data);
  return lines;
}

/** the contours as SVG text: one Inkscape layer per level, plotter friendly (no fills, no background), 1 unit = 1 pixel */
export function contoursSVG(flame, lines, width, height) {
  const levels = clampLevels(flame.contourLevels | 0);
  const f2 = v => v.toFixed(2); // %.2f
  let out = '<?xml version="1.0" encoding="UTF-8"?>\n';
  out += `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`;
  out += '  <!-- contours of the flame density, made by Campfire; one layer per level -->\n';
  const lw = Math.max(0.1, flame.contourLineWidth);
  for (let k = 0; k < levels; k++) {
    let sb = '';
    for (const l of lines) {
      if (l.level !== k) continue;
      sb += '    <path d="M';
      for (let i = 0; i < l.pts.length; i += 2) { if (i > 0) sb += ' L'; sb += f2(l.pts[i]) + ' ' + f2(l.pts[i + 1]); }
      if (l.closed) sb += ' Z';
      sb += '"/>\n';
    }
    if (!sb.length) continue;
    out += `  <g inkscape:groupmode="layer" inkscape:label="level ${k + 1}" fill="none" stroke="#${levelColor(flame, k, levels).toString(16).padStart(6, '0')}" stroke-width="${f2(lw)}" stroke-linecap="round" stroke-linejoin="round">\n`;
    out += sb + '  </g>\n';
  }
  return out + '</svg>\n';
}
