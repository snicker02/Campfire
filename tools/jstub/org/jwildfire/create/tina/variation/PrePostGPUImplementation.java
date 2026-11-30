package org.jwildfire.create.tina.variation;

// stand-in for the JWildfire interface (validation harness only): the GPU halves of a PrePostVariation
public interface PrePostGPUImplementation extends SupportsGPU {
  void setReversed(boolean reversed);
}
