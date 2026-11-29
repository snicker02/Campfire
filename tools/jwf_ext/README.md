# JWildfire extensions v1.15

Brad Stefanov's extensions to JWildfire's core (GNU LGPL 2.1 or later, like JWildfire), not in JWildfire's
repository yet: post symmetries (dihedral, wallpaper, frieze, quasiperiodic, hyperbolic, space and polyhedral groups),
Cut / Gap, conformal post-maps, trail mode, relief, contours and the new xform colour types. `tools/build_jwf_ext.sh`
builds Campfire's version from these files and checks it against them.

| Directory | Contents | In Campfire |
|---|---|---|
| `src/` | the geometry: PostSymmetryType, HyperbolicView, ConformalMapType, RandomCopySymmetry, Symmetry3D, WallpaperSymmetry, FriezeSymmetry, QuasiSymmetry, HyperbolicSymmetry, SpaceGroupSymmetry, SpaceGroupData, PolyhedralSymmetry, SymmetryCut, ConformalMap, and the GPU forms PostSymmetryGroupWFFunc and ConformalMapWFFunc | translated by `tools/j2js.mjs` into `engine/variations/postsym_gen.js` |
| `src_render/` | DefaultRenderIterationState (its projectors and TrailPlotter), ColorType, TransformationPatternColorStep, TrailMode, ContourMode, ContourLineColor, DensityHeightMap, ReliefShader, ContourRenderer | ported by hand: `engine/postsym.js`, `engine/iterator.js`, `engine/trail.js`, `engine/colortypes.js`, `engine/relief.js` |
| `stub/` | the parts of JWildfire's Flame (with its defaults) and AbstractRandomGenerator the geometry reads | translated with `src/` |
| `gpu/` | the CUDA of the GPU forms (getGPUCode), dumped by the build | `tools/gpu_manual/post_symmetry_group_wf.cu` and `post_conformal_map_wf.cu` (written by `make_gpu_manual.mjs` with parameter sets from configure()), then `tools/gpu_build.mjs` |

The checks (`tools/harness/postsym`, `trail`, `colortypes`, `relief`) run the compiled Java and Campfire's code on the same
inputs and random numbers. The random symmetry generators (SymmetryGroupRandomGenerators,
WallpaperRandomSymmetryGenerator) are ported in `engine/randgen/symmetrygroups.js`; the editor's grouping
(PostSymmetryFamily) and controls (FlameControlsDelegate) in `ui/extpanels.js`; the file attributes
(AbstractFlameReader / Writer) in `engine/flamexml.js`.

To update: replace the files here with the new versions and run `tools/build_jwf_ext.sh`, then `tools/gpu_build.mjs`.
The src files keep JWildfire's CRLF line endings.
