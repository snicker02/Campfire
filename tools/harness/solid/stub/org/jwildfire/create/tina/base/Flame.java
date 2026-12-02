package org.jwildfire.create.tina.base;

import org.jwildfire.create.tina.base.solidrender.SolidRenderSettings;

// stand-in (solid harness): what the solid-rendering classes read from a flame
public class Flame {
  public final SolidRenderSettings sld = new SolidRenderSettings();
  public double pixelsPerUnitScale = 1.0, camDOF = 0.0;
  public SolidRenderSettings getSolidRenderSettings() { return sld; }
  public double getPixelsPerUnitScale() { return pixelsPerUnitScale; }
  public double getCamDOF() { return camDOF; }
  public double getWhiteLevel() { return 200.0; }
  public org.jwildfire.create.tina.render.filter.FilterKernelType getSpatialFilterKernel() { return org.jwildfire.create.tina.render.filter.FilterKernelType.GAUSSIAN; }
  public int getSpatialOversampling() { return 1; }
  public double getSpatialFilterRadius() { return 0.5; }
  public void setAntialiasAmount(double pAmount) { }
}
