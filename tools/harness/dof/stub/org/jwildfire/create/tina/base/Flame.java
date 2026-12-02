package org.jwildfire.create.tina.base;

// stand-in (DOF harness): what the blur shapes read and set (AbstractDOFBlurShape.assignParams, setDefaultParams),
// plus what the image variations read
public class Flame {
  public double camDOFScale = 1, camDOFAngle, camDOFFade, p1, p2, p3, p4, p5, p6;
  public double getWhiteLevel() { return 200.0; }
  public void setAntialiasAmount(double pAmount) { }
  public double getCamDOFScale() { return camDOFScale; } public void setCamDOFScale(double v) { camDOFScale = v; }
  public double getCamDOFAngle() { return camDOFAngle; } public void setCamDOFAngle(double v) { camDOFAngle = v; }
  public double getCamDOFFade() { return camDOFFade; } public void setCamDOFFade(double v) { camDOFFade = v; }
  public double getCamDOFParam1() { return p1; } public void setCamDOFParam1(double v) { p1 = v; }
  public double getCamDOFParam2() { return p2; } public void setCamDOFParam2(double v) { p2 = v; }
  public double getCamDOFParam3() { return p3; } public void setCamDOFParam3(double v) { p3 = v; }
  public double getCamDOFParam4() { return p4; } public void setCamDOFParam4(double v) { p4 = v; }
  public double getCamDOFParam5() { return p5; } public void setCamDOFParam5(double v) { p5 = v; }
  public double getCamDOFParam6() { return p6; } public void setCamDOFParam6(double v) { p6 = v; }
}
