// flamexml.js — read/write JWildfire, flam3 and Apophysis .flame XML.
// Attribute names and semantics follow JWildfire's AbstractFlameReader / JWFFlameWriter.
import { DOF_SHAPES, DOF_SHAPE_NAMES, dofActive, dofShapeOf } from './dofshapes.js';
import { isSolidAttr, readSolidAttrs, writeSolidAttrs } from './solid.js';
import { newFlame, newLayer, newXForm, identity6, isIdentity, PALETTE_SIZE, extensionDefaults, jwfDefaultSize } from './flame.js';
import { POST_SYMMETRY_TYPES, POST_KINDS } from './postsym.js';
import { hasVariation, resolveName, variationInfo, isKnownUnsupported, createVariation, isDynamicVariation, allParamNames, visibleParams } from './variations/registry.js';
import { isImageRes } from './variations/images.js';
import { FLAME_PROPS, LAYER_PROPS, xformCurveNames, takeCurves, curveAttrs, curvePrefix, varCurvePrefix, DEFAULT_FRAME_COUNT, DEFAULT_FPS } from './motion.js';

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function parseAttrs(s) {
  const out = new Map();
  const re = /([A-Za-z_][\w:#.\-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(s))) out.set(m[1], unesc(m[2] !== undefined ? m[2] : m[3]));
  return out;
}
// find the end '>' of a start tag, honoring quotes
function tagEnd(xml, from) {
  let q = null;
  for (let i = from; i < xml.length; i++) {
    const c = xml[i];
    if (q) { if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '>') return i;
  }
  return -1;
}
// all elements <tag ...> (self-closing or with body) directly in xml (non-nested search)
function elements(xml, tag) {
  const out = [];
  let p = 0;
  const open = '<' + tag;
  for (;;) {
    let s = xml.indexOf(open, p);
    if (s < 0) break;
    const nc = xml[s + open.length];
    if (nc !== ' ' && nc !== '>' && nc !== '/' && nc !== '\n' && nc !== '\r' && nc !== '\t') { p = s + 1; continue; }
    const e = tagEnd(xml, s);
    if (e < 0) break;
    const head = xml.slice(s + open.length, e);
    const selfClose = head.trimEnd().endsWith('/');
    let body = '', end = e + 1;
    if (!selfClose) {
      const close = xml.indexOf('</' + tag + '>', e);
      if (close >= 0) { body = xml.slice(e + 1, close); end = close + tag.length + 3; }
    }
    out.push({ attrs: parseAttrs(selfClose ? head.slice(0, head.lastIndexOf('/')) : head), body, start: s, end });
    p = end;
  }
  return out;
}

const num = (s) => { const v = parseFloat(s); return isFinite(v) ? v : 0; };
const nums = (s) => s.trim().split(/[\s,]+/).map(num);
const roundColor = (c) => { const r = Math.trunc(c + 0.5); return r < 0 ? 0 : r > 255 ? 255 : r; };

// flame attribute table: [xml attr, model key, kind]
const FLAME_ATTRS = [
  ['name', 'name', 's'], ['scale', 'pixelsPerUnit', 'n'], ['rotate', 'camRoll', 'n'],
  ['filter', 'spatialFilterRadius', 'n'], ['filter_sharpness', 'spatialFilterSharpness', 'n'], ['filter_low_density', 'spatialFilterLowDensity', 'n'],
  ['filter_kernel', 'spatialFilterKernel', 's'], ['oversample', 'spatialOversampling', 'i'], ['quality', 'sampleDensity', 'n'],
  ['brightness', 'brightness', 'n'], ['saturation', 'saturation', 'n'], ['fg_opacity', 'foregroundOpacity', 'n'],
  ['gamma', 'gamma', 'n'], ['gamma_threshold', 'gammaThreshold', 'n'], ['vibrancy', 'vibrancy', 'n'],
  ['low_density_brightness', 'lowDensityBrightness', 'n'], ['balancing_red', 'balanceRed', 'n'], ['balancing_green', 'balanceGreen', 'n'], ['balancing_blue', 'balanceBlue', 'n'],
  ['contrast', 'contrast', 'n'], ['white_level', 'whiteLevel', 'n'],
  ['cam_persp', 'camPerspective', 'n'], ['cam_perspective', 'camPerspective', 'n'], ['cam_zpos', 'camZ', 'n'],
  ['cam_pos_x', 'camPosX', 'n'], ['cam_pos_y', 'camPosY', 'n'], ['cam_pos_z', 'camPosZ', 'n'],
  // JWildfire keeps the camera's pitch, yaw and bank in radians in the file (kind 'r'; its "cam_roll" is the bank),
  // its roll ("rotate") in degrees; Campfire keeps all four in degrees
  ['cam_pitch', 'camPitch', 'r'], ['cam_yaw', 'camYaw', 'r'], ['cam_roll', 'camBank', 'r'], ['cam_zoom', 'camZoom', 'n'],
  ['antialias_amount', 'antialiasAmount', 'n'], ['antialias_radius', 'antialiasRadius', 'n'],
  ['post_symmetry_type', 'postSymmetryType', 's'], ['post_symmetry_order', 'postSymmetryOrder', 'i'],
  ['post_symmetry_centre_x', 'postSymmetryCentreX', 'n'], ['post_symmetry_centre_y', 'postSymmetryCentreY', 'n'],
  ['post_symmetry_distance', 'postSymmetryDistance', 'n'], ['post_symmetry_rotation', 'postSymmetryRotation', 'n'],
];
// the JWildfire extensions v1.15 (AbstractFlameReader / AbstractFlameWriter): [attr, key, kind, group]; kind 'b' is
// 1 / 0, 'e' an enum name (kept if unknown); written only when its group applies, as JWildfire does
const EXT_ATTRS = [
  ['post_symmetry_aspect', 'postSymmetryAspect', 'n', 'sym'], ['post_symmetry_angle', 'postSymmetryAngle', 'n', 'sym'],
  ['post_symmetry_phason', 'postSymmetryPhason', 'n', 'quasi'], ['post_symmetry_phason_angle', 'postSymmetryPhasonAngle', 'n', 'quasi'],
  ['post_symmetry_space_group', 'postSymmetrySpaceGroup', 'i', 'space'], ['post_symmetry_layers', 'postSymmetryLayers', 'i', 'space'],
  ['post_symmetry_c_ratio', 'postSymmetryCRatio', 'n', 'space'], ['post_symmetry_tilt', 'postSymmetryTilt', 'n', 'poly'],
  ['post_symmetry_hyper_view', 'postSymmetryHyperView', 'e', 'hyper'], ['post_symmetry_pan', 'postSymmetryPan', 'n', 'hyper'],
  ['post_symmetry_pan_angle', 'postSymmetryPanAngle', 'n', 'hyper'], ['post_symmetry_hyper_p', 'postSymmetryHyperP', 'i', 'hyper'],
  ['post_symmetry_hyper_q', 'postSymmetryHyperQ', 'i', 'hyper'],
  ['post_symmetry_cut', 'postSymmetryCut', 'b', 'cut'], ['post_symmetry_cut_angle', 'postSymmetryCutAngle', 'n', 'cut'],
  ['post_symmetry_cut_offset', 'postSymmetryCutOffset', 'n', 'cut'], ['post_symmetry_gap', 'postSymmetryGap', 'n', 'cut'],
  ['relief', 'reliefEnabled', 'b', 'relief'], ['relief_depth', 'reliefDepth', 'n', 'relief'], ['relief_softness', 'reliefSoftness', 'n', 'relief'],
  ['relief_azimuth', 'reliefAzimuth', 'n', 'relief'], ['relief_elevation', 'reliefElevation', 'n', 'relief'], ['relief_ambient', 'reliefAmbient', 'n', 'relief'],
  ['relief_specular', 'reliefSpecular', 'n', 'relief'], ['relief_shininess', 'reliefShininess', 'n', 'relief'], ['relief_tint', 'reliefTint', 'n', 'relief'],
  ['conformal_type', 'conformalType', 'e', 'conformal'], ['conformal_twist', 'conformalTwist', 'i', 'conformal'], ['conformal_cut', 'conformalCut', 'b', 'conformal'],
  ['conformal_even', 'conformalEven', 'b', 'conformal'], ['conformal_centre_x', 'conformalCentreX', 'n', 'conformal'], ['conformal_centre_y', 'conformalCentreY', 'n', 'conformal'],
  ['conformal_scale', 'conformalScale', 'n', 'conformal'], ['conformal_rotation', 'conformalRotation', 'n', 'conformal'], ['conformal_ratio', 'conformalRatio', 'n', 'conformal'],
  ['conformal_inner_radius', 'conformalInnerRadius', 'n', 'conformal'], ['conformal_zoom', 'conformalZoom', 'n', 'conformal'],
  ['conformal_pole_x', 'conformalPoleX', 'n', 'conformal'], ['conformal_pole_y', 'conformalPoleY', 'n', 'conformal'],
  ['contour_mode', 'contourMode', 'e', 'contour'], ['contour_line_color', 'contourLineColor', 'e', 'contour'], ['contour_paper', 'contourPaper', 'b', 'contour'],
  ['contour_levels', 'contourLevels', 'i', 'contour'], ['contour_softness', 'contourSoftness', 'n', 'contour'], ['contour_threshold', 'contourThreshold', 'n', 'contour'],
  ['contour_line_width', 'contourLineWidth', 'n', 'contour'],
  ['toon', 'toonEnabled', 'b', 'toon'], ['toon_levels', 'toonLevels', 'i', 'toon'], ['toon_softness', 'toonSoftness', 'n', 'toon'],
  ['toon_threshold', 'toonThreshold', 'n', 'toon'], ['toon_line_width', 'toonLineWidth', 'n', 'toon'], ['toon_line_color', 'toonLineColor', 'e', 'toon'],
  ['toon_flat', 'toonFlat', 'n', 'toon'], ['toon_saturation', 'toonSaturation', 'n', 'toon'], ['toon_background', 'toonBackground', 'n', 'toon'],
  ['toon_pastel', 'toonPastel', 'n', 'toon'],
  ['trail_mode', 'trailMode', 'e', 'trail'], ['trail_samples', 'trailSamples', 'i', 'trail'], ['trail_max_length', 'trailMaxLength', 'n', 'trail'],
  ['trail_tail', 'trailTail', 'n', 'trail'], ['trail_fade', 'trailFade', 'n', 'trail'], ['trail_points', 'trailPoints', 'b', 'trail'],
  ['trail_param1', 'trailParam1', 'n', 'trail'], ['trail_param2', 'trailParam2', 'n', 'trail'],
  // depth of field (JWildfire core; written while DOF is on): the focus point, amount, area / exponent of the new
  // DOF, the blur shape, and as many cam_dof_paramN as the shape has
  ['cam_xfocus', 'focusX', 'n', 'dof'], ['cam_yfocus', 'focusY', 'n', 'dof'], ['cam_zfocus', 'focusZ', 'n', 'dof'],
  ['cam_dof', 'camDOF', 'n', 'dof'], ['cam_dof_area', 'camDOFArea', 'n', 'dof'], ['cam_dof_exponent', 'camDOFExponent', 'n', 'dof'],
  ['new_dof', 'newCamDOF', 'b', 'newdof'],
  ['cam_dof_shape', 'camDOFShape', 'e', 'dof'], ['cam_dof_scale', 'camDOFScale', 'n', 'dof'], ['cam_dof_rotate', 'camDOFAngle', 'n', 'dof'],
  ['cam_dof_fade', 'camDOFFade', 'n', 'dof'],
  ['cam_dof_param1', 'camDOFParam1', 'n', 'dofp1'], ['cam_dof_param2', 'camDOFParam2', 'n', 'dofp2'], ['cam_dof_param3', 'camDOFParam3', 'n', 'dofp3'],
  ['cam_dof_param4', 'camDOFParam4', 'n', 'dofp4'], ['cam_dof_param5', 'camDOFParam5', 'n', 'dofp5'], ['cam_dof_param6', 'camDOFParam6', 'n', 'dofp6'],
];
const EXT_ATTR_MAP = new Map(EXT_ATTRS.map(a => [a[0], a]));
export const ENUM_VALUES = {
  postSymmetryType: POST_SYMMETRY_TYPES, postSymmetryHyperView: ['DISK', 'HALF_PLANE', 'BAND'],
  conformalType: ['NONE', 'DROSTE', 'LOG', 'EXP', 'MOBIUS', 'INVERSION'],
  toonLineColor: ['BLACK', 'WHITE'],
  contourMode: ['OFF', 'LINES', 'OVERLAY'], contourLineColor: ['GRADIENT', 'BLACK', 'WHITE'],
  trailMode: ['OFF', 'LINES', 'CURVES', 'ARCS', 'CHORDS', 'RAYS', 'RIBBONS', 'MOTION'],
  camDOFShape: DOF_SHAPE_NAMES,
};
const isKind = (t, k) => { const i = POST_SYMMETRY_TYPES.indexOf(t); return i >= 0 && POST_KINDS[i] === k; };
function extGroupOn(f, g) {
  const t = f.postSymmetryType || 'NONE';
  switch (g) {
    case 'sym': return t !== 'NONE';
    case 'quasi': return isKind(t, 'QUASI');
    case 'space': return isKind(t, 'SPACE');
    case 'poly': return isKind(t, 'POLYHEDRAL');
    case 'hyper': return isKind(t, 'HYPERBOLIC');
    case 'cut': return !!f.postSymmetryCut;
    case 'relief': return !!f.reliefEnabled;
    case 'toon': return !!f.toonEnabled;
    case 'conformal': return !!f.conformalType && f.conformalType !== 'NONE';
    case 'contour': return !!f.contourMode && f.contourMode !== 'OFF';
    case 'trail': return !!f.trailMode && f.trailMode !== 'OFF';
    case 'dof': return dofActive(f);
    case 'newdof': return dofActive(f) && !!f.newCamDOF;
  }
  if (g.startsWith('dofp')) return dofActive(f) && +g.slice(4) <= DOF_SHAPES[dofShapeOf(f)].params.length;
  return false;
}
const FLAME_ATTR_MAP = new Map(FLAME_ATTRS.map(a => [a[0], a]));
const XFORM_CORE = new Set(['name', 'weight', 'color', 'symmetry', 'color_speed', 'color_type', 'opacity', 'coefs', 'post', 'chaos', 'yzCoefs', 'yzPost', 'zxCoefs', 'zxPost', 'animate', 'var_color', 'plotmode', 'material', 'material_speed', 'targetcolor']);

// variation resources (JWildfire's Tools.byteArrayToHexString / hexStringToByteArray on UTF-8 bytes)
const resNameCache = new Map();
const binResCache = new Map();
function resourceNames(name) {
  if (!resNameCache.has(name)) {
    const f = createVariation(name);
    const r = f && f.getRessourceNames ? f.getRessourceNames() : null;
    resNameCache.set(name, r && r.length ? r : null);
    // a picture (inlined_image) stays the hex text it is in the file (engine/variations/images.js)
    binResCache.set(name, new Set((r || []).filter(rn => isImageRes(f, rn))));
  }
  return resNameCache.get(name);
}
const isBinRes = (name, rn) => { resourceNames(name); const b = binResCache.get(name); return !!(b && b.has(rn)); };
function hexToText(h) {
  h = String(h || '').trim();
  if (!h || h.length % 2) return '';
  const b = new Uint8Array(h.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16) || 0;
  return new TextDecoder().decode(b);
}
function textToHex(t) {
  const b = new TextEncoder().encode(String(t || ''));
  let s = '';
  for (const x of b) s += (x < 16 ? '0' : '') + x.toString(16).toUpperCase();
  return s;
}

function parseXForm(attrs, isFinal, warnings) {
  const xf = newXForm({ variations: [], weight: isFinal ? 0 : 0.5 });
  const used = new Set();
  const get = (k) => { if (attrs.has(k)) { used.add(k); return attrs.get(k); } return null; };
  let v;
  if ((v = get('name')) !== null) xf.name = v;
  if ((v = get('weight')) !== null) xf.weight = num(v);
  if ((v = get('color_type')) !== null) xf.colorType = v;
  if ((v = get('color')) !== null) xf.color = num(v.split(/\s+/)[0]);
  // TARGET colour type: r g b in 0..1 (AbstractFlameReader: Tools.roundColor(255 * v))
  if ((v = get('targetcolor')) !== null) { const t = nums(v); xf.targetColor = [0, 1, 2].map(i => { const r = Math.trunc(255.0 * (t[i] || 0) + 0.5); return r < 0 ? 0 : r > 255 ? 255 : r; }); }
  if ((v = get('opacity')) !== null) xf.opacity = num(v);
  if ((v = get('symmetry')) !== null) xf.colorSymmetry = Math.max(-1, Math.min(1, num(v)));
  else if ((v = get('color_speed')) !== null) xf.colorSymmetry = Math.max(-1, Math.min(1, 1 - 2 * num(v))); // flam3 3.x
  if ((v = get('coefs')) !== null) xf.coefs = nums(v).slice(0, 6);
  if ((v = get('post')) !== null) xf.post = nums(v).slice(0, 6);
  if ((v = get('yzCoefs')) !== null) xf.yz = nums(v).slice(0, 6);
  if ((v = get('yzPost')) !== null) xf.yzPost = nums(v).slice(0, 6);
  if ((v = get('zxCoefs')) !== null) xf.zx = nums(v).slice(0, 6);
  if ((v = get('zxPost')) !== null) xf.zxPost = nums(v).slice(0, 6);
  if ((v = get('chaos')) !== null) xf.modWeights = nums(v);
  if ((v = get('material')) !== null) xf.material = num(v);            // solid rendering's material index
  if ((v = get('material_speed')) !== null) xf.materialSpeed = num(v);
  // flam3 'animate', 'var_color' etc. are ignored by JWildfire too
  for (const k of ['animate', 'var_color', 'plotmode']) get(k);
  // variations (attribute order defines application order, as in JWildfire)
  xf.unsupported = [];
  for (const [raw, val] of attrs) {
    if (used.has(raw) || XFORM_CORE.has(raw)) continue;
    const base = raw.includes('#') ? raw.slice(0, raw.indexOf('#')) : raw;
    const name = resolveName(base);
    if (hasVariation(name)) {
      const info = variationInfo(name);
      const params = {};
      used.add(raw);
      for (const p of info.params) {
        const pk = raw + '_' + p.name;
        if (attrs.has(pk)) { params[p.name] = num(attrs.get(pk)); used.add(pk); }
        else params[p.name] = p.value;
      }
      // a variation with a dynamic parameter list may have saved parameters that are hidden at its defaults
      if (isDynamicVariation(name)) for (const pn of allParamNames(name)) { const pk = raw + '_' + pn; if (!(pn in params) && attrs.has(pk)) { params[pn] = num(attrs.get(pk)); used.add(pk); } }
      const vr = { name, amount: num(val), params, priority: null };
      Object.defineProperty(vr, 'raw', { value: raw, enumerable: false, writable: true });   // for its motion curves
      // text resources (formulas of the plot variations), hex-encoded UTF-8 as JWildfire writes them
      const resNames = resourceNames(name);
      if (resNames) {
        vr.res = {};
        for (const rn of resNames) { const rk = raw + '_' + rn; if (attrs.has(rk)) { vr.res[rn] = isBinRes(name, rn) ? String(attrs.get(rk)).trim() : hexToText(attrs.get(rk)); used.add(rk); } }
      }
      const pr = raw + '_fx_priority';
      if (attrs.has(pr)) { vr.priority = parseInt(attrs.get(pr), 10); used.add(pr); }
      xf.variations.push(vr);
    } else if (isKnownUnsupported(base)) {
      // keep the raw attributes so saving round-trips them
      const kept = { raw, attrs: { [raw]: val } };
      used.add(raw);
      for (const [k2, v2] of attrs) if (k2.startsWith(raw + '_')) { kept.attrs[k2] = v2; used.add(k2); }
      xf.unsupported.push(kept);
      warnings.add(base);
    }
  }
  for (const [k, val] of attrs) if (!used.has(k)) xf.extra[k] = val;
  if (!xf.unsupported.length) delete xf.unsupported;
  // motion curves (engine/motion.js): the transform's ("weightCurve_…", "xyRotateCurve_…") and its variations'
  // ("<variation>_amountCurve_…", "<variation>_<param>_…")
  const xc = takeCurves(xf.extra, xformCurveNames());
  if (xc) xf.curves = xc;
  for (const v of xf.variations) {
    const vc = takeCurves(xf.extra, ['amount', ...Object.keys(v.params)], (n) => varCurvePrefix(v.raw, n));
    if (vc) v.curves = vc;
  }
  return xf;
}

function parsePalette(xml) {
  const pal = [];
  for (let i = 0; i < PALETTE_SIZE; i++) pal.push(null);
  // <color index rgb/>
  for (const c of elements(xml, 'color')) {
    const idx = parseInt(c.attrs.get('index') || '0', 10);
    const rgb = c.attrs.get('rgb');
    if (rgb && idx >= 0 && idx < PALETTE_SIZE) { const s = nums(rgb); pal[idx] = [Math.trunc(s[0] + 0.5), Math.trunc(s[1] + 0.5), Math.trunc(s[2] + 0.5)].map(x => Math.max(0, Math.min(255, x))); }
  }
  const pe = elements(xml, 'palette')[0];
  if (pe) {
    const hex = pe.body.replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
    if (hex.length % 6 === 0) {
      for (let i = 0, k = 0; i < hex.length && k < PALETTE_SIZE; i += 6, k++) pal[k] = [parseInt(hex.slice(i, i + 2), 16), parseInt(hex.slice(i + 2, i + 4), 16), parseInt(hex.slice(i + 4, i + 6), 16)];
    }
  }
  // fill gaps by interpolation (as RGBPalette.createRenderPalette)
  const have = pal.map((c, i) => c ? i : -1).filter(i => i >= 0);
  if (!have.length) return null;
  for (let i = 0; i < PALETTE_SIZE; i++) {
    if (pal[i]) continue;
    let l = i - 1; while (l >= 0 && !pal[l]) l--;
    let r = i + 1; while (r < PALETTE_SIZE && !pal[r]) r++;
    if (l >= 0 && r < PALETTE_SIZE) { const t = (i - l) / (r - l); pal[i] = [0, 1, 2].map(j => Math.trunc(pal[l][j] + (pal[r][j] - pal[l][j]) * t)); }
    else pal[i] = (l >= 0 ? pal[l] : pal[r]).slice();
  }
  return pal;
}

// Campfire up to 0.8.8 wrote cam_pitch / cam_yaw in degrees and the bank as cam_bank (degrees); JWildfire read them
// as radians, so its pitched flames came out wrong there (and JWildfire's in Campfire)
function legacyCampfireAngles(attrs) {
  const m = /^Campfire (\d+)\.(\d+)\.(\d+)/.exec(attrs.get('version') || '');
  return !!m && (+m[1] === 0 && (+m[2] < 8 || (+m[2] === 8 && +m[3] <= 8)));
}
function parseFlameAttrs(f, attrs) {
  const legacy = legacyCampfireAngles(attrs);
  for (const [k, val] of attrs) {
    if (k === 'cam_bank') { f.camBank = num(val); continue; } // Campfire up to 0.8.8
    const a = FLAME_ATTR_MAP.get(k);
    if (a) {
      if (a[1] === 'postSymmetryType') { if (POST_SYMMETRY_TYPES.includes(val)) f.postSymmetryType = val; continue; } // PostSymmetryType.valueOf
      f[a[1]] = a[2] === 'n' ? num(val) : a[2] === 'r' ? (legacy ? num(val) : num(val) * 180.0 / Math.PI) : a[2] === 'i' ? parseInt(val, 10) : val;
      continue;
    }
    const x = EXT_ATTR_MAP.get(k);
    if (x) {
      if (x[2] === 'e') { if (ENUM_VALUES[x[1]].includes(val)) f[x[1]] = val; else if (x[1] === 'camDOFShape') f.camDOFShape = 'BUBBLE'; }
      else f[x[1]] = x[2] === 'n' ? num(val) : x[2] === 'b' ? parseInt(val, 10) === 1 : parseInt(val, 10);
      continue;
    }
    if (k === 'size') { const s = nums(val); f.width = Math.max(1, Math.round(s[0])); f.height = Math.max(1, Math.round(s[1])); continue; }
    if (k === 'center') { const s = nums(val); f.centreX = s[0]; f.centreY = s[1]; continue; }
    if (k === 'background') { const s = nums(val); f.bgColor = [0, 1, 2].map(j => roundColor(255 * (s[j] || 0))); continue; }
    if (k === 'bg_transparency') { f.bgTransparency = parseInt(val, 10) === 1; continue; }
    if (isSolidAttr(k)) continue; // solid rendering: read together below
    if (k === 'new_linear' || k === 'preserve_z') { if (k === 'preserve_z') f.preserveZ = val === '1'; f.extra[k] = val; continue; }
    f.extra[k] = val;
  }
  readSolidAttrs(f, attrs);
  // the animation (JWildfire's frame, frame_count, fps) and the flame's motion curves
  for (const [a, k] of [['frame', 'frame'], ['frame_count', 'frameCount'], ['fps', 'fps']]) {
    if (a in f.extra) { const v = parseInt(f.extra[a], 10); if (v > 0) f[k] = v; delete f.extra[a]; }
  }
  const fc = takeCurves(f.extra, FLAME_PROPS.map(p => p[0]));
  if (fc) f.curves = fc;
  if (!(f.spatialOversampling >= 1)) f.spatialOversampling = 1;
  if (f.spatialOversampling > 6) f.spatialOversampling = 6;
}

// parse all flames in an XML string. returns {flames:[...], warnings:[unsupported variation names]}
export function parseFlames(xml) {
  const warnings = new Set();
  const flames = [];
  const jwf = elements(xml, 'jwf-flame');
  for (const fe of jwf) {
    const f = jwfDefaultSize(newFlame());
    f.layers = [];
    parseFlameAttrs(f, fe.attrs);
    for (const le of elements(fe.body, 'layer')) {
      const layer = newLayer();
      const la = le.attrs;
      if (la.has('weight')) layer.weight = num(la.get('weight'));
      if (la.has('density')) layer.density = num(la.get('density'));
      if (la.has('visible')) layer.visible = parseInt(la.get('visible'), 10) === 1;
      if (la.has('name')) layer.name = la.get('name');
      for (const [k, v] of la) if (!['weight', 'density', 'visible', 'name'].includes(k)) layer.extra[k] = v;
      const lc = takeCurves(layer.extra, LAYER_PROPS.map(p => p[0]));
      if (lc) layer.curves = lc;
      fillLayer(layer, le.body, warnings);
      f.layers.push(layer);
    }
    if (!f.layers.length) f.layers.push(newLayer());
    flames.push(f);
  }
  if (!jwf.length) {
    for (const fe of elements(xml, 'flame')) {
      const f = jwfDefaultSize(newFlame());
      parseFlameAttrs(f, fe.attrs);
      // flam3 defaults that differ from JWildfire when absent
      fillLayer(f.layers[0], fe.body, warnings);
      flames.push(f);
    }
  }
  return { flames, warnings: [...warnings] };
}

function fillLayer(layer, body, warnings) {
  // xforms (avoid matching <xform inside <finalxform)
  layer.xforms = elements(body, 'xform').map(e => parseXForm(e.attrs, false, warnings));
  layer.finalXForms = elements(body, 'finalxform').map(e => parseXForm(e.attrs, true, warnings));
  const pal = parsePalette(body);
  if (pal) layer.palette = pal;
}

// ------------------------------------------------------------------ writing
const fmt = (v) => {
  if (typeof v !== 'number') return String(v);
  if (!isFinite(v)) return '0';
  if (Number.isInteger(v)) return String(v);
  return String(v);
};
const attr = (k, v) => ` ${k}="${esc(v)}"`;

function xformXML(xf, tag, isFinal) {
  let s = '<' + tag;
  if (xf.name) s += attr('name', xf.name);
  s += attr('weight', fmt(xf.weight));
  if (xf.colorType) s += attr('color_type', xf.colorType);
  // JWildfire writes targetcolor instead of color for a TARGET transform; both here, so Color survives a round trip
  if (xf.colorType === 'TARGET') { const t = xf.targetColor || [0, 0, 0]; s += attr('targetcolor', t.map(c => fmt(c / 255.0)).join(' ')); }
  s += attr('color', fmt(xf.color));
  s += attr('symmetry', fmt(xf.colorSymmetry));
  if (Math.abs(xf.opacity - 1) > 1e-8) s += attr('opacity', fmt(xf.opacity));
  if (xf.material || xf.materialSpeed) s += attr('material', fmt(xf.material || 0)) + attr('material_speed', fmt(xf.materialSpeed || 0));
  // variations, duplicates get #index suffixes
  const seen = new Map();
  for (const v of xf.variations) {
    const n = seen.get(v.name) || 0; seen.set(v.name, n + 1);
    const raw = n ? `${v.name}#${n}` : v.name;
    s += attr(raw, fmt(v.amount));
    // as JWildfire: the parameters that apply (a dynamic variation hides the others, which keep their values here)
    if (isDynamicVariation(v.name)) for (const p of visibleParams(v.name, v.params)) s += attr(raw + '_' + p.name, fmt(p.value));
    else for (const [pn, pv] of Object.entries(v.params || {})) s += attr(raw + '_' + pn, fmt(pv));
    if (v.priority !== null && v.priority !== undefined) s += attr(raw + '_fx_priority', String(v.priority));
    for (const [n, c] of Object.entries(v.curves || {})) for (const [k, val] of curveAttrs(varCurvePrefix(raw, n), c)) s += attr(k, val);
    for (const [rn, rv] of Object.entries(v.res || {})) s += attr(raw + '_' + rn, isBinRes(v.name, rn) ? String(rv) : textToHex(rv));
  }
  for (const u of xf.unsupported || []) for (const [k, v] of Object.entries(u.attrs)) s += attr(k, v);
  s += attr('coefs', xf.coefs.map(fmt).join(' '));
  if (!isIdentity(xf.post)) s += attr('post', xf.post.map(fmt).join(' '));
  if (!isIdentity(xf.yz)) s += attr('yzCoefs', xf.yz.map(fmt).join(' '));
  if (!isIdentity(xf.yzPost)) s += attr('yzPost', xf.yzPost.map(fmt).join(' '));
  if (!isIdentity(xf.zx)) s += attr('zxCoefs', xf.zx.map(fmt).join(' '));
  if (!isIdentity(xf.zxPost)) s += attr('zxPost', xf.zxPost.map(fmt).join(' '));
  if (!isFinal && xf.modWeights && xf.modWeights.some(w => Math.abs(w - 1) > 1e-8)) s += attr('chaos', xf.modWeights.map(fmt).join(' '));
  for (const [n, c] of Object.entries(xf.curves || {})) for (const [k, v] of curveAttrs(curvePrefix(n), c)) s += attr(k, v);
  for (const [k, v] of Object.entries(xf.extra || {})) s += attr(k, v);
  return s + '/>';
}

function paletteXML(pal) {
  let hex = '';
  pal.forEach((c, i) => {
    hex += c.map(x => Math.max(0, Math.min(255, x | 0)).toString(16).toUpperCase().padStart(2, '0')).join('');
    if ((i + 1) % 12 === 0) hex += '\n';
  });
  return `<palette count="${pal.length}" format="RGB">\n${hex}\n</palette>`;
}

function flameAttrsXML(f, appVersion) {
  let s = '';
  if (f.name) s += attr('name', f.name);
  s += attr('version', 'Campfire ' + appVersion);
  s += attr('size', `${f.width} ${f.height}`);
  s += attr('center', `${fmt(f.centreX)} ${fmt(f.centreY)}`);
  s += attr('background', f.bgColor.map(c => fmt(c / 255)).join(' '));
  s += attr('bg_transparency', f.bgTransparency ? '1' : '0');
  const skip = new Set(['name']);
  for (const [a, k, kind] of FLAME_ATTRS) {
    if (skip.has(a) || a === 'cam_perspective') continue;
    if (a === 'post_symmetry_type' && f.postSymmetryType === 'NONE') continue;
    if (a.startsWith('post_symmetry_') && a !== 'post_symmetry_type' && f.postSymmetryType === 'NONE') continue;
    s += attr(a, kind === 's' ? f[k] : kind === 'r' ? fmt(f[k] * Math.PI / 180.0) : fmt(f[k]));
  }
  const D = extensionDefaults();
  for (const [a, k, kind, g] of EXT_ATTRS) {
    if (!extGroupOn(f, g)) continue;
    const v = f[k] === undefined ? D[k] : f[k];
    s += attr(a, kind === 'e' ? v : kind === 'b' ? (v ? '1' : '0') : kind === 'i' ? String(v | 0) : fmt(v));
  }
  s += writeSolidAttrs(f, attr, fmt);
  // the animation: written when the flame has one (motion curves or a frame count / rate of its own)
  const curves = Object.entries(f.curves || {}).flatMap(([n, c]) => curveAttrs(curvePrefix(n), c));
  const anim = curves.length || f.layers.some(L => L.curves && Object.keys(L.curves).length) || f.layers.some(L => [...L.xforms, ...L.finalXForms].some(x => (x.curves && Object.keys(x.curves).length) || x.variations.some(v => v.curves && Object.keys(v.curves).length)));
  if (anim || (f.frameCount && f.frameCount !== DEFAULT_FRAME_COUNT) || (f.fps && f.fps !== DEFAULT_FPS) || (f.frame && f.frame !== 1)) {
    s += attr('frame', String(f.frame || 1)) + attr('frame_count', String(f.frameCount || DEFAULT_FRAME_COUNT)) + attr('fps', String(f.fps || DEFAULT_FPS));
  }
  for (const [k, v] of curves) s += attr(k, v);
  for (const [k, v] of Object.entries(f.extra || {})) if (!s.includes(` ${k}="`) && !isSolidAttr(k)) s += attr(k, v);
  if (!('preserve_z' in (f.extra || {}))) s += attr('preserve_z', f.preserveZ ? '1' : '0');
  return s;
}

export function flameToXML(f, appVersion = '0.14.0') {
  if (f.layers.length === 1) {
    const L = f.layers[0];
    let s = `<flame${flameAttrsXML(f, appVersion)}>\n`;
    for (const xf of L.xforms) s += '  ' + xformXML(xf, 'xform', false) + '\n';
    for (const xf of L.finalXForms) s += '  ' + xformXML(xf, 'finalxform', true) + '\n';
    s += '  ' + paletteXML(L.palette).replace(/\n/g, '\n  ') + '\n</flame>\n';
    return s;
  }
  let s = `<jwf-flame${flameAttrsXML(f, appVersion)}>\n`;
  for (const L of f.layers) {
    const lc = Object.entries(L.curves || {}).flatMap(([n, c]) => curveAttrs(curvePrefix(n), c)).map(([k, v]) => attr(k, v)).join('');
    s += `  <layer${attr('weight', fmt(L.weight))}${attr('density', fmt(L.density))}${attr('visible', L.visible ? '1' : '0')}${L.name ? attr('name', L.name) : ''}${lc}>\n`;
    for (const xf of L.xforms) s += '    ' + xformXML(xf, 'xform', false) + '\n';
    for (const xf of L.finalXForms) s += '    ' + xformXML(xf, 'finalxform', true) + '\n';
    s += '    ' + paletteXML(L.palette).replace(/\n/g, '\n    ') + '\n  </layer>\n';
  }
  return s + '</jwf-flame>\n';
}

export function flamesToXML(flames, appVersion) {
  if (flames.length === 1) return flameToXML(flames[0], appVersion);
  return '<flames>\n' + flames.map(f => flameToXML(f, appVersion)).join('') + '</flames>\n';
}

// .map (Fractint) / .ugr gradient files -> list of {name, palette}
export function parseGradientFile(text, fileName = '') {
  const out = [];
  if (/\.map$/i.test(fileName) || /^\s*\d+\s+\d+\s+\d+/.test(text)) {
    const cols = [];
    for (const line of text.split(/\r?\n/)) {
      const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)/);
      if (m) cols.push([+m[1], +m[2], +m[3]]);
    }
    if (cols.length) out.push({ name: fileName.replace(/\.\w+$/, ''), palette: resamplePalette(cols) });
    return out;
  }
  // .ugr / .gradient: name { ... index=N color=BGRint ... }
  const re = /([^\s{}]+)\s*\{([\s\S]*?)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const keys = [];
    const kr = /index=(-?\d+)\s+color=(-?\d+)/g;
    let k;
    while ((k = kr.exec(m[2]))) {
      const c = parseInt(k[2], 10) >>> 0;
      keys.push([parseInt(k[1], 10), [c & 255, (c >> 8) & 255, (c >> 16) & 255]]);
    }
    if (keys.length < 1) continue;
    keys.sort((a, b) => a[0] - b[0]);
    const pal = [];
    for (let i = 0; i < PALETTE_SIZE; i++) {
      const x = i * 400 / PALETTE_SIZE;
      let a = keys[keys.length - 1], b = keys[0], ax = a[0] - 400, bx = b[0];
      for (let q = 0; q < keys.length; q++) {
        if (keys[q][0] <= x) { a = keys[q]; ax = keys[q][0]; b = keys[(q + 1) % keys.length]; bx = q + 1 < keys.length ? keys[q + 1][0] : keys[0][0] + 400; }
      }
      if (x < keys[0][0]) { a = keys[keys.length - 1]; ax = a[0] - 400; b = keys[0]; bx = b[0]; }
      const t = bx > ax ? (x - ax) / (bx - ax) : 0;
      pal.push([0, 1, 2].map(j => Math.round(a[1][j] + (b[1][j] - a[1][j]) * t)));
    }
    out.push({ name: m[1], palette: pal });
  }
  return out;
}

export function resamplePalette(cols) {
  if (cols.length === PALETTE_SIZE) return cols.map(c => c.slice());
  const pal = [];
  for (let i = 0; i < PALETTE_SIZE; i++) {
    const x = i * (cols.length - 1) / (PALETTE_SIZE - 1);
    const a = Math.floor(x), b = Math.min(cols.length - 1, a + 1), t = x - a;
    pal.push([0, 1, 2].map(j => Math.round(cols[a][j] + (cols[b][j] - cols[a][j]) * t)));
  }
  return pal;
}
