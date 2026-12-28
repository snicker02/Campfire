// animpanel.js — the Animation section: frames, playback, JWildfire's motion curves (a list and a curve editor),
// and rendering the animation to a video or PNG frames. Desktop only (main.js hides it on phones and tablets).
// The flame's curves and frame logic are in engine/motion.js; main.js does the rendering (ctl.*).
import { el, fmtNum } from './widgets.js';
import {
  FLAME_PROPS, LAYER_PROPS, XFORM_PROPS, XFORM_RELATIVE, INTERPOLATIONS, allCurves, newCurve, evalEnvelope, evalCurve,
  setKey, deleteKey, moveKey, autoFitRange, propertyValue, nextKeyFrame, hasKeyAt,
} from '../engine/motion.js';

const LS_KEY = 'campfire.animKey';
const INTERP_LABEL = { SPLINE: 'Spline', BEZIER: 'Bézier', LINEAR: 'Linear' };

export class AnimPanel {
  // ctl: { flame(), frame(), setFrame(n, quick), curvesChanged(final), flameChanged(), selection(), render(opts), cancelRender() }
  constructor(host, ctl) {
    this.host = host; this.ctl = ctl;
    this.sel = null;          // { owner, name } of the curve in the editor
    this.playing = false; this.playT = 0;
    try { this.keying = localStorage.getItem(LS_KEY) !== '0'; } catch (e) { this.keying = true; }
    this.build();
  }

  // ------------------------------------------------------------ static layout
  build() {
    const h = this.host;
    h.innerHTML = '';
    const frameRng = this.frameRng = el('input', { type: 'range', min: 1, max: 100, step: 1, 'aria-label': 'Frame' });
    const frameNum = this.frameNum = el('input', { type: 'number', min: 1, step: 1, class: 'anframe', 'aria-label': 'Frame number' });
    frameRng.addEventListener('input', () => { frameNum.value = frameRng.value; this.ctl.setFrame(+frameRng.value, true); });
    frameRng.addEventListener('change', () => this.ctl.setFrame(+frameRng.value, false));
    frameNum.addEventListener('change', () => this.ctl.setFrame(+frameNum.value || 1, false));
    // a real timeline (snicker-kit keeps it as it is: data-sk="keep")
    h.append(el('div', { class: 'row anframerow', 'data-sk': 'keep' }, el('label', { text: 'Frame' }), frameRng, frameNum));
    const b = (text, title, fn, cls) => el('button', { type: 'button', text, title, class: cls, onclick: fn });
    this.playB = b('▶ Play', 'Play the animation in the preview (a quick, noisy preview; Render animation makes the real one)', () => this.togglePlay(), 'primary');
    h.append(el('div', { class: 'btnrow antransport' },
      b('⏮', 'First frame', () => this.ctl.setFrame(1, false)),
      b('◆◀', 'Previous key (any curve)', () => { const k = nextKeyFrame(this.ctl.flame(), this.ctl.frame(), false); if (k > 0) this.ctl.setFrame(k, false); }),
      this.playB,
      b('▶◆', 'Next key (any curve)', () => { const k = nextKeyFrame(this.ctl.flame(), this.ctl.frame(), true); if (k > 0) this.ctl.setFrame(k, false); }),
      b('⏭', 'Last frame', () => this.ctl.setFrame(this.frameCount(), false))));
    const intRow = (label, key, min, max, title) => {
      const inp = el('input', { type: 'number', min, max, step: 1 });
      inp.addEventListener('change', () => {
        const v = Math.round(+inp.value);
        if (!(v >= min && v <= max)) { inp.value = this.ctl.flame()[key]; return; }
        this.ctl.flame()[key] = v; this.ctl.flameChanged(); this.refresh();
      });
      const row = el('div', { class: 'row', title }, el('label', { text: label }), inp);
      row.refresh = () => { inp.value = this.ctl.flame()[key] || (key === 'fps' ? 25 : 100); };
      return row;
    };
    this.fcRow = intRow('Frames', 'frameCount', 1, 100000, 'How many frames the animation has (JWildfire\'s frame count)');
    this.fpsRow = intRow('FPS', 'fps', 1, 240, 'Frames per second of the rendered video');
    this.lenNote = el('span', { class: 'muted anlen' });
    h.append(this.fcRow, this.fpsRow);
    const keyCb = el('input', { type: 'checkbox', checked: this.keying || null });
    keyCb.addEventListener('change', () => { this.keying = keyCb.checked; try { localStorage.setItem(LS_KEY, this.keying ? '1' : '0'); } catch (e) { } });
    h.append(el('div', { class: 'row' }, el('label', { class: 'inline', title: 'As in JWildfire: change a setting on a frame after 1 and it gets a motion curve, with a key at frame 1 (the value it had) and one at this frame. Off: settings with a curve go back to it on the next frame.' }, keyCb, ' Key edits on this frame')));
    h.append(el('p', { class: 'muted anhint', text: 'Go to a frame, then change anything (a slider, a triangle, the view…): it is keyed there. Curves from JWildfire files play too.' }));

    h.append(el('h3', { text: 'Motion curves' }));
    // the list and the editor keep their own layout (snicker-kit: data-sk="keep")
    this.list = el('div', { class: 'anlist', 'data-sk': 'keep', id: 'animList' });
    h.append(this.list);
    const ed = this.editor = el('div', { class: 'anedit', 'data-sk': 'keep', id: 'animCurve' });
    this.cv = el('canvas', { class: 'ancanvas', tabindex: 0, title: 'Drag a key to move it · double-click to add a key · right-click or Delete removes the selected key' });
    this.edTitle = el('div', { class: 'antitle' });
    this.keyFrame = el('input', { type: 'number', step: 1, 'aria-label': 'Key frame' });
    this.keyValue = el('input', { type: 'number', step: 'any', 'aria-label': 'Key value' });
    this.keyFrame.addEventListener('change', () => this.editKey(+this.keyFrame.value, null));
    this.keyValue.addEventListener('change', () => this.editKey(null, parseFloat(this.keyValue.value)));
    this.interp = el('select', { 'aria-label': 'Interpolation' }, INTERPOLATIONS.map(i => el('option', { value: i, text: INTERP_LABEL[i] })));
    this.interp.addEventListener('change', () => { const c = this.curve(); if (c) { c.interpolation = this.interp.value; this.changed(true); } });
    const kb = (text, title, fn) => el('button', { type: 'button', text, title, onclick: fn });
    ed.append(this.edTitle, this.cv,
      el('div', { class: 'ankey' }, el('span', { text: 'Key' }), this.keyFrame, el('span', { text: '=' }), this.keyValue,
        kb('✕', 'Delete the selected key', () => this.deleteSelected())),
      el('div', { class: 'ankey' }, this.interp,
        kb('◆ Key here', 'A key on this frame with the curve\'s value here', () => this.keyHere()),
        kb('↻ Loop', 'Make it loop: the last frame gets the value of frame 1', () => this.makeLoop()),
        kb('Fit', 'Fit the view to the keys', () => { const c = this.curve(); if (c) { autoFitRange(c); this.draw(); } })));
    h.append(ed);
    this.addSel = el('select', { 'aria-label': 'Property to animate' });
    h.append(el('div', { class: 'row addcurve' }, this.addSel, el('button', { type: 'button', text: '+ Curve', title: 'Animate this property: a curve with keys at the first and last frame', onclick: () => this.addCurve() })));
    h.append(el('div', { class: 'btnrow' }, el('button', { type: 'button', text: 'Delete keys on this frame', onclick: () => this.deleteKeysHere() })));

    // rendering
    h.append(el('h3', { text: 'Render animation' }));
    this.fmt = el('select', {}, [['mp4', 'MP4 video (H.264)'], ['webm', 'WebM video (VP9)'], ['png', 'PNG frames (.zip)']].map(([v, t]) => el('option', { value: v, text: t })));
    this.vq = el('select', {}, [['0', 'Draft'], ['1', 'Good'], ['2', 'High'], ['3', 'Maximum']].map(([v, t]) => el('option', { value: v, text: t })));
    this.vq.value = '2';
    this.from = el('input', { type: 'number', min: 1, step: 1, value: 1, 'aria-label': 'First frame' });
    this.to = el('input', { type: 'number', min: 1, step: 1, 'aria-label': 'Last frame' });
    this.q = el('input', { type: 'number', min: 1, max: 100000, step: 10, value: 100, 'aria-label': 'Quality per frame' });
    this.sizeNote = el('p', { class: 'note' });
    this.renderB = el('button', { type: 'button', class: 'primary', text: 'Render animation', onclick: () => this.startRender() });
    this.cancelB = el('button', { type: 'button', text: 'Cancel', hidden: true, onclick: () => this.ctl.cancelRender() });
    this.prog = el('div', { class: 'prog', hidden: true }, el('div'), el('span'));
    h.append(el('div', { class: 'row' }, el('label', { text: 'Format' }), this.fmt),
      el('div', { class: 'row anvq' }, el('label', { text: 'Video quality' }), this.vq),
      el('div', { class: 'row' }, el('label', { text: 'Frames' }), this.from, el('span', { text: '–' }), this.to),
      el('div', { class: 'row', title: 'Quality (samples per pixel) of each frame. Higher is smoother and slower; 50–200 is usual for video.' }, el('label', { text: 'Quality' }), this.q),
      this.sizeNote, el('div', { class: 'btnrow' }, this.renderB, this.cancelB), this.prog);
    // (snicker-kit moves a select into a field of its own: hide that)
    this.fmt.addEventListener('change', () => { const r = this.vq.closest('.sk-cell') || this.vq.closest('.row'); if (r) r.hidden = this.fmt.value === 'png'; });

    // the editor's canvas
    this.drag = null;
    this.cv.addEventListener('pointerdown', (e) => this.down(e));
    this.cv.addEventListener('pointermove', (e) => this.move(e));
    this.cv.addEventListener('pointerup', (e) => this.up(e));
    this.cv.addEventListener('pointercancel', (e) => this.up(e));
    this.cv.addEventListener('dblclick', (e) => this.dbl(e));
    this.cv.addEventListener('contextmenu', (e) => { e.preventDefault(); const i = this.hit(e); if (i >= 0) { this.curve().selectedIdx = i; this.deleteSelected(); } });
    this.cv.addEventListener('keydown', (e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.deleteSelected(); } });
    if (window.ResizeObserver) new ResizeObserver(() => this.draw()).observe(this.cv);
  }

  frameCount() { const f = this.ctl.flame(); return Math.max(1, (f && f.frameCount) || 100); }

  // ------------------------------------------------------------ refresh
  refresh() {
    const f = this.ctl.flame();
    if (!f) return;
    this.fcRow.refresh(); this.fpsRow.refresh();
    const n = this.frameCount();
    this.frameRng.max = n; this.frameNum.max = n; this.from.max = n; this.to.max = n;
    if (!(+this.to.value >= 1) || +this.to.value > n || this.lastN !== n) this.to.value = n;
    if (+this.from.value > n) this.from.value = 1;
    this.lastN = n;
    this.fpsRow.querySelector('input').title = `${n} frames at ${f.fps || 25} fps = ${(n / (f.fps || 25)).toFixed(2)} s`;
    this.refreshFrame();
    this.buildList();
    this.buildAddList();
    this.refreshSize();
  }
  refreshSize() {
    const s = this.ctl.size();
    this.sizeNote.textContent = `${s[0]} × ${s[1]} — the final image size (Render section). Video sizes are rounded down to even numbers.`;
  }
  refreshFrame() {
    const fr = this.ctl.frame();
    this.frameRng.value = fr; if (document.activeElement !== this.frameNum) this.frameNum.value = fr;
    this.frameNum.classList.toggle('onkey', hasKeyAt(this.ctl.flame(), fr));
    this.draw();
    this.syncKeyFields();
  }
  curve() {
    if (!this.sel) return null;
    const c = this.sel.owner.curves && this.sel.owner.curves[this.sel.name];
    return c && c.x ? c : null;
  }
  buildList() {
    const f = this.ctl.flame(), list = this.list;
    list.innerHTML = '';
    const items = allCurves(f);
    const cur = this.sel && items.find(it => it.owner === this.sel.owner && it.name === this.sel.name);
    // (where a curve sits can change: transforms added or removed before it)
    this.sel = cur ? { owner: cur.owner, name: cur.name, label: cur.label, where: cur.where } : null;
    if (!this.sel && items.length) this.sel = { owner: items[0].owner, name: items[0].name, label: items[0].label, where: items[0].where };
    let onRow = null;
    if (!items.length) list.append(el('div', { class: 'muted anempty', text: 'No motion curves yet.' }));
    for (const it of items) {
      const on = this.sel && this.sel.owner === it.owner && this.sel.name === it.name;
      const cb = el('input', { type: 'checkbox', checked: it.c.enabled || null, title: 'Curve on / off' });
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => { it.c.enabled = cb.checked; this.changed(true); });
      const del = el('button', { type: 'button', class: 'andel', text: '✕', title: 'Remove this curve (the property keeps its value on this frame)' });
      del.addEventListener('click', (e) => { e.stopPropagation(); delete it.owner.curves[it.name]; if (!Object.keys(it.owner.curves).length) delete it.owner.curves; this.sel = null; this.changed(true); });
      const row = el('div', { class: 'anitem' + (on ? ' on' : '') + (it.c.enabled ? '' : ' off'), title: it.where + ' · ' + it.label },
        cb, el('span', { class: 'anname', text: it.label }), el('span', { class: 'anwhere', text: it.where + (it.c.parent ? ' · +parent' : '') }),
        el('span', { class: 'ankeys', text: it.c.x.length + (it.c.x.length === 1 ? ' key' : ' keys') }), del);
      row.addEventListener('click', () => { this.sel = { owner: it.owner, name: it.name, label: it.label, where: it.where }; this.buildList(); this.draw(); this.syncKeyFields(); });
      list.append(row);
      if (on) onRow = row;
    }
    if (onRow) { const lt = list.scrollTop, lh = list.clientHeight, rt = onRow.offsetTop; if (rt < lt || rt + onRow.offsetHeight > lt + lh) list.scrollTop = Math.max(0, rt - lh / 2); }
    this.editor.hidden = !this.curve();
    const c = this.curve();
    if (c) { this.interp.value = c.interpolation || 'SPLINE'; this.edTitle.textContent = `${this.sel.where} · ${this.sel.label}`; }
    this.draw(); this.syncKeyFields();
  }
  // the properties of the flame, the layer and the selected transform that can get a curve
  buildAddList() {
    const f = this.ctl.flame(), s = this.ctl.selection(), sel = this.addSel, keep = sel.value;
    sel.innerHTML = '';
    const has = (owner, n) => !!(owner && owner.curves && owner.curves[n]);
    const grp = (label, items) => { const g = el('optgroup', { label }); items.forEach(o => g.append(o)); if (items.length) sel.append(g); };
    const opt = (val, text, owner, n) => el('option', { value: val, text: text + (has(owner, n) ? ' ✓' : ''), disabled: has(owner, n) || null });
    this.addMap = new Map();
    const add = (key, owner, kind, name, label) => { this.addMap.set(key, { owner, kind, name, label }); return opt(key, label, owner, name); };
    if (s.xf) {
      const items = [];
      for (const [n, l] of XFORM_RELATIVE.filter(p => p[0].startsWith('xy'))) items.push(add('x:' + n, s.xf, 'xform', n, l));
      for (const [n, l] of XFORM_PROPS.slice(0, 6)) items.push(add('x:' + n, s.xf, 'xform', n, l));
      for (const [n, l] of XFORM_PROPS.filter(p => p[0].startsWith('xyCoeff') || p[0].startsWith('xyPostCoeff'))) items.push(add('x:' + n, s.xf, 'xform', n, l));
      for (const [n, l] of XFORM_RELATIVE.filter(p => !p[0].startsWith('xy'))) items.push(add('x:' + n, s.xf, 'xform', n, l));
      for (const [n, l] of XFORM_PROPS.slice(6).filter(p => !p[0].startsWith('xy'))) items.push(add('x:' + n, s.xf, 'xform', n, l));
      grp(s.xfLabel, items);
      s.xf.variations.forEach((v, vi) => {
        grp(`${s.xfLabel} · ${v.name}`, ['amount', ...Object.keys(v.params || {})].map(pn => add(`v:${vi}:${pn}`, v, 'var', pn, `${v.name} ${pn}`)));
      });
    }
    grp('Flame', FLAME_PROPS.map(([n, l]) => add('f:' + n, f, 'flame', n, l)));
    if (f.layers.length > 1 && s.layer) grp(`Layer ${s.li + 1}`, LAYER_PROPS.map(([n, l]) => add('l:' + n, s.layer, 'layer', n, l)));
    if (keep && this.addMap.has(keep) && !sel.querySelector(`option[value="${CSS.escape(keep)}"]`).disabled) sel.value = keep;
  }

  // ------------------------------------------------------------ editing curves
  changed(final) { this.ctl.curvesChanged(final); }
  addCurve() {
    const a = this.addMap && this.addMap.get(this.addSel.value);
    if (!a) return;
    const n = this.frameCount();
    const v = propertyValue(a.owner, a.kind, a.name);
    if (v === null) return;
    // a rotate curve starts as one full turn, everything else holds its value (drag the keys from there)
    const rot = /Rotate$/.test(a.name);
    const c = newCurve(n > 1 ? [1, n] : [1], n > 1 ? [v, rot ? v + 360 : v] : [v], rot ? 'LINEAR' : 'SPLINE');
    if (!a.owner.curves) a.owner.curves = {};
    a.owner.curves[a.name] = c;
    this.sel = { owner: a.owner, name: a.name };
    this.changed(true);
  }
  syncKeyFields() {
    const c = this.curve();
    const i = c ? Math.min(c.selectedIdx | 0, c.x.length - 1) : -1;
    this.keyFrame.disabled = this.keyValue.disabled = i < 0;
    if (i < 0) { this.keyFrame.value = ''; this.keyValue.value = ''; return; }
    if (document.activeElement !== this.keyFrame) this.keyFrame.value = c.x[i];
    if (document.activeElement !== this.keyValue) this.keyValue.value = fmtNum(c.y[i], 7);
  }
  editKey(frame, value) {
    const c = this.curve(); if (!c || !c.x.length) return;
    const i = Math.min(c.selectedIdx | 0, c.x.length - 1);
    c.selectedIdx = moveKey(c, i, frame !== null && isFinite(frame) ? frame : c.x[i], value !== null && isFinite(value) ? value : c.y[i]);
    this.changed(true);
  }
  deleteSelected() {
    const c = this.curve(); if (!c || !c.x.length) return;
    if (c.x.length === 1) { delete this.sel.owner.curves[this.sel.name]; this.sel = null; }
    else deleteKey(c, c.x[Math.min(c.selectedIdx | 0, c.x.length - 1)]);
    this.changed(true);
  }
  keyHere() {
    const c = this.curve(); if (!c) return;
    const fr = this.ctl.frame();
    c.selectedIdx = setKey(c, fr, evalEnvelope(c, fr));
    this.changed(true);
  }
  makeLoop() {
    const c = this.curve(); if (!c || !c.x.length) return;
    const n = this.frameCount();
    if (n <= 1) return;
    setKey(c, n, evalEnvelope(c, 1));
    c.selectedIdx = c.x.indexOf(n);
    this.changed(true);
  }
  deleteKeysHere() { this.ctl.deleteKeysHere(); }

  // ------------------------------------------------------------ the curve editor
  view(c) {
    // frames: the animation (and any keys outside it); values: the keys and the curve between them, padded
    const n = this.frameCount();
    let x0 = Math.min(1, ...c.x), x1 = Math.max(n, ...c.x);
    if (x1 - x0 < 2) x1 = x0 + 2;
    const pad = (x1 - x0) * 0.04;
    let y0 = Infinity, y1 = -Infinity;
    const steps = 160;
    for (let k = 0; k <= steps; k++) { const v = evalEnvelope(c, x0 + (x1 - x0) * k / steps); if (v < y0) y0 = v; if (v > y1) y1 = v; }
    for (const y of c.y) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!(y1 - y0 > 1e-9)) { const m = Math.abs(y0) > 1e-9 ? Math.abs(y0) * 0.2 : 0.5; y0 -= m; y1 += m; }
    const yp = (y1 - y0) * 0.12;
    return { x0: x0 - pad, x1: x1 + pad, y0: y0 - yp, y1: y1 + yp };
  }
  draw() {
    const cv = this.cv, c = this.curve();
    if (!c || this.editor.hidden) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(120, Math.round(cv.clientWidth || 300)), H = Math.max(80, Math.round(cv.clientHeight || 150));
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v = this.drag && this.drag.view ? this.drag.view : this.view(c);
    this.lastView = v; this.lastW = W; this.lastH = H;
    const sx = (x) => (x - v.x0) / (v.x1 - v.x0) * W, sy = (y) => H - (y - v.y0) / (v.y1 - v.y0) * H;
    const css = getComputedStyle(cv);
    const fg = css.getPropertyValue('--fg').trim() || '#e9e4ee', mut = css.getPropertyValue('--mut').trim() || '#8f879a', line = css.getPropertyValue('--line').trim() || '#2c2832';
    g.clearRect(0, 0, W, H);
    // the animation's frames
    const n = this.frameCount();
    g.fillStyle = 'rgba(255,138,61,0.06)'; g.fillRect(sx(1), 0, sx(n) - sx(1), H);
    // grid: frames and values
    g.strokeStyle = line; g.lineWidth = 1; g.font = '10px system-ui, sans-serif'; g.fillStyle = mut;
    const nice = (span, px) => { const raw = span / Math.max(1, px / 60); const p = Math.pow(10, Math.floor(Math.log10(raw))); return [1, 2, 5, 10].map(m => m * p).find(s => s >= raw); };
    const fx = nice(v.x1 - v.x0, W), fy = nice(v.y1 - v.y0, H * 1.6);
    g.beginPath();
    for (let x = Math.ceil(v.x0 / fx) * fx; x <= v.x1; x += fx) { const X = Math.round(sx(x)) + 0.5; g.moveTo(X, 0); g.lineTo(X, H); g.fillText(String(Math.round(x)), X + 2, H - 3); }
    for (let y = Math.ceil(v.y0 / fy) * fy; y <= v.y1; y += fy) { const Y = Math.round(sy(y)) + 0.5; g.moveTo(0, Y); g.lineTo(W, Y); g.fillText(fmtNum(y, 4), 2, Y - 2); }
    g.stroke();
    // the curve (its own keys; with a parent, the sum dashed)
    const plot = (fn, style, dash) => {
      g.strokeStyle = style; g.lineWidth = 1.6; g.setLineDash(dash || []); g.beginPath();
      for (let X = 0; X <= W; X++) { const t = v.x0 + (v.x1 - v.x0) * X / W, Y = sy(fn(t)); if (X === 0) g.moveTo(X, Y); else g.lineTo(X, Y); }
      g.stroke(); g.setLineDash([]);
    };
    if (c.parent) plot((t) => evalCurve(c, t), mut, [4, 3]);
    plot((t) => evalEnvelope(c, t), c.enabled ? '#ff8a3d' : mut);
    // the current frame
    const fr = this.ctl.frame(), FX = Math.round(sx(fr)) + 0.5;
    g.strokeStyle = fg; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(FX, 0); g.lineTo(FX, H); g.stroke(); g.globalAlpha = 1;
    // keys
    const si = Math.min(c.selectedIdx | 0, c.x.length - 1);
    c.x.forEach((x, i) => {
      const X = sx(x), Y = sy(c.y[i]);
      g.fillStyle = i === si ? '#ffd28a' : '#ff8a3d'; g.strokeStyle = '#0c0b0e'; g.lineWidth = 1.5;
      g.beginPath(); g.rect(X - (i === si ? 5 : 4), Y - (i === si ? 5 : 4), i === si ? 10 : 8, i === si ? 10 : 8); g.fill(); g.stroke();
    });
  }
  toCurve(e) {
    const r = this.cv.getBoundingClientRect(), v = this.lastView;
    const px = e.clientX - r.left, py = e.clientY - r.top;
    return { px, py, x: v.x0 + px / r.width * (v.x1 - v.x0), y: v.y0 + (1 - py / r.height) * (v.y1 - v.y0) };
  }
  hit(e) {
    const c = this.curve(); if (!c || !this.lastView) return -1;
    const p = this.toCurve(e), r = this.cv.getBoundingClientRect(), v = this.lastView;
    let best = -1, bd = 10;
    c.x.forEach((x, i) => {
      const X = (x - v.x0) / (v.x1 - v.x0) * r.width, Y = (1 - (c.y[i] - v.y0) / (v.y1 - v.y0)) * r.height;
      const d = Math.hypot(X - p.px, Y - p.py);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  down(e) {
    if (e.button !== 0) return;
    const c = this.curve(); if (!c) return;
    this.cv.focus({ preventScroll: true });
    const i = this.hit(e);
    if (i < 0) { this.ctl.setFrame(Math.round(this.toCurve(e).x), false); return; }   // a click elsewhere goes to that frame
    c.selectedIdx = i;
    this.drag = { i, id: e.pointerId, view: this.lastView, moved: false };
    try { this.cv.setPointerCapture(e.pointerId); } catch (err) { }
    this.draw(); this.syncKeyFields();
  }
  move(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    const c = this.curve(); if (!c) return;
    const p = this.toCurve(e);
    // Shift: value only (the frame stays)
    d.i = c.selectedIdx = moveKey(c, d.i, e.shiftKey ? c.x[d.i] : p.x, p.y);
    d.moved = true;
    this.draw(); this.syncKeyFields();
    this.ctl.curvesChanged(false);
  }
  up(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (d.moved) this.changed(true); else this.draw();
  }
  dbl(e) {
    const c = this.curve(); if (!c || this.hit(e) >= 0) return;
    const p = this.toCurve(e);
    c.selectedIdx = setKey(c, Math.round(p.x), p.y);
    this.changed(true);
  }

  // ------------------------------------------------------------ playback (the preview, quick and noisy)
  togglePlay() { if (this.playing) this.stopPlay(); else this.play(); }
  play() {
    if (this.playing) return;
    this.playing = true; this.playB.textContent = '⏸ Stop'; this.playB.classList.add('on');
    // a frame shows for 1 / fps at least (90 ms on fast playback), and until the preview has drawn it (3 s at most)
    let shownAt = 0;
    const step = () => {
      if (!this.playing) return;
      const f = this.ctl.flame(), n = this.frameCount(), now = performance.now();
      const wait = Math.max(1000 / ((f && f.fps) || 25), 90);
      if (shownAt && (now - shownAt < wait || (!this.ctl.painted() && now - shownAt < 3000))) { this.playT = setTimeout(step, 15); return; }
      let fr = this.ctl.frame() + 1;
      if (fr > n) fr = 1;
      this.ctl.setFrame(fr, true);
      shownAt = performance.now();
      this.playT = setTimeout(step, 15);
    };
    this.playT = setTimeout(step, 0);
  }
  stopPlay() {
    if (!this.playing) return;
    this.playing = false; clearTimeout(this.playT);
    this.playB.textContent = '▶ Play'; this.playB.classList.remove('on');
    this.ctl.setFrame(this.ctl.frame(), false);
  }

  // ------------------------------------------------------------ rendering
  startRender() {
    this.stopPlay();
    const n = this.frameCount();
    const from = Math.max(1, Math.min(n, Math.round(+this.from.value || 1))), to = Math.max(from, Math.min(n, Math.round(+this.to.value || n)));
    this.ctl.render({ format: this.fmt.value, quality: +this.vq.value, from, to, q: Math.max(1, +this.q.value || 100) });
  }
  rendering(on) {
    this.renderB.disabled = on; this.cancelB.hidden = !on; this.prog.hidden = !on;
    if (on) this.progress(0, '');
  }
  progress(frac, text) {
    this.prog.firstElementChild.style.width = (Math.max(0, Math.min(1, frac)) * 100).toFixed(1) + '%';
    this.prog.lastElementChild.textContent = text;
  }
}
