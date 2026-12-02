#!/bin/bash
# Compiles JWildfire's solid-rendering classes (normals, ambient occlusion, shadows, light view, materials, post DOF)
# with the stubs here and tools/jwf_more's, plus SolidRun.java.   JWF=<JWildfire src> JM=<jwf_more build dir> OUT=<dir>
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
T="$JWF/org/jwildfire/create/tina"
mkdir -p "$OUT/cls" "$OUT/src"
# two JWildfire methods the harness never calls need what the stubs leave out: MaterialSettings.isEqual
# (Tools.stringEquals) and PostDOFBuffer.renderToImage(SimpleHDRImage)
sed 's/Tools.stringEquals(reflMapFilename, pSrc.reflMapFilename)/java.util.Objects.equals(reflMapFilename, pSrc.reflMapFilename)/' "$T/base/solidrender/MaterialSettings.java" > "$OUT/src/MaterialSettings.java"
sed 's/pHDRImage.setRGB(i, j, rBuf\[i\]\[j\], gBuf\[i\]\[j\], bBuf\[i\]\[j\]);//' "$T/render/postdof/PostDOFBuffer.java" > "$OUT/src/PostDOFBuffer.java"
javac -nowarn -encoding UTF-8 -proc:none -d "$OUT/cls" -cp "$JM/stub:$JM/cls" \
  $(find "$HERE/stub" -name "*.java") \
  $(ls "$T"/render/filter/*FilterKernel.java | grep -v Visualisation) "$T/render/filter/FilterKernelType.java" "$T/render/FilterHolder.java" "$T/render/FilterIndicator.java" \
  "$T/base/XYZProjectedPoint.java" "$T/render/image/AbstractImageRenderThread.java" "$T/base/raster/RasterPoint.java" "$T/render/PlotSample.java" \
  $(ls "$T"/base/solidrender/*.java | grep -v MaterialSettings) "$OUT/src/MaterialSettings.java" "$T/base/raster/NormalsCalculator.java" "$T/render/LightViewCalculator.java" \
  "$T/render/postdof/PostDOFCalculator.java" "$T/render/postdof/PostDOFSample.java" "$T/render/postdof/PostDOFFilteredSample.java" "$OUT/src/PostDOFBuffer.java" \
  "$JWF/org/jwildfire/base/mathlib/VecMathLib.java" "$JWF/org/jwildfire/base/mathlib/GfxMathLib.java" "$JWF/org/jwildfire/create/tina/random/MarsagliaRandomGenerator.java" \
  $( [ -f "$HERE/SolidRun.java" ] && echo "$HERE/SolidRun.java" )
