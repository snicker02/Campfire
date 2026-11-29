package org.jwildfire.create.tina.base;

/** Campfire: the part of JWildfire's Flame the post symmetries and conformal maps read (fields with JWildfire's defaults). */
public class Flame {
  public PostSymmetryType postSymmetryType = PostSymmetryType.NONE;
  public int postSymmetryOrder = 3;
  public double postSymmetryCentreX = 0.0;
  public double postSymmetryCentreY = 0.0;
  public double postSymmetryDistance = 1.25;
  public double postSymmetryRotation = 6.0;
  public double postSymmetryAspect = 1.0;
  public double postSymmetryAngle = 75.0;
  public boolean postSymmetryCut = false;
  public int postSymmetryHyperP = 7;
  public int postSymmetryHyperQ = 3;
  public int postSymmetrySpaceGroup = 225;
  public int postSymmetryLayers = 1;
  public double postSymmetryCRatio = 1.0;
  public double postSymmetryPhason = 0.0;
  public double postSymmetryPhasonAngle = 0.0;
  public HyperbolicView postSymmetryHyperView = HyperbolicView.DISK;
  public double postSymmetryTilt = 0.0;
  public double postSymmetryPan = 0.0;
  public double postSymmetryPanAngle = 0.0;
  public double postSymmetryCutAngle = 20.0;
  public double postSymmetryCutOffset = 0.25;
  public double postSymmetryGap = 0.0;
  public ConformalMapType conformalType = ConformalMapType.NONE;
  public int conformalTwist = 1;
  public boolean conformalCut = true;
  public boolean conformalEven = true;
  public double conformalCentreX = 0.0;
  public double conformalCentreY = 0.0;
  public double conformalScale = 1.0;
  public double conformalRotation = 0.0;
  public double conformalRatio = 4.0;
  public double conformalInnerRadius = 0.5;
  public double conformalZoom = 0.0;
  public double conformalPoleX = 2.0;
  public double conformalPoleY = 0.0;
  public double camPerspective = 0.0;
  public double camPitch = 0.0;
  public double camRoll = 0.0;
  public double camYaw = 0.0;
  public double camZoom = 1.0;
  public double centreX = 0.0;
  public double centreY = 0.0;
  public double pixelsPerUnit = 50.0;
  public double pixelsPerUnitScale = 1.0;
  public int width = 800;
  public int height = 600;
  public PostSymmetryType getPostSymmetryType() { return postSymmetryType; }
  public void setPostSymmetryType(PostSymmetryType v) { postSymmetryType = v; }
  public int getPostSymmetryOrder() { return postSymmetryOrder; }
  public void setPostSymmetryOrder(int v) { postSymmetryOrder = v; }
  public double getPostSymmetryCentreX() { return postSymmetryCentreX; }
  public void setPostSymmetryCentreX(double v) { postSymmetryCentreX = v; }
  public double getPostSymmetryCentreY() { return postSymmetryCentreY; }
  public void setPostSymmetryCentreY(double v) { postSymmetryCentreY = v; }
  public double getPostSymmetryDistance() { return postSymmetryDistance; }
  public void setPostSymmetryDistance(double v) { postSymmetryDistance = v; }
  public double getPostSymmetryRotation() { return postSymmetryRotation; }
  public void setPostSymmetryRotation(double v) { postSymmetryRotation = v; }
  public double getPostSymmetryAspect() { return postSymmetryAspect; }
  public void setPostSymmetryAspect(double v) { postSymmetryAspect = v; }
  public double getPostSymmetryAngle() { return postSymmetryAngle; }
  public void setPostSymmetryAngle(double v) { postSymmetryAngle = v; }
  public boolean isPostSymmetryCut() { return postSymmetryCut; }
  public void setPostSymmetryCut(boolean v) { postSymmetryCut = v; }
  public int getPostSymmetryHyperP() { return postSymmetryHyperP; }
  public void setPostSymmetryHyperP(int v) { postSymmetryHyperP = v; }
  public int getPostSymmetryHyperQ() { return postSymmetryHyperQ; }
  public void setPostSymmetryHyperQ(int v) { postSymmetryHyperQ = v; }
  public int getPostSymmetrySpaceGroup() { return postSymmetrySpaceGroup; }
  public void setPostSymmetrySpaceGroup(int v) { postSymmetrySpaceGroup = v; }
  public int getPostSymmetryLayers() { return postSymmetryLayers; }
  public void setPostSymmetryLayers(int v) { postSymmetryLayers = v; }
  public double getPostSymmetryCRatio() { return postSymmetryCRatio; }
  public void setPostSymmetryCRatio(double v) { postSymmetryCRatio = v; }
  public double getPostSymmetryPhason() { return postSymmetryPhason; }
  public void setPostSymmetryPhason(double v) { postSymmetryPhason = v; }
  public double getPostSymmetryPhasonAngle() { return postSymmetryPhasonAngle; }
  public void setPostSymmetryPhasonAngle(double v) { postSymmetryPhasonAngle = v; }
  public HyperbolicView getPostSymmetryHyperView() { return postSymmetryHyperView; }
  public void setPostSymmetryHyperView(HyperbolicView v) { postSymmetryHyperView = v; }
  public double getPostSymmetryTilt() { return postSymmetryTilt; }
  public void setPostSymmetryTilt(double v) { postSymmetryTilt = v; }
  public double getPostSymmetryPan() { return postSymmetryPan; }
  public void setPostSymmetryPan(double v) { postSymmetryPan = v; }
  public double getPostSymmetryPanAngle() { return postSymmetryPanAngle; }
  public void setPostSymmetryPanAngle(double v) { postSymmetryPanAngle = v; }
  public double getPostSymmetryCutAngle() { return postSymmetryCutAngle; }
  public void setPostSymmetryCutAngle(double v) { postSymmetryCutAngle = v; }
  public double getPostSymmetryCutOffset() { return postSymmetryCutOffset; }
  public void setPostSymmetryCutOffset(double v) { postSymmetryCutOffset = v; }
  public double getPostSymmetryGap() { return postSymmetryGap; }
  public void setPostSymmetryGap(double v) { postSymmetryGap = v; }
  public ConformalMapType getConformalType() { return conformalType; }
  public void setConformalType(ConformalMapType v) { conformalType = v; }
  public int getConformalTwist() { return conformalTwist; }
  public void setConformalTwist(int v) { conformalTwist = v; }
  public boolean isConformalCut() { return conformalCut; }
  public void setConformalCut(boolean v) { conformalCut = v; }
  public boolean isConformalEven() { return conformalEven; }
  public void setConformalEven(boolean v) { conformalEven = v; }
  public double getConformalCentreX() { return conformalCentreX; }
  public void setConformalCentreX(double v) { conformalCentreX = v; }
  public double getConformalCentreY() { return conformalCentreY; }
  public void setConformalCentreY(double v) { conformalCentreY = v; }
  public double getConformalScale() { return conformalScale; }
  public void setConformalScale(double v) { conformalScale = v; }
  public double getConformalRotation() { return conformalRotation; }
  public void setConformalRotation(double v) { conformalRotation = v; }
  public double getConformalRatio() { return conformalRatio; }
  public void setConformalRatio(double v) { conformalRatio = v; }
  public double getConformalInnerRadius() { return conformalInnerRadius; }
  public void setConformalInnerRadius(double v) { conformalInnerRadius = v; }
  public double getConformalZoom() { return conformalZoom; }
  public void setConformalZoom(double v) { conformalZoom = v; }
  public double getConformalPoleX() { return conformalPoleX; }
  public void setConformalPoleX(double v) { conformalPoleX = v; }
  public double getConformalPoleY() { return conformalPoleY; }
  public void setConformalPoleY(double v) { conformalPoleY = v; }
  public double getCamPerspective() { return camPerspective; }
  public void setCamPerspective(double v) { camPerspective = v; }
  public double getCamPitch() { return camPitch; }
  public void setCamPitch(double v) { camPitch = v; }
  public double getCamRoll() { return camRoll; }
  public void setCamRoll(double v) { camRoll = v; }
  public double getCamYaw() { return camYaw; }
  public void setCamYaw(double v) { camYaw = v; }
  public double getCamZoom() { return camZoom; }
  public void setCamZoom(double v) { camZoom = v; }
  public double getCentreX() { return centreX; }
  public void setCentreX(double v) { centreX = v; }
  public double getCentreY() { return centreY; }
  public void setCentreY(double v) { centreY = v; }
  public double getPixelsPerUnit() { return pixelsPerUnit; }
  public void setPixelsPerUnit(double v) { pixelsPerUnit = v; }
  public double getPixelsPerUnitScale() { return pixelsPerUnitScale; }
  public void setPixelsPerUnitScale(double v) { pixelsPerUnitScale = v; }
  public int getWidth() { return width; }
  public void setWidth(int v) { width = v; }
  public int getHeight() { return height; }
  public void setHeight(int v) { height = v; }
  public Flame makeCopy() {
    Flame f = new Flame();
    f.postSymmetryType = postSymmetryType;
    f.postSymmetryOrder = postSymmetryOrder;
    f.postSymmetryCentreX = postSymmetryCentreX;
    f.postSymmetryCentreY = postSymmetryCentreY;
    f.postSymmetryDistance = postSymmetryDistance;
    f.postSymmetryRotation = postSymmetryRotation;
    f.postSymmetryAspect = postSymmetryAspect;
    f.postSymmetryAngle = postSymmetryAngle;
    f.postSymmetryCut = postSymmetryCut;
    f.postSymmetryHyperP = postSymmetryHyperP;
    f.postSymmetryHyperQ = postSymmetryHyperQ;
    f.postSymmetrySpaceGroup = postSymmetrySpaceGroup;
    f.postSymmetryLayers = postSymmetryLayers;
    f.postSymmetryCRatio = postSymmetryCRatio;
    f.postSymmetryPhason = postSymmetryPhason;
    f.postSymmetryPhasonAngle = postSymmetryPhasonAngle;
    f.postSymmetryHyperView = postSymmetryHyperView;
    f.postSymmetryTilt = postSymmetryTilt;
    f.postSymmetryPan = postSymmetryPan;
    f.postSymmetryPanAngle = postSymmetryPanAngle;
    f.postSymmetryCutAngle = postSymmetryCutAngle;
    f.postSymmetryCutOffset = postSymmetryCutOffset;
    f.postSymmetryGap = postSymmetryGap;
    f.conformalType = conformalType;
    f.conformalTwist = conformalTwist;
    f.conformalCut = conformalCut;
    f.conformalEven = conformalEven;
    f.conformalCentreX = conformalCentreX;
    f.conformalCentreY = conformalCentreY;
    f.conformalScale = conformalScale;
    f.conformalRotation = conformalRotation;
    f.conformalRatio = conformalRatio;
    f.conformalInnerRadius = conformalInnerRadius;
    f.conformalZoom = conformalZoom;
    f.conformalPoleX = conformalPoleX;
    f.conformalPoleY = conformalPoleY;
    f.camPerspective = camPerspective;
    f.camPitch = camPitch;
    f.camRoll = camRoll;
    f.camYaw = camYaw;
    f.camZoom = camZoom;
    f.centreX = centreX;
    f.centreY = centreY;
    f.pixelsPerUnit = pixelsPerUnit;
    f.pixelsPerUnitScale = pixelsPerUnitScale;
    f.width = width;
    f.height = height;
    return f;
  }
}
