package org.jwildfire.create.tina.variation.mesh;

import java.util.ArrayList;

import org.jwildfire.create.tina.variation.RessourceManager;

/**
 * Campfire's OBJMeshUtil: JWildfire's, with the OBJ file read from text instead of the disk. JWildfire parses OBJ
 * files with oobjloader (com.owens.oobjloader Parse + Build); the part of it the mesh variations use is written out
 * here: each line trimmed, comments (#) and blank lines skipped, "vt" texture coordinates (the first two numbers),
 * "vn" normals (ignored), "v" vertices (the first three numbers, missing ones 0), "f" faces as v, v/t, v//n or
 * v/t/n tuples with 1-based indices (a negative one gets the count added, then 1 taken off, as oobjloader does: -1
 * is the second-to-last; a face naming a vertex that isn't there is thrown away); numbers as Java's Float.parseFloat
 * and Integer.parseInt read them, so a malformed line throws as it does there. tools/harness/objmesh checks the meshes
 * against JWildfire's own OBJMeshUtil with oobjloader. The text comes from RessourceManager: an OBJ file the user
 * loaded (by its file name) or a primitive that ships with JWildfire (getBundledText).
 */
public class OBJMeshUtil {
  public static SimpleMesh createDfltMesh() {
    SimpleMesh mesh = new SimpleMesh();
    int v0 = mesh.addVertex(-1.0, -1.0, 1.0);
    int v1 = mesh.addVertex(1.0, -1.0, 1.0);
    int v2 = mesh.addVertex(1.0, 1.0, 1.0);
    int v3 = mesh.addVertex(-1.0, 1.0, 1.0);
    int v4 = mesh.addVertex(-1.0, -1.0, -1.0);
    int v5 = mesh.addVertex(1.0, -1.0, -1.0);
    int v6 = mesh.addVertex(1.0, 1.0, -1.0);
    int v7 = mesh.addVertex(-1.0, 1.0, -1.0);
    mesh.addFace(v0, v1, v2, v3);
    mesh.addFace(v1, v5, v6, v2);
    mesh.addFace(v5, v6, v7, v4);
    mesh.addFace(v4, v7, v3, v0);
    mesh.addFace(v3, v2, v6, v7);
    mesh.addFace(v0, v1, v5, v4);
    return mesh;
  }

  /** An OBJ file the user loaded, by its file name (JWildfire: a path on the disk). */
  public static SimpleMesh loadAndSmoothMeshFromFile(String pFilename, int subdiv_smooth_passes, int subdiv_level, double subdiv_smooth_lambda, double subdiv_smooth_mu) throws Exception {
    return loadAndSmoothMeshFromText(RessourceManager.getObjText(pFilename), subdiv_smooth_passes, subdiv_level, subdiv_smooth_lambda, subdiv_smooth_mu);
  }

  /** A primitive that ships with JWildfire (org/jwildfire/create/tina/variation/mesh/NAME.obj). */
  public static SimpleMesh loadAndSmoothMeshFromBundled(String pName, int subdiv_smooth_passes, int subdiv_level, double subdiv_smooth_lambda, double subdiv_smooth_mu) throws Exception {
    return loadAndSmoothMeshFromText(RessourceManager.getBundledText("org/jwildfire/create/tina/variation/mesh/" + pName + ".obj"), subdiv_smooth_passes, subdiv_level, subdiv_smooth_lambda, subdiv_smooth_mu);
  }

  private static boolean isWhite(char c) {
    return c == ' ' || c == '\n' || c == '\t';
  }

  // StringUtils.parseFloatList: up to n numbers separated by blanks, from position start
  private static float[] parseFloats(int n, String s, int start) {
    float[] res = new float[n];
    int cnt = 0;
    int len = s.length();
    int i = start;
    while (i < len) {
      while (i < len && isWhite(s.charAt(i))) i++;
      if (i >= len) break;
      int j = i;
      while (j < len && !isWhite(s.charAt(j))) j++;
      res[cnt++] = Float.parseFloat(s.substring(i, j));
      if (cnt >= n) break;
      i = j;
    }
    return res;
  }

  // StringUtils.parseWhitespaceList + parseVerticeNTuple: v, t and n per face vertex, MIN_VALUE where missing
  private static int[] parseFaceTuples(String s) {
    ArrayList vals = new ArrayList();
    int len = s.length();
    int i = 0;
    while (i < len) {
      while (i < len && isWhite(s.charAt(i))) i++;
      if (i >= len) break;
      int j = i;
      while (j < len && !isWhite(s.charAt(j))) j++;
      String tuple = s.substring(i, j);
      int cnt = 0;
      int p = 0;
      while (true) {
        int q = tuple.indexOf('/', p);
        String part = q < 0 ? tuple.substring(p) : tuple.substring(p, q);
        if (part.trim().equals("")) vals.add(new Integer(Integer.MIN_VALUE));
        else vals.add(new Integer(Integer.parseInt(part)));
        cnt++;
        if (q < 0) break;
        p = q + 1;
      }
      while (cnt < 3) {
        vals.add(new Integer(Integer.MIN_VALUE));
        cnt++;
      }
      i = j;
    }
    int[] res = new int[vals.size()];
    for (int k = 0; k < res.length; k++) res[k] = ((Integer) vals.get(k)).intValue();
    return res;
  }

  // Build.addFace: an index, 1-based; a negative one has the count added first (so -1 is the second-to-last, as
  // oobjloader reads it); -1 when out of range or missing
  private static int vertexIndex(int idx, int count) {
    if (idx == Integer.MIN_VALUE) return -1;
    if (idx < 0) idx += count;
    idx -= 1;
    return idx >= 0 && idx < count ? idx : -1;
  }

  public static SimpleMesh loadAndSmoothMeshFromText(String pText, int subdiv_smooth_passes, int subdiv_level, double subdiv_smooth_lambda, double subdiv_smooth_mu) throws Exception {
    ArrayList vx = new ArrayList();
    ArrayList vt = new ArrayList();
    ArrayList faces = new ArrayList();
    int vn = 0;
    int len = pText.length();
    int pos = 0;
    while (pos < len) {
      int e = pos;
      while (e < len && pText.charAt(e) != '\n' && pText.charAt(e) != '\r') e++;
      String line = pText.substring(pos, e).trim();
      pos = e + 1;
      if (e < len && pText.charAt(e) == '\r' && pos < len && pText.charAt(pos) == '\n') pos++;
      if (line.length() == 0 || line.startsWith("#")) continue;
      if (line.startsWith("vt")) {
        vt.add(parseFloats(2, line, 2));
      } else if (line.startsWith("vn")) {
        parseFloats(3, line, 2);
        vn++;
      } else if (line.startsWith("v")) {
        vx.add(parseFloats(3, line, 1));
      } else if (line.startsWith("f")) {
        int[] t = parseFaceTuples(line.substring(1).trim());
        int n = t.length / 3;
        int[] fv = new int[n * 2];
        boolean ok = true;
        for (int k = 0; k < n; k++) {
          fv[k * 2] = vertexIndex(t[k * 3], vx.size());
          fv[k * 2 + 1] = vertexIndex(t[k * 3 + 1], vt.size());
          // a vertex index out of range: oobjloader throws the face away
          if (fv[k * 2] < 0) ok = false;
        }
        if (ok) faces.add(fv);
      }
    }

    SimpleMesh mesh = new SimpleMesh();
    for (int fi = 0; fi < faces.size(); fi++) {
      int[] fv = (int[]) faces.get(fi);
      int n = fv.length / 2;
      if (n != 3 && n != 4) continue;
      boolean uv = true;
      for (int k = 0; k < n; k++) {
        if (fv[k * 2 + 1] < 0) uv = false;
      }
      int[] idx = new int[n];
      for (int k = 0; k < n; k++) {
        float[] p = (float[]) vx.get(fv[k * 2]);
        if (uv) {
          float[] t = (float[]) vt.get(fv[k * 2 + 1]);
          idx[k] = mesh.addVertex(p[0], p[1], p[2], t[0], t[1]);
        } else {
          idx[k] = mesh.addVertex(p[0], p[1], p[2]);
        }
      }
      if (n == 3) {
        mesh.addFace(idx[0], idx[1], idx[2]);
      } else {
        mesh.addFace(idx[0], idx[1], idx[2]);
        mesh.addFace(idx[0], idx[2], idx[3]);
      }
    }
    if (subdiv_level > 0) {
      for (int i = 0; i < subdiv_level; i++) {
        mesh = mesh.interpolate();
        mesh.taubinSmooth(subdiv_smooth_passes, subdiv_smooth_lambda, subdiv_smooth_mu);
      }
    } else {
      mesh.distributeFaces();
    }
    return mesh;
  }

  public static String getMeshname(String prefix, int subdiv_level, int subdiv_smooth_passes, double subdiv_smooth_lambda, double subdiv_smooth_mu) {
    String res = prefix + "#" + subdiv_level;
    if (subdiv_level > 0) {
      res += "#" + subdiv_smooth_passes;
      if (subdiv_smooth_passes > 0) {
        res += "#" + subdiv_smooth_lambda + "#" + subdiv_smooth_mu;
      }
    }
    return res;
  }
}
