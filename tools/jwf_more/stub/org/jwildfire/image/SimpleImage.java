package org.jwildfire.image;

/**
 * Campfire's SimpleImage: JWildfire's image class without java.awt. The pixels are ARGB ints, row by row. JWildfire
 * keeps a BufferedImage, which is TYPE_INT_ARGB from the (w, h) constructor and clone(), and TYPE_INT_RGB from
 * resetImage() and the image loaders; an RGB image drops alpha on write and reads it back as 255. `opaque` stands
 * for TYPE_INT_RGB. The accessors behave as JWildfire's (getARGBValue throws outside the image, the IgnoreBounds
 * ones return 0 there). In the browser engine/variations/images.js fills it from a decoded picture (opaque).
 */
public class SimpleImage extends WFImage {
  protected int imageWidth, imageHeight;
  protected int[] pixels;
  protected boolean opaque;

  public SimpleImage() {
  }

  public SimpleImage(int pWidth, int pHeight) {
    imageWidth = pWidth;
    imageHeight = pHeight;
    pixels = new int[pWidth * pHeight];
    opaque = false;
  }

  // an opaque (RGB) image of the given pixels, as JWildfire's loaders make one
  public SimpleImage(int pWidth, int pHeight, int[] pARGB) {
    imageWidth = pWidth;
    imageHeight = pHeight;
    pixels = pARGB;
    opaque = true;
  }

  public void resetImage(int pWidth, int pHeight) {
    imageWidth = pWidth;
    imageHeight = pHeight;
    pixels = new int[pWidth * pHeight];
    opaque = true;
  }

  public int getImageWidth() { return imageWidth; }

  public int getImageHeight() { return imageHeight; }

  public double getAspect() { return (double) imageWidth / (double) imageHeight; }

  public int[] getPixels() { return pixels; }

  // a copy (JWildfire: a new ARGB BufferedImage with this one drawn into it)
  public SimpleImage clone() {
    SimpleImage res = new SimpleImage(imageWidth, imageHeight);
    for (int i = 0; i < pixels.length; i++) res.pixels[i] = opaque ? pixels[i] | 0xff000000 : pixels[i];
    return res;
  }

  private void check(int pX, int pY) {
    if (pX < 0 || pX >= imageWidth || pY < 0 || pY >= imageHeight)
      throw new RuntimeException("(" + pX + ", " + pY + ") is out of bounds (0.." + (imageWidth - 1) + ", 0.." + (imageHeight - 1) + ")");
  }

  public int getARGBValue(int pX, int pY) {
    check(pX, pY);
    int v = pixels[pY * imageWidth + pX];
    return opaque ? v | 0xff000000 : v;
  }

  public int getAValue(int pX, int pY) { return (getARGBValue(pX, pY) >>> 24) & 0xff; }

  public int getRValue(int pX, int pY) { return (getARGBValue(pX, pY) >>> 16) & 0xff; }

  public int getGValue(int pX, int pY) { return (getARGBValue(pX, pY) >>> 8) & 0xff; }

  public int getBValue(int pX, int pY) { return getARGBValue(pX, pY) & 0xff; }

  public int getARGBValueIgnoreBounds(int pX, int pY) {
    if (pX < 0 || pX >= imageWidth || pY < 0 || pY >= imageHeight) return 0;
    return getARGBValue(pX, pY);
  }

  public int getAValueIgnoreBounds(int pX, int pY) { return (getARGBValueIgnoreBounds(pX, pY) >>> 24) & 0xff; }

  public int getRValueIgnoreBounds(int pX, int pY) { return (getARGBValueIgnoreBounds(pX, pY) >>> 16) & 0xff; }

  public int getGValueIgnoreBounds(int pX, int pY) { return (getARGBValueIgnoreBounds(pX, pY) >>> 8) & 0xff; }

  public void setARGB(int pX, int pY, int pARGB) {
    check(pX, pY);
    pixels[pY * imageWidth + pX] = pARGB;
  }

  public void setARGB(int pX, int pY, int pA, int pR, int pG, int pB) {
    setARGB(pX, pY, (pA << 24) | (pR << 16) | (pG << 8) | pB);
  }

  public void setRGB(int pX, int pY, int pR, int pG, int pB) {
    setARGB(pX, pY, (255 << 24) | (pR << 16) | (pG << 8) | pB);
  }

  public void fillBackground(int pR, int pG, int pB) {
    int c = (255 << 24) | (pR << 16) | (pG << 8) | pB;
    for (int i = 0; i < pixels.length; i++) pixels[i] = c;
  }
}
