import java.io.FileWriter;

import org.jwildfire.create.tina.base.Layer;
import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;
import org.jwildfire.create.tina.variation.BrushStrokeWFFunc;
import org.jwildfire.create.tina.variation.FlameTransformationContext;
import org.jwildfire.create.tina.variation.VariationFunc;
import org.jwildfire.create.tina.variation.WangTilesFunc;

/**
 * The variations that read JWildfire's own pictures, on those pictures: wangtiles on each of its 105 tile sets
 * (5 points each) and brush_stroke_wf on five brush settings (random brushes, scaled, rotated, several brushes;
 * 20 points each). The Java reads the pictures from JWildfire's class path; tests/run.mjs runs the same points
 * through the JavaScript, which reads them from assets/jwildfire. Writes tests/bundled_java_cases.json.
 *
 *   javac -cp <jwf_more workdir>/stub:<workdir>/cls BundledCaseRun.java
 *   java -cp .:<workdir>/stub:<workdir>/cls:<JWildfire>/resources BundledCaseRun out.json
 */
public class BundledCaseRun {
  static final String[][] BRUSH = {
      {"", ""},
      {"rnd_brush_seed=17;rnd_brush_min_count=2;rnd_brush_max_count=4", ""},
      {"image_max_size=100;variation_batch_size=5", "007, 120"},
      {"color_channel=3;threshold=0.2;variation_erosion=0.4", "245"},
      {"color_channel=1;invert=1;variation_zoom=0.7;variation_rotation=1.2", "033, 200, 101"}};

  static void run(VariationFunc f, int key, int n, StringBuilder sb) throws Exception {
    FlameTransformationContext c = new FlameTransformationContext();
    Layer L = new Layer();
    XForm xf = new XForm();
    f.initOnce(c, L, xf, 1.0);
    f.init(c, L, xf, 1.0);
    for (int i = 0; i < n; i++) {
      XYZPoint at = new XYZPoint(), vt = new XYZPoint();
      at.x = c.random() * 4 - 2;
      at.y = c.random() * 4 - 2;
      at.color = c.random();
      f.transform(c, xf, at, vt, 1.0);
      sb.append(sb.charAt(sb.length() - 1) == '[' ? "" : ",").append("[" + key + "," + vt.x + "," + vt.y + "," + vt.color + "]");
    }
  }

  public static void main(String[] a) throws Exception {
    StringBuilder sb = new StringBuilder("{\"wangtiles\":[");
    for (int id = 0; id < 105; id++) {
      WangTilesFunc f = new WangTilesFunc();
      f.setParameter("id", id);
      run(f, id, 5, sb);
    }
    sb.append("],\"brush\":{\"cfg\":[");
    for (int k = 0; k < BRUSH.length; k++) sb.append(k > 0 ? "," : "").append("[\"" + BRUSH[k][0] + "\",\"" + BRUSH[k][1] + "\"]");
    sb.append("],\"rows\":[");
    for (int k = 0; k < BRUSH.length; k++) {
      BrushStrokeWFFunc f = new BrushStrokeWFFunc();
      if (BRUSH[k][1].length() > 0) f.setRessource("brush_list", BRUSH[k][1].getBytes());
      if (BRUSH[k][0].length() > 0)
        for (String kv : BRUSH[k][0].split(";")) {
          String[] p = kv.split("=");
          f.setParameter(p[0], Double.parseDouble(p[1]));
        }
      run(f, k, 20, sb);
    }
    sb.append("]}}");
    try (FileWriter w = new FileWriter(a[0])) { w.write(sb.toString()); }
  }
}
