package org.jwildfire.create.tina.base.raster;

/** Campfire harness stub: a raster of hit counts */
public class AbstractRaster {
  public final int w, h;
  public final long[] counts;

  public AbstractRaster(int pW, int pH) {
    w = pW;
    h = pH;
    counts = new long[pW * pH];
  }

  public void readRasterPointSafe(int pX, int pY, RasterPoint pDest) {
    pDest.count = (pX >= 0 && pX < w && pY >= 0 && pY < h) ? counts[pY * w + pX] : 0;
  }
}
