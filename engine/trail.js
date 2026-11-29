// trail.js — trail mode of Brad Stefanov's JWildfire extensions v1.15 (DefaultRenderIterationState.TrailPlotter):
// lines between the points of the chaos game, drawn as random points along them. Lines are built after the
// final transforms (MOTION: through them), before the camera and post symmetry, so they are seen in perspective
// and copied by post symmetry like everything else. Colours run along each line from the colour of its start
// to the colour of its end; Tail and Fade work on the line parameter t (t = 1 at the new point).
import { XYZPoint } from './variations/varbase.js';
import { clampTrailSamples } from './flame.js';

const HISTORY = 65;
const clamp01 = v => v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v);

export class TrailPlotter {
  /**
   * flame: the trail settings; rand(): the render's generator; project(q): plots q through the post symmetry
   * chain and the camera; motion: { ctx, transformPoint(xf, ctx, src, dst, pal), pal } for MOTION
   */
  constructor(flame, rand, project, motion) {
    this.mode = flame.trailMode;
    this.samples = clampTrailSamples(flame.trailSamples | 0);
    const ml = flame.trailMaxLength;
    this.maxLength2 = ml > 0.0 ? ml * ml : -1.0;
    this.tail = clamp01(flame.trailTail);
    this.fade = clamp01(flame.trailFade);
    this.points = !!flame.trailPoints;
    this.param1 = flame.trailParam1;
    this.param2 = flame.trailParam2;
    const n = Math.round(this.param1); // (int) Math.round
    this.chordStep = n < 1 ? 1 : (n > HISTORY - 1 ? HISTORY - 1 : n);
    this.hist = [];
    for (let i = 0; i < HISTORY; i++) this.hist.push(new XYZPoint());
    this.histPos = -1; this.histCount = 0;
    this.s = new XYZPoint();
    this.anchor = new XYZPoint();
    this.anchor.x = this.param1; this.anchor.y = this.param2; this.anchor.z = 0.0;
    this.motionSrc = new XYZPoint();
    this.mA = new XYZPoint(); this.mV = new XYZPoint(); this.mOut = new XYZPoint(); this.mFin = new XYZPoint();
    this.motionSrcValid = false;
    this.rand = rand; this.project = project; this.motion = motion;
  }

  reset() { this.histCount = 0; this.motionSrcValid = false; }

  /** MOTION needs the point before its xform: setSource is called before the xform is applied */
  needsSource() { return this.mode === 'MOTION'; }
  setSource(src) { this.motionSrc.assign(src); this.motionSrcValid = !src.isNaN(); }

  /** the k-th last plotted point, k = 1 the last one; null if there is none */
  back(k) {
    if (k > this.histCount) return null;
    let i = this.histPos - (k - 1);
    if (i < 0) i += HISTORY;
    return this.hist[i];
  }

  tooLong(a, b) {
    if (this.maxLength2 < 0.0) return false;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    return dx * dx + dy * dy + dz * dz > this.maxLength2;
  }

  nextT() { return 1.0 - this.tail * this.rand(); }

  /** plots s at (x, y, z) with the colour between a (t = 0) and b (t = 1), faded */
  emit(q, x, y, z, t, a, b) {
    const w = 1.0 - this.fade * (1.0 - t), s = this.s;
    s.assign(q);
    s.x = x; s.y = y; s.z = z;
    s.redColor = w * (a.redColor + t * (b.redColor - a.redColor));
    s.greenColor = w * (a.greenColor + t * (b.greenColor - a.greenColor));
    s.blueColor = w * (a.blueColor + t * (b.blueColor - a.blueColor));
    s.color = a.color + t * (b.color - a.color);
    this.project(s);
  }

  line(q, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (let i = 0; i < this.samples; i++) {
      const t = this.nextT();
      this.emit(q, a.x + t * dx, a.y + t * dy, a.z + t * dz, t, a, b);
    }
  }

  /** q: the new point (after the final transforms); xf: its xform; dst: the point after the xform, before the final transforms */
  plot(q, xf, dst, finals) {
    if (q.doHide || q.isNaN()) { this.histCount = 0; return; }
    const last = this.back(1);
    switch (this.mode) {
      case 'LINES':
        if (last !== null && !this.tooLong(last, q)) this.line(q, last, q);
        break;
      case 'CHORDS': {
        const from = this.back(this.chordStep);
        if (from !== null && !this.tooLong(from, q)) this.line(q, from, q);
        break;
      }
      case 'RAYS': {
        const an = this.anchor;
        an.redColor = q.redColor; an.greenColor = q.greenColor; an.blueColor = q.blueColor; an.color = q.color;
        if (!this.tooLong(an, q)) this.line(q, an, q);
        break;
      }
      case 'CURVES':
        if (last !== null && !this.tooLong(last, q)) this.curve(q, this.back(2), last);
        break;
      case 'ARCS':
        if (last !== null && !this.tooLong(last, q)) this.arc(q, last);
        break;
      case 'RIBBONS':
        if (last !== null && !this.tooLong(last, q)) this.ribbon(q, last);
        break;
      case 'MOTION':
        if (this.motionSrcValid && last !== null && xf) this.motionPath(q, last, xf, dst, finals);
        break;
    }
    if (this.points) this.project(q);
    this.histPos = (this.histPos + 1) % HISTORY;
    this.hist[this.histPos].assign(q);
    if (this.histCount < HISTORY) this.histCount++;
  }

  /** cardinal spline from p1 to p2; p0 = the point before p1 (or p1), p3 extrapolated past p2 */
  curve(p2, p0, p1) {
    if (p0 === null) p0 = p1;
    const tension = clamp01(this.param1);
    const k = 0.5 * (1.0 - tension);
    const m1x = k * (p2.x - p0.x), m1y = k * (p2.y - p0.y), m1z = k * (p2.z - p0.z);
    const m2x = k * 2.0 * (p2.x - p1.x), m2y = k * 2.0 * (p2.y - p1.y), m2z = k * 2.0 * (p2.z - p1.z);
    for (let i = 0; i < this.samples; i++) {
      const t = this.nextT();
      const t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      this.emit(p2, h00 * p1.x + h10 * m1x + h01 * p2.x + h11 * m2x, h00 * p1.y + h10 * m1y + h01 * p2.y + h11 * m2y,
        h00 * p1.z + h10 * m1z + h01 * p2.z + h11 * m2z, t, p1, p2);
    }
  }

  /** quadratic Bezier from a to b with the control point pushed sideways by bend * length */
  arc(b, a) {
    const dx = b.x - a.x, dy = b.y - a.y, bend = this.param1;
    const cx = 0.5 * (a.x + b.x) - bend * dy, cy = 0.5 * (a.y + b.y) + bend * dx;
    for (let i = 0; i < this.samples; i++) {
      const t = this.nextT(), u = 1.0 - t;
      this.emit(b, u * u * a.x + 2 * u * t * cx + t * t * b.x, u * u * a.y + 2 * u * t * cy + t * t * b.y, a.z + t * (b.z - a.z), t, a, b);
    }
  }

  /** a line with width: points spread across it, narrowing to the ends with taper */
  ribbon(b, a) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dy * dy);
    const nx = len > 1.0e-12 ? -dy / len : 0.0, ny = len > 1.0e-12 ? dx / len : 0.0;
    const taper = clamp01(this.param2);
    for (let i = 0; i < this.samples; i++) {
      const t = this.nextT();
      const profile = 1.0 - taper + taper * Math.sin(Math.PI * t);
      const off = (this.rand() - 0.5) * this.param1 * profile;
      this.emit(b, a.x + t * dx + off * nx, a.y + t * dy + off * ny, a.z + t * dz, t, a, b);
    }
  }

  /**
   * The xform applied with strength t: the affine part blended from the identity, the normal variations with
   * amount * t plus (1 - t) of the affine point, the post affine part blended from the identity, then the final
   * xforms. Pre and post variations are left out of the in-between points; the path is corrected so that it
   * still ends exactly at the new point.
   */
  motionPath(q, last, xf, dst, finals) {
    const mOut = this.mOut, mFin = this.mFin, M = this.motion;
    this.partial(xf, 1.0, mOut);
    const ex = dst.x - mOut.x, ey = dst.y - mOut.y, ez = dst.z - mOut.z;
    if (ex !== ex || ey !== ey || ez !== ez) return;
    for (let i = 0; i < this.samples; i++) {
      const t = this.nextT();
      this.partial(xf, t, mOut);
      mOut.x += t * ex; mOut.y += t * ey; mOut.z += t * ez;
      if (finals && finals.length > 0) {
        mOut.doHide = false;
        M.transformPoint(finals[0], M.ctx, mOut, mFin, M.pal);
        for (let k = 1; k < finals.length; k++) M.transformPoint(finals[k], M.ctx, mFin, mFin, M.pal);
      } else mFin.assign(mOut);
      if (mFin.isNaN() || mFin.doHide) continue;
      if (this.maxLength2 >= 0.0 && this.tooLong(last, mFin) && this.tooLong(q, mFin)) continue;
      this.emit(q, mFin.x, mFin.y, mFin.z, t, last, q);
    }
  }

  partial(xf, t, out) {
    const src = this.motionSrc, aff = xf.c, post = xf.pc, mA = this.mA, mV = this.mV, ctx = this.motion.ctx;
    const ax = aff[0] * src.x + aff[2] * src.y + aff[4];
    const ay = aff[1] * src.x + aff[3] * src.y + aff[5];
    mA.clear();
    mA.x = src.x + t * (ax - src.x);
    mA.y = src.y + t * (ay - src.y);
    mA.z = src.z;
    mA.color = src.color;
    mV.clear();
    let any = false;
    for (const s of xf.norm) { s.f.transform(ctx, s.proxy, mA, mV, t * s.amount); any = true; }
    let vx, vy, vz;
    if (any) { vx = mV.x + (1.0 - t) * mA.x; vy = mV.y + (1.0 - t) * mA.y; vz = mV.z + (1.0 - t) * mA.z; }
    else { vx = mA.x; vy = mA.y; vz = mA.z; }
    const px = post[0] * vx + post[2] * vy + post[4];
    const py = post[1] * vx + post[3] * vy + post[5];
    out.clear();
    out.x = vx + t * (px - vx);
    out.y = vy + t * (py - vy);
    out.z = vz;
    out.color = src.color;
  }
}
