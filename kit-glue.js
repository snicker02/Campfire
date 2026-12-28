/* Campfire on snicker-kit, the snicker02 desktop controls (kit/: Campfire's own copy, with the Simple / My setup /
   Full setups). Every panel section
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

// Name what's in the sections for the setups. A field: data-lv = section + label, which stays the same when the app
// rebuilds a panel. Blocks that change with the flame or with a choice in them (the transform's fields, the variation
// cards, symmetry, effects…) are one item each, so a choice never shows without the fields it needs; so is each row of
// buttons. Headings and notes go with the items under or above them.
const BLOCKS = { layerProps: '', xfList: 'Transform list', xfProps: 'Transform settings', affine: 'Affine numbers', gridBox: 'Editing grid',
  varList: 'Variations', xaosGrid: 'Xaos table', animList: 'Motion curves', animCurve: 'Curve editor', solidProps: 'Solid settings', symProps: 'Symmetry settings', confProps: 'Conformal settings', fxProps: 'Effects settings',
  flameList: '', rbStatus: '', batchGrid: '', gradList: '', palStrip: 'Gradient strip', palIris: 'Iris gradients', rProg: '', rResult: '', devNote: '', camHint: '', varCount: '', varTarget: '' };
const GOES_WITH = { layerProps: 'selLayer', flameList: 'b.flame.bOpen', rbStatus: 'b.flame.bBatch', batchGrid: 'b.flame.bBatch', gradList: 'b.palette.bPalReverse', rProg: 'b.render.bRender',
  rResult: 'b.render.bRender', devNote: 'selDevice', camHint: 'b.camera.bFit2', varCount: 'varList', varTarget: 'varList' };
const CTRL = 'input[type=range], input[type=checkbox], input[type=color], select';
const plain = (t) => t.replace(/[^\p{L}\p{N}\s.()/&+-]/gu, '').replace(/\s+/g, ' ').trim();
const slug = (t) => plain(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function nameNew(sec) { if ([...sec.querySelectorAll(CTRL)].some((c) => !c.dataset.lv && !c.dataset.skDone && !c.closest('[data-item], [data-with]'))) nameItems(sec); }
const NAMES = { rotL: 'Rotate, size, flip and reset buttons' };
function nameItems(sec) {
  // the heading a control is under ("Quality" of the preview or of the final image)
  const above = (c) => { let n = c; while (n.parentElement !== sec) n = n.parentElement; while (n && !n.matches('h3')) n = n.previousElementSibling; return n ? plain(n.firstChild.textContent) : ''; };
  const S = sec.dataset.sec, seen = new Set([...sec.querySelectorAll('[data-lv]')].map((c) => c.dataset.lv));
  for (const id in BLOCKS) { const n = $(id); if (!n || !sec.contains(n)) continue; if (GOES_WITH[id]) n.dataset.with = GOES_WITH[id]; else { n.dataset.item = id; n.dataset.itemLabel = BLOCKS[id]; } }
  sec.querySelectorAll(CTRL).forEach((c) => {
    if (c.dataset.lv || c.closest('[data-item], [data-with]')) return;
    const row = c.closest('.row') || c.parentElement, l = c.closest('label') || (row && row.querySelector('label'));
    const k = c.id || S + '.' + slug(l ? l.textContent : c.title || 'x'); let q = k, i = 1;
    while (seen.has(q)) q = k + '-' + (++i);
    seen.add(q); c.dataset.lv = q;
    if (!c.title) c.dataset.tip = above(c);
  });
  let head = null, last = '';
  const under = (id) => { last = id; if (head) head.dataset.with = (head.dataset.with + ' ' + id).trim(); };
  for (const n of sec.children) {
    if (n.matches('h3')) { head = n; n.dataset.with = ''; if (!n.querySelector('button, input')) continue; under(S + '.affine-plane'); continue; }
    if (n.matches('h2, .sk-cell, .sk-btnrow, .sk-adopted')) continue;
    if (n.dataset.item) { under(n.dataset.item); continue; }
    if (n.dataset.with) { if (head) head.dataset.with += ' ' + n.dataset.with; continue; }
    const cs = [...(n.matches(CTRL) ? [n] : []), ...n.querySelectorAll(CTRL)].map((c) => c.dataset.lv).filter(Boolean);
    if (cs.length) { cs.forEach(under); continue; }
    const btns = n.matches('button') ? [n] : [...n.querySelectorAll('button')], box = n.querySelector('input[type=text], input[type=number]');
    if (!btns.length && !box) { if (last && n.matches('p')) n.dataset.with = last; continue; }
    if (n.matches('.vrbtn')) { n.dataset.with = 'varList'; continue; }
    const id = 'b.' + S + '.' + ((btns.find((b) => b.id) || box || {}).id || slug(btns[0].textContent));
    n.dataset.item = id;
    n.dataset.itemLabel = n.matches('.addvar') ? 'Add a variation' : box && !btns.length ? plain((n.querySelector('label') || n).textContent) : (n.querySelector('label') ? plain(n.querySelector('label').textContent) + ': ' : '') + (NAMES[btns[0] && btns[0].dataset.aff] || btns.slice(0, 4).map((b) => plain(b.textContent)).filter(Boolean).join(', '));
    n.dataset.tip = btns.length === 1 && btns[0].title || (head ? plain(head.firstChild.textContent) : '');
    under(id);
  }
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
    symmetry: 'detail', conformal: 'warp', effects: 'light', palette: 'color', render: 'render', anim: 'anim' };
  const sections = [...document.querySelectorAll('#panel > .sec, #panelL > .sec')].map((s) => ({
    id: 'cf-' + s.dataset.sec, title: s.querySelector(':scope > h2').textContent, icon: ICONS[s.dataset.sec] || 'dot', el: s
  }));
  // the setups: named now, and again when the app rebuilds a panel (before the kit turns its new fields into its own)
  sections.forEach((s) => { nameItems(s.el); new MutationObserver(() => nameNew(s.el)).observe(s.el, { childList: true, subtree: true }); });
  const B = C.simple.btn, on = 'On the picture';
  const levels = {
    simple: ['top.undo', 'top.export', 'bar.flames', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.tri', 'bar.view'],
    labels: { export: 'Save' },
    save: async (kit) => {
      if (C.busy()) { kit.toast('Still saving the last one'); return; }
      const sv = C.simple.saving; sv.show(true);
      try { const c = await C.exportCanvas(...C.size()); await skSave(c, { ext: 'png', mime: 'image/png' }, 'campfire'); kit.toast('Saved ' + c.width + ' × ' + c.height); }
      catch (e) { if (e.message !== 'cancelled') kit.toast('Not saved: ' + e.message); }
      finally { sv.show(false); }
    },
    items: [
      { id: 'bar.flames', label: 'Flames', group: on, tip: 'Examples, new random flames and scripts, as pictures', els: [B.flames] },
      { id: 'bar.more', label: 'More like this', group: on, tip: 'Eight variations to pick from', els: [B.more] },
      { id: 'bar.evolve', label: 'Evolve', group: on, tip: 'Change the flame a little', els: [B.evolve] },
      { id: 'bar.surprise', label: 'Surprise me', group: on, tip: 'A brand-new random flame', els: [B.surprise] },
      { id: 'bar.tri', label: 'Triangles', group: on, tip: 'Drag the triangles the flame is made of', els: [B.tri, C.simple.strip] },
      { id: 'bar.view', label: 'Reset view', group: on, tip: 'Shows once you have moved', els: [B.view] },
      { id: 'status', label: 'Render info', group: on, tip: 'Device, density and speed, in the corner', els: [$('status')] },
      { id: 'hint', label: 'Mouse and touch hint', group: on, els: [$('hint')] },
      { id: 'warn', label: 'Render notes', group: on, tip: 'What a loaded flame uses that Campfire cannot draw', els: [$('warn')] },
      { id: 'top.saveflame', label: 'Save .flame', group: 'Top bar', els: [$('bSaveTop')] },
      { id: 'top.tri', label: 'Triangles button', group: 'Top bar', els: [$('bTri')] },
      { id: 'top.grid', label: 'Grid', group: 'Top bar', tip: 'Editing grid with snapping', els: [$('bGrid')] },
      { id: 'top.fine', label: 'Fine', group: 'Top bar', tip: 'Drags go slower', els: [$('bFine')] },
      { id: 'top.fit', label: 'Fit', group: 'Top bar', tip: 'Fit the view to the flame', els: [$('bFit')] },
      { id: 'top.pause', label: 'Pause', group: 'Top bar', tip: 'Pause the preview', els: [$('bPause')] }
    ],
    note: false,   // every flame sets most values: "hidden in use" would always be on
    onChange: () => setTimeout(() => C.relayout(), 0)
  };
  const kit = window.SnickerKit.create({
    app: 'Campfire', version: '0.14.0', levels,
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
    keys: [['Drag', 'Pan'], ['Wheel / pinch', 'Zoom'], ['Two fingers', 'Pan'], ['T / double-tap', 'Triangles'], ['G', 'Grid'], ['R', 'Random flame'], [', / .', 'Animation: frame back / on'], ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo']],
    about: 'Campfire is a browser flame fractal editor. Its renderer and variations are ported from JWildfire by Andreas Maschke and its contributors, and it reads and writes JWildfire, Apophysis and flam3 .flame files. Campfire is an independent project, not affiliated with or endorsed by the JWildfire project; variation code keeps JWildfire\'s LGPL 2.1 licence and author credits. Export renders the final image at the chosen size with the Render section\'s quality. Created with help from Claude AI.'
  });
  window.__kit = kit;
  ['bSaveTop', 'bTri', 'bGrid', 'bFine', 'bFit', 'bPause'].forEach((id) => kit.addTop($(id)));
  $('top').style.display = 'none'; $('app').style.display = 'none';
  new ResizeObserver(() => C.relayout()).observe($('viewbox'));
  C.relayout();
  kit.syncHistory();
  C.animAllowed();   // the Animation section: desktop only
}
(function wait(n) { if (window.campfireKit || n > 400) start(); else setTimeout(() => wait(n + 1), 25); })(0);
