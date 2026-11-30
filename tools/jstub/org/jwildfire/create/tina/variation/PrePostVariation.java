package org.jwildfire.create.tina.variation;

// stand-in for the JWildfire interface (validation harness only): a pre/post-inverse variation and its GPU halves
public interface PrePostVariation {
  Class<? extends PrePostGPUImplementation> getPreFuncType();

  Class<? extends PrePostGPUImplementation> getPostFuncType();
}
