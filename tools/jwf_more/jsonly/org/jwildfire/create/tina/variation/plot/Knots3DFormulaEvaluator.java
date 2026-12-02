package org.jwildfire.create.tina.variation.plot;

/**
 * JavaScript-only: JWildfire's Knots3DFormulaEvaluator compiles the variation's code with janino. In the browser
 * engine/variations/meshes.js replaces compile with formula.js's compiler of the same code (compileJavaMethods).
 */
public class Knots3DFormulaEvaluator {

  public static Knots3DFormulaEvaluator compile(String pScript) throws Exception {
    throw new Exception("no Java compiler here");
  }

  public double evaluateX(int t) {
    return t;
  }

  public double evaluateY(int t) {
    return t;
  }

  public double evaluateZ(int t) {
    return t;
  }
}
