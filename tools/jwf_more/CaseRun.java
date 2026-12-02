import org.jwildfire.create.tina.variation.*;
import org.jwildfire.create.tina.base.*;
import java.util.*;
import java.io.*;
/**
 * CaseRun: runs variations on fixed parameter sets and inputs, for comparing Campfire's JS with the Java.
 * Input lines: Class TAB name=value;name=value TAB resource=hex;... (resource values hex-encoded UTF-8).
 * Output: one JSON line per case. (Copy of tools/harness/extra/CaseRun.java that also records the direct colour.)
 */
public class CaseRun {
  static String d(double v) { if (Double.isNaN(v)) return "\"NaN\""; if (Double.isInfinite(v)) return v > 0 ? "\"Inf\"" : "\"-Inf\""; return Double.toString(v); }
  static String q(String s) { StringBuilder b = new StringBuilder("\""); for (char c : s.toCharArray()) { if (c == '"' || c == '\\') b.append('\\'); if (c < 32) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } return b.append('"').toString(); }
  static String unhex(String h) throws Exception { byte[] b = new byte[h.length() / 2]; for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16); return new String(b, "UTF-8"); }
  public static void main(String[] a) throws Exception {
    BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(a[0]), "UTF-8"));
    PrintWriter out = new PrintWriter(new OutputStreamWriter(new FileOutputStream(a[1]), "UTF-8"));
    int n = a.length > 2 ? Integer.parseInt(a[2]) : 60;
    String l; int ci = 0;
    while ((l = r.readLine()) != null) {
      if (l.trim().length() == 0 || l.startsWith("#")) continue;
      String[] p = l.split("\t", -1);
      StringBuilder sb = new StringBuilder();
      sb.append("{\"cls\":").append(q(p[0])).append(",\"case\":").append(ci++).append(",\"in\":").append(q(l));
      try {
        org.jwildfire.base.Tools.harnessSeed = 777; // some variations pick random defaults when constructed
        VariationFunc f = (VariationFunc) variationClass(p[0]).getDeclaredConstructor().newInstance();
        if (p.length > 2 && p[2].length() > 0) for (String kv : p[2].split(";")) { int e = kv.indexOf('='); f.setRessource(kv.substring(0, e), unhex(kv.substring(e + 1)).getBytes("UTF-8")); }
        for (int pass = 0; pass < 2; pass++)
          if (p.length > 1 && p[1].length() > 0) for (String kv : p[1].split(";")) { int e = kv.indexOf('='); f.setParameter(kv.substring(0, e), Double.parseDouble(kv.substring(e + 1))); }
        String[] pn = f.getParameterNames(); Object[] pv = f.getParameterValues();
        sb.append(",\"params\":[");
        for (int i = 0; i < pn.length; i++) sb.append(i > 0 ? "," : "").append("[").append(q(pn[i])).append(",").append(d(((Number) pv[i]).doubleValue())).append(",\"").append(pv[i] instanceof Integer ? "i" : "d").append("\"]");
        sb.append("],\"out\":[");
        FlameTransformationContext ctx = new FlameTransformationContext();
        XForm xf = new XForm(); Layer layer = new Layer();
        ctx.seed = 777;
        org.jwildfire.base.Tools.harnessSeed = 4242;
        // as a render does: initOnce, then init
        f.initOnce(ctx, layer, xf, 0.8);
        f.init(ctx, layer, xf, 0.8);
        Random R = new Random(42 + ci);
        XYZPoint A = new XYZPoint();
        StringBuilder inv = new StringBuilder();
        for (int t = 0; t < n; t++) {
          ctx.preserveZ = (t % 2) == 1;
          XYZPoint V = new XYZPoint();
          double sc = (t % 3 == 0) ? 0.5 : (t % 3 == 1 ? 1.5 : 3.0);
          // every 4th sample feeds the last output back (an orbit), the others are fresh points
          if (t % 4 != 3) { A = new XYZPoint(); A.x = (R.nextDouble() * 2 - 1) * sc; A.y = (R.nextDouble() * 2 - 1) * sc; A.z = (R.nextDouble() * 2 - 1) * sc; A.color = R.nextDouble(); }
          V.x = 0.1; V.y = 0.2; V.z = 0.05; V.color = A.color;
          ctx.seed = 1000 + t * 7919;
          org.jwildfire.base.Tools.harnessSeed = 5000 + t * 104729;
          double ax = A.x, ay = A.y, az = A.z, ac = A.color;
          f.transform(ctx, xf, A, V, 0.8);
          sb.append(t > 0 ? "," : "").append("[").append(d(ax)).append(",").append(d(ay)).append(",").append(d(az)).append(",").append(d(ac))
            .append(",").append(d(V.x)).append(",").append(d(V.y)).append(",").append(d(V.z)).append(",").append(d(V.color))
            .append(",").append(d(A.x)).append(",").append(d(A.y)).append(",").append(d(A.z)).append(",").append(V.doHide ? 1 : 0)
            .append(",").append(V.rgbColor ? 1 : 0).append(",").append(d(V.redColor)).append(",").append(d(V.greenColor)).append(",").append(d(V.blueColor)).append("]");
          // pre/post-inverse variations (priority 2 / -2): invtransform on the same input and random numbers
          if (Math.abs(f.getPriority()) == 2) {
            XYZPoint A2 = new XYZPoint(); A2.x = ax; A2.y = ay; A2.z = az; A2.color = ac;
            XYZPoint V2 = new XYZPoint(); V2.x = 0.1; V2.y = 0.2; V2.z = 0.05; V2.color = ac;
            ctx.seed = 1000 + t * 7919;
            org.jwildfire.base.Tools.harnessSeed = 5000 + t * 104729;
            f.invtransform(ctx, xf, A2, V2, 0.8);
            inv.append(t > 0 ? "," : "").append("[").append(d(V2.x)).append(",").append(d(V2.y)).append(",").append(d(V2.z)).append(",").append(d(V2.color))
              .append(",").append(d(A2.x)).append(",").append(d(A2.y)).append(",").append(d(A2.z)).append(",").append(V2.doHide ? 1 : 0).append("]");
          }
          A = new XYZPoint(); A.x = V.x; A.y = V.y; A.z = V.z; A.color = Math.max(0, Math.min(1, V.color));
        }
        sb.append("]");
        if (inv.length() > 0) sb.append(",\"inv\":[").append(inv).append("]");
        sb.append("}");
      } catch (Throwable e) {
        sb.append(",\"error\":").append(q(e.toString())).append("}");
      }
      out.println(sb);
      out.flush();
    }
    out.close();
  }
  // a variation class by its simple name: in the variation package or one of its subpackages (mesh, plot)
  static Class<?> variationClass(String name) throws ClassNotFoundException {
    for (String pkg : new String[] { "", "mesh.", "plot." }) {
      try {
        return Class.forName("org.jwildfire.create.tina.variation." + pkg + name);
      } catch (ClassNotFoundException e) {
      }
    }
    throw new ClassNotFoundException(name);
  }
}
