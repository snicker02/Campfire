package org.jwildfire.create.tina.mutagen;

import java.util.List;

import org.jwildfire.base.Tools;
import org.jwildfire.base.mathlib.MathLib;
import org.jwildfire.create.tina.random.AbstractRandomGenerator;
import org.jwildfire.create.tina.variation.AbstractBrushStrokeWFFunc;
import org.jwildfire.create.tina.variation.VariationFunc;

/**
 * The part of JWildfire's PainterlyStyleMutation the brush-stroke variations use: brush ids (brush001.png ..
 * brush245.png) and the brush list resource. JWildfire's mutation itself (it edits a flame) isn't here.
 */
public class PainterlyStyleMutation {
  public static final int MAX_BRUSH = 245;

  public static String formatBrushId(int id) {
    return String.format("%03d", id);
  }

  public static int getRandomBrushId(AbstractRandomGenerator randGen) {
    return MathLib.iMin(MAX_BRUSH, Tools.FTOI(1.0 + randGen.random() * MAX_BRUSH));
  }

  public static void setBrushList(VariationFunc brushVar, List<String> brushIds) {
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < brushIds.size(); i++) {
      if (i > 0) sb.append(", ");
      sb.append(brushIds.get(i));
    }
    brushVar.setRessource(AbstractBrushStrokeWFFunc.RESSOURCE_BRUSH_LIST, sb.toString().getBytes());
  }
}
