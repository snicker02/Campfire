import java.util.*;
import org.jwildfire.create.tina.base.*;
import org.jwildfire.create.tina.variation.*;
import org.jwildfire.create.tina.variation.plot.*;
// runs JWildfire's plot variations on fixed cases; prints one JSON line per case (state + outputs)
public class PlotRun {
  static String num(double d) { return Double.isNaN(d) ? "\"NaN\"" : Double.isInfinite(d) ? (d > 0 ? "\"Inf\"" : "\"-Inf\"") : Double.toString(d); }
  static String str(String s) { if (s == null) return "null"; StringBuilder b = new StringBuilder("\""); for (char c : s.toCharArray()) { if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } return b.append('"').toString(); }
  static void run(VariationFunc f, String cls, String label, StringBuilder out) {
    StringBuilder s = new StringBuilder("{\"cls\":\"" + cls + "\",\"case\":" + str(label) + ",\"params\":{");
    String[] pn = f.getParameterNames(); Object[] pv = f.getParameterValues();
    for (int i = 0; i < pn.length; i++) s.append(i > 0 ? "," : "").append(str(pn[i])).append(":").append(num(((Number) pv[i]).doubleValue()));
    s.append("},\"res\":{");
    String[] rn = f.getRessourceNames(); byte[][] rv = f.getRessourceValues(); boolean first = true;
    for (int i = 0; i < rn.length; i++) { if (rv[i] == null || rn[i].equals("preset_id_reference")) continue; s.append(first ? "" : ",").append(str(rn[i])).append(":").append(str(new String(rv[i]))); first = false; }
    s.append("},\"out\":[");
    FlameTransformationContext ctx = new FlameTransformationContext(); ctx.seed = 12345;
    try {
      f.init(ctx, new Layer(), new XForm(), 0.8);
      for (int k = 0; k < 12; k++) {
        XYZPoint a = new XYZPoint(), v = new XYZPoint();
        a.x = -0.9 + 0.047 * k; a.y = 0.8 - 0.039 * k; a.z = 0.1 * (k % 5); a.color = 0.5;
        v.x = 0.1; v.y = 0.2; v.z = 0.05; v.color = 0.3;
        f.transform(ctx, new XForm(), a, v, 0.8);
        s.append(k > 0 ? "," : "").append("[").append(num(v.x)).append(",").append(num(v.y)).append(",").append(num(v.z)).append(",").append(num(v.color)).append(",").append(v.doHide ? 1 : 0).append("]");
      }
      s.append("]}");
    } catch (Throwable t) { s.setLength(0); s.append("{\"cls\":\"" + cls + "\",\"case\":" + str(label) + ",\"error\":" + str(String.valueOf(t)) + "}"); }
    out.append(s).append('\n');
  }
  public static void main(String[] args) throws Exception {
    StringBuilder out = new StringBuilder();
    Object[][] kinds = {
      {"ParPlot2DWFFunc", 47, new String[]{"umin", "vmax"}, "color_mode", 4, "solid"},
      {"YPlot2DWFFunc", 14, new String[]{"xmin", "ymax"}, "color_mode", 3, null},
      {"YPlot3DWFFunc", 7, new String[]{"xmax", "ymin", "zmax"}, "color_mode", 5, null},
      {"PolarPlot2DWFFunc", 16, new String[]{"tmin", "rmax"}, "color_mode", 3, null},
      {"PolarPlot3DWFFunc", 10, new String[]{"umax", "rmin"}, "color_mode", 5, "cylindrical"},
      {"IsoSFPlot3DWFFunc", 42, new String[]{"xmin", "zmax"}, "color_mode", 10, null},
    };
    for (Object[] k : kinds) {
      String cls = (String) k[0]; int n = (Integer) k[1];
      Class<?> c = Class.forName("org.jwildfire.create.tina.variation.plot." + cls);
      for (int id = 0; id < n; id++) {
        VariationFunc f = (VariationFunc) c.getDeclaredConstructor().newInstance();
        f.setParameter("preset_id", id);
        run(f, cls, "preset " + id, out);
      }
      // edited cases: a preset, then changed ranges / params / colour modes
      for (int cm = 0; cm < (Integer) k[4]; cm++) {
        VariationFunc f = (VariationFunc) c.getDeclaredConstructor().newInstance();
        f.setParameter("preset_id", (cm * 3) % n);
        for (String r : (String[]) k[2]) f.setParameter(r, ((Number) f.getParameterValues()[Arrays.asList(f.getParameterNames()).indexOf(r)]).doubleValue() + 0.37);
        f.setParameter("param_a", 0.7); f.setParameter("param_b", -1.3);
        f.setParameter((String) k[3], cm);
        if (k[5] != null) f.setParameter((String) k[5], cm % 2);
        run(f, cls, "edited cm " + cm, out);
      }
    }
    System.out.print(out);
  }
}
