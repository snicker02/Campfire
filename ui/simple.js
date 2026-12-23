// simple.js — the plain controls on the picture for Simple and My setup: the bar under it (Flames, More like this,
// Evolve, Surprise me, Triangles, Reset view), the strip that goes with the triangles, the flame gallery, the card on
// a blank flame and the progress of a one-press save. kit-glue.js hands the bar's buttons to the kit as items of the
// Simple / My setup / Full setups; which ones show is the kit's business.
import { el } from './widgets.js';

const svg = (d) => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const ICON = {
  flames: svg('<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="11" y="3" width="6" height="6" rx="1"/><rect x="3" y="11" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>'),
  more: svg('<circle cx="10" cy="10" r="2.6"/><circle cx="4" cy="5" r="1.6"/><circle cx="16" cy="5" r="1.6"/><circle cx="4" cy="15" r="1.6"/><circle cx="16" cy="15" r="1.6"/>'),
  evolve: svg('<path d="M4 16c0-6 4-9 12-12-1 8-4 12-10 12M4 16c2-4 4-6 7-7.5"/>'),
  surprise: svg('<rect x="3.5" y="3.5" width="13" height="13" rx="2.5"/><path d="M7 7h.01M13 7h.01M10 10h.01M7 13h.01M13 13h.01" stroke-width="2.2"/>'),
  tri: svg('<path d="M10 3.500L17 16H3z"/>'),
  view: svg('<path d="M4 10a6 6 0 106-6H6M8.500 1.500L6 4l2.500 2.500"/>'),
};

// actions: { flames, more, evolve, surprise, tri, view }. Returns { bar, btn } with a button per action.
export function buildBar(host, actions) {
  const bar = el('div', { class: 'cf-bar' }), btn = {};
  const add = (id, label, title) => {
    const b = btn[id] = el('button', { class: 'cf-b', type: 'button', title, onclick: actions[id] });
    b.innerHTML = ICON[id] + `<span>${label}</span>`; bar.append(b);
  };
  add('flames', 'Flames', 'Pick a flame by its picture: examples, new random ones, or a script');
  add('more', 'More like this', 'See eight variations of this flame and pick the one you like');
  add('evolve', 'Evolve', 'Change this flame a little');
  add('surprise', 'Surprise me', 'A brand-new random flame');
  add('tri', 'Triangles', 'Show the triangles this flame is made of and drag them to reshape it');
  add('view', 'Reset view', 'Go back to where this flame started');
  btn.view.hidden = true;
  btn.tri.setAttribute('aria-pressed', 'false');
  host.append(bar);
  return { bar, btn };
}

// What the triangles need, without the Transforms panel: how a drag works, one more, one less.
export function buildTriStrip(host, { mode, add, remove }) {
  const strip = el('div', { class: 'cf-strip', role: 'group', 'aria-label': 'Triangles' });
  const seg = el('div', { class: 'cf-seg' }), modes = {};
  for (const [m, label, title] of [['move', 'Move', 'Drag a triangle to move it, or a corner to stretch it'], ['rotate', 'Turn', 'Drag a triangle to turn it'], ['scale', 'Resize', 'Drag a triangle to make it bigger or smaller']])
    seg.append(modes[m] = el('button', { type: 'button', title, text: label, onclick: () => mode(m) }));
  const plus = el('button', { type: 'button', title: 'Add a triangle', text: '+ Add', onclick: add });
  const minus = el('button', { type: 'button', title: 'Remove the selected triangle', text: 'Remove', onclick: remove });
  strip.append(seg, plus, minus);
  strip.hidden = true;
  host.append(strip);
  return { strip, sync(on, m, canRemove) { strip.hidden = !on; for (const k in modes) { modes[k].classList.toggle('on', k === m); modes[k].setAttribute('aria-pressed', String(k === m)); } minus.disabled = !canRemove; } };
}

// "360_3D_Pano_BS" → "360 3D Pano"
export const scriptLabel = (n) => n.replace(/[_-]+/g, ' ').replace(/\s*\bBS\b\s*$/, '').replace(/\s+/g, ' ').trim();
export const scriptFile = (n) => n.trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

// scripts whose flames come out all but empty in Campfire: not in the gallery (still in the Style list)
export const NO_PICTURE = ['Mobius Solid Experiment 11714 3 BS', 'Reciversion_BS'];

// The flame gallery: examples and scripts as pictures made ahead of time (tools/thumbs.py), and new random flames.
// examples() → [{ file, name }]; scripts: [{ name, credit }]; onExample(file); onScript(name) → Promise;
// batch(grid, count, { status, done, pick }) fills grid with new random flames; stopBatch()
export class FlameGallery {
  constructor({ host, version = '', examples, scripts, onExample, onScript, batch, stopBatch }) {
    Object.assign(this, { version, examples, scripts, onExample, onScript, batch, stopBatch });
    this.isOpen = false; this.tab = 'examples';
    const x = this.closeBtn = el('button', { class: 'cg-x', type: 'button', 'aria-label': 'Close', text: '✕', onclick: () => this.close() });
    const tabs = el('div', { class: 'cf-seg cg-tabs' }); this.tabs = {}; this.panes = {};
    const body = el('div', { class: 'cg-body' });
    for (const [id, label] of [['examples', 'Examples'], ['random', 'New random'], ['scripts', 'Scripts']]) {
      tabs.append(this.tabs[id] = el('button', { type: 'button', text: label, onclick: () => this.show(id) }));
      body.append(this.panes[id] = el('div', { class: 'cg-pane', hidden: '' }));
    }
    this.root = el('div', { class: 'cg', role: 'dialog', 'aria-label': 'Flames', hidden: '' }, el('div', { class: 'cg-head' }, el('b', { text: 'Flames' }), tabs, x), body);
    host.append(this.root);
    window.addEventListener('keydown', (e) => { if (this.isOpen && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); } }, true);
  }
  tile(dir, file, label, title, pick) {
    const im = el('img', { alt: '', loading: 'lazy', width: 240, height: 180 });
    im.addEventListener('error', () => im.remove());   // one without a picture still shows its name
    im.src = `thumbs/${dir}/${file}.jpg` + (this.version ? '?v=' + this.version : '');
    return el('button', { class: 'cg-t', type: 'button', title: title || '', onclick: pick }, im, el('span', { text: label }));
  }
  async fill(id) {   // on first use, so the pictures aren't loaded until someone looks
    const p = this.panes[id];
    if (p.firstChild) return;
    if (id === 'examples') {
      const row = el('div', { class: 'cg-row' }); p.append(row);
      const list = await this.examples();
      if (!list.length) row.append(el('p', { text: 'The examples could not be loaded.' }));
      for (const it of list) row.append(this.tile('examples', it.file.replace(/\.flame$/, ''), it.name.replace(/^JWildfire example 0*/, 'Example '), it.name, () => { this.close(); this.onExample(it.file); }));
    } else if (id === 'scripts') {
      const row = el('div', { class: 'cg-row' }), none = el('p', { class: 'cg-none', text: 'No script matches that.', hidden: '' });
      const find = el('input', { type: 'search', placeholder: 'Find a script', 'aria-label': 'Find a script', spellcheck: 'false' });
      for (const s of this.scripts) row.append(this.tile('scripts', scriptFile(s.name), scriptLabel(s.name), s.credit ? 'By ' + s.credit : '', () => { this.close(); this.onScript(s.name); }));
      find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); let n = 0; for (const b of row.children) { b.hidden = !(b.textContent + ' ' + b.title).toLowerCase().includes(q); if (!b.hidden) n++; } none.hidden = n > 0; });
      p.append(el('div', { class: 'cg-tools' }, find, el('span', { text: 'A script makes a new flame every time, so yours will differ from the picture.' })), row, none);
    } else {
      const row = el('div', { class: 'cg-row' }), note = el('span', { role: 'status' });
      const go = el('button', { type: 'button', class: 'cg-go', text: 'Make 12 new ones' });
      const run = () => { go.disabled = true; row.textContent = ''; this.batch(row, 12, { cls: 'cg-t cg-n', w: 200, h: 150, status: (d, n) => { note.textContent = d < n ? `Making them: ${d} of ${n}` : ''; }, done: () => { go.disabled = false; note.textContent = ''; }, pick: () => this.close() }); };
      go.addEventListener('click', run);
      p.append(el('div', { class: 'cg-tools' }, go, note), row);
      run();
    }
  }
  show(id) {
    this.tab = id;
    for (const k in this.tabs) { this.tabs[k].classList.toggle('on', k === id); this.tabs[k].setAttribute('aria-pressed', String(k === id)); this.panes[k].hidden = k !== id; }
    this.fill(id);
  }
  open(tab) { this.isOpen = true; this.root.hidden = false; this.show(tab || this.tab); this.closeBtn.focus({ preventScroll: true }); }
  close() { this.isOpen = false; this.root.hidden = true; }
}

// on a blank flame: where to start
export function buildStart(host, { flames, surprise }) {
  const box = el('div', { class: 'cf-start', hidden: '' }, el('b', { text: 'Start with a flame' }),
    el('div', {}, el('button', { type: 'button', class: 'go', text: 'Browse flames', onclick: flames }), el('button', { type: 'button', text: 'Surprise me', onclick: surprise })));
  host.append(box);
  return box;
}

// the progress of a save while the Render section isn't on screen
export function buildSaving(host, cancel) {
  const bar = el('i'), txt = el('span'), box = el('div', { class: 'cf-saving', role: 'status', hidden: '' }, txt, el('div', {}, bar), el('button', { type: 'button', text: 'Cancel', onclick: cancel }));
  host.append(box);
  return { show(on) { box.hidden = !on; if (on) this.set(0); }, set(f) { bar.style.width = (f * 100).toFixed(1) + '%'; txt.textContent = `Saving your picture: ${Math.floor(f * 100)}%`; } };
}
