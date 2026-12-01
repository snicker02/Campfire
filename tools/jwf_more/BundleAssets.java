import java.awt.image.BufferedImage;
import java.io.File;
import java.io.FileWriter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import javax.imageio.ImageIO;

/**
 * The pictures that ship with JWildfire and that variations load from its class path, for Campfire's assets/jwildfire:
 *
 * - icons/<type>/<set>.png: wangtiles' tile icons (org/jwildfire/icons/<type>/<set>/<n>.gif, 32 x 32 each) side by
 *   side in one strip per set, and icons.json listing each strip's tile names in order;
 * - brush/brushNNN.png: the brush-stroke variations' brushes (org/jwildfire/create/tina/variation/brush), saved as
 *   grey PNGs where all three channels are equal (most of them), RGB otherwise.
 *
 * Every picture is decoded as JWildfire does (opaque RGB) and written losslessly, so the browser reads the same
 * pixels back. engine/variations/images.js loads them when a flame needs them.
 *
 *   javac BundleAssets.java && java BundleAssets <JWildfire>/resources <campfire>/assets/jwildfire
 */
public class BundleAssets {
  public static void main(String[] a) throws Exception {
    File res = new File(a[0]), out = new File(a[1]);
    File icons = new File(res, "org/jwildfire/icons");
    StringBuilder json = new StringBuilder("{");
    boolean firstSet = true;
    String[] types = icons.list();
    Arrays.sort(types);
    for (String type : types) {
      File td = new File(icons, type);
      if (!td.isDirectory()) continue;
      String[] sets = td.list();
      Arrays.sort(sets);
      for (String set : sets) {
        File sd = new File(td, set);
        if (!sd.isDirectory()) continue;
        List<String> names = new ArrayList<>();
        for (String f : sd.list()) if (f.endsWith(".gif")) names.add(f.substring(0, f.length() - 4));
        if (names.isEmpty()) continue;
        names.sort((x, y) -> {
          boolean nx = x.matches("\\d+"), ny = y.matches("\\d+");
          return nx && ny ? Integer.compare(Integer.parseInt(x), Integer.parseInt(y)) : x.compareTo(y);
        });
        BufferedImage strip = new BufferedImage(32 * names.size(), 32, BufferedImage.TYPE_INT_RGB);
        for (int i = 0; i < names.size(); i++) {
          BufferedImage t = rgb(ImageIO.read(new File(sd, names.get(i) + ".gif")));
          if (t.getWidth() != 32 || t.getHeight() != 32) throw new IllegalStateException(sd + "/" + names.get(i));
          for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++) strip.setRGB(32 * i + x, y, t.getRGB(x, y));
        }
        File o = new File(out, "icons/" + type + "/" + set + ".png");
        o.getParentFile().mkdirs();
        ImageIO.write(strip, "png", o);
        json.append(firstSet ? "\n" : ",\n").append("\"").append(type).append("/").append(set).append("\":[");
        for (int i = 0; i < names.size(); i++) json.append(i > 0 ? "," : "").append("\"").append(names.get(i)).append("\"");
        json.append("]");
        firstSet = false;
      }
    }
    try (FileWriter w = new FileWriter(new File(out, "icons.json"))) { w.write(json.append("\n}\n").toString()); }
    File bd = new File(res, "org/jwildfire/create/tina/variation/brush");
    File bo = new File(out, "brush");
    bo.mkdirs();
    String[] brushes = bd.list();
    Arrays.sort(brushes);
    int grey = 0, n = 0;
    for (String f : brushes) {
      if (!f.endsWith(".png")) continue;
      BufferedImage img = rgb(ImageIO.read(new File(bd, f)));
      boolean g = true;
      for (int y = 0; y < img.getHeight() && g; y++)
        for (int x = 0; x < img.getWidth(); x++) {
          int c = img.getRGB(x, y), r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255;
          if (r != gg || gg != b) { g = false; break; }
        }
      BufferedImage o = img;
      if (g) {
        o = new BufferedImage(img.getWidth(), img.getHeight(), BufferedImage.TYPE_BYTE_GRAY);
        for (int y = 0; y < img.getHeight(); y++)
          for (int x = 0; x < img.getWidth(); x++) o.getRaster().setSample(x, y, 0, img.getRGB(x, y) & 255);
        grey++;
      }
      ImageIO.write(o, "png", new File(bo, f));
      n++;
    }
    System.out.println("icon sets written; brushes: " + n + " (" + grey + " grey)");
  }

  // JWildfire's ImageReader: the picture drawn into an RGB image
  static BufferedImage rgb(BufferedImage src) {
    BufferedImage o = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_INT_RGB);
    o.getGraphics().drawImage(src, 0, 0, null);
    return o;
  }
}
