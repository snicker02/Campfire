package org.jwildfire.create.tina.variation;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.jwildfire.image.SimpleImage;
import org.jwildfire.image.WFImage;

/**
 * Campfire's RessourceManager: JWildfire's image and object cache without the file system. In the browser images are
 * decoded ahead of the render (engine/variations/images.js) and handed in with addImageByHash / addImage; an image
 * that isn't there throws, and the variations then use their default image, as JWildfire does for a missing file.
 * In the Java test harness inlined images are decoded with javax.imageio (decode(), never reached in the browser).
 */
public class RessourceManager {
  private static final Map<String, WFImage> imageMapByName = new HashMap<String, WFImage>();
  private static final Map<Integer, WFImage> imageMapByHash = new HashMap<Integer, WFImage>();
  private static final Map<String, Object> ressourceMap = new HashMap<String, Object>();

  public static void clearAll() {
    textMap.clear();
    imageMapByName.clear();
    imageMapByHash.clear();
    ressourceMap.clear();
  }

  public static boolean hasImage(String pFilename) throws Exception {
    if (pFilename == null || pFilename.length() == 0) {
      throw new IllegalStateException();
    }
    return imageMapByName.get(pFilename) != null;
  }

  public static WFImage getImage(String pFilename) throws Exception {
    if (pFilename == null || pFilename.length() == 0) {
      throw new IllegalStateException();
    }
    WFImage res = imageMapByName.get(pFilename);
    if (res == null) {
      throw new Exception("image not loaded: " + pFilename);
    }
    return res;
  }

  public static void addImage(String imageFilename, WFImage img) {
    imageMapByName.put(imageFilename, img);
  }

  public static void clearImage(String pFilename) {
    imageMapByName.remove(pFilename);
  }

  /**
   * A picture that ships with JWildfire (its class-path resources: the Wang tile icons, the brushes), by its path
   * from "org/jwildfire/" on (anything before that, such as a file URL's directories, is dropped). The browser
   * hands them in with addImage under that path (engine/variations/images.js); the test harness reads them from
   * the class path (loadBundled, never reached in the browser). Opaque, as JWildfire's ImageReader loads them.
   */
  public static WFImage getBundledImage(String pPath) throws Exception {
    int p = pPath.indexOf("org/jwildfire/");
    String key = p >= 0 ? pPath.substring(p) : pPath;
    WFImage res = imageMapByName.get(key);
    if (res == null) {
      res = loadBundled(key);
      imageMapByName.put(key, res);
    }
    return res;
  }

  private static SimpleImage loadBundled(String pKey) throws Exception {
    java.net.URL url = ClassLoader.getSystemResource(pKey);
    if (url == null) throw new java.io.FileNotFoundException(pKey);
    return decode(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(url.toURI())));
  }

  // texts: OBJ files the user loaded (by file name) and JWildfire's bundled ones (by class path from org/jwildfire/ on).
  // In the browser engine/variations/meshes.js hands them in ahead of the render (fetching is asynchronous); the test
  // harness reads bundled ones from the class path and a user's from the disk (never reached in the browser).
  private static final Map<String, String> textMap = new HashMap<String, String>();

  public static void addText(String pName, String pText) {
    textMap.put(pName, pText);
  }

  public static boolean hasText(String pName) {
    return pName != null && textMap.get(pName) != null;
  }

  /** An OBJ file the user loaded, by its file name; a file that isn't there throws (the variation's default mesh). */
  public static String getObjText(String pFilename) throws Exception {
    if (pFilename == null || pFilename.length() == 0) {
      throw new IllegalStateException();
    }
    String res = textMap.get(pFilename);
    if (res == null) {
      res = loadFileText(pFilename);
      textMap.put(pFilename, res);
    }
    return res;
  }

  /** A text file that ships with JWildfire, by its class path (from "org/jwildfire/" on). */
  public static String getBundledText(String pPath) throws Exception {
    int p = pPath.indexOf("org/jwildfire/");
    String key = p >= 0 ? pPath.substring(p) : pPath;
    String res = textMap.get(key);
    if (res == null) {
      res = loadBundledText(key);
      textMap.put(key, res);
    }
    return res;
  }

  // the test harness's class-path reader (never reached in the browser)
  private static String loadBundledText(String pKey) throws Exception {
    java.net.URL url = ClassLoader.getSystemResource(pKey);
    if (url == null) throw new java.io.FileNotFoundException(pKey);
    return loadFileText(java.nio.file.Paths.get(url.toURI()).toString());
  }

  // the test harness's file reader
  private static String loadFileText(String pFilename) throws Exception {
    java.io.File f = new java.io.File(pFilename);
    if (!f.exists()) throw new java.io.FileNotFoundException(pFilename);
    return new String(java.nio.file.Files.readAllBytes(f.toPath()), "ISO-8859-1");
  }

  public static void addImageByHash(int pHashCode, WFImage img) {
    imageMapByHash.put(Integer.valueOf(pHashCode), img);
  }

  public static Object getRessource(String pKey) {
    return ressourceMap.get(pKey);
  }

  public static void putRessource(String pKey, Object pRessource) {
    ressourceMap.put(pKey, pRessource);
  }

  public static int calcHashCode(byte[] pImageData) {
    return pImageData != null ? Arrays.hashCode(pImageData) : 0;
  }

  public static WFImage getImage(int pHashCode, byte[] pImageData) throws Exception {
    Integer key = Integer.valueOf(pHashCode);
    WFImage res = imageMapByHash.get(key);
    if (res == null) {
      res = decode(pImageData);
      imageMapByHash.put(key, res);
    }
    return res;
  }

  // the test harness's decoder (JWildfire's ImageReader.loadImage: opaque RGB)
  private static SimpleImage decode(byte[] pImageData) throws Exception {
    java.awt.image.BufferedImage img = javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(pImageData));
    if (img == null) throw new Exception("unknown image format");
    int w = img.getWidth(), h = img.getHeight();
    int[] px = new int[w * h];
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) px[y * w + x] = img.getRGB(x, y) | 0xff000000;
    return new SimpleImage(w, h, px);
  }

  public static String guessImageExtension(byte[] pImageData) {
    if (pImageData.length > 6 && new String(pImageData, 0, 6).equals("#?RGBE")) {
      return "hdr";
    } else if (pImageData.length > 5 && new String(pImageData, 1, 3).equals("PNG")) {
      return "png";
    } else {
      return "jpg";
    }
  }

  public static void clearRessources(String pKeyPrefix) {
    List<String> keys = new ArrayList<String>();
    for (String key : ressourceMap.keySet()) {
      if (key.startsWith(pKeyPrefix)) {
        keys.add(key);
      }
    }
    for (String key : keys) {
      ressourceMap.remove(key);
    }
  }
}
