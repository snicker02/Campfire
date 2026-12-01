// subflame.js — JWildfire's sub-flame variations, ported by hand (they run a whole flame inside a variation, which
// the Java translator can't express): subflame_wf, pre_subflame_wf, ringsubflame (RingSubFlameFunc) and glynns3subfl
// (GlynnS3SubflWFFunc). JWildfire (C) Andreas Maschke and contributors, GNU LGPL 2.1 or later.
//
// The "flame" resource holds a flame's XML (JWildfire: a byte array; Campfire's resource text, hex in the file as
// in JWildfire). init() reads it with Campfire's flame reader and compiles its first layer with the renderer's own
// xform code (engine/iterator.js); each transform() then takes one step of that flame's chaos game (its own point,
// as SubFlameWFFunc.subflameIter does) and adds the result. Flame sequences read from files
// (flame_is_sequence = 1) and motion curves aren't available in the browser: the flame in the resource is used.
import { VariationFunc, XYZPoint } from './varbase.js';
import { parseFlames } from '../flamexml.js';
import { compileLayer, newTemps, NEXT_TABLE_SIZE, _transformPoint as transformPoint } from '../iterator.js';
import { DFLT_FLAME_XML, RING_DFLT_FLAME_XML } from './subflame_xml.js';

const { sin, cos, sqrt, atan2, PI: M_PI } = Math;
const SEQ_OFF = 0, SEQ_FILES = 1, SEQ_CURVE = 2;
const CM_FLAME = -2, CM_OFF = -1, CM_DIRECT = 0, CM_RED = 1, CM_GREEN = 2, CM_BLUE = 3, CM_BRIGHTNESS = 4;
const limitIntVal = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const limitVal = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const FTOI = (v) => Math.trunc(v);
const isBad = (p) => p.x !== p.x || p.y !== p.y || p.z !== p.z || !isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z);

const PARAMS = ['scale', 'angle', 'offset_x', 'offset_y', 'offset_z', 'colorscale_z', 'color_mode', 'flame_is_sequence',
  'flame_sequence_start', 'flame_sequence_end', 'flame_sequence_repeat', 'flame_sequence_digits'];

export class SubFlameWFFunc extends VariationFunc {
  constructor() {
    super();
    this.angle = 0.0; this.scale = 1.0;
    this.cosa = cos(this.angle * M_PI / 180.0); this.sina = sin(this.angle * M_PI / 180.0);
    this.offset_x = 0.0; this.offset_y = 0.0; this.offset_z = 0.0; this.colorscale_z = 0.0;
    this.flame_is_sequence = SEQ_OFF; this.flame_sequence_start = 1; this.flame_sequence_end = 0; this.flame_sequence_repeat = 1; this.flame_sequence_digits = 4;
    this.color_mode = CM_OFF;
    this.flame_filename = null;
    this.flameXML = DFLT_FLAME_XML;
    this.sf = null;   // the compiled sub-flame: { xfs, fin, pal, ctx }
    this.xf = -1;     // the current xform (index), -1: none (JWildfire's null)
    this.p = null;
    this.q = new XYZPoint();
    this.T = newTemps();
  }
  getName() { return 'subflame_wf'; }
  getParameterNames() { return PARAMS.slice(); }
  getParameterValues() {
    return [this.scale, this.angle, this.offset_x, this.offset_y, this.offset_z, this.colorscale_z, this.color_mode,
      this.flame_is_sequence, this.flame_sequence_start, this.flame_sequence_end, this.flame_sequence_repeat, this.flame_sequence_digits];
  }
  setParameter(n, v) {
    const pName = String(n).toLowerCase();
    if (pName === 'offset_x') this.offset_x = v;
    else if (pName === 'offset_y') this.offset_y = v;
    else if (pName === 'offset_z') this.offset_z = v;
    else if (pName === 'scale') this.scale = v;
    else if (pName === 'angle') { this.angle = v; this.cosa = cos(this.angle * M_PI / 180.0); this.sina = sin(this.angle * M_PI / 180.0); }
    else if (pName === 'colorscale_z') this.colorscale_z = v;
    else if (pName === 'color_mode') this.color_mode = limitIntVal(FTOI(v), CM_FLAME, CM_BRIGHTNESS);
    else if (pName === 'flame_is_sequence') this.flame_is_sequence = limitIntVal(FTOI(v), SEQ_OFF, SEQ_CURVE);
    else if (pName === 'flame_sequence_start') this.flame_sequence_start = FTOI(v);
    else if (pName === 'flame_sequence_end') this.flame_sequence_end = FTOI(v);
    else if (pName === 'flame_sequence_repeat') this.flame_sequence_repeat = FTOI(v);
    else if (pName === 'flame_sequence_digits') this.flame_sequence_digits = FTOI(v);
    else throw new Error('IllegalArgumentException: ' + n);
  }
  getRessourceNames() { return ['flame', 'flame_filename']; }
  getRessourceValues() {
    return [this.flameXML !== null ? this.flameXML : null, (this.flame_is_sequence === SEQ_FILES && this.flame_filename !== null ? this.flame_filename : null)];
  }
  getRessourceType(n) {
    const pName = String(n).toLowerCase();
    if (pName === 'flame_filename') return 'FLAME_FILENAME';
    if (pName === 'flame') return 'BYTEARRAY';
    throw new Error('IllegalArgumentException: ' + n);
  }
  setRessource(n, value) {
    const pName = String(n).toLowerCase();
    const text = value === null || value === undefined ? '' : typeof value === 'string' ? value : new TextDecoder().decode(Uint8Array.from(value, x => x & 255));
    // (JWildfire reads a flame_filename's file into the flame resource; there are no files here)
    if (pName === 'flame') this.flameXML = text;
    else if (pName === 'flame_filename') this.flame_filename = text;
    else throw new Error('IllegalArgumentException: ' + n);
  }

  // SubFlameWFFunc.parseFlame: the resource's first flame
  parseFlame() {
    try {
      const r = parseFlames(this.flameXML || '');
      return r.flames.length ? r.flames[0] : null;
    } catch (e) { return null; }
  }

  init(pContext, pLayer, pXForm, pAmount) {
    const flame = this.parseFlame();
    if (!flame || !flame.layers.length || !flame.layers[0].xforms.length) throw new Error('subflame: no flame');
    const L = flame.layers[0];
    // a compatibility quirk: default for subflame final xforms is DIFFUSION
    for (const m of L.finalXForms) if (!m.colorType) m.colorType = 'DIFFUSION';
    // the sub-flame's context: the outer random numbers, its own "preserve z"
    const ctx = Object.assign(Object.create(null), pContext, {
      random: pContext.random, isPreserveZCoordinate: () => !!flame.preserveZ, getFrame: () => 0,
    });
    const warnings = new Set();
    const { xfs, fin, pal } = compileLayer(L, ctx, warnings);
    this.sf = { xfs, fin, pal, ctx };
    this.prefuseIter(pContext);
  }

  prefuseIter(pContext) {
    const sf = this.sf;
    this.xf = 0;
    const p = this.p = new XYZPoint();
    p.x = pContext.random() - 0.5;
    p.y = pContext.random() - 0.5;
    p.z = 0.0;
    p.color = pContext.random();
    for (let i = 0; i < 42; i++) {
      this.xf = sf.xfs[this.xf].next[pContext.random(NEXT_TABLE_SIZE)];
      if (this.xf < 0) return;
      transformPoint(sf.xfs[this.xf], sf.ctx, p, p, sf.pal, this.T);
    }
  }

  subflameIter(pContext) {
    const sf = this.sf, q = this.q;
    let iter = 0;
    const MAX_ITER = 1000;
    if (isBad(this.p)) this.prefuseIter(pContext);
    const p = this.p;
    while (this.xf >= 0) {
      if (++iter > MAX_ITER) return;
      this.xf = sf.xfs[this.xf].next[pContext.random(NEXT_TABLE_SIZE)];
      if (this.xf < 0) return;
      const xf = sf.xfs[this.xf];
      transformPoint(xf, sf.ctx, p, p, sf.pal, this.T);
      if (xf.drawMode === 1) continue;
      else if (xf.drawMode === 2 && pContext.random() > xf.opacity) continue;
      if (sf.fin.length > 0) {
        transformPoint(sf.fin[0], sf.ctx, p, q, sf.pal, this.T);
        for (let i = 1; i < sf.fin.length; i++) transformPoint(sf.fin[i], sf.ctx, q, q, sf.pal, this.T);
      } else q.assign(p);
      break;
    }
    const x = this.scale * q.x, y = this.scale * q.y;
    q.x = x * this.cosa - y * this.sina + this.offset_x;
    q.y = x * this.sina + y * this.cosa + this.offset_y;
    q.z = this.scale * q.z + this.offset_z + this.colorscale_z * q.color;
  }

  setColor(pVarTP) {
    const q = this.q;
    if (!q.doHide) {
      pVarTP.doHide = false;
      if (this.color_mode !== CM_OFF) {
        if (q.rgbColor || this.color_mode === CM_FLAME) {
          pVarTP.rgbColor = true;
          pVarTP.redColor = q.redColor; pVarTP.greenColor = q.greenColor; pVarTP.blueColor = q.blueColor;
          pVarTP.color = q.color;
        }
        switch (this.color_mode) {
          case CM_DIRECT: pVarTP.color = q.color; break;
          case CM_RED: pVarTP.color = q.redColor / 255.0; break;
          case CM_GREEN: pVarTP.color = q.greenColor / 255.0; break;
          case CM_BLUE: pVarTP.color = q.blueColor / 255.0; break;
          case CM_BRIGHTNESS: pVarTP.color = (0.2990 * q.redColor + 0.5880 * q.greenColor + 0.1130 * q.blueColor) / 255.0; break;
        }
      }
    } else pVarTP.doHide = true;
  }

  transform(pContext, pXForm, pAffineTP, pVarTP, pAmount) {
    this.subflameIter(pContext);
    const q = this.q;
    pVarTP.x += q.x;
    pVarTP.y += q.y;
    pVarTP.z += q.z;
    this.setColor(pVarTP);
  }

  randomize() {
    this.scale = Math.random() * 5.0 - 2.5;
    this.setParameter('angle', Math.random() * 360.0 - 180.0);
    this.offset_x = Math.random() * 5.0 - 2.5;
    this.offset_y = Math.random() * 5.0 - 2.5;
    this.offset_z = Math.random() * 5.0 - 2.5;
    this.colorscale_z = Math.random() * 5.0 - 2.5;
    this.color_mode = Math.trunc(Math.random() * 7 - 2);
  }
  mutate(pAmount) {
    switch (Math.trunc(Math.random() * 7)) {
      case 0: this.scale += this.mutateStep(this.scale, pAmount); break;
      case 1: this.setParameter('angle', this.angle + this.mutateStep(this.angle, 10.0 * pAmount)); break;
      case 2: this.offset_x += this.mutateStep(this.offset_x, pAmount); break;
      case 3: this.offset_y += this.mutateStep(this.offset_y, pAmount); break;
      case 4: this.offset_z += this.mutateStep(this.offset_z, pAmount); break;
      case 5: this.colorscale_z += this.mutateStep(this.colorscale_z, pAmount); break;
      case 6: this.color_mode += 1; if (this.color_mode > 4) this.color_mode = -2; break;
    }
  }
  getVariationTypes() { return ['VARTYPE_3D', 'VARTYPE_SIMULATION', 'VARTYPE_BASE_SHAPE', 'VARTYPE_SUPPORTS_EXTERNAL_SHAPES']; }
}
SubFlameWFFunc.__paramKinds = 'ddddddiiiiii';

// pre_subflame_wf: the sub-flame's point replaces the affine point, before the other variations
export class PreSubFlameWFFunc extends SubFlameWFFunc {
  getName() { return 'pre_subflame_wf'; }
  getPriority() { return -1; }
  transform(pContext, pXForm, pAffineTP, pVarTP, pAmount) {
    this.subflameIter(pContext);
    const q = this.q;
    pAffineTP.x = q.x;
    pAffineTP.y = q.y;
    pAffineTP.z = q.z;
    this.setColor(pAffineTP);
  }
  getVariationTypes() { return ['VARTYPE_3D', 'VARTYPE_SIMULATION', 'VARTYPE_BASE_SHAPE', 'VARTYPE_PRE', 'VARTYPE_SUPPORTS_EXTERNAL_SHAPES']; }
}

// ringsubflame (RingSubFlameFunc): the sub-flame inverted around a ring (a circle inside, a crop outside)
const RING_PARAMS = ['hide_inner', 'innerradius', 'outerradius', 'thickness', 'contrast', 'pow', 'scatter_area', 'hide_outer'];
export class RingSubFlameFunc extends SubFlameWFFunc {
  constructor() {
    super();
    this.hide = 0; this.oldx = 0; this.oldy = 0;
    this.radius = 0.5; this.thickness = 0.0; this.contrast = 0; this.pow = 1.0; this.cropradius = 1.0; this.scatter_area = 0.0; this.zero = 1;
    this.cA = 0;
    this.toolPoint = { x: 0, y: 0 };
    this._radius1 = 0; this._radius2 = 0; this._gamma = 0; this._absPow = 0;
    this.flameXML = RING_DFLT_FLAME_XML;
  }
  getName() { return 'ringsubflame'; }
  getParameterNames() { return [...RING_PARAMS, ...PARAMS]; }
  getParameterValues() { return [this.hide, this.radius, this.cropradius, this.thickness, this.contrast, this.pow, this.scatter_area, this.zero, ...super.getParameterValues()]; }
  setParameter(n, v) {
    const pName = String(n).toLowerCase();
    if (pName === 'hide_inner') this.hide = Math.trunc(limitVal(v, 0, 1));
    else if (pName === 'innerradius') this.radius = v;
    else if (pName === 'outerradius') this.cropradius = v;
    else if (pName === 'thickness') this.thickness = limitVal(v, 0.0, 1.0);
    else if (pName === 'contrast') this.contrast = limitVal(v, 0.0, 1.0);
    else if (pName === 'pow') this.pow = v;
    else if (pName === 'scatter_area') this.scatter_area = v;
    else if (pName === 'hide_outer') this.zero = Math.trunc(limitVal(v, 0, 1));
    else super.setParameter(n, v);
  }
  circle2(pContext, p) {
    const phi = 2.0 * M_PI * pContext.random();
    const sinPhi = sin(phi), cosPhi = cos(phi);
    const r = pContext.random() < this._gamma ? this._radius1 : this._radius2;
    p.x = r * cosPhi;
    p.y = r * sinPhi;
  }
  init(pContext, pLayer, pXForm, pAmount) {
    super.init(pContext, pLayer, pXForm, pAmount);
    this._radius1 = this.radius + this.thickness;
    this._radius2 = (this.radius * this.radius) / this._radius1;
    this._gamma = this._radius1 / (this._radius1 + this._radius2);
    this._absPow = Math.abs(this.pow);
    this.cA = Math.max(-1.0, Math.min(this.scatter_area, 1.0));
  }
  transform(pContext, pXForm, pAffineTP, pVarTP, pAmount) {
    this.subflameIter(pContext);
    const q = this.q;
    const r = sqrt(q.x * q.x + q.y * q.y);
    const Alpha = this.radius / r;
    if (r < this._radius1) {
      if (this.hide === 0) {
        this.circle2(pContext, this.toolPoint); // Draw/Hide the circle
        pVarTP.x += pAmount * this.toolPoint.x;
        pVarTP.y += pAmount * this.toolPoint.y;
      } else {
        pVarTP.x = this.oldx;
        pVarTP.y = this.oldy;
      }
    } else {
      if (pContext.random() > this.contrast * Math.pow(Alpha, this._absPow)) {
        pVarTP.x += pAmount * q.x;
        pVarTP.y += pAmount * q.y;
      } else {
        pVarTP.x += pAmount * Alpha * Alpha * q.x;
        pVarTP.y += pAmount * Alpha * Alpha * q.y;
      }
    }
    this.oldx = pVarTP.x;
    this.oldy = pVarTP.y;
    const x0 = 0.0, y0 = 0.0;
    const cr = this.cropradius, ca = this.cA, vv = pAmount;
    pVarTP.x -= x0;
    pVarTP.y -= y0;
    const rad = sqrt(pVarTP.x * pVarTP.x + pVarTP.y * pVarTP.y);
    const ang = atan2(pVarTP.y, pVarTP.x);
    const rdc = cr + (pContext.random() * 0.5 * ca);
    const esc = rad > cr;
    const cr0 = this.zero === 1;
    const s = sin(ang), c = cos(ang);
    pVarTP.doHide = false;
    if (cr0 && esc) {
      pVarTP.x = pVarTP.y = 0;
      q.doHide = pVarTP.doHide = true;
    } else if (cr0 && !esc) {
      pVarTP.x = vv * pVarTP.x + x0;
      pVarTP.y = vv * pVarTP.y + y0;
    } else if (!cr0 && esc) {
      pVarTP.x = vv * rdc * c + x0;
      pVarTP.y = vv * rdc * s + y0;
    } else {
      pVarTP.x = vv * pVarTP.x + x0;
      pVarTP.y = vv * pVarTP.y + y0;
    }
    this.setColor(pVarTP);
  }
  randomize() {
    this.hide = Math.trunc(Math.random() * 2);
    this.radius = Math.random() * 0.5 + 0.1;
    this.cropradius = this.radius + Math.random() * 0.75 + 0.1;
    this.thickness = Math.random();
    this.contrast = Math.random();
    this.pow = Math.random() + 0.5;
    this.scatter_area = Math.random() * 2.5;
    this.zero = Math.trunc(Math.random() * 2);
    super.randomize();
  }
}
RingSubFlameFunc.__paramKinds = 'iddddddi' + SubFlameWFFunc.__paramKinds;

// glynns3subfl (GlynnS3SubflWFFunc): glynnSim3's circle inversion for some points, the sub-flame for the rest
const GLYNN_PARAMS = ['weight', 'show/hide(1/0)', 'radius', 'thickness', 'contrast', 'pow', 'type', 'phi1', 'phi2'];
export class GlynnS3SubflWFFunc extends SubFlameWFFunc {
  constructor() {
    super();
    this.weight = 0.50; this.show = 1; this.radius = 1.0; this.thickness = 0.42; this.contrast = 1.0; this.pow = 1.5;
    this.type = 0; this.phi1 = 0.0; this.phi2 = 360.0;
    this.toolPoint = { x: 0, y: 0 };
    this._radius1 = 0; this._radius2 = 0; this._gamma = 0; this._absPow = 0; this._phi10 = 0; this._phi20 = 0; this._delta = 0;
    this.color_mode = CM_DIRECT;
  }
  getName() { return 'glynns3subfl'; }
  getParameterNames() { return [...GLYNN_PARAMS, ...PARAMS]; }
  getParameterValues() { return [this.weight, this.show, this.radius, this.thickness, this.contrast, this.pow, this.type, this.phi1, this.phi2, ...super.getParameterValues()]; }
  setParameter(n, v) {
    const pName = String(n).toLowerCase();
    if (pName === 'weight') this.weight = limitVal(v, 0.0, 1.0);
    else if (pName === 'show/hide(1/0)') this.show = Math.trunc(limitVal(v, 0, 1));
    else if (pName === 'radius') this.radius = v;
    else if (pName === 'thickness') this.thickness = limitVal(v, 0.0, 1.0);
    else if (pName === 'contrast') this.contrast = limitVal(v, 0.0, 1.0);
    else if (pName === 'pow') this.pow = v;
    else if (pName === 'type') this.type = Math.trunc(v);
    else if (pName === 'phi1') this.phi1 = v;
    else if (pName === 'phi2') this.phi2 = v;
    else super.setParameter(n, v);
  }
  circle(pContext, p) {
    const r = this.radius + this.thickness - this._gamma * pContext.random();
    const Phi = this._phi10 + this._delta * pContext.random();
    p.x = r * cos(Phi);
    p.y = r * sin(Phi);
  }
  circle2(pContext, p) {
    const phi = 2.0 * M_PI * pContext.random();
    const sinPhi = sin(phi), cosPhi = cos(phi);
    const r = pContext.random() < this._gamma ? this._radius1 : this._radius2;
    p.x = r * cosPhi;
    p.y = r * sinPhi;
  }
  init(pContext, pLayer, pXForm, pAmount) {
    super.init(pContext, pLayer, pXForm, pAmount);
    if (this.type === 0) {
      this._radius1 = this.radius + this.thickness;
      this._radius2 = (this.radius * this.radius) / this._radius1;
      this._gamma = this._radius1 / (this._radius1 + this._radius2);
      this._absPow = Math.abs(this.pow);
    } else {
      this._phi10 = M_PI * this.phi1 / 180.0;
      this._phi20 = M_PI * this.phi2 / 180.0;
      this._gamma = this.thickness * (2.0 * this.radius + this.thickness) / (this.radius + this.thickness);
      this._delta = this._phi20 - this._phi10;
      this._absPow = Math.abs(this.pow);
    }
  }
  transform(pContext, pXForm, pAffineTP, pVarTP, pAmount) {
    const pnew = { x: 0, y: 0 };
    const r = sqrt(pAffineTP.x * pAffineTP.x + pAffineTP.y * pAffineTP.y);
    const Alpha = this.radius / r;
    const tp = this.toolPoint;
    const ring = (inner) => {
      if (inner) {
        if (this.show === 1) { pnew.x += pAmount * tp.x; pnew.y += pAmount * tp.y; }
        else { pnew.x += pAmount * pAffineTP.x; pnew.y += pAmount * pAffineTP.y; }
      } else if (pContext.random() > this.contrast * Math.pow(Alpha, this._absPow)) {
        pnew.x += pAmount * pAffineTP.x;
        pnew.y += pAmount * pAffineTP.y;
      } else {
        pnew.x += pAmount * Alpha * Alpha * pAffineTP.x;
        pnew.y += pAmount * Alpha * Alpha * pAffineTP.y;
      }
    };
    if (this.type !== 0) {
      const inner = r < this.radius;
      if (inner && this.show === 1) this.circle(pContext, tp);
      ring(inner);
    }
    if (this.type === 0) {
      const inner = r < this._radius1;
      if (inner && this.show === 1) this.circle2(pContext, tp);
      ring(inner);
    }
    const prob = pContext.random();
    if (prob < this.weight) {
      pVarTP.x = pnew.x;
      pVarTP.y = pnew.y;
      if (pContext.isPreserveZCoordinate()) pVarTP.z += pAmount * pAffineTP.z;
    } else {
      this.subflameIter(pContext);
      const q = this.q;
      pVarTP.x += q.x * pAmount;
      pVarTP.y += q.y * pAmount;
      pVarTP.z += q.z * pAmount;
      this.setColor(pVarTP);
    }
  }
  randomize() {
    this.weight = Math.random();
    this.show = Math.trunc(Math.random() * 2);
    this.radius = Math.random() * 2.0 + 0.1;
    this.thickness = Math.random();
    this.contrast = Math.random();
    this.pow = Math.random() + 0.5;
    this.type = Math.trunc(Math.random() * 2);
    this.phi1 = Math.random() * 360.0;
    this.phi2 = Math.random() * 360.0;
    super.randomize();
  }
}
GlynnS3SubflWFFunc.__paramKinds = 'diddddidd' + SubFlameWFFunc.__paramKinds;

export const SUBFLAME_CLASSES = { SubFlameWFFunc, PreSubFlameWFFunc, RingSubFlameFunc, GlynnS3SubflWFFunc };
