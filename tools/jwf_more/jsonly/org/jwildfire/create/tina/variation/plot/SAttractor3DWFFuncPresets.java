package org.jwildfire.create.tina.variation.plot;

/**
 * JavaScript-only: JWildfire's SAttractor3DWFFuncPresets (parsed from sattractor3d_wf_presets.txt by JWildfire's own
 * code) as PresetData holds them: getPreset returns the default preset (id -1) for an id that isn't there.
 */
public class SAttractor3DWFFuncPresets {
  private static final String T = "SAttractor3D";

  public SAttractor3DWFFuncPreset getPreset(int id) {
    if (!PresetData.has(T, id)) {
      id = -1;
    }
    return new SAttractor3DWFFuncPreset(id, PresetData.str(T, id, "xformula"), PresetData.str(T, id, "yformula"), PresetData.str(T, id, "zformula"),
        PresetData.num(T, id, "startx"), PresetData.num(T, id, "starty"), PresetData.num(T, id, "startz"),
        PresetData.num(T, id, "steps"), PresetData.num(T, id, "radius"), PresetData.num(T, id, "steptime"),
        PresetData.num(T, id, "param_a"), PresetData.num(T, id, "param_b"), PresetData.num(T, id, "param_c"), PresetData.num(T, id, "param_d"),
        PresetData.num(T, id, "param_e"), PresetData.num(T, id, "param_f"), PresetData.num(T, id, "param_g"), PresetData.num(T, id, "param_h"));
  }

  public int getRandomPresetId() {
    int minId = PresetData.minId(T), maxId = PresetData.maxId(T);
    return minId + (int) ((maxId - minId) * Math.random());
  }
}
