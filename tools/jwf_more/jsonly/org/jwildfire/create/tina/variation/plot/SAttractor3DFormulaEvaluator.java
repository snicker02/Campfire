package org.jwildfire.create.tina.variation.plot;

/**
 * JavaScript-only: JWildfire's SAttractor3DFormulaEvaluator compiles the variation's code with janino. In the browser
 * engine/variations/meshes.js replaces compile with formula.js's compiler of the same code (compileJavaMethods).
 */
public class SAttractor3DFormulaEvaluator {

  public static SAttractor3DFormulaEvaluator compile(String pScript) throws Exception {
    throw new Exception("no Java compiler here");
  }

  public double evaluateX(double x, double y, double z, double delta_t) {
    return x;
  }

  public double evaluateY(double x, double y, double z, double delta_t) {
    return y;
  }

  public double evaluateZ(double x, double y, double z, double delta_t) {
    return z;
  }
}
