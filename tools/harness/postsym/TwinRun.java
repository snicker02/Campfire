import java.io.*;
import java.lang.reflect.Field;
import java.util.*;

import org.jwildfire.create.tina.base.*;
import org.jwildfire.create.tina.variation.*;

/**
 * Campfire harness: the GPU forms of the post symmetries and conformal maps (PostSymmetryGroupWFFunc,
 * ConformalMapWFFunc) on the ChainRun cases: configure() (parameters, weight) and transform() on given points
 * with a seeded java.util.Random.   java TwinRun cases.txt out.jsonl
 */
public class TwinRun {
  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new FileReader(args[0]));
    PrintWriter out = new PrintWriter(new BufferedWriter(new FileWriter(args[1])));
    String line, id = null;
    int w = 0, h = 0;
    long seed = 0;
    Flame flame = null;
    List<double[]> pts = new ArrayList<double[]>();
    while ((line = in.readLine()) != null) {
      String[] t = line.trim().split("\\s+");
      if (t[0].equals("case")) { id = t[1]; w = Integer.parseInt(t[2]); h = Integer.parseInt(t[3]); seed = Long.parseLong(t[4]); flame = new Flame(); pts.clear(); }
      else if (t[0].equals("set")) ChainRun.set(flame, t[1], t[2]);
      else if (t[0].equals("pt")) pts.add(new double[] { Double.parseDouble(t[1]), Double.parseDouble(t[2]), Double.parseDouble(t[3]) });
      else if (t[0].equals("end")) {
        StringBuilder sb = new StringBuilder("{\"case\":\"" + id + "\"");
        try {
          final Random rnd = new Random(seed);
          FlameTransformationContext ctx = new FlameTransformationContext() {
            public double random() { return rnd.nextDouble(); }
          };
          Object[][] cfgs = {
              PostSymmetryGroupWFFunc.supports(flame.getPostSymmetryType()) ? PostSymmetryGroupWFFunc.configure(flame, w, h) : null,
              ConformalMapWFFunc.configure(flame, w, h) };
          String[] names = { "psg", "conf" };
          for (int c = 0; c < 2; c++) {
            if (cfgs[c] == null) continue;
            VariationFunc f = (VariationFunc) cfgs[c][0];
            sb.append(",\"" + names[c] + "\":{\"weight\":" + cfgs[c][1] + ",\"params\":[");
            Object[] vals = f.getParameterValues();
            for (int i = 0; i < vals.length; i++) sb.append(i == 0 ? "" : ",").append(((Number) vals[i]).doubleValue());
            sb.append("],\"out\":[");
            XYZPoint a = new XYZPoint(), v = new XYZPoint();
            for (int i = 0; i < pts.size(); i++) {
              double[] p = pts.get(i);
              a.x = v.x = p[0]; a.y = v.y = p[1]; a.z = v.z = p[2]; v.doHide = false;
              f.transform(ctx, null, a, v, 1.0);
              sb.append(i == 0 ? "" : ",").append(v.x + "," + v.y + "," + v.z + "," + (v.doHide ? 1 : 0));
            }
            sb.append("]}");
          }
        } catch (Throwable e) { sb.append(",\"error\":\"" + e.toString().replace("\"", "'") + "\""); }
        out.println(sb.append('}'));
      }
    }
    out.close();
  }
}
