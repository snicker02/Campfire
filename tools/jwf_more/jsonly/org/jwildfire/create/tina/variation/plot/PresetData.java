package org.jwildfire.create.tina.variation.plot;

/**
 * JavaScript-only: the presets JWildfire's preset classes parse from its *_presets.txt files, as
 * tools/build_plots.sh dumped them into engine/variations/plotpresets.js (by type: "Knots3D", "SAttractor3D"; the
 * default preset under id -1). engine/variations/meshes.js fills these methods in.
 */
public class PresetData {
  public static boolean has(String pType, int pId) {
    return false;
  }

  public static double num(String pType, int pId, String pKey) {
    return 0.0;
  }

  public static String str(String pType, int pId, String pKey) {
    return null;
  }

  public static int minId(String pType) {
    return 0;
  }

  public static int maxId(String pType) {
    return 0;
  }
}
