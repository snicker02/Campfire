package org.jwildfire.create.tina.variation;
// test stand-in: no displacement map loaded (what Campfire supports)
public class DisplacementMapHolder implements java.io.Serializable {
  private String displ_map_filename; private int blend_displ_map; private double displ_amount;
  public String getDispl_map_filename() { return displ_map_filename; }
  public void setDispl_map_filename(String s) { displ_map_filename = s; }
  public int getBlend_displ_map() { return blend_displ_map; }
  public void setBlend_displ_map(int b) { blend_displ_map = b; }
  public int getDisplacementMapWidth() { return 0; }
  public int getDisplacementMapHeight() { return 0; }
  public void init() {}
  public double getDispl_amount() { return displ_amount; }
  public void setDispl_amount(double d) { displ_amount = d; }
  public boolean isActive() { return false; }
  public double calculateImageDisplacement(int ix, int iy, double iu, double iv) { return 0; }
  public void clear() {}
}
