# Variations not in JWildfire yet

Java sources of variations written for JWildfire by Brad Stefanov (GNU LGPL 2.1 or later, like JWildfire)
that aren't in JWildfire's repository yet. Campfire translates them with `tools/j2js.mjs` into
`engine/variations/extra.js`; `tools/build_extra.sh` checks the translation against these classes compiled
with Campfire's stubs (`tools/jstub`) and writes the test cases `node tests/run.mjs` uses.

| File | Variation |
|---|---|
| AperiodicTilesFunc.java | aperiodic_tiles |
| FriezeGroupsFunc.java | friezeGroups |
| IfsTileFunc.java | ifs_tile (sample tiles from IFStile by Dmitry Mekhontsev, https://ifstile.com) |
| Inversion3DFunc.java | inversion3D |
| Kleinian3DFunc.java | kleinian3D |
| PolyhedralSphereFunc.java | polyhedral_sphere |
| SpaceGroupFunc.java | space_group |

To update one, replace its file here and run `tools/build_extra.sh`. Their GPU versions are in
`tools/gpu_manual/` (rebuilt by `tools/gpu_build.mjs`). Once JWildfire includes a variation, its own
translation (`tools/build_variations.sh`) takes precedence and the file here can go.
