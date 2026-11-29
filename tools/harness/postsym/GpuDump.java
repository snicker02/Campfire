import java.nio.file.*;

import org.jwildfire.create.tina.variation.*;

/** Campfire harness: the CUDA of PostSymmetryGroupWFFunc / ConformalMapWFFunc (getGPUCode) into a directory.   java GpuDump dir */
public class GpuDump {
  public static void main(String[] a) throws Exception {
    Files.write(Paths.get(a[0], "post_symmetry_group_wf.cu"), new PostSymmetryGroupWFFunc().getGPUCode(null).getBytes("UTF-8"));
    Files.write(Paths.get(a[0], "post_conformal_map_wf.cu"), new ConformalMapWFFunc().getGPUCode(null).getBytes("UTF-8"));
  }
}
