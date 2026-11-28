// flame.js — flame data model (plain JSON-able objects), mirroring JWildfire's Flame/Layer/XForm.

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
    opacity: 1,
    coefs: identity6(),         // xyCoeff00 01 10 11 20 21
    post: identity6(),
    yz: identity6(), yzPost: identity6(),
    zx: identity6(), zxPost: identity6(),
    modWeights: [],             // xaos "to" multipliers; missing entries mean 1
    variations: [newVariation('linear', 1)],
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

export function newFlame() {
  return {
    name: '',
    width: 800, height: 600,
    centreX: 0, centreY: 0, pixelsPerUnit: 50, camZoom: 1,
    camRoll: 0, camPitch: 0, camYaw: 0, camBank: 0, camPerspective: 0,
    camPosX: 0, camPosY: 0, camPosZ: 0, camZ: 0,
    brightness: 4, contrast: 1, gamma: 4, gammaThreshold: 0.01, vibrancy: 1,
    whiteLevel: 200, saturation: 1, lowDensityBrightness: 0.24,
    balanceRed: 1, balanceGreen: 1, balanceBlue: 1,
    foregroundOpacity: 1,
    bgColor: [0, 0, 0], bgTransparency: false,
    spatialFilterRadius: 0.75, spatialFilterKernel: 'SINEPOW10', spatialFilterSharpness: 4, spatialFilterLowDensity: 0.025,
    spatialOversampling: 1,
    sampleDensity: 100,
    antialiasAmount: 0, antialiasRadius: 0,
    postSymmetryType: 'NONE', postSymmetryOrder: 3, postSymmetryCentreX: 0, postSymmetryCentreY: 0, postSymmetryDistance: 1, postSymmetryRotation: 6,
    preserveZ: false,
    layers: [newLayer()],
    extra: {},
  };
}

export function defaultPalette() {
  // warm fire gradient
  const keys = [[0, [0, 0, 0]], [0.25, [120, 10, 30]], [0.5, [230, 80, 10]], [0.75, [255, 200, 60]], [1, [255, 255, 230]]];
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
    Math.abs(f.camPosX) > E || Math.abs(f.camPosY) > E || Math.abs(f.camPosZ) > E;
}
