// solidpanel.js — the Solid panel: JWildfire's solid rendering (engine/solid.js). Lights, materials, ambient
// occlusion, shadows, and the bokeh of a solid flame's depth of field. What only changes the shading re-shades the
// last render ('tone'); what changes where points land or what the shadow maps hold renders again ('render').
import { el, numRow, selectRow } from './widgets.js';
import { solidDefaults, newMaterial, newLight, newGlobe, applySolidRenderingDefaults, SHADOW_TYPES, LIGHT_DIFF_FUNCS } from '../engine/solid.js';
import { KERNEL_NAMES } from '../engine/filters.js';

const TIPS = {
  solidRendering: 'Render the flame as lit, solid surfaces instead of glowing density (JWildfire\'s solid rendering). Turning it on sets the spatial filter and oversampling JWildfire uses for it. Renders on the CPU.',
  altitude: 'Height of the light above the horizon, in degrees', azimuth: 'Direction the light comes from, in degrees',
  intensity: 'Brightness of the light', shadowIntensity: 'How dark this light\'s shadows are (1 = black)',
  castShadows: 'This light casts shadows (when Shadows is on)',
  ambient: 'Light the surface gets from everywhere (also tints the lit parts with the flame\'s colour)', diffuse: 'Light the surface gets from the lights, by the angle it faces them',
  phong: 'Strength of the shiny highlights', phongSize: 'Size of the highlights: higher = smaller, sharper',
  lightDiffFunc: 'How the light falls off with the angle: cos, cos squared, half cos, half cos squared',
  solidAo: 'Ambient occlusion: darkens creases and corners that light reaches less', solidAoIntensity: 'Strength of the darkening',
  solidAoSearchRadius: 'How far around each point to look for occluding surfaces', solidAoBlurRadius: 'Smoothing of the occlusion',
  solidAoRadiusSamples: 'Steps outward per direction (more = finer, slower)', solidAoAzimuthSamples: 'Directions looked in (more = finer, slower)',
  solidAoFalloff: 'How fast the occlusion of farther surfaces fades', solidAoAffectDiffuse: 'How much the occlusion also darkens the direct light',
  solidShadowType: 'Hard shadows from the lights that cast them: fast (sharp edges) or smooth (soft edges)',
  solidShadowmapSize: 'Resolution of the shadow maps (scaled with the render size). Higher = sharper shadows, more memory',
  solidShadowmapBias: 'Offset that keeps surfaces from shadowing themselves (raise it if lit areas get speckled)',
  solidShadowSmoothRadius: 'Softness of smooth shadows',
  postBokehIntensity: 'How often a bright point becomes a bokeh highlight', postBokehBrightness: 'Brightness of the bokeh highlights',
  postBokehSize: 'Size of the bokeh highlights', postBokehActivation: 'How bright a point must be to become a highlight',
  postBokehFilterKernel: 'Shape of the blur spot',
  globe: 'A point light in the scene: it lights what is near it and fades with distance, and can be seen as a glowing ball. Campfire only: JWildfire opens the flame without it',
  gx: 'Position in the flame\'s own coordinates (X)', gy: 'Position in the flame\'s own coordinates (Y)', gz: 'Position in the flame\'s own coordinates (Z: height)',
  gintensity: 'Brightness of the globe\'s light', reach: 'Distance at which its light has faded to half (in flame units)',
  visible: 'Draw the globe itself as a glowing ball (hidden behind nearer surfaces)', gsize: 'Radius of the visible ball (flame units)', glow: 'Strength of the glow around the ball',
  place: 'Then tap the image: the globe goes just in front of the surface there',
  gshadows: 'This globe casts shadows (when Shadows is on, below). Its shadow map is made while rendering, so moving the globe renders again',
};
const tip = (row, key) => { if (TIPS[key]) row.title = TIPS[key]; return row; };
function checkRow(label, get, set, title) {
  const cb = el('input', { type: 'checkbox' });
  cb.checked = !!get();
  cb.addEventListener('change', () => set(cb.checked));
  const row = el('div', { class: 'row' }, el('label', { class: 'inline', title }, cb, ' ' + label));
  row.refresh = () => { cb.checked = !!get(); };
  return row;
}
const hex2 = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
// a colour picker for an (r, g, b) in 0..1
function colorRow(label, get, set) {
  const inp = el('input', { type: 'color' });
  const show = () => { const [r, g, b] = get(); inp.value = '#' + hex2(r) + hex2(g) + hex2(b); };
  show();
  const read = () => [1, 3, 5].map(i => parseInt(inp.value.slice(i, i + 2), 16) / 255);
  inp.addEventListener('input', () => set(read(), false));
  inp.addEventListener('change', () => set(read(), true));
  const row = el('div', { class: 'row' }, el('label', { text: label }), inp);
  row.refresh = show;
  return row;
}

/**
 * ctx: { flame(), changed(kind, final), solidToggled() } — solidToggled lets the rest of the editor show the
 * settings that turning solid rendering on changed (oversampling, filter) and the transforms' material rows.
 */
export function buildSolid(box, ctx) {
  const build = () => {
    const f = ctx.flame();
    box.innerHTML = '';
    if (!f) return;
    // flames from before solid rendering existed
    const D = solidDefaults();
    for (const k of Object.keys(D)) if (f[k] === undefined) f[k] = D[k];
    box.append(tip(checkRow('Solid rendering', () => f.solidRendering, (v) => {
      f.solidRendering = v;
      if (v) applySolidRenderingDefaults(f);
      build(); if (ctx.solidToggled) ctx.solidToggled(); ctx.changed('render', true);
    }, TIPS.solidRendering), 'solidRendering'));
    if (!f.solidRendering) {
      box.append(el('p', { class: 'muted', text: 'Lit, shaded 3D surfaces with lights, materials, ambient occlusion and shadows, as in JWildfire. Works best with 3D flames and a pitched camera.' }));
      return;
    }
    const shadows = f.solidShadowType !== 'OFF';
    const num = (label, obj, key, o, kind) => box.append(tip(numRow(label, { get: () => obj[key], set: (v, fin) => { obj[key] = o.int ? Math.round(v) : v; ctx.changed(typeof kind === 'function' ? kind() : kind, fin); }, ...o }), key));

    // lights
    box.append(el('h3', { text: 'Lights' }));
    f.solidLights.forEach((L, i) => {
      const card = el('div', { class: 'subcard' });
      box.append(card);
      const head = el('div', { class: 'row' }, el('label', { text: 'Light ' + (i + 1) }));
      const del = el('button', { text: 'Remove', title: 'Remove this light' });
      del.disabled = f.solidLights.length <= 1;
      del.addEventListener('click', () => { f.solidLights.splice(i, 1); build(); ctx.changed(shadows ? 'render' : 'tone', true); });
      head.append(del); card.append(head);
      const lnum = (label, key, o, kind) => card.append(tip(numRow(label, { get: () => L[key], set: (v, fin) => { L[key] = v; ctx.changed(kind, fin); }, ...o }), key));
      // a light's direction moves its shadows (the shadow maps are made while rendering)
      const dirKind = shadows && L.castShadows ? 'render' : 'tone';
      lnum('Altitude', 'altitude', { step: 1, slider: true, smin: -90, smax: 90 }, dirKind);
      lnum('Azimuth', 'azimuth', { step: 1, slider: true, smin: -180, smax: 180 }, dirKind);
      lnum('Intensity', 'intensity', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 }, 'tone');
      card.append(colorRow('Colour', () => [L.red, L.green, L.blue], ([r, g, b], fin) => { L.red = r; L.green = g; L.blue = b; ctx.changed('tone', fin); }));
      card.append(tip(checkRow('Casts shadows', () => L.castShadows, (v) => { L.castShadows = v; build(); ctx.changed(shadows ? 'render' : 'tone', true); }, TIPS.castShadows), 'castShadows'));
      if (shadows && L.castShadows) lnum('Shadow darkness', 'shadowIntensity', { min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1 }, 'tone');
    });
    const addL = el('button', { text: '+ Light' });
    addL.addEventListener('click', () => { f.solidLights.push({ ...newLight(), altitude: 45, azimuth: 120, intensity: 0.5, red: 1, green: 1, blue: 1, castShadows: false }); build(); ctx.changed('tone', true); });
    box.append(el('div', { class: 'btnrow' }, addL));

    // light globes (Campfire): point lights in the scene, with a visible glow; only re-shade, never re-render
    box.append(tip(el('h3', { text: 'Light globes' }), 'globe'));
    if (!f.solidGlobes) f.solidGlobes = [];
    // slider ranges and a new globe's reach and size follow the width the view shows (flame units)
    const vw = Math.max(0.5, (ctx.viewWidth && ctx.viewWidth()) || 4);
    const span = +(vw * 0.75).toPrecision(2);
    f.solidGlobes.forEach((G, i) => {
      const card = el('div', { class: 'subcard' });
      box.append(card);
      const head = el('div', { class: 'row' }, el('label', { text: 'Globe ' + (i + 1) }));
      const del = el('button', { text: 'Remove', title: 'Remove this globe' });
      del.addEventListener('click', () => { const cast = shadows && G.castShadows; f.solidGlobes.splice(i, 1); build(); ctx.changed(cast ? 'render' : 'tone', true); });
      head.append(del); card.append(head);
      // a globe that casts shadows: moving it re-renders (its cube shadow map is filled while rendering)
      const posKind = () => shadows && G.castShadows ? 'render' : 'tone';
      const gnum = (label, key, o, tkey, kind) => { const r = numRow(label, { get: () => G[key], set: (v, fin) => { G[key] = v; ctx.changed(kind ? kind() : 'tone', fin); }, ...o }); r.title = TIPS[tkey || key] || ''; card.append(r); return r; };
      if (ctx.pickGlobe) {
        const pl = el('button', { text: '⌖ Place on the image', title: TIPS.place });
        pl.addEventListener('click', () => ctx.pickGlobe(i, () => build(), posKind));
        card.append(el('div', { class: 'btnrow' }, pl));
      }
      gnum('X', 'x', { step: 0.01, slider: true, smin: (f.centreX || 0) - span, smax: (f.centreX || 0) + span, digits: 4 }, 'gx', posKind);
      gnum('Y', 'y', { step: 0.01, slider: true, smin: (f.centreY || 0) - span, smax: (f.centreY || 0) + span, digits: 4 }, 'gy', posKind);
      gnum('Z', 'z', { step: 0.01, slider: true, smin: -span, smax: span, digits: 4 }, 'gz', posKind);
      card.append(colorRow('Colour', () => [G.red, G.green, G.blue], ([r, g, b], fin) => { G.red = r; G.green = g; G.blue = b; ctx.changed('tone', fin); }));
      gnum('Intensity', 'intensity', { min: 0, step: 0.05, slider: true, smin: 0, smax: 4 }, 'gintensity');
      gnum('Reach', 'reach', { min: 0.001, step: 0.01, slider: true, smin: +(vw * 0.005).toPrecision(2), smax: +(vw * 0.5).toPrecision(2), digits: 4 }, 'reach');
      card.append(tip(checkRow('Visible', () => G.visible, (v) => { G.visible = v; build(); ctx.changed('tone', true); }, TIPS.visible), 'visible'));
      if (G.visible) {
        gnum('Size', 'size', { min: 0, step: 0.005, slider: true, smin: 0, smax: +(vw * 0.05).toPrecision(2), digits: 4 }, 'gsize');
        gnum('Glow', 'glow', { min: 0, step: 0.05, slider: true, smin: 0, smax: 4 }, 'glow');
      }
      card.append(tip(checkRow('Casts shadows', () => G.castShadows, (v) => { G.castShadows = v; build(); ctx.changed(shadows || v ? 'render' : 'tone', true); }, TIPS.gshadows), 'gshadows'));
      if (G.castShadows) {
        if (!shadows) card.append(el('p', { class: 'muted', text: 'Turn Shadows on (below) for this globe\'s shadows.' }));
        else gnum('Shadow darkness', 'shadowIntensity', { min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1 }, 'shadowIntensity');
      }
    });
    const addG = el('button', { text: '+ Globe', title: TIPS.globe });
    addG.addEventListener('click', () => {
      const G = { ...newGlobe(), x: +(f.centreX || 0).toFixed(4), y: +(f.centreY || 0).toFixed(4), z: +(vw * 0.1).toPrecision(3), intensity: 2, reach: +(vw * 0.08).toPrecision(3), size: +(vw * 0.012).toPrecision(3) };
      f.solidGlobes.push(G); build(); ctx.changed('tone', true);
      if (ctx.pickGlobe) ctx.pickGlobe(f.solidGlobes.length - 1, () => build());
    });
    box.append(el('div', { class: 'btnrow' }, addG));

    // materials
    box.append(el('h3', { text: 'Materials' }));
    if (f.solidMaterials.length > 1) box.append(el('p', { class: 'muted', text: 'Each transform\'s Material (Transforms panel) picks one; values in between blend the neighbouring two.' }));
    f.solidMaterials.forEach((M, i) => {
      const card = el('div', { class: 'subcard' });
      box.append(card);
      const head = el('div', { class: 'row' }, el('label', { text: 'Material ' + i }));
      const del = el('button', { text: 'Remove', title: 'Remove this material' });
      del.disabled = f.solidMaterials.length <= 1;
      del.addEventListener('click', () => { f.solidMaterials.splice(i, 1); build(); if (ctx.solidToggled) ctx.solidToggled(); ctx.changed('tone', true); });
      head.append(del); card.append(head);
      const mnum = (label, key, o) => card.append(tip(numRow(label, { get: () => M[key], set: (v, fin) => { M[key] = v; ctx.changed('tone', fin); }, ...o }), key));
      mnum('Ambient', 'ambient', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 });
      mnum('Diffuse', 'diffuse', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 });
      mnum('Specular', 'phong', { min: 0, step: 0.01, slider: true, smin: 0, smax: 2 });
      mnum('Specular size', 'phongSize', { min: 0, step: 0.5, slider: true, smin: 1, smax: 100 });
      card.append(colorRow('Specular colour', () => [M.phongRed, M.phongGreen, M.phongBlue], ([r, g, b], fin) => { M.phongRed = r; M.phongGreen = g; M.phongBlue = b; ctx.changed('tone', fin); }));
      card.append(tip(selectRow('Light response', LIGHT_DIFF_FUNCS.map(n => [n, { COSA: 'cos', COSA_SQUARE: 'cos²', COSA_HALVE: 'half cos', COSA_HALVE_SQUARE: 'half cos²' }[n]]), () => M.lightDiffFunc, (v) => { M.lightDiffFunc = v; ctx.changed('tone', true); }), 'lightDiffFunc'));
    });
    const addM = el('button', { text: '+ Material' });
    addM.addEventListener('click', () => { f.solidMaterials.push({ ...newMaterial(), ambient: 0.5, diffuse: 0.7, phong: 0.6, phongRed: 1, phongGreen: 1, phongBlue: 1 }); build(); if (ctx.solidToggled) ctx.solidToggled(); ctx.changed('tone', true); });
    box.append(el('div', { class: 'btnrow' }, addM));

    // ambient occlusion
    box.append(el('h3', { text: 'Ambient occlusion' }));
    box.append(tip(checkRow('On', () => f.solidAo, (v) => { f.solidAo = v; build(); ctx.changed('tone', true); }, TIPS.solidAo), 'solidAo'));
    if (f.solidAo) {
      num('Intensity', f, 'solidAoIntensity', { min: 0, max: 4, step: 0.01, slider: true, smin: 0, smax: 2 }, 'tone');
      num('Search radius', f, 'solidAoSearchRadius', { min: 0.25, max: 120, step: 0.1, slider: true, smin: 0.25, smax: 20 }, 'tone');
      num('Blur radius', f, 'solidAoBlurRadius', { min: 0.25, max: 10, step: 0.05, slider: true, smin: 0.25, smax: 5 }, 'tone');
      num('Radius samples', f, 'solidAoRadiusSamples', { min: 1, max: 128, int: true, step: 1, slider: true, smin: 1, smax: 24 }, 'tone');
      num('Directions', f, 'solidAoAzimuthSamples', { min: 1, max: 128, int: true, step: 1, slider: true, smin: 1, smax: 24 }, 'tone');
      num('Falloff', f, 'solidAoFalloff', { min: 0, max: 10, step: 0.05, slider: true, smin: 0, smax: 4 }, 'tone');
      num('Affects diffuse', f, 'solidAoAffectDiffuse', { min: 0, step: 0.01, slider: true, smin: 0, smax: 1 }, 'tone');
    }

    // shadows
    box.append(el('h3', { text: 'Shadows' }));
    box.append(tip(selectRow('Shadows', SHADOW_TYPES.map(t => [t, { OFF: 'off', FAST: 'fast (sharp)', SMOOTH: 'smooth (soft)' }[t]]), () => f.solidShadowType, (v) => { f.solidShadowType = v; build(); ctx.changed('render', true); }), 'solidShadowType'));
    if (shadows) {
      if (!f.solidLights.some(L => L.castShadows) && !(f.solidGlobes || []).some(G => G.castShadows)) box.append(el('p', { class: 'muted', text: 'No light casts shadows: tick Casts shadows on a light or a globe.' }));
      num('Map size', f, 'solidShadowmapSize', { min: 64, max: 8192, int: true, step: 64, slider: true, smin: 256, smax: 4096 }, 'render');
      num('Bias', f, 'solidShadowmapBias', { min: 0, step: 0.001, slider: true, smin: 0, smax: 0.1 }, 'tone');
      if (f.solidShadowType === 'SMOOTH') num('Softness', f, 'solidShadowSmoothRadius', { min: 0, step: 0.05, slider: true, smin: 0, smax: 5 }, 'tone');
    }

    // the depth of field of a solid flame (Camera panel: Depth of field) is a blur of the finished image, with bokeh
    box.append(el('h3', { text: 'Depth of field bokeh' }));
    if (Math.abs(f.camDOF || 0) > 1e-8) {
      box.append(tip(selectRow('Spot shape', KERNEL_NAMES.filter(k => k !== 'MITCHELL_SINEPOW').map(k => [k, k.toLowerCase()]), () => f.postBokehFilterKernel, (v) => { f.postBokehFilterKernel = v; ctx.changed('tone', true); }), 'postBokehFilterKernel'));
      num('Highlights', f, 'postBokehIntensity', { min: 0, step: 0.001, slider: true, smin: 0, smax: 0.05 }, 'tone');
      num('Brightness', f, 'postBokehBrightness', { min: 0, step: 0.05, slider: true, smin: 0, smax: 4 }, 'tone');
      num('Size', f, 'postBokehSize', { min: 0, step: 0.05, slider: true, smin: 0, smax: 5 }, 'tone');
      num('Threshold', f, 'postBokehActivation', { min: 0, max: 1, step: 0.01, slider: true, smin: 0, smax: 1 }, 'tone');
      box.append(el('p', { class: 'muted', text: 'The blur is applied to the finished image, so the preview shows it once the render is done. Large blurs on big renders take a while.' }));
    } else box.append(el('p', { class: 'muted', text: 'Turn on Depth of field in the Camera panel to blur by distance; solid flames then get bokeh highlights.' }));
  };
  build();
  return { refresh: build };
}
