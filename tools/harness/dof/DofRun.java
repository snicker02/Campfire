import java.io.*;
import java.util.*;

import org.jwildfire.base.mathlib.GfxMathLib;
import org.jwildfire.create.tina.base.*;
import org.jwildfire.create.tina.random.AbstractRandomGenerator;
import org.jwildfire.create.tina.render.dof.*;
import org.jwildfire.create.tina.variation.FlameTransformationContext;

/**
 * Campfire harness: JWildfire's depth of field — the DOF part of FlameRendererView.project, copied as it is, with
 * JWildfire's own blur shapes (render/dof) — on given camera-space points. The shapes and the variations they use
 * draw from one generator (the context's), as in a render.
 *
 *   java DofRun cases.txt out.jsonl
 *
 * cases.txt: "case ID SHAPE SEED", "set FIELD VALUE" (camDOF newCamDOF camZ focusX focusY focusZ camDOFArea
 * camDOFExponent camDOFScale camDOFAngle camDOFFade p1..p6), "pt CX CY CZ ZR", "end".
 * Output per case: {"case":ID,"out":[[x,y],...]} or {"case":ID,"error":...}.
 */
public class DofRun {
  static String d(double v) { if (Double.isNaN(v)) return "\"NaN\""; if (Double.isInfinite(v)) return v > 0 ? "\"Inf\"" : "\"-Inf\""; return Double.toString(v); }

  static DOFBlurShape shape(String n) {
    switch (n) {
      case "BUBBLE": return new BubbleDOFBlurShape();
      case "BRUSH_STROKE": return new BrushStrokeDOFBlurShape();
      case "CANNABISCURVE": return new CannabisCurveDOFBlurShape();
      case "CLOVERLEAF": return new CloverleafDOFBlurShape();
      case "FLOWER": return new FlowerDOFBlurShape();
      case "PERLIN_NOISE": return new PerlinNoiseDOFBlurShape();
      case "RECT": return new RectDOFBlurShape();
      case "SINEBLUR": return new SineBlurDOFBlurShape();
      case "STARBLUR": return new StarBlurDOFBlurShape();
      case "TAURUS": return new TaurusDOFBlurShape();
      case "NBLUR": return new NBlurDOFBlurShape();
      case "HEART": return new HeartDOFBlurShape();
      case "SNOWFLAKE": return new SnowflakeDOFBlurShape();
    }
    throw new RuntimeException("shape " + n);
  }

  public static void main(String[] a) throws Exception {
    BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(a[0]), "UTF-8"));
    PrintWriter out = new PrintWriter(new OutputStreamWriter(new FileOutputStream(a[1]), "UTF-8"));
    String l, id = null, sh = null; int seed = 1;
    Map<String, Double> set = new HashMap<>();
    List<double[]> pts = new ArrayList<>();
    while ((l = r.readLine()) != null) {
      String[] t = l.trim().split("\\s+");
      if (t[0].equals("case")) { id = t[1]; sh = t[2]; seed = Integer.parseInt(t[3]); set.clear(); pts.clear(); }
      else if (t[0].equals("set")) set.put(t[1], Double.parseDouble(t[2]));
      else if (t[0].equals("pt")) pts.add(new double[] { Double.parseDouble(t[1]), Double.parseDouble(t[2]), Double.parseDouble(t[3]), Double.parseDouble(t[4]) });
      else if (t[0].equals("end")) {
        StringBuilder sb = new StringBuilder("{\"case\":\"" + id + "\"");
        try {
          sb.append(",\"out\":[").append(run(sh, seed, set, pts)).append("]");
        } catch (Throwable e) { sb.append(",\"error\":\"").append(e.toString().replace("\"", "'")).append("\""); }
        out.println(sb.append("}"));
      }
    }
    out.close();
  }

  static double g(Map<String, Double> s, String k, double dflt) { Double v = s.get(k); return v == null ? dflt : v; }

  static String run(String shName, int seed, Map<String, Double> s, List<double[]> pts) {
    org.jwildfire.base.Tools.harnessSeed = 4242;
    FlameTransformationContext ctx = new FlameTransformationContext();
    ctx.seed = seed;
    AbstractRandomGenerator randGen = ctx.getRandGen();
    Flame flame = new Flame();
    flame.camDOFScale = g(s, "camDOFScale", 1); flame.camDOFAngle = g(s, "camDOFAngle", 0); flame.camDOFFade = g(s, "camDOFFade", 0);
    flame.p1 = g(s, "p1", 0); flame.p2 = g(s, "p2", 0); flame.p3 = g(s, "p3", 0); flame.p4 = g(s, "p4", 0); flame.p5 = g(s, "p5", 0); flame.p6 = g(s, "p6", 0);
    double camDOF = g(s, "camDOF", 0.5), camZ = g(s, "camZ", 0), focusX = g(s, "focusX", 0), focusY = g(s, "focusY", 0), focusZ = g(s, "focusZ", 0);
    boolean legacyDOF = g(s, "newCamDOF", 0) == 0;
    double exponent = g(s, "camDOFExponent", 2);
    // FlameRendererView: init3D, then the shape
    double camDOF_10 = 0.1 * camDOF;
    double area = g(s, "camDOFArea", 0.5);
    double fade = area / 2.25;
    double areaMinusFade = area - fade;
    DOFBlurShape dofBlurShape = shape(shName);
    dofBlurShape.assignParams(flame);
    dofBlurShape.prepare(ctx, randGen, camDOF_10);
    StringBuilder sb = new StringBuilder();
    XYZPoint camPoint = new XYZPoint(), pPoint = new XYZPoint();
    for (int i = 0; i < pts.size(); i++) {
      double[] p = pts.get(i);
      camPoint.x = p[0]; camPoint.y = p[1]; camPoint.z = p[2];
      double zr = p[3];
      // FlameRendererView.project, "if (useDOF)" (solidFlame false)
      if (legacyDOF) {
        double zdist = (camZ - camPoint.z);
        if (zdist > 0.0) {
          dofBlurShape.applyDOFAndCamera(camPoint, pPoint, zdist, zr);
        }
        else {
          dofBlurShape.applyOnlyCamera(camPoint, pPoint, zdist, zr);
        }
      }
      else {
        double xdist = (camPoint.x - focusX);
        double ydist = (camPoint.y - focusY);
        double zdist = (camPoint.z - focusZ);
        double dist = Math.pow(xdist * xdist + ydist * ydist + zdist * zdist, 1.0 / exponent);
        if (dist > area) {
          dofBlurShape.applyDOFAndCamera(camPoint, pPoint, dist, zr);
        }
        else if (dist > areaMinusFade) {
          double scl = GfxMathLib.smootherstep(0.0, 1.0, (dist - areaMinusFade) / fade);
          double sclDist = scl * dist;
          dofBlurShape.applyDOFAndCamera(camPoint, pPoint, sclDist, zr);
        }
        else {
          dofBlurShape.applyOnlyCamera(camPoint, pPoint, zdist, zr);
        }
      }
      sb.append(i > 0 ? "," : "").append("[").append(d(pPoint.x)).append(",").append(d(pPoint.y)).append("]");
    }
    return sb.toString();
  }
}
