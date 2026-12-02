// colortypes.js — the xform colour types of Brad Stefanov's JWildfire extensions v1.15 (ColorType,
// TransformationPatternColorStep):
//   diffusion variants (the colour carried from point to point): MIRROR, PINGPONG, OPPOSITE, CIRCULAR, GEOMETRIC,
//     QUADRATIC, CONTRAST, LIGHTEN, DARKEN; Color = target, Speed = how much of the old colour is kept
//   pattern types (the colour index laid out in space): RADIAL, ANGULAR, SPIRAL, CHECKER, MOSAIC, VORONOI;
//     Color = phase, Speed = frequency; PINGPONG and CONTRAST only remap the gradient lookup

export const COLOR_TYPES = ['DIFFUSION', 'NONE', 'CYCLIC', 'DISTANCE', 'TARGET', 'TARGETG', 'MIRROR', 'OPPOSITE', 'CIRCULAR', 'LIGHTEN', 'DARKEN', 'PINGPONG', 'CONTRAST',
  'GEOMETRIC', 'QUADRATIC', 'RADIAL', 'ANGULAR', 'SPIRAL', 'CHECKER', 'MOSAIC', 'VORONOI'];
const DIFFUSION_VARIANTS = new Set(['MIRROR', 'PINGPONG', 'OPPOSITE', 'CIRCULAR', 'GEOMETRIC', 'QUADRATIC', 'CONTRAST', 'LIGHTEN', 'DARKEN']);
const PATTERNS = new Set(['PINGPONG', 'CONTRAST', 'RADIAL', 'ANGULAR', 'SPIRAL', 'CHECKER', 'MOSAIC', 'VORONOI']);
export const isDiffusionVariant = t => DIFFUSION_VARIANTS.has(t);
export const isPattern = t => PATTERNS.has(t);

const GEO_OFFSET = 0.1;
// Math.rint: round half to even
const rint = x => { const r = Math.round(x); return (r - x === 0.5 && (r % 2) !== 0) ? r - 1 : r; };
// c moved towards t by the share (1 - keep) of the shorter way round the circle 0..1, result in [0, 1)
function circularBlend(c, keep, t) {
  let d = t - c;
  d -= rint(d);
  let r = c + (1.0 - keep) * d;
  r -= Math.floor(r);
  return r;
}

/** ColorType.diffuse: the new colour index from the incoming one c, keep = (1 + Speed) / 2, target = Color */
export function diffuse(type, c, pKeep, t) {
  const keep = pKeep < 0.0 ? 0.0 : (pKeep > 1.0 ? 1.0 : pKeep);
  if (c !== c || c === Infinity || c === -Infinity) c = t;
  let r;
  switch (type) {
    case 'MIRROR': r = keep * (1.0 - c) + (1.0 - keep) * t; break;
    case 'OPPOSITE': r = circularBlend(c + 0.5, keep, t); break;
    case 'CIRCULAR': r = circularBlend(c, keep, t); break;
    case 'LIGHTEN': r = Math.max(t, keep * c + (1.0 - keep) * t); break;
    case 'DARKEN': r = Math.min(t, keep * c + (1.0 - keep) * t); break;
    case 'GEOMETRIC': {
      const a = Math.max(c, 0.0) + GEO_OFFSET, b = Math.max(t, 0.0) + GEO_OFFSET;
      r = Math.exp(keep * Math.log(a) + (1.0 - keep) * Math.log(b)) - GEO_OFFSET;
      break;
    }
    case 'QUADRATIC': r = Math.sqrt(keep * c * c + (1.0 - keep) * t * t); break;
    default: r = keep * c + (1.0 - keep) * t; break; // CONTRAST, PINGPONG
  }
  return r < 0.0 ? 0.0 : (r > 1.0 ? 1.0 : r);
}

/** steep S-curve (smoothstep applied twice) of the index clamped to [0, 1] */
export function contrast(t) {
  if (t !== t) return 0.5;
  t = t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
  t = t * t * (3.0 - 2.0 * t);
  return t * t * (3.0 - 2.0 * t);
}
/** forward then backward through the gradient: 0 -> 1 -> 0 over one period */
export function pingPong(t) {
  if (t !== t || t === Infinity || t === -Infinity) return 0.0;
  t -= Math.floor(t);
  return t < 0.5 ? 2.0 * t : 2.0 - 2.0 * t;
}

// ---- TransformationPatternColorStep.hash01 in exact 64-bit arithmetic on 32-bit halves (no BigInt per point)
// unsigned high 32 bits of a 32 x 32 bit product
function mulhi(a, b) {
  const a0 = a & 0xffff, a1 = a >>> 16, b0 = b & 0xffff, b1 = b >>> 16;
  const p00 = a0 * b0, p01 = a0 * b1, p10 = a1 * b0, p11 = a1 * b1;
  const mid = (p00 >>> 16) + (p01 & 0xffff) + (p10 & 0xffff);
  return (p11 + (p01 >>> 16) + (p10 >>> 16) + (mid >>> 16)) >>> 0;
}
let HH = 0, HL = 0; // the 64-bit result of mul64 / the hash state: high and low halves (uint32)
function mul64(ah, al, bh, bl) { // (ah:al) * (bh:bl) mod 2^64 -> HH:HL
  const lo = Math.imul(al, bl) >>> 0;
  HH = (mulhi(al >>> 0, bl >>> 0) + Math.imul(al, bh) + Math.imul(ah, bl)) >>> 0;
  HL = lo;
}
// the 64-bit two's complement halves of an integer-valued double v: VH:VL
let VH = 0, VL = 0;
function half(v) { if (v >= 0 && v < 4294967296) { VH = 0; VL = v >>> 0; return; } let lo = v % 4294967296; if (lo < 0) lo += 4294967296; VH = Math.floor(v / 4294967296) >>> 0; VL = lo >>> 0; }
const K1H = 0x9E3779B9, K1L = 0x7F4A7C15, K2H = 0xC2B2AE3D, K2L = 0x27D4EB4F, K3H = 0x165667B1, K3L = 0x9E3779F9;
const K4H = 0xff51afd7, K4L = 0xed558ccd, K5H = 0xc4ceb9fe, K5L = 0x1a85ec53;
function hash01(ix, iy, salt) { // ix, iy, salt: integer-valued doubles, |v| < 2^53
  half(ix);
  mul64(VH, VL, K1H, K1L); let rh = HH, rl = HL;
  half(iy);
  mul64(VH, VL, K2H, K2L);
  let lo = (rl + HL) >>> 0; rh = (rh + HH + (lo < rl ? 1 : 0)) >>> 0; rl = lo;
  if (salt) { mul64(0, salt, K3H, K3L); lo = (rl + HL) >>> 0; rh = (rh + HH + (lo < rl ? 1 : 0)) >>> 0; rl = lo; }
  rl = (rl ^ (rh >>> 1)) >>> 0;
  mul64(rh, rl, K4H, K4L); rh = HH; rl = HL;
  rl = (rl ^ (rh >>> 1)) >>> 0;
  mul64(rh, rl, K5H, K5L); rh = HH; rl = HL;
  rl = (rl ^ (rh >>> 1)) >>> 0;
  // ((h >>> 11) & 0xFFFFFFFFFFFFF) / 2^52
  return ((rh & 0x7fffffff) * 2097152 + (rl >>> 11)) / 4503599627370496;
}
export { hash01 as _hash01 };

// VORONOI's jitter per grid cell, cached (direct mapped): the points of a flame visit few cells over and over
const CN = 4096, CI = new Float64Array(CN).fill(NaN), CJ = new Float64Array(CN), CJX = new Float64Array(CN), CJY = new Float64Array(CN);
function cellSlot(i, j) {
  const k = ((i * 73856093) ^ (j * 19349663)) & (CN - 1);
  if (CI[k] !== i || CJ[k] !== j) { CI[k] = i; CJ[k] = j; CJX[k] = hash01(i, j, 1); CJY[k] = hash01(i, j, 2); }
  return k;
}

/** TransformationPatternColorStep.patternIndex: the colour index 0..1 of a pattern type at (x, y) */
export function patternIndex(type, x, y, phase, freq, repeats) {
  let c;
  switch (type) {
    case 'RADIAL': c = phase + freq * Math.sqrt(x * x + y * y); break;
    case 'ANGULAR': c = phase + repeats * Math.atan2(y, x) / (2.0 * Math.PI); break;
    case 'SPIRAL': c = phase + repeats * Math.atan2(y, x) / (2.0 * Math.PI) + Math.abs(repeats) * Math.sqrt(x * x + y * y); break;
    case 'CHECKER': {
      const ix = Math.floor(x * freq), iy = Math.floor(y * freq);
      c = phase + (cellParity(ix, iy) === 0 ? 0.0 : 0.5);
      break;
    }
    case 'MOSAIC': {
      const ix = Math.floor(x * freq), iy = Math.floor(y * freq);
      c = phase + (inLong(ix) && inLong(iy) ? hash01(ix, iy, 0) : hashBig(toLong(ix), toLong(iy), 0n));
      break;
    }
    case 'VORONOI': {
      const gx = x * freq, gy = y * freq;
      const cx = Math.floor(gx), cy = Math.floor(gy);
      if (!(inLong(cx - 1) && inLong(cx + 1) && inLong(cy - 1) && inLong(cy + 1))) { c = phase + voronoiBig(gx, gy, cx, cy); break; }
      let best = Number.MAX_VALUE, bx = cx, by = cy;
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (let i = cx - 1; i <= cx + 1; i++) {
          const k = cellSlot(i, j);
          const px = i + 0.1 + 0.8 * CJX[k], py = j + 0.1 + 0.8 * CJY[k];
          const d = (px - gx) * (px - gx) + (py - gy) * (py - gy);
          if (d < best) { best = d; bx = i; by = j; }
        }
      }
      c = phase + hash01(bx, by, 0);
      break;
    }
    default: c = phase; break;
  }
  if (c !== c || c === Infinity || c === -Infinity) return phase - Math.floor(phase);
  c -= Math.floor(c);
  return c;
}
// the fast path covers |cell| < 2^53; beyond that (or NaN / infinite cells) Java's (long) cast saturates, done with BigInt
const inLong = v => v > -9007199254740992 && v < 9007199254740992;
const toLong = v => v !== v ? 0n : v >= 9223372036854775807 ? 9223372036854775807n : v <= -9223372036854775808 ? -9223372036854775808n : BigInt(v);
function cellParity(ix, iy) {
  if (inLong(ix) && inLong(iy)) { const s = ((ix % 2) + (iy % 2)) & 1; return s; }
  return Number((toLong(ix) + toLong(iy)) & 1n);
}
function hashBig(ix, iy, salt) { // BigInt cells
  const M64 = (1n << 64n) - 1n;
  let h = (ix * 0x9E3779B97F4A7C15n + iy * 0xC2B2AE3D27D4EB4Fn + salt * 0x165667B19E3779F9n) & M64;
  h ^= h >> 33n; h = (h * 0xff51afd7ed558ccdn) & M64; h ^= h >> 33n; h = (h * 0xc4ceb9fe1a85ec53n) & M64; h ^= h >> 33n;
  return Number((h >> 11n) & 0xFFFFFFFFFFFFFn) / 4503599627370496;
}
function voronoiBig(gx, gy, cx, cy) {
  const W = v => BigInt.asIntN(64, v); // long arithmetic wraps
  const CX = toLong(cx), CY = toLong(cy);
  let best = Number.MAX_VALUE, bx = CX, by = CY;
  for (let j = W(CY - 1n); j <= W(CY + 1n); j++) for (let i = W(CX - 1n); i <= W(CX + 1n); i++) {
    const px = Number(i) + 0.1 + 0.8 * hashBig(i, j, 1n), py = Number(j) + 0.1 + 0.8 * hashBig(i, j, 2n);
    const d = (px - gx) * (px - gx) + (py - gy) * (py - gy);
    if (d < best) { best = d; bx = i; by = j; }
  }
  return hashBig(bx, by, 0n);
}

/** the per-xform constants of a pattern type (TransformationPatternColorStep's constructor) */
export function patternParams(color, colorSymmetry) {
  const speed = colorSymmetry;
  const n = 1 + Math.round(Math.abs(speed) * 11.0);
  return { phase: color, freq: Math.pow(2.0, 3.0 * speed), repeats: speed < 0 ? -n : n };
}
