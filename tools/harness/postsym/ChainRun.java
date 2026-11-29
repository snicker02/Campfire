import java.io.*;
import java.lang.reflect.Field;
import java.util.*;

import org.jwildfire.create.tina.base.*;
import org.jwildfire.create.tina.random.AbstractRandomGenerator;
import org.jwildfire.create.tina.render.*;

/**
 * Campfire harness: JWildfire's post-processing chain (DefaultRenderIterationState of the v1.15 extensions:
 * cut -> post symmetry -> conformal map -> camera) on given points, with a seeded java.util.Random as the
 * render's generator. Prints, per case, the brightness weights (LogScaleCalculator) and the points each
 * input point is plotted as.
 *
 *   java ChainRun cases.txt out.jsonl
 *
 * cases.txt: "case ID W H SEED", "set FIELD VALUE" (Flame stub fields; enums by name), "pt X Y Z", "end".
 */
public class ChainRun {
  interface PointProjector {
    void projectPoint(XYZPoint q);
  }

  static AbstractRandomGenerator randGen;

  // ---------------------------------------------------------------- projectors (DefaultRenderIterationState)
  static class SymmetryCutProjector implements PointProjector {
    private final PointProjector parent;
    private final SymmetryCut cut;

    SymmetryCutProjector(PointProjector pParent, SymmetryCut pCut) {
      parent = pParent;
      cut = pCut;
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide || !cut.keep(q.x, q.y))
        return;
      parent.projectPoint(q);
    }
  }

  static class DihedralSymmetryProjector implements PointProjector {
    private final PointProjector parent;
    private final double centreX, centreY;
    private final int order;
    private final double[] cosa, sina;
    private final double c2, s2;
    private final XYZPoint ps = new XYZPoint();

    DihedralSymmetryProjector(PointProjector pParent, int pOrder, double pCentreX, double pCentreY, double pMirror) {
      parent = pParent;
      order = pOrder >= 1 ? pOrder : 1;
      centreX = pCentreX;
      centreY = pCentreY;
      cosa = new double[order];
      sina = new double[order];
      for (int i = 0; i < order; i++) {
        double a = 2.0 * Math.PI * i / order;
        cosa[i] = Math.cos(a);
        sina[i] = Math.sin(a);
      }
      double m = Math.toRadians(2.0 * pMirror);
      c2 = Math.cos(m);
      s2 = Math.sin(m);
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide)
        return;
      double dx = q.x - centreX, dy = q.y - centreY;
      double mx = c2 * dx + s2 * dy, my = s2 * dx - c2 * dy;
      for (int i = 0; i < order; i++) {
        ps.assign(q);
        ps.x = centreX + cosa[i] * dx - sina[i] * dy;
        ps.y = centreY + sina[i] * dx + cosa[i] * dy;
        parent.projectPoint(ps);
        ps.assign(q);
        ps.x = centreX + cosa[i] * mx - sina[i] * my;
        ps.y = centreY + sina[i] * mx + cosa[i] * my;
        parent.projectPoint(ps);
      }
    }
  }

  static class ConformalMapProjector implements PointProjector {
    private final PointProjector parent;
    private final ConformalMap map;
    private final XYZPoint ps = new XYZPoint();
    private final double[] xy;

    ConformalMapProjector(PointProjector pParent, ConformalMap pMap) {
      parent = pParent;
      map = pMap;
      xy = new double[2 * Math.max(1, pMap.maxCopies())];
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide) {
        return;
      }
      int n = map.mapAll(q.x, q.y, randGen, xy);
      for (int i = 0; i < n; i++) {
        ps.assign(q);
        ps.x = xy[2 * i];
        ps.y = xy[2 * i + 1];
        parent.projectPoint(ps);
      }
    }
  }

  static class Symmetry3DProjector implements PointProjector {
    private final PointProjector parent;
    private final Symmetry3D symmetry;
    private final int plots;
    private final XYZPoint ps = new XYZPoint();
    private final double[] xyz = new double[3];

    Symmetry3DProjector(PointProjector pParent, Symmetry3D pSymmetry) {
      parent = pParent;
      symmetry = pSymmetry;
      plots = pSymmetry.getPlotsPerSample();
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide || !symmetry.keep(q.x, q.y, q.z))
        return;
      for (int i = 0; i < plots; i++) {
        symmetry.copy3D(q.x, q.y, q.z, randGen.random(), randGen.random(), randGen.random(), randGen.random(), xyz);
        ps.assign(q);
        ps.x = xyz[0];
        ps.y = xyz[1];
        ps.z = xyz[2];
        parent.projectPoint(ps);
      }
    }
  }

  static class RandomCopySymmetryProjector implements PointProjector {
    private final PointProjector parent;
    private final RandomCopySymmetry symmetry;
    private final int plots;
    private final XYZPoint ps = new XYZPoint();
    private final double[] xy = new double[2];

    RandomCopySymmetryProjector(PointProjector pParent, RandomCopySymmetry pSymmetry) {
      parent = pParent;
      symmetry = pSymmetry;
      plots = pSymmetry.getPlotsPerSample();
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide)
        return;
      for (int i = 0; i < plots; i++) {
        if (!symmetry.copy(q.x, q.y, randGen.random(), randGen.random(), randGen.random(), xy)) {
          continue;
        }
        ps.assign(q);
        ps.x = xy[0];
        ps.y = xy[1];
        parent.projectPoint(ps);
      }
    }
  }

  static abstract class AxisSymmetryProjector implements PointProjector {
    protected final PointProjector parent;
    protected final double centreX, centreY, sina, cosa, halve_dist;
    protected final XYZPoint a = new XYZPoint(), b = new XYZPoint();
    protected final boolean doRotate;

    AxisSymmetryProjector(PointProjector pParent, double pDistance, double pCentreX, double pCentreY, double pRotation) {
      parent = pParent;
      centreX = pCentreX;
      centreY = pCentreY;
      double an = pRotation * 2.0 * Math.PI / 180.0 / 2.0;
      doRotate = Math.abs(an) > 1.0e-8; // MathLib.EPSILON
      sina = Math.sin(an);
      cosa = Math.cos(an);
      halve_dist = pDistance / 2.0;
    }

    void rotate() {
      if (doRotate) {
        double dx = a.x - centreX, dy = a.y - centreY;
        a.x = centreX + dx * cosa + dy * sina;
        a.y = centreY + dy * cosa - dx * sina;
        dx = b.x - centreX;
        dy = b.y - centreY;
        b.x = centreX + dx * cosa - dy * sina;
        b.y = centreY + dy * cosa + dx * sina;
      }
      parent.projectPoint(a);
      parent.projectPoint(b);
    }
  }

  static class XAxisSymmetryProjector extends AxisSymmetryProjector {
    XAxisSymmetryProjector(PointProjector p, double d, double cx, double cy, double r) {
      super(p, d, cx, cy, r);
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide)
        return;
      a.assign(q);
      b.assign(q);
      double dx = q.x - centreX;
      a.x = centreX + dx + halve_dist;
      b.x = centreX - dx - halve_dist;
      rotate();
    }
  }

  static class YAxisSymmetryProjector extends AxisSymmetryProjector {
    YAxisSymmetryProjector(PointProjector p, double d, double cx, double cy, double r) {
      super(p, d, cx, cy, r);
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide)
        return;
      a.assign(q);
      b.assign(q);
      double dy = q.y - centreY;
      a.y = centreY + dy + halve_dist;
      b.y = centreY - dy - halve_dist;
      rotate();
    }
  }

  static class PointSymmetryProjector implements PointProjector {
    private final PointProjector parent;
    private final double centreX, centreY;
    private final int order;
    private final double sina[], cosa[];
    private final XYZPoint ps = new XYZPoint();

    PointSymmetryProjector(PointProjector pParent, int pOrder, double pCentreX, double pCentreY) {
      parent = pParent;
      order = pOrder >= 1 ? pOrder : 1;
      centreX = pCentreX;
      centreY = pCentreY;
      sina = new double[order];
      cosa = new double[order];
      double da = 2.0 * Math.PI / (double) order;
      double angle = 0.0;
      for (int i = 0; i < order; i++) {
        sina[i] = Math.sin(angle);
        cosa[i] = Math.cos(angle);
        angle += da;
      }
    }

    public void projectPoint(XYZPoint q) {
      if (q.doHide)
        return;
      double dx = q.x - centreX;
      double dy = q.y - centreY;
      parent.projectPoint(q);
      for (int i = 0; i < order; i++) {
        ps.assign(q);
        ps.x = centreX + dx * cosa[i] + dy * sina[i];
        ps.y = centreY + dy * cosa[i] - dx * sina[i];
        parent.projectPoint(ps);
      }
    }
  }

  // ---------------------------------------------------------------- the chain
  static PointProjector chain(Flame flame, int w, int h, PointProjector sink, double[] weights) {
    PointProjector projector = sink;
    double countScale = 1.0, k1Div = 1.0;
    ConformalMap conformalMap = ConformalMap.create(flame, w, h);
    if (conformalMap != null) {
      projector = new ConformalMapProjector(projector, conformalMap);
      countScale *= conformalMap.getBrightnessFactor();
    }
    RandomCopySymmetry randomCopies = null;
    switch (flame.getPostSymmetryType()) {
      case NONE:
        break;
      case POINT: {
        if (flame.getPostSymmetryOrder() > 1) {
          int order = flame.getPostSymmetryOrder() <= 64 ? flame.getPostSymmetryOrder() : 64;
          projector = new PointSymmetryProjector(projector, order, flame.getPostSymmetryCentreX(), flame.getPostSymmetryCentreY());
        }
        break;
      }
      case DIHEDRAL: {
        int order = Math.max(1, Math.min(64, flame.getPostSymmetryOrder()));
        projector = new DihedralSymmetryProjector(projector, order, flame.getPostSymmetryCentreX(), flame.getPostSymmetryCentreY(), flame.getPostSymmetryRotation());
        k1Div = 2.0 * order;
        break;
      }
      case X_AXIS:
        projector = new XAxisSymmetryProjector(projector, flame.getPostSymmetryDistance(), flame.getPostSymmetryCentreX(), flame.getPostSymmetryCentreY(), flame.getPostSymmetryRotation());
        break;
      case Y_AXIS:
        projector = new YAxisSymmetryProjector(projector, flame.getPostSymmetryDistance(), flame.getPostSymmetryCentreX(), flame.getPostSymmetryCentreY(), flame.getPostSymmetryRotation());
        break;
      default:
        randomCopies = RandomCopySymmetry.create(flame, w, h);
        if (randomCopies instanceof Symmetry3D) {
          projector = new Symmetry3DProjector(projector, (Symmetry3D) randomCopies);
        }
        else if (randomCopies != null) {
          projector = new RandomCopySymmetryProjector(projector, randomCopies);
        }
        // LogScaleCalculator: a fresh instance, as there
        if (flame.getPostSymmetryType().isTiling()) {
          RandomCopySymmetry copies = RandomCopySymmetry.create(flame, w, h);
          if (copies != null) {
            countScale *= copies.getBrightnessFactor();
          }
        }
    }
    if (SymmetryCut.isActive(flame) && flame.getPostSymmetryType() != PostSymmetryType.NONE) {
      SymmetryCut cut = SymmetryCut.create(flame, randomCopies);
      if (cut != null) {
        projector = new SymmetryCutProjector(projector, cut);
      }
    }
    weights[0] = countScale;
    weights[1] = k1Div;
    return projector;
  }

  static void set(Flame f, String name, String value) throws Exception {
    Field fl = Flame.class.getField(name);
    Class<?> t = fl.getType();
    if (t == double.class)
      fl.setDouble(f, Double.parseDouble(value));
    else if (t == int.class)
      fl.setInt(f, Integer.parseInt(value));
    else if (t == boolean.class)
      fl.setBoolean(f, Boolean.parseBoolean(value));
    else if (t.isEnum()) {
      @SuppressWarnings({ "unchecked", "rawtypes" })
      Object v = Enum.valueOf((Class) t, value);
      fl.set(f, v);
    }
    else
      throw new IllegalArgumentException(name);
  }

  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new FileReader(args[0]));
    PrintWriter out = new PrintWriter(new BufferedWriter(new FileWriter(args[1])));
    String line;
    String id = null;
    int w = 0, h = 0;
    long seed = 0;
    Flame flame = null;
    List<double[]> pts = new ArrayList<double[]>();
    while ((line = in.readLine()) != null) {
      String[] t = line.trim().split("\\s+");
      if (t[0].equals("case")) {
        id = t[1];
        w = Integer.parseInt(t[2]);
        h = Integer.parseInt(t[3]);
        seed = Long.parseLong(t[4]);
        flame = new Flame();
        pts.clear();
      }
      else if (t[0].equals("set"))
        set(flame, t[1], t[2]);
      else if (t[0].equals("pt"))
        pts.add(new double[] { Double.parseDouble(t[1]), Double.parseDouble(t[2]), Double.parseDouble(t[3]) });
      else if (t[0].equals("end")) {
        StringBuilder sb = new StringBuilder();
        sb.append("{\"case\":\"").append(id).append("\"");
        try {
          final Random rnd = new Random(seed);
          randGen = new AbstractRandomGenerator() {
            public double random() {
              return rnd.nextDouble();
            }
          };
          final StringBuilder cur = new StringBuilder();
          final int[] count = new int[1];
          double[] weights = new double[2];
          PointProjector sink = new PointProjector() {
            public void projectPoint(XYZPoint q) {
              cur.append(',').append(q.x).append(',').append(q.y).append(',').append(q.z);
              count[0]++;
            }
          };
          long t0 = System.nanoTime();
          PointProjector p = chain(flame, w, h, sink, weights);
          sb.append(",\"countScale\":").append(weights[0]).append(",\"k1Div\":").append(weights[1]).append(",\"out\":[");
          XYZPoint q = new XYZPoint();
          for (int i = 0; i < pts.size(); i++) {
            double[] pt = pts.get(i);
            q.x = pt[0];
            q.y = pt[1];
            q.z = pt[2];
            q.doHide = false;
            cur.setLength(0);
            count[0] = 0;
            p.projectPoint(q);
            sb.append(i == 0 ? "" : ",").append('[').append(count[0]).append(cur).append(']');
          }
          sb.append("],\"ms\":").append((System.nanoTime() - t0) / 1000000);
        }
        catch (Throwable e) {
          sb.append(",\"error\":\"").append(e.toString().replace("\"", "'")).append("\"");
        }
        sb.append('}');
        out.println(sb);
      }
    }
    out.close();
  }
}
