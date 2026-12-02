package org.jwildfire.create.tina.variation.plot;

/** JavaScript-only: JWildfire's WFFuncPresetsStore, for the presets the mesh variations read (see PresetData). */
public class WFFuncPresetsStore {
  private static Knots3DWFFuncPresets knots3DWFFuncPresets;
  private static SAttractor3DWFFuncPresets sAttractor3DWFFuncPresets;

  public static Knots3DWFFuncPresets getKnots3DWFFuncPresets() {
    if (knots3DWFFuncPresets == null) {
      knots3DWFFuncPresets = new Knots3DWFFuncPresets();
    }
    return knots3DWFFuncPresets;
  }

  public static SAttractor3DWFFuncPresets getSAttractor3DWFFuncPresets() {
    if (sAttractor3DWFFuncPresets == null) {
      sAttractor3DWFFuncPresets = new SAttractor3DWFFuncPresets();
    }
    return sAttractor3DWFFuncPresets;
  }
}
