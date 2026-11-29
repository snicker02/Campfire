// plots.js — JWildfire's formula plot variations (org.jwildfire.create.tina.variation.plot):
// parplot2d_wf, yplot2d_wf, yplot3d_wf, polarplot2d_wf, polarplot3d_wf, isosfplot3d_wf.
// Ported by hand from the Java (Andreas Maschke, GNU LGPL 2.1 or later): each one samples a user formula
// (a Java expression, kept in the flame as a "resource") over a parameter range. The formulas are compiled
// by formula.js; presets come from JWildfire's preset files (plotpresets.js).
// Not ported: colour maps and displacement maps (they need image files); color_mode 0 (colour map)
// leaves the colour as it is, as JWildfire does when no colour map is loaded.
import { VariationFunc, Tools } from './varbase.js';
import { compileFormula } from './formula.js';
import { PLOT_PRESETS } from './plotpresets.js';

const EPS = 0.00000001;
const FTOI = (v) => Tools.FTOI(v);
const limitInt = (v, a, b) => (v < a ? a : v > b ? b : v);

// one plot variation = a config + its transform
function defPlot(cfg) {
  const presets = PLOT_PRESETS[cfg.presets];
  const preset = (id) => presets.presets[String(id)] || presets.presets['-1'];
  class Plot extends VariationFunc {
    constructor() {
      super();
      for (const [n, , dflt] of cfg.params) this[n] = dflt;
      for (const r of cfg.formulas) this[r] = '';
      this.colormap_filename = null; this.displ_map_filename = null; // kept, not used
      this.evaluator = null;
      // JWildfire starts a new variation on a random preset; here the constructor takes the first one, so an
      // instance is the same in every render worker, and pickRandomPreset() does the random pick for new ones
      this.preset_id = presets.minId;
      this.refreshFormulaFromPreset(this.preset_id);
    }
    pickRandomPreset() {
      this.preset_id = presets.minId + Math.trunc((presets.maxId - presets.minId) * Math.random());
      this.refreshFormulaFromPreset(this.preset_id);
    }
    getName() { return cfg.name; }
    getParameterNames() { return cfg.params.map(p => p[0]); }
    getParameterValues() { return cfg.params.map(p => this[p[0]]); }
    setParameter(name, value) {
      const p = cfg.params.find(q => q[0].toLowerCase() === String(name).toLowerCase());
      if (!p) throw new Error('IllegalArgumentException: ' + name);
      const [n, kind] = p;
      if (n === 'preset_id') {
        this.preset_id = FTOI(value);
        if (this.preset_id >= 0) this.refreshFormulaFromPreset(this.preset_id);
        return;
      }
      if (p[3]) value = p[3](value); // clamp etc.
      else if (kind === 'i') value = FTOI(value);
      this[n] = value;
      if (cfg.validateOn.includes(n)) this.validatePresetId();
    }
    // resources: formulas (text), image file names (kept for saving only)
    getRessourceNames() { return [...cfg.formulas, ...cfg.images]; }
    getRessourceValues() { return this.getRessourceNames().map(r => this[r] == null ? null : String(this[r])); }
    setRessource(name, value) {
      if (cfg.formulas.includes(name)) { this[name] = value != null ? String(value) : ''; this.validatePresetId(); }
      else if (cfg.images.includes(name)) this[name] = value != null ? String(value) : '';
    }
    isFormulaRessource(name) { return cfg.formulas.includes(name); }
    formulaArgs() { return cfg.args.slice(); }
    // null, or the first compile error of the current formulas
    checkFormulas() {
      for (const r of cfg.formulas) {
        if (!this[r] && cfg.skipEmpty) continue;
        try { compileFormula(this[r] && this[r].length ? this[r] : '0.0', cfg.args); } catch (e) { return `${r}: ${e.message}`; }
      }
      return null;
    }
    presetCount() { return presets.maxId + 1; }
    validatePresetId() {
      if (this.preset_id < 0) return;
      const pr = preset(this.preset_id);
      const formulasDiffer = cfg.formulas.some(r => pr[r] !== this[r]);
      const rangesDiffer = cfg.validateFields.some(([field, key]) => key === 'cylindrical' ? this[field] !== pr[key] : Math.abs(this[field] - pr[key]) > EPS);
      if (formulasDiffer || rangesDiffer) this.preset_id = -1;
    }
    refreshFormulaFromPreset(id) {
      const pr = preset(id);
      for (const r of cfg.formulas) this[r] = pr[r];
      for (const [field, key] of cfg.presetFields) this[field] = pr[key];
      for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) this['param_' + k] = pr['param_' + k];
    }
    init(ctx, layer, xform, amount) {
      for (const [lo, hi, d] of cfg.ranges) {
        let a = this[lo], b = this[hi];
        if (a > b) { const t = a; a = b; b = t; }
        this['_' + lo] = a; this['_' + hi] = b; this['_' + d] = b - a;
      }
      this.P = ['a', 'b', 'c', 'd', 'e', 'f'].map(k => this['param_' + k]);
      this.evaluator = null;
      if (cfg.skipEmpty && cfg.formulas.every(r => !this[r])) return;
      try {
        // an empty formula is "0.0", as in JWildfire's generated code
        const fs = cfg.formulas.map(r => compileFormula(this[r] && this[r].length ? this[r] : '0.0', cfg.args));
        this.evaluator = fs;
      } catch (e) {
        this.evaluator = null;
        this.formulaError = e.message;
      }
    }
    transform(ctx, xform, a, v, amount) {
      if (!this.evaluator) return;
      cfg.transform.call(this, ctx, a, v, amount);
    }
    randomize() {
      if (Math.random() < 0.5) {
        this.preset_id = presets.minId + Math.trunc((presets.maxId - presets.minId) * Math.random());
        this.refreshFormulaFromPreset(this.preset_id);
      } else {
        this.preset_id = -1;
        cfg.randomRanges.call(this);
      }
      for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) this['param_' + k] = Math.random() * 5.0 - 2.5;
      this.direct_color = Math.trunc(Math.random() * 2);
      this.color_mode = Math.trunc(Math.random() * cfg.randomColorModes + 1);
    }
  }
  Plot.__paramKinds = cfg.params.map(p => p[1]).join('');
  Plot.__plot = true;
  Object.defineProperty(Plot, 'name', { value: cfg.cls });
  return Plot;
}

const clampColor = (v) => { if (v.color < 0.0) v.color = 0.0; else if (v.color > 1.0) v.color = 1.0; };
const imgParams = [['blend_colormap', 'i', 0, (x) => limitInt(FTOI(x), 0, 1)], ['displ_amount', 'd', 0.0], ['blend_displ_map', 'i', 0, (x) => limitInt(FTOI(x), 0, 1)]];
const abcdef = ['a', 'b', 'c', 'd', 'e', 'f'].map(k => ['param_' + k, 'd', 0.0]);

export const ParPlot2DWFFunc = defPlot({
  cls: 'ParPlot2DWFFunc', name: 'parplot2d_wf', presets: 'ParPlot2D', args: ['u', 'v'],
  formulas: ['xformula', 'yformula', 'zformula'], images: ['colormap_filename', 'displ_map_filename'],
  params: [['preset_id', 'i', -1], ['umin', 'd', 0.0], ['umax', 'd', 2.0 * Math.PI], ['vmin', 'd', 0.0], ['vmax', 'd', 2.0 * Math.PI],
    ['direct_color', 'i', 1], ['color_mode', 'i', 3], ...imgParams, ['solid', 'i', 1], ...abcdef],
  validateOn: ['umin', 'umax', 'vmin', 'vmax'],
  validateFields: [['umin', 'umin'], ['umax', 'umax'], ['vmin', 'vmin'], ['vmax', 'vmax']],
  presetFields: [['umin', 'umin'], ['umax', 'umax'], ['vmin', 'vmin'], ['vmax', 'vmax']],
  ranges: [['umin', 'umax', 'du'], ['vmin', 'vmax', 'dv']],
  randomRanges() { this.umin = Math.random() * 3.0 - 4.0; this.umax = Math.random() * 3.0 + 1.0; this.vmin = Math.random() * 3.0 - 4.0; this.vmax = Math.random() * 3.0 + 1.0; },
  randomColorModes: 3,
  transform(ctx, a, v, amount) {
    let randU, randV;
    if (this.solid === 0) { randU = a.x; randV = a.y; } else { randU = ctx.random(); randV = ctx.random(); }
    const u = this._umin + randU * this._du, vv = this._vmin + randV * this._dv;
    const [fx, fy, fz] = this.evaluator;
    const x = fx(u, vv, this.P), y = fy(u, vv, this.P), z = fz(u, vv, this.P);
    if (this.direct_color > 0) {
      switch (this.color_mode) {
        case 2: v.color = (vv - this._vmin) / this._dv; break;
        case 1: v.color = (u - this._umin) / this._du; break;
        case 0: break;
        default: v.color = (vv - this._vmin) / this._dv * (u - this._umin) / this._du; break;
      }
      clampColor(v);
    }
    v.x += amount * x; v.y += amount * y; v.z += amount * z;
  },
});

export const YPlot2DWFFunc = defPlot({
  cls: 'YPlot2DWFFunc', name: 'yplot2d_wf', presets: 'YPlot2D', args: ['x'], skipEmpty: true,
  formulas: ['formula'], images: ['colormap_filename', 'displ_map_filename'],
  params: [['preset_id', 'i', -1], ['xmin', 'd', -3.0], ['xmax', 'd', 2.0], ['ymin', 'd', -4.0], ['ymax', 'd', 4.0], ['zmin', 'd', -2.0], ['zmax', 'd', 2.0],
    ['direct_color', 'i', 1], ['color_mode', 'i', 1], ...imgParams, ...abcdef],
  validateOn: ['xmin', 'xmax'],
  validateFields: [['xmin', 'xmin'], ['xmax', 'xmax']],
  presetFields: [['xmin', 'xmin'], ['xmax', 'xmax']],
  ranges: [['xmin', 'xmax', 'dx'], ['ymin', 'ymax', 'dy'], ['zmin', 'zmax', 'dz']],
  randomRanges() { this.xmin = Math.random() * 3.0 - 4.0; this.xmax = Math.random() * 3.0 + 1.0; this.ymin = Math.random() * 3.0 - 4.0; this.ymax = Math.random() * 3.0 + 1.0; this.zmin = Math.random() * 3.0 - 4.0; this.zmax = Math.random() * 3.0 + 1.0; },
  randomColorModes: 2,
  transform(ctx, a, v, amount) {
    const randU = ctx.random(), randV = ctx.random();
    const x = this._xmin + randU * this._dx, z = this._zmin + randV * this._dz;
    const y = this.evaluator[0](x, this.P);
    if (this.direct_color > 0) {
      switch (this.color_mode) {
        case 0: break;
        case 2: v.color = (y - this._ymin) / this._dy; break;
        default: v.color = (x - this._xmin) / this._dx; break;
      }
      clampColor(v);
    }
    v.x += amount * x; v.y += amount * y; v.z += amount * z;
  },
});

export const YPlot3DWFFunc = defPlot({
  cls: 'YPlot3DWFFunc', name: 'yplot3d_wf', presets: 'YPlot3D', args: ['x', 'z'], skipEmpty: true,
  formulas: ['formula'], images: ['colormap_filename', 'displ_map_filename'],
  params: [['preset_id', 'i', -1], ['xmin', 'd', -3.0], ['xmax', 'd', 2.0], ['ymin', 'd', -4.0], ['ymax', 'd', 4.0], ['zmin', 'd', -2.0], ['zmax', 'd', 2.0],
    ['direct_color', 'i', 1], ['color_mode', 'i', 3], ...imgParams, ...abcdef],
  validateOn: ['xmin', 'xmax', 'ymin', 'ymax'],
  validateFields: [['xmin', 'xmin'], ['xmax', 'xmax'], ['ymin', 'ymin'], ['ymax', 'ymax']],
  // as in JWildfire: the preset's zmin / zmax are read into ymin / ymax (YPlot3DWFFuncPreset names them so)
  presetFields: [['xmin', 'xmin'], ['xmax', 'xmax'], ['ymin', 'ymin'], ['ymax', 'ymax']],
  ranges: [['xmin', 'xmax', 'dx'], ['ymin', 'ymax', 'dy'], ['zmin', 'zmax', 'dz']],
  randomRanges() { this.xmin = Math.random() * 3.0 - 4.0; this.xmax = Math.random() * 3.0 + 1.0; this.ymin = Math.random() * 3.0 - 4.0; this.ymax = Math.random() * 3.0 + 1.0; this.zmin = Math.random() * 3.0 - 4.0; this.zmax = Math.random() * 3.0 + 1.0; },
  randomColorModes: 4,
  transform(ctx, a, v, amount) {
    const randU = ctx.random(), randV = ctx.random();
    const x = this._xmin + randU * this._dx, z = this._zmin + randV * this._dz;
    const y = this.evaluator[0](x, z, this.P);
    if (this.direct_color > 0) {
      switch (this.color_mode) {
        case 1: v.color = (x - this._xmin) / this._dx; break;
        case 2: v.color = (y - this._ymin) / this._dy; break;
        case 0: break;
        case 4: v.color = (x - this._xmin) / this._dx * (z - this._zmin) / this._dz; break;
        default: v.color = (z - this._zmin) / this._dz; break;
      }
      clampColor(v);
    }
    v.x += amount * x; v.y += amount * y; v.z += amount * z;
  },
});

export const PolarPlot2DWFFunc = defPlot({
  cls: 'PolarPlot2DWFFunc', name: 'polarplot2d_wf', presets: 'PolarPlot2D', args: ['t'], skipEmpty: true,
  formulas: ['formula'], images: ['colormap_filename', 'displ_map_filename'],
  params: [['preset_id', 'i', -1], ['tmin', 'd', -3.0], ['tmax', 'd', 2.0], ['rmin', 'd', 0.0], ['rmax', 'd', 2.0], ['zmin', 'd', -2.0], ['zmax', 'd', 2.0],
    ['direct_color', 'i', 1], ['color_mode', 'i', 1], ...imgParams, ...abcdef],
  validateOn: ['tmin', 'tmax'],
  validateFields: [['tmin', 'tmin'], ['tmax', 'tmax']],
  presetFields: [['tmin', 'tmin'], ['tmax', 'tmax']],
  ranges: [['tmin', 'tmax', 'dt'], ['rmin', 'rmax', 'dr'], ['zmin', 'zmax', 'dz']],
  randomRanges() { this.tmin = Math.random() * 3.0 - 4.0; this.tmax = Math.random() * 3.0 + 1.0; this.rmin = Math.random() * 3.0 - 4.0; this.rmax = Math.random() * 3.0 + 1.0; this.zmin = Math.random() * 3.0 - 4.0; this.zmax = Math.random() * 3.0 + 1.0; },
  randomColorModes: 2,
  transform(ctx, a, v, amount) {
    const randU = ctx.random(), randV = ctx.random();
    const t = this._tmin + randU * this._dt, z = this._zmin + randV * this._dz;
    const r = this.evaluator[0](t, this.P);
    const x = r * Math.cos(t), y = r * Math.sin(t);
    if (this.direct_color > 0) {
      switch (this.color_mode) {
        case 0: break;
        case 2: v.color = (r - this._rmin) / this._dr; break;
        default: v.color = (t - this._tmin) / this._dt; break;
      }
      clampColor(v);
    }
    v.x += amount * x; v.y += amount * y; v.z += amount * z;
  },
});

export const PolarPlot3DWFFunc = defPlot({
  cls: 'PolarPlot3DWFFunc', name: 'polarplot3d_wf', presets: 'PolarPlot3D', args: ['t', 'u'], skipEmpty: true,
  formulas: ['formula'], images: ['colormap_filename', 'displ_map_filename'],
  params: [['preset_id', 'i', -1], ['tmin', 'd', -Math.PI], ['tmax', 'd', Math.PI], ['umin', 'd', 0.0], ['umax', 'd', Math.PI], ['rmin', 'd', -2.0], ['rmax', 'd', 2.0],
    ['cylindrical', 'i', 0], ['direct_color', 'i', 1], ['color_mode', 'i', 2], ...imgParams, ...abcdef],
  validateOn: ['tmin', 'tmax', 'umin', 'umax', 'rmin', 'rmax'],
  validateFields: [['tmin', 'tmin'], ['tmax', 'tmax'], ['umin', 'umin'], ['umax', 'umax'], ['cylindrical', 'cylindrical']],
  presetFields: [['tmin', 'tmin'], ['tmax', 'tmax'], ['umin', 'umin'], ['umax', 'umax'], ['cylindrical', 'cylindrical']],
  ranges: [['tmin', 'tmax', 'dt'], ['umin', 'umax', 'du'], ['rmin', 'rmax', 'dr']],
  randomRanges() { this.tmin = Math.random() * 3.0 - 4.0; this.tmax = Math.random() * 3.0 + 1.0; this.umin = Math.random() * 3.0 - 4.0; this.umax = Math.random() * 3.0 + 1.0; this.rmin = Math.random() * 3.0 - 4.0; this.rmax = Math.random() * 3.0 + 1.0; },
  randomColorModes: 4,
  transform(ctx, a, v, amount) {
    const randT = ctx.random(), randU = ctx.random();
    const t = this._tmin + randT * this._dt, u = this._umin + randU * this._du;
    const r = this.evaluator[0](t, u, this.P);
    let x, y, z;
    if (this.cylindrical === 0) { x = r * Math.sin(u) * Math.cos(t); y = r * Math.sin(u) * Math.sin(t); z = r * Math.cos(u); }
    else { x = r * Math.cos(t); y = r * Math.sin(t); z = u; }
    if (this.direct_color > 0) {
      switch (this.color_mode) {
        case 1: v.color = (t - this._tmin) / this._dt; break;
        case 2: v.color = (u - this._umin) / this._du; break;
        case 3: v.color = (r - this._rmin) / this._dr; break;
        case 4: v.color = (t - this._tmin) / this._dt * (u - this._umin) / this._du; break;
        default: break;
      }
      clampColor(v);
    }
    v.x += amount * x; v.y += amount * y; v.z += amount * z;
  },
});

export const IsoSFPlot3DWFFunc = defPlot({
  cls: 'IsoSFPlot3DWFFunc', name: 'isosfplot3d_wf', presets: 'IsoSFPlot3D', args: ['x', 'y', 'z'],
  formulas: ['formula'], images: ['colormap_filename'],
  params: [['preset_id', 'i', -1], ['xmin', 'd', -Math.PI], ['xmax', 'd', Math.PI], ['ymin', 'd', -Math.PI], ['ymax', 'd', Math.PI], ['zmin', 'd', -Math.PI], ['zmax', 'd', Math.PI],
    ['thickness', 'd', 0.05, (x) => (x < EPS ? EPS : x)], ['max_iter', 'i', 160, (x) => { const i = FTOI(x); return i < 1 ? 1 : i; }],
    ['direct_color', 'i', 1], ['color_mode', 'i', 9], ['blend_colormap', 'i', 0, (x) => limitInt(FTOI(x), 0, 1)], ...abcdef],
  validateOn: ['xmin', 'xmax', 'ymin', 'ymax', 'zmin', 'zmax'],
  validateFields: [['xmin', 'xmin'], ['xmax', 'xmax'], ['ymin', 'ymin'], ['ymax', 'ymax'], ['zmin', 'zmin'], ['zmax', 'zmax']],
  presetFields: [['xmin', 'xmin'], ['xmax', 'xmax'], ['ymin', 'ymin'], ['ymax', 'ymax'], ['zmin', 'zmin'], ['zmax', 'zmax']],
  ranges: [['xmin', 'xmax', 'dx'], ['ymin', 'ymax', 'dy'], ['zmin', 'zmax', 'dz']],
  randomRanges() { this.xmin = Math.random() * 3.0 - 4.0; this.xmax = Math.random() * 3.0 + 1.0; this.ymin = Math.random() * 3.0 - 4.0; this.ymax = Math.random() * 3.0 + 1.0; this.zmin = Math.random() * 3.0 - 4.0; this.zmax = Math.random() * 3.0 + 1.0; },
  randomColorModes: 9,
  transform(ctx, a, v, amount) {
    v.doHide = true;
    let x = 0.0, y = 0.0, z = 0.0;
    const f = this.evaluator[0];
    for (let i = 0; i < this.max_iter; i++) {
      x = this._xmin + ctx.random() * this._dx;
      y = this._ymin + ctx.random() * this._dy;
      z = this._zmin + ctx.random() * this._dz;
      if (Math.abs(f(x, y, z, this.P)) <= this.thickness) {
        v.x += amount * x; v.y += amount * y; v.z += amount * z;
        v.doHide = false;
        break;
      }
    }
    if (!v.doHide && this.direct_color > 0) {
      const fx = (x - this._xmin) / this._dx, fy = (y - this._ymin) / this._dy, fz = (z - this._zmin) / this._dz;
      switch (this.color_mode) {
        case 3: v.color = fx; break;
        case 4: v.color = fy; break;
        case 5: v.color = fz; break;
        case 0: case 1: case 2: break;
        case 6: v.color = fx * fy; break;
        case 7: v.color = fy * fz; break;
        case 8: v.color = fz * fx; break;
        default: v.color = fx * fy * fz; break;
      }
      clampColor(v);
    }
  },
});

export const PLOT_CLASSES = { ParPlot2DWFFunc, YPlot2DWFFunc, YPlot3DWFFunc, PolarPlot2DWFFunc, PolarPlot3DWFFunc, IsoSFPlot3DWFFunc };
