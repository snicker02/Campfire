// flame.js — flame data model (plain JSON-able objects), mirroring JWildfire's Flame/Layer/XForm.

import { solidDefaults } from './solid.js';

export const PALETTE_SIZE = 256;

export function identity6() { return [1, 0, 0, 1, 0, 0]; }

export function newVariation(name, amount = 1, params = {}) {
  return { name, amount, params: { ...params }, priority: null };
}

export function newXForm(opts = {}) {
  return {
    name: '',
    weight: 0.5,
    color: 0,
    colorSymmetry: 0,
    colorType: null,            // null = JWF default (DIFFUSION for xforms, NONE for finals)
    targetColor: [0, 0, 0],     // TARGET colour type: the colour points move towards (0..255, XForm.targetColor)
    opacity: 1,
    material: 0, materialSpeed: 0, // solid rendering: the material index each point takes (as colour / symmetry)
    coefs: identity6(),         // xyCoeff00 01 10 11 20 21
    post: identity6(),
    yz: identity6(), yzPost: identity6(),
    zx: identity6(), zxPost: identity6(),
    modWeights: [],             // xaos "to" multipliers; missing entries mean 1
    variations: [newVariation('linear3D', 1)], // (linear3D: as linear in 2D, and it carries z)
    extra: {},                  // unknown attributes, preserved on save
    ...opts,
  };
}

export function newLayer() {
  return {
    name: '', weight: 1, density: 1, visible: true,
    palette: defaultPalette(),
    xforms: [], finalXForms: [],
    extra: {},
  };
}

// JWildfire's Flame defaults (Flame.java): what a .flame file without size / scale, or a script's new Flame(), means
export function jwfDefaultSize(f) { f.width = 800; f.height = 600; f.pixelsPerUnit = 50; return f; }

export function newFlame() {
  return {
    name: '',
    // Campfire's default view: 1920x1080, at the scale JWildfire's 800x600 default shows (50 px/unit at 800 wide).
    // Flames read from files and JWildfire scripts' new Flame() start from JWildfire's own 800x600 (jwfDefaultSize)
    width: 1920, height: 1080,
    centreX: 0, centreY: 0, pixelsPerUnit: 120, camZoom: 1,
    camRoll: 0, camPitch: 0, camYaw: 0, camBank: 0, camPerspective: 0,
    camPosX: 0, camPosY: 0, camPosZ: 0, camZ: 0,
    brightness: 4, contrast: 1, gamma: 4, gammaThreshold: 0.01, vibrancy: 1,
    whiteLevel: 200, saturation: 1, lowDensityBrightness: 0.24,
    balanceRed: 1, balanceGreen: 1, balanceBlue: 1,
    foregroundOpacity: 1,
    bgColor: [0, 0, 0], bgTransparency: false,
    spatialFilterRadius: 0.75, spatialFilterKernel: 'SINEPOW10', spatialFilterSharpness: 4, spatialFilterLowDensity: 0.025,
    spatialOversampling: 1,
    sampleDensity: 500,   // the final render's Quality for a new flame (JWildfire's default is 100)
    antialiasAmount: 0, antialiasRadius: 0,
    postSymmetryType: 'NONE', postSymmetryOrder: 3, postSymmetryCentreX: 0, postSymmetryCentreY: 0, postSymmetryDistance: 1, postSymmetryRotation: 6,
    ...extensionDefaults(),
    preserveZ: false,
    // the animation (JWildfire's frame, frame_count, fps; the motion curves are in engine/motion.js)
    frame: 1, frameCount: 100, fps: 25,
    layers: [newLayer()],
    extra: {},
  };
}

// Brad Stefanov's JWildfire extensions v1.15: post symmetry groups, Cut, conformal maps, relief, contours and
// trail mode, with JWildfire's defaults (Flame.reset*Settings); a flame read from a file starts from these too
export function extensionDefaults() {
  return {
    postSymmetryAspect: 1.0, postSymmetryAngle: 75.0, postSymmetryCut: false, postSymmetryHyperP: 7, postSymmetryHyperQ: 3,
    postSymmetrySpaceGroup: 225, postSymmetryLayers: 1, postSymmetryCRatio: 1.0, postSymmetryPhason: 0.0, postSymmetryPhasonAngle: 0.0,
    postSymmetryHyperView: 'DISK', postSymmetryTilt: 0.0, postSymmetryPan: 0.0, postSymmetryPanAngle: 0.0, postSymmetryCutAngle: 20.0,
    postSymmetryCutOffset: 0.25, postSymmetryGap: 0.0,
    conformalType: 'NONE', conformalTwist: 1, conformalCut: true, conformalEven: true, conformalCentreX: 0.0, conformalCentreY: 0.0,
    conformalScale: 1.0, conformalRotation: 0.0, conformalRatio: 4.0, conformalInnerRadius: 0.5, conformalZoom: 0.0, conformalPoleX: 2.0, conformalPoleY: 0.0,
    reliefEnabled: false, reliefDepth: 10.0, reliefSoftness: 2.0, reliefAzimuth: 135.0, reliefElevation: 45.0, reliefAmbient: 0.3,
    reliefSpecular: 0.4, reliefShininess: 24.0, reliefTint: 0.0,
    contourMode: 'OFF', contourLineColor: 'GRADIENT', contourPaper: false, contourLevels: 12, contourSoftness: 4.0, contourThreshold: 0.05, contourLineWidth: 1.0,
    toonEnabled: false, toonLevels: 5, toonSoftness: 3.0, toonThreshold: 0.04, toonLineWidth: 4.0, toonLineColor: 'BLACK',
    toonFlat: 0.85, toonSaturation: 1.4, toonBackground: 0.0, toonPastel: 0.55,
    trailMode: 'OFF', trailSamples: 8, trailMaxLength: 0.0, trailTail: 1.0, trailFade: 0.0, trailPoints: true, trailParam1: 0.0, trailParam2: 0.0,
    // depth of field (Flame.resetDOFSettings / resetBokehSettings): amount; legacy (blur by depth in front of camZ) or
    // new (blur by distance from the focus point, sharp within the area); the blur shape (engine/dofshapes.js) with
    // the bubble's own defaults
    camDOF: 0.0, newCamDOF: false, focusX: 0.0, focusY: 0.0, focusZ: 0.0, camDOFArea: 0.5, camDOFExponent: 2.0,
    camDOFShape: 'BUBBLE', camDOFScale: 1.0, camDOFAngle: 0.0, camDOFFade: 1.0,
    camDOFParam1: 0.0, camDOFParam2: 0.0, camDOFParam3: 0.0, camDOFParam4: 0.0, camDOFParam5: 0.0, camDOFParam6: 0.0,
    // solid rendering (engine/solid.js: SolidRenderSettings defaults, lights and materials)
    ...solidDefaults(),
  };
}

// points plotted per iteration in trail mode (Flame.getTrailPlotsPerIteration)
export const clampTrailSamples = n => n < 1 ? 1 : (n > 256 ? 256 : n);
export function trailPlotsPerIteration(f) {
  if (!f.trailMode || f.trailMode === 'OFF') return 1;
  return clampTrailSamples(f.trailSamples | 0) + (f.trailPoints ? 1 : 0);
}

export function defaultPalette() {
  // warm fire gradient, bright end first: a new transform (colour 0) draws in near-white, so a new flame shows at
  // once (before 0.8.6 the gradient started at black and a fresh flame looked empty); no black anywhere
  const keys = [[0, [255, 255, 230]], [0.25, [255, 200, 60]], [0.5, [235, 90, 15]], [0.75, [170, 25, 50]], [1, [90, 20, 110]]];
  return gradientPalette(keys);
}

export function gradientPalette(keys) {
  const pal = [];
  for (let i = 0; i < PALETTE_SIZE; i++) {
    const t = i / (PALETTE_SIZE - 1);
    let k = 0;
    while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
    const [t0, c0] = keys[k], [t1, c1] = keys[k + 1];
    const u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
    pal.push([0, 1, 2].map(j => Math.round(c0[j] + (c1[j] - c0[j]) * u)));
  }
  return pal;
}

export function cloneFlame(f) { return JSON.parse(JSON.stringify(f)); }

// is the xform an identity affine?
export function isIdentity(c) {
  const E = 1e-8;
  return Math.abs(c[0] - 1) < E && Math.abs(c[1]) < E && Math.abs(c[2]) < E && Math.abs(c[3] - 1) < E && Math.abs(c[4]) < E && Math.abs(c[5]) < E;
}

export function is3dProjectionRequired(f) {
  const E = 1e-8;
  return Math.abs(f.camYaw) > E || Math.abs(f.camPitch) > E || Math.abs(f.camBank) > E || Math.abs(f.camPerspective) > E ||
    Math.abs(f.camPosX) > E || Math.abs(f.camPosY) > E || Math.abs(f.camPosZ) > E || Math.abs(f.camDOF || 0) > E || !!f.solidRendering;
}
