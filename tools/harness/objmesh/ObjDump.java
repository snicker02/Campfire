import java.io.*;
import java.util.*;
import org.jwildfire.create.tina.variation.mesh.*;

/** Campfire harness: JWildfire's OBJMeshUtil (with oobjloader) on OBJ files, a line per file and smoothing:
 *  the mesh's vertex and face counts and a hash of every vertex (float bits, UV when it has them) and face. */
public class ObjDump {
  public static void main(String[] a) throws Exception {
    PrintWriter out = new PrintWriter(new FileWriter(a[0]));
    int[][] sub = { { 0, 0 }, { 1, 2 }, { 2, 12 } };
    for (int k = 1; k < a.length; k++) {
      for (int[] s : sub) {
        if (s[0] > 0 && new File(a[k]).length() > 300000) continue;
        String line;
        try {
          SimpleMesh m = OBJMeshUtil.loadAndSmoothMeshFromFile(a[k], s[1], s[0], 0.42, -0.45);
          line = "{\"file\":\"" + new File(a[k]).getName() + "\",\"level\":" + s[0] + ",\"passes\":" + s[1] + "," + summary(m) + "}";
        } catch (Throwable e) {
          line = "{\"file\":\"" + new File(a[k]).getName() + "\",\"level\":" + s[0] + ",\"passes\":" + s[1] + ",\"error\":true}";
        }
        out.println(line);
      }
    }
    out.close();
  }

  static String summary(SimpleMesh m) {
    int h = 17, nv = 0;
    // the vertices the faces use, in face order (SimpleMesh keeps no public vertex count)
    int maxV = -1;
    for (int i = 0; i < m.getFaceCount(); i++) { Face f = m.getFace(i); maxV = Math.max(maxV, Math.max(f.v1, Math.max(f.v2, f.v3))); }
    for (int i = 0; i <= maxV; i++) {
      Vertex v = m.getVertex(i);
      h = 31 * h + Float.floatToIntBits(v.x); h = 31 * h + Float.floatToIntBits(v.y); h = 31 * h + Float.floatToIntBits(v.z);
      if (v instanceof VertexWithUV) { h = 31 * h + Float.floatToIntBits(((VertexWithUV) v).u); h = 31 * h + Float.floatToIntBits(((VertexWithUV) v).v); h = 31 * h + 7; }
      nv++;
    }
    for (int i = 0; i < m.getFaceCount(); i++) { Face f = m.getFace(i); h = 31 * h + f.v1; h = 31 * h + f.v2; h = 31 * h + f.v3; }
    Face f0 = m.getFace(0);
    Vertex v0 = m.getVertex(f0.v1);
    return "\"vertices\":" + nv + ",\"faces\":" + m.getFaceCount() + ",\"hash\":" + h + ",\"v0\":[" + v0.x + "," + v0.y + "," + v0.z + "]";
  }
}
