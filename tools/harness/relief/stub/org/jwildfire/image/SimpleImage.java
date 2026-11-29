package org.jwildfire.image;

import java.awt.image.BufferedImage;

/** Campfire harness stub: ARGB pixels */
public class SimpleImage {
  public final int w, h;
  public final int[] argb;

  public SimpleImage(int pW, int pH) {
    w = pW;
    h = pH;
    argb = new int[pW * pH];
  }

  public int getImageWidth() { return w; }
  public int getImageHeight() { return h; }
  public int getARGBValue(int x, int y) { return argb[y * w + x]; }
  public void setARGB(int x, int y, int a, int r, int g, int b) { argb[y * w + x] = (a << 24) | (r << 16) | (g << 8) | b; }
  public BufferedImage getBufferedImg() { throw new UnsupportedOperationException(); }
}
