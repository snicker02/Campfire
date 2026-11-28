import org.jwildfire.create.tina.variation.*;
import java.util.*; import java.io.*;
public class GpuDump {
  static String q(String s){ if (s==null) return "null"; StringBuilder b=new StringBuilder("\""); for(char c: s.toCharArray()){ if(c=='"'||c=='\\') b.append('\\').append(c); else if(c=='\n') b.append("\\n"); else if(c=='\r'); else if(c=='\t') b.append("\\t"); else if(c<32) b.append(' '); else b.append(c);} return b.append('"').toString(); }
  public static void main(String[] a) throws Exception {
    List<String> names = new ArrayList<>(); try (BufferedReader r = new BufferedReader(new FileReader(a[0]))) { String l; while ((l = r.readLine()) != null) if (!l.trim().isEmpty()) names.add(l.trim()); }
    PrintWriter out = new PrintWriter(new FileWriter(a[1]));
    for (String n : names) {
      try {
        Object o = Class.forName("org.jwildfire.create.tina.variation." + n).getDeclaredConstructor().newInstance();
        if (!(o instanceof SupportsGPU)) { out.println("{\"cls\":\"" + n + "\",\"gpu\":false}"); continue; }
        VariationFunc f = (VariationFunc) o; SupportsGPU g = (SupportsGPU) o;
        FlameTransformationContext c0 = new FlameTransformationContext(); c0.preserveZ = false;
        FlameTransformationContext c1 = new FlameTransformationContext(); c1.preserveZ = true;
        String code0 = null, code1 = null, fn = null, err = null;
        try { code0 = g.getGPUCode(c0); code1 = g.getGPUCode(c1); fn = g.getGPUFunctions(c0); } catch (Throwable t) { err = t.getClass().getSimpleName(); }
        out.println("{\"cls\":\"" + n + "\",\"name\":" + q(f.getName()) + ",\"gpu\":true,\"code\":" + q(code0) + ",\"codeZ\":" + q(code1) + ",\"fn\":" + q(fn) + (err!=null?",\"err\":"+q(err):"") + "}");
      } catch (Throwable t) { out.println("{\"cls\":\"" + n + "\",\"error\":" + q(t.toString()) + "}"); }
    }
    out.close();
  }
}
