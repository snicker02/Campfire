// images.js — the image variations' pictures (colormap_wf, displacemap_wf, post_bumpmap_wf, kaleidoimg, plane_wf, ...).
//
// JWildfire keeps an image a flame uses in the flame file: the variation's "inlined_image" resource holds the file's
// bytes (hex, like every resource), and its "image_filename" resource a path on the author's disk (only for flames
// that don't inline the image). Campfire keeps the hex text in the model (v.res) and hands the variation the bytes;
// the variation finds the decoded picture in RessourceManager (tools/jwf_more/stub/.../RessourceManager.java,
// translated into morevars.js) under the bytes' Java hash code, as JWildfire's does. Decoding is asynchronous in a
// browser, so a flame's images are decoded ahead of the render (ensureFlameImages) and every render worker gets
// them with the flame (imagePayload / registerImages). A variation whose image isn't there uses its default picture
// (JWildfire's red / yellow / cyan / blue gradient), as JWildfire does when a file is missing.
import { EXTRA_CLASSES as MORE } from './morevars.js';
import { dofVariation } from '../dofshapes.js';
// the mesh variations' texts go the same way (OBJ files, JWildfire's primitives: engine/variations/meshes.js)
import { flameUsesMeshes, ensureFlameMeshes, meshPayload, registerMeshes } from './meshes.js';

// in node (tests, tools/jwf_more): files and inflate, to read the bundled pictures synchronously
const NODE = typeof process !== 'undefined' && !!(process.versions && process.versions.node) && typeof window === 'undefined' && typeof self === 'undefined';
const nodeLib = NODE ? { fs: await import('node:fs'), zlib: await import('node:zlib') } : null;

// the resource types (VariationFunc.getRessourceType) that carry a picture's bytes / a file name
export const IMAGE_RES = 'IMAGE_FILE', IMAGE_NAME_RES = 'IMAGE_FILENAME';

export function resType(inst, rn) {
  try { return inst && typeof inst.getRessourceType === 'function' ? String(inst.getRessourceType(rn)) : 'BYTEARRAY'; } catch (e) { return 'BYTEARRAY'; }
}
export function isImageRes(inst, rn) { return resType(inst, rn) === IMAGE_RES; }

// hex text <-> Java bytes (Int8Array)
export function hexToBytes(hex) {
  hex = String(hex || '').replace(/\s+/g, '');
  const n = hex.length >> 1, b = new Int8Array(n);
  for (let i = 0; i < n; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16) << 24 >> 24;
  return b;
}
export function bytesToHex(b) {
  let s = '';
  for (let i = 0; i < b.length; i++) s += ((b[i] & 255) < 16 ? '0' : '') + (b[i] & 255).toString(16).toUpperCase();
  return s;
}
// java.util.Arrays.hashCode(byte[]): RessourceManager.calcHashCode's key
export function javaBytesHash(b) {
  let h = 1;
  for (let i = 0; i < b.length; i++) h = (Math.imul(31, h) + b[i]) | 0;
  return h;
}

// decoded pictures by hash: { w, h, px: Int32Array of ARGB }
const decoded = new Map();
const pending = new Map();
const failed = new Set();
let hexCache = new Map(); // hex text -> { hash, bytes } (the same text is hashed once)
function bytesOf(hex) {
  let e = hexCache.get(hex);
  if (!e) {
    const bytes = hexToBytes(hex);
    e = { hash: javaBytesHash(bytes), bytes };
    if (hexCache.size > 16) hexCache = new Map();
    hexCache.set(hex, e);
  }
  return e;
}
// the value a variation's setRessource gets for a model resource (bytes for a picture, the text otherwise)
export function resourceValue(inst, rn, value) {
  if (value !== null && value !== undefined && isImageRes(inst, rn)) return value ? bytesOf(String(value)).bytes : null;
  return value;
}
// the model's text for an instance's resource value (getRessourceValues)
export function resourceText(inst, rn, value) {
  if (value === null || value === undefined) return value;
  if (ArrayBuffer.isView(value) || Array.isArray(value)) return isImageRes(inst, rn) ? bytesToHex(value) : new TextDecoder().decode(Uint8Array.from(value, x => x & 255));
  return String(value);
}

// the picture resources of a flame: [{ hash, hex }]
export function flameImages(flame) {
  const out = new Map();
  const visit = (v) => {
    if (!v || !v.res) return;
    for (const [rn, val] of Object.entries(v.res)) {
      if (rn !== 'inlined_image' || !val || typeof val !== 'string') continue;
      const { hash } = bytesOf(val);
      out.set(hash, val);
    }
  };
  for (const L of flame.layers || []) for (const xf of [...(L.xforms || []), ...(L.finalXForms || [])]) for (const v of xf.variations || []) visit(v);
  return [...out].map(([hash, hex]) => ({ hash, hex }));
}

function simpleImage(img) {
  const si = new MORE.SimpleImage();
  si.imageWidth = img.w; si.imageHeight = img.h; si.pixels = img.px; si.opaque = true;
  return si;
}
function register(hash, img) {
  if (MORE.RessourceManager && MORE.SimpleImage) MORE.RessourceManager.addImageByHash(hash, simpleImage(img));
}
// pictures known by a file name (plane_wf's colormap_filename / displ_map_filename, a JWildfire flame's
// image_filename): only for this session, as the flame keeps just the name
const named = new Map();
function registerNamed(name, img) {
  if (MORE.RessourceManager && MORE.SimpleImage) MORE.RessourceManager.addImage(name, simpleImage(img));
}
export async function loadNamedImage(name, file) {
  const img = await decodeBytes(new Int8Array(await file.arrayBuffer()));
  named.set(name, img); registerNamed(name, img);
  return { w: img.w, h: img.h };
}
export function namedImageInfo(name) { const img = name && named.get(name); return img ? { w: img.w, h: img.h } : null; }
function flameNames(flame) {
  const out = new Set();
  for (const L of flame.layers || []) for (const xf of [...(L.xforms || []), ...(L.finalXForms || [])]) for (const v of xf.variations || []) for (const val of Object.values(v.res || {})) if (typeof val === 'string' && named.has(val)) out.add(val);
  return out;
}
// a decoded picture from its file bytes (browser: createImageBitmap); opaque, as JWildfire's ImageReader.loadImage
async function decodeBytes(bytes) {
  if (typeof createImageBitmap !== 'function') throw new Error('no image decoder here');
  const bmp = await createImageBitmap(new Blob([Uint8Array.from(bytes, x => x & 255)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const w = bmp.width, h = bmp.height;
  const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = cv.getContext('2d');
  g.drawImage(bmp, 0, 0);
  if (bmp.close) bmp.close();
  const d = g.getImageData(0, 0, w, h).data, px = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) px[i] = (0xff << 24) | (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
  return { w, h, px };
}
export function imageInfo(hex) {
  if (!hex) return null;
  const { hash } = bytesOf(hex);
  const img = decoded.get(hash);
  return img ? { w: img.w, h: img.h, hash } : failed.has(hash) ? { error: true, hash } : { hash };
}
// decode what the flame needs and isn't decoded yet; resolves true when something new arrived (render again)
export async function ensureFlameImages(flame) {
  const meshes = await ensureFlameMeshes(flame).catch(() => false);
  const fromJwf = (await ensureBundled(flame).catch(() => false)) || meshes;
  const want = flameImages(flame).filter(e => !decoded.has(e.hash) && !failed.has(e.hash));
  if (!want.length) return fromJwf;
  let any = false;
  await Promise.all(want.map(async ({ hash, hex }) => {
    if (!pending.has(hash)) pending.set(hash, decodeBytes(bytesOf(hex).bytes).then(img => { decoded.set(hash, img); register(hash, img); return true; }, () => { failed.add(hash); return false; }).finally(() => pending.delete(hash)));
    if (await pending.get(hash)) any = true;
  }));
  return any || fromJwf;
}
// what a render worker needs: the flame's decoded pictures
export function imagePayload(flame) {
  const out = [];
  for (const { hash } of flameImages(flame)) { const img = decoded.get(hash); if (img) out.push({ hash, w: img.w, h: img.h, px: img.px }); }
  for (const name of flameNames(flame)) { const img = named.get(name); out.push({ name, w: img.w, h: img.h, px: img.px }); }
  // JWildfire's own pictures loaded so far (the workers keep what they've had)
  for (const [key, img] of bundled) out.push({ bundled: key, w: img.w, h: img.h, px: img.px });
  // the user's OBJ files the flame names (JWildfire's own meshes the workers fetch themselves)
  for (const m of meshPayload(flame)) out.push({ mesh: m.name, text: m.text });
  return out;
}
export function registerImages(list) {
  let fresh = false;
  registerMeshes((list || []).filter(e => e.mesh !== undefined).map(e => ({ name: e.mesh, text: e.text })));
  for (const e of list || []) {
    if (e.mesh !== undefined) continue;
    const img = { w: e.w, h: e.h, px: e.px };
    if (e.bundled !== undefined) { if (!bundled.has(e.bundled)) { registerBundled(e.bundled, img); fresh = true; } continue; }
    if (e.name !== undefined) { if (named.get(e.name) !== img) { named.set(e.name, img); registerNamed(e.name, img); } continue; }
    if (decoded.has(e.hash)) continue;
    decoded.set(e.hash, img); register(e.hash, img);
  }
  if (fresh) dropCaches();
}
// a picture file the user picked: its bytes as the model's hex text
export async function fileToHex(file) {
  return bytesToHex(new Int8Array(await file.arrayBuffer()));
}

// ------------------------------------------------------------------ pictures that ship with JWildfire
// wangtiles' tile icons and the brush-stroke variations' brushes come from JWildfire's class path; Campfire has them
// in assets/jwildfire (tools/jwf_more/BundleAssets.java: the icons of a set in one strip, the brushes as lossless
// PNGs). The translated variations ask RessourceManager.getBundledImage for "org/jwildfire/..." paths. In the browser
// a flame's pictures are found by running its variations' init once here (the paths they ask for and don't get),
// then fetched, decoded and handed to the render workers with the flame; in node they're read on the spot.
const ASSETS = new URL('../../assets/jwildfire/', import.meta.url);
const bundled = new Map();   // key -> { w, h, px }
const missing = new Set(), badBundled = new Set();
const ICON_RE = /^org\/jwildfire\/icons\/([^/]+\/[^/]+)\/([^/]+)\.gif$/, BRUSH_RE = /^org\/jwildfire\/create\/tina\/variation\/brush\/(brush\d+\.png)$/;
const bundleKey = (p) => { const i = String(p).indexOf('org/jwildfire/'); return i >= 0 ? String(p).slice(i) : String(p); };
function registerBundled(key, img) {
  bundled.set(key, img);
  if (MORE.RessourceManager && MORE.SimpleImage) MORE.RessourceManager.addImage(key, simpleImage(img));
}
// what the variations cached from pictures that weren't there yet (wangtiles' tiling, the brush points) goes
let generation = 0;
function dropCaches() { generation++; try { MORE.RessourceManager.clearRessources(''); } catch (e) { } }
// changes whenever pictures arrive (the GPU's brush tables, engine/gpu/gputables.js, are kept per generation)
export function imageGeneration() { return generation; }
// an 8-bit, non-interlaced grey or RGB PNG (what BundleAssets writes), for node
function pngDecode(buf) {
  let i = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (i < buf.length) {
    const n = buf.readUInt32BE(i), t = buf.toString('latin1', i + 4, i + 8);
    if (t === 'IHDR') { w = buf.readUInt32BE(i + 8); h = buf.readUInt32BE(i + 12); ct = buf[i + 17]; if (buf[i + 16] !== 8 || buf[i + 20] !== 0 || (ct !== 0 && ct !== 2)) throw new Error('unsupported PNG'); }
    else if (t === 'IDAT') idat.push(buf.subarray(i + 8, i + 8 + n));
    i += 12 + n;
  }
  const raw = nodeLib.zlib.inflateSync(Buffer.concat(idat)), bpp = ct === 2 ? 3 : 1, stride = w * bpp;
  const cur = new Uint8Array(stride), prev = new Uint8Array(stride), px = new Int32Array(w * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
    for (let x = 0; x < w; x++) px[y * w + x] = bpp === 3 ? (0xff << 24) | (cur[x * 3] << 16) | (cur[x * 3 + 1] << 8) | cur[x * 3 + 2] : (0xff << 24) | (cur[x] * 0x10101);
    prev.set(cur);
  }
  return { w, h, px };
}
let iconIndex = null;
function setTiles(set, names, strip) {
  names.forEach((nm, k) => {
    const px = new Int32Array(32 * 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) px[y * 32 + x] = strip.px[y * strip.w + 32 * k + x];
    registerBundled(`org/jwildfire/icons/${set}/${nm}.gif`, { w: 32, h: 32, px });
  });
}
function loadBundledSync(key) {
  const file = (rel) => nodeLib.fs.readFileSync(new URL(rel, ASSETS));
  let m;
  if ((m = BRUSH_RE.exec(key))) { try { registerBundled(key, pngDecode(file('brush/' + m[1]))); } catch (e) { } }
  else if ((m = ICON_RE.exec(key))) {
    if (!iconIndex) iconIndex = JSON.parse(file('icons.json').toString('utf8'));
    if (iconIndex[m[1]]) setTiles(m[1], iconIndex[m[1]], pngDecode(file('icons/' + m[1] + '.png')));
  }
}
async function loadBundledAsync(key) {
  const get = async (rel) => { const r = await fetch(new URL(rel, ASSETS)); if (!r.ok) throw new Error(rel); return r; };
  let m;
  if ((m = BRUSH_RE.exec(key))) registerBundled(key, await decodeBytes(new Int8Array(await (await get('brush/' + m[1])).arrayBuffer())));
  else if ((m = ICON_RE.exec(key))) {
    if (!iconIndex) iconIndex = await (await get('icons.json')).json();
    if (iconIndex[m[1]]) setTiles(m[1], iconIndex[m[1]], await decodeBytes(new Int8Array(await (await get('icons/' + m[1] + '.png')).arrayBuffer())));
  }
}
// RessourceManager.getBundledImage: note (browser) or load (node) a picture that isn't there yet. M: the translated
// classes (morevars.js; tools/jwf_more/casecheck.mjs hooks the module it checks the same way)
export function hookBundled(M) {
  const R = M && M.RessourceManager;
  if (!R || !R.getBundledImage || R.getBundledImage.campfireHook) return;
  const orig = R.getBundledImage;
  R.getBundledImage = function (p) {
    const key = bundleKey(p);
    if (!bundled.has(key)) { if (nodeLib) loadBundledSync(key); else missing.add(key); }
    if (M !== MORE && bundled.has(key) && M.SimpleImage) {
      const img = bundled.get(key), si = new M.SimpleImage();
      si.imageWidth = img.w; si.imageHeight = img.h; si.pixels = img.px; si.opaque = true;
      if (!R.hasImage(key)) R.addImage(key, si);
    }
    return orig.call(this, p);
  };
  R.getBundledImage.campfireHook = true;
}
hookBundled(MORE);
// the variations that read JWildfire's own pictures
const BUNDLED_VARS = new Set(['wangtiles', 'brush_stroke_wf', 'post_brush_stroke_wf']);
async function ensureBundled(flame) {
  const vars = [];
  for (const L of flame.layers || []) for (const xf of [...(L.xforms || []), ...(L.finalXForms || [])]) for (const v of xf.variations || []) if (BUNDLED_VARS.has(v.name)) vars.push([v, L]);
  const dv = dofVariation(flame);
  if (dv && BUNDLED_VARS.has(dv.name)) vars.push([dv, { palette: [] }]);
  if (!vars.length) return false;
  const { createVariation, applyResources } = await import('./registry.js');
  missing.clear();
  const ctx = { random: (n) => n === undefined ? Math.random() : Math.trunc(Math.random() * n), isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
  for (const [v, L] of vars) {
    const f = createVariation(v.name);
    if (!f) continue;
    try {
      applyResources(f, v.res);
      for (let k = 0; k < 2; k++) for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
      const layer = { getPalette: () => L.palette || [] };
      f.initOnce(ctx, layer, { getOwner: () => layer }, v.amount);
    } catch (e) { }
  }
  const want = [...missing].filter(k => !bundled.has(k) && !badBundled.has(k));
  missing.clear();
  if (!want.length) return false;
  await Promise.all(want.map(k => loadBundledAsync(k).then(() => { if (!bundled.has(k)) badBundled.add(k); }, () => { badBundled.add(k); })));
  dropCaches();
  // another pass: a tiling asks for its next icons only once the first ones are there
  return (await ensureBundled(flame)) || true;
}

// does the flame have pictures to decode or fetch before it renders?
export function flameUsesImages(flame) {
  if (flameUsesMeshes(flame)) return true;
  const dv = dofVariation(flame); // the DOF brush-stroke shape draws JWildfire's brushes too
  if (dv && BUNDLED_VARS.has(dv.name)) return true;
  for (const L of flame.layers || []) for (const xf of [...(L.xforms || []), ...(L.finalXForms || [])]) for (const v of xf.variations || []) {
    if (BUNDLED_VARS.has(v.name)) return true;
    for (const [rn, val] of Object.entries(v.res || {})) if (val && typeof val === 'string' && (rn === 'inlined_image' || named.has(val))) return true;
  }
  return false;
}
