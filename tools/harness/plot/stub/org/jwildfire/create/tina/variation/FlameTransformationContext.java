package org.jwildfire.create.tina.variation;
// plot-test copy of tools/jstub's context, plus the renderer access the plot variations' init() uses
public class FlameTransformationContext {
  public int seed = 1; public boolean preserveZ = false;
  public double random() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed & 0xffffffffL) / 4294967296.0; }
  public int random(int pMax) { return (int) (random() * pMax); }
  public boolean isPreserveZCoordinate() { return preserveZ; }
  public boolean isPreview() { return false; }
  public int getFrame() { return 1; }
  public int getThreadId() { return 0; }
  public org.jwildfire.create.tina.render.FlameRenderer getFlameRenderer() { return new org.jwildfire.create.tina.render.FlameRenderer(); }
}
