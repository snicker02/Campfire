package org.jwildfire.base.mathlib;
public class VecMathLib {
  public static class VectorD { public double x, y, z; public VectorD(double x, double y, double z) { this.x = x; this.y = y; this.z = z; }
    public static VectorD cross(VectorD a, VectorD b) { return new VectorD(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
    public void normalize() { double l = Math.sqrt(x * x + y * y + z * z); if (l > 0) { x /= l; y /= l; z /= l; } } }
}
