# tools/jwf_more — the JWildfire variations translated with j2js

`engine/variations/morevars.js` holds the JWildfire variations that the older translator (`tools/jwf2js.mjs`) couldn't
handle: the ones built on JWildfire's GLSL-style helper classes (`js.glsl` vec2 / vec3 / mat2 / G: the `cut_*`, `dc_*`,
`glsl_*`, 3D-shape and symmetry variations), the ones that use the Complex class, JWildfire's Marsaglia random
generator, the csk.taprats geometry, BigInteger, java.awt.Color or Colt's Bessel functions, and the ones that failed
the earlier check for reasons fixed since. `tools/j2js.mjs` translates them, and every class is kept only if its
JavaScript gives the same results as the compiled Java on every test case.

## Rebuilding

Needs node, a JDK and a JWildfire checkout (with `src/csk`, `src/org/jwildfire/create/tina/random`,
`src/org/jwildfire/base/mathlib` and `lib/colt-1.2.0.jar`):

```
node tools/jwf_more/build.mjs <JWildfire>/src [workdir]
```

1. `try_all.mjs`: tries j2js on every JWildfire variation Campfire has from no other translation, together with the
   classes it needs (base classes, helper classes of the variation package, imported JWildfire classes; the js.glsl
   helpers when it uses them).
2. Compiles the Java against `tools/jstub` plus `stub/` (image classes, never reached by these variations), from
   copies in which `Math.random()`, a bare `random()` and an unseeded `new Random()` draw from the harness's seeded
   generator (`Tools.harnessRandom`, the same sequence `casecheck.mjs` gives the JavaScript).
3. Runs every class on its default parameters and on seven seeded random changes of them, 60 samples each
   (`CaseRun.java`, one JVM per class, with the JIT's sin / cos / exp / log intrinsics off: they can differ from
   fdlibm in the last bit, which hash-style variations, `fract(sin(x) * 43758.5)`, magnify). Every case sets every
   parameter, as loading a flame does.
4. Compares the JavaScript (`casecheck.mjs`: positions, colour index, hidden flag and direct RGB colour; for the
   pre/post-inverse variations, priority 2 or -2, also `invtransform` on the same inputs and random numbers). A class
   stays only if all of its cases match (1e-9 absolute + 1e-7 relative).
5. Writes `engine/variations/morevars.js` (`MORE_VALIDATED` lists the kept classes; the registry takes only those)
   and `tests/more_java_cases.jsonl.gz` (two cases per class, checked by `node tests/run.mjs`).
6. Dumps JWildfire's GPU code for the kept classes (`workdir/gpu_more.jsonl`), to be appended to the GpuDump the GPU
   build reads: `node tools/gpu_build.mjs gpu.jsonl ...` then translates and validates it like JWildfire's other GPU
   code.

## GPU snippets written here

`make_gpu_sdf.mjs` and `make_gpu_sym.mjs` write `tools/gpu_manual/*.cu` from that GPU dump:

- the 3D signed-distance shapes (box3D, torus3D, cylinder3D, ...): JWildfire's GPU code makes one random try and
  assigns the point, its Java makes up to 50 tries and adds; the snippets are the GPU code with the Java's loop.
- the band and net symmetries (sym_bg1..7, sym_ng1..17): JWildfire's GPU code keeps its affine maps in FARender
  `Mathc` structs and calls FARender's `transfhcf`; the snippets use plain floats. sym_ng13 is written by hand from
  the Java (JWildfire's GPU code for it sets a 7th row of its 6-row table).

`c_symmetry.cu` sets z as the Java does (JWildfire's GPU code adds it).

## Not translated

Variations that need images, 3D meshes, sub-flames, the Java compiler (user code), fonts or files, or JWildfire's
renderer. VARIATIONS.md lists each with its reason.
