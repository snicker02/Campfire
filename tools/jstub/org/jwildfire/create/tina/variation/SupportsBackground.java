package org.jwildfire.create.tina.variation;

// stand-in for the JWildfire interface (validation harness only)
public interface SupportsBackground {
  default void prepareBackgroundRendering(FlameTransformationContext ctx) {}
}
