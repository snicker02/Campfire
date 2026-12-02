import java.lang.reflect.*;
import java.util.*;
public class PlotDump {
  static String js(Object o) {
    if (o instanceof String) { String s = (String) o; StringBuilder b = new StringBuilder("\""); for (char c : s.toCharArray()) { if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } return b.append('"').toString(); }
    if (o instanceof Double) { double d = (Double) o; return Double.isFinite(d) ? Double.toString(d) : "null"; }
    return String.valueOf(o);
  }
  public static void main(String[] a) throws Exception {
    String[] types = {"ParPlot2D", "YPlot2D", "YPlot3D", "PolarPlot2D", "PolarPlot3D", "IsoSFPlot3D", "Knots3D", "SAttractor3D"};
    StringBuilder out = new StringBuilder("{\n");
    for (int t = 0; t < types.length; t++) {
      Class<?> c = Class.forName("org.jwildfire.create.tina.variation.plot." + types[t] + "WFFuncPresets");
      Object ps = c.getDeclaredConstructor().newInstance();
      c.getMethod("getPreset", int.class).invoke(ps, 0);
      Field fp = c.getSuperclass().getDeclaredField("presets"); fp.setAccessible(true);
      Field fmin = c.getSuperclass().getDeclaredField("minId"); fmin.setAccessible(true);
      Field fmax = c.getSuperclass().getDeclaredField("maxId"); fmax.setAccessible(true);
      Map<Integer, Object> m = new TreeMap<>((Map<Integer, Object>) fp.get(ps));
      Field fd = c.getSuperclass().getDeclaredField("dfltPreset"); fd.setAccessible(true);
      m.put(-1, fd.get(ps));
      out.append(" \"").append(types[t]).append("\": {\"minId\": ").append(fmin.get(ps)).append(", \"maxId\": ").append(fmax.get(ps)).append(", \"presets\": {\n");
      int k = 0;
      for (Map.Entry<Integer, Object> e : m.entrySet()) {
        Object p = e.getValue();
        List<String> kv = new ArrayList<>();
        for (Method mm : p.getClass().getMethods()) {
          String n = mm.getName();
          if (!n.startsWith("get") || mm.getParameterCount() != 0 || n.equals("getClass") || n.equals("getId")) continue;
          String key = n.substring(3, 4).toLowerCase() + n.substring(4);
          kv.add("\"" + key + "\": " + js(mm.invoke(p)));
        }
        Collections.sort(kv);
        out.append("  \"").append(e.getKey()).append("\": {").append(String.join(", ", kv)).append("}").append(++k < m.size() ? ",\n" : "\n");
      }
      out.append(" }}").append(t < types.length - 1 ? ",\n" : "\n");
    }
    out.append("}\n");
    System.out.print(out);
  }
}
