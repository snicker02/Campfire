# Campfire

A browser flame fractal editor and renderer that reads and writes JWildfire `.flame` files.
The renderer pipeline and the variations are ported from [JWildfire](https://github.com/thargor6/JWildfire)
(Andreas Maschke and contributors). No dependencies, no build step: open `index.html` from any static server.

**Version 0.7.2**

Campfire is an independent project and is not affiliated with or endorsed by the JWildfire project.

## What it does

- **Render**: progressive chaos-game renderer running in Web Workers. Uses JWildfire's transform pipeline (pre / normal / post variations, post affine, final transforms, xaos tables, colour symmetry, opacity), view projection (2D rotate, 3D pitch / yaw / bank / perspective), post symmetry, log-density tone mapping, gamma threshold, vibrancy, white level, saturation and spatial filter kernels.
- **CPU or GPU**: a Device switch in the Render panel picks the CPU renderer (Web Workers) or the GPU renderer (WebGL2) for both the preview and the final PNG. The GPU renderer runs 819 of the variations (see *GPU* below); a flame that uses any of the others is rendered on the CPU and the status bar shows **CPU (fallback)** with the reason.
- **977 variations** from JWildfire, of its 1027 (see [VARIATIONS.md](VARIATIONS.md) for all of them, with CPU / GPU support and why the missing ones are missing). Each one is a mechanical translation of its Java source, and only variations whose output matched the compiled Java code on the same inputs are included (see *Variations* below).
- **7 more** written for JWildfire that aren't in its repository yet: aperiodic_tiles, friezeGroups, ifs_tile, inversion3D, kleinian3D, polyhedral_sphere and space_group (see *Not in JWildfire yet* below). All but polyhedral_sphere also run on the GPU.
- **Symmetry, conformal maps and effects** from Brad Stefanov's JWildfire extensions v1.15 (see *JWildfire extensions v1.15* below): dihedral symmetry, the 17 wallpaper groups, the 7 frieze groups, quasiperiodic tilings (5-, 8-, 10- and 12-fold), hyperbolic {p, q} tilings (Poincaré disk, half-plane and band, with Möbius pan), the 230 space groups and the 7 polyhedral groups, with Cut / Gap and random symmetry generators (Symmetry tab); Droste, log, exp, Möbius and inversion maps of the whole picture (Conformal tab); trail mode, relief shading and contour lines with SVG export (Effects tab); and 15 new xform colour types.
- **Files**: opens JWildfire (`<flame>` and multi-layer `<jwf-flame>`), Apophysis and flam3 files, including several flames in one file. Saves `.flame` files JWildfire can open. Variations this build does not support yet are kept in the file when you save, but are not rendered.
- **Edit**: transforms list, weight / colour / symmetry / opacity / colour type, numeric affine and post affine, a draggable triangle editor (corners, move / rotate / scale), variations with parameters and pre / normal / post placement, xaos matrix, camera, colouring, filter, post symmetry, conformal map and effects, palette presets, random palettes, shift / hue / saturation / lightness, `.map` / `.ugr` gradient import.
- **Random batch**: JWildfire's own random flame generators (51 of them, from Black&White and Brokat to Galaxies, Julians, Tile Ball and Xenomorph) with its Symmetry and Gradient generator choices and batch quality, in the Flame panel. A batch renders as thumbnails; click one to load it (see *Random batch* below).
- **Explore**: random flame generator (Classic, Symmetric, Spiral, Blur-lit, Exotic), plus JWildfire's script-based random generator with 119 of its built-in scripts (see *JWildfire scripts* below), Nudge / Mutate, the 33 JWildfire example flames, undo / redo, and the last flame is restored on reload.
- **Shelf**: the ⇄ Shelf button in the top bar puts the current image on the shared shelf of snicker02.github.io apps, or sends it straight to one of them (Catoptron, Databender, Entoptica, Painterly, ...). It takes the last finished PNG render if the flame hasn't changed since, otherwise the preview.
- **Output**: PNG render at any size and quality with progress and ETA (transparent background supported).

## Controls

| | Desktop | Touch |
|---|---|---|
| Pan | drag empty space | one-finger drag, or two fingers |
| Zoom | mouse wheel | pinch |
| Triangles | **T** or the Triangles button | double-tap |
| Edit a triangle | drag a corner, or drag inside (Move / Rotate / Scale mode) | same |
| Start from scratch | ✦ New button (undo brings the old flame back) | same |
| Random flame | **R** | 🎲 button |
| Fit view | **F** | Fit button |
| Image size / shape | Render panel: Final image Size or Preset (16:9, 16:10, 4:3, 3:2, 1:1, 4:5, 9:16, 21:9, large to small), or the Camera panel's Aspect size: one size, the flame's, which the viewer takes and the PNG is rendered at; new flames start at 1920×1080 | same |
| Add a variation | Variations panel: the Add box; on a desktop the list opens large over the image, in columns (type to filter, arrows, Enter or click adds, Esc closes) | tap the Add box: a full-screen list with a search field at the top (the keyboard only when you tap it); tap a name to add it |
| Replace a variation | click its name on its card in the Variations panel: the same list opens (*Replace … with…*); the new variation takes the old one's place, amount and pre / normal / post, with its own parameters at their defaults | tap its name: the full-screen list, same thing |
| Undo / redo | Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) | ↶ ↷ |
| Open / save | Ctrl+O / Ctrl+S, or drop a `.flame` / `.map` / `.ugr` file on the page | buttons |

On wide screens (1200 px and up) the panels split into two bars beside the image: Transforms, Variations, Xaos and Palette on the right, everything else on the left. Narrower windows have one panel on the right; on phones the view stays docked and the panels become tabs underneath it. New transforms (and new flames) start with linear3D, which is linear that also keeps z.

## Files

```
index.html, main.js, css/app.css
engine/
  flame.js          data model (Flame / Layer / XForm, as in JWildfire)
  flamexml.js       .flame reader / writer, .map / .ugr gradients
  iterator.js       chaos game: XForm.transformPoint, xaos tables, view projection, plotting
  postsym.js        the v1.15 post-processing chain: cut -> post symmetry -> conformal map (JWildfire extensions)
  trail.js          trail mode (TrailPlotter)
  colortypes.js     the v1.15 colour types (ColorType.diffuse, TransformationPatternColorStep)
  relief.js         relief shading, contour lines and their SVG (DensityHeightMap, ReliefShader, ContourRenderer)
  tonemap.js        LogScaleCalculator + LogDensityFilter + GammaCorrectionFilter
  filters.js        spatial filter kernels
  renderer.js       worker pool, histogram merge, progress
  render-worker.js  worker loop
  random.js         random flames, mutations, random gradients, view fitting
  randgen/
    generated.js    GENERATED: JWildfire's random flame / symmetry / gradient generators translated to JS (LGPL 2.1)
    randgen_runtime.js  the sampler (coverage test), generator state, random variation picks, HSL and gradient curves
    batch.js        pick generators by name and make samples; batch-worker.js runs it off the main thread
    list.js         GENERATED: the generators that run here
    symmetrygroups.js  the v1.15 random symmetry generators (wallpaper, frieze, dihedral, quasiperiodic, hyperbolic, space, polyhedral)
    vartypes.js     GENERATED: each variation's JWildfire type set and evaluation cost (for random picks)
  scripts/
    list.js         GENERATED: the scripts that run (loaded up front)
    generated.js    GENERATED: JWildfire's random-flame scripts translated to JS (LGPL 2.1), loaded on demand
    scriptapi.js    the JWildfire API the scripts use, on top of Campfire's flame model
    runscript.js    the RunRandomScript generator (base flame, run, retry)
  gpu/
    gpurenderer.js  WebGL2 renderer (same interface as renderer.js)
    glslgen.js      builds the iterate shader for a flame, packs its numbers into a texture, plot shaders
    gpuvars.js      GENERATED: JWildfire's GPU variation code translated to GLSL (LGPL 2.1)
    gputables.js    tables some GPU variations read (numbers their CPU instance computes from the parameters)
    prelude.js      GLSL helpers with C semantics
    complexlib.js   GENERATED: the FARender kernel's Complex_* functions in GLSL (LGPL 2.1)
  variations/
    varbase.js      Java semantics for translated code (MathLib, XYZPoint, VariationFunc, ...)
    generated.js    GENERATED: translated JWildfire variations (LGPL 2.1)
    javalib.js      Java classes the variations use: Complex (from JWildfire, LGPL 2.1), java.util.Random, lists / maps / sets
    registry.js     name -> variation lookup
    plots.js        the formula plot variations (parplot2d_wf, yplot2d_wf, ...), ported by hand (LGPL 2.1)
    formula.js      compiles their formulas (Java expressions) to JS with Java's int arithmetic
    plotpresets.js  GENERATED: their formula presets (LGPL 2.1)
    extra.js        GENERATED: variations written for JWildfire, not in its repository yet (tools/jwf_extra, LGPL 2.1)
    morevars.js     GENERATED: 239 JWildfire variations translated by tools/j2js.mjs, with the js.glsl helpers (tools/jwf_more, LGPL 2.1)
    postsym_gen.js  GENERATED: the v1.15 symmetry groups, Cut and conformal maps and their GPU forms (tools/jwf_ext, LGPL 2.1)
    j2jsrt.js       the Java runtime extra.js and morevars.js use (int / long arithmetic, strings, regex, collections, Random, gzip, ...)
    jwfnames.js     all JWildfire variation names and legacy aliases
ui/                 widgets, phone tabs, triangle / camera overlay; extpanels.js: the Symmetry, Conformal and Effects panels
examples/           JWildfire's example flames
tools/              Java -> JS translator and validation harness
tests/run.mjs       Node test suite (node tests/run.mjs)
```

## Variations

`engine/variations/generated.js` is produced by `tools/build_variations.sh`:

1. picks JWildfire `*Func.java` files whose imports the runtime supports (776 of 1027);
2. translates them to JS with `tools/jwf2js.mjs`. The translator handles Java integer division, `(int)` casts, `int` multiplication overflow, `float` rounding, arrays, field access, inner classes (static or not, with several constructors), overloaded methods and abstract base classes (755 translate). `engine/variations/javalib.js` supplies the Java classes the variations use: the three complex-number classes variations import (JWildfire's `Complex`, `hehl.gl.Complex` and JEP's `Complex`), Colt's `longFactorial`, `java.util.Random` (the exact Java sequence), the `java.util` lists, maps, sets, `Arrays` and `Collections`, and `FastMath`;
3. compiles the original Java against small stubs (`tools/jstub`) and runs Java and JS on the same 40 inputs and random sequence. Anything that differs is dropped (736 pass, 10 differ: see `tests/variation_fail.json`);
4. drops the "pre/post inverse" variations the renderer can't run yet, leaving 732.

Regenerate with:

```
JWF=/path/to/JWildfire/src/org/jwildfire/create/tina/variation JWF_LIB=/path/to/JWildfire/lib tools/build_variations.sh
```

`JWF_LIB` is optional: with it, klein_group (JEP's `Complex`) and polylogarithm (Colt) are checked against the real jars from JWildfire's `lib` folder; without it they are left out.

**Formula plots.** parplot2d_wf, yplot2d_wf, yplot3d_wf, polarplot2d_wf, polarplot3d_wf and isosfplot3d_wf live in JWildfire's `variation/plot` package and draw a user formula (a Java expression that JWildfire compiles with janino) over a range. Campfire ports them by hand (`engine/variations/plots.js`) and compiles the formulas itself (`engine/variations/formula.js`, keeping Java's int arithmetic, so `1/2` is 0 as in JWildfire). The formulas are saved in the .flame file the way JWildfire saves them (hex-encoded `…_xformula` / `…_formula` attributes), and the Variations panel has a text box for each. Setting `preset_id` loads one of JWildfire's presets; editing a formula or range clears it to −1, as in JWildfire. Colour maps and displacement maps (image files) aren't supported: colour mode 0 leaves the colour as it is, as JWildfire does without a map. `tools/build_plots.sh` turns JWildfire's preset files into `plotpresets.js` using JWildfire's own preset parser, checks every preset formula against janino (238 / 238 match), and runs JWildfire's Java classes on 166 fixed cases that `node tests/run.mjs` compares the JS against (all match):

```
JWF_SRC=/path/to/JWildfire/src JWF_LIB=/path/to/JWildfire/lib tools/build_plots.sh
```

**Not in JWildfire yet.** aperiodic_tiles, friezeGroups, ifs_tile, inversion3D, kleinian3D, polyhedral_sphere and space_group were written for JWildfire by Brad Stefanov and handed to its maintainer, but aren't in JWildfire's repository yet. Their Java sources are in `tools/jwf_extra/`. They're bigger than most variations (ifs_tile is 4,500 lines with its own parser for IFStile's `.aifs` files, a gzipped library of IFStile's sample tiles and a tile search; aperiodic_tiles builds hat, spectre, Penrose and de Bruijn multigrid patches), so they're translated by `tools/j2js.mjs`, a second translator that parses the Java into a syntax tree and types every expression. That keeps Java's semantics where JavaScript differs: `int` arithmetic wraps at 32 bits, `long` is exact 64-bit (BigInt), `char` is a number, integer division by zero throws, `String + x` formats as Java does, and strings, regular expressions, collections, `java.util.Random`, Base64 and gzip behave as in Java (`engine/variations/j2jsrt.js`). Anything it doesn't know is an error rather than a guess. `tools/build_extra.sh` compiles the Java against the stubs and compares both on 706 parameter sets: every mode, colouring and shape of each variation, all 50 ifs_tile presets, and ifs_tile's spec resource (IFStile tile lines). All match. The 693 fast ones are in `tests/extra_java_cases.jsonl.gz` for `node tests/run.mjs`. inversion3D, kleinian3D and ifs_tile show only the parameters that apply to their settings (JWildfire's dynamic parameter expansion): the Variations panel follows them, and files hold the shown ones, as JWildfire writes them. ifs_tile's spec (an IFStile name, a pasted `.aifs` file or IFStile flames, used with preset 0) has a text box in the Variations panel and is saved in the .flame file as JWildfire saves it. When JWildfire includes one of them, its regular translation takes over.

```
tools/build_extra.sh
```

**The js.glsl variations and the rest.** 239 more of JWildfire's variations are translated by `tools/j2js.mjs` into `engine/variations/morevars.js`: the ones built on JWildfire's GLSL-style helper classes (`js.glsl` vec2 / vec3 / mat2 / G: the `cut_*`, `dc_*` and `glsl_*` families, the 3D shapes such as box3D and torus3D, the band and net symmetries sym_bg / sym_ng, the crops), and others that use the Complex class, JWildfire's Marsaglia random generator, the csk.taprats geometry (curliecue, mandala, sunflower, ...), BigInteger (rhodonea, maurer_lines), `java.awt.Color` or Colt's Bessel J1 (waves2b), plus the ten that `jwf2js.mjs` translated differently from the Java (arctruchet, maurer_rose, tess_shape, ...) and camouflage. The helper classes and every JWildfire class a variation uses are translated with it. `tools/jwf_more/build.mjs` compiles the same Java and runs every class on its defaults and seven seeded random parameter changes, 60 samples each; a class is kept only if every case matches, positions, colour, hidden flag and direct RGB colour (every class that runs in the Java does). Variations that call `Math.random()` or an unseeded `new Random()` are checked by compiling the Java with a seeded generator the JS check also uses, and the JIT's sin / cos intrinsics are turned off for the Java run (they can differ from fdlibm in the last bit, which `fract(sin(x) * 43758.5)` hashes magnify). The `dc_*` variations read the layer's gradient when their `Gradient` option is 1, as in JWildfire. Two cases per class are in `tests/more_java_cases.jsonl.gz` for `node tests/run.mjs`. See `tools/jwf_more/README.md`.

```
node tools/jwf_more/build.mjs /path/to/JWildfire/src
```

## JWildfire extensions v1.15

Brad Stefanov's extensions to JWildfire's core (not in JWildfire's repository yet): new post symmetries, Cut / Gap, conformal post-maps, trail mode, relief, contours and colour types. Campfire has all of them, in three new tabs (Symmetry, Conformal, Effects) and the transform's Color mode, and reads and writes their `.flame` attributes as the extended JWildfire does (only those of the flame's symmetry kind, as its writer).

- **Post symmetry** (Symmetry tab): the type box lists families, the box under it the groups of the family, with JWildfire's labels. Dihedral D<sub>n</sub>; the 17 wallpaper groups (Cell size, Rotation, Aspect and Lattice angle where the lattice is free); the 7 frieze groups; quasiperiodic tilings with 5-, 8-, 10- and 12-fold symmetry (de Bruijn multigrid, with Phason shift); hyperbolic {p, q} tilings with rotations or also mirrors, shown in the Poincaré disk, the half-plane or the band, with a Möbius Pan; the 230 crystallographic space groups (Layers, c / a) and the 7 polyhedral groups (Tilt) for 3D flames. Every point goes to random copies that can land in the view, and the counts are weighted so each copy has the flame's own brightness, as JWildfire's LogScaleCalculator does. **Cut** cuts the flame to one fundamental region before copying (with Cut angle, Cut offset and Gap), so copies meet edge to edge. **Random** applies one of the eight new random symmetry generators to the flame; they are also in the Random batch's Symmetry list.
- **Conformal map** (Conformal tab): Droste / Escher's Print Gallery spiral (Twist, Ratio, Inner radius, Zoom, Cut to annulus), log z, exp z, a Möbius map (Pole) and inversion, applied to the whole picture after the post symmetry, with Even brightness.
- **Trail mode** (Effects tab): lines between the points of the chaos game, drawn as random points along them: lines, curves, arcs, chords, rays, ribbons and motion (along the xform's own path), with Samples, Max length, Tail and Fade. Several points are plotted per iteration and the brightness is kept.
- **Relief** and **contours** (Effects tab): the flame's density as a height map, lit from a direction (depth, softness, light, highlights, tint), or traced as lines of equal density (lines only or over the flame, gradient / black / white lines, paper). **Export SVG…** renders at the final size and quality and saves the contour lines as SVG, one Inkscape layer per level, for pen plotters and cutters. Both work on the density after tone mapping, so they apply to CPU and GPU renders, and editing them only re-tones the image.
- **Colour types**: diffusion variants that carry the colour from point to point (mirror, opposite, circular, lighten, darken, pingpong, contrast, geometric, quadratic; Color = target, Speed = how much of the old colour is kept) and patterns that lay the gradient out in space (radial, angular, spiral, checker, mosaic, voronoi; Color = phase, Speed = frequency). On the CPU and the GPU.

How it's made and checked:

- The geometry (the symmetry groups, SymmetryCut, ConformalMap and the GPU forms PostSymmetryGroupWFFunc / ConformalMapWFFunc: 16 Java files, 5,900 lines) is translated by `tools/j2js.mjs`, which now handles enums, interfaces, generics, inner classes and `String.format`, into `engine/variations/postsym_gen.js`. The projectors of JWildfire's DefaultRenderIterationState (the chain cut → symmetry → conformal map), TrailPlotter, the colour types, DensityHeightMap, ReliefShader and ContourRenderer are ported by hand.
- `tools/build_jwf_ext.sh` compiles the Java sources (`tools/jwf_ext/`) against small stubs and compares Campfire's ports with them: the whole chain on 307 random cases (every symmetry type with random settings, with and without Cut, every conformal map alone and after symmetries, zoomed, rolled and 3D cameras; 18,420 input points, every plotted copy and the brightness weights match), the GPU forms' configure() and transform() (259 configurations), trail mode (all 7 modes, 28,000 steps, 149,675 plotted points), the colour types (62,000 cases: all exact except that Java's and V8's `Math.pow` differ in the last bit for 421 of them; those come out exactly with that ulp) and relief / contours (40 rasters: the height maps, shaded pixels and SVG text are identical). A smaller sample of all of it is in `tests/ext_java_cases.json.gz` for `node tests/run.mjs`.
- On the GPU, dihedral, wallpaper, frieze, hyperbolic and polyhedral symmetry (with Cut and Gap) and the conformal maps run as the GPU forms of the extensions (whose CUDA is translated and checked like every other GPU variation, on 54 and 10 parameter sets). JWildfire adds them in a final transform with one copy per sample; Campfire runs them in the plot shader, one instance per copy, so a sample is plotted as often as on the CPU and the GPU image is as dense. CPU and GPU renders of the same flame correlate at 0.97 to 1.0. Quasiperiodic and space groups, Cut with point or axis symmetry, and trail mode render on the CPU, as they do in JWildfire.

```
tools/build_jwf_ext.sh                              # translate, check against the Java, write the GPU snippets and the test sample
node tools/gpu_build.mjs gpu.jsonl auto.jsonl        # then put the snippets on the GPU
```

## GPU

The GPU renderer runs every walker of the chaos game in parallel in a WebGL2 fragment shader (65,536 walkers for the preview, 262,144 for final renders), one iteration per pass, then draws each walker's point into a 32-bit float raster with additive blending. The raster has the same layout as the CPU histogram and goes through the same tone mapping, so CPU and GPU images match. Iteration uses 32-bit floats (the CPU uses 64-bit), so very deep zooms can look softer on the GPU.

It needs WebGL2 with `EXT_color_buffer_float` and `EXT_float_blend` (all current desktop browsers and most phones). If those are missing, the GPU option is disabled.

`engine/gpu/gpuvars.js` is produced by `tools/gpu_build.mjs` from the CUDA-style GPU code JWildfire itself ships for its variations:

1. `tools/cuda2glsl.mjs` translates each snippet to GLSL ES 3.00 (a small typed compiler that adds the int / float conversions GLSL needs; 689 of the 799 snippets translate; it also knows the kernel's `Mat2` / `Mat3` matrix structs, as GLSL matrices). Snippets that use the FARender kernel's `Complex` struct and `Complex_*` functions get those too: `tools/gpu_complex.cu` holds the functions from JWildfire's kernel template, the same compiler turns them into GLSL (`engine/gpu/complexlib.js`), and every shader's prelude includes them;
2. every translated variation runs in headless Chrome on the same inputs and random numbers as its validated JS version. Variations that use randomness in a different order are compared by output distribution (Kolmogorov–Smirnov test) instead, and have to match for three independent random sequences. Each variation gets its own fixed random numbers (default parameters included), so a build gives the same result every time. Values within the float tolerance count as equal in the test, so a variation with a few discrete outcomes (julian2's branches) isn't failed by rounding;
3. 623 match and are kept (julia3D's is patched in `gpu_build.mjs`, because JWildfire's GPU version scales z differently from its Java version). The rest are listed in `tests/gpu_fail.json`.

**Direct colour** (the `dc_*` variations): a point coloured by a variation (`__useRgb`, `__colorR/G/B`) carries its colour in the walker's colour value, packed as JWildfire's 0..255 integers (−1 − (R·65536 + G·256 + B), exact in a 32-bit float), and skips the gradient step as on the CPU; the plot shader adds it to the raster as the CPU does. Their *nearest gradient colour* mode reads the gradient in the iterate shader. The check compares each point's direct colour too, and runs each dc variation in all three colour modes (Gradient 0, 1, 2) and with scale_z / offset_z / reset_z. JWildfire's GPU code for the dc variations keeps z at 0.5 instead of the colour's grey value, and the ones that use DC_BaseFunc's transform draw their point from [−1, 1) instead of the Java's [−0.5, 0.5); `gpu_build.mjs` patches both. Where a colour comes from a hash of the position (dc_truchet's tiles, dc_gabornoise), the GPU's 32-bit floats give the same look with a different layout than the CPU.

Campfire also runs 52 variations on the GPU that have no GPU code in JWildfire. `tools/java2gpu.mjs` turns the Java `transform()` / `init()` of simple variations (no helper methods, arrays, objects or state kept between iterations) into the same C-style GPU code, which then goes through the same translation and the same check against the CPU version. VARIATIONS.md marks them "generated by Campfire".

Some variations remember something from one iteration to the next. dc_dmodulus, for example, builds each colour from the colour it produced last time. Each GPU walker has three floats for this (`__st0`..`__st2` in a snippet, kept in the plot texture's spare channels, which ping-pong like the walker state). A snippet that uses them lists their starting values, and a layer can use three in total. dc_dmodulus is one of the hand-written snippets below. Its single steps are checked like any other variation, and a CPU/GPU render comparison checks the colours across iterations (`tests/gpu_compare.html` now also compares colour balance, not just brightness).

**Hand-written snippets.** 106 variations have a GPU version written for Campfire from their Java code, in JWildfire's GPU C dialect: one file per variation in `tools/gpu_manual/` (`// state: ...` lists starting values for `__st0`..`__st2`, `// helpers` starts helper functions, `// zextra: ...` adds a statement when the flame keeps z, `// inverse` starts the inverse part of a pre/post-inverse variation, and `__amount` is the variation's amount for variations named x, y or z). They go through the same translation and checks as JWildfire's code and win over it when both pass; that also replaces JWildfire GPU code that doesn't match its Java code (linearT3D, ripple, hyperbolicellipse, brick, chainmail, vogel, juliaq, julia3Dq, post_point_symmetry_wf, extrude, and hypertile2 / hypertile3D1 / hypertile3D2 / hypertile3D2b). Some are generated from JWildfire's own GPU code by `tools/jwf_more/make_gpu_sdf.mjs` (the 18 3D signed-distance shapes, whose GPU code makes one try where the Java makes up to 50) and `make_gpu_sym.mjs` (the 24 band and net symmetries, whose GPU code uses FARender structs Campfire's GPU dialect doesn't have; sym_ng13 is written from its Java, as its GPU code indexes past its table). The hypertiles rotate by a random multiple k < 2^31 of an angle; JWildfire's GPU code rounds a 15-bit k and loses the angle in 32-bit floats. Only the angle mod one turn matters, so Campfire draws it directly: k mod p for the plain ones, and for hypertile3D2b (whose angle b·π/p need not divide a turn) one of the n equally likely multiples of 1/n turn, where b/(2p) = m/n comes from a continued fraction. Check a single snippet without writing anything with `GPU_CHECK=name1,name2 node tools/gpu_build.mjs ...`. A snippet can list extra parameter sets (`// set: {"mode": 2, ...}`); it's checked on each of them besides the defaults and has to match on 98% of the points instead of 90%. Variations with a dynamic parameter list get all their parameters, hidden ones included.

**Tables.** Some variations build data in `init()` that their per-point code reads: space_group's symmetry operations, aperiodic_tiles' patch of up to 150,000 tiles with its lookup grid, ifs_tile's maps and boundary graph. A snippet with a `// table` line reads that data with `TABLE(i)` (`TBASE()` / `TABLEB(base, i)` in helper functions). `engine/gpu/gputables.js` builds it from the CPU instance after `init()`, and `glslgen.js` packs it into the parameter texture after the variation's parameters, cached by parameter values. The seven variations from `tools/jwf_extra` get their GPU versions this way, except polyhedral_sphere (about 1,100 lines of per-point code, and its projection 5 remembers the variation's own recent outputs, which a GPU walker can't). inversion3D and kleinian3D use the GPU code in their own Java sources, with every parameter passed in. friezeGroups, space_group, aperiodic_tiles and ifs_tile are written for Campfire. ifs_tile's fill mode keeps one chaos-game walker per tile set on the CPU, shared by every point. A GPU walker can't share that, so each interior point is drawn by composing randomly chosen pieces (with the same weights) until the composite map is below 3e-4. That gives the walker's distribution. Some tiles' walkers mix too slowly for the per-point check (preset 44 needs about 10^6 samples), so `tools/harness/extra/ifstile_fill.mjs` compares the two over 10^6 samples per preset (worst KS distance 0.004). Variations whose look depends on a sine hash (`fract(sin(x) * 43758.5)`, as in waves4, circular, voronoi_fold, worley) can't match on 32-bit floats and stay on the CPU, as do pure orbit attractors (hopalong, macmillan, threeply), where every GPU walker would trace the same orbit. pre_blur3D follows the distribution of JWildfire's version rather than its exact quirk: JWildfire only ever refreshes two of its six random numbers, so four stay fixed per CPU thread and its blur differs a little from thread to thread.

Rendering all 33 example flames on both devices gives images that correlate at 0.999 or better, except TINA0011 (0.94). That flame has one transform, so the CPU follows very few chaotic paths while the GPU follows 65,536; the GPU version fills the outer area a little more evenly.

```
node tools/java2gpu.mjs /path/to/JWildfire/src/org/jwildfire/create/tina/variation auto.jsonl
node tools/gpu_build.mjs gpu.jsonl auto.jsonl   # gpu.jsonl: one {cls, name, gpu, code, codeZ, fn} per variation, dumped from JWildfire; the first file wins
```

## Random batch

The **Random batch** area in the Flame panel works like JWildfire's random batch. Pick a **Generator**, a **Symmetry** generator, a **Gradient** generator, the batch **Quality** (how much of the preview a flame must cover before it's accepted, and how many tries) and the batch size. Then press **Random batch**. The flames are made in a background worker and appear as thumbnails; click one to load it. The choices are remembered.

- `tools/randgen2js.mjs` translates JWildfire's generator classes (`randomflame`, `randomsymmetry`, `randomgradient`) with the same Java→JS translator as the variations. `engine/randgen/randgen_runtime.js` holds the parts that aren't generators. These include the sampler, which renders each try small, measures coverage as JWildfire does (with its Sobel filter for the generators that ask for it) and keeps the best. It also picks random variations by type and cost using JWildfire's cost table, ports the HSL helpers and gradient curve splines, and ports the parameter mutation.
- `tools/build_randgen.mjs` regenerates everything and tries every generator. 51 of JWildfire's 55 run here. `tests/randgen_status.json` lists the 4 that don't: Solid (shadows) and Solid Labyrinth need variations Campfire doesn't have yet; Bokeh and Painterly need image resources. They're also left out of what "(All)" and the generators that combine others pick from. SubFlame, Color map and Wikimedia aren't offered.
- The four Solid generators that do run are marked *(no solid shading)*, because Campfire renders them as plain flames. As with JWildfire's "disable solid generators" preference, "(All)" doesn't pick them.
- Weighting fields aren't rendered by Campfire, so there is no weighting-field choice.

```
node tools/build_randgen.mjs /path/to/JWildfire/src/org/jwildfire/create/tina
```

## JWildfire scripts

Choose **Scripts: any (random)** or a single script under *JWildfire scripts* in the Random **Style** list. This is JWildfire's *RunRandomScript* generator: it builds the same small base flame JWildfire does, runs one of JWildfire's built-in random-flame scripts on it (the galaxies, planets and nebulae of Michael Bourne's HB series, the SX / YU / UG / LU / TM families, Bwraps, Mobius Dragon and others), and tries again if the result is empty or off-screen. Like JWildfire's random sampler, it then gives every layer a fresh random gradient. The scripts' credits are kept in the flame name and in `engine/scripts/generated.js`.

- `tools/script2js.mjs` translates the scripts (Java code) to JS with the same translator as the variations. `engine/scripts/scriptapi.js` provides the parts of JWildfire's API they use: Flame, Layer, XForm, edit planes, XFormTransformService, VariationFuncList and random gradients.
- `tools/build_scripts.mjs` regenerates them and runs each script 20 times. 119 of the 127 scripts JWildfire itself would run work here; `tests/script_status.json` lists the 8 that need a variation Campfire doesn't have yet (`plane_wf`, `hexes`, `pre_recip`, `polylogarithm`, `polarplot3d_wf`, sub-flames).
- Many scripts pick variations at random from long lists. When a pick isn't available in Campfire, that run fails and the generator tries again.
- Differences from JWildfire: unknown parameter names that old scripts set are ignored instead of failing the script. Solid-rendering settings are ignored. Of JWildfire's random-gradient generators, Strong hue and Stripes are ported; the curve-based ones use Campfire's own random gradients.

```
node tools/build_scripts.mjs /path/to/JWildfire/resources/org/jwildfire/create/tina/io/scripts
```

## Not supported yet

- 50 JWildfire variations (see [VARIATIONS.md](VARIATIONS.md)): they compile user-written Java code at run time, read images, meshes, fonts or files, render sub-flames or use code the translator doesn't handle yet (Java lambdas, generic classes). They are kept on save.
- 12 `dc_*` variations on the GPU (dc_butterflies, dc_circuits, dc_ducks, dc_gnarly, dc_hoshi, dc_portal, dc_quadtree, dc_randomoctree, dc_rotations, dc_turbulence, dc_voronoise, dc_warping): their colour functions don't match the CPU version on the GPU (32-bit float hashes or JWildfire GPU code that differs from its Java), so they render on the CPU.
- Depth of field, solid / shaded rendering, weighting fields, background gradients and images, gradient maps, smooth gradients, motion curves and blur, and `mod_gamma` / `mod_contrast` / `mod_saturation` / `mod_hue`.
- The `TARGET`, `TARGETG` and `DISTANCE` colour types (rendered as diffusion).
- Motion curves for the v1.15 settings (JWildfire can animate Pan, Phason, Zoom and others).
- The adaptive filter approximates JWildfire's `MITCHELL_SINEPOW` choice per pixel.
- Very large renders are limited by browser memory. Each worker holds a full-resolution histogram, so the app uses fewer workers for big images.

## Tests

- `tests/gpu_compare.html` renders the example flames on the CPU and the GPU in the browser and compares them.
- `node tests/run.mjs` runs 1702 checks. It exercises every variation; parses, round-trips and renders all examples; covers Apophysis / flam3 / multi-layer input, gradients, filter normalisation and the generators; checks the j2js variations against the Java (`tests/more_java_cases.jsonl.gz`) and the JWildfire extensions v1.15 against the Java (`tests/ext_java_cases.json.gz`), their file attributes, random symmetry, the GPU's choices and a render of every new colour type and effect.
- `tests/gpu_colortypes.html` checks the GPU colour types against the CPU ones in the browser.
- The UI was checked in headless Chrome at 1440×900, 390×844 and 844×390. Checks covered pan, wheel zoom, pinch, double-tap, the triangle drag, undo, adding a variation, tone-only edits, the XML round trip and the final PNG render.

## Changelog

- **0.7.2**: **34 more variations on the GPU** (819; CPU-only JWildfire variations down from 198 to 164): 34 `dc_*` variations (dc_acrilic, dc_cairotiles, dc_circlesblue, dc_fingerprint, dc_fractaldots, dc_gabornoise, dc_glypho, dc_gmandelbroot, dc_grid3D, dc_hexagons, dc_hyperbolictile, dc_inversion, dc_kaleidocomplex, dc_kaleidoscopic, dc_kaliset, dc_kaliset2, dc_layers, dc_mandala, dc_mandbrot, dc_mandelbox2D, dc_menger, dc_moebiuslog, dc_pentatiles, dc_poincaredisc, dc_spacefold, dc_squares, dc_starsfield, dc_sunflower, dc_tesla, dc_tree, dc_triantess, dc_truchet, dc_vortex, dc_worley) now that the GPU renderer carries a **direct colour** per point (see *GPU*), in all three of their colour modes; JWildfire's GPU code for them is patched where it differs from the Java (z from the grey value, the random point's range). Whole flames with them render the same on the GPU as on the CPU (same mean colour; image correlation 0.99+ for most, lower where a colour comes from a position hash). The GPU check now compares direct colours, and `GPU_CHECK=name` checks any variation, not only hand-written ones.
- **0.7.1**: The Palette panel moved to the right bar (under Xaos) on wide screens.
- **0.7.0**: **Two bars** on wide screens: Transforms, Variations and Xaos on the right, Flame, Camera, Coloring, Symmetry, Conformal, Effects, Palette, Render and About on the left (one bar below 1200 px, tabs on phones). **Replace a variation**: click (or tap) its name on its card and pick another; it keeps the place, amount and priority. New transforms start with **linear3D** instead of linear. **crackle, dc_crackle_wf and dc_cracklep_wf run on the GPU** (785 GPU variations): GPU code written for Campfire (JWildfire's uses preprocessor macros) with JWildfire's simplex noise and its permutation and gradient tables, plus the instance's cell-centre cache, in the variation's table; checked against the CPU like the rest. post_benesi_crop, post_bristorbrot_crop and post_bulbtorus_crop also passed the GPU check now. Includes 0.6.13.
- **0.6.13**: **crackle** (977 JWildfire variations). It was translated all along as the base of dc_crackle_wf / dc_cracklep_wf, but the j2js build never registered it: it read variation names from `getName() { return "..." }` or a `NAME` constant, and crackle returns `VAR_NAME`. The build now follows whatever constant `getName()` returns (no other variation was affected). crackle matches the Java on all its cases; it renders on the CPU (its JWildfire GPU code uses C preprocessor macros, and its cell centres come from JWildfire's 3D simplex noise).
- **0.6.12**: **Adding a variation on phones.** The Add box opens a full-screen list instead of a dropdown: the search field is at the top and brings up the keyboard only when tapped, the list fills the space above the keyboard, and a tap on a name adds it and closes the list (✕ closes it without adding). Before, the keyboard covered the dropdown, and the window resize the keyboard causes closed the list, so it never showed even with the keyboard hidden. A swipe that starts on a name no longer adds it.
- **0.6.11**: **One image size.** The Render panel's Final image Size and Preset now set the flame's size, as in JWildfire, so the viewer always has the shape of the image you render (it used to keep the flame's own size, e.g. 4:3 for a JWildfire flame, while the render was set separately; "crop to flame aspect" is gone). The framing is kept when the size changes, and the preview still renders at the screen's size. **Bigger variation picker on desktops:** the Add variation list opens over the image view, left of the side panel and nearly full height, with the names in columns (about 150 at a time on a 1440-wide window); type to filter, arrows move (up/down a row, left/right a name), Enter or a click adds the variation and closes it, Esc or a click elsewhere closes it. On phones it stays a dropdown, now opening upward when there's more room above the box.
- **0.6.10**: The **pre/post-inverse variations**: prepost_affine, prepost_blob, prepost_circlize, prepost_mobius and ringtile (976 JWildfire variations now). As in JWildfire's XForm, each runs twice per iteration, the same instance: its inverse (`invtransform`) before the normal variations and its forward map after them, so the transform's variations run in the variation's own coordinates; the Variations panel shows them as *pre + post*. Their `invtransform` is checked against the compiled Java like `transform` (`tools/jwf_more`). Also wall_paper and the pre_prepost_affine / post_prepost_affine halves. **All five run on the GPU** (779 GPU variations): each has a GPU snippet for both directions (`tools/gpu_manual`, the inverse part after `// inverse`), written from the Java; the GPU build checks the forward part as a post variation against `transform` and the inverse part as a pre variation against `invtransform` (comparing both points: ringtile's inverse adds a tile offset to the variation sum), and keeps the variation only if both pass. The shader runs the inverse part among the pre variations and the forward part among the post ones; whole flames render the same on the GPU as on the CPU (image correlation 0.997+, as for other flames; with the inverse part left out it drops to 0.84). A priority override on one of them keeps the flame on the CPU.
- **0.6.9**: New flames start at **1920×1080** (was 800×600), at the same framing as before. The Camera panel has a **Preset** list next to Aspect size: 16:9, 16:10, 4:3, 3:2, 1:1, 4:5 and 9:16 portrait and 21:9, each from large to small (4K down to 640×360, 512×512 square). The final render's Preset list has the same sizes. 🎲 Random keeps the current size and fits the new flame to it (it used to switch back to 800×600). Flame files without a size and JWildfire scripts' `new Flame()` still mean JWildfire's 800×600, so they frame as in JWildfire.
- **0.6.8**: **230 more JWildfire variations (968 of its 1027 now)**, translated by `tools/j2js.mjs` and checked against the compiled Java (see *Variations*): the `cut_*` (46), `dc_*` (52) and `glsl_*` (17) families, the 3D shapes (box3D, torus3D, cylinder3D, ...), the band and net symmetries (sym_bg1-7, sym_ng1-17), the crops (crop_box, crop_stars, post_crop_*, ...), curliecue, mandala, sunflower, rhodonea, maurer_lines, hilbert_js, waves2b, jac_dn / jac_sn and more, plus the ten that `jwf2js.mjs` translated differently from the Java (arctruchet, flame_bulb, glitchy1, hilbert_js, maurer_rose, pixel_flow, point_mirror_symmetry, splitbrdr, tess_shape, threepoint_js) and camouflage (overloaded methods). 99 of them also run on the GPU (774 GPU variations), 43 with GPU code written for Campfire where JWildfire's doesn't match its Java. Fixed: `Tools.FTOI` in j2js-translated code rounded toward zero instead of to the nearest integer (affected non-integer values typed into integer parameters of Brad's seven variations).
- **0.6.7**: **Iris…** and **🎲 Iris** in the Palette panel pick from the shared [Iris](https://snicker02.github.io/Iris/) gradient library: your saved gradients plus 6,000+ community gradients (Lea Wiggins, RK, Jane's Jux, C-91, Tatasz, the flam3 set and more). **Save to Iris** puts the current palette into your library, so other snicker02 apps can use it.
- **0.6.6**: Brad Stefanov's **JWildfire extensions v1.15** (see *JWildfire extensions v1.15*): dihedral symmetry, the 17 wallpaper groups, 7 frieze groups, quasiperiodic tilings, hyperbolic {p, q} tilings (disk, half-plane, band, Möbius pan), the 230 space groups and the 7 polyhedral groups, with Cut / Gap and random symmetry generators (new **Symmetry** tab; post symmetry moved there from Coloring); Droste, log, exp, Möbius and inversion maps (new **Conformal** tab); trail mode, relief and contour lines with SVG export (new **Effects** tab); 15 new colour types (Color mode). All checked against the compiled Java. Dihedral, wallpaper, frieze, hyperbolic and polyhedral symmetry, the conformal maps and the colour types also run on the GPU. complex and quaternion now run on the GPU too: they have more than 63 parameters, which the GPU check couldn't pass before (675 GPU variations). The point symmetry's angles are now summed as in JWildfire. Fixed: random flames failed now and then when a picked variation lists documentation resources (auger, flora, synth, ...).
- **0.6.5**: Seven variations Brad Stefanov wrote for JWildfire that aren't in its repository yet: **aperiodic_tiles** (hat, spectre, Penrose and de Bruijn multigrid tilings), **friezeGroups**, **ifs_tile** (self-similar tiles from IFStile, with its sample library and spec text box), **inversion3D**, **kleinian3D**, **polyhedral_sphere** and **space_group** (the 230 crystallographic space groups). Translated by a new typed translator (`tools/j2js.mjs`) and checked against the Java on 706 parameter sets. All but polyhedral_sphere run on the GPU (673 GPU variations), checked on 11 to 22 parameter sets each (defaults included). GPU variations can now read tables their CPU instance builds. Variations whose parameter list depends on their settings show the parameters that apply, and save as JWildfire does. polyhedral_sphere's projection 5 reads the transform's YZ / ZX affines, which variations now see.
- **0.6.4**: The six **formula plot variations** from JWildfire's `plot` package: parplot2d_wf, yplot2d_wf, yplot3d_wf, polarplot2d_wf, polarplot3d_wf and isosfplot3d_wf (738 variations). Their formulas are editable in the Variations panel, load and save in .flame files like JWildfire's, and `preset_id` picks from JWildfire's presets. They run on the CPU. VARIATIONS.md now also lists the variations in JWildfire's sub-packages (plot, mesh, iflames): 1027 in all.
- **0.6.3**: **⇄ Shelf** button: Campfire is on the snicker02.github.io shared image shelf (send the current image to the other apps). domain_fold and moebius_strip (also on the GPU) and juliascopePlus added (732 variations, 667 on the GPU). VARIATIONS.md is reorganised into *On the GPU* (with where each GPU version comes from), *CPU only* (with why) and *Not in Campfire yet* (with clearer reasons), plus a summary table.
- **0.6.2**: All eight hypertile variations run on the GPU (665 GPU variations). hypertile2, hypertile3D1, hypertile3D2 and hypertile3D2b are written by hand: JWildfire's GPU code for them rounds the random rotation to 15 bits and loses it in 32-bit floats; Campfire draws the rotation exactly (see *GPU*).
- **0.6.1**: **✦ New** button at the top starts from scratch: a blank flame with one linear transform and default camera, colouring and gradient, at the current image size (undo brings the old flame back). Triangles are drawn like JWildfire's: the Y corner is at O − (c10, c11) (Apophysis layout), so an identity transform's Y points up. **661 GPU variations** (was 609): 46 written by hand for Campfire (`tools/gpu_manual/`), including dc_dmodulus, falloff3 and its pre/post versions, pre/post_affine3D, the e* elliptic family, x / y / z, busybrad, mobiqN, jubiQ, meeple and boxfold, using new per-walker variation state where a variation remembers something between iterations. Several GPU-validation bugs fixed: random default parameters made results change from run to run; `random(Integer.MAX_VALUE)` only had 24 random bits; pre variations that hide a point weren't seen; and rounding values to a grid split discrete outcomes. Fixing them brings in julian2, juliac, phoenix_julia, hypertile1, checkerboard_wf, bwrands, superShape3d and pre_circlecrop as well.
- **0.6.0**: 82 more variations (729 now), including all the ones that use complex numbers (JWildfire's `Complex`, plus jac_asn, klein_group and polylogarithm with their own libraries; colordomain and ducks need user code compiled at run time), Java collections and `java.util.Random`, and static math imports, plus the fract_* family (fract_julia_wf, fract_mandelbrot_wf, fract_dragon_wf, ...). The Mandelbrot random generator now works (51 of 55). 609 variations run on the GPU (was 511): 22 more of JWildfire's GPU snippets work now that the kernel's Complex functions are translated (acosech, acosh, arcsinh, csin, crown_js, jac_asn, polylogarithm, ...), and 53 are generated by Campfire because JWildfire has no GPU code for them (`tools/java2gpu.mjs`). The translator handles general inner classes, overloads and generics.
- **0.5.0**: affine3D, pre_affine3D and post_affine3D added (affine3D also on the GPU), which brings in the Affine3D and Solid (recursive) random generators (50 of 55 now). The translator now handles abstract methods; a registry bug that hid subclasses of abstract variation classes is fixed. New [VARIATIONS.md](VARIATIONS.md): every JWildfire variation with Campfire CPU / GPU support, JWildfire GPU support, and why each missing one is missing (also as `tests/variations.csv`; regenerate with `tools/variation_report.mjs`).
- **0.4.1**: the Add variation box lists all 644 variations. It used a browser `<datalist>`, which Chrome cuts off at 512 entries, so everything after `sinusgrid` was missing. It's now Campfire's own searchable list: type to filter (names starting with the text come first), arrow keys and Enter to pick, or ▾ to browse.
- **0.4.0**: JWildfire's random flame generators in a new Random batch area of the Flame panel (where Examples used to be; Examples moved below Mutate). 48 generators, plus JWildfire's symmetry and gradient generators and batch quality; batches render as clickable thumbnails in a background worker. Translator: overloaded methods callable from outside a class, leading-zero doubles (`00.0`), `instanceof`.
- **0.3.0**: JWildfire's script-based random generator: 119 of JWildfire's built-in random-flame scripts, chosen at random or one at a time from the Random Style list (the scripts load only when used). 14 more variations (glynnSim1/2/2b/3, circleLinear, circleRand, circleTrans1, nBlur, synth, ringer, voron, truchet_ae, bwrands, extrude), now 644; the GPU renderer runs 510. Fixed in the translator: hex literals ending in `f` or `d` (like `0x7fffffff`) lost their last digit, which had kept several noise-based variations out.
- **0.2.0**: GPU rendering. New Device switch (CPU / GPU) in the Render panel; it applies to the preview and the final PNG and is remembered. The GPU renderer is a WebGL2 port of the same pipeline (xaos, pre / normal / post variations, final transforms, opacity, layers, post symmetry, 3D camera, antialiasing) with 503 variations translated from JWildfire's GPU code and validated against the CPU versions. Flames the GPU can't render fall back to the CPU, and the status bar says so. Fixed: a point that became NaN after a final transform could be plotted in the corner pixel.
- **0.1.3**: added a "Created with help from Claude AI" credit to the About panel and README. Faster. Preview now renders at screen (CSS) pixels like JWildfire's preview instead of device pixels (about 4× less work on HiDPI screens; "Device pixels" is still an option). Uses all CPU cores by default, with a Threads setting. The iteration loop is about 25% faster (leaner point setup, no per-sample copy when there's no final transform, folded projection). Tone mapping reuses its buffers.
- **0.1.2**: renamed to Campfire. Saved settings and the last flame move to `campfire.*` storage keys; anything saved under the earlier names is carried over on first load.
- **0.1.1**: renamed from Ekpyrosis to Spark; added a not-affiliated note.
- **0.1.0**: first release: worker renderer, JWildfire-compatible files, 630 validated variations, triangle editor, random generator, PNG render, phone layout.

## Licence and credits

The renderer pipeline, filters, tone mapping and all variation code are derived from JWildfire
(Copyright © 1995–2021 Andreas Maschke and the JWildfire contributors). JWildfire is licensed under the GNU LGPL 2.1 or later.
Individual variation authors are credited in the comments of `generated.js`, copied from the Java sources. The post symmetries, Cut / Gap, conformal maps, trail mode, relief, contours, colour types and random symmetry generators of version 0.6.6 are Brad Stefanov's JWildfire extensions v1.15 (`tools/jwf_ext/`), written for JWildfire under the same licence. The csk.taprats geometry classes some variations use are from Craig S. Kaplan's Taprats; Colt's Bessel J1 is ported from Colt 1.2.0 (CERN). The variations in `tools/jwf_extra/` (aperiodic_tiles, friezeGroups, ifs_tile, inversion3D, kleinian3D, polyhedral_sphere, space_group) are by Brad Stefanov, written for JWildfire under the same licence. inversion3D generalises CozyG's (Gregg Helt) inversion. ifs_tile's built-in sample tiles are IFStile's, by Dmitry Mekhontsev (https://ifstile.com).
The random batch generators are JWildfire's own (`org.jwildfire.create.tina.randomflame` and friends, by Andreas Maschke and contributors), translated in `engine/randgen/generated.js`.
The random-flame scripts are JWildfire's built-in scripts by their named authors (Michael Bourne, Brad Stefanov, Geoffrey Barnes, MickHogan and others), translated in `engine/scripts/generated.js` with their header comments.
The GPU Complex functions (`tools/gpu_complex.cu`, `engine/gpu/complexlib.js`) come from the Fractal Architect Render Engine kernel that JWildfire ships (© 2008 Steven Brodhead Jr., 2011–2016 Steven Brodhead Sr., Centcom Inc.; JWildfire extensions © 2021 Andreas Maschke and Jesus Sosa; LGPL 2.1 or later). `hehl.gl.Complex` (in `javalib.js`, and in `tools/jstub` for validation) is the complex-number class by hehl@tfh-berlin.de that JWildfire ships. JEP's `Complex` and Colt's factorials are re-implemented in `javalib.js`; the JEP and Colt jars are only used to check them.
The example flames are JWildfire's own. Campfire is © 2026 Brad Stefanov (snicker02) and is distributed under the same licence: GNU LGPL 2.1 or later (see `LICENSE`).

---

Created with help from Claude AI

## UI themes & export file names

- **Theme picker** (the ◐ button, bottom-left; a tab on the view edge on phones): Default, Dark, Grey, Midnight, Light, Sepia, Contrast. The choice is shared by every snicker02 app, so you only pick it once.
- **Image and video exports** are named `<App> YYMMDDHHmm.<ext>` (png, jpg, webm, mp4…) (e.g. `Campfire 2611292342.png`); a second export in the same minute gets ` 2` added.
- Both come from the shared `snicker-ui.js`.
