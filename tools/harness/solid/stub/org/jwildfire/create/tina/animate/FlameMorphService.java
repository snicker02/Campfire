package org.jwildfire.create.tina.animate;
// stand-in (solid harness): the one function the solid settings use, copied from JWildfire
public class FlameMorphService {
  public static double morphValue(double pValue1, double pValue2, double pFScl) {
    if (pFScl < 0.0) {
      pFScl = 0.0;
    }
    else if (pFScl > 1.0) {
      pFScl = 1.0;
    }
    return pValue1 + (pValue2 - pValue1) * pFScl;
  }
}
