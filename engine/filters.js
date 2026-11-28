// filters.js — spatial filter kernels (JWildfire render/filter/*, based on flam3).
const sinc = (x) => { x *= Math.PI; return x !== 0 ? Math.sin(x) / x : 1.0; };
function mitchell(b, c) {
  return (t) => {
    const tt = t * t;
    if (t < 0) t = -t;
    if (t < 1.0) return (((12.0 - 9.0 * b - 6.0 * c) * (t * tt)) + ((-18.0 + 12.0 * b + 6.0 * c) * tt) + (6.0 - 2 * b)) / 6.0;
    if (t < 2.0) return (((-1.0 * b - 6.0 * c) * (t * tt)) + ((6.0 * b + 30.0 * c) * tt) + ((-12.0 * b - 48.0 * c) * t) + (8.0 * b + 24 * c)) / 6.0;
    return 0.0;
  };
}
function sinepow(p) {
  return (x) => { const r = Math.acos(2.0 * Math.exp(p * Math.log10(x)) * 2 - 1) / Math.PI; return isFinite(r) ? r : 0.0; };
}
export const KERNELS = {
  BELL: { support: 1.5, sharp: false, f: (t) => { if (t < 0) t = -t; if (t < .5) return .75 - t * t; if (t < 1.5) { t -= 1.5; return .5 * t * t; } return 0; } },
  BLACKMAN: { support: 1.0, sharp: true, f: (x) => sinc(x) * (0.42 + 0.5 * Math.cos(Math.PI * x) + 0.08 * Math.cos(2 * Math.PI * x)) },
  BOX: { support: 0.5, sharp: false, f: (t) => (t > -0.5 && t <= 0.5) ? 1.0 : 0.0 },
  BSPLINE: { support: 2.0, sharp: false, f: (t) => { if (t < 0) t = -t; if (t < 1) { const tt = t * t; return .5 * tt * t - tt + 2.0 / 3.0; } if (t < 2) { t = 2 - t; return (1.0 / 6.0) * t * t * t; } return 0; } },
  CATROM: { support: 2.0, sharp: true, f: (x) => { if (x < -2.0) return 0; if (x < -1.0) return 0.5 * (4.0 + x * (8.0 + x * (5.0 + x))); if (x < 0.0) return 0.5 * (2.0 + x * x * (-5.0 - 3.0 * x)); if (x < 1.0) return 0.5 * (2.0 + x * x * (-5.0 + 3.0 * x)); if (x < 2.0) return 0.5 * (4.0 + x * (-8.0 + x * (5.0 - x))); return 0; } },
  GAUSSIAN: { support: 1.5, sharp: false, f: (x) => Math.exp(-2.0 * x * x) * Math.sqrt(2.0 / Math.PI) },
  HAMMING: { support: 1.0, sharp: true, f: (x) => sinc(x) * (0.54 + 0.46 * Math.cos(Math.PI * x)) },
  HANNING: { support: 1.0, sharp: true, f: (x) => sinc(x) * (0.5 + 0.5 * Math.cos(Math.PI * x)) },
  HERMITE: { support: 1.0, sharp: false, f: (t) => { if (t < 0) t = -t; return t < 1 ? (2.0 * t - 3.0) * t * t + 1.0 : 0; } },
  LANCZOS2: { support: 2.0, sharp: true, f: (t) => { if (t < 0) t = -t; return t < 2 ? sinc(t / 2.0) * (sinc(t) * sinc(t / 2.0)) : 0; } },
  LANCZOS3: { support: 3.0, sharp: true, f: (t) => { if (t < 0) t = -t; return t < 3 ? sinc(t / 3.0) * (sinc(t) * sinc(t / 3.0)) : 0; } },
  MITCHELL: { support: 2.0, sharp: true, f: mitchell(1 / 3, 1 / 3) },
  MITCHELL_SMOOTH: { support: 2.0, sharp: true, f: mitchell(0.42, 0.29) },
  QUADRATIC: { support: 1.5, sharp: false, f: (x) => { if (x < -1.5) return 0; if (x < -0.5) return 0.5 * (x + 1.5) * (x + 1.5); if (x < 0.5) return 0.75 - x * x; if (x < 1.5) return 0.5 * (x - 1.5) * (x - 1.5); return 0; } },
  SINEPOW5: { support: 1.0, sharp: false, f: sinepow(5) },
  SINEPOW10: { support: 1.0, sharp: false, f: sinepow(10) },
  SINEPOW15: { support: 1.0, sharp: false, f: sinepow(15) },
  TRIANGLE: { support: 1.0, sharp: false, f: (t) => { if (t < 0) t = -t; return t < 1 ? 1.0 - t : 0; } },
  // adaptive: Mitchell-smooth for detail, sinepow10 for low density
  MITCHELL_SINEPOW: { support: 2.0, sharp: true, adaptive: true, f: mitchell(0.42, 0.29) },
};
export const KERNEL_NAMES = Object.keys(KERNELS);

export function kernelOf(name) { return KERNELS[name] || KERNELS.SINEPOW10; }

export function kernelSize(name, radius, os) {
  if (radius < 1e-8) return 0;
  const k = kernelOf(name);
  const fw = Math.trunc(2.0 * os * k.support * radius);
  let size = fw + 1;
  if (size % 2 === 0) size++;
  return size;
}

// filter size used to compute the render border (LogDensityFilter primary filter)
export function filterSize(flame) {
  return kernelSize(flame.spatialFilterKernel, flame.spatialFilterRadius, Math.max(1, flame.spatialOversampling | 0));
}

// FilterHolder: returns {size, half, w: Float64Array(size*size), sharp}
const cache = new Map();
export function makeFilter(name, os, radius) {
  const key = name + '|' + os + '|' + radius;
  if (cache.has(key)) return cache.get(key);
  const k = kernelOf(name);
  const size = kernelSize(name, radius, os);
  const half = Math.trunc(size / 2) - 1;
  const w = new Float64Array(Math.max(1, size * size));
  if (size > 1) {
    const fw = Math.trunc(2.0 * os * k.support * radius);
    const adjust = fw > 0 ? (k.support * size) / fw : 1.0;
    let sum = 0;
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
      const ii = ((2.0 * i + 1.0) / size - 1.0) * adjust;
      const jj = ((2.0 * j + 1.0) / size - 1.0) * adjust;
      const f = k.f(Math.sqrt(ii * ii + jj * jj));
      w[i * size + j] = f; sum += f;
    }
    for (let q = 0; q < size * size; q++) w[q] = w[q] / sum * os * os;
  }
  const res = { size, half, w, sharp: !!k.sharp, empty: size <= 1 };
  cache.set(key, res);
  return res;
}
