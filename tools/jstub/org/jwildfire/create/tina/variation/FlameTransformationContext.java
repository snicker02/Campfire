package org.jwildfire.create.tina.variation;
public class FlameTransformationContext {
  public int seed = 1; public boolean preserveZ = false;
  public double random() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed & 0xffffffffL) / 4294967296.0; }
  public int random(int pMax) { return (int) (random() * pMax); }
  // JWildfire: the renderer's random generator, the one random() draws from
  public org.jwildfire.create.tina.random.AbstractRandomGenerator getRandGen() {
    final FlameTransformationContext ctx = this;
    return new org.jwildfire.create.tina.random.AbstractRandomGenerator() {
      public double random() { return ctx.random(); }
      public void randomize(long pSeed) { }
      public void cleanup() { }
    };
  }
  public boolean isPreserveZCoordinate() { return preserveZ; }
  public boolean isPreview() { return false; }
  public int getFrame() { return 1; }
  public int getThreadId() { return 0; }
  private final org.jwildfire.create.tina.render.FlameRenderer renderer = new org.jwildfire.create.tina.render.FlameRenderer();
  public org.jwildfire.create.tina.render.FlameRenderer getFlameRenderer() { return renderer; }
}
