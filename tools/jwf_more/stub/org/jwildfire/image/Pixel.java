package org.jwildfire.image;

/** Campfire stub */
public class Pixel {
  public int r, g, b, a;

  public void setARGBValue(int pARGB) {
    a = (pARGB >>> 24) & 0xff;
    r = (pARGB >>> 16) & 0xff;
    g = (pARGB >>> 8) & 0xff;
    b = pARGB & 0xff;
  }
}
