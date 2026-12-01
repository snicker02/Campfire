import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.FileWriter;

import javax.imageio.ImageIO;

import org.jwildfire.create.tina.base.Layer;
import org.jwildfire.create.tina.base.XForm;
import org.jwildfire.create.tina.base.XYZPoint;
import org.jwildfire.create.tina.variation.FlameTransformationContext;
import org.jwildfire.create.tina.variation.VariationFunc;

/**
 * The image variations on a real picture: a 37 x 23 test PNG goes into each class's "inlined_image" resource (the
 * test harness's RessourceManager decodes it with javax.imageio), then 60 points through transform(). Writes
 * tests/image_java_cases.json: the PNG (hex), its decoded pixels (what the browser's decoder gives Campfire) and the
 * outputs. tests/run.mjs runs the same points through the JavaScript with those pixels.
 *
 *   javac -cp <jwf_more workdir>/stub:<workdir>/cls ImageCaseRun.java
 *   java -cp .:<workdir>/stub:<workdir>/cls ImageCaseRun out.json ColorMapWFFunc ...
 */
public class ImageCaseRun {
  public static void main(String[] a) throws Exception {
    BufferedImage im = new BufferedImage(37, 23, BufferedImage.TYPE_INT_RGB);
    for (int y = 0; y < 23; y++)
      for (int x = 0; x < 37; x++)
        im.setRGB(x, y, ((x * 7) % 256) << 16 | ((y * 11) % 256) << 8 | ((x * y * 3) % 256));
    ByteArrayOutputStream bo = new ByteArrayOutputStream();
    ImageIO.write(im, "png", bo);
    byte[] png = bo.toByteArray();
    BufferedImage dec = ImageIO.read(new java.io.ByteArrayInputStream(png));
    StringBuilder s = new StringBuilder("{\"png\":\"");
    for (byte b : png) s.append(String.format("%02X", b & 255));
    s.append("\",\"w\":" + dec.getWidth() + ",\"h\":" + dec.getHeight() + ",\"px\":[");
    for (int y = 0; y < dec.getHeight(); y++)
      for (int x = 0; x < dec.getWidth(); x++)
        s.append((x + y > 0 ? "," : "") + (dec.getRGB(x, y) | 0xff000000));
    s.append("],\"cases\":[");
    boolean first = true;
    for (int c = 1; c < a.length; c++) {
      String cls = a[c];
      VariationFunc f = (VariationFunc) Class.forName("org.jwildfire.create.tina.variation." + cls).getDeclaredConstructor().newInstance();
      f.setRessource("inlined_image", png);
      FlameTransformationContext ctx = new FlameTransformationContext();
      XForm xf = new XForm();
      f.init(ctx, new Layer(), xf, 0.8);
      for (int i = 0; i < 60; i++) {
        XYZPoint at = new XYZPoint(), vt = new XYZPoint();
        at.x = ctx.random() * 4 - 2; at.y = ctx.random() * 4 - 2; at.z = ctx.random() - 0.5; at.color = ctx.random();
        vt.x = at.x * 0.3; vt.y = at.y * 0.3; vt.z = at.z; vt.color = at.color;
        f.transform(ctx, xf, at, vt, 0.8);
        s.append((first ? "" : ",") + "[\"" + cls + "\"," + vt.x + "," + vt.y + "," + vt.z + "," + vt.color + "," + vt.rgbColor + "," + vt.redColor + "," + vt.greenColor + "," + vt.blueColor + "]");
        first = false;
      }
    }
    s.append("]}");
    try (FileWriter w = new FileWriter(a[0])) { w.write(s.toString().replace("NaN", "null")); }
  }
}
