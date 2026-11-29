package org.jwildfire.create.tina.base;

/** Campfire harness stub */
public abstract class AbstractTransformationStep implements TransformationStep {
  protected final XForm xform;

  public AbstractTransformationStep(XForm pXForm) {
    xform = pXForm;
  }
}
