package org.jwildfire.create.tina.variation;
import org.jwildfire.create.tina.base.XYZPoint;
// test stand-in: no colour map loaded (what Campfire supports)
public class ColorMapHolder implements java.io.Serializable {
  private String colormap_filename; private int blend_colormap;
  public String getColormap_filename() { return colormap_filename; }
  public void setColormap_filename(String s) { colormap_filename = s; }
  public int getBlend_colormap() { return blend_colormap; }
  public void setBlend_colormap(int b) { blend_colormap = b; }
  public void init() {}
  public void applyImageColor(XYZPoint p, int ix, int iy, double iu, double iv) {}
  public int getColorMapWidth() { return 0; }
  public int getColorMapHeight() { return 0; }
  public boolean isActive() { return false; }
  public void clear() {}
}
