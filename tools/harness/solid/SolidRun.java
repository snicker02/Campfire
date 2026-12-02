import java.io.*;
import java.util.*;

import org.jwildfire.base.mathlib.VecMathLib.RGBColorD;
import org.jwildfire.base.mathlib.VecMathLib.VectorD;
import org.jwildfire.base.mathlib.GfxMathLib;
import org.jwildfire.base.mathlib.MathLib;
import org.jwildfire.base.Tools;
import org.jwildfire.create.tina.base.Flame;
import org.jwildfire.create.tina.base.raster.NormalsCalculator;
import org.jwildfire.create.tina.base.raster.RasterPoint;
import org.jwildfire.create.tina.base.solidrender.*;
import org.jwildfire.create.tina.render.LightViewCalculator;
import org.jwildfire.create.tina.render.PlotSample;
import org.jwildfire.create.tina.render.filter.FilterKernelType;
import org.jwildfire.create.tina.render.postdof.PostDOFBuffer;
import org.jwildfire.create.tina.render.postdof.PostDOFCalculator;
import org.jwildfire.image.SimpleImage;

/**
 * Campfire harness: JWildfire's solid rendering on a synthetic raster — NormalsCalculator, AOCalculator,
 * ShadowCalculator with LightViewCalculator, the lighting of LogDensityFilter.addSolidColors (copied as it is, with
 * JWildfire's SolidRenderSettings / MaterialSettings / DistantLight and its interpolated materials) and the post DOF
 * (PostDOFCalculator / PostDOFBuffer). The inputs are made with arithmetic only, the same way in
 * tests/run.mjs, so the fixture holds just the settings and JWildfire's results.
 *
 *   java SolidRun out.json
 */
public class SolidRun {
  static final int W = 40, H = 30;
  static final float ZMIN = NormalsCalculator.ZBUF_ZMIN;

  // the synthetic raster (tests/run.mjs makes the same)
  static float[][] ox = new float[W][H], oy = new float[W][H], oz = new float[W][H], zb = new float[W][H];
  static float[][] red = new float[W][H], green = new float[W][H], blue = new float[W][H], mat = new float[W][H];

  static void makeRaster() {
    for (int x = 0; x < W; x++) for (int y = 0; y < H; y++) {
      double u = x / (double) (W - 1), v = y / (double) (H - 1);
      if ((x * 7 + y * 13) % 17 == 0) { ox[x][y] = oy[x][y] = oz[x][y] = zb[x][y] = ZMIN; continue; }
      double X = 2 * u - 1 + 0.1 * v, Y = 2 * v - 1, Z = 0.5 * (X * X - Y * Y) + 0.2 * u * v;
      ox[x][y] = (float) X; oy[x][y] = (float) Y; oz[x][y] = (float) Z;
      zb[x][y] = (float) ((Z * 0.8 + 0.3 * Y) * 40.0);
      red[x][y] = (float) (255 * u); green[x][y] = (float) (255 * v); blue[x][y] = 128f;
      mat[x][y] = (float) (((x * 3 + y * 5) % 7) / 3.5);
    }
  }

  // world points for the shadow maps: the surface, and every 7th one on a smaller sheet above it
  static double[] shadowPoint(int k) {
    double s = (k * 0.6180339887498949) % 1.0, t = (k * 0.7548776662466927) % 1.0;
    double X = 2 * s - 1 + 0.1 * t, Y = 2 * t - 1, Z = 0.5 * (X * X - Y * Y) + 0.2 * s * t;
    if (k % 7 == 0) { X = X * 0.4 + 0.1; Y = Y * 0.4 - 0.1; Z = Z + 0.6; }
    return new double[] { X, Y, Z };
  }

  static String arr(float[][] a) {
    StringBuilder sb = new StringBuilder("[");
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { if (sb.length() > 1) sb.append(','); sb.append(a[x][y] == ZMIN ? "null" : Float.toString(a[x][y])); }
    return sb.append(']').toString();
  }
  static String arrD(double[][] a) {
    StringBuilder sb = new StringBuilder("[");
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { if (sb.length() > 1) sb.append(','); sb.append(Double.toString(a[x][y])); }
    return sb.append(']').toString();
  }

  static Flame flame(String shadowType, double smooth, boolean ao, double blur) {
    Flame f = new Flame();
    SolidRenderSettings s = f.getSolidRenderSettings();
    s.setupDefaults();
    s.setSolidRenderingEnabled(true);
    s.setAoEnabled(ao); s.setAoBlurRadius(blur); s.setAoSearchRadius(5.0); s.setAoIntensity(0.8);
    s.setShadowType(ShadowType.valueOf(shadowType)); s.setShadowSmoothRadius(smooth); s.setShadowmapSize(256); s.setShadowmapBias(0.02);
    s.getLights().get(1).setCastShadows(true);
    s.getLights().get(1).setRed(0.9); s.getLights().get(1).setGreen(0.6); s.getLights().get(1).setBlue(0.3);
    // three materials, so the interpolated (morphed) ones come in too
    MaterialSettings m1 = new MaterialSettings();
    m1.setAmbient(0.3); m1.setDiffuse(0.9); m1.setPhong(0.8); m1.setPhongSize(12); m1.setPhongRed(1); m1.setPhongGreen(0.8); m1.setPhongBlue(0.6); m1.setReflMapIntensity(0.25);
    m1.setLightDiffFunc(LightDiffFuncPreset.COSA_HALVE);
    s.getMaterials().add(m1);
    MaterialSettings m2 = new MaterialSettings();
    m2.setLightDiffFunc(LightDiffFuncPreset.COSA_SQUARE);
    s.getMaterials().add(m2);
    return f;
  }

  public static void main(String[] a) throws Exception {
    makeRaster();
    StringBuilder out = new StringBuilder("{");
    // normals
    float[][] nx = new float[W][H], ny = new float[W][H], nz = new float[W][H];
    new NormalsCalculator(W, H, nx, ny, nz, ox, oy, oz).refreshAllNormals();
    out.append("\"normals\":{\"nx\":").append(arr(nx)).append(",\"ny\":").append(arr(ny)).append(",\"nz\":").append(arr(nz)).append('}');
    // ambient occlusion: with and without the blur
    for (double blur : new double[] { 1.5, 0.3 }) {
      Flame f = flame("OFF", 0, true, blur);
      float[][] ao = new float[W][H];
      new org.jwildfire.create.tina.base.solidrender.AOCalculator(f, W, H, zb, nx, ny, nz).refreshAO(ao);
      out.append(",\"ao_").append(blur).append("\":").append(arr(ao));
    }
    // shadows (fast and smooth) and the lighting
    for (String st : new String[] { "FAST", "SMOOTH" }) {
      Flame f = flame(st, st.equals("SMOOTH") ? 12.0 : 2.0, true, 1.5);
      SolidRenderSettings s = f.getSolidRenderSettings();
      LightViewCalculator lv = new LightViewCalculator(f);
      ShadowCalculator sc = new ShadowCalculator(W, H, ox, oy, oz, Math.sqrt(W * W + H * H), f);
      sc.setLightViewCalculator(lv);
      int N = 45000, nl = s.getLights().size();
      for (int i = 0; i < nl; i++) {
        PlotSample[] buf = new PlotSample[N];
        for (int k = 0; k < N; k++) {
          double[] p = shadowPoint(k);
          buf[k] = new PlotSample();
          buf[k].set(lv.applyLightProjectionX(i, p[0], p[1], p[2]), lv.applyLightProjectionY(i, p[0], p[1], p[2]), lv.applyLightProjectionZ(i, p[0], p[1], p[2]));
        }
        sc.addShadowMapSamples(i, buf, N);
      }
      sc.accelerateShadows();
      double[][][] vis = new double[nl][W][H];
      float[][] ao = new float[W][H];
      new org.jwildfire.create.tina.base.solidrender.AOCalculator(f, W, H, zb, nx, ny, nz).refreshAO(ao);
      double[][] sr = new double[W][H], sg = new double[W][H], sbl = new double[W][H];
      RasterPoint rp = new RasterPoint(nl);
      for (int x = 0; x < W; x++) for (int y = 0; y < H; y++) {
        rp.clear();
        sc.calcShadows(x, y, rp);
        for (int i = 0; i < nl; i++) vis[i][x][y] = rp.visibility[i];
        if (nx[x][y] == ZMIN) continue;
        rp.solidRed = red[x][y]; rp.solidGreen = green[x][y]; rp.solidBlue = blue[x][y];
        rp.hasNormals = true; rp.nx = nx[x][y]; rp.ny = ny[x][y]; rp.nz = nz[x][y];
        rp.ao = ao[x][y]; rp.material = mat[x][y];
        double[] c = addSolidColors(f, lv, rp, 10, 20, 30);
        sr[x][y] = c[0]; sg[x][y] = c[1]; sbl[x][y] = c[2];
      }
      out.append(",\"shadow_").append(st).append("\":{");
      for (int i = 0; i < nl; i++) out.append(i > 0 ? "," : "").append("\"v").append(i).append("\":").append(arrD(vis[i]));
      out.append(",\"r\":").append(arrD(sr)).append(",\"g\":").append(arrD(sg)).append(",\"b\":").append(arrD(sbl));
      VectorD[] d = lv.getLightDir();
      out.append(",\"dirs\":[");
      for (int i = 0; i < d.length; i++) out.append(i > 0 ? "," : "").append('[').append(d[i].x).append(',').append(d[i].y).append(',').append(d[i].z).append(']');
      out.append("]}");
    }
    // post DOF
    for (String kern : new String[] { "SINEPOW15", "GAUSSIAN" }) {
      Flame f = flame("OFF", 0, false, 1.5);
      SolidRenderSettings s = f.getSolidRenderSettings();
      s.setPostBokehFilterKernel(FilterKernelType.valueOf(kern)); s.setPostBokehIntensity(0.4); s.setPostBokehActivation(0.1);
      SimpleImage img = new SimpleImage(W, H);
      PostDOFBuffer buf = new PostDOFBuffer(img);
      PostDOFCalculator calc = new PostDOFCalculator(buf, f);
      for (int i = 0; i < H; i++) for (int j = 0; j < W; j++) {
        int r = (j * 37 + i * 11) % 256, g = (j * 13 + i * 29) % 256, b = ((j + i) % 3 == 0) ? 0 : 200;
        if ((j * 5 + i * 3) % 11 == 0) r = g = b = 0;
        img.setARGB(j, i, 255, r, g, b);
        float dof = (float) (((j * 3 + i) % 9) * 0.13);
        calc.addSample(j, i, r, g, b, dof, 0.0);
      }
      buf.renderToImage(img);
      StringBuilder sb = new StringBuilder("[");
      for (int i = 0; i < H; i++) for (int j = 0; j < W; j++) { int p = img.getARGBValue(j, i); sb.append(sb.length() > 1 ? "," : "").append((p >> 16) & 255).append(',').append((p >> 8) & 255).append(',').append(p & 255); }
      out.append(",\"postdof_").append(kern).append("\":").append(sb).append(']');
    }
    out.append('}');
    try (Writer w = new OutputStreamWriter(new FileOutputStream(a[0]), "UTF-8")) { w.write(out.toString()); }
  }

  // LogDensityFilter.addSolidColors, as it is (balance 1, no reflection map), for one raster point; returns the
  // colour it adds at colorScale 1
  static double[] addSolidColors(Flame flame, LightViewCalculator lightViewCalculator, RasterPoint rp, double bgR, double bgG, double bgB) {
    double avgVisibility;
    if (rp.hasShadows) {
      avgVisibility = 0.0;
      int shadowCount = 0;
      for (int i = 0; i < rp.visibility.length; i++) {
        avgVisibility += rp.visibility[i];
        shadowCount++;
      }
      if (shadowCount > 0) {
        avgVisibility /= (double) shadowCount;
      }
      else {
        avgVisibility = 1.0;
      }
    }
    else {
      avgVisibility = 1.0;
    }
    RGBColorD rawColor;
    MaterialSettings material = flame.getSolidRenderSettings().getInterpolatedMaterial(rp.material);
    if (material == null) {
      RGBColorD bgColor = new RGBColorD(bgR, bgG, bgB, 1.0 / 255.0);
      double visibility = 0.0;
      for (int i = 0; i < flame.getSolidRenderSettings().getLights().size(); i++) {
        DistantLight light = flame.getSolidRenderSettings().getLights().get(i);
        visibility += light.isCastShadows() && rp.hasShadows ? rp.visibility[i] : avgVisibility;
      }
      visibility = GfxMathLib.clamp(visibility);
      rawColor = new RGBColorD(bgColor, visibility);
    }
    else {
      double aoInt = Tools.limitValue(flame.getSolidRenderSettings().getAoIntensity(), 0.0, 4.0);
      boolean withSSAO = flame.getSolidRenderSettings().isAoEnabled();
      double ambientIntensity = Math.max(0.0, withSSAO ? (material.getAmbient() - rp.ao * aoInt) : material.getAmbient());
      double aoDiffuseInfluence = flame.getSolidRenderSettings().getAoAffectDiffuse();
      double diffuseIntensity = Math.max(0.0, withSSAO ? (material.getDiffuse() - rp.ao * aoInt * aoDiffuseInfluence) : material.getDiffuse());
      double specularIntensity = material.getPhong();
      RGBColorD objColor = new RGBColorD(rp.solidRed * 1.0, rp.solidGreen * 1.0, rp.solidBlue * 1.0, 1.0 / 255.0);
      rawColor = new RGBColorD(objColor, ambientIntensity * avgVisibility);
      VectorD normal = new VectorD(rp.nx, rp.ny, rp.nz);
      VectorD viewDir = new VectorD(0.0, 0.0, 1.0);
      for (int i = 0; i < flame.getSolidRenderSettings().getLights().size(); i++) {
        DistantLight light = flame.getSolidRenderSettings().getLights().get(i);
        VectorD lightDir = lightViewCalculator.getLightDir()[i];
        double visibility = light.isCastShadows() && rp.hasShadows ? rp.visibility[i] : avgVisibility;
        double cosa = VectorD.dot(lightDir, normal);
        if (cosa > MathLib.EPSILON) {
          double diffResponse = material.getLightDiffFunc().evaluate(cosa);
          rawColor.addFrom(
              light.getRed() + objColor.r * ambientIntensity / 3.0,
              light.getGreen() + objColor.g * ambientIntensity / 3.0,
              light.getBlue() + objColor.b * ambientIntensity / 3.0, visibility * diffResponse * diffuseIntensity * light.getIntensity());
        }
        if (specularIntensity > MathLib.EPSILON) {
          VectorD r = VectorD.reflect(lightDir, normal);
          double vr = VectorD.dot(viewDir, r);
          if (vr < MathLib.EPSILON) {
            double specularResponse = MathLib.pow(material.getLightDiffFunc().evaluate(-vr), material.getPhongSize());
            rawColor.addFrom(material.getPhongRed(), material.getPhongGreen(), material.getPhongBlue(),
                visibility * specularResponse * specularIntensity * light.getIntensity());
          }
        }
      }
    }
    return new double[] { rawColor.r * 255.0, rawColor.g * 255.0, rawColor.b * 255.0 };
  }
}
