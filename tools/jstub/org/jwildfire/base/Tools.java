package org.jwildfire.base;
import org.jwildfire.base.mathlib.MathLib;
public class Tools {
  public static final int FTOI(double val) { int sig = MathLib.sign(val); if (sig > 0) return (int) (val + 0.5); else if (sig < 0) return (int) (0.0 - (MathLib.fabs(val) + 0.5)); else return 0; }
  public static double limitValue(double value, double min, double max) { return value < min ? min : value > max ? max : value; }
  public static int limitValue(int value, int min, int max) { return value < min ? min : value > max ? max : value; }
  public static final double fmod33(double arg) { return (arg - (double) ((int) arg)); }
  public static int roundColor(double pColor) { int res = (int) (pColor + 0.5); if (res < 0) res = 0; else if (res > 255) res = 255; return res; }
  // validation harness only: tools/jwf_more compiles the Java with Math.random() replaced by this seeded generator
  // (the JS checker swaps Math.random for the same sequence)
  public static int harnessSeed = 1;
  public static double harnessRandom() { int s = harnessSeed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; harnessSeed = s; return (s & 0xffffffffL) / 4294967296.0; }
  // (and `new Random()` by new Random(harnessRandomSeed()): j2jsrt's Random() seeds itself from Math.random() this way)
  public static long harnessRandomSeed() { return (long) Math.floor(harnessRandom() * 281474976710656.0); }
  public static int randomInt(int bound) { return (int) (harnessRandom() * bound); } // validation harness: seeded (JWildfire: new Random().nextInt)
  // JWildfire's: a text resource beside a class, line by line (the plot presets knots3D / sattractor3D read)
  // (tools/build_plots.sh puts its own in place of this one, up to the end marker)
  public static String getRessourceAsString(Class<?> parent, String ressource) throws Exception {
    try (java.io.InputStream is = parent.getResourceAsStream(ressource)) {
      StringBuffer content = new StringBuffer();
      String lineFeed = System.getProperty("line.separator");
      String line;
      java.io.BufferedReader in = new java.io.BufferedReader(new java.io.InputStreamReader(is, "utf-8"));
      while ((line = in.readLine()) != null) {
        content.append(line).append(lineFeed);
      }
      in.close();
      return content.toString();
    }
  }
  // getRessourceAsString end
}
