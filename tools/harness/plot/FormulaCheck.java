import java.io.*;
import java.nio.file.*;
import java.util.*;
import org.codehaus.janino.ClassBodyEvaluator;
import org.codehaus.janino.Scanner;
public class FormulaCheck {
  public static abstract class Ev { public double e(double a, double b, double c) { return 0; } }
  // input lines: <key>\t<argnames comma>\t<pa..pf comma>\t<formula>
  public static void main(String[] x) throws Exception {
    BufferedReader r = new BufferedReader(new FileReader(x[0]));
    String line;
    StringBuilder out = new StringBuilder();
    while ((line = r.readLine()) != null) {
      String[] f = line.split("\t", 4);
      String[] an = f[1].isEmpty() ? new String[0] : f[1].split(",");
      String[] pv = f[2].split(",");
      String[] names = {"a", "b", "c"};
      StringBuilder code = new StringBuilder("import static org.jwildfire.base.mathlib.MathLib.*;\n public double e(double a, double b, double c) {\n");
      for (int i = 0; i < an.length; i++) code.append("double ").append(an[i]).append(" = ").append(names[i]).append(";\n");
      code.append("double pi = M_PI;\n");
      // param_g / param_h: knots3D and sattractor3D declare them too (the plot variations don't)
      boolean eight = f[0].startsWith("Knots3D/") || f[0].startsWith("SAttractor3D/");
      String[] pn = {"param_a", "param_b", "param_c", "param_d", "param_e", "param_f", "param_g", "param_h"};
      for (int i = 0; i < (eight ? 8 : 6); i++) code.append("double ").append(pn[i]).append(" = ").append(pv[i]).append(";\n");
      code.append("return ").append(f[3]).append(";\n}\n");
      out.append(f[0]).append('\t');
      try {
        Ev ev = (Ev) ClassBodyEvaluator.createFastClassBodyEvaluator(new Scanner(null, new StringReader(code.toString())), Ev.class, (ClassLoader) null);
        for (int k = 0; k < 24; k++) {
          double a = -2.3 + 0.21 * k, b = 1.7 - 0.13 * k, c = 0.4 + 0.07 * k * (k % 3 - 1);
          String s;
          try { double v = ev.e(a, b, c); s = Double.isNaN(v) ? "NaN" : Double.isInfinite(v) ? (v > 0 ? "Inf" : "-Inf") : Double.toString(v); } catch (Throwable t) { s = "EXC"; }
          out.append(k > 0 ? "," : "").append(s);
        }
      } catch (Throwable t) { out.append("COMPILE ").append(String.valueOf(t.getMessage()).replace('\n', ' ').replace('\t', ' ')); }
      out.append('\n');
    }
    System.out.print(out);
  }
}
