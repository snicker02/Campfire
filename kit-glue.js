/* Campfire on snicker-kit, the shared snicker02 desktop controls (loaded from the site root). Every panel section
   (Flame, Transforms, Variations, … Render) becomes a kit section: a floating palette on desktop, a tab on phones.
   The kit turns sliders, toggles and lists into compact fields; the transform list, affine grid, xaos table and
   variation list keep their own layout. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02) */
const $ = (id) => document.getElementById(id);
// shared by the kit glue files: fit a rendered canvas to the size picked in the kit's Export panel and save it
function skFit(src, w, h, smooth) {
  if (src.width === w && src.height === h) return src;
  let cur = src, cw = src.width, ch = src.height;
  if (smooth !== false) {
    while (cw / 2 >= w && ch / 2 >= h) {
      const t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(ch / 2);
      const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
  }
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d'); g.imageSmoothingEnabled = smooth !== false; g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, w, h);
  return out;
}
function skSave(canvas, o, base) {
  return new Promise((res, rej) => canvas.toBlob((b) => {
    if (!b) { rej(new Error('encode failed')); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = base + '.' + o.ext;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); res();
  }, o.mime, o.quality));
}

function start() {
  if (!window.SnickerKit) return;   // no kit: the original layout and phone tabs stay
  const C = window.campfireKit;
  const park = document.createElement('div'); park.hidden = true; document.body.append(park);
  const about = document.querySelector('#panel .sec[data-sec="about"]'); if (about) park.append(about);
  // these keep their own layout: the kit's compact fields would break their grids
  ['xfList', 'affine', 'xaosGrid', 'batchGrid'].forEach((id) => { const e = $(id); if (e) e.dataset.sk = 'keep'; });
  // long labels get a full-width field
  document.querySelectorAll('#panel label, #panelL label').forEach((l) => { if (l.textContent.trim().length > 14) { l.dataset.wide = ''; const r = l.closest('.row'); if (r) r.dataset.wide = ''; } });
  const ICONS = { flame: 'preset', xforms: 'shape', vars: 'sparkle', xaos: 'layers', camera: 'camera', solid: 'shape', color: 'color',
    symmetry: 'detail', conformal: 'warp', effects: 'light', palette: 'color', render: 'render' };
  const sections = [...document.querySelectorAll('#panel > .sec, #panelL > .sec')].map((s) => ({
    id: 'cf-' + s.dataset.sec, title: s.querySelector(':scope > h2').textContent, icon: ICONS[s.dataset.sec] || 'dot', el: s
  }));
  const kit = window.SnickerKit.create({
    app: 'Campfire', version: '0.12.0',
    viewer: $('viewbox'),
    sections,
    presets: false,
    history: { undo: () => C.undo(), redo: () => C.redo(), state: () => C.history(), keys: false },
    actions: {
      open: () => $('bOpenTop').click(),
      random: () => $('bRandomTop').click(),
      reset: () => $('bNewTop').click(),
      shelf: window.SnickerShelf ? () => $('bShelf').click() : null
    },
    export: {
      formats: ['png', 'jpg', 'webp'], maxSize: 16000,
      source: () => C.size(),
      run: async (o) => {
        kit.toast('Rendering ' + o.w + ' × ' + o.h + ' (progress in Render)…');
        try { const c = await C.exportCanvas(o.w, o.h); await skSave(skFit(c, o.w, o.h), o, 'campfire'); kit.toast('Saved ' + o.w + ' × ' + o.h); }
        catch (e) { kit.toast('Export failed: ' + e.message); }
      }
    },
    keys: [['Drag', 'Pan'], ['Wheel / pinch', 'Zoom'], ['Two fingers', 'Pan'], ['T / double-tap', 'Triangles'], ['G', 'Grid'], ['R', 'Random flame'], ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo']],
    about: 'Campfire is a browser flame fractal editor. Its renderer and variations are ported from JWildfire by Andreas Maschke and its contributors, and it reads and writes JWildfire, Apophysis and flam3 .flame files. Campfire is an independent project, not affiliated with or endorsed by the JWildfire project; variation code keeps JWildfire\'s LGPL 2.1 licence and author credits. Export renders the final image at the chosen size with the Render section\'s quality. Created with help from Claude AI.'
  });
  window.__kit = kit;
  ['bSaveTop', 'bTri', 'bGrid', 'bFine', 'bFit', 'bPause'].forEach((id) => kit.addTop($(id)));
  $('top').style.display = 'none'; $('app').style.display = 'none';
  new ResizeObserver(() => C.relayout()).observe($('viewbox'));
  C.relayout();
  kit.syncHistory();
}
(function wait(n) { if (window.campfireKit || n > 400) start(); else setTimeout(() => wait(n + 1), 25); })(0);
