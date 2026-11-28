package org.jwildfire.create.tina.base;
public class XForm {
  public double c00=0.9,c01=0.1,c10=-0.15,c11=0.8,c20=0.3,c21=-0.25;
  public double p00=1,p01=0,p10=0,p11=1,p20=0,p21=0;
  public double getXYCoeff00(){return c00;} public double getXYCoeff01(){return c01;} public double getXYCoeff10(){return c10;}
  public double getXYCoeff11(){return c11;} public double getXYCoeff20(){return c20;} public double getXYCoeff21(){return c21;}
  public double getXYPostCoeff00(){return p00;} public double getXYPostCoeff01(){return p01;} public double getXYPostCoeff10(){return p10;}
  public double getXYPostCoeff11(){return p11;} public double getXYPostCoeff20(){return p20;} public double getXYPostCoeff21(){return p21;}
  public double getColor(){return 0.4;} public double getColorSymmetry(){return 0.2;} public double getWeight(){return 0.5;} public double getOpacity(){return 1.0;}
}
