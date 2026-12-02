// dof.js — depth of field on the CPU: JWildfire's FlameRendererView.project (the DOF part of the 3D camera) and
// its blur shapes (render/dof/*DOFBlurShape.java). The shapes move only where a point lands: the colour plotted
// is the one the point had before the camera (DefaultPointProjector plots its untransformed copy's colour).
import { XYZPoint } from './variations/varbase.js';
import { createVariation, applyResources } from './variations/registry.js';
import { newXForm } from './flame.js';
import { DOF_SHAPES, dofActive, dofShapeOf, dofParams, dofVariation } from './dofshapes.js';

const EPS = 1e-8; // MathLib.EPSILON

// GfxMathLib.smootherstep
function smootherstep(e0, e1, x) {
  x = (x - e0) / (e1 - e0);
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * x * (x * (x * 6 - 15) + 10);
}

// a JWildfire "new XForm()" as the variations see it (identity affine), owned by an empty layer
function plainXForm() {
  const m = newXForm();
  const layer = { getXForms: () => [], getFinalXForms: () => [], getPalette: () => [], getWeight: () => 1 };
  const c = m.coefs, p = m.post;
  const o = { getOwner: () => layer, getColor: () => m.color, getColorSymmetry: () => m.colorSymmetry, getWeight: () => m.weight, getOpacity: () => m.opacity };
  ['00', '01', '10', '11', '20', '21'].forEach((s, i) => {
    o['getXYCoeff' + s] = () => c[i]; o['getXYPostCoeff' + s] = () => p[i];
    for (const k of ['YZ', 'YZPost', 'ZX', 'ZXPost']) o['get' + k + 'Coeff' + s] = () => [1, 0, 0, 1, 0, 0][i];
  });
  for (const k of ['XY', 'XYPost', 'YZ', 'YZPost', 'ZX', 'ZXPost']) o['isHas' + k + 'Coeffs'] = () => false;
  return { proxy: o, layer };
}

/**
 * The flame's DOF, or null when it's off: { apply(cx, cy, cz, zr, out) } puts the projected (x, y) of the camera
 * point (cx, cy, cz) into out[0], out[1] (FlameRendererView.project from "if (useDOF)" on). rnd is the render's
 * generator; the shape's variation draws from ctx, which shares it (as FlameTransformationContext does).
 */
export function createDOF(flame, ctx, rnd, warnings) {
  if (!dofActive(flame)) return null;
  const name = dofShapeOf(flame), sh = DOF_SHAPES[name];
  const camDOF_10 = 0.1 * flame.camDOF;
  const scale = (Number(flame.camDOFScale ?? 1) || 0) * (sh.scaleMod || 1), rotate = Number(flame.camDOFAngle) || 0;
  let fade = Number(flame.camDOFFade) || 0; fade = fade < 0 ? 0 : fade > 1 ? 1 : fade;
  const sina = Math.sin(rotate * 2 * Math.PI / 360.0), cosa = Math.cos(rotate * 2 * Math.PI / 360.0);
  const legacy = !flame.newCamDOF;
  const area = Number(flame.camDOFArea ?? 0.5), fadeArea = area / 2.25, areaMinusFade = area - fadeArea;
  const expo = Number(flame.camDOFExponent ?? 2) || 2;
  const fx = Number(flame.focusX) || 0, fy = Number(flame.focusY) || 0, fz = Number(flame.focusZ) || 0, camZ = Number(flame.camZ) || 0;
  const doFade = () => fade <= EPS ? 1.0 : fade >= 1.0 - EPS ? rnd() : (rnd() <= fade ? rnd() : 1.0);

  // the shape's variation, set up as its prepare() does
  let fnc = null, xf = null, width = 1;
  if (sh.v) {
    const mv = dofVariation(flame);
    fnc = createVariation(sh.v);
    if (!fnc) { if (warnings) warnings.add('DOF shape ' + name + ': no ' + sh.v); return null; }
    try {
      applyResources(fnc, mv.res);
      for (let k = 0; k < 2; k++) for (const [pn, pv] of Object.entries(mv.params)) { try { fnc.setParameter(pn, pv); } catch (e) { } }
      if (mv.after) for (const [pn, pv] of Object.entries(mv.after)) fnc.setParameter(pn, pv);
      xf = plainXForm();
      if (sh.initFirst) { fnc.init(ctx, xf.layer, xf.proxy, 1.0); fnc.initOnce(ctx, xf.layer, xf.proxy, 1.0); }
      else { fnc.initOnce(ctx, xf.layer, xf.proxy, 1.0); fnc.init(ctx, xf.layer, xf.proxy, 1.0); }
    } catch (e) { if (warnings) warnings.add('DOF shape ' + name + ' failed to init'); return null; }
    if (sh.kind === 'rect') width = dofParams(flame).width;
  }
  const s = new XYZPoint(), d = new XYZPoint(), src = new XYZPoint();
  const turn = (ox, oy) => { // AbstractDOFBlurShape.rotate about (ox, oy)
    if (Math.abs(rotate) > EPS) {
      const dx = d.x - ox, dy = d.y - oy;
      d.x = ox + (dx * cosa - dy * sina); d.y = oy + (dx * sina + dy * cosa);
    }
  };
  // applyDOFAndCamera
  const blur = (dist, zr, out) => {
    if (sh.kind === 'bubble') {
      const dr = doFade() * camDOF_10 * dist * scale;
      const a = 2.0 * Math.PI * rnd();
      out[0] = (src.x + dr * Math.cos(a)) / zr; out[1] = (src.y + dr * Math.sin(a)) / zr;
      return;
    }
    s.assign(src); d.assign(src);
    const proxy = xf.proxy;
    switch (sh.kind) {
      case 'add': case 'rect': {
        let dr = camDOF_10 * dist * scale * doFade();
        if (sh.abs) dr = Math.abs(dr);
        fnc.transform(ctx, proxy, s, d, dr);
        if (sh.kind === 'rect') d.x = s.x + (d.x - s.x) * width;
        if (sh.rot) turn(s.x, s.y);
        break;
      }
      case 'unit': {
        const f = doFade();
        const dr = Math.abs(camDOF_10 * dist * scale * (sh.fadeOnce ? f : doFade()));
        s.x = (1.0 - 2.0 * rnd()) * f; s.y = (1.0 - 2.0 * rnd()) * f; s.invalidate();
        fnc.transform(ctx, proxy, s, d, dr);
        turn(src.x, src.y);
        break;
      }
      case 'flower': {
        const dr = Math.abs(camDOF_10 * dist * scale * doFade()) * 2;
        s.clear();
        s.x = 1.0 - 2.0 * rnd(); s.y = 1.0 - 2.0 * rnd();
        fnc.transform(ctx, proxy, s, d, dr);
        turn(src.x, src.y);
        break;
      }
      case 'taurus': {
        const f = doFade();
        const dr = Math.abs(camDOF_10 * dist * scale * f) * 0.25;
        s.x = (2.0 * Math.PI - 4.0 * rnd() * Math.PI) * f; s.y = (2.0 * Math.PI - 4.0 * rnd() * Math.PI) * f; s.invalidate();
        fnc.transform(ctx, proxy, s, d, dr);
        turn(src.x, src.y);
        break;
      }
      case 'subflame': {
        const dr = camDOF_10 * dist * scale * doFade();
        fnc.transform(ctx, proxy, s, d, 1.0);
        d.x = (d.x - src.x) * Math.abs(dr) + src.x;
        d.y = (d.y - src.y) * Math.abs(dr) + src.y;
        turn(src.x, src.y);
        break;
      }
    }
    out[0] = d.x / zr; out[1] = d.y / zr;
  };
  return {
    shape: name,
    apply(cx, cy, cz, zr, out) {
      src.clear(); src.x = cx; src.y = cy; src.z = cz;
      if (legacy) {
        const zdist = camZ - cz;
        if (zdist > 0.0) { blur(zdist, zr, out); return; }
      } else {
        const xd = cx - fx, yd = cy - fy, zd = cz - fz;
        const dist = Math.pow(xd * xd + yd * yd + zd * zd, 1.0 / expo);
        if (dist > area) { blur(dist, zr, out); return; }
        if (dist > areaMinusFade) { blur(smootherstep(0.0, 1.0, (dist - areaMinusFade) / fadeArea) * dist, zr, out); return; }
      }
      out[0] = cx / zr; out[1] = cy / zr; // applyOnlyCamera
    },
  };
}
