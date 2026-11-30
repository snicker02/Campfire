package org.jwildfire.create.tina.base;
public class XForm {
  private static final Layer OWNER = new Layer();
  public Layer getOwner() { return OWNER; }
  public double c00=0.9,c01=0.1,c10=-0.15,c11=0.8,c20=0.3,c21=-0.25;
  public double p00=1,p01=0,p10=0,p11=1,p20=0,p21=0;
  public double getXYCoeff00(){return c00;} public double getXYCoeff01(){return c01;} public double getXYCoeff10(){return c10;}
  public double getXYCoeff11(){return c11;} public double getXYCoeff20(){return c20;} public double getXYCoeff21(){return c21;}
  public double getXYPostCoeff00(){return p00;} public double getXYPostCoeff01(){return p01;} public double getXYPostCoeff10(){return p10;}
  public double getXYPostCoeff11(){return p11;} public double getXYPostCoeff20(){return p20;} public double getXYPostCoeff21(){return p21;}
  public double y00=1,y01=0,y10=0,y11=1,y20=0,y21=0, yp00=1,yp01=0,yp10=0,yp11=1,yp20=0,yp21=0;
  public double z00=1,z01=0,z10=0,z11=1,z20=0,z21=0, zp00=1,zp01=0,zp10=0,zp11=1,zp20=0,zp21=0;
  public double getYZCoeff00(){return y00;} public double getYZCoeff01(){return y01;} public double getYZCoeff10(){return y10;}
  public double getYZCoeff11(){return y11;} public double getYZCoeff20(){return y20;} public double getYZCoeff21(){return y21;}
  public double getYZPostCoeff00(){return yp00;} public double getYZPostCoeff01(){return yp01;} public double getYZPostCoeff10(){return yp10;}
  public double getYZPostCoeff11(){return yp11;} public double getYZPostCoeff20(){return yp20;} public double getYZPostCoeff21(){return yp21;}
  public double getZXCoeff00(){return z00;} public double getZXCoeff01(){return z01;} public double getZXCoeff10(){return z10;}
  public double getZXCoeff11(){return z11;} public double getZXCoeff20(){return z20;} public double getZXCoeff21(){return z21;}
  public double getZXPostCoeff00(){return zp00;} public double getZXPostCoeff01(){return zp01;} public double getZXPostCoeff10(){return zp10;}
  public double getZXPostCoeff11(){return zp11;} public double getZXPostCoeff20(){return zp20;} public double getZXPostCoeff21(){return zp21;}
  static boolean has(double a, double b, double c, double d, double e, double f) { double E = 1e-6; return Math.abs(a - 1) > E || Math.abs(b) > E || Math.abs(c) > E || Math.abs(d - 1) > E || Math.abs(e) > E || Math.abs(f) > E; }
  public boolean isHasXYCoeffs(){return has(c00,c01,c10,c11,c20,c21);} public boolean isHasXYPostCoeffs(){return has(p00,p01,p10,p11,p20,p21);}
  public boolean isHasYZCoeffs(){return has(y00,y01,y10,y11,y20,y21);} public boolean isHasYZPostCoeffs(){return has(yp00,yp01,yp10,yp11,yp20,yp21);}
  public boolean isHasZXCoeffs(){return has(z00,z01,z10,z11,z20,z21);} public boolean isHasZXPostCoeffs(){return has(zp00,zp01,zp10,zp11,zp20,zp21);}
  public double getColor(){return 0.4;} public double getColorSymmetry(){return 0.2;} public double getWeight(){return 0.5;} public double getOpacity(){return 1.0;}
}
