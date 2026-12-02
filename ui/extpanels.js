// extpanels.js — the panels for Brad Stefanov's JWildfire extensions v1.15: post symmetry (families and groups,
// Cut and Gap, random symmetry), conformal maps, and the render effects (trail mode, relief, contours).
// Controls appear when they apply, as JWildfire enables them (FlameControlsDelegate.enable*UI).
import { el, numRow, selectRow } from './widgets.js';
import { extensionDefaults } from '../engine/flame.js';
import { POST_SYMMETRY_TYPES, POST_KINDS } from '../engine/postsym.js';
import { EXTRA_CLASSES as P } from '../engine/variations/postsym_gen.js';
import { SYMMETRY_GROUP_GENERATORS } from '../engine/randgen/symmetrygroups.js';

const kindOf = t => POST_KINDS[POST_SYMMETRY_TYPES.indexOf(t)] || 'BASIC';
const typeObj = t => P.PostSymmetryType.$values.find(v => v.name() === t);

// PostSymmetryFamily: the editor's grouping, with JWildfire's labels
const FAMILIES = [
  ['NONE', 'none'], ['X_AXIS', 'mirror X'], ['Y_AXIS', 'mirror Y'], ['POINT', 'rotational (point)'], ['DIHEDRAL', 'dihedral (rosette)'],
  ['WALLPAPER', 'wallpaper groups'], ['FRIEZE', 'frieze groups'], ['QUASIPERIODIC', 'quasiperiodic'], ['HYPERBOLIC', 'hyperbolic {p, q}'],
  ['SPACE_GROUP', 'space groups (3D)'], ['POLYHEDRAL', 'polyhedral (3D)'],
];
const MEMBERS = {
  WALLPAPER: [['P1', 'P1  translations only'], ['P2', 'P2  half turns'], ['PM', 'PM  mirrors'], ['PG', 'PG  glides'], ['CM', 'CM  mirrors, glides'],
    ['PMM', 'PMM  two mirror sets'], ['PMG', 'PMG  mirrors, glides, half turns'], ['PGG', 'PGG  glides, half turns'], ['CMM', 'CMM  centred, two mirror sets'],
    ['P4', 'P4  4-fold'], ['P4M', 'P4M  4-fold, mirrors'], ['P4G', 'P4G  4-fold, glides'], ['P3', 'P3  3-fold'], ['P3M1', 'P3M1  3-fold, all on mirrors'],
    ['P31M', 'P31M  3-fold, some off mirrors'], ['P6', 'P6  6-fold'], ['P6M', 'P6M  6-fold, mirrors']],
  FRIEZE: [['FRIEZE_P1', 'P1  hop'], ['FRIEZE_P11G', 'P11G  step'], ['FRIEZE_P1M1', 'P1M1  sidle'], ['FRIEZE_P2', 'P2  spinning hop'],
    ['FRIEZE_P2MG', 'P2MG  spinning sidle'], ['FRIEZE_P11M', 'P11M  jump'], ['FRIEZE_P2MM', 'P2MM  spinning jump']],
  QUASIPERIODIC: [['QUASI_5', '5-fold  Penrose'], ['QUASI_8', '8-fold  Ammann-Beenker'], ['QUASI_10', '10-fold  Penrose rhombs'], ['QUASI_12', '12-fold  squares, rhombs']],
  HYPERBOLIC: [['HYPERBOLIC', 'rotations'], ['HYPERBOLIC_M', '+ mirrors']],
  POLYHEDRAL: [['POLY_T', 'T  tetrahedral rotations (12)'], ['POLY_TD', 'Td  tetrahedral (24)'], ['POLY_TH', 'Th  pyritohedral (24)'], ['POLY_O', 'O  octahedral rotations (24)'],
    ['POLY_OH', 'Oh  octahedral (48)'], ['POLY_I', 'I  icosahedral rotations (60)'], ['POLY_IH', 'Ih  icosahedral (120)']],
};
const FAMILY_DEFAULT = { WALLPAPER: 'P4M', FRIEZE: 'FRIEZE_P2MM', QUASIPERIODIC: 'QUASI_5', HYPERBOLIC: 'HYPERBOLIC_M', POLYHEDRAL: 'POLY_IH', SPACE_GROUP: 'SPACE_GROUP' };
function familyOf(t) {
  const k = kindOf(t);
  return { WALLPAPER: 'WALLPAPER', FRIEZE: 'FRIEZE', QUASI: 'QUASIPERIODIC', HYPERBOLIC: 'HYPERBOLIC', SPACE: 'SPACE_GROUP', POLYHEDRAL: 'POLYHEDRAL' }[k] || t;
}
// tooltips (JWildfire's)
const TIPS = {
  family: 'Type of post symmetry to perform. For the families with several groups (wallpaper, frieze, quasiperiodic, hyperbolic, space groups, polyhedral) the group is chosen in the box below',
  postSymmetryOrder: 'Number of repetitions for point symmetry (including the original); wallpaper groups and the other tilings: points plotted per iteration (more = smoother, slower)',
  postSymmetryCentreX: 'X coordinate of symmetry centre point (wallpaper groups: lattice origin)', postSymmetryCentreY: 'Y coordinate of symmetry centre point (wallpaper groups: lattice origin)',
  postSymmetryDistance: 'Distance to move flame before applying symmetry (wallpaper groups: size of the lattice cell)',
  postSymmetryRotation: 'Amount to rotate flame before applying symmetry (wallpaper groups: rotation of the lattice; dihedral: direction of the first mirror)',
  postSymmetryAspect: 'Wallpaper groups: length of the second lattice vector relative to the first (oblique, rectangular and centred lattices)',
  postSymmetryAngle: 'Wallpaper groups p1 and p2: angle between the lattice vectors in degrees',
  postSymmetryPan: 'Hyperbolic tilings: Moebius pan, moves the whole tiling through the hyperbolic plane, in tile steps (1 = to the neighbouring tile). Animate it to scroll the tiling, Escher style.',
  postSymmetryPanAngle: 'Hyperbolic tilings: direction of the pan in degrees (0 = across the first edge of the central tile)',
  postSymmetryTilt: 'Polyhedral symmetry: tilt of the polyhedron about the x axis in degrees, after the spin (Rotation) about z',
  postSymmetryLayers: 'Space groups: number of cell layers along c (into the depth). 1 = one layer of cells; more for a thick crystal seen with a 3D camera.',
  postSymmetryCRatio: 'Space groups: length of the third cell edge relative to the first (not for cubic groups)',
  postSymmetryPhason: 'Quasiperiodic tilings: phason shift. 0 = the tiling symmetric about the centre; other values give other tilings of the same kind (period 1). Animate it for phason flips.',
  postSymmetryPhasonAngle: 'Quasiperiodic tilings: direction of the phason shift, in degrees',
  postSymmetryHyperP: 'Hyperbolic tilings {p, q}: sides of every tile (3-24). (p - 2)(q - 2) must exceed 4; q is raised if it does not.',
  postSymmetryHyperQ: 'Hyperbolic tilings {p, q}: tiles meeting at every vertex (3-24). Popular: {7,3}, {4,5}, {8,3}, {6,4}.',
  postSymmetryHyperView: 'Hyperbolic tilings: the model the tiling is shown in - Poincare disk, upper half-plane (boundary line below, tiles growing upwards) or band (an endless strip)',
  postSymmetrySpaceGroup: 'Space groups: one of the 230 crystallographic space groups (number and short Hermann-Mauguin symbol), in the standard setting of the International Tables',
  postSymmetryCut: 'Cut the flame to one fundamental region before copying, so the copies fit edge to edge instead of overlapping (point, axis and wallpaper symmetry)',
  postSymmetryCutAngle: 'Cut: direction (degrees) of the region that is kept, seen from the symmetry centre. Turns the cut wedge or picks the cell of a mirror group.',
  postSymmetryCutOffset: 'Cut, wallpaper groups: distance of the kept region from the centre, in lattice cells (0..1). Changes the shape of the cells of rotation groups.',
  postSymmetryGap: 'Cut: width of the empty band left along every cut edge, like grout between tiles (flame units)',
  conformalType: 'A conformal (angle-keeping) map applied to the whole picture, after the post symmetry: DROSTE = Escher\'s Print Gallery spiral / Droste effect, LOG = log z (rings to lines), EXP = exp z (lines to rings), MOBIUS = a Moebius map, INVERSION = inversion in a circle',
  conformalCut: 'Droste: use only the part of the flame in the annulus Inner radius .. Inner radius x Ratio, so the copies fit together without overlapping (a true Droste picture). Off: the whole flame is repeated at every scale and the copies overlap',
  conformalEven: 'Plot each copy with the probability of its stretch so the mapped picture keeps the flame\'s own brightness everywhere, like transforming an image (Droste: cheap; log, exp, Moebius, inversion: slow, most points are thrown away). Off: the brightness follows the stretch of the map, the usual flame look',
  conformalCentreX: 'Centre of the map (the Droste spiral, the pole of log, the circle of inversion), in flame coordinates', conformalCentreY: 'Centre of the map, in flame coordinates',
  conformalScale: 'Unit of the map: z = (p - centre) / Scale before the map, Scale x f(z) after it (log, exp: the size of the 2 pi period; inversion: the radius of the circle that stays fixed)',
  conformalRotation: 'Turns the mapped picture around the centre (degrees)',
  conformalTwist: 'Droste: steps of Ratio inwards per turn around the centre. 0 = the plain Droste effect (nested copies), 1 = Escher\'s Print Gallery spiral, -1 = the other way, 2 = a two-armed spiral',
  conformalRatio: 'Droste: scale factor between one copy and the next (the outer radius of the source annulus is Inner radius x Ratio)',
  conformalInnerRadius: 'Droste: inner radius of the source annulus, in flame coordinates around the centre. For a clean Droste picture the flame should fill the annulus Inner radius .. Inner radius x Ratio',
  conformalZoom: 'Droste: zooms through the copies; 1 = one copy (Ratio) further in, so animating it from 0 to 1 gives a seamless endless zoom loop',
  conformalPoleX: 'Moebius: the point (relative to the centre, in flame coordinates) that is sent to infinity; circles through it become lines', conformalPoleY: 'Moebius: the point that is sent to infinity, y coordinate',
  trailMode: 'Draw lines between the points of the chaos game: LINES straight, CURVES smooth, ARCS bowed, CHORDS to the point N steps back, RAYS from an anchor, RIBBONS with width, MOTION along the xform\'s own path',
  trailPoints: 'Also draw the points themselves, as in normal rendering', trailSamples: 'Points drawn along each line per step of the chaos game (1-256). More = smoother lines, slower.',
  trailMaxLength: 'Lines longer than this (in flame units) are not drawn; 0 = no limit. Removes the long jumps across the flame.',
  trailTail: 'Part of each line that is drawn, measured back from the new point: 1 = whole line, 0.2 = short comet tails', trailFade: '0 = lines evenly bright; 1 = lines fade out completely towards their start',
  reliefEnabled: 'Light the flame\'s density as a height map: embossed, engraved, clay or metal look', reliefDepth: 'Height of the relief: how steep the slopes look. Negative = engraved instead of embossed.',
  reliefSoftness: 'Smoothing of the height map in pixels: higher = rounder, softer forms, less grain', reliefAmbient: 'Light that reaches every slope, also those turned away (0..1)',
  reliefAzimuth: 'Direction the light comes from, in degrees counter-clockwise from the right (135 = top left)', reliefElevation: 'Height of the light above the image in degrees: low = long, dramatic shading, 90 = from the front',
  reliefSpecular: 'Strength of the shiny highlights', reliefShininess: 'Size of the highlights: higher = smaller and sharper (metal), lower = broad (satin)', reliefTint: '0 = flame colours, 1 = neutral grey (clay, stone, metal)',
  toonEnabled: 'Cartoon look: the density becomes a few flat colour bands with thick outlines, the see-through glow becomes solid colour',
  toonLevels: 'Number of colour bands between the faintest and the densest part (1-24)', toonSoftness: 'Smoothing of the density before it is cut into bands: higher = rounder, simpler shapes (in 1/800 of the image height)',
  toonThreshold: 'Density below this (0..1 of the range) stays background: higher leaves out the faint outer glow', toonLineWidth: 'Width of the outlines (in 1/800 of the image height, so a preview and a big render match); 0 = no outlines',
  toonLineColor: 'Colour of the outlines', toonFlat: '0 = the flame as it was rendered, 1 = flat solid colour in every band',
  toonSaturation: 'Colour boost: 1 = as the flame, higher = more vivid, 0 = grey', toonBackground: 'Fill the background with a wash of the flame\'s colours (0 = keep the background as it is)',
  toonPastel: 'How pale the background wash is: 0 = full colour, 1 = white',
  contourMode: 'Trace lines of equal density, like a topographic map: LINES = the lines only (line art), OVERLAY = the lines over the flame',
  contourLineColor: 'Colour of the lines: GRADIENT = low levels from the start of the gradient, high levels from its end; or all BLACK or all WHITE',
  contourPaper: 'LINES mode: draw the lines on white instead of black, like ink on paper (combine with BLACK or GRADIENT lines)',
  contourLevels: 'Number of contour lines (1-200), spread evenly between the lowest level and the top of the density range',
  contourSoftness: 'Smoothing of the density in pixels before tracing: higher = smoother, rounder lines and fewer small rings',
  contourThreshold: 'Height of the lowest line, 0..1 of the density range: higher leaves out the faint outer parts', contourLineWidth: 'Width of the lines in pixels (also the stroke width in the SVG)',
};
// TrailMode: the names and defaults of the two mode settings
const TRAIL_PARAMS = { OFF: ['', 0, '', 0], LINES: ['', 0, '', 0], CURVES: ['Tension', 0, '', 0], ARCS: ['Bend', 0.5, '', 0], CHORDS: ['Step', 3, '', 0],
  RAYS: ['Anchor X', 0, 'Anchor Y', 0], RIBBONS: ['Width', 0.05, 'Taper', 1], MOTION: ['', 0, '', 0] };

const tip = (row, key) => { if (TIPS[key]) row.title = TIPS[key]; return row; };
function checkRow(label, get, set, title) {
  const cb = el('input', { type: 'checkbox' });
  cb.checked = !!get();
  cb.addEventListener('change', () => set(cb.checked));
  const row = el('div', { class: 'row' }, el('label', { class: 'inline', title }, cb, ' ' + label));
  row.refresh = () => { cb.checked = !!get(); };
  return row;
}

// ------------------------------------------------------------------ post symmetry
/**
 * The Symmetry panel. ctx: { flame(), changed(kind, final) }. Returns { refresh() } for when the flame changes
 * underneath (load, undo).
 */
export function buildSymmetry(box, ctx) {
  const rows = [];
  const build = () => {
    const f = ctx.flame();
    box.innerHTML = '';
    rows.length = 0;
    const D = extensionDefaults();
    for (const [k, v] of Object.entries(D)) if (f[k] === undefined) f[k] = v;
    const t = f.postSymmetryType || 'NONE', kind = kindOf(t), fam = familyOf(t), T = typeObj(t);
    const num = (label, key, o, kindc = 'render') => { const r = tip(numRow(label, { get: () => f[key], set: (v, fin) => { f[key] = v; ctx.changed(kindc, fin); }, ...o }), key); rows.push(r); box.append(r); return r; };
    const sel = (label, opts, key, after) => { const r = tip(selectRow(label, opts, () => String(f[key]), (v) => { f[key] = typeof D[key] === 'number' ? +v : v; if (after) after(v); build(); ctx.changed('render', true); }), key); box.append(r); return r; };
    const famRow = selectRow('Type', FAMILIES, () => fam, (v) => {
      f.postSymmetryType = FAMILY_DEFAULT[v] || v;
      // the tilings plot several points per iteration: start from JWildfire's usual 8 when coming from a type where Order meant something else
      build(); ctx.changed('render', true);
    });
    famRow.title = TIPS.family;
    box.append(famRow);
    if (MEMBERS[fam]) sel('Group', MEMBERS[fam], 'postSymmetryType');
    if (kind === 'SPACE') sel('Space group', P.SpaceGroupData.SYMBOLS.map((s, i) => [String(i + 1), `${i + 1}  ${s}`]), 'postSymmetrySpaceGroup');
    if (t === 'NONE') { addRandom(); return; }
    const tiling = T.isTiling(), axis = t === 'X_AXIS' || t === 'Y_AXIS', point = t === 'POINT', dihedral = t === 'DIHEDRAL', poly = kind === 'POLYHEDRAL';
    const hyper = kind === 'HYPERBOLIC', quasi = kind === 'QUASI', space = kind === 'SPACE', wall = kind === 'WALLPAPER';
    if (point || dihedral || tiling) num(tiling ? 'Plots / iteration' : 'Order', 'postSymmetryOrder', { min: 1, max: 64, int: true, slider: true, smin: 1, smax: tiling ? 16 : 24 });
    num('Centre X', 'postSymmetryCentreX', { step: 0.01, slider: true, smin: -2, smax: 2 });
    num('Centre Y', 'postSymmetryCentreY', { step: 0.01, slider: true, smin: -2, smax: 2 });
    if (axis || (tiling && !poly)) num(hyper ? 'Radius' : tiling ? 'Cell size' : 'Distance', 'postSymmetryDistance', { step: 0.01, slider: true, smin: axis ? -2 : 0.05, smax: axis ? 2 : 6 });
    if (axis || tiling || dihedral) num(dihedral ? 'Mirror angle' : 'Rotation', 'postSymmetryRotation', { step: 1, slider: true, smin: -180, smax: 180 });
    if (hyper) {
      sel('View', [['DISK', 'Poincaré disk'], ['HALF_PLANE', 'half-plane'], ['BAND', 'band']], 'postSymmetryHyperView');
      num('Tile sides p', 'postSymmetryHyperP', { min: 3, max: 24, int: true, slider: true, smin: 3, smax: 12 });
      num('Tiles at vertex q', 'postSymmetryHyperQ', { min: 3, max: 24, int: true, slider: true, smin: 3, smax: 12 });
      num('Pan', 'postSymmetryPan', { step: 0.01, slider: true, smin: -3, smax: 3 });
      num('Pan angle', 'postSymmetryPanAngle', { step: 1, slider: true, smin: -180, smax: 180 });
    }
    if (quasi) {
      num('Phason', 'postSymmetryPhason', { step: 0.01, slider: true, smin: 0, smax: 1 });
      num('Phason angle', 'postSymmetryPhasonAngle', { step: 1, slider: true, smin: -180, smax: 180 });
    }
    if (poly) num('Tilt', 'postSymmetryTilt', { step: 1, slider: true, smin: -90, smax: 90 });
    if (space) {
      const sys = P.SpaceGroupData.getCrystalSystem(P.SpaceGroupSymmetry.clampGroup(f.postSymmetrySpaceGroup | 0));
      if (sys.hasFreeB()) num('Aspect (b / a)', 'postSymmetryAspect', { min: 0.05, step: 0.01, slider: true, smin: 0.3, smax: 3 });
      if (sys.hasFreeC()) num('c / a', 'postSymmetryCRatio', { min: 0.05, step: 0.01, slider: true, smin: 0.3, smax: 3 });
      if (sys.hasFreeAngle()) num('Lattice angle', 'postSymmetryAngle', { step: 1, slider: true, smin: 30, smax: 150 });
      num('Layers', 'postSymmetryLayers', { min: 1, max: 16, int: true, slider: true, smin: 1, smax: 6 });
    } else if (wall) {
      if (T.hasFreeAspect()) num('Aspect', 'postSymmetryAspect', { min: 0.05, step: 0.01, slider: true, smin: 0.3, smax: 3 });
      if (T.hasFreeAngle()) num('Lattice angle', 'postSymmetryAngle', { step: 1, slider: true, smin: 30, smax: 150 });
    }
    // Cut / Gap
    if (tiling || axis || point || dihedral) {
      const cr = tip(checkRow('Cut', () => f.postSymmetryCut, (v) => { f.postSymmetryCut = v; build(); ctx.changed('render', true); }, TIPS.postSymmetryCut), 'postSymmetryCut');
      box.append(cr);
      if (f.postSymmetryCut) {
        if (!quasi && t !== 'HYPERBOLIC_M') num('Cut angle', 'postSymmetryCutAngle', { step: 1, slider: true, smin: -180, smax: 180 });
        if (tiling && !quasi && !hyper && !poly) num('Cut offset', 'postSymmetryCutOffset', { min: 0, max: 1, step: 0.01, slider: true });
        num('Gap', 'postSymmetryGap', { min: 0, step: 0.005, slider: true, smin: 0, smax: 0.5 });
      }
    }
    addRandom();
  };
  // random symmetry: the v1.15 generators applied to this flame
  const addRandom = () => {
    const f = ctx.flame();
    const s = el('select', {}, SYMMETRY_GROUP_GENERATORS.map(C => { const n = new C().getName(); return el('option', { value: n, text: n }); }));
    try { s.value = localStorage.getItem('campfire.symRandom') || 'All symmetry groups'; } catch (e) { }
    s.addEventListener('change', () => { try { localStorage.setItem('campfire.symRandom', s.value); } catch (e) { } });
    const b = el('button', { text: '🎲', title: 'Random symmetry of the chosen kind for this flame (as JWildfire\'s random symmetry generators)' });
    b.addEventListener('click', () => {
      const C = SYMMETRY_GROUP_GENERATORS.find(G => new G().getName() === s.value) || SYMMETRY_GROUP_GENERATORS[SYMMETRY_GROUP_GENERATORS.length - 1];
      new C().addSymmetry(flameAccess(f));
      build(); ctx.changed('render', true);
    });
    box.append(el('div', { class: 'row' }, el('label', { text: 'Random' }), s, b));
  };
  build();
  return { refresh: build };
}
// JWildfire-style getters / setters on a model flame (getPixelsPerUnit, setPostSymmetryType, isPostSymmetryCut, ...)
function flameAccess(f) {
  const key = (k) => k[0].toLowerCase() + k.slice(1);
  return new Proxy({}, {
    get: (t, k) => {
      if (typeof k !== 'string') return undefined;
      if (k.startsWith('set')) return (v) => { f[key(k.slice(3))] = v; };
      if (k.startsWith('get')) return () => f[key(k.slice(3))];
      if (k.startsWith('is')) return () => f[key(k.slice(2))];
      return undefined;
    },
  });
}

// ------------------------------------------------------------------ conformal map
export function buildConformal(box, ctx) {
  const build = () => {
    const f = ctx.flame();
    box.innerHTML = '';
    const D = extensionDefaults();
    for (const [k, v] of Object.entries(D)) if (f[k] === undefined) f[k] = v;
    const t = f.conformalType || 'NONE';
    const num = (label, key, o) => box.append(tip(numRow(label, { get: () => f[key], set: (v, fin) => { f[key] = v; ctx.changed('render', fin); }, ...o }), key));
    box.append(tip(selectRow('Map', [['NONE', 'none'], ['DROSTE', 'Droste / Print Gallery'], ['LOG', 'log z'], ['EXP', 'exp z'], ['MOBIUS', 'Möbius'], ['INVERSION', 'inversion']],
      () => t, (v) => { f.conformalType = v; build(); ctx.changed('render', true); }), 'conformalType'));
    if (t === 'NONE') return;
    num('Centre X', 'conformalCentreX', { step: 0.01, slider: true, smin: -2, smax: 2 });
    num('Centre Y', 'conformalCentreY', { step: 0.01, slider: true, smin: -2, smax: 2 });
    num('Scale', 'conformalScale', { min: 1e-6, step: 0.01, slider: true, smin: 0.05, smax: 5 });
    num('Rotation', 'conformalRotation', { step: 1, slider: true, smin: -180, smax: 180 });
    if (t === 'DROSTE') {
      num('Twist', 'conformalTwist', { int: true, slider: true, smin: -4, smax: 4 });
      num('Ratio', 'conformalRatio', { min: 1.0001, step: 0.05, slider: true, smin: 1.1, smax: 12 });
      num('Inner radius', 'conformalInnerRadius', { min: 1e-6, step: 0.01, slider: true, smin: 0.02, smax: 3 });
      num('Zoom', 'conformalZoom', { step: 0.01, slider: true, smin: 0, smax: 1 });
      box.append(tip(checkRow('Cut to annulus', () => f.conformalCut, (v) => { f.conformalCut = v; ctx.changed('render', true); }, TIPS.conformalCut), 'conformalCut'));
    }
    if (t === 'MOBIUS') {
      num('Pole X', 'conformalPoleX', { step: 0.01, slider: true, smin: -4, smax: 4 });
      num('Pole Y', 'conformalPoleY', { step: 0.01, slider: true, smin: -4, smax: 4 });
    }
    box.append(tip(checkRow('Even brightness', () => f.conformalEven, (v) => { f.conformalEven = v; ctx.changed('render', true); }, TIPS.conformalEven), 'conformalEven'));
    const reset = el('button', { text: 'Reset', title: 'Reset the conformal map to the defaults (map off)' });
    reset.addEventListener('click', () => { const d = extensionDefaults(); for (const k of Object.keys(d)) if (k.startsWith('conformal')) f[k] = d[k]; build(); ctx.changed('render', true); });
    box.append(el('div', { class: 'btnrow' }, reset));
  };
  build();
  return { refresh: build };
}

// ------------------------------------------------------------------ effects: trail mode, relief, contours
export function buildEffects(box, ctx) {
  const build = () => {
    const f = ctx.flame();
    box.innerHTML = '';
    const D = extensionDefaults();
    for (const [k, v] of Object.entries(D)) if (f[k] === undefined) f[k] = v;
    const resetBtn = (prefix, title) => {
      const b = el('button', { text: 'Reset', title });
      b.addEventListener('click', () => { for (const k of Object.keys(D)) if (k.startsWith(prefix)) f[k] = D[k]; build(); ctx.changed(prefix === 'trail' ? 'render' : 'tone', true); });
      return b;
    };
    // trail mode (changes the iteration)
    box.append(el('h3', { text: 'Trail mode' }));
    const tm = f.trailMode || 'OFF';
    const num = (label, key, o, kind) => box.append(tip(numRow(label, { get: () => f[key], set: (v, fin) => { f[key] = v; ctx.changed(kind, fin); }, ...o }), key));
    box.append(tip(selectRow('Trails', Object.keys(TRAIL_PARAMS).map(m => [m, m === 'OFF' ? 'off' : m.toLowerCase()]), () => tm, (v) => {
      // the two mode settings mean something else in every mode: start from that mode's defaults
      if (v !== tm) { f.trailParam1 = TRAIL_PARAMS[v][1]; f.trailParam2 = TRAIL_PARAMS[v][3]; }
      f.trailMode = v; build(); ctx.changed('render', true);
    }), 'trailMode'));
    if (tm !== 'OFF') {
      num('Samples', 'trailSamples', { min: 1, max: 256, int: true, slider: true, smin: 1, smax: 64 }, 'render');
      num('Max length', 'trailMaxLength', { min: 0, step: 0.01, slider: true, smin: 0, smax: 4 }, 'render');
      num('Tail', 'trailTail', { min: 0, max: 1, step: 0.01, slider: true }, 'render');
      num('Fade', 'trailFade', { min: 0, max: 1, step: 0.01, slider: true }, 'render');
      const [p1, , p2] = TRAIL_PARAMS[tm];
      if (p1) num(p1, 'trailParam1', tm === 'CHORDS' ? { min: 1, max: 64, int: true, slider: true, smin: 1, smax: 32 } : { step: 0.01, slider: true, smin: tm === 'CURVES' ? 0 : -2, smax: tm === 'CURVES' ? 1 : 2 }, 'render');
      if (p2) num(p2, 'trailParam2', { step: 0.01, slider: true, smin: tm === 'RIBBONS' ? 0 : -2, smax: tm === 'RIBBONS' ? 1 : 2 }, 'render');
      box.append(tip(checkRow('Draw the points too', () => f.trailPoints, (v) => { f.trailPoints = v; ctx.changed('render', true); }, TIPS.trailPoints), 'trailPoints'));
      box.append(el('div', { class: 'btnrow' }, resetBtn('trail', 'Reset the trail options to the defaults (trails off)')));
    }
    // relief (tone mapping only)
    box.append(el('h3', { text: 'Relief' }));
    box.append(tip(checkRow('Relief shading', () => f.reliefEnabled, (v) => { f.reliefEnabled = v; build(); ctx.changed('tone', true); }, TIPS.reliefEnabled), 'reliefEnabled'));
    if (f.reliefEnabled) {
      num('Depth', 'reliefDepth', { step: 0.1, slider: true, smin: -40, smax: 40 }, 'tone');
      num('Softness', 'reliefSoftness', { min: 0, step: 0.1, slider: true, smin: 0, smax: 12 }, 'tone');
      num('Ambient', 'reliefAmbient', { min: 0, max: 1, step: 0.01, slider: true }, 'tone');
      num('Light direction', 'reliefAzimuth', { step: 1, slider: true, smin: 0, smax: 360 }, 'tone');
      num('Light height', 'reliefElevation', { min: 1, max: 90, step: 1, slider: true }, 'tone');
      num('Highlights', 'reliefSpecular', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }, 'tone');
      num('Shininess', 'reliefShininess', { min: 1, max: 1000, step: 1, slider: true, smin: 1, smax: 120 }, 'tone');
      num('Tint', 'reliefTint', { min: 0, max: 1, step: 0.01, slider: true }, 'tone');
      box.append(el('div', { class: 'btnrow' }, resetBtn('relief', 'Reset the relief options to the defaults (relief off)')));
    }
    // toon (tone mapping only)
    box.append(el('h3', { text: 'Toon' }));
    box.append(tip(checkRow('Toon (cartoon look)', () => f.toonEnabled, (v) => { f.toonEnabled = v; build(); ctx.changed('tone', true); }, TIPS.toonEnabled), 'toonEnabled'));
    if (f.toonEnabled) {
      num('Colour bands', 'toonLevels', { min: 1, max: 24, int: true, slider: true, smin: 1, smax: 12 }, 'tone');
      num('Softness', 'toonSoftness', { min: 0, step: 0.1, slider: true, smin: 0, smax: 12 }, 'tone');
      num('Lowest band', 'toonThreshold', { min: 0, max: 0.95, step: 0.01, slider: true }, 'tone');
      num('Outline width', 'toonLineWidth', { min: 0, step: 0.1, slider: true, smin: 0, smax: 14 }, 'tone');
      box.append(tip(selectRow('Outline colour', [['BLACK', 'black'], ['WHITE', 'white']], () => f.toonLineColor, (v) => { f.toonLineColor = v; ctx.changed('tone', true); }), 'toonLineColor'));
      num('Flat colour', 'toonFlat', { min: 0, max: 1, step: 0.01, slider: true }, 'tone');
      num('Saturation', 'toonSaturation', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2.5 }, 'tone');
      num('Background wash', 'toonBackground', { min: 0, max: 1, step: 0.01, slider: true }, 'tone');
      num('Wash paleness', 'toonPastel', { min: 0, max: 1, step: 0.01, slider: true }, 'tone');
      box.append(el('div', { class: 'btnrow' }, resetBtn('toon', 'Reset the toon options to the defaults (toon off)')));
    }
    // contours (tone mapping only)
    box.append(el('h3', { text: 'Contours' }));
    const cm = f.contourMode || 'OFF';
    box.append(tip(selectRow('Contours', [['OFF', 'off'], ['LINES', 'lines only'], ['OVERLAY', 'over the flame']], () => cm, (v) => { f.contourMode = v; build(); ctx.changed('tone', true); }), 'contourMode'));
    if (cm !== 'OFF') {
      box.append(tip(selectRow('Line colour', [['GRADIENT', 'gradient'], ['BLACK', 'black'], ['WHITE', 'white']], () => f.contourLineColor, (v) => { f.contourLineColor = v; ctx.changed('tone', true); }), 'contourLineColor'));
      if (cm === 'LINES') box.append(tip(checkRow('Paper (white background)', () => f.contourPaper, (v) => { f.contourPaper = v; ctx.changed('tone', true); }, TIPS.contourPaper), 'contourPaper'));
      num('Levels', 'contourLevels', { min: 1, max: 200, int: true, slider: true, smin: 1, smax: 60 }, 'tone');
      num('Softness', 'contourSoftness', { min: 0, step: 0.1, slider: true, smin: 0, smax: 12 }, 'tone');
      num('Lowest level', 'contourThreshold', { min: 0, max: 0.99, step: 0.01, slider: true }, 'tone');
      num('Line width', 'contourLineWidth', { min: 0.1, step: 0.1, slider: true, smin: 0.1, smax: 6 }, 'tone');
      const svg = el('button', { text: 'Export SVG…', title: 'Render the flame at the size and quality chosen for rendering and save its contour lines as SVG (one layer per level, no fills): for pen plotters, laser cutters, Inkscape, Illustrator' });
      svg.addEventListener('click', () => ctx.exportContours());
      box.append(el('div', { class: 'btnrow' }, svg, resetBtn('contour', 'Reset the contour options to the defaults (contour off)')));
    }
  };
  build();
  return { refresh: build };
}
