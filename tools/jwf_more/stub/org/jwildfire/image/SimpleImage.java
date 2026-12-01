package org.jwildfire.image;

/**
 * Campfire's SimpleImage: JWildfire's image class without java.awt. The pixels are ARGB ints, row by row, as
 * BufferedImage.TYPE_INT_ARGB holds them; the accessors behave as JWildfire's (getARGBValue throws outside the
 * image, the IgnoreBounds ones return 0 there). In the browser engine/variations/images.js fills it from a decoded
 * image.
 */
public class SimpleImage extends WFImage {
  protected int imageWidth, imageHeight;
  protected int[] pixels;

  public SimpleImage() {
  }

  public SimpleImage(int pWidth, int pHeight) {
    resetImage(pWidth, pHeight);
  }

  public SimpleImage(int pWidth, int pHeight, int[] pARGB) {
    imageWidth = pWidth;
    imageHeight = pHeight;
    pixels = pARGB;
  }

  public void resetImage(int pWidth, int pHeight) {
    imageWidth = pWidth;
    imageHeight = pHeight;
    pixels = new int[pWidth * pHeight];
  }

  public int getImageWidth() { return imageWidth; }

  public int getImageHeight() { return imageHeight; }

  public double getAspect() { return (double) imageWidth / (double) imageHeight; }

  public int[] getPixels() { return pixels; }

  private void check(int pX, int pY) {
    if (pX < 0 || pX >= imageWidth || pY < 0 || pY >= imageHeight)
      throw new RuntimeException("(" + pX + ", " + pY + ") is out of bounds (0.." + (imageWidth - 1) + ", 0.." + (imageHeight - 1) + ")");
  }

  public int getARGBValue(int pX, int pY) {
    check(pX, pY);
    return pixels[pY * imageWidth + pX];
  }

  public int getAValue(int pX, int pY) { return (getARGBValue(pX, pY) >>> 24) & 0xff; }

  public int getRValue(int pX, int pY) { return (getARGBValue(pX, pY) >>> 16) & 0xff; }

  public int getGValue(int pX, int pY) { return (getARGBValue(pX, pY) >>> 8) & 0xff; }

  public int getBValue(int pX, int pY) { return getARGBValue(pX, pY) & 0xff; }

  public int getARGBValueIgnoreBounds(int pX, int pY) {
    if (pX < 0 || pX >= imageWidth || pY < 0 || pY >= imageHeight) return 0;
    return pixels[pY * imageWidth + pX];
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
    setARGB(pX, pY, 255, pR, pG, pB);
  }

  public void fillBackground(int pR, int pG, int pB) {
    int c = (255 << 24) | (pR << 16) | (pG << 8) | pB;
    for (int i = 0; i < pixels.length; i++) pixels[i] = c;
  }
}
