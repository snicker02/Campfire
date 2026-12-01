package org.jwildfire.image;

/** Campfire's copy of JWildfire's Pixel (the accessors the variations use) */
public class Pixel {
  public int a, r, g, b;

  public Pixel() {
  }

  public Pixel(int pARGB) {
    setARGBValue(pARGB);
  }

  public void clear() {
    r = g = b = 0;
    a = 255;
  }

  public Pixel setARGBValue(int pValue) {
    a = (pValue >>> 24) & 0xff;
    r = (pValue >>> 16) & 0xff;
    g = (pValue >>> 8) & 0xff;
    b = pValue & 0xff;
    return this;
  }

  public int getARGBValue() {
    return (a << 24) | (r << 16) | (g << 8) | b;
  }

  public void assign(Pixel pSrcP) {
    r = pSrcP.r;
    g = pSrcP.g;
    b = pSrcP.b;
    a = pSrcP.a;
  }

  public Pixel setRGB(int pR, int pG, int pB) {
    a = 255;
    r = pR;
    g = pG;
    b = pB;
    return this;
  }

  public Pixel setARGB(int pA, int pR, int pG, int pB) {
    a = pA;
    r = pR;
    g = pG;
    b = pB;
    return this;
  }

  public int getA() { return a; }

  public int getR() { return r; }

  public int getG() { return g; }

  public int getB() { return b; }
}
