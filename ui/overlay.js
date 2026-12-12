// overlay.js — interaction layer over the render: camera pan/zoom and the triangle editor.
import { computeView } from '../engine/iterator.js';
import { gridOf, drawGrid, gridSnap, snapAngle, snapLength } from './grid.js';

const TRI_COLORS = ['#ff9b4a', '#5ad0ff', '#9dff6a', '#ff6ad5', '#ffe15a', '#a98bff', '#5affc8', '#ff6a6a', '#c9c9c9', '#ffb3e6'];

export class Overlay {
  constructor(canvas, app) {
    this.cv = canvas; this.app = app;
    this.ctx = canvas.getContext('2d');
    this.pointers = new Map();
    this.drag = null;
    this.lastTap = { t: 0, x: 0, y: 0 };
    this.cssW = 1; this.cssH = 1; this.dpr = 1;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.up(e, true));
    canvas.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  resize(w, h) {
    this.cssW = w; this.cssH = h;
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    this.draw();
  }

  // display mapping (no filter border, no oversampling)
  viewFor(f) {
    return computeView({ ...f, spatialFilterRadius: 0, spatialOversampling: 1 }, this.cssW, this.cssH);
  }
  w2s(v, x, y) { return [(x * v.cosa + y * v.sina + v.rcX) * v.bws, (y * v.cosa - x * v.sina + v.rcY) * v.bhs]; }
  s2w(v, sx, sy) {
    const px = sx / v.bws - v.rcX, py = sy / v.bhs - v.rcY;
    return [px * v.cosa - py * v.sina, px * v.sina + py * v.cosa];
  }
  local(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  // ------------------------------------------------------------ drawing
  coefsOf(xf) { return this.app.affOf(xf); }
  // JWildfire draws triangles in Apophysis's layout (FlamePanel / AbstractControlShape.affineTransformedX/Y):
  // O = (c20, c21) and X = O + (c00, c01) sit where they act on the image, but the Y corner is O - (c10, c11),
  // so an identity transform shows Y pointing up. Same here, so triangles look and drag like JWildfire's.
  triPoints(v, c) {
    const O = this.w2s(v, c[4], c[5]);
    const X = this.w2s(v, c[4] + c[0], c[5] + c[1]);
    const Y = this.w2s(v, c[4] - c[2], c[5] - c[3]);
    return { O, X, Y };
  }
  // the view as the grid needs it: flame units <-> CSS pixels, pixels per unit, the canvas size
  gridMap(v) { return { P: (x, y) => this.w2s(v, x, y), toW: (sx, sy) => this.s2w(v, sx, sy), ppu: v.bws, W: this.cssW, H: this.cssH }; }
  draw() {
    const g = this.ctx, d = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    const f = this.app.flame;
    const grid = gridOf(this.app.grid);
    if (!f || (!this.app.showTriangles && !grid)) return;
    const v = this.viewFor(f);
    g.setTransform(d, 0, 0, d, 0, 0);
    if (grid) drawGrid(g, grid, this.gridMap(v));
    if (!this.app.showTriangles) return;
    const L = this.app.layer();
    // reference triangle
    const ref = this.triPoints(v, [1, 0, 0, 1, 0, 0]);
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.setLineDash([3, 4]); g.lineWidth = 1;
    this.path(ref); g.stroke(); g.setLineDash([]);
    const sel = this.app.sel;
    const items = [...L.xforms.map((x, i) => ({ x, kind: 'x', i })), ...L.finalXForms.map((x, i) => ({ x, kind: 'f', i }))];
    // selected last so it draws on top
    items.sort((a, b) => (a.kind === sel.kind && a.i === sel.i) - (b.kind === sel.kind && b.i === sel.i));
    for (const it of items) {
      const isSel = it.kind === sel.kind && it.i === sel.i;
      const col = it.kind === 'f' ? '#ffffff' : TRI_COLORS[it.i % TRI_COLORS.length];
      const P = this.triPoints(v, this.coefsOf(it.x));
      g.lineWidth = isSel ? 2 : 1.2;
      g.strokeStyle = col; g.globalAlpha = isSel ? 1 : 0.55;
      if (it.kind === 'f') g.setLineDash([6, 4]);
      this.path(P);
      if (isSel) { g.fillStyle = col; g.globalAlpha = 0.12; g.fill(); g.globalAlpha = 1; }
      g.stroke(); g.setLineDash([]);
      g.globalAlpha = isSel ? 1 : 0.6;
      const r = isSel ? 6 : 3.5;
      for (const [k, p] of Object.entries(P)) {
        g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2);
        g.fillStyle = k === 'O' ? col : '#111'; g.fill(); g.strokeStyle = col; g.stroke();
        if (isSel) { g.fillStyle = '#fff'; g.font = '11px system-ui'; g.fillText(k === 'O' ? 'O' : this.app.planeAxes()[k === 'X' ? 0 : 1].toUpperCase(), p[0] + 8, p[1] - 6); }
      }
      g.fillStyle = col; g.font = (isSel ? 'bold ' : '') + '12px system-ui';
      g.fillText((it.kind === 'f' ? 'F' : '') + (it.i + 1), (P.O[0] + P.X[0] + P.Y[0]) / 3 - 4, (P.O[1] + P.X[1] + P.Y[1]) / 3 + 4);
      g.globalAlpha = 1;
    }
    // where the grid pulled the dragged point
    if (this.snapShow) {
      const s = this.w2s(v, this.snapShow.x, this.snapShow.y);
      g.beginPath(); g.arc(s[0], s[1], 7, 0, Math.PI * 2);
      g.strokeStyle = '#fdba74'; g.lineWidth = 1.5; g.stroke();
    }
  }
  path(P) { const g = this.ctx; g.beginPath(); g.moveTo(P.O[0], P.O[1]); g.lineTo(P.X[0], P.X[1]); g.lineTo(P.Y[0], P.Y[1]); g.closePath(); }

  // ------------------------------------------------------------ hit test
  hit(sx, sy, coarse) {
    const f = this.app.flame, L = this.app.layer();
    const v = this.viewFor(f);
    const R = coarse ? 22 : 11;
    const sel = this.app.sel;
    const items = [...L.xforms.map((x, i) => ({ x, kind: 'x', i })), ...L.finalXForms.map((x, i) => ({ x, kind: 'f', i }))];
    items.sort((a, b) => (b.kind === sel.kind && b.i === sel.i) - (a.kind === sel.kind && a.i === sel.i));
    for (const it of items) {
      const P = this.triPoints(v, this.coefsOf(it.x));
      for (const k of ['X', 'Y', 'O']) { const p = P[k]; if (Math.hypot(p[0] - sx, p[1] - sy) <= R) return { ...it, part: k, P }; }
    }
    for (const it of items) {
      const P = this.triPoints(v, this.coefsOf(it.x));
      if (inTri(sx, sy, P.O, P.X, P.Y)) return { ...it, part: 'in', P };
    }
    return null;
  }

  // ------------------------------------------------------------ pointer handling
  down(e) {
    if (!this.app.flame) return;
    // placing a light globe: this tap picks the surface point (main.js app.pickAt)
    if (this.app.globePick && this.pointers.size === 0) { const p = this.local(e); e.preventDefault(); this.app.pickAt(p[0] / this.cssW, p[1] / this.cssH); return; }
    try { this.cv.setPointerCapture(e.pointerId); } catch (err) { }
    const p = this.local(e);
    this.pointers.set(e.pointerId, { x: p[0], y: p[1], x0: p[0], y0: p[1] });
    const f = this.app.flame;
    if (this.pointers.size === 1) {
      const coarse = e.pointerType === 'touch' || e.pointerType === 'pen';
      const h = this.app.showTriangles ? this.hit(p[0], p[1], coarse) : null;
      if (h) {
        this.app.select(h.kind, h.i);
        const c = this.coefsOf(h.kind === 'f' ? this.app.layer().finalXForms[h.i] : this.app.layer().xforms[h.i]);
        const v = this.viewFor(f);
        // mouse: the right button on a triangle rotates it about its O corner, whichever part was grabbed
        const force = e.pointerType === 'mouse' && e.button === 2 ? 'rotate' : null;
        this.drag = { type: 'tri', h, base: c.slice(), v, start: p, startW: this.s2w(v, p[0], p[1]), moved: false, force };
      } else {
        this.drag = { type: 'pan', v: this.viewFor(f), start: p, cx: f.centreX, cy: f.centreY, moved: false };
      }
      this.cv.classList.add('dragging');
    } else if (this.pointers.size === 2) {
      // switch to pinch / two-finger pan
      if (this.drag && this.drag.type === 'tri' && this.drag.moved) this.app.affineChanged(true);
      const [a, b] = [...this.pointers.values()];
      const mid = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      const v = this.viewFor(f);
      this.drag = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid0: mid, ppu0: f.pixelsPerUnit, cx: f.centreX, cy: f.centreY, W0: this.s2w(v, mid[0], mid[1]), moved: false };
    }
  }

  move(e) {
    const pt = this.pointers.get(e.pointerId);
    if (!pt) return;
    const p = this.local(e);
    pt.x = p[0]; pt.y = p[1];
    const d = this.drag;
    if (!d) return;
    const f = this.app.flame;
    if (d.type === 'pan') {
      if (!d.moved && Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) < 3) return;
      d.moved = true;
      const w0 = this.s2w(d.v, d.start[0], d.start[1]), w1 = this.s2w(d.v, p[0], p[1]);
      const k = this.app.fine ? FINE.view : 1;
      f.centreX = d.cx - (w1[0] - w0[0]) * k; f.centreY = d.cy - (w1[1] - w0[1]) * k;
      this.app.cameraChanged(false);
    } else if (d.type === 'pinch') {
      const [a, b] = [...this.pointers.values()];
      if (!a || !b) return;
      d.moved = true;
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      let mid = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      if (this.app.fine) {
        // a tenth of the zoom and of the two-finger pan
        f.pixelsPerUnit = d.ppu0 * Math.pow(dist / d.d0, FINE.view);
        mid = [d.mid0[0] + (mid[0] - d.mid0[0]) * FINE.view, d.mid0[1] + (mid[1] - d.mid0[1]) * FINE.view];
      } else f.pixelsPerUnit = d.ppu0 * dist / d.d0;
      f.centreX = d.cx; f.centreY = d.cy;
      const v = this.viewFor(f);
      const W1 = this.s2w(v, mid[0], mid[1]);
      f.centreX = d.cx + (d.W0[0] - W1[0]); f.centreY = d.cy + (d.W0[1] - W1[1]);
      this.app.cameraChanged(false);
    } else if (d.type === 'tri') {
      if (!d.moved && Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) < 2) return;
      d.moved = true;
      const L = this.app.layer();
      const xf = d.h.kind === 'f' ? L.finalXForms[d.h.i] : L.xforms[d.h.i];
      const c = this.coefsOf(xf), b = d.base;
      const W = this.s2w(d.v, p[0], p[1]);
      // Fine edit: the triangle and its corners move a twentieth as far as the pointer
      const fm = this.app.fine ? FINE.move : 1;
      const dx = (W[0] - d.startW[0]) * fm, dy = (W[1] - d.startW[1]) * fm;
      const part = d.force ? 'in' : d.h.part, mode = d.force || this.app.triMode;
      // grid snapping (Alt held: off): the dragged corner, or the O corner when the whole triangle moves; rotation
      // to the grid's angles, scaling to its spacing
      const grid = gridOf(this.app.grid), snap = grid && this.app.grid.snap && !e.altKey ? +this.app.grid.strength || 0 : 0;
      const M = this.gridMap(d.v);
      this.snapShow = null;
      const S = (x, y) => {
        if (!(snap > 0)) return [x, y];
        const r = gridSnap(grid, snap, x, y, M);
        if (r.hit) this.snapShow = r.hit;
        return [r.x, r.y];
      };
      if (part === 'O') {
        // move origin only, X and Y stay where they are
        const Xa = [b[4] + b[0], b[5] + b[1]], Ya = [b[4] - b[2], b[5] - b[3]];
        [c[4], c[5]] = S(b[4] + dx, b[5] + dy);
        c[0] = Xa[0] - c[4]; c[1] = Xa[1] - c[5]; c[2] = c[4] - Ya[0]; c[3] = c[5] - Ya[1];
      } else if (part === 'X') { const [x, y] = S(b[4] + b[0] + dx, b[5] + b[1] + dy); c[0] = x - b[4]; c[1] = y - b[5]; }
      else if (part === 'Y') { const [x, y] = S(b[4] - b[2] + dx, b[5] - b[3] + dy); c[2] = b[4] - x; c[3] = b[5] - y; }
      else if (mode === 'move') { [c[4], c[5]] = S(b[4] + dx, b[5] + dy); }
      else {
        const O = d.h.P.O;
        const a0 = Math.atan2(d.start[1] - O[1], d.start[0] - O[0]), a1 = Math.atan2(p[1] - O[1], p[0] - O[0]);
        if (mode === 'rotate') {
          let da = a1 - a0;
          if (this.app.fine) da = (Math.atan2(Math.sin(da), Math.cos(da))) * FINE.rotate;
          const ca = Math.cos(da), sa = Math.sin(da);
          c[0] = b[0] * ca - b[1] * sa; c[1] = b[0] * sa + b[1] * ca;
          c[2] = b[2] * ca - b[3] * sa; c[3] = b[2] * sa + b[3] * ca;
          if (snap > 0) {
            // the X arm's direction onto the grid's angles; both arms turn together
            const a = Math.atan2(c[1], c[0]), a2 = snapAngle(grid, snap, a);
            if (a2 !== a) {
              const ca2 = Math.cos(a2 - a), sa2 = Math.sin(a2 - a);
              const c0 = c[0] * ca2 - c[1] * sa2, c1 = c[0] * sa2 + c[1] * ca2, c2 = c[2] * ca2 - c[3] * sa2, c3 = c[2] * sa2 + c[3] * ca2;
              c[0] = c0; c[1] = c1; c[2] = c2; c[3] = c3;
            }
          }
        } else {
          const r0 = Math.hypot(d.start[0] - O[0], d.start[1] - O[1]) || 1, r1 = Math.hypot(p[0] - O[0], p[1] - O[1]);
          let s = r1 / r0;
          if (this.app.fine) s = Math.pow(Math.max(s, 1e-6), FINE.scale);
          if (snap > 0) {
            // the X arm's length onto the grid's spacing
            const L = Math.hypot(b[0], b[1]) * s, L2 = snapLength(grid, snap, L, M);
            if (L > 0 && L2 !== L) s *= L2 / L;
          }
          c[0] = b[0] * s; c[1] = b[1] * s; c[2] = b[2] * s; c[3] = b[3] * s;
        }
      }
      this.app.affineChanged(false);
    }
  }

  up(e, cancel) {
    const pt = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    try { this.cv.releasePointerCapture(e.pointerId); } catch (err) { }
    const d = this.drag;
    if (this.pointers.size === 0) {
      this.cv.classList.remove('dragging');
      if (this.snapShow) { this.snapShow = null; this.draw(); }
      if (d && d.moved) {
        if (d.type === 'tri') this.app.affineChanged(true);
        else this.app.cameraChanged(true);
      } else if (d && !cancel && pt && d.type !== 'pinch') {
        // tap: double-tap toggles triangles
        const now = performance.now();
        if (now - this.lastTap.t < 320 && Math.hypot(pt.x - this.lastTap.x, pt.y - this.lastTap.y) < 24) {
          this.lastTap.t = 0;
          this.app.toggleTriangles();
        } else this.lastTap = { t: now, x: pt.x, y: pt.y };
      }
      this.drag = null;
    } else if (this.pointers.size === 1 && d && d.type === 'pinch') {
      // remaining finger continues as pan
      if (d.moved) this.app.cameraChanged(true);
      const [q] = [...this.pointers.values()];
      const f = this.app.flame;
      this.drag = { type: 'pan', v: this.viewFor(f), start: [q.x, q.y], cx: f.centreX, cy: f.centreY, moved: false };
    }
  }

  wheel(e) {
    if (!this.app.flame) return;
    e.preventDefault();
    const f = this.app.flame;
    const p = this.local(e);
    // over the selected triangle the wheel scales it about its O corner; anywhere else it zooms the view
    if (this.app.showTriangles && !this.drag) {
      const h = this.hit(p[0], p[1], false), sel = this.app.sel;
      if (h && h.kind === sel.kind && h.i === sel.i) {
        const L = this.app.layer(), xf = h.kind === 'f' ? L.finalXForms[h.i] : L.xforms[h.i];
        const c = this.coefsOf(xf);
        const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015) * (this.app.fine ? FINE.scale : 1));
        for (let q = 0; q < 4; q++) c[q] *= k;
        this.app.affineChanged(false);
        clearTimeout(this.triWheelT);
        this.triWheelT = setTimeout(() => this.app.affineChanged(true), 350);
        return;
      }
    }
    const v0 = this.viewFor(f);
    const W0 = this.s2w(v0, p[0], p[1]);
    const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015) * (this.app.fine ? FINE.view : 1));
    f.pixelsPerUnit *= k;
    const v1 = this.viewFor(f);
    const W1 = this.s2w(v1, p[0], p[1]);
    f.centreX += W0[0] - W1[0]; f.centreY += W0[1] - W1[1];
    this.app.cameraChanged(false);
    clearTimeout(this.wheelT);
    this.wheelT = setTimeout(() => this.app.cameraChanged(true), 350);
  }
}

// JWildfire's Fine edit (FlamePanel.fineMovement), as a share of the normal speed: a triangle or corner moves at
// 0.05 instead of 1, rotation 0.05 instead of 0.5, scaling 0.05 instead of 0.25, the view at a tenth
export const FINE = { move: 0.05, rotate: 0.1, scale: 0.2, view: 0.1 };

function inTri(px, py, a, b, c) {
  const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const P = [px, py];
  const d1 = s(P, a, b), d2 = s(P, b, c), d3 = s(P, c, a);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}
