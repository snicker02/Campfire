// mutgrid.js — the mutation grid, as in JWildfire's MutaGen: the flame as the parent with 8 (3 × 3) or 15 (4 × 4)
// mutated children, each rendered in its own tile. Click a child to make it the parent and breed again; Back returns
// to the parent before. As "More like this" (Simple) it is a 3 × 3 with just Back, New set and Done.
import { el } from './widgets.js';
import { Renderer } from '../engine/renderer.js';
import { mutateFlame } from '../engine/random.js';
import { cloneFlame } from '../engine/flame.js';
import { ensureFlameImages, flameUsesImages } from '../engine/variations/images.js';

const DENSITY = 24, TRIES = 4, TIMEOUT = 9000;

// how much of a picture isn't background (its corner-average colour isn't known, so: against the flame's own), 0..1
export function coverage(img, bg = [0, 0, 0]) {
  let n = 0; const N = img.length / 4;
  for (let i = 0; i < img.length; i += 4) if (Math.abs(img[i] - bg[0]) + Math.abs(img[i + 1] - bg[1]) + Math.abs(img[i + 2] - bg[2]) > 36) n++;
  return n / N;
}
// mean difference between two pictures of one size, 0..1, compared in 8 × 8 blocks so the noise of a quick render
// doesn't count as a change
export function difference(a, b, w, h) {
  const B = 8; let sum = 0, n = 0;
  for (let y0 = 0; y0 + B <= h; y0 += B) for (let x0 = 0; x0 + B <= w; x0 += B) {
    let r = 0, g = 0, l = 0;
    for (let y = y0; y < y0 + B; y++) for (let x = x0; x < x0 + B; x++) { const i = (y * w + x) * 4; r += a[i] - b[i]; g += a[i + 1] - b[i + 1]; l += a[i + 2] - b[i + 2]; }
    sum += (Math.abs(r) + Math.abs(g) + Math.abs(l)) / (3 * B * B * 255); n++;
  }
  return n ? sum / n : 0;
}
// a child worth showing: not (nearly) empty, and visibly not its parent
export function childOK(img, parentImg, w, h, bg) {
  const c = coverage(img, bg), p = coverage(parentImg, bg);
  return c >= Math.min(0.06, p * 0.5) && c >= p * 0.3 && difference(img, parentImg, w, h) > 0.008;
}
export function breed(parent, strength, keepColours) {
  const f = mutateFlame(parent, strength);
  if (keepColours) {
    f.layers[0].palette = JSON.parse(JSON.stringify(parent.layers[0].palette));
    for (const k of ['xforms', 'finalXForms']) f.layers[0][k].forEach((x, i) => { const o = parent.layers[0][k][i]; if (o) x.color = o.color; });
  }
  return f;
}

// small renders, one after another, on the CPU workers (they do every flame, solid ones included)
export class TileRenderer {
  constructor(workers) {
    this.r = new Renderer({ workers, toneLive: false, postEvery: 40, onImage: (img, w, h) => { if (this.res) { const r = this.res; this.res = null; clearTimeout(this.t); r({ img: new Uint8ClampedArray(img), w, h }); } } });
  }
  async render(flame, w, h, density = DENSITY) {
    const f = cloneFlame(flame); f.spatialOversampling = 1;
    if (flameUsesImages(f)) await ensureFlameImages(f).catch(() => false);
    if (this.dead) return null;
    return new Promise((res) => {
      this.res = res;
      this.t = setTimeout(() => { if (this.res === res) { this.res = null; this.r.stop(); res(null); } }, TIMEOUT);   // a very slow flame: skipped
      this.r.start(f, w, h, density);
    });
  }
  cancel() { clearTimeout(this.t); const r = this.res; this.res = null; if (r) { this.r.stop(); r(null); } }
  destroy() { this.dead = true; clearTimeout(this.t); const r = this.res; this.res = null; this.r.done = true; clearTimeout(this.r.toneTimer); this.r.destroy(); if (r) r(null); }
}

export class MutationGrid {
  // getFlame() → the flame; onPick(flame) makes one the current flame; onOpen / onClose; workers() → how many to use
  constructor({ host, getFlame, onPick, onOpen, onClose, workers }) {
    Object.assign(this, { getFlame, onPick, onOpen, onClose, workers });
    this.isOpen = false; this.size = 3; this.strength = 0.6; this.keep = false; this.back = []; this.tiles = []; this.run = 0;
    const size = el('select', { 'aria-label': 'Grid size' }, el('option', { value: 3, text: '3 × 3' }), el('option', { value: 4, text: '4 × 4' }));
    size.addEventListener('change', () => { this.size = +size.value; this.layout(); this.reroll(); });
    const val = el('span', { text: '0.60' }), str = el('input', { type: 'range', min: 0.1, max: 2, step: 0.05 }); str.value = '0.6';
    str.addEventListener('input', () => { this.strength = +str.value; val.textContent = this.strength.toFixed(2); });
    str.addEventListener('change', () => this.reroll());
    const keep = el('input', { type: 'checkbox' }); keep.addEventListener('change', () => { this.keep = keep.checked; this.reroll(); });
    this.title = el('b');
    this.bBack = el('button', { type: 'button', text: '↶ Back', onclick: () => this.goBack() });
    this.bNew = el('button', { type: 'button', text: '⟳ New set', onclick: () => this.reroll() });
    const done = el('button', { type: 'button', class: 'go', text: 'Done', onclick: () => this.close() });
    this.cells = el('div', { class: 'mg-cells' });
    this.note = el('p');
    this.root = el('div', { class: 'mg', role: 'dialog', hidden: '' },
      el('div', { class: 'mg-bar' }, this.title, el('span', { class: 'mg-adv' }, size), el('label', { class: 'mg-adv' }, 'Strength', str, val), el('label', { class: 'mg-adv' }, keep, 'Keep colours'), this.bBack, this.bNew, done),
      this.cells, this.note);
    host.append(this.root);
    window.addEventListener('keydown', (e) => { if (this.isOpen && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); } }, true);
  }
  get parentIndex() { return this.n === 3 ? 4 : 0; }   // the middle of a 3 × 3, the first of a 4 × 4
  open(simple = false) {
    if (this.isOpen) return;
    this.isOpen = true; this.simple = simple;
    this.root.classList.toggle('mg-simple', simple);
    this.title.textContent = simple ? 'More like this' : 'Mutation grid';
    this.root.setAttribute('aria-label', this.title.textContent);
    this.note.textContent = 'Pick one you like to see more like it. The outlined one is yours when you press Done.';
    this.back = [];
    this.root.hidden = false;
    if (this.onOpen) this.onOpen();
    this.tr = new TileRenderer(this.workers());
    this.layout(); this.reroll();
  }
  close() {
    if (!this.isOpen) return;
    this.isOpen = false; this.run++;
    this.tr.destroy(); this.tr = null;
    this.root.hidden = true;
    if (this.onClose) this.onClose();
  }
  layout() {
    const n = this.n = this.simple ? 3 : this.size, f = this.getFlame(), a = f.width / f.height;
    this.cells.textContent = ''; this.tiles = [];
    // the biggest tiles of the flame's shape that fit
    const W = this.cells.clientWidth, H = this.cells.clientHeight, g = 6;
    const w = Math.max(40, Math.floor(Math.min((W - g * (n - 1)) / n, (H - g * (n - 1)) / n * a)));
    this.cells.style.gridTemplateColumns = `repeat(${n}, ${w}px)`;
    const k = Math.min(1, 320 / Math.max(w, w / a));
    this.tw = Math.max(32, Math.round(w * k)); this.th = Math.max(32, Math.round(w / a * k));
    for (let i = 0; i < n * n; i++) {
      const cv = el('canvas', { width: this.tw, height: this.th }), mine = i === this.parentIndex;
      const b = el('button', { type: 'button', class: 'mg-t' + (mine ? ' parent' : ''), 'aria-label': mine ? 'Yours' : 'Variation ' + (i + 1), onclick: () => this.pick(i) }, cv, mine ? el('span', { text: 'Yours' }) : null);
      this.cells.append(b); this.tiles.push({ b, cv, flame: null });
    }
  }
  show(t, flame, r) {
    t.flame = flame; t.img = r;
    t.b.classList.remove('wait'); t.b.disabled = false;
    if (r) { if (t.cv.width !== r.w || t.cv.height !== r.h) { t.cv.width = r.w; t.cv.height = r.h; } t.cv.getContext('2d').putImageData(new ImageData(r.img, r.w, r.h), 0, 0); }
  }
  async reroll() {
    const run = ++this.run, tr = this.tr, live = () => this.isOpen && run === this.run;
    tr.cancel();   // the render under way belongs to the old set
    this.bBack.disabled = !this.back.length;
    const parent = this.getFlame(), bg = [parent.bgColor && parent.bgColor[0] || 0, parent.bgColor && parent.bgColor[1] || 0, parent.bgColor && parent.bgColor[2] || 0];
    const P = this.tiles[this.parentIndex], kids = this.tiles.filter((t) => t !== P);
    for (const t of kids) { t.flame = null; t.b.disabled = true; t.b.classList.add('wait'); }
    if (this.queue) await this.queue;
    if (!live()) return;
    let free; this.queue = new Promise((r) => { free = r; });
    try {
      const p = P.flame === parent && P.img ? P.img : await tr.render(parent, this.tw, this.th);
      if (!live()) return;
      this.show(P, parent, p);
      for (const t of kids) {
        let best = null;
        for (let k = 0; k < TRIES; k++) {
          // a little stronger each time the change didn't show
          const f = breed(parent, this.strengthNow() * (1 + k * 0.35), this.simple ? false : this.keep), r = await tr.render(f, this.tw, this.th);
          if (!live()) return;
          if (!r) continue;
          const good = !p || childOK(r.img, p.img, r.w, r.h, bg);
          if (good || !best) best = { f, r };
          if (good) break;
        }
        if (best) this.show(t, best.f, best.r); else t.b.classList.remove('wait');
      }
    } finally { free(); }
  }
  strengthNow() { return this.simple ? 0.6 : this.strength; }
  pick(i) {
    const t = this.tiles[i], P = this.tiles[this.parentIndex];
    if (!t || !t.flame) return;
    if (t === P) { this.reroll(); return; }
    this.back.push(this.getFlame());
    this.onPick(t.flame);
    this.show(P, this.getFlame(), t.img);
    this.reroll();
  }
  goBack() {
    const f = this.back.pop(); if (!f) return;
    this.onPick(f); this.reroll();
  }
}
