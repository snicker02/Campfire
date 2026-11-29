import java.io.*;
import java.util.*;

/**
 * Campfire harness: JWildfire's TrailPlotter (DefaultRenderIterationState of the v1.15 extensions, copied
 * verbatim below) on random point sequences; MOTION runs with small stand-in xforms (linear, spherical, swirl
 * variations and affine final transforms), written the same way in trailcheck.mjs.
 *
 *   java TrailRun cases.txt out.jsonl [steps per case, default 400]
 *   cases.txt lines: MODE seed samples maxLength tail fade points(0/1) param1 param2 finals
 */
public class TrailRun {
  // ---------------------------------------------------------------- stand-ins for JWildfire's classes
  static class XYZPoint {
    double x, y, z, color, redColor, greenColor, blueColor;
    boolean doHide;

    void assign(XYZPoint p) {
      x = p.x; y = p.y; z = p.z; color = p.color; redColor = p.redColor; greenColor = p.greenColor; blueColor = p.blueColor; doHide = p.doHide;
    }

    void clear() {
      x = y = z = color = redColor = greenColor = blueColor = 0.0;
      doHide = false;
    }

    boolean isNaN() {
      return Double.isNaN(x) || Double.isNaN(y) || Double.isNaN(z);
    }
  }

  enum TrailMode {
    OFF, LINES, CURVES, ARCS, CHORDS, RAYS, RIBBONS, MOTION
  }

  static class Flame {
    TrailMode trailMode;
    int trailSamples;
    double trailMaxLength, trailTail, trailFade, trailParam1, trailParam2;
    boolean trailPoints;
    TrailMode getTrailMode() { return trailMode; }
    int getTrailSamples() { return trailSamples; }
    double getTrailMaxLength() { return trailMaxLength; }
    double getTrailTail() { return trailTail; }
    double getTrailFade() { return trailFade; }
    boolean isTrailPoints() { return trailPoints; }
    double getTrailParam1() { return trailParam1; }
    double getTrailParam2() { return trailParam2; }
    static int clampTrailSamples(int pSamples) { return pSamples < 1 ? 1 : (pSamples > 256 ? 256 : pSamples); }
  }

  interface Func {
    void transform(Object ctx, XForm xf, XYZPoint a, XYZPoint v, double amount);
  }

  static class Variation {
    Func f;
    double amount;
    int priority;
    int getPriority() { return priority; }
    Func getFunc() { return f; }
    double getAmount() { return amount; }
  }

  static class XForm {
    double[] aff, post;
    List<Variation> vars = new ArrayList<Variation>();
    double[] getXYAffine() { return aff; }
    double[] getXYPostAffine() { return post; }
    int getVariationCount() { return vars.size(); }
    Variation getVariation(int i) { return vars.get(i); }

    /** the final transforms: the affine map only */
    void transformPoint(Object ctx, XYZPoint a, XYZPoint v, XYZPoint src, XYZPoint dst) {
      double x = aff[0] * src.x + aff[2] * src.y + aff[4], y = aff[1] * src.x + aff[3] * src.y + aff[5];
      dst.x = x;
      dst.y = y;
      dst.z = src.z;
      dst.color = src.color;
      dst.redColor = src.redColor;
      dst.greenColor = src.greenColor;
      dst.blueColor = src.blueColor;
      dst.doHide = src.doHide;
    }
  }

  static final Func LINEAR = (ctx, xf, a, v, amt) -> { v.x += amt * a.x; v.y += amt * a.y; v.z += amt * a.z; };
  static final Func SPHERICAL = (ctx, xf, a, v, amt) -> { double r = amt / (a.x * a.x + a.y * a.y + 1e-6); v.x += r * a.x; v.y += r * a.y; };
  static final Func SWIRL = (ctx, xf, a, v, amt) -> { double r2 = a.x * a.x + a.y * a.y, s = Math.sin(r2), c = Math.cos(r2); v.x += amt * (s * a.x - c * a.y); v.y += amt * (c * a.x + s * a.y); };

  interface PointProjector {
    void projectPoint(XYZPoint q);
  }

  static Random rnd;
  static final Object ctx = null;
  static final class RG {
    double random() { return rnd.nextDouble(); }
  }
  static final RG randGen = new RG();
  static PointProjector projector;

  // ---------------------------------------------------------------- JWildfire's TrailPlotter
  static class TrailPlotter {
    private static final int HISTORY = 65;
    private final TrailMode mode;
    private final int samples;
    private final double maxLength2;
    private final double tail;
    private final double fade;
    private final boolean points;
    private final double param1, param2;
    private final int chordStep;
    // the last plotted points, newest at histPos
    private final XYZPoint[] hist = new XYZPoint[HISTORY];
    private int histPos = -1, histCount = 0;
    private final XYZPoint s = new XYZPoint();
    private final XYZPoint anchor = new XYZPoint();
    // MOTION
    private final XYZPoint motionSrc = new XYZPoint();
    private final XYZPoint mA = new XYZPoint(), mV = new XYZPoint(), mOut = new XYZPoint(), mFin = new XYZPoint(), mFinA = new XYZPoint(), mFinV = new XYZPoint();
    private boolean motionSrcValid;

    public TrailPlotter(Flame pFlame) {
      mode = pFlame.getTrailMode();
      samples = Flame.clampTrailSamples(pFlame.getTrailSamples());
      double ml = pFlame.getTrailMaxLength();
      maxLength2 = ml > 0.0 ? ml * ml : -1.0;
      double t = pFlame.getTrailTail();
      tail = t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
      double f = pFlame.getTrailFade();
      fade = f < 0.0 ? 0.0 : (f > 1.0 ? 1.0 : f);
      points = pFlame.isTrailPoints();
      param1 = pFlame.getTrailParam1();
      param2 = pFlame.getTrailParam2();
      int n = (int) Math.round(param1);
      chordStep = n < 1 ? 1 : (n > HISTORY - 1 ? HISTORY - 1 : n);
      for (int i = 0; i < HISTORY; i++) {
        hist[i] = new XYZPoint();
      }
      anchor.x = param1;
      anchor.y = param2;
      anchor.z = 0.0;
    }

    public void reset() {
      histCount = 0;
      motionSrcValid = false;
    }

    /** MOTION needs the point before its xform: called before the xform is applied */
    public boolean needsSource() {
      return mode == TrailMode.MOTION;
    }

    public void setSource(XYZPoint pSrc) {
      motionSrc.assign(pSrc);
      motionSrcValid = !pSrc.isNaN();
    }

    /** the k-th last plotted point, k = 1 the last one; null if there is none */
    private XYZPoint back(int k) {
      if (k > histCount) {
        return null;
      }
      int i = histPos - (k - 1);
      if (i < 0) {
        i += HISTORY;
      }
      return hist[i];
    }

    private boolean tooLong(XYZPoint a, XYZPoint b) {
      if (maxLength2 < 0.0) {
        return false;
      }
      double dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      return dx * dx + dy * dy + dz * dz > maxLength2;
    }

    private double nextT() {
      return 1.0 - tail * randGen.random();
    }

    /** plots s at (x, y, z) with the colour between a (t = 0) and b (t = 1), faded */
    private void emit(XYZPoint q, double x, double y, double z, double t, XYZPoint a, XYZPoint b) {
      double w = 1.0 - fade * (1.0 - t);
      s.assign(q);
      s.x = x;
      s.y = y;
      s.z = z;
      s.redColor = w * (a.redColor + t * (b.redColor - a.redColor));
      s.greenColor = w * (a.greenColor + t * (b.greenColor - a.greenColor));
      s.blueColor = w * (a.blueColor + t * (b.blueColor - a.blueColor));
      s.color = a.color + t * (b.color - a.color);
      projector.projectPoint(s);
    }

    private void line(XYZPoint q, XYZPoint a, XYZPoint b) {
      double dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      for (int i = 0; i < samples; i++) {
        double t = nextT();
        emit(q, a.x + t * dx, a.y + t * dy, a.z + t * dz, t, a, b);
      }
    }

    public void plot(XYZPoint q, XForm pXForm, XYZPoint pDst, List<XForm> pFinalXForms) {
      if (q.doHide || q.isNaN()) {
        histCount = 0;
        return;
      }
      XYZPoint last = back(1);
      switch (mode) {
        case LINES:
          if (last != null && !tooLong(last, q)) {
            line(q, last, q);
          }
          break;
        case CHORDS: {
          XYZPoint from = back(chordStep);
          if (from != null && !tooLong(from, q)) {
            line(q, from, q);
          }
          break;
        }
        case RAYS:
          anchor.redColor = q.redColor;
          anchor.greenColor = q.greenColor;
          anchor.blueColor = q.blueColor;
          anchor.color = q.color;
          if (!tooLong(anchor, q)) {
            line(q, anchor, q);
          }
          break;
        case CURVES:
          if (last != null && !tooLong(last, q)) {
            curve(q, back(2), last);
          }
          break;
        case ARCS:
          if (last != null && !tooLong(last, q)) {
            arc(q, last);
          }
          break;
        case RIBBONS:
          if (last != null && !tooLong(last, q)) {
            ribbon(q, last);
          }
          break;
        case MOTION:
          if (motionSrcValid && last != null && pXForm != null) {
            motion(q, last, pXForm, pDst, pFinalXForms);
          }
          break;
        default:
          break;
      }
      if (points) {
        projector.projectPoint(q);
      }
      histPos = (histPos + 1) % HISTORY;
      hist[histPos].assign(q);
      if (histCount < HISTORY) {
        histCount++;
      }
    }

    /** cardinal spline from p1 to p2; p0 = the point before p1 (or p1), p3 extrapolated past p2 */
    private void curve(XYZPoint p2, XYZPoint p0, XYZPoint p1) {
      if (p0 == null) {
        p0 = p1;
      }
      double tension = param1 < 0.0 ? 0.0 : (param1 > 1.0 ? 1.0 : param1);
      double k = 0.5 * (1.0 - tension);
      // tangents: at p1 from p0 to p2, at p2 continuing the step (p3 = 2 p2 - p1)
      double m1x = k * (p2.x - p0.x), m1y = k * (p2.y - p0.y), m1z = k * (p2.z - p0.z);
      double m2x = k * 2.0 * (p2.x - p1.x), m2y = k * 2.0 * (p2.y - p1.y), m2z = k * 2.0 * (p2.z - p1.z);
      for (int i = 0; i < samples; i++) {
        double t = nextT();
        double t2 = t * t, t3 = t2 * t;
        double h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
        emit(p2, h00 * p1.x + h10 * m1x + h01 * p2.x + h11 * m2x, h00 * p1.y + h10 * m1y + h01 * p2.y + h11 * m2y,
            h00 * p1.z + h10 * m1z + h01 * p2.z + h11 * m2z, t, p1, p2);
      }
    }

    /** quadratic Bezier from a to b with the control point pushed sideways by bend * length */
    private void arc(XYZPoint b, XYZPoint a) {
      double dx = b.x - a.x, dy = b.y - a.y;
      double cx = 0.5 * (a.x + b.x) - param1 * dy, cy = 0.5 * (a.y + b.y) + param1 * dx;
      for (int i = 0; i < samples; i++) {
        double t = nextT(), u = 1.0 - t;
        emit(b, u * u * a.x + 2 * u * t * cx + t * t * b.x, u * u * a.y + 2 * u * t * cy + t * t * b.y, a.z + t * (b.z - a.z), t, a, b);
      }
    }

    /** a line with width: points spread across it, narrowing to the ends with taper */
    private void ribbon(XYZPoint b, XYZPoint a) {
      double dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      double len = Math.sqrt(dx * dx + dy * dy);
      double nx = len > 1.0e-12 ? -dy / len : 0.0, ny = len > 1.0e-12 ? dx / len : 0.0;
      double taper = param2 < 0.0 ? 0.0 : (param2 > 1.0 ? 1.0 : param2);
      for (int i = 0; i < samples; i++) {
        double t = nextT();
        double profile = 1.0 - taper + taper * Math.sin(Math.PI * t);
        double off = (randGen.random() - 0.5) * param1 * profile;
        emit(b, a.x + t * dx + off * nx, a.y + t * dy + off * ny, a.z + t * dz, t, a, b);
      }
    }

    /**
     * The xform applied with strength t: the affine part blended from the identity, the normal variations
     * with amount * t plus (1 - t) of the affine point, the post affine part blended from the identity, then
     * the final xforms. Pre and post variations are left out of the in-between points; the path is corrected
     * so that it still ends exactly at the new point.
     */
    private void motion(XYZPoint q, XYZPoint last, XForm pXForm, XYZPoint pDst, List<XForm> pFinalXForms) {
      double[] aff = pXForm.getXYAffine(), post = pXForm.getXYPostAffine();
      // end point of the approximation, to correct the path so that it ends at the real point
      partial(pXForm, aff, post, 1.0, mOut);
      double ex = pDst.x - mOut.x, ey = pDst.y - mOut.y, ez = pDst.z - mOut.z;
      if (Double.isNaN(ex) || Double.isNaN(ey) || Double.isNaN(ez)) {
        return;
      }
      for (int i = 0; i < samples; i++) {
        double t = nextT();
        partial(pXForm, aff, post, t, mOut);
        mOut.x += t * ex;
        mOut.y += t * ey;
        mOut.z += t * ez;
        if (pFinalXForms != null && pFinalXForms.size() > 0) {
          mOut.doHide = false;
          pFinalXForms.get(0).transformPoint(ctx, mFinA, mFinV, mOut, mFin);
          for (int k = 1; k < pFinalXForms.size(); k++) {
            pFinalXForms.get(k).transformPoint(ctx, mFinA, mFinV, mFin, mFin);
          }
        }
        else {
          mFin.assign(mOut);
        }
        if (mFin.isNaN() || mFin.doHide) {
          continue;
        }
        if (maxLength2 >= 0.0 && tooLong(last, mFin) && tooLong(q, mFin)) {
          continue;
        }
        emit(q, mFin.x, mFin.y, mFin.z, t, last, q);
      }
    }

    private void partial(XForm pXForm, double[] aff, double[] post, double t, XYZPoint pOut) {
      XYZPoint src = motionSrc;
      double ax = aff[0] * src.x + aff[2] * src.y + aff[4];
      double ay = aff[1] * src.x + aff[3] * src.y + aff[5];
      mA.clear();
      mA.x = src.x + t * (ax - src.x);
      mA.y = src.y + t * (ay - src.y);
      mA.z = src.z;
      mA.color = src.color;
      mV.clear();
      boolean any = false;
      for (int i = 0; i < pXForm.getVariationCount(); i++) {
        Variation v = pXForm.getVariation(i);
        if (v.getPriority() == 0) {
          v.getFunc().transform(ctx, pXForm, mA, mV, t * v.getAmount());
          any = true;
        }
      }
      double vx, vy, vz;
      if (any) {
        vx = mV.x + (1.0 - t) * mA.x;
        vy = mV.y + (1.0 - t) * mA.y;
        vz = mV.z + (1.0 - t) * mA.z;
      }
      else {
        vx = mA.x;
        vy = mA.y;
        vz = mA.z;
      }
      double px = post[0] * vx + post[2] * vy + post[4];
      double py = post[1] * vx + post[3] * vy + post[5];
      pOut.clear();
      pOut.x = vx + t * (px - vx);
      pOut.y = vy + t * (py - vy);
      pOut.z = vz;
      pOut.color = src.color;
    }
  }

  // ---------------------------------------------------------------- the run
  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new FileReader(args[0]));
    PrintWriter out = new PrintWriter(new BufferedWriter(new FileWriter(args[1])));
    int steps = args.length > 2 ? Integer.parseInt(args[2]) : 400;
    String line;
    while ((line = in.readLine()) != null) {
      String[] t = line.trim().split("\\s+");
      if (t.length < 10) continue;
      Flame f = new Flame();
      f.trailMode = TrailMode.valueOf(t[0]);
      long seed = Long.parseLong(t[1]);
      f.trailSamples = Integer.parseInt(t[2]);
      f.trailMaxLength = Double.parseDouble(t[3]);
      f.trailTail = Double.parseDouble(t[4]);
      f.trailFade = Double.parseDouble(t[5]);
      f.trailPoints = t[6].equals("1");
      f.trailParam1 = Double.parseDouble(t[7]);
      f.trailParam2 = Double.parseDouble(t[8]);
      int nFinals = Integer.parseInt(t[9]);
      Random in2 = new Random(seed * 31 + 7); // the inputs
      rnd = new Random(seed); // the plotter's generator
      final StringBuilder sb = new StringBuilder();
      projector = q -> sb.append(',').append(q.x).append(',').append(q.y).append(',').append(q.z).append(',').append(q.color).append(',').append(q.redColor).append(',').append(q.greenColor).append(',').append(q.blueColor);
      TrailPlotter tp = new TrailPlotter(f);
      tp.reset();
      XForm[] xfs = new XForm[3];
      Func[] fs = { LINEAR, SPHERICAL, SWIRL };
      for (int k = 0; k < 3; k++) {
        XForm x = new XForm();
        x.aff = new double[] { in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() - 0.5, in2.nextDouble() - 0.5 };
        x.post = new double[] { in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() - 0.5, in2.nextDouble() - 0.5 };
        for (int j = 0; j <= k; j++) {
          Variation v = new Variation();
          v.f = fs[(j + k) % 3];
          v.amount = in2.nextDouble() * 1.5;
          v.priority = (k == 2 && j == 0) ? 1 : 0; // a post variation: left out of the in-between points
          x.vars.add(v);
        }
        xfs[k] = x;
      }
      List<XForm> finals = new ArrayList<XForm>();
      for (int k = 0; k < nFinals; k++) {
        XForm x = new XForm();
        x.aff = new double[] { in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() * 2 - 1, in2.nextDouble() - 0.5, in2.nextDouble() - 0.5 };
        x.post = new double[] { 1, 0, 0, 1, 0, 0 };
        finals.add(x);
      }
      XYZPoint p = new XYZPoint(), q = new XYZPoint(), src = new XYZPoint();
      out.print("{\"case\":\"" + line.trim() + "\",\"steps\":[");
      for (int i = 0; i < steps; i++) {
        // the chaos game point before the xform (src), after it (p) and after the finals (q), drawn at random
        src.x = in2.nextDouble() * 4 - 2; src.y = in2.nextDouble() * 4 - 2; src.z = in2.nextDouble() - 0.5; src.color = in2.nextDouble();
        if (in2.nextInt(80) == 0) src.y = Double.NaN;
        int k = in2.nextInt(3);
        p.x = in2.nextDouble() * 4 - 2; p.y = in2.nextDouble() * 4 - 2; p.z = in2.nextDouble() - 0.5; p.color = in2.nextDouble();
        p.redColor = in2.nextDouble() * 200; p.greenColor = in2.nextDouble() * 200; p.blueColor = in2.nextDouble() * 200;
        p.doHide = in2.nextInt(40) == 0;
        if (in2.nextInt(60) == 0) p.x = Double.NaN;
        if (finals.size() > 0) {
          finals.get(0).transformPoint(ctx, null, null, p, q);
          for (int j = 1; j < finals.size(); j++) finals.get(j).transformPoint(ctx, null, null, q, q);
        }
        else q.assign(p);
        sb.setLength(0);
        if (tp.needsSource()) tp.setSource(src);
        tp.plot(q, xfs[k], p, finals);
        out.print((i == 0 ? "" : ",") + "[" + (sb.length() > 0 ? sb.substring(1) : "") + "]");
      }
      out.println("]}");
    }
    out.close();
  }
}
