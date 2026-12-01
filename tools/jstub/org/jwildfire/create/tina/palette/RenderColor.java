package org.jwildfire.create.tina.palette;

/** JWildfire's RenderColor (a palette colour scaled for rendering), as JWildfire has it; tools/j2js.mjs translates it too */
public class RenderColor {
  public double red;
  public double green;
  public double blue;

  public RenderColor() {
  }

  public RenderColor(double red, double green, double blue) {
    this.red = red;
    this.green = green;
    this.blue = blue;
  }

  public RenderColor(double pWhiteLevel, int red, int green, int blue) {
    this.setColor(pWhiteLevel, red, green, blue);
  }

  public RenderColor(double pWhiteLevel, RGBColor color) {
    this.setColor(pWhiteLevel, color.getRed(), color.getGreen(), color.getBlue());
  }

  public void setColor(double pWhiteLevel, int red, int green, int blue) {
    double DFLT_WHITE_LEVEL = 200.0;
    this.red = red * DFLT_WHITE_LEVEL / 256.0;
    this.green = green * DFLT_WHITE_LEVEL / 256.0;
    this.blue = blue * DFLT_WHITE_LEVEL / 256.0;
  }

  @Override
  public int hashCode() {
    final int prime = 31;
    int result = 1;
    long temp;
    temp = Double.doubleToLongBits(blue);
    result = prime * result + (int) (temp ^ (temp >>> 32));
    temp = Double.doubleToLongBits(green);
    result = prime * result + (int) (temp ^ (temp >>> 32));
    temp = Double.doubleToLongBits(red);
    result = prime * result + (int) (temp ^ (temp >>> 32));
    return result;
  }

  @Override
  public boolean equals(Object obj) {
    if (this == obj)
      return true;
    if (obj == null)
      return false;
    if (getClass() != obj.getClass())
      return false;
    RenderColor other = (RenderColor) obj;
    if (Double.doubleToLongBits(blue) != Double.doubleToLongBits(other.blue))
      return false;
    if (Double.doubleToLongBits(green) != Double.doubleToLongBits(other.green))
      return false;
    if (Double.doubleToLongBits(red) != Double.doubleToLongBits(other.red))
      return false;
    return true;
  }
}
