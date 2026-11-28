package org.jwildfire.base;
import org.jwildfire.base.mathlib.MathLib;
public class Tools {
  public static final int FTOI(double val) { int sig = MathLib.sign(val); if (sig > 0) return (int) (val + 0.5); else if (sig < 0) return (int) (0.0 - (MathLib.fabs(val) + 0.5)); else return 0; }
  public static double limitValue(double value, double min, double max) { return value < min ? min : value > max ? max : value; }
  public static int limitValue(int value, int min, int max) { return value < min ? min : value > max ? max : value; }
  public static int roundColor(double pColor) { int res = (int) (pColor + 0.5); if (res < 0) res = 0; else if (res > 255) res = 255; return res; }
  public static int randomInt(int bound) { return new java.util.Random().nextInt(bound); }
}
