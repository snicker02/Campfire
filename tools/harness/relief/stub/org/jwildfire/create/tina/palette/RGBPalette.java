package org.jwildfire.create.tina.palette;

/** Campfire harness stub */
public class RGBPalette {
  public static final int PALETTE_SIZE = 256;
  public final RGBColor[] colors = new RGBColor[PALETTE_SIZE];

  public RGBColor getColor(int i) {
    return colors[i];
  }
}
