package org.jwildfire.transform;

import org.jwildfire.image.WFImage;

// Campfire's base of JWildfire's image transformers (org.jwildfire.transform.Transformer) without the UI and the
// 3D-mesh output: transformImage runs init, the transformation and the cleanup, as in JWildfire.
public abstract class Transformer {
  public abstract boolean supports3DOutput();

  protected abstract void performImageTransformation(WFImage pImg);

  public abstract void initDefaultParams(WFImage pImg);

  protected int roundColor(double pValue) {
    int res = (int) (pValue + 0.5);
    if (res < 0)
      res = 0;
    else if (res > 255)
      res = 255;
    return res;
  }

  public void transformImage(WFImage pImg) {
    initTransformation(pImg);
    try {
      performImageTransformation(pImg);
    }
    finally {
      cleanupTransformation(pImg);
    }
  }

  protected void initTransformation(WFImage pImg) {
  }

  protected void cleanupTransformation(WFImage pImg) {
  }
}
