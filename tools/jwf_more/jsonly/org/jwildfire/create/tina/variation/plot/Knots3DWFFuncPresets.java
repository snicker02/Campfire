package org.jwildfire.create.tina.variation.plot;

/**
 * JavaScript-only: JWildfire's Knots3DWFFuncPresets (parsed from knots3d_wf_presets.txt by JWildfire's own code) as
 * PresetData holds them: getPreset returns the default preset (id -1) for an id that isn't there, as JWildfire's does.
 */
public class Knots3DWFFuncPresets {
  private static final String T = "Knots3D";

  public Knots3DWFFuncPreset getPreset(int id) {
    if (!PresetData.has(T, id)) {
      id = -1;
    }
    return new Knots3DWFFuncPreset(id, PresetData.str(T, id, "xformula"), PresetData.str(T, id, "yformula"), PresetData.str(T, id, "zformula"),
        PresetData.num(T, id, "steps"), PresetData.num(T, id, "radius"), PresetData.num(T, id, "facets"),
        PresetData.num(T, id, "param_a"), PresetData.num(T, id, "param_b"), PresetData.num(T, id, "param_c"), PresetData.num(T, id, "param_d"),
        PresetData.num(T, id, "param_e"), PresetData.num(T, id, "param_f"), PresetData.num(T, id, "param_g"), PresetData.num(T, id, "param_h"));
  }

  public int getRandomPresetId() {
    int minId = PresetData.minId(T), maxId = PresetData.maxId(T);
    return minId + (int) ((maxId - minId) * Math.random());
  }
}
