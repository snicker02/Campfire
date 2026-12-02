package org.jwildfire.create.tina.base;
import org.jwildfire.create.tina.palette.RGBColor;
import org.jwildfire.create.tina.palette.RGBPalette;
import org.jwildfire.create.tina.palette.RenderColor;
// stub: the fields of JWildfire's XForm that TransformationInitStep and the TARGET / TARGETG / DISTANCE colour steps
// use, with initTransform's part that sets them copied from XForm.initTransform
public class XForm {
  double c1, c2, material1, material2, modGamma1, modGamma2, modContrast1, modContrast2, modSaturation1, modSaturation2, modHue1, modHue2;
  RenderColor targetRenderColor;
  double distMult;
  double oldx, oldy, oldz;
  public Layer owner;
  public double color, colorSymmetry, material, materialSpeed;
  public ColorType colorType;
  public RGBColor targetColor = new RGBColor(0, 0, 0);
  public Layer getOwner() { return owner; }
  public double getColor() { return color; }
  public double getColorSymmetry() { return colorSymmetry; }
  public ColorType getColorType() { return colorType; }
  public void initTransform() {
    c1 = (1 + colorSymmetry) * 0.5;
    c2 = color * (1 - colorSymmetry) * 0.5;
    if (colorType != ColorType.DIFFUSION && colorType != ColorType.TARGETG) {
      c1 = 1;
      c2 = 0;
    }
    if (colorType == ColorType.DISTANCE) {
      distMult = colorSymmetry + 1;
    }
    if (colorType == ColorType.TARGET) {
      targetRenderColor = new RenderColor(200.0, targetColor);
    }
    if (colorType == ColorType.TARGETG) {
      RenderColor[] colorMap = owner.getColorMap();
      double paletteIdxScl = colorMap.length - 2;
      int colorIdx = (int) (color * paletteIdxScl + 0.5);
      if (colorIdx < 0)
        colorIdx = 0;
      else if (colorIdx >= RGBPalette.PALETTE_SIZE)
        colorIdx = RGBPalette.PALETTE_SIZE - 1;
      targetRenderColor = colorMap[colorIdx];
    }
    material1 = (1 + materialSpeed) * 0.5;
    material2 = material * (1 - materialSpeed) * 0.5;
  }
}
