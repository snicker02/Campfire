package org.jwildfire.create.tina.palette;

// stand-in for the JWildfire class (validation harness only): a fixed 256-colour test palette,
// the same one tools/jwf_more/casecheck.mjs gives the JS
public class RGBPalette {
  public static final int PALETTE_SIZE = 256;

  public int getSize() { return PALETTE_SIZE; }

  public RGBColor getColor(int i) {
    return new RGBColor((i * 37) % 256, (i * 91 + 17) % 256, (255 - (i * 3) % 256));
  }
}
