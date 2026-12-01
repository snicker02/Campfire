package org.jwildfire.create;

import org.jwildfire.image.SimpleImage;

/**
 * Campfire's GradientCreator: JWildfire's default four-corner gradient (red, yellow / cyan, blue), the image the
 * image-based variations use when they have none. JWildfire's code without java.awt (its gradient-file mode and the
 * one-colour shortcut aren't reached).
 */
public class GradientCreator {
  private final int[] ul = {255, 0, 0}, ur = {255, 255, 0}, ll = {0, 255, 255}, lr = {0, 0, 255};

  public SimpleImage createImage(int pWidth, int pHeight) {
    // JWildfire's ImageCreator: an RGB BufferedImage
    SimpleImage res = new SimpleImage();
    res.resetImage(pWidth, pHeight);
    fillImage(res);
    return res;
  }

  public void fillImage(SimpleImage res) {
    final int SPREC = 10;
    int width = res.getImageWidth();
    int height = res.getImageHeight();
    int lmr = ((int) (ll[0] - ul[0]) << SPREC) / (int) (height - 1);
    int lmg = ((int) (ll[1] - ul[1]) << SPREC) / (int) (height - 1);
    int lmb = ((int) (ll[2] - ul[2]) << SPREC) / (int) (height - 1);
    int lnr = ul[0], lng = ul[1], lnb = ul[2];
    int rmr = ((int) (lr[0] - ur[0]) << SPREC) / (int) (height - 1);
    int rmg = ((int) (lr[1] - ur[1]) << SPREC) / (int) (height - 1);
    int rmb = ((int) (lr[2] - ur[2]) << SPREC) / (int) (height - 1);
    int rnr = ur[0], rng = ur[1], rnb = ur[2];
    for (int i = 0; i < height; i++) {
      int lr_, lg, lb, rr, rg, rb;
      if (i == 0) {
        lr_ = ul[0]; lg = ul[1]; lb = ul[2];
        rr = ur[0]; rg = ur[1]; rb = ur[2];
      } else if (i == (height - 1)) {
        lr_ = ll[0]; lg = ll[1]; lb = ll[2];
        rr = lr[0]; rg = lr[1]; rb = lr[2];
      } else {
        lr_ = (int) (((int) i * lmr) >> SPREC) + lnr;
        lg = (int) (((int) i * lmg) >> SPREC) + lng;
        lb = (int) (((int) i * lmb) >> SPREC) + lnb;
        rr = (int) (((int) i * rmr) >> SPREC) + rnr;
        rg = (int) (((int) i * rmg) >> SPREC) + rng;
        rb = (int) (((int) i * rmb) >> SPREC) + rnb;
      }
      int hmr = ((int) (rr - lr_) << SPREC) / (int) (width - 1);
      int hmg = ((int) (rg - lg) << SPREC) / (int) (width - 1);
      int hmb = ((int) (rb - lb) << SPREC) / (int) (width - 1);
      int hnr = lr_, hng = lg, hnb = lb;
      res.setRGB(0, i, lr_, lg, lb);
      int thr = 0, thg = 0, thb = 0;
      for (int j = 1; j < (width - 1); j++) {
        thr += hmr;
        thg += hmg;
        thb += hmb;
        res.setRGB(j, i, (int) (thr >> SPREC) + hnr, (int) (thg >> SPREC) + hng, (int) (thb >> SPREC) + hnb);
      }
      res.setRGB(width - 1, i, rr, rg, rb);
    }
  }
}
