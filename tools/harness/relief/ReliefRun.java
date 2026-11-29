import java.io.*;
import java.nio.file.*;
import java.util.*;

import org.jwildfire.create.tina.base.*;
import org.jwildfire.create.tina.base.raster.AbstractRaster;
import org.jwildfire.create.tina.palette.RGBColor;
import org.jwildfire.create.tina.render.*;
import org.jwildfire.image.SimpleImage;

/**
 * Campfire harness: JWildfire's ReliefShader, DensityHeightMap and ContourRenderer (trace, SVG) on synthetic
 * rasters (random blobs of hits), images and settings. One JSON line per case with the inputs and the results.
 *   java ReliefRun out.jsonl [cases, default 40] [largest image side, default 140]
 */
public class ReliefRun {
  public static void main(String[] args) throws Exception {
    PrintWriter out = new PrintWriter(new BufferedWriter(new FileWriter(args[0])));
    Random r = new Random(777);
    int cases = args.length > 1 ? Integer.parseInt(args[1]) : 40, side = args.length > 2 ? Integer.parseInt(args[2]) : 140;
    for (int c = 0; c < cases; c++) {
      int w = 40 + r.nextInt(side - 39), h = 30 + r.nextInt(Math.max(1, side * 4 / 5 - 29)), os = 1 + r.nextInt(3), border = r.nextInt(4);
      int rw = w * os + 2 * border, rh = h * os + 2 * border;
      AbstractRaster ras = new AbstractRaster(rw, rh);
      int blobs = 1 + r.nextInt(6);
      for (int b = 0; b < blobs; b++) {
        double cx = r.nextDouble() * rw, cy = r.nextDouble() * rh, s = 3 + r.nextDouble() * rw * 0.3;
        int n = 2000 + r.nextInt(30000);
        for (int i = 0; i < n; i++) {
          int x = (int) (cx + r.nextGaussian() * s), y = (int) (cy + r.nextGaussian() * s * (0.5 + r.nextDouble()));
          if (x >= 0 && x < rw && y >= 0 && y < rh) ras.counts[y * rw + x]++;
        }
      }
      SimpleImage img = new SimpleImage(w, h);
      for (int i = 0; i < w * h; i++) img.argb[i] = r.nextInt();
      Flame f = new Flame();
      f.reliefDepth = r.nextDouble() * 40;
      f.reliefSoftness = c % 7 == 0 ? 0 : r.nextDouble() * 8;
      f.reliefAzimuth = r.nextDouble() * 360;
      f.reliefElevation = r.nextDouble() * 100 - 5;
      f.reliefAmbient = r.nextDouble() * 1.2 - 0.1;
      f.reliefSpecular = r.nextDouble() * 1.2 - 0.1;
      f.reliefShininess = r.nextDouble() * 60;
      f.reliefTint = r.nextDouble() * 1.2 - 0.1;
      f.contourLevels = 1 + r.nextInt(20);
      f.contourSoftness = r.nextDouble() * 6;
      f.contourThreshold = r.nextDouble() * 0.5;
      f.contourLineWidth = r.nextDouble() * 3;
      f.contourLineColor = ContourLineColor.values()[r.nextInt(3)];
      for (int i = 0; i < 256; i++) f.palette.colors[i] = new RGBColor(r.nextInt(256), r.nextInt(256), r.nextInt(256));
      StringBuilder sb = new StringBuilder("{\"w\":" + w + ",\"h\":" + h + ",\"os\":" + os + ",\"border\":" + border);
      for (String k : new String[] { "reliefDepth", "reliefSoftness", "reliefAzimuth", "reliefElevation", "reliefAmbient", "reliefSpecular", "reliefShininess", "reliefTint", "contourSoftness", "contourThreshold", "contourLineWidth" })
        sb.append(",\"" + k + "\":" + Flame.class.getField(k).getDouble(f));
      sb.append(",\"contourLevels\":" + f.contourLevels + ",\"contourLineColor\":\"" + f.contourLineColor + "\"");
      sb.append(",\"palette\":[");
      for (int i = 0; i < 256; i++) sb.append(i == 0 ? "" : ",").append("[" + f.palette.colors[i].getRed() + "," + f.palette.colors[i].getGreen() + "," + f.palette.colors[i].getBlue() + "]");
      sb.append("],\"counts\":").append(Arrays.toString(ras.counts).replace(" ", ""));
      sb.append(",\"image\":").append(Arrays.toString(img.argb).replace(" ", ""));
      DensityHeightMap map = DensityHeightMap.compute(ras, border, os, w, h, f.getReliefSoftness());
      sb.append(",\"height\":").append(map == null ? "null" : Arrays.toString(map.h).replace(" ", "").replace("NaN", "null"));
      ReliefShader.apply(f, ras, rw, rh, border, os, img, 1);
      sb.append(",\"relief\":").append(Arrays.toString(img.argb).replace(" ", ""));
      List<ContourRenderer.ContourLine> lines = ContourRenderer.trace(f, ras, border, os, w, h);
      File svg = File.createTempFile("campfire", ".svg");
      ContourRenderer.writeSVG(f, lines, w, h, svg);
      sb.append(",\"nlines\":" + lines.size() + ",\"svg\":\"" + new String(Files.readAllBytes(svg.toPath()), "UTF-8").replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n") + "\"");
      svg.delete();
      out.println(sb.append('}'));
    }
    out.close();
  }
}
