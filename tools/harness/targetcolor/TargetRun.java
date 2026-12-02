import java.io.*;
import java.util.*;
import org.jwildfire.create.tina.base.*;
import org.jwildfire.create.tina.palette.*;

/** Campfire harness: JWildfire's TransformationInitStep, then the transform's output point, then
 *  TransformationTargetColorStep (TARGET, TARGETG) or TransformationDistanceColorStep (DISTANCE), on seeded inputs.
 *  One JSON line per call: the palette (once), xform settings, source point, output point, resulting colour. */
public class TargetRun {
  public static void main(String[] a) throws Exception {
    PrintWriter out = new PrintWriter(new BufferedWriter(new FileWriter(a[0])));
    Random r = new Random(9157);
    Layer L = new Layer();
    L.colorMap = new RenderColor[256];
    StringBuilder pal = new StringBuilder();
    for (int i = 0; i < 256; i++) {
      int R = r.nextInt(256), G = r.nextInt(256), B = r.nextInt(256);
      L.colorMap[i] = new RenderColor(200.0, new RGBColor(R, G, B));
      pal.append(i > 0 ? "," : "").append(R).append(",").append(G).append(",").append(B);
    }
    out.println("{\"palette\":[" + pal + "]}");
    String[] types = { "TARGET", "TARGETG", "DISTANCE" };
    for (int i = 0; i < 30000; i++) {
      XForm xf = new XForm();
      xf.owner = L;
      xf.colorType = ColorType.valueOf(types[i % 3]);
      // colours 0..1 mostly, sometimes outside (the UI allows -1..1 in scripts), symmetry -1..1 (XForm clamps)
      xf.color = r.nextInt(10) == 0 ? r.nextDouble() * 2 - 0.5 : r.nextDouble();
      xf.colorSymmetry = r.nextInt(8) == 0 ? (r.nextBoolean() ? 1.0 : -1.0) : r.nextDouble() * 2 - 1;
      int tr = r.nextInt(256), tg = r.nextInt(256), tb = r.nextInt(256);
      xf.targetColor = new RGBColor(tr, tg, tb);
      xf.initTransform();
      if (xf.colorType == ColorType.DISTANCE && xf.color < 0) xf.color = -xf.color * 0.1; // JWildfire stops on a negative index
      if (xf.colorType == ColorType.DISTANCE) xf.initTransform();
      XYZPoint src = new XYZPoint(), aT = new XYZPoint(), vT = new XYZPoint(), dst = new XYZPoint();
      double sc = Math.pow(10, r.nextDouble() * 4 - 2);
      src.x = (r.nextDouble() * 2 - 1) * sc; src.y = (r.nextDouble() * 2 - 1) * sc; src.z = r.nextBoolean() ? 0 : (r.nextDouble() * 2 - 1) * sc;
      src.color = r.nextDouble();
      src.redColor = r.nextDouble() * 200; src.greenColor = r.nextDouble() * 200; src.blueColor = r.nextDouble() * 200;
      new TransformationInitStep(xf).transform(null, aT, vT, src, dst);
      // the transform's output point (what the affine, variations and post affine made), colours carried as
      // TransformationPrepare*Step do
      dst.x = (r.nextDouble() * 2 - 1) * sc; dst.y = (r.nextDouble() * 2 - 1) * sc; dst.z = r.nextBoolean() ? 0 : (r.nextDouble() * 2 - 1) * sc;
      dst.color = aT.color; dst.rgbColor = false;
      dst.redColor = aT.redColor; dst.greenColor = aT.greenColor; dst.blueColor = aT.blueColor;
      if (xf.colorType == ColorType.DISTANCE) new TransformationDistanceColorStep(xf).transform(null, aT, vT, src, dst);
      else new TransformationTargetColorStep(xf).transform(null, aT, vT, src, dst);
      out.println("{\"t\":\"" + xf.colorType + "\",\"color\":" + xf.color + ",\"sym\":" + xf.colorSymmetry + ",\"target\":[" + tr + "," + tg + "," + tb + "]"
        + ",\"src\":[" + src.x + "," + src.y + "," + src.z + "," + src.color + "," + src.redColor + "," + src.greenColor + "," + src.blueColor + "]"
        + ",\"dst\":[" + dst.x + "," + dst.y + "," + dst.z + "],\"r\":[" + dst.color + "," + dst.redColor + "," + dst.greenColor + "," + dst.blueColor + "]}");
    }
    out.close();
  }
}
