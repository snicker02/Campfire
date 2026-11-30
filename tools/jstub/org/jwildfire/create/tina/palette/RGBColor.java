package org.jwildfire.create.tina.palette;

// stand-in for the JWildfire class (validation harness only)
public class RGBColor {
  private int red, green, blue;

  public RGBColor() { }

  public RGBColor(int pRed, int pGreen, int pBlue) { red = pRed; green = pGreen; blue = pBlue; }

  public int getRed() { return red; }

  public int getGreen() { return green; }

  public int getBlue() { return blue; }

  public void setRed(int v) { red = v; }

  public void setGreen(int v) { green = v; }

  public void setBlue(int v) { blue = v; }
}
