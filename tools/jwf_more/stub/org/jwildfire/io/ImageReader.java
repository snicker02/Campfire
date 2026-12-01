package org.jwildfire.io;

import java.net.URL;

import org.jwildfire.create.tina.variation.RessourceManager;
import org.jwildfire.image.SimpleImage;

/**
 * Campfire's ImageReader: the pictures that ship with JWildfire (wangtiles' icons, loaded by URL from the class
 * path) come from Campfire's RessourceManager, which the browser fills ahead of the render.
 */
public class ImageReader {
  public ImageReader() {
  }

  public ImageReader(Object pOwner) {
  }

  public SimpleImage loadImage(URL pURL) throws Exception {
    return (SimpleImage) RessourceManager.getBundledImage(pURL.getPath());
  }
}
