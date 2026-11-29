package org.jwildfire.create.tina.base;

import org.jwildfire.create.tina.palette.RGBPalette;

/** Campfire harness stub: the relief and contour settings */
public class Flame {
  public boolean reliefEnabled = true;
  public double reliefDepth, reliefSoftness, reliefAzimuth, reliefElevation, reliefAmbient, reliefSpecular, reliefShininess, reliefTint;
  public ContourMode contourMode = ContourMode.LINES;
  public ContourLineColor contourLineColor = ContourLineColor.GRADIENT;
  public boolean contourPaper;
  public int contourLevels;
  public double contourSoftness, contourThreshold, contourLineWidth;
  public final RGBPalette palette = new RGBPalette();

  public static class SolidRenderSettings {
    public boolean isSolidRenderingEnabled() { return false; }
  }

  public static class FirstLayer {
    private final RGBPalette p;
    FirstLayer(RGBPalette pP) { p = pP; }
    public RGBPalette getPalette() { return p; }
  }

  public SolidRenderSettings getSolidRenderSettings() { return new SolidRenderSettings(); }
  public FirstLayer getFirstLayer() { return new FirstLayer(palette); }
  public boolean isReliefEnabled() { return reliefEnabled; }
  public double getReliefDepth() { return reliefDepth; }
  public double getReliefSoftness() { return reliefSoftness; }
  public double getReliefAzimuth() { return reliefAzimuth; }
  public double getReliefElevation() { return reliefElevation; }
  public double getReliefAmbient() { return reliefAmbient; }
  public double getReliefSpecular() { return reliefSpecular; }
  public double getReliefShininess() { return reliefShininess; }
  public double getReliefTint() { return reliefTint; }
  public ContourMode getContourMode() { return contourMode; }
  public ContourLineColor getContourLineColor() { return contourLineColor; }
  public boolean isContourPaper() { return contourPaper; }
  public int getContourLevels() { return contourLevels; }
  public double getContourSoftness() { return contourSoftness; }
  public double getContourThreshold() { return contourThreshold; }
  public double getContourLineWidth() { return contourLineWidth; }
}
