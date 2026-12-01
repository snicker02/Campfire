package org.jwildfire.create.tina.base;

// stand-in (validation harness only): some variations import Flame without using it; the image variations read its
// white level (JWildfire's default)
public class Flame {
  public double getWhiteLevel() { return 200.0; }

  // hamid_js turns the renderer's antialiasing off
  public void setAntialiasAmount(double pAmount) { }
}
