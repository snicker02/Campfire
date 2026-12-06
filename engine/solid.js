// solid.js — JWildfire's solid rendering (shaded 3D surfaces), on the CPU. A port of base/solidrender
// (SolidRenderSettings, DistantLight, MaterialSettings, ShadowCalculator, AOCalculator), render/LightViewCalculator,
// base/raster/RasterFloatIntForSolidRendering + NormalsCalculator, and the solid parts of LogDensityFilter,
// GammaCorrectionFilter and render/postdof (the depth of field of solid flames, with its bokeh).
//
// Instead of adding up density, each raster cell keeps the point nearest the camera (a z-buffer) with its colour,
// its position before the camera (for the normals), its material and its depth-of-field distance. The image is
// made from those: normals from neighbouring positions, ambient occlusion, shadow maps, then lights and materials.
import { makeFilter, kernelOf, kernelSize, KERNEL_NAMES } from './filters.js';

export const ZMIN = -3.4028234663852886e38; // NormalsCalculator.ZBUF_ZMIN (-Float.MAX_VALUE)
const EPS = 1e-8;                           // MathLib.EPSILON

// ------------------------------------------------------------------ model
// MaterialSettings / DistantLight as JWildfire's constructors make them (a material or light read from a file
// starts from these)
export function newMaterial() {
  return { diffuse: 0.5, ambient: 1.0, phong: 1.0, phongSize: 24.0, phongRed: 0, phongGreen: 0, phongBlue: 0, reflMapIntensity: 0.5, reflMapFilename: '', reflMapping: 'BLINN_NEWELL', lightDiffFunc: 'COSA' };
}
export function newLight() {
  return { altitude: 0, azimuth: 0, intensity: 0.5, red: 0, green: 0, blue: 0, castShadows: true, shadowIntensity: 0.8 };
}
// a light globe (Campfire, not in JWildfire): a point light at (x, y, z) in flame space. Its light fades with the
// distance d as 1 / (1 + (d / reach)²) (half at reach); visible: drawn as a glowing ball of the given size
export function newGlobe() {
  return { x: 0, y: 0, z: 0.5, red: 1, green: 0.85, blue: 0.6, intensity: 1, reach: 1, size: 0.04, glow: 1, visible: true, castShadows: false, shadowIntensity: 0.8 };
}
// SolidRenderSettings.setupDefaultMaterials / setupDefaultLights
export function defaultMaterials() {
  return [{ ...newMaterial(), ambient: 0.5, diffuse: 0.7, phong: 0.6, phongSize: 24.0, phongRed: 1, phongGreen: 1, phongBlue: 1, reflMapIntensity: 0.5 }];
}
export function defaultLights() {
  return [
    { ...newLight(), altitude: 55, azimuth: -22, intensity: 0.8, shadowIntensity: 0.8, red: 1, green: 1, blue: 1, castShadows: true },
    { ...newLight(), altitude: 64, azimuth: 55, intensity: 0.6, shadowIntensity: 0.7, red: 1, green: 1, blue: 1, castShadows: false },
  ];
}
// the flame's solid settings (Flame.resetSolidRenderSettings -> setupDefaults), merged into extensionDefaults()
export function solidDefaults() {
  return {
    solidRendering: false,
    solidAo: true, solidAoIntensity: 0.6, solidAoSearchRadius: 4.0, solidAoBlurRadius: 1.5, solidAoRadiusSamples: 6, solidAoAzimuthSamples: 7,
    solidAoFalloff: 0.5, solidAoAffectDiffuse: 0.1,
    solidShadowType: 'OFF', solidShadowmapBias: 0.01, solidShadowmapSize: 2048, solidShadowSmoothRadius: 1.0,
    postBokehFilterKernel: 'SINEPOW15', postBokehIntensity: 0.005, postBokehBrightness: 1.0, postBokehSize: 2.0, postBokehActivation: 0.2,
    solidMaterials: defaultMaterials(), solidLights: defaultLights(), solidGlobes: [],
  };
}
export const SHADOW_TYPES = ['OFF', 'FAST', 'SMOOTH'];
export const LIGHT_DIFF_FUNCS = ['COSA', 'COSA_SQUARE', 'COSA_HALVE', 'COSA_HALVE_SQUARE'];
export const REFL_MAPPINGS = ['SPHERICAL', 'BLINN_NEWELL'];

export function solidActive(f) { return !!f.solidRendering; }
// Flame.isWithShadows
export function withShadows(f) {
  return solidActive(f) && (f.solidShadowType === 'FAST' || f.solidShadowType === 'SMOOTH') && ((f.solidLights || []).some(l => l.castShadows) || globeShadows(f));
}
// light globes that cast shadows (Campfire): each has a cube shadow map, after the distant lights' maps
export function globeShadows(f) { return (f.solidGlobes || []).some(g => g.castShadows); }

// a cube shadow map's cell for a point at (dx, dy, dz) from its globe: six faces of S x S side by side in one row
// (face f's cell (px, py) at py * 6S + f * S + px, as the GPU lays them out), or -1 at the globe itself. The face
// is the axis the direction leans on most; the GPU shader (glslgen.js plotShaders, pass 3) does the same
export function cubeCell(dx, dy, dz, S) {
  const ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy, az = dz < 0 ? -dz : dz;
  let face, m, u, v;
  if (ax >= ay && ax >= az) { face = dx > 0 ? 0 : 1; m = ax; u = dy; v = dz; }
  else if (ay >= az) { face = dy > 0 ? 2 : 3; m = ay; u = dx; v = dz; }
  else { face = dz > 0 ? 4 : 5; m = az; u = dx; v = dy; }
  if (!(m > 1e-12)) return -1;
  let px = Math.floor((u / m * 0.5 + 0.5) * S), py = Math.floor((v / m * 0.5 + 0.5) * S);
  if (px > S - 1) px = S - 1; if (py > S - 1) py = S - 1;
  return py * 6 * S + face * S + px;
}
// the size of a globe's cube faces: half the distant lights' map size (each face covers a quarter of what a light
// map does), at most 682 so the six faces fit a 4096 texture
export const CUBE_MAX = 682;
export function cubeSize(f, ppuScale, max = CUBE_MAX) {
  let sz = fto0(f.solidShadowmapSize * ppuScale / 2);
  if (sz < 64) sz = 64;
  return Math.min(max, sz);
}
const fto0 = (v) => v > 0 ? Math.trunc(v + 0.5) : v < 0 ? -Math.trunc(-v + 0.5) : 0;

// Flame.setDefaultSolidRenderingSettings: what JWildfire's editor does when solid rendering is switched on
export function applySolidRenderingDefaults(f) {
  f.spatialOversampling = 2;
  f.spatialFilterRadius = 0.5;
  f.spatialFilterKernel = 'GAUSSIAN';
  f.antialiasAmount = 0; f.antialiasRadius = 0;
}

// ------------------------------------------------------------------ .flame attributes (AbstractFlameReader / Writer)
const SLD = [
  ['sld_render_ao_enabled', 'solidAo', 'b'], ['sld_render_ao_intensity', 'solidAoIntensity', 'n'], ['sld_render_ao_search_radius', 'solidAoSearchRadius', 'n'],
  ['sld_render_ao_blur_radius', 'solidAoBlurRadius', 'n'], ['sld_render_ao_radius_samples', 'solidAoRadiusSamples', 'i'],
  ['sld_render_ao_azimuth_samples', 'solidAoAzimuthSamples', 'i'], ['sld_render_ao_falloff', 'solidAoFalloff', 'n'], ['sld_render_ao_affect_diffuse', 'solidAoAffectDiffuse', 'n'],
  ['sld_render_shadow_type', 'solidShadowType', 'e'], ['sld_render_shadow_smooth_radius', 'solidShadowSmoothRadius', 'n'],
  ['sld_render_shadowmap_size', 'solidShadowmapSize', 'i'], ['sld_render_shadowmap_bias', 'solidShadowmapBias', 'n'],
  ['post_bokeh_filter_kernel', 'postBokehFilterKernel', 'k'], ['post_bokeh_intensity', 'postBokehIntensity', 'n'], ['post_bokeh_brightness', 'postBokehBrightness', 'n'],
  ['post_bokeh_size', 'postBokehSize', 'n'], ['post_bokeh_activation', 'postBokehActivation', 'n'],
];
const MAT = [
  ['sld_render_material_diffuse', 'diffuse', 'n'], ['sld_render_material_ambient', 'ambient', 'n'], ['sld_render_material_phong', 'phong', 'n'],
  ['sld_render_material_phong_size', 'phongSize', 'n'], ['sld_render_material_phong_red', 'phongRed', 'n'], ['sld_render_material_phong_green', 'phongGreen', 'n'],
  ['sld_render_material_phong_blue', 'phongBlue', 'n'], ['sld_render_material_refl_map_intensity', 'reflMapIntensity', 'n'],
  ['sld_render_material_refl_map_filename', 'reflMapFilename', 's'], ['sld_render_material_refl_mappping', 'reflMapping', 'm'],
  ['sld_render_material_light_diif_func', 'lightDiffFunc', 'f'],
];
const LIGHT = [
  ['sld_render_light_altitude', 'altitude', 'n'], ['sld_render_light_azimuth', 'azimuth', 'n'], ['sld_render_light_intensity', 'intensity', 'n'],
  ['sld_render_light_red', 'red', 'n'], ['sld_render_light_green', 'green', 'n'], ['sld_render_light_blue', 'blue', 'n'],
  ['sld_render_light_shadows', 'castShadows', 'b'], ['sld_render_light_shadow_intensity', 'shadowIntensity', 'n'],
];
// light globes: Campfire's own attributes (JWildfire ignores them, and keeps only the distant lights)
const GLOBE = [
  ['sld_render_globe_x', 'x', 'n'], ['sld_render_globe_y', 'y', 'n'], ['sld_render_globe_z', 'z', 'n'],
  ['sld_render_globe_red', 'red', 'n'], ['sld_render_globe_green', 'green', 'n'], ['sld_render_globe_blue', 'blue', 'n'],
  ['sld_render_globe_intensity', 'intensity', 'n'], ['sld_render_globe_reach', 'reach', 'n'], ['sld_render_globe_size', 'size', 'n'],
  ['sld_render_globe_glow', 'glow', 'n'], ['sld_render_globe_visible', 'visible', 'b'],
  ['sld_render_globe_shadows', 'castShadows', 'b'], ['sld_render_globe_shadow_intensity', 'shadowIntensity', 'n'],
];
// is this flame attribute one of solid rendering's? (the reader keeps them out of the unknown-attribute list)
export function isSolidAttr(name) { return name === 'sld_render_enabled' || name.startsWith('sld_render_') || name.startsWith('post_bokeh_'); }

function conv(kind, val, cur) {
  switch (kind) {
    case 'n': { const v = parseFloat(val); return Number.isFinite(v) ? v : cur; }
    case 'i': { const v = parseInt(val, 10); return Number.isFinite(v) ? v : cur; }
    case 'b': return parseInt(val, 10) === 1;
    case 'e': return SHADOW_TYPES.includes(val) ? val : cur;
    case 'f': return LIGHT_DIFF_FUNCS.includes(val) ? val : cur;
    case 'm': return REFL_MAPPINGS.includes(val) ? val : cur;
    case 'k': return KERNEL_NAMES.includes(val) ? val : cur;
    default: return val;
  }
}
// attrs: Map of the flame element's attributes; f starts from solidDefaults() (newFlame)
export function readSolidAttrs(f, attrs) {
  const get = (k) => attrs.has(k) ? attrs.get(k) : null;
  const en = get('sld_render_enabled');
  f.solidRendering = en !== null && parseInt(en, 10) === 1;
  if (!f.solidRendering) return;
  for (const [a, k, kind] of SLD) { const v = get(a); if (v !== null) f[k] = conv(kind, v, f[k]); }
  let v = get('sld_render_material_count');
  if (v !== null) {
    const n = Math.max(0, parseInt(v, 10) || 0);
    f.solidMaterials = [];
    for (let i = 0; i < n; i++) {
      const m = newMaterial();
      for (const [a, k, kind] of MAT) { const s = get(a + i); if (s !== null) m[k] = conv(kind, s, m[k]); }
      f.solidMaterials.push(m);
    }
  }
  v = get('sld_render_ligtht_count'); // (sic) JWildfire's attribute name
  if (v !== null) {
    const n = Math.max(0, parseInt(v, 10) || 0);
    f.solidLights = [];
    for (let i = 0; i < n; i++) {
      const l = newLight();
      for (const [a, k, kind] of LIGHT) { const s = get(a + i); if (s !== null) l[k] = conv(kind, s, l[k]); }
      f.solidLights.push(l);
    }
  }
  v = get('sld_render_globe_count');
  if (v !== null) {
    const n = Math.max(0, parseInt(v, 10) || 0);
    f.solidGlobes = [];
    for (let i = 0; i < n; i++) {
      const g = newGlobe();
      for (const [a, k, kind] of GLOBE) { const s = get(a + i); if (s !== null) g[k] = conv(kind, s, g[k]); }
      f.solidGlobes.push(g);
    }
  }
}
// the attributes in JWildfire's order, only when solid rendering is on; attr(name, value) formats one
export function writeSolidAttrs(f, attr, fmt) {
  if (!solidActive(f)) return '';
  const val = (kind, v) => kind === 'b' ? (v ? '1' : '0') : kind === 'i' ? String(Math.trunc(v)) : kind === 'n' ? fmt(v) : String(v ?? '');
  let s = attr('sld_render_enabled', '1');
  for (const [a, k, kind] of SLD) s += attr(a, val(kind, f[k]));
  const mats = f.solidMaterials || [];
  s += attr('sld_render_material_count', String(mats.length));
  mats.forEach((m, i) => { for (const [a, k, kind] of MAT) s += attr(a + i, val(kind === 'f' || kind === 'm' ? 's' : kind, m[k])); });
  const lights = f.solidLights || [];
  s += attr('sld_render_ligtht_count', String(lights.length));
  lights.forEach((l, i) => { for (const [a, k, kind] of LIGHT) s += attr(a + i, val(kind, l[k])); });
  const globes = f.solidGlobes || [];
  if (globes.length) {
    s += attr('sld_render_globe_count', String(globes.length));
    globes.forEach((g, i) => { for (const [a, k, kind] of GLOBE) s += attr(a + i, val(kind, g[k])); });
  }
  return s;
}

// ------------------------------------------------------------------ LightViewCalculator
// per light: the direction it shines from (world space) and, for a shadow caster, the light-space projection
export function lightView(f) {
  return (f.solidLights || []).map(l => {
    const alpha = -l.altitude * Math.PI / 180, beta = -l.azimuth * Math.PI / 180;
    const sina = Math.sin(alpha), cosa = Math.cos(alpha), sinb = Math.sin(beta), cosb = Math.cos(beta);
    // a = rows; lightDir = transpose(a) * (0, 0, -1)
    const a = [cosb, 0, sinb, sina * sinb, cosa, -sina * cosb, -cosa * sinb, sina, cosa * cosb];
    return { dir: [-a[6], -a[7], -a[8]], m: l.castShadows ? a : null };
  });
}

// ------------------------------------------------------------------ Marsaglia (MarsagliaRandomGenerator)
export class Marsaglia {
  constructor(seed) { this.u = 12244355; this.v = 34384; if (seed !== undefined) this.randomize(seed); }
  randomize(seed) { const s = Number(BigInt.asIntN(32, BigInt(seed) << 16n)); this.u = s; this.v = s >> 16; }
  random() {
    this.v = (Math.imul(36969, this.v & 65535) + (this.v >> 16)) | 0;
    this.u = (Math.imul(18000, this.u & 65535) + (this.u >> 16)) | 0;
    const r = (((this.v << 16) + this.u) | 0) * (1.0 / 0x7fffffff);
    return r < 0 ? -r : r;
  }
}

// ------------------------------------------------------------------ the raster
// Mode 'full' keeps every field (the main thread, batch thumbnails, tests). Mode 'records' (render workers) keeps
// only the depths, and lists each cell's newest nearer point since the last post; the main thread merges the lists.
const REC = 10; // z, r, g, b, ox, oy, oz, material, dof, receiveOnlyShadows
const PRE_SHADOWMAP_SIZE = 40960;
export class SolidRaster {
  // view: computeView(); shadowSizes: per light the shadow map size (0 = none); bounds: shadow-map scales fixed in
  // advance ([{xs, ys, xc, yc} | null]) or null to find them from the first 40960 points, as JWildfire does
  constructor(view, { mode = 'full', withDOF = false, shadowSizes = [], bounds = null } = {}) {
    const W = view.rasterW, H = view.rasterH, n = W * H;
    this.W = W; this.H = H; this.n = n; this.mode = mode; this.withDOF = withDOF; this.solid = true;
    // mode 'probe': only the shadow maps' first points (to fix their scales before a render, engine/renderer.js)
    this.z = mode === 'probe' ? null : new Float32Array(n).fill(ZMIN);
    if (mode === 'probe') { /* nothing else */ }
    else if (mode === 'full') {
      this.r = new Float32Array(n); this.g = new Float32Array(n); this.b = new Float32Array(n);
      this.ox = new Float32Array(n).fill(ZMIN); this.oy = new Float32Array(n).fill(ZMIN); this.oz = new Float32Array(n).fill(ZMIN);
      this.mat = new Float32Array(n);
      this.dof = withDOF ? new Float32Array(n) : null;
      this.changed = new Uint8Array(n); // cells whose point changed since the last image (computeAO keeps the rest)
    } else {
      this.slot = new Int32Array(n).fill(-1);
      this.recIdx = new Int32Array(4096); this.rec = new Float32Array(4096 * REC); this.nRec = 0;
    }
    // shadow maps (ShadowCalculator): a depth per cell as seen from each shadow-casting light
    this.maps = shadowSizes.map(sz => sz && sz.cube > 0 ? { cube: true, size: sz.cube, z: new Float32Array(6 * sz.cube * sz.cube).fill(ZMIN), xs: 0, ys: 0, xc: 0, yc: 0, pre: null, preN: -1, dirty: mode === 'full' ? null : new Uint8Array(6 * sz.cube * sz.cube), dl: mode === 'full' ? null : [] } : sz > 0 ? { size: sz, z: new Float32Array(sz * sz).fill(ZMIN), xs: 0, ys: 0, xc: 0, yc: 0, pre: null, preN: 0, dirty: mode === 'full' ? null : new Uint8Array(sz * sz), dl: mode === 'full' ? null : [] } : null);
    this.maps.forEach((m, i) => {
      if (!m || m.cube) return;
      const b = bounds && bounds[i];
      if (b) { m.xs = b.xs; m.ys = b.ys; m.xc = b.xc; m.yc = b.yc; m.preN = -1; }
      else { m.pre = new Float32Array(PRE_SHADOWMAP_SIZE * 3); m.preN = 0; }
    });
  }

  // RasterFloatIntForSolidRendering.addSamples (one sample)
  plot(idx, z, r, g, b, ox, oy, oz, mat, dof, recv) {
    if (this.z === null || !(z > this.z[idx])) return;
    this.z[idx] = z;
    if (!(r >= 0 && g >= 0 && b >= 0)) r = g = b = 0;
    if (this.mode === 'full') {
      this.changed[idx] = 1;
      this.r[idx] = r; this.g[idx] = g; this.b[idx] = b;
      this.ox[idx] = ox; this.oy[idx] = oy; this.oz[idx] = oz;
      this.mat[idx] = recv ? -1 : mat;
      if (this.dof) this.dof[idx] = dof;
      return;
    }
    let s = this.slot[idx];
    if (s < 0) {
      s = this.nRec++;
      if (s >= this.recIdx.length) { const ni = new Int32Array(this.recIdx.length * 2); ni.set(this.recIdx); this.recIdx = ni; const nr = new Float32Array(this.rec.length * 2); nr.set(this.rec); this.rec = nr; }
      this.slot[idx] = s; this.recIdx[s] = idx;
    }
    const o = s * REC, R = this.rec;
    R[o] = z; R[o + 1] = r; R[o + 2] = g; R[o + 3] = b; R[o + 4] = ox; R[o + 5] = oy; R[o + 6] = oz; R[o + 7] = mat; R[o + 8] = dof; R[o + 9] = recv ? 1 : 0;
  }

  // a globe's cube shadow map (one sample): the point at (dx, dy, dz) from the globe; the nearest point per cell
  plotCube(i, dx, dy, dz) {
    const m = this.maps[i];
    if (!m) return;
    const c = cubeCell(dx, dy, dz, m.size);
    if (c < 0) return;
    const z = -Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (z > m.z[c]) {
      m.z[c] = z;
      if (m.dirty && !m.dirty[c]) { m.dirty[c] = 1; m.dl.push(c); }
    }
  }
  // ShadowCalculator.addShadowMapSamples (one sample): x, y, z in light space
  plotShadow(i, x, y, z) {
    const m = this.maps[i];
    if (!m) return;
    if (m.preN < 0) { this.splat(m, x, y, z); return; }
    if (m.preN < PRE_SHADOWMAP_SIZE) { const o = m.preN * 3; m.pre[o] = x; m.pre[o + 1] = y; m.pre[o + 2] = z; m.preN++; return; }
    // the buffer is full: its extent fixes the map's scale (this sample itself is dropped, as in JWildfire)
    const b = shadowBounds(m.pre, m.size);
    m.xs = b.xs; m.ys = b.ys; m.xc = b.xc; m.yc = b.yc; m.preN = -1;
    for (let k = 0; k < PRE_SHADOWMAP_SIZE; k++) this.splat(m, m.pre[k * 3], m.pre[k * 3 + 1], m.pre[k * 3 + 2]);
    m.pre = null;
  }
  splat(m, x, y, z) {
    const px = Math.trunc(m.xs * x + m.xc + 0.5);
    if (px >= 0 && px < m.size) {
      const py = Math.trunc(m.ys * y + m.yc + 0.5);
      if (py >= 0 && py < m.size) {
        const c = px * m.size + py;
        if (z > m.z[c]) {
          m.z[c] = z;
          if (m.dirty && !m.dirty[c]) { m.dirty[c] = 1; m.dl.push(c); }
        }
      }
    }
  }
  // the shadow-map scales once they're known (null while still collecting)
  bounds() { return this.maps.map(m => m && m.preN < 0 ? { xs: m.xs, ys: m.ys, xc: m.xc, yc: m.yc } : null); }

  // records mode: what changed since the last call, as transferable arrays
  takeRecords() {
    const n = this.nRec;
    const idx = this.recIdx.slice(0, n), rec = this.rec.slice(0, n * REC);
    for (let s = 0; s < n; s++) this.slot[this.recIdx[s]] = -1;
    this.nRec = 0;
    const maps = this.maps.map(m => {
      if (!m || !m.dl || !m.dl.length) return null;
      const cells = Int32Array.from(m.dl), zs = new Float32Array(cells.length);
      for (let k = 0; k < cells.length; k++) { zs[k] = m.z[cells[k]]; m.dirty[cells[k]] = 0; }
      m.dl = [];
      return { cells, zs };
    });
    return { idx, rec, maps };
  }
  // full mode: merge a worker's records
  merge(d) {
    const { idx, rec } = d;
    for (let s = 0; s < idx.length; s++) {
      const o = s * REC;
      this.plot(idx[s], rec[o], rec[o + 1], rec[o + 2], rec[o + 3], rec[o + 4], rec[o + 5], rec[o + 6], rec[o + 7], rec[o + 8], rec[o + 9] > 0.5);
    }
    (d.maps || []).forEach((u, i) => {
      const m = this.maps[i];
      if (!u || !m) return;
      for (let k = 0; k < u.cells.length; k++) { const c = u.cells[k]; if (u.zs[k] > m.z[c]) m.z[c] = u.zs[k]; }
    });
  }
}

// a GPU render's buffers (engine/gpu/gpurenderer.js) into a full-mode raster: z (stride 1 or 4), A = (r, g, b,
// material) and B = (x, y, z, DOF distance) per cell, and per shadow-casting light its map as the GPU lays it out
// (texel x = the CPU's first index), all row by row as readPixels returns them
export function loadGPURaster(R, d) {
  const n = R.n, z = d.z, zs = d.zStride, A = d.A, B = d.B;
  const ch = R.changed;
  for (let i = 0; i < n; i++) {
    const k = i * 4, zi = z[i * zs];
    if (ch && zi !== R.z[i]) ch[i] = 1;
    R.z[i] = zi;
    R.r[i] = A[k]; R.g[i] = A[k + 1]; R.b[i] = A[k + 2]; R.mat[i] = A[k + 3];
    R.ox[i] = B[k]; R.oy[i] = B[k + 1]; R.oz[i] = B[k + 2];
    if (R.dof) R.dof[i] = B[k + 3];
  }
  (d.maps || []).forEach((u, i) => {
    const m = R.maps[i];
    if (!u || !m) return;
    const S = m.size, st = u.stride, src = u.data;
    // a globe's cube map: the GPU lays it out as the CPU does (one row of six faces)
    if (m.cube) { for (let k = 0; k < m.z.length; k++) m.z[k] = src[k * st]; return; }
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) m.z[px * S + py] = src[(py * S + px) * st];
  });
}

// ShadowCalculator: the map's scale from the extent of the first points (with JWildfire's min / max quirk)
export function shadowBounds(pre, size) {
  let xmin = pre[0], xmax = xmin, ymin = pre[1], ymax = ymin;
  for (let k = 0; k < PRE_SHADOWMAP_SIZE; k++) {
    const x = pre[k * 3], y = pre[k * 3 + 1];
    if (x < xmin) xmin = x; else if (x > xmax) xmax = x;
    if (y < ymin) ymin = y; else if (y > ymax) ymax = y;
  }
  // the extents are floats in JWildfire: each step rounds to float
  const F = Math.fround;
  { const dx = F(xmax - xmin), dy = F(ymax - ymin); xmin = F(xmin - 0.03 * dx); xmax = F(xmax + 0.03 * dx); ymin = F(ymin - 0.03 * dy); ymax = F(ymax + 0.03 * dy); }
  let dx = F(xmax - xmin), dy = F(ymax - ymin);
  if (dx < 0.001) dx = 0.001;
  if (dy < 0.001) dy = 0.001;
  const xs = size / dx, ys = size / dy;
  return { xs, ys, xc: -xmin * xs, yc: -ymin * ys };
}

// the shadow map size for a render: sld_render_shadowmap_size scaled with the render (getPixelsPerUnitScale), >= 64
// light globes that cast shadows follow the lights, as { cube: face size }
export function shadowMapSizes(f, ppuScale) {
  if (!withShadows(f)) return [];
  const fto = (v) => v > 0 ? Math.trunc(v + 0.5) : v < 0 ? -Math.trunc(-v + 0.5) : 0;
  let sz = fto(f.solidShadowmapSize * ppuScale);
  if (sz < 64) sz = 64;
  const out = (f.solidLights || []).map(l => l.castShadows ? sz : 0);
  if (globeShadows(f)) { const cs = cubeSize(f, ppuScale); for (const g of f.solidGlobes) out.push(g.castShadows ? { cube: cs } : 0); }
  return out;
}

// ------------------------------------------------------------------ shading
const fto = (v) => v > 0 ? Math.trunc(v + 0.5) : v < 0 ? -Math.trunc(-v + 0.5) : 0; // Tools.FTOI
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;                                     // GfxMathLib.clamp
const limit = (v, a, b) => v < a ? a : v > b ? b : v;                                  // Tools.limitValue

// NormalsCalculator: the 16 pairs of neighbours (a, b) whose cross product gives the normal
const PAIRS = [[0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0], [-1, 0, 0, 1], [-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1],
  [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 1, -1], [1, -1, 0, -1], [0, -1, -1, -1], [-1, -1, -1, 0], [-1, 0, -1, 1], [-1, 1, 0, 1]];
// refreshAllNormals (up to 8 samples a cell): { nx, ny, nz }, ZMIN where a cell has none
export function computeNormals(R, maxSamples = 8) {
  const { W, H, ox, oy, oz } = R, n = W * H;
  const nxB = new Float32Array(n).fill(ZMIN), nyB = new Float32Array(n).fill(ZMIN), nzB = new Float32Array(n).fill(ZMIN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x, zb = oz[c];
    if (!(zb > ZMIN)) continue;
    const xb = ox[c], yb = oy[c];
    let nx = 0, ny = 0, nz = 0, samples = 0;
    for (let k = 0; k < 16; k++) {
      const P = PAIRS[k], axp = x + P[0], ayp = y + P[1], bxp = x + P[2], byp = y + P[3];
      if (axp >= 0 && axp < W && ayp >= 0 && ayp < H && bxp >= 0 && bxp < W && byp >= 0 && byp < H) {
        const a = ayp * W + axp, azb = oz[a];
        if (azb > ZMIN) {
          const ax = xb - ox[a], ay = yb - oy[a], az = zb - azb;
          const b = byp * W + bxp, bzb = oz[b];
          if (bzb > ZMIN) {
            const bx = xb - ox[b], by = yb - oy[b], bz = zb - bzb;
            samples++;
            nx += ay * bz - az * by; ny += az * bx - ax * bz; nz += ax * by - ay * bx;
          }
        }
      }
      if (samples >= maxSamples) break;
    }
    if (samples > 0) {
      const r = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (r > EPS) { nxB[c] = nx / r; nyB[c] = ny / r; nzB[c] = nz / r; }
    }
  }
  return { nx: nxB, ny: nyB, nz: nzB };
}

// AOCalculator.refreshAO. exact: true is JWildfire with a single render thread: one Marsaglia generator for every
// cell, row by row, the 2D blur over every cell (the check against the Java). exact: false (the renderers) is the
// same calculation made fast enough for a live preview:
//  - each cell's jitter comes from its own generator (seeded by the cell), so a cell's occlusion depends only on its
//    surroundings and is kept between images (R.aoCache): only cells near the ones that changed since the last image
//    are worked out again (JWildfire's own multi-threaded AO shares one generator between threads in no fixed order,
//    so its jitter isn't a fixed sequence either);
//  - sin(atan2(...)) as algebra instead of trigonometry;
//  - the blur split into a row and a column pass (exp(-2(x² + y²)) = exp(-2x²) exp(-2y²)), only for the cells the
//    image shades (those with a normal).
// Results agree with the exact form up to the jitter's noise and rounding.
const COS_BIAS = Math.cos(0.001), SIN_BIAS = Math.sin(0.001); // AOCalculator's angle bias
// the AO settings for a W x H raster (AOCalculator's limits and scales)
export function aoParams(f, W, H) {
  const searchR = limit(f.solidAoSearchRadius, 0.25, 120.0), blurR = limit(f.solidAoBlurRadius, 0.25, 10.0), falloff = limit(f.solidAoFalloff, 0.0, 10.0);
  const radiusSamples = limit(f.solidAoRadiusSamples | 0, 1, 128), azimuthSamples = limit(f.solidAoAzimuthSamples | 0, 1, 128);
  const imgSize = Math.sqrt(W * W + H * H);
  const blurRadius = blurR * imgSize / 500.0, sphereR = searchR * imgSize / 500.0, rStep = sphereR / radiusSamples;
  const jitter = rStep / 10.0;
  return {
    W, H, falloff, radiusSamples, azimuthSamples, blurRadius, doSmooth: blurRadius >= 0.42, sphereR, rStep, jitter,
    aStep: 2 * Math.PI / azimuthSamples,
    reach: Math.ceil(sphereR + jitter) + 2, // how far (in cells) a sample or the normal looks from its cell
    key: [W, H, searchR, falloff, radiusSamples, azimuthSamples].join(),
  };
}

// the occlusion (before the blur) of the cells in rows y0..y1 - 1: the depths z hold rows zy0.., the normals nx, ny,
// nz and the mask todo (null = every cell) rows y0..y1 - 1. Returns those rows (0 where a cell has no point or
// normal, or isn't in todo). exact: one generator rnd for every cell in order (JWildfire); otherwise each cell's
// own (see computeAO), so a band of rows gives the same numbers in any worker
export function aoRows(P, z, zy0, nx, ny, nz, todo, y0, y1, exact = false, rnd = null) {
  const { W, H, falloff, radiusSamples, azimuthSamples, sphereR, rStep, jitter, aStep } = P;
  const angleBias = 0.001, aoInt = 0.5;
  const out = new Float32Array((y1 - y0) * W);
  let st = 0;
  const rf = exact ? () => rnd.random() : () => { st ^= st << 13; st ^= st >>> 17; st ^= st << 5; return (st >>> 0) * 2.3283064365386963e-10; };
  for (let i = y0; i < y1; i++) for (let j = 0; j < W; j++) {
    const b = (i - y0) * W + j, z0 = z[(i - zy0) * W + j];
    if (todo && !todo[b]) continue;
    const nX = nx[b], nY = ny[b], nZ = nz[b];
    if (z0 === ZMIN || nX === ZMIN) continue;
    if (!exact) {
      // the cell's own generator: xorshift32 seeded with a hash of the cell
      st = Math.imul((i * W + j) ^ 32851137, 0x9E3779B1); st ^= st >>> 15; st = Math.imul(st, 0x85EBCA6B); st ^= st >>> 13; if (st === 0) st = 0x1234567;
    }
    let sum = 0.0;
    let angle = (0.5 - rf()) * aStep / 4.0;
    for (let k = 0; k < azimuthSamples; k++, angle += aStep) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      let r0 = rStep, prevH = 0.0;
      for (let l = 0; l < radiusSamples; l++, r0 += rStep) {
        const r = r0 + (0.5 - rf()) * jitter;
        const x = j + r * dx + (0.5 - rf()) * jitter;
        const y = i + r * dy + (0.5 - rf()) * jitter;
        let xi = fto(x); xi = xi < 0 ? 0 : xi >= W ? W - 1 : xi;
        let yi = fto(y); yi = yi < 0 ? 0 : yi >= H ? H - 1 : yi;
        const zs = z[(yi - zy0) * W + xi];
        const RR = Math.sqrt(x * x + y * y), Rx = x / RR, Ry = y / RR;
        const tt = nX * Rx + Ry * nY;
        const tx = -(Ry * nX * nY - Rx * nY * nY - Rx * nZ * nZ) / tt;
        const ty = (Ry * nX * nX + Ry * nZ * nZ - nX * Rx * nY) / tt;
        const tz = (-Ry * nY * nZ - nX * Rx * nZ) / tt;
        let ao;
        if (exact) ao = Math.sin(Math.atan2(zs - z0, r) + angleBias) - Math.sin(Math.atan2(tz, Math.sqrt(tx * tx + ty * ty)));
        else {
          // sin(atan2(dz, r) + b) = (dz cos b + r sin b) / |(dz, r)| (r > 0; an empty cell's ZMIN: dz / r = -inf,
          // -cos b), and sin(atan2(tz, |(tx, ty)|)) = tz / |(tx, ty, tz)|
          const q = (zs - z0) / r;
          const sh = q > -1e150 && q < 1e150 ? (q * COS_BIAS + SIN_BIAS) / Math.sqrt(1.0 + q * q) : q > 0 ? COS_BIAS : -COS_BIAS;
          const tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
          const sa = tl > 0 && tl < Infinity ? tz / tl : Math.sin(Math.atan2(tz, Math.sqrt(tx * tx + ty * ty))); // degenerate: as JWildfire
          ao = sh - sa;
        }
        if (ao > prevH) {
          prevH = ao;
          const dist = r / sphereR;
          const add = ao * Math.exp(-dist * dist * falloff) * aoInt;
          sum = exact ? Math.fround(sum + add) : sum + add; // JWildfire adds into a float buffer sample by sample
        }
      }
    }
    out[b] = sum;
  }
  return out;
}

// what a fast (exact: false) AO image has to work out: all cells the first time or after an AO setting changed,
// else the cells within reach of one whose point changed since the last image (R.changed, cleared here); same: none
export function aoPlan(P, R) {
  const n = P.W * P.H;
  let C = R.aoCache;
  const fresh = !C || C.key !== P.key;
  if (fresh) C = R.aoCache = { key: P.key, raw: new Float32Array(n), blurred: null, bkey: -1 };
  let any = 0;
  if (!fresh && R.changed) for (let c = 0; c < n && !any; c++) any = R.changed[c];
  const todo = fresh || !R.changed ? null : any ? dilate(R.changed, P.W, P.H, P.reach) : null;
  if (R.changed && (any || fresh)) R.changed.fill(0);
  return { C, todo, same: !fresh && !any };
}
// a band of rows from aoRows into the cache
export function aoStore(P, plan, rows, y0) {
  const raw = plan.C.raw, o = y0 * P.W, t = plan.todo;
  if (!t) raw.set(rows, o);
  else for (let b = 0; b < rows.length; b++) if (t[o + b]) raw[o + b] = rows[b];
}
// the blur of the cached occlusion, for the cells with a normal (kept until something changes)
export function aoBlur(P, R, N, plan) {
  const C = plan.C, n = P.W * P.H, { W, H } = P;
  if (!P.doSmooth) return C.raw;
  if (plan.same && C.blurred && C.bkey === P.blurRadius) return C.blurred;
  // rows into tmp, then columns for the cells the image shades
  const dest = new Float32Array(n), tmp = new Float32Array(n), aoBuf = C.raw;
  const sz = kernelSize('GAUSSIAN', P.blurRadius, 1), ctr = Math.trunc(sz / 2), g = gauss1D(sz, P.blurRadius);
  for (let i = 0; i < H; i++) {
    const row = i * W;
    for (let j = 0; j < W; j++) {
      let v = 0.0;
      const k0 = Math.max(0, ctr - j), k1 = Math.min(sz, W + ctr - j);
      for (let k = k0; k < k1; k++) v += aoBuf[row + j + k - ctr] * g[k];
      tmp[row + j] = v;
    }
  }
  for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
    const c = i * W + j;
    if (N.nx[c] === ZMIN) continue;
    let v = 0.0;
    const l0 = Math.max(0, ctr - i), l1 = Math.min(sz, H + ctr - i);
    for (let l = l0; l < l1; l++) v += tmp[(i + l - ctr) * W + j] * g[l];
    dest[c] = v * 0.1;
  }
  C.blurred = dest; C.bkey = P.blurRadius;
  return dest;
}

// AOCalculator.refreshAO. exact: true is JWildfire with a single render thread: one Marsaglia generator for every
// cell, row by row, the 2D blur over every cell (the check against the Java). exact: false (the renderers) is the
// same calculation made fast enough for a live preview:
//  - each cell's jitter comes from its own generator (seeded by the cell), so a cell's occlusion depends only on its
//    surroundings and is kept between images (R.aoCache): only cells near the ones that changed since the last image
//    are worked out again, and the finisher worker can share them out between helper workers (JWildfire's own
//    multi-threaded AO shares one generator between threads in no fixed order, so its jitter isn't a fixed
//    sequence either);
//  - sin(atan2(...)) as algebra instead of trigonometry;
//  - the blur split into a row and a column pass (exp(-2(x² + y²)) = exp(-2x²) exp(-2y²)), only for the cells the
//    image shades (those with a normal).
// Results agree with the exact form up to the jitter's noise and rounding.
export function computeAO(f, R, N, exact = true) {
  const { W, H } = R, n = W * H, P = aoParams(f, W, H);
  if (!exact) {
    const plan = aoPlan(P, R);
    if (!plan.same) aoStore(P, plan, aoRows(P, R.z, 0, N.nx, N.ny, N.nz, plan.todo, 0, H), 0);
    return aoBlur(P, R, N, plan);
  }
  const aoBuf = aoRows(P, R.z, 0, N.nx, N.ny, N.nz, null, 0, H, true, new Marsaglia(32851137));
  if (!P.doSmooth) return aoBuf;
  // SmoothAOBufferThread: a Gaussian FilterHolder (oversampling 1), scaled by 0.1
  const dest = new Float32Array(n);
  const F = makeFilter('GAUSSIAN', 1, P.blurRadius), sz = F.size, ctr = Math.trunc(sz / 2), w = F.w;
  for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
    let v = 0.0;
    for (let k = 0; k < sz; k++) {
      const px = j + k - ctr;
      if (px < 0 || px >= W) continue;
      for (let l = 0; l < sz; l++) {
        const py = i + l - ctr;
        if (py < 0 || py >= H) continue;
        v += aoBuf[py * W + px] * w[k * sz + l];
      }
    }
    dest[i * W + j] = v * 0.1;
  }
  return dest;
}

// a mask of the cells within d (Chebyshev distance) of a set cell of m
function dilate(m, W, H, d) {
  const out = new Uint8Array(W * H), tmp = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let last = -1e9;   // the nearest set cell to the left (then the right) of x
    for (let x = 0; x < W; x++) { if (m[row + x]) last = x; if (x - last <= d) tmp[row + x] = 1; }
    last = 1e9;
    for (let x = W - 1; x >= 0; x--) { if (m[row + x]) last = x; if (last - x <= d) tmp[row + x] = 1; }
  }
  for (let x = 0; x < W; x++) {
    let last = -1e9;
    for (let y = 0; y < H; y++) { if (tmp[y * W + x]) last = y; if (y - last <= d) out[y * W + x] = 1; }
    last = 1e9;
    for (let y = H - 1; y >= 0; y--) { if (tmp[y * W + x]) last = y; if (last - y <= d) out[y * W + x] = 1; }
  }
  return out;
}

// the 1D factor of makeFilter('GAUSSIAN', 1, radius) (size sz): w[i * sz + j] = g[i] * g[j] up to rounding
function gauss1D(sz, radius) {
  const K = kernelOf('GAUSSIAN'), fw = Math.trunc(2.0 * K.support * radius), adjust = fw > 0 ? (K.support * sz) / fw : 1.0;
  const g = new Float64Array(sz);
  let sum = 0;
  for (let i = 0; i < sz; i++) { const t = ((2.0 * i + 1.0) / sz - 1.0) * adjust; g[i] = Math.exp(-2.0 * t * t); sum += g[i]; }
  for (let i = 0; i < sz; i++) g[i] /= sum;
  return g;
}

// ShadowCalculator (accelerateShadows + calcShadows): per light the visibility of each cell, null for a light
// without a shadow map (its visibility is 1). Smooth shadows with exact: false (the renderers): only the cells with
// a normal N (the ones the image shades), with the Gaussian split into a row and a column pass (sums of weight x
// value and of weight, so the cells without a shadow value drop out as before; same result up to rounding)
export function computeShadows(f, R, N = null, exact = true) {
  const { W, H, ox, oy, oz } = R, n = W * H;
  const lv = lightView(f), lights = f.solidLights || [];
  const bias = f.solidShadowmapBias;
  const imgSize = Math.sqrt(W * W + H * H);
  let soften = f.solidShadowType === 'SMOOTH';
  let raw = f.solidShadowSmoothRadius; if (raw < EPS) raw = 0.0;
  let radius = fto(raw * 6.0 * imgSize / 1000.0); if (radius >= 128) radius = 128;
  let kernel = null;
  if (radius < 1.0) soften = false;
  else {
    const K = kernelOf('GAUSSIAN'), inv = 1.0 / radius * 1.0 * K.support, size = 2 * radius + 1;
    kernel = new Float64Array(size * size);
    for (let k = -radius; k <= radius; k++) {
      const kk = (k * inv) * (k * inv);
      for (let l = -radius; l <= radius; l++) kernel[(radius + k) * size + (radius + l)] = K.f(Math.sqrt(kk + (l * inv) * (l * inv)));
    }
  }
  const nL = lights.length;
  const lightVis = lights.map((L, i) => {
    const m = R.maps[i], a = lv[i].m;
    if (!m || !a) return null;
    // accelerateShadows: 1 where the cell is lit, 0 in shadow, ZMIN where it doesn't map
    const acc = new Float32Array(n).fill(ZMIN);
    for (let c = 0; c < n; c++) {
      const X = ox[c]; if (X === ZMIN) continue;
      const Y = oy[c]; if (Y === ZMIN) continue;
      const Z = oz[c]; if (Z === ZMIN) continue;
      const x = Math.trunc(m.xs * (X * a[0] + Y * a[1] + Z * a[2]) + m.xc + 0.5);
      const y = Math.trunc(m.ys * (X * a[3] + Y * a[4] + Z * a[5]) + m.yc + 0.5);
      if (x >= 0 && x < m.size && y >= 0 && y < m.size) {
        const lz = X * a[6] + Y * a[7] + Z * a[8];
        acc[c] = lz < m.z[x * m.size + y] - bias ? 0.0 : 1.0;
      }
    }
    return visOf(acc, L.shadowIntensity);
  });
  // light globes (Campfire): the cube map's nearest distance in the cell towards the cell's point. A cube cell is
  // 2d / S wide at the distance d, so the bias grows with the distance (points on a slanted surface in one cell
  // differ by about that much)
  const globes = f.solidGlobes || [];
  const globeVis = globes.map((G, gi) => {
    const m = R.maps[nL + gi];
    if (!m || !m.cube || !G.castShadows) return null;
    // slope-scaled: on a surface the light grazes, one cell spans a long stretch of it (by 1 / cos of the angle)
    const S = m.size, acc = new Float32Array(n).fill(ZMIN), kb = 2.5 * 2.0 / S;
    for (let c = 0; c < n; c++) {
      const X = ox[c]; if (X === ZMIN) continue;
      const Y = oy[c]; if (Y === ZMIN) continue;
      const Z = oz[c]; if (Z === ZMIN) continue;
      const dx = X - G.x, dy = Y - G.y, dz = Z - G.z;
      const k = cubeCell(dx, dy, dz, S);
      if (k < 0) continue;
      // the nearest point in the cell and its neighbours on the same face: a cell the render left without a point
      // of the occluder (its points are spread thin at first) doesn't let light through
      const row = 6 * S, py = Math.floor(k / row), fx = k - py * row, face = Math.floor(fx / S), px = fx - face * S;
      let near = ZMIN;
      for (let yy = py > 0 ? py - 1 : py; yy <= py + 1 && yy < S; yy++) for (let xx = px > 0 ? px - 1 : px; xx <= px + 1 && xx < S; xx++) {
        const z = m.z[yy * row + face * S + xx];
        if (z > near) near = z;
      }
      if (near === ZMIN) { acc[c] = 1.0; continue; }
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let slope = 1.0;
      if (N && N.nx[c] !== ZMIN) {
        const cosa = Math.abs(dx * N.nx[c] + dy * N.ny[c] + dz * N.nz[c]) / d;
        slope = 1.0 / Math.max(cosa, 0.1);
      }
      acc[c] = d > -near + bias + kb * d * slope ? 0.0 : 1.0;
    }
    return visOf(acc, G.shadowIntensity);
  });
  return [...lightVis, ...globeVis];

  // the visibility from the lit / shadowed cells: as they are (fast) or blurred on the image (smooth)
  function visOf(acc, intensity) {
    const shadowInt = 1.0 - clamp01(intensity);
    const vis = new Float32Array(n);
    if (!soften) {
      for (let c = 0; c < n; c++) vis[c] = clamp01((acc[c] > ZMIN ? acc[c] : 1.0) + shadowInt);
    } else if (!exact && N) {
      const dl = Math.trunc(radius / 8) + 1, K = kernelOf('GAUSSIAN'), inv = 1.0 / radius * 1.0 * K.support;
      const c0 = K.f(0) / Math.exp(0); // the kernel's constant factor: K.f(r) = c0 exp(-2 r²)
      const offs = [], g = [];
      for (let k = -radius; k <= radius; k += dl) { offs.push(k); g.push(Math.exp(-2.0 * (k * inv) * (k * inv))); }
      const no = offs.length;
      // rows: sums over x (k) of g * s and of g where the cell has a shadow value
      const hv = new Float32Array(n), hw = new Float32Array(n);
      for (let pY = 0; pY < H; pY++) for (let pX = 0; pX < W; pX++) {
        let sv = 0.0, sw = 0.0;
        for (let q = 0; q < no; q++) {
          const dx = pX + offs[q];
          if (dx < 0 || dx >= W) continue;
          const s = acc[pY * W + dx];
          if (s > ZMIN) { sw += g[q]; sv += s * g[q]; }
        }
        hv[pY * W + pX] = sv; hw[pY * W + pX] = sw;
      }
      for (let pY = 0; pY < H; pY++) for (let pX = 0; pX < W; pX++) {
        const c = pY * W + pX;
        if (N.nx[c] === ZMIN) { vis[c] = 1.0; continue; }
        let v = 0.0, total = 0.0;
        for (let q = 0; q < no; q++) {
          const dy = pY + offs[q];
          if (dy < 0 || dy >= H) continue;
          v += hv[dy * W + pX] * g[q]; total += hw[dy * W + pX] * g[q];
        }
        v = 1.0 + v * c0; total *= c0;
        if (total > EPS) v /= total;
        vis[c] = clamp01(v + shadowInt);
      }
    } else {
      const dl = Math.trunc(radius / 8) + 1, size = 2 * radius + 1;
      for (let pY = 0; pY < H; pY++) for (let pX = 0; pX < W; pX++) {
        let v = 1.0, total = 0.0;
        for (let k = -radius; k <= radius; k += dl) {
          const dx = pX + k;
          if (dx < 0 || dx >= W) continue;
          for (let l = -radius; l <= radius; l += dl) {
            const dy = pY + l;
            if (dy < 0 || dy >= H) continue;
            const s = acc[dy * W + dx];
            if (s > ZMIN) { const w = kernel[(k + radius) * size + (l + radius)]; total += w; v += s * w; }
          }
        }
        if (total > EPS) v /= total;
        vis[pY * W + pX] = clamp01(v + shadowInt);
      }
    }
    return vis;
  }
}

// LightDiffFuncPreset
const DIFF = { COSA: (c) => c, COSA_SQUARE: (c) => c * c, COSA_HALVE: (c) => c * 0.5 + 0.5, COSA_HALVE_SQUARE: (c) => { const t = c * 0.5 + 0.5; return t * t; } };
const morph = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return a + (b - a) * t; }; // FlameMorphService.morphValue
// SolidRenderSettings.getInterpolatedMaterial, flattened: { ambient, diffuse, phong, phongSize, pr, pg, pb, diff(c) }.
// Its morph sets diffuse from the reflection-map intensities (a JWildfire quirk, kept).
function materialAt(mats, idx) {
  if (idx < 0 || !mats.length) return null;
  const flat = (m) => ({ ambient: m.ambient, diffuse: m.diffuse, phong: m.phong, phongSize: m.phongSize, pr: m.phongRed, pg: m.phongGreen, pb: m.phongBlue, diff: DIFF[m.lightDiffFunc] || DIFF.COSA });
  const from = Math.trunc(idx);
  if (from >= mats.length) return flat(mats[mats.length - 1]);
  let to = from + 1; if (to >= mats.length) to = 0;
  const scl = idx - Math.trunc(idx);
  if (scl < 0.01) return flat(mats[from]);
  if (scl > 0.99) return flat(mats[to]);
  const A = mats[from], B = mats[to], fa = DIFF[A.lightDiffFunc] || DIFF.COSA, fb = DIFF[B.lightDiffFunc] || DIFF.COSA;
  return {
    ambient: morph(A.ambient, B.ambient, scl), diffuse: morph(A.reflMapIntensity, B.reflMapIntensity, scl), phong: morph(A.phong, B.phong, scl),
    phongSize: morph(A.phongSize, B.phongSize, scl), pr: morph(A.phongRed, B.phongRed, scl), pg: morph(A.phongGreen, B.phongGreen, scl), pb: morph(A.phongBlue, B.phongBlue, scl),
    diff: (c) => morph(fa(c), fb(c), scl),
  };
}

// LogDensityFilter.addSolidColors for one raster cell, without the filter weight: the lit colour (0..255 scale) in
// out[0..2]. Reflection maps aren't used: JWildfire names a picture on its user's disk.
export function shadeCell(f, c, R, N, ao, vis, lv, out) {
  const lights = f.solidLights || [];
  let avg = 1.0;
  if (vis) {
    avg = 0.0;
    for (let i = 0; i < lights.length; i++) avg += vis[i] ? vis[i][c] : 1.0;
    avg = lights.length ? avg / lights.length : 1.0;
  }
  const visOf = (i) => lights[i].castShadows && vis ? (vis[i] ? vis[i][c] : 1.0) : avg;
  const mat = materialAt(f.solidMaterials || [], R.mat[c]);
  let rr, gg, bb;
  if (!mat) {
    let v = 0.0;
    for (let i = 0; i < lights.length; i++) v += visOf(i);
    v = clamp01(v);
    rr = f.bgColor[0] / 255 * v; gg = f.bgColor[1] / 255 * v; bb = f.bgColor[2] / 255 * v;
  } else {
    const aoInt = limit(f.solidAoIntensity, 0.0, 4.0), withAO = !!f.solidAo, a = ao ? ao[c] : 0.0;
    const ambient = Math.max(0.0, withAO ? mat.ambient - a * aoInt : mat.ambient);
    const diffuse = Math.max(0.0, withAO ? mat.diffuse - a * aoInt * f.solidAoAffectDiffuse : mat.diffuse);
    const spec = mat.phong;
    const or = R.r[c] * f.balanceRed / 255, og = R.g[c] * f.balanceGreen / 255, ob = R.b[c] * f.balanceBlue / 255;
    rr = or * ambient * avg; gg = og * ambient * avg; bb = ob * ambient * avg;
    const nx = N.nx[c], ny = N.ny[c], nz = N.nz[c];
    for (let i = 0; i < lights.length; i++) {
      const L = lights[i], d = lv[i].dir, v = visOf(i);
      const cosa = d[0] * nx + d[1] * ny + d[2] * nz;
      if (cosa > EPS) {
        const s = v * mat.diff(cosa) * diffuse * L.intensity;
        rr += (L.red + or * ambient / 3.0) * s; gg += (L.green + og * ambient / 3.0) * s; bb += (L.blue + ob * ambient / 3.0) * s;
      }
      if (spec > EPS) {
        // reflect(lightDir, normal) . viewDir (0, 0, 1)
        const vr = d[2] - 2.0 * cosa * nz;
        if (vr < EPS) {
          const s = v * Math.pow(mat.diff(-vr), mat.phongSize) * spec * L.intensity;
          rr += mat.pr * s; gg += mat.pg * s; bb += mat.pb * s;
        }
      }
    }
    // light globes: as a light from the direction of the globe, fading with the distance (no shadows)
    const globes = f.solidGlobes;
    if (globes && globes.length) {
      const px = R.ox[c], py = R.oy[c], pz = R.oz[c];
      for (let i = 0; i < globes.length; i++) {
        const G = globes[i];
        // its shadow (computeShadows puts the globes' visibility after the lights')
        const gv = vis && vis[lights.length + i] ? vis[lights.length + i][c] : 1.0;
        if (!(gv > EPS)) continue;
        // (as a distant light's direction (lightView), the direction the light travels: from the globe to the point;
        // the normals point into the surface, away from the camera)
        let dx = px - G.x, dy = py - G.y, dz = pz - G.z;
        const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
        if (!(d > EPS)) continue;
        dx /= d; dy /= d; dz /= d;
        const reach = G.reach > EPS ? G.reach : EPS;
        const att = gv * G.intensity / (1 + d2 / (reach * reach));
        if (!(att > EPS)) continue;
        const cosa = dx * nx + dy * ny + dz * nz;
        if (cosa > EPS) {
          const s = mat.diff(cosa) * diffuse * att;
          rr += (G.red + or * ambient / 3.0) * s; gg += (G.green + og * ambient / 3.0) * s; bb += (G.blue + ob * ambient / 3.0) * s;
        }
        if (spec > EPS) {
          const vr = dz - 2.0 * cosa * nz;
          if (vr < EPS) {
            const s = Math.pow(mat.diff(-vr), mat.phongSize) * spec * att;
            rr += mat.pr * G.red * s; gg += mat.pg * G.green * s; bb += mat.pb * G.blue * s;
          }
        }
      }
    }
  }
  out[0] = rr * 255; out[1] = gg * 255; out[2] = bb * 255;
}

// the image: filter (the flame's primary kernel, as JWildfire uses for solid flames) and gamma (GammaCorrectionFilter's
// solid branch), then the solid depth of field (post DOF, with its bokeh) when the flame has DOF. final: false skips
// the post DOF (the progressive preview); it runs on the finished image.
// pre: { N, ao } already worked out for this raster (engine/solid-worker.js shares the AO out between workers)
export function solidImage(flame, R, view, out, final = true, pre = null) {
  const { os, borderWidth: bw, rasterW: W, rasterH: H, imageW, imageH } = view;
  const n = W * H;
  const N = pre && pre.N ? pre.N : computeNormals(R);
  const ao = !flame.solidAo ? null : pre && pre.ao ? pre.ao : computeAO(flame, R, N, false);
  const vis = withShadows(flame) ? computeShadows(flame, R, N, false) : null;
  const lv = lightView(flame);
  // lit colour per cell (only cells with a normal have one: readRasterPoint)
  const S = new Float32Array(n * 3), has = new Uint8Array(n), tmp = [0, 0, 0];
  for (let c = 0; c < n; c++) {
    if (N.nx[c] === ZMIN) continue;
    shadeCell(flame, c, R, N, ao, vis, lv, tmp);
    S[c * 3] = tmp[0]; S[c * 3 + 1] = tmp[1]; S[c * 3 + 2] = tmp[2]; has[c] = 1;
  }
  const withDOF = !!R.dof && Math.abs(flame.camDOF || 0) > EPS; // (a raster made without DOF has no distances)
  const dofAmount = withDOF ? flame.camDOF * Math.sqrt(W * W + H * H) / (1000.0 * os) : 0;
  const dofOut = withDOF ? new Float32Array(imageW * imageH) : null;
  const filt = makeFilter(flame.spatialFilterKernel, os, flame.spatialFilterRadius);
  const gamma = flame.gamma === 0.0 ? flame.gamma : 1.0 / flame.gamma;
  const alphaScale = 1.0 - Math.atan(3.0 * (flame.foregroundOpacity - 1.0)) / 1.25;
  const withAlpha = !!flame.bgTransparency, [bgR, bgG, bgB] = flame.bgColor;
  let modSat = flame.saturation - 1.0; if (modSat < -1.0) modSat = -1.0;
  out = out || new Uint8ClampedArray(imageW * imageH * 4);
  const os2 = os * os;
  for (let pY = 0; pY < imageH; pY++) for (let pX = 0; pX < imageW; pX++) {
    let sr = 0, sg = 0, sb = 0, inten = 0, dof = 0, any = false;
    if (!filt.empty) {
      const sz = filt.size, h = filt.half, w = filt.w;
      for (let i = 0; i < sz; i++) {
        const y = pY * os + i - h + bw;
        if (y < 0 || y >= H) continue;
        for (let j = 0; j < sz; j++) {
          const x = pX * os + j - h + bw;
          if (x < 0 || x >= W) continue;
          const c = y * W + x;
          if (!has[c]) continue;
          const f = w[i * sz + j] / os2;
          sr += S[c * 3] * f; sg += S[c * 3 + 1] * f; sb += S[c * 3 + 2] * f;
          if (withDOF) dof += f * Math.abs(R.dof[c] * dofAmount);
          inten += f; any = true;
        }
      }
    } else {
      let cnt = 0;
      for (let py = 0; py < os; py++) for (let px = 0; px < os; px++) {
        const x = pX * os + px + bw, y = pY * os + py + bw;
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        const c = y * W + x;
        if (!has[c]) continue;
        sr += S[c * 3]; sg += S[c * 3 + 1]; sb += S[c * 3 + 2];
        if (withDOF) dof += Math.abs(R.dof[c] * dofAmount);
        cnt++;
      }
      if (cnt > 0) { sr /= cnt; sg /= cnt; sb /= cnt; dof /= cnt; inten = cnt / os2; any = true; }
    }
    if (inten < 0) inten = 0;
    let r8, g8, b8, a8;
    if (any) {
      const alpha = Math.pow(inten, 1.0 + gamma);
      let ai = Math.trunc(alpha * 255 * alphaScale + 0.5);
      ai = ai < 0 ? 0 : ai > 255 ? 255 : ai;
      const inv = 255 - ai;
      r8 = Math.trunc(sr + 0.5) + ((inv * bgR) >> 8); g8 = Math.trunc(sg + 0.5) + ((inv * bgG) >> 8); b8 = Math.trunc(sb + 0.5) + ((inv * bgB) >> 8);
      a8 = withAlpha ? ai : 255;
    } else { r8 = bgR; g8 = bgG; b8 = bgB; a8 = withAlpha ? 0 : 255; }
    r8 = r8 < 0 ? 0 : r8 > 255 ? 255 : r8; g8 = g8 < 0 ? 0 : g8 > 255 ? 255 : g8; b8 = b8 < 0 ? 0 : b8 > 255 ? 255 : b8;
    if (modSat !== 0) { const c3 = modSaturationRGB(r8, g8, b8, modSat); r8 = c3[0]; g8 = c3[1]; b8 = c3[2]; }
    const o = (pY * imageW + pX) << 2;
    out[o] = r8; out[o + 1] = g8; out[o + 2] = b8; out[o + 3] = a8;
    if (dofOut) dofOut[pY * imageW + pX] = dof;
  }
  if (flame.solidGlobes && flame.solidGlobes.length) drawGlobes(flame, R, view, out);
  if (dofOut && final) postDOF(flame, out, dofOut, imageW, imageH);
  return out;
}

// a flame-space point on the raster, as the iterator plots a solid point (projectSolid): raster x, y and the
// depth the z-buffer keeps (larger = nearer), or null behind the camera
export function projectPoint(v, x, y, z) {
  const m = v.m;
  let cx = m[0] * x + m[3] * y + m[6] * z, cy = m[1] * x + m[4] * y + m[7] * z, cz = m[2] * x + m[5] * y + m[8] * z;
  cx += v.camPosX; cy += v.camPosY; cz += v.camPosZ;
  const zr = 1.0 - v.persp * cz + v.camPosZ;
  if (zr < EPS) return null;
  const px = cx / zr, py = cy / zr;
  return { fx: (px * v.cosa + py * v.sina + v.rcX) * v.bws, fy: (py * v.cosa - px * v.sina + v.rcY) * v.bhs, depth: cz * v.bws };
}
// the visible globes: a bright core of the globe's size and a glow around it, both hidden where a surface is nearer
// than the globe (added to the image, before the depth of field)
function drawGlobes(flame, R, v, out) {
  const { os, borderWidth: bw, rasterW: W, rasterH: H, imageW, imageH } = v;
  const m = v.m;
  for (const G of flame.solidGlobes) {
    if (!G.visible || !(G.size > 0) || !(G.intensity > 0)) continue;
    const c = projectPoint(v, G.x, G.y, G.z);
    if (!c) continue;
    // the radius on screen: a point one size along the camera's x axis
    const e = projectPoint(v, G.x + G.size * m[0], G.y + G.size * m[3], G.z + G.size * m[6]);
    if (!e) continue;
    const ix = (c.fx - bw) / os, iy = (c.fy - bw) / os;
    const rp = Math.max(0.75, Math.hypot(e.fx - c.fx, e.fy - c.fy) / os);
    const glow = Math.max(0, G.glow) * Math.min(4, G.intensity);
    // the glow falls as (r / d)², to under a level at rp * sqrt(255 * glow), and is faded smoothly to nothing at
    // that distance (a window (1 - (d / reach)²)²), so it ends without an edge; at most 3/4 of the image's size out
    const reach = Math.max(rp + 1, Math.min(0.75 * Math.max(imageW, imageH), rp * (1 + Math.sqrt(255 * glow))));
    const reach2 = reach * reach;
    const x0 = Math.max(0, Math.floor(ix - reach)), x1 = Math.min(imageW - 1, Math.ceil(ix + reach));
    const y0 = Math.max(0, Math.floor(iy - reach)), y1 = Math.min(imageH - 1, Math.ceil(iy + reach));
    const cr = Math.min(1, G.red), cg = Math.min(1, G.green), cb = Math.min(1, G.blue);
    // the core: the light's colour washed towards white, as a bright source looks
    const kr = 255 * (0.45 + 0.55 * cr), kg = 255 * (0.45 + 0.55 * cg), kb = 255 * (0.45 + 0.55 * cb);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      // a surface nearer than the globe hides it
      const rx = Math.min(W - 1, Math.max(0, Math.trunc(x * os + bw + os / 2))), ry = Math.min(H - 1, Math.max(0, Math.trunc(y * os + bw + os / 2)));
      if (R.z[ry * W + rx] > c.depth) continue;
      const d = Math.hypot(x + 0.5 - ix, y + 0.5 - iy);
      const core = Math.min(1, Math.max(0, rp + 0.5 - d)); // the disc, its edge smoothed over a pixel
      if (d >= reach) continue;
      const wnd = 1 - d * d / reach2;
      const halo = (d > rp ? glow * (rp * rp) / (d * d) * 0.5 : glow * 0.5) * wnd * wnd;
      const o = (y * imageW + x) << 2;
      out[o] = Math.min(255, out[o] + core * kr + (1 - core) * halo * 255 * cr);
      out[o + 1] = Math.min(255, out[o + 1] + core * kg + (1 - core) * halo * 255 * cg);
      out[o + 2] = Math.min(255, out[o + 2] + core * kb + (1 - core) * halo * 255 * cb);
      if (out[o + 3] < 255) out[o + 3] = Math.max(out[o + 3], Math.round(255 * Math.min(1, core + halo)));
    }
  }
}

// the surface point under a raster position (the nearest cell with a point, within a few cells): its flame-space
// position and its normal turned towards the camera, or null (placing a light globe by tapping the image)
export function pickSurface(R, v, rx, ry, radius = 6) {
  const W = R.W, H = R.H;
  const x0 = Math.round(rx), y0 = Math.round(ry);
  let best = -1, bd = Infinity;
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const x = x0 + dx, y = y0 + dy;
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const c = y * W + x;
    if (!(R.oz[c] > ZMIN)) continue;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = c; }
  }
  if (best < 0) return null;
  const x = best % W, y = (best - x) / W;
  // the normal there, as computeNormals works it out
  const { ox, oy, oz } = R;
  const xb = ox[best], yb = oy[best], zb = oz[best];
  let nx = 0, ny = 0, nz = 0, samples = 0;
  for (let k = 0; k < 16 && samples < 8; k++) {
    const P = PAIRS[k], axp = x + P[0], ayp = y + P[1], bxp = x + P[2], byp = y + P[3];
    if (axp < 0 || axp >= W || ayp < 0 || ayp >= H || bxp < 0 || bxp >= W || byp < 0 || byp >= H) continue;
    const a = ayp * W + axp, b = byp * W + bxp;
    if (!(oz[a] > ZMIN) || !(oz[b] > ZMIN)) continue;
    const ax = xb - ox[a], ay = yb - oy[a], az = zb - oz[a], bx = xb - ox[b], by = yb - oy[b], bz = zb - oz[b];
    nx += ay * bz - az * by; ny += az * bx - ax * bz; nz += ax * by - ay * bx; samples++;
  }
  const r = Math.hypot(nx, ny, nz);
  if (r > EPS) { nx /= r; ny /= r; nz /= r; } else { nx = 0; ny = 0; nz = 0; }
  // towards the camera: along the normal the camera depth grows
  const m = v.m;
  if (m[2] * nx + m[5] * ny + m[8] * nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  if (r <= EPS) { nx = m[2]; ny = m[5]; nz = m[8]; }
  return { p: [xb, yb, zb], n: [nx, ny, nz] };
}

// render/postdof: each pixel spread over a disc as wide as its DOF distance (Tools.FTOI(dist * 10), at least 2),
// with now and then a brightened, wider one (the bokeh: post_bokeh_*). One calculator, row by row. JWildfire
// collects each disc's cells in a list; here two passes over the disc do the same without the list. exact: the
// kernel itself at every cell (the check against JWildfire); otherwise a fine table of it (16384 steps), which
// is many times faster and differs by well under one colour level.
const lutCache = new Map();
function kernelTable(name) {
  let t = lutCache.get(name);
  if (t) return t;
  const K = kernelOf(name), max = 12 * K.support, steps = 16384, tab = new Float64Array(steps + 2);
  for (let i = 0; i <= steps + 1; i++) { const v = K.f(i * max / steps); tab[i] = Number.isFinite(v) ? v : 0; }
  t = (r) => {
    if (!(r >= 0)) return K.f(r);
    const u = r * steps / max;
    if (u >= steps) return K.f(r);
    const i = Math.trunc(u), fr = u - i;
    return tab[i] + (tab[i + 1] - tab[i]) * fr;
  };
  lutCache.set(name, t);
  return t;
}
// the distance from which a kernel is zero for good (Infinity if it never is): scanned finely, then kept only if
// the kernel is zero all the way out to 12 x its support
const zeroCache = new Map();
function kernelZero(name) {
  if (zeroCache.has(name)) return zeroCache.get(name);
  const K = kernelOf(name), max = 12 * K.support, steps = 200000;
  let last = -1;
  for (let i = 0; i <= steps; i++) { const v = K.f(i * max / steps); if (Number.isFinite(v) && v > EPS) last = i; }
  // a margin of a few scan steps, so that every cell with a weight above EPS is still evaluated
  const z = last < 0 ? 0 : last >= steps - 2 ? Infinity : (last + 3) * max / steps;
  zeroCache.set(name, z);
  return z;
}
export function postDOF(f, img, dofDist, w, h, exact = false) {
  const imgSize = Math.sqrt(w * w + h * h);
  const K = kernelOf(f.postBokehFilterKernel), support = K.support, coef = exact ? K.f : kernelTable(f.postBokehFilterKernel);
  const bokehIntensity = f.postBokehIntensity * 1000.0 / imgSize, bright = f.postBokehBrightness, bsize = f.postBokehSize, act = f.postBokehActivation;
  const rnd = new Marsaglia();
  const rB = new Float32Array(w * h), gB = new Float32Array(w * h), bB = new Float32Array(w * h);
  const add = (x, y, r, g, b, s) => { if (x >= 0 && x < w && y >= 0 && y < h) { const c = y * w + x; rB[c] = Math.fround(rB[c] + Math.fround(r * s)); gB[c] = Math.fround(gB[c] + Math.fround(g * s)); bB[c] = Math.fround(bB[c] + Math.fround(b * s)); } };
  const maxSteps = Math.trunc(imgSize);
  let wbuf = new Float64Array(65536), xbuf = new Int32Array(65536), ybuf = new Int32Array(65536);
  const zeroR = kernelZero(f.postBokehFilterKernel), zeroR2 = zeroR * zeroR;
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    const o = (i * w + j) << 2;
    let r = img[o], g = img[o + 1], b = img[o + 2];
    if (!(r > 0 || g > 0 || b > 0)) continue;
    const dd = Math.fround(dofDist[i * w + j]);
    const plain = Math.abs(dd) * 10.0;
    let radius = fto(Math.abs(dd) * 10.0);
    if (radius < 2.0) radius = 2.0;
    if (rnd.random() > 1.0 - bokehIntensity && (r * 0.2990 / 255.0 + g * 0.5880 / 255.0 + b * 0.1130 / 255.0) >= act) {
      const it = (rnd.random() + 1.0) / 5.0;
      r = fto(r * it * radius * radius * bright); g = fto(g * it * radius * radius * bright); b = fto(b * it * radius * radius * bright);
      radius *= bsize * (1.0 + rnd.random() * bsize);
    } else radius *= 1.0 + (0.5 - rnd.random()) * 0.1;
    const inv = 1.0 / plain * 1.0 * support;
    let step = radius < 2.0 ? 0.0625 : radius < 3.0 ? 0.125 : radius < 4.0 ? 0.25 : radius < 5.0 ? 0.375 : radius < 6.0 ? 0.5 : radius < 7.0 ? 0.625 : radius < 8.0 ? 0.75 : radius < 9.0 ? 0.875 : 1.0;
    step *= 0.5;
    if (radius / step > maxSteps) step = radius / maxSteps;
    // the kernel's weights over the disc, in JWildfire's loop order (the same cells); a kernel that is zero beyond
    // some distance (zeroR, e.g. sinepow) skips the corners it would only evaluate to zero
    let n = 0, sum = 0.0;
    for (let di = -radius; di < radius + EPS; di += step) {
      const isq = (di * inv) * (di * inv);
      if (isq >= zeroR2) continue;
      const tx = fto(j + di);
      for (let dj = -radius; dj < radius + EPS; dj += step) {
        const jsq = (dj * inv) * (dj * inv);
        if (isq + jsq >= zeroR2) continue;
        const wgt = coef(Math.sqrt(isq + jsq));
        if (wgt > EPS) {
          if (n >= wbuf.length) { const nw = new Float64Array(wbuf.length * 2); nw.set(wbuf); wbuf = nw; const nx = new Int32Array(xbuf.length * 2); nx.set(xbuf); xbuf = nx; const ny = new Int32Array(ybuf.length * 2); ny.set(ybuf); ybuf = ny; }
          wbuf[n] = wgt; xbuf[n] = tx; ybuf[n] = fto(i + dj); n++; sum += wgt;
        }
      }
    }
    if (!n) { add(j, i, r, g, b, 1.0); continue; }
    for (let k = 0; k < n; k++) add(xbuf[k], ybuf[k], r, g, b, wbuf[k] / sum);
  }
  const rc = (v) => { const t = Math.trunc(v + 0.5); return t < 0 ? 0 : t > 255 ? 255 : t; };
  for (let c = 0; c < w * h; c++) { img[c * 4] = rc(rB[c]); img[c * 4 + 1] = rc(gB[c]); img[c * 4 + 2] = rc(bB[c]); }
}

// GammaCorrectionFilter.applyModSaturation (HSLRGBConverter round trip), as tonemap.js
function modSaturationRGB(r8, g8, b8, ms) {
  const lim = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const roundColor = (c) => { const r = Math.trunc(c + 0.5); return r < 0 ? 0 : r > 255 ? 255 : r; };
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
  let hh = lim(hue); const s = lim(sat + ms), l = lim(lum);
  const v = l <= 0.5 ? l * (1.0 + s) : l + s - l * s;
  if (v <= 0) return [0, 0, 0];
  hh *= 6.0; if (hh < 0) hh = 0; else if (hh > 6) hh = 6;
  const y = l + l - v, hi = Math.trunc(hh), x = y + (v - y) * (hh - hi), z = v - (v - y) * (hh - hi);
  let R, G, B;
  switch (hi) {
    case 0: R = v; G = x; B = y; break; case 1: R = z; G = v; B = y; break; case 2: R = y; G = v; B = x; break;
    case 3: R = y; G = z; B = v; break; case 4: R = x; G = y; B = v; break; case 5: R = v; G = y; B = z; break;
    default: R = v; G = x; B = y;
  }
  return [roundColor(R * 255), roundColor(G * 255), roundColor(B * 255)];
}
