// quadcf.js — quad_cf, Campfire's take on Brad Stefanov's quad (with Andreas Maschke and Rick Sidwell): the plane is
// split into four quadrants, each with its own split point, and a point in a quadrant goes through that quadrant's
// variation. quad has a fixed menu of sub-variations; here each quadrant holds any variation Campfire has, with its
// own parameters.
//
// Quadrants (as quad; y grows downwards on the screen):
//   ul  x < ul_shiftx and y < ul_shifty   (upper left)     ur  x > ur_shiftx and y < ur_shifty   (upper right)
//   ll  x < ll_shiftx and y > ll_shifty   (lower left)     lr  x > lr_shiftx and y > lr_shifty   (lower right)
// The split points can differ, so quadrants may overlap (their outputs are averaged) or leave gaps (where the point
// passes through as linear).
// mode 0: amount * (average of the quadrant outputs)       (quad's mode 0)
// mode 1: x += amount / (avg y), y += amount / (avg x)     (quad's mode 1; in a gap: amount / y, amount / x)
// Each quadrant's variation runs at <q>_amount; quad_cf's own amount scales the result once (quad multiplied by its
// amount twice).
//
// Colour, per quadrant (after its variation, which may set the colour itself): the point's palette index moves
// <q>_colorblend of the way (0 = off, 1 = all the way) to <q>_color + <q>_gradient * (distance from the quadrant's
// split point), wrapped into 0..1 when <q>_gradient isn't 0. Overlapping quadrants apply theirs in turn (ul ur ll lr).
//
// The four variations are text resources (<q>_variation, JSON {"name", "params", "res"}), so flame files keep them
// (hex-encoded like JWildfire's formula resources).
import { resourceValue } from './images.js';
import { VariationFunc, XYZPoint } from './varbase.js';

export const QUADS = ['ul', 'ur', 'll', 'lr'];
export const QUAD_LABELS = { ul: 'Upper left', ur: 'Upper right', ll: 'Lower left', lr: 'Lower right' };
export const QUAD_DEFAULTS = { ul: 'linear', ur: 'linear', ll: 'spherical', lr: 'spherical' };
export const QUAD_NAME = 'quad_cf';

// the quadrant test (the same in the GPU code, glslgen.js)
export function inQuad(q, x, y, sx, sy) {
  if (q === 'ul') return x < sx && y < sy;
  if (q === 'ur') return x > sx && y < sy;
  if (q === 'll') return x < sx && y > sy;
  return x > sx && y > sy;
}

// a quadrant's variation from its resource text; a missing or unreadable one is the quadrant's default
export function parseSub(text, q) {
  try {
    const o = JSON.parse(text);
    if (o && typeof o.name === 'string' && o.name) return { name: o.name, params: o.params && typeof o.params === 'object' ? o.params : {}, res: o.res && typeof o.res === 'object' ? o.res : null };
  } catch (e) { }
  return { name: QUAD_DEFAULTS[q] || 'linear', params: {}, res: null };
}
export function subText(sub) {
  const o = { name: sub.name, params: sub.params || {} };
  if (sub.res) o.res = sub.res;
  return JSON.stringify(o);
}

// registry.js hands in createVariation (it imports this module, so no import back)
let factory = null;
export function setQuadFactory(f) { factory = f; }

export const QUAD_COLOR_DEFAULTS = { ul: 0.0, ur: 0.25, ll: 0.5, lr: 0.75 };
// the colour parameters come after the others (the GPU packing reads amount / shiftx / shifty at fixed places)
const PNAMES = ['mode', ...QUADS.flatMap(q => [q + '_amount', q + '_shiftx', q + '_shifty']), ...QUADS.flatMap(q => [q + '_color', q + '_colorblend', q + '_gradient'])];

// a quadrant's colour target for a point at (x, y) (the same in glslgen.js)
export function quadColorTarget(col, grad, x, y, sx, sy) {
  if (grad === 0) return col;
  const t = col + grad * Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy));
  return t - Math.floor(t);
}

export class QuadCFFunc extends VariationFunc {
  constructor() {
    super();
    this.mode = 0;
    for (const q of QUADS) {
      this[q + '_amount'] = 1.0; this[q + '_shiftx'] = 0.0; this[q + '_shifty'] = 0.0;
      this[q + '_color'] = QUAD_COLOR_DEFAULTS[q]; this[q + '_colorblend'] = 0.0; this[q + '_gradient'] = 0.0;
    }
    this.res = {};
    for (const q of QUADS) this.res[q + '_variation'] = subText({ name: QUAD_DEFAULTS[q], params: {} });
    this.kids = null;
    this.tmp = new XYZPoint();
  }
  getName() { return QUAD_NAME; }
  getParameterNames() { return PNAMES.slice(); }
  getParameterValues() { return PNAMES.map(n => this[n]); }
  setParameter(name, value) {
    if (name === 'mode') this.mode = Math.max(0, Math.min(1, Math.round(value)));
    else if (PNAMES.includes(name)) this[name] = value;
  }
  getRessourceNames() { return QUADS.map(q => q + '_variation'); }
  getRessourceValues() { return QUADS.map(q => this.res[q + '_variation']); }
  setRessource(name, value) { if (this.getRessourceNames().includes(name)) this.res[name] = String(value); }
  // the quadrants' variations as {name, params, res}
  subs() { return QUADS.map(q => ({ q, ...parseSub(this.res[q + '_variation'], q) })); }

  init(ctx, layer, xform, amount) {
    this.kids = [];
    for (const s of this.subs()) {
      // no quad_cf inside quad_cf
      const f = s.name !== QUAD_NAME && factory ? factory(s.name) : null;
      if (!f) { this.kids.push(null); continue; }
      try {
        if (s.res && f.setRessource) for (const [rn, rv] of Object.entries(s.res)) { try { f.setRessource(rn, resourceValue(f, rn, rv)); } catch (e) { } }
        for (const [pn, pv] of Object.entries(s.params)) { try { f.setParameter(pn, pv); } catch (e) { } }
        for (const [pn, pv] of Object.entries(s.params)) { try { f.setParameter(pn, pv); } catch (e) { } }
        const a = this[s.q + '_amount'];
        f.initOnce(ctx, layer, xform, a);
        f.init(ctx, layer, xform, a);
        this.kids.push({ q: s.q, f });
      } catch (e) { this.kids.push(null); }
    }
  }

  transform(ctx, xform, a, v, amount) {
    if (!this.kids) this.init(ctx, null, xform, amount);
    const t = this.tmp;
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (const k of this.kids) {
      if (!k) continue;
      const q = k.q;
      if (!inQuad(q, a.x, a.y, this[q + '_shiftx'], this[q + '_shifty'])) continue;
      // the quadrant's variation adds into a fresh point that carries the colour along
      t.clear();
      t.color = v.color; t.material = v.material; t.doHide = v.doHide;
      t.rgbColor = v.rgbColor; t.redColor = v.redColor; t.greenColor = v.greenColor; t.blueColor = v.blueColor;
      k.f.transform(ctx, xform, a, t, this[q + '_amount']);
      sx += t.x; sy += t.y; sz += t.z;
      v.color = t.color; v.doHide = t.doHide;
      v.rgbColor = t.rgbColor; v.redColor = t.redColor; v.greenColor = t.greenColor; v.blueColor = t.blueColor;
      const cb = this[q + '_colorblend'];
      if (cb !== 0) v.color += cb * (quadColorTarget(this[q + '_color'], this[q + '_gradient'], a.x, a.y, this[q + '_shiftx'], this[q + '_shifty']) - v.color);
      n++;
    }
    if (this.mode === 0) {
      if (n === 0) {
        v.x += amount * a.x; v.y += amount * a.y;
        if (ctx.isPreserveZCoordinate()) v.z += amount * a.z;
      } else { v.x += amount * sx / n; v.y += amount * sy / n; v.z += amount * sz / n; }
    } else {
      if (n === 0) {
        v.x += amount / a.y; v.y += amount / a.x;
        if (ctx.isPreserveZCoordinate()) v.z += amount * a.z;
      } else { v.x += amount / (sy / n); v.y += amount / (sx / n); v.z += amount * sz / n; }
    }
  }
}
QuadCFFunc.__paramKinds = 'i' + 'ddd'.repeat(8);
