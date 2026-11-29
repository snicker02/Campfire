import java.io.*;
import java.util.*;
import org.jwildfire.create.tina.base.ColorType;
import org.jwildfire.create.tina.base.TransformationPatternColorStep;

/** Campfire harness: ColorType.diffuse and TransformationPatternColorStep on seeded random inputs (one JSON line per call). */
public class ColorRun {
  public static void main(String[] a) throws Exception {
    PrintWriter out = new PrintWriter(new BufferedWriter(new FileWriter(a[0])));
    Random r = new Random(4242);
    String[] diff = { "MIRROR", "PINGPONG", "OPPOSITE", "CIRCULAR", "GEOMETRIC", "QUADRATIC", "CONTRAST", "LIGHTEN", "DARKEN" };
    String[] pat = { "RADIAL", "ANGULAR", "SPIRAL", "CHECKER", "MOSAIC", "VORONOI" };
    double[] odd = { Double.NaN, Double.POSITIVE_INFINITY, -0.0, 1e300, -1e300, 3e18, -7e17, 1e16 };
    for (int i = 0; i < 20000; i++) {
      String t = diff[r.nextInt(diff.length)];
      double c = r.nextInt(50) == 0 ? odd[r.nextInt(odd.length)] : r.nextDouble() * 1.4 - 0.2, keep = r.nextDouble() * 1.2 - 0.1, tg = r.nextDouble();
      out.println("{\"f\":\"d\",\"t\":\"" + t + "\",\"a\":[" + c + "," + keep + "," + tg + "],\"r\":" + ColorType.valueOf(t).diffuse(c, keep, tg) + "}");
    }
    for (int i = 0; i < 40000; i++) {
      String t = pat[r.nextInt(pat.length)];
      double sc = Math.pow(10, r.nextDouble() * 6 - 2);
      double x = r.nextInt(80) == 0 ? odd[r.nextInt(odd.length)] : (r.nextDouble() * 2 - 1) * sc, y = (r.nextDouble() * 2 - 1) * sc;
      double phase = r.nextDouble() * 2 - 0.5, speed = r.nextDouble() * 2 - 1;
      double freq = Math.pow(2.0, 3.0 * speed);
      int n = 1 + (int) Math.round(Math.abs(speed) * 11.0);
      int rep = speed < 0 ? -n : n;
      double v = TransformationPatternColorStep.patternIndex(ColorType.valueOf(t), x, y, phase, freq, rep);
      out.println("{\"f\":\"p\",\"t\":\"" + t + "\",\"a\":[" + x + "," + y + "," + phase + "," + speed + "],\"r\":" + v + "}");
    }
    for (int i = 0; i < 2000; i++) {
      double v = r.nextDouble() * 3 - 1;
      out.println("{\"f\":\"pp\",\"a\":[" + v + "],\"r\":" + TransformationPatternColorStep.pingPong(v) + ",\"r2\":" + TransformationPatternColorStep.contrast(v) + "}");
    }
    out.close();
  }
}
