// dofshapes.js — JWildfire's depth-of-field blur shapes (render/dof/*DOFBlurShape.java, DOFBlurShapeType): what
// each one is called, which variation draws it, its parameters (the flame's cam_dof_param1..6, in JWildfire's
// order) and the values JWildfire's editor sets when the shape is chosen (setDefaultParams). Data only, so the
// image loader can see a DOF brush stroke without pulling in the engine; engine/dof.js runs the shapes.

const TWO_PI = 2.0 * Math.PI;

// kind: how the shape feeds its variation (each mirrors one applyDOFAndCamera)
//   bubble   a random direction at distance dr (BubbleDOFBlurShape)
//   add      the variation at amount dr on the camera point (SineBlur, StarBlur, NBlur, Heart, Snowflake, PerlinNoise, BrushStroke)
//   rect     square at amount dr, its x offset scaled by width (RectDOFBlurShape)
//   unit     the variation's input a random point of [-fade, fade]^2, amount |dr| (Cloverleaf, CannabisCurve; fadeOnce:
//            CannabisCurve's dr reuses that fade, Cloverleaf's draws another)
//   flower   the input a random point of [-1, 1]^2 (cleared), amount 2|dr|
//   taurus   the input a random point of [-2pi, 2pi]^2 * fade, amount |dr| / 4
//   subflame the sub-flame at amount 1, its offset scaled by |dr|
// rot: false (no rotation step), 'dst' (rotate(s, d): about the camera point) or 'src' (rotate(pSrc, d), the same
// point: the shapes that overwrite s.x / s.y rotate about the original); abs: dr = |...| (HeartDOFBlurShape)
export const DOF_SHAPES = {
  BUBBLE: { kind: 'bubble', params: [], defaults: { fade: 1, scale: 1, angle: 0, p: [] } },
  BRUSH_STROKE: {
    kind: 'add', v: 'post_brush_stroke_wf', rot: 'dst', fixed: { blend: 0 }, scaleMod: 10, // getScaleModifier
    params: ['BRUSH1', 'BRUSH2', 'BRUSH3', 'variation_rotation', 'variation_zoom', 'variation_position'],
    brushes: 3, // the first three parameters are brush numbers (1..245, 0 = none) that become the brush list
    defaults: { fade: 0, scale: 1, angle: 0, p: [1, 0, 0, TWO_PI, 0.8, 0.5] },
  },
  CANNABISCURVE: { kind: 'unit', v: 'cannabiscurve_wf', rot: 'src', fixed: { filled: 1 }, fadeOnce: true, params: [], defaults: { fade: 0, scale: 1, angle: 0, p: [] } },
  CLOVERLEAF: { kind: 'unit', v: 'cloverleaf_wf', rot: 'src', fixed: { filled: 1 }, params: [], defaults: { fade: 0, scale: 1, angle: 0, p: [] } },
  FLOWER: { kind: 'flower', v: 'flower', rot: 'src', params: ['holes', 'petals'], defaults: { fade: 0, scale: 1, angle: 30, p: [0.4, 7] } },
  PERLIN_NOISE: {
    kind: 'add', v: 'dc_perlin', rot: 'dst', initFirst: true, // PerlinNoiseDOFBlurShape calls init before initOnce
    params: ['shape', 'amps', 'freqs', 'centre', 'range'], defaults: { fade: 0, scale: 1, angle: 30, p: [0, 0.2, 2, 0.25, 0.5] },
  },
  RECT: { kind: 'rect', v: 'square', rot: 'dst', params: ['width'], defaults: { fade: 0, scale: 1, angle: 0, p: [0.67] } },
  SINEBLUR: { kind: 'add', v: 'sineblur', rot: false, params: ['power'], defaults: { fade: 0, scale: 1, angle: 0, p: [1.4] } },
  STARBLUR: { kind: 'add', v: 'starblur', rot: 'dst', params: ['power', 'range'], defaults: { fade: 0, scale: 1, angle: 0, p: [5, 0.40162283177245455973959534526548] } },
  TAURUS: { kind: 'taurus', v: 'taurus', rot: 'src', params: ['r', 'n', 'inv', 'sor'], defaults: { fade: 0, scale: 1, angle: 30, p: [3, 5, 1.5, 1] } },
  NBLUR: {
    kind: 'add', v: 'nBlur', rot: 'dst', params: ['numEdges', 'numStripes', 'ratioStripes', 'ratioHole', 'circumCircle'],
    defaults: { fade: 0, scale: 1, angle: 0, p: [3, 0, 1, 0, 0] },
  },
  HEART: { kind: 'add', v: 'xheart_blur_wf', rot: 'dst', abs: true, params: ['angle', 'ratio'], defaults: { fade: 0, scale: 1, angle: 0, p: [0, 0] } },
  SNOWFLAKE: {
    kind: 'add', v: 'snowflake_wf', rot: 'dst', fixed: { buffer_size: 256 }, fixedAfter: true,
    params: ['max_iter', 'bg_freeze_level', 'fg_freeze_speed', 'diffusion_speed', 'rnd_bg_noise', 'seed'],
    defaults: { fade: 0, scale: 1, angle: 0, p: [500, 0.5, 0.0005, 0.01, 0.25, 333] },
  },
  SUB_FLAME: {
    kind: 'subflame', v: 'subflame_wf', rot: 'src', params: ['flame', 'flame_colors', 'offset_x', 'offset_y'], skip: 2,
    defaults: { fade: 0, scale: 1, angle: 0, p: [1, 0, 0, 0] },
  },
};
export const DOF_SHAPE_NAMES = Object.keys(DOF_SHAPES);

// display names for the editor
export const DOF_SHAPE_LABELS = {
  BUBBLE: 'Bubble', BRUSH_STROKE: 'Brush stroke', CANNABISCURVE: 'Cannabis curve', CLOVERLEAF: 'Cloverleaf', FLOWER: 'Flower',
  PERLIN_NOISE: 'Perlin noise', RECT: 'Rectangle', SINEBLUR: 'Sine blur', STARBLUR: 'Star blur', TAURUS: 'Taurus', NBLUR: 'N-blur',
  HEART: 'Heart', SNOWFLAKE: 'Snowflake', SUB_FLAME: 'Sub-flame',
};

export function dofActive(f) { return Math.abs(f.camDOF || 0) > 1e-8; }

export function dofShapeOf(f) { return DOF_SHAPES[f.camDOFShape] ? f.camDOFShape : 'BUBBLE'; }

// the flame's DOF parameters by name (AbstractDOFBlurShape.assignParams)
export function dofParams(f) {
  const sh = DOF_SHAPES[dofShapeOf(f)], out = {};
  sh.params.forEach((n, i) => { out[n] = Number(f['camDOFParam' + (i + 1)]) || 0; });
  return out;
}

// JWildfire's PainterlyStyleMutation.formatBrushId: "%03d"
const brushId = (x) => { const n = Math.trunc(x); return n > 0 && n <= 245 ? String(n).padStart(3, '0') : null; };

// the blur shape's variation as model data ({ name, params, res }), or null (bubble / DOF off): what the image
// loader fetches pictures for, and what engine/dof.js instantiates
export function dofVariation(f) {
  if (!dofActive(f)) return null;
  const name = dofShapeOf(f), sh = DOF_SHAPES[name];
  if (!sh.v) return null;
  const p = dofParams(f), params = {}, res = {};
  sh.params.forEach((n, i) => {
    if (sh.brushes && i < sh.brushes) return;
    if (sh.skip && i < sh.skip) return;
    if (sh.kind === 'rect') return; // width is the shape's own
    params[n] = p[n];
  });
  if (sh.fixed && !sh.fixedAfter) Object.assign(params, sh.fixed);
  if (sh.brushes) {
    const ids = sh.params.slice(0, sh.brushes).map(n => brushId(p[n])).filter(Boolean);
    if (ids.length) res.brush_list = ids.join(', ');
  }
  return { name: sh.v, amount: 1, params, res, after: sh.fixedAfter ? sh.fixed : null };
}

// JWildfire's setDefaultParams for a shape (what the editor does when the shape is picked)
export function applyDOFShapeDefaults(f, name) {
  const sh = DOF_SHAPES[name] || DOF_SHAPES.BUBBLE;
  f.camDOFShape = DOF_SHAPES[name] ? name : 'BUBBLE';
  f.camDOFFade = sh.defaults.fade; f.camDOFScale = sh.defaults.scale; f.camDOFAngle = sh.defaults.angle;
  for (let i = 0; i < sh.defaults.p.length; i++) f['camDOFParam' + (i + 1)] = sh.defaults.p[i];
  if (name === 'BRUSH_STROKE') { // a random brush or three, as getRandomBrushId
    const r = () => 1 + Math.floor(Math.random() * 245);
    f.camDOFParam1 = r(); f.camDOFParam2 = Math.random() > 0.25 ? r() : 0; f.camDOFParam3 = Math.random() > 0.75 ? r() : 0;
  }
}
