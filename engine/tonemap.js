// tonemap.js — log-density filtering + gamma correction.
// Port of JWildfire LogScaleCalculator, LogDensityFilter (non-solid path) and GammaCorrectionFilter.
import { makeFilter, kernelOf } from './filters.js';
import { brightness } from './postsym.js';
import { applyRelief, applyContours, reliefActive, contourActive } from './relief.js';
import { applyToon, toonActive } from './toon.js';
import { solidImage } from './solid.js';

const lumInt = (r, g, b) => r * 0.299 + g * 0.588 + b * 0.113;
let scratch = null;

// acc: raster accumulation (r,g,b,count per cell); view: computeView() result
// density: sample density used for k2 (pass the achieved density for progressive display)
// returns Uint8ClampedArray RGBA (imageW*imageH*4)
// final: false while a render is still running (a solid flame's post DOF waits for the finished image)
export function toneMap(flame, acc, view, density, out, final = true) {
  if (view.solid) return solidImage(flame, view.solid, view, out, final);
  const { os, borderWidth: bw, rasterW, rasterH, imageW, imageH } = view;
  const W = flame.whiteLevel;
  // LogScaleCalculator
  let k1 = flame.contrast * 2.0 * flame.brightness / os;
  if (flame.postSymmetryType === 'POINT' && flame.postSymmetryOrder > 1) k1 /= Math.min(64, flame.postSymmetryOrder);
  else if (flame.postSymmetryType === 'X_AXIS' || flame.postSymmetryType === 'Y_AXIS') k1 /= 2.0;
  // v1.15 post symmetries: dihedral divides k1; copies spread over the view (wallpaper, frieze, quasiperiodic,
  // hyperbolic, space and polyhedral groups) and conformal copies each get only their share of the samples,
  // so the counts are scaled back up (the glow keeps the unscaled k2); trail mode plots several points per iteration
  const bw8 = view.postWeights || brightness(flame, imageW, imageH); // the GPU renderer brings its own weights
  k1 /= bw8.k1Div;
  const countScale = bw8.countScale / (view.trailPlots || 1);
  const ppu = view.ppu;
  const area = (imageW * imageH) / (ppu * ppu);
  const baseK2 = 1.0 / (flame.contrast * area * Math.max(1e-12, density));
  const k2 = baseK2 * countScale;
  const bgGlow = flame.lowDensityBrightness * baseK2 * area / os;
  const logScale = (x) => (k1 * Math.log10(1.0 + x * k2) + bgGlow / (x + 1.0)) / (W * x);
  const LUT = new Float64Array(513);
  for (let i = 1; i <= 512; i++) LUT[i] = logScale(i);

  // per-cell pre-scaled values: R,G,B = ls*sum*balance, I = ls*count*W  (only cells with count > 0)
  const n = rasterW * rasterH;
  // scratch buffers are reused between calls (tone mapping runs many times per render)
  if (!scratch || scratch.n !== n) scratch = { n, R: new Float32Array(n), G: new Float32Array(n), B: new Float32Array(n), I: new Float32Array(n) };
  else { scratch.R.fill(0); scratch.G.fill(0); scratch.B.fill(0); scratch.I.fill(0); }
  const { R, G, B, I } = scratch;
  const br = flame.balanceRed, bg = flame.balanceGreen, bb = flame.balanceBlue;
  for (let c = 0, k = 0; c < n; c++, k += 4) {
    const cnt = acc[k + 3];
    if (cnt > 0) {
      const ci = cnt < 513 ? Math.trunc(cnt) : -1;
      const ls = ci > 0 && ci === cnt ? LUT[ci] : logScale(cnt);
      R[c] = ls * acc[k] * br; G[c] = ls * acc[k + 1] * bg; B[c] = ls * acc[k + 2] * bb; I[c] = ls * cnt * W;
    }
  }

  const kernelName = flame.spatialFilterKernel;
  const kern = kernelOf(kernelName);
  const primary = makeFilter(kernelName, os, flame.spatialFilterRadius);
  const smoothing = makeFilter('GAUSSIAN', os, 0.75);
  const rA = flame.spatialFilterRadius + 0.25;
  const adaptive = kern.adaptive && rA >= 0.5;
  const lowDensity = flame.spatialFilterLowDensity, sharpness = flame.spatialFilterSharpness;
  let fLow, fSoft, fDetail;
  if (adaptive) {
    fLow = makeFilter('SINEPOW10', os, 1.5 * rA);
    fSoft = makeFilter('SINEPOW10', os, 1.0 * rA);
    fDetail = makeFilter(kernelName, os, 0.75 * rA);
  }
  // raw raster lum for scharr (adaptive only)
  const rawLum = (x, y) => {
    if (x < 0 || y < 0 || x >= rasterW || y >= rasterH) return 0;
    const k = (y * rasterW + x) << 2;
    return lumInt(acc[k], acc[k + 1], acc[k + 2]);
  };

  // GammaCorrectionFilter setup
  const gamma = flame.gamma === 0.0 ? flame.gamma : 1.0 / flame.gamma;
  let vibInt = Math.trunc(flame.vibrancy * 256.0 + 0.5);
  if (vibInt < 0) vibInt = 0; else if (vibInt > 256) vibInt = 256;
  const invVib = 256 - vibInt;
  const gt = flame.gammaThreshold;
  const sclGamma = gt !== 0.0 ? Math.pow(gt, gamma - 1) : 0.0;
  let modSat = flame.saturation - 1.0; if (modSat < -1.0) modSat = -1.0;
  const alphaScale = 1.0 - Math.atan(3.0 * (flame.foregroundOpacity - 1.0)) / 1.25;
  const withAlpha = !!flame.bgTransparency;
  const [bgR, bgG, bgB] = flame.bgColor;

  out = out || new Uint8ClampedArray(imageW * imageH * 4);
  const rx0 = bw, ry0 = bw;

  for (let pY = 0; pY < imageH; pY++) {
    for (let pX = 0; pX < imageW; pX++) {
      let red = 0, green = 0, blue = 0, inten = 0;
      let filt = primary;
      if (adaptive) {
        const c0x = pX * os, c0y = pY * os; // getFilter reads without border offset
        let cnt = 0;
        if (c0x < rasterW && c0y < rasterH) cnt = acc[((c0y * rasterW + c0x) << 2) + 3];
        if (cnt >= 1) {
          const ii = I[c0y * rasterW + c0x];
          if (ii < lowDensity) filt = fLow;
          else {
            const lum = rawLum;
            const sx = 3.0 * lum(c0x - 1, c0y - 1) - 3.0 * lum(c0x + 1, c0y - 1) + 10.0 * lum(c0x - 1, c0y) - 10.0 * lum(c0x + 1, c0y - 1) + 3.0 * lum(c0x - 1, c0y + 1) - 3.0 * lum(c0x + 1, c0y + 1);
            const sy = 3.0 * lum(c0x - 1, c0y - 1) + 10.0 * lum(c0x, c0y - 1) + 3.0 * lum(c0x + 1, c0y - 1) - 3.0 * lum(c0x - 1, c0y + 1) - 10.0 * lum(c0x, c0y + 1) - 3.0 * lum(c0x + 1, c0y + 1);
            const s = Math.log10(1.0 + Math.sqrt(sx * sx + sy * sy));
            filt = s < sharpness ? fSoft : fDetail;
          }
        }
      }
      if (!filt.empty) {
        const sz = filt.size, h = filt.half, w = filt.w;
        const bx = pX * os - h + rx0, by = pY * os - h + ry0;
        const sharp = filt.sharp;
        for (let i = 0; i < sz; i++) {
          const y = by + i;
          if (y < 0 || y >= rasterH) continue;
          const row = y * rasterW;
          for (let j = 0; j < sz; j++) {
            const x = bx + j;
            if (x < 0 || x >= rasterW) continue;
            const c = row + x;
            const iv = I[c];
            if (iv === 0 && R[c] === 0) continue;
            const f = w[i * sz + j];
            red += f * R[c]; green += f * G[c]; blue += f * B[c];
            if (!sharp) inten += f * iv;
          }
        }
        if (sharp) {
          const s2 = smoothing.size, h2 = smoothing.half, w2 = smoothing.w;
          const bx2 = pX * os - h2 + rx0, by2 = pY * os - h2 + ry0;
          if (smoothing.empty) {
            for (let py = 0; py < os; py++) for (let px = 0; px < os; px++) { const c = (pY * os + py + ry0) * rasterW + pX * os + px + rx0; inten += I[c]; }
          } else for (let i = 0; i < s2; i++) {
            const y = by2 + i;
            if (y < 0 || y >= rasterH) continue;
            for (let j = 0; j < s2; j++) {
              const x = bx2 + j;
              if (x < 0 || x >= rasterW) continue;
              inten += w2[i * s2 + j] * I[y * rasterW + x];
            }
          }
        }
      } else {
        for (let py = 0; py < os; py++) {
          const row = (pY * os + py + ry0) * rasterW + rx0 + pX * os;
          for (let px = 0; px < os; px++) { const c = row + px; red += R[c]; green += G[c]; blue += B[c]; inten += I[c]; }
        }
      }
      // gamma correction
      let r8, g8, b8, a8;
      if (inten > 0.0) {
        let alpha;
        if (inten <= gt) { const frac = inten / gt; alpha = (1.0 - frac) * inten * sclGamma + frac * Math.pow(inten, gamma); }
        else alpha = Math.pow(inten, gamma);
        const logScl = vibInt * alpha / inten;
        let alphaInt = Math.trunc(alpha * 255 * alphaScale + 0.5);
        if (alphaInt < 0) alphaInt = 0; else if (alphaInt > 255) alphaInt = 255;
        const inv = 255 - alphaInt;
        let tr, tg, tb;
        if (invVib > 0) {
          tr = logScl * red + invVib * Math.pow(red, gamma);
          tg = logScl * green + invVib * Math.pow(green, gamma);
          tb = logScl * blue + invVib * Math.pow(blue, gamma);
        } else { tr = logScl * red; tg = logScl * green; tb = logScl * blue; }
        r8 = Math.trunc(tr + 0.5) + ((inv * bgR) >> 8);
        g8 = Math.trunc(tg + 0.5) + ((inv * bgG) >> 8);
        b8 = Math.trunc(tb + 0.5) + ((inv * bgB) >> 8);
        a8 = withAlpha ? alphaInt : 255;
      } else { r8 = bgR; g8 = bgG; b8 = bgB; a8 = withAlpha ? 0 : 255; }
      if (r8 < 0) r8 = 0; else if (r8 > 255) r8 = 255;
      if (g8 < 0) g8 = 0; else if (g8 > 255) g8 = 255;
      if (b8 < 0) b8 = 0; else if (b8 > 255) b8 = 255;
      if (modSat !== 0) { const c = modSaturation(r8, g8, b8, modSat); r8 = c[0]; g8 = c[1]; b8 = c[2]; }
      const o = (pY * imageW + pX) << 2;
      out[o] = r8; out[o + 1] = g8; out[o + 2] = b8; out[o + 3] = a8;
    }
  }
  // relief shading and contour lines from the density (FlameRenderer, after the image is made)
  if (reliefActive(flame)) applyRelief(flame, acc, view, out, imageW);
  if (toonActive(flame)) applyToon(flame, acc, view, out, imageW);
  if (contourActive(flame)) applyContours(flame, acc, view, out);
  return out;
}

// HSLRGBConverter round trip (GammaCorrectionFilter.applyModSaturation)
const lim = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const roundColor = (c) => { const r = Math.trunc(c + 0.5); return r < 0 ? 0 : r > 255 ? 255 : r; };
function modSaturation(r8, g8, b8, ms) {
  let red = lim(r8 / 255), green = lim(g8 / 255), blue = lim(b8 / 255);
  let hue = 1.0, sat = 0.0;
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue);
  const lum = (min + max) / 2.0;
  if (Math.abs(lum) > 1e-8) {
    sat = max - min;
    if (Math.abs(sat) > 1e-8) {
      sat /= lum <= 0.5 ? (min + max) : (2.0 - max - min);
      if (Math.abs(red - max) < 1e-8) hue = green === min ? 5.0 + (max - blue) / (max - min) : 1.0 - (max - green) / (max - min);
      else if (Math.abs(green - max) < 1e-8) hue = blue === min ? 1.0 + (max - red) / (max - min) : 3.0 - (max - blue) / (max - min);
      else hue = red === min ? 3.0 + (max - green) / (max - min) : 5.0 - (max - red) / (max - min);
      hue /= 6.0;
    } else sat = 0;
  }
  // fromHsl(hue, sat + ms, lum)
  let h = lim(hue), s = lim(sat + ms), l = lim(lum);
  const v = l <= 0.5 ? l * (1.0 + s) : l + s - l * s;
  if (v <= 0) return [0, 0, 0];
  h *= 6.0; if (h < 0) h = 0; else if (h > 6) h = 6;
  const y = l + l - v;
  const hi = Math.trunc(h);
  const x = y + (v - y) * (h - hi);
  const z = v - (v - y) * (h - hi);
  let R, G, Bc;
  switch (hi) {
    case 0: R = v; G = x; Bc = y; break;
    case 1: R = z; G = v; Bc = y; break;
    case 2: R = y; G = v; Bc = x; break;
    case 3: R = y; G = z; Bc = v; break;
    case 4: R = x; G = y; Bc = v; break;
    case 5: R = v; G = y; Bc = z; break;
    default: R = v; G = x; Bc = y;
  }
  return [roundColor(R * 255), roundColor(G * 255), roundColor(Bc * 255)];
}

export function achievedDensity(samples, view) {
  return samples * view.os / (view.rasterW * view.rasterH);
}
