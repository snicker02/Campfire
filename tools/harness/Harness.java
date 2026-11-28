import org.jwildfire.create.tina.variation.*;
import org.jwildfire.create.tina.base.*;
import java.util.*;
import java.io.*;
public class Harness {
  static String d(double v){ if (Double.isNaN(v)) return "\"NaN\""; if (Double.isInfinite(v)) return v>0?"\"Inf\"":"\"-Inf\""; return Double.toString(v); }
  public static void main(String[] a) throws Exception {
    List<String> names = new ArrayList<>();
    try (BufferedReader r = new BufferedReader(new FileReader(a[0]))) { String l; while ((l = r.readLine()) != null) if (l.trim().length()>0) names.add(l.trim()); }
    PrintWriter out = new PrintWriter(new FileWriter(a[1]));
    for (String n : names) {
      StringBuilder sb = new StringBuilder();
      try {
        Class<?> c = Class.forName("org.jwildfire.create.tina.variation." + n);
        if (java.lang.reflect.Modifier.isAbstract(c.getModifiers())) continue;
        VariationFunc f = (VariationFunc) c.getDeclaredConstructor().newInstance();
        String[] pn = f.getParameterNames(); Object[] pv = f.getParameterValues();
        sb.append("{\"cls\":\"").append(n).append("\",\"name\":\"").append(f.getName()).append("\",\"prio\":").append(f.getPriority()).append(",\"params\":[");
        for (int i = 0; i < pn.length; i++) {
          double v = ((Number) pv[i]).doubleValue();
          f.setParameter(pn[i], v);
          sb.append(i>0?",":"").append("[\"").append(pn[i]).append("\",").append(d(v)).append(",\"").append(pv[i] instanceof Integer ? "i":"d").append("\"]");
        }
        sb.append("],\"tests\":[");
        FlameTransformationContext ctx = new FlameTransformationContext();
        XForm xf = new XForm(); Layer layer = new Layer();
        ctx.seed = 777;
        f.init(ctx, layer, xf, 0.8);
        Random R = new Random(42);
        for (int t = 0; t < 40; t++) {
          ctx.preserveZ = (t % 2) == 1;
          XYZPoint A = new XYZPoint(), V = new XYZPoint();
          A.x = R.nextDouble()*4-2; A.y = R.nextDouble()*4-2; A.z = R.nextDouble()*2-1; A.color = R.nextDouble();
          V.x = 0.1; V.y = 0.2; V.z = 0.05; V.color = A.color;
          ctx.seed = 1000 + t * 7919;
          double ax=A.x, ay=A.y, az=A.z, ac=A.color;
          f.transform(ctx, xf, A, V, 0.8);
          sb.append(t>0?",":"").append("[").append(d(ax)).append(",").append(d(ay)).append(",").append(d(az)).append(",").append(d(ac))
            .append(",").append(d(V.x)).append(",").append(d(V.y)).append(",").append(d(V.z)).append(",").append(d(V.color))
            .append(",").append(d(A.x)).append(",").append(d(A.y)).append(",").append(d(A.z)).append(",").append(V.doHide?1:0).append("]");
        }
        sb.append("]}");
        out.println(sb);
      } catch (Throwable e) {
        out.println("{\"cls\":\"" + n + "\",\"error\":\"" + e.getClass().getSimpleName() + "\"}");
      }
    }
    out.close();
  }
}
