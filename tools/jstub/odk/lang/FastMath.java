package odk.lang;
// stand-in for the odk FastMath library (accurate approximations of java.lang.Math), mapped to Math
public final class FastMath {
  public static final double PI = Math.PI, E = Math.E;
  public static double sin(double x) { return Math.sin(x); }
  public static double cos(double x) { return Math.cos(x); }
  public static double tan(double x) { return Math.tan(x); }
  public static double asin(double x) { return Math.asin(x); }
  public static double acos(double x) { return Math.acos(x); }
  public static double atan(double x) { return Math.atan(x); }
  public static double atan2(double y, double x) { return Math.atan2(y, x); }
  public static double sinh(double x) { return Math.sinh(x); }
  public static double cosh(double x) { return Math.cosh(x); }
  public static double tanh(double x) { return Math.tanh(x); }
  public static double exp(double x) { return Math.exp(x); }
  public static double log(double x) { return Math.log(x); }
  public static double log10(double x) { return Math.log10(x); }
  public static double sqrt(double x) { return Math.sqrt(x); }
  public static double cbrt(double x) { return Math.cbrt(x); }
  public static double pow(double x, double y) { return Math.pow(x, y); }
  public static double hypot(double x, double y) { return Math.hypot(x, y); }
  public static double floor(double x) { return Math.floor(x); }
  public static double ceil(double x) { return Math.ceil(x); }
  public static double abs(double x) { return Math.abs(x); }
  public static int abs(int x) { return Math.abs(x); }
  public static double min(double a, double b) { return Math.min(a, b); }
  public static double max(double a, double b) { return Math.max(a, b); }
  public static double sinQuick(double x) { return Math.sin(x); }
  public static double cosQuick(double x) { return Math.cos(x); }
  public static double atan2Quick(double y, double x) { return Math.atan2(y, x); }
  public static double sqrtQuick(double x) { return Math.sqrt(x); }
  public static double invSqrtQuick(double x) { return 1.0 / Math.sqrt(x); }
  public static double expQuick(double x) { return Math.exp(x); }
  public static double logQuick(double x) { return Math.log(x); }
  public static double powQuick(double x, double y) { return Math.pow(x, y); }
  public static double toRadians(double x) { return Math.toRadians(x); }
  public static double toDegrees(double x) { return Math.toDegrees(x); }
}
