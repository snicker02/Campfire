package org.jwildfire.base.mathlib;
// stub: what XYZPoint and the colour steps use (JWildfire's sqrt is FastMath's table-based one, within an ulp of this)
public final class MathLib {
  public final static double SMALL_EPSILON = 1.0e-300;
  public static final double EPSILON = 0.00000001;
  public static final double fabs(double v) { return Math.abs(v); }
  public static final double fmod(double a, double b) { return a % b; }
  public static final double sqr(double a) { return a * a; }
  public static final double atan2(double y, double x) { return Math.atan2(y, x); }
  public static final double sqrt(double a) { return Math.sqrt(a); }
}
