# Campfire

A browser flame fractal editor and renderer that reads and writes JWildfire `.flame` files.
The renderer pipeline and the variations are ported from [JWildfire](https://github.com/thargor6/JWildfire)
(Andreas Maschke and contributors). No dependencies, no build step: open `index.html` from any static server.

**Version 0.3.0**

Campfire is an independent project and is not affiliated with or endorsed by the JWildfire project.

## What it does

- **Render**: progressive chaos-game renderer running in Web Workers. Uses JWildfire's transform pipeline (pre / normal / post variations, post affine, final transforms, xaos tables, colour symmetry, opacity), view projection (2D rotate, 3D pitch / yaw / bank / perspective), post symmetry, log-density tone mapping, gamma threshold, vibrancy, white level, saturation and spatial filter kernels.
- **CPU or GPU**: a Device switch in the Render panel picks the CPU renderer (Web Workers) or the GPU renderer (WebGL2) for both the preview and the final PNG. The GPU renderer runs 510 of the variations (see *GPU* below); a flame that uses any of the others is rendered on the CPU and the status bar shows **CPU (fallback)** with the reason.
- **644 variations** from JWildfire. Each one is a mechanical translation of its Java source, and only variations whose output matched the compiled Java code on the same inputs are included (see *Variations* below).
- **Files**: opens JWildfire (`<flame>` and multi-layer `<jwf-flame>`), Apophysis and flam3 files, including several flames in one file. Saves `.flame` files JWildfire can open. Variations this build does not support yet are kept in the file when you save, but are not rendered.
- **Edit**: transforms list, weight / colour / symmetry / opacity, numeric affine and post affine, a draggable triangle editor (corners, move / rotate / scale), variations with parameters and pre / normal / post placement, xaos matrix, camera, colouring, filter and post symmetry, palette presets, random palettes, shift / hue / saturation / lightness, `.map` / `.ugr` gradient import.
- **Explore**: random flame generator (Classic, Symmetric, Spiral, Blur-lit, Exotic), plus JWildfire's script-based random generator with 119 of its built-in scripts (see *JWildfire scripts* below), Nudge / Mutate, the 33 JWildfire example flames, undo / redo, and the last flame is restored on reload.
- **Output**: PNG render at any size and quality with progress and ETA (transparent background supported).

## Controls

| | Desktop | Touch |
|---|---|---|
| Pan | drag empty space | one-finger drag, or two fingers |
| Zoom | mouse wheel | pinch |
| Triangles | **T** or the Triangles button | double-tap |
| Edit a triangle | drag a corner, or drag inside (Move / Rotate / Scale mode) | same |
| Random flame | **R** | 🎲 button |
| Fit view | **F** | Fit button |
| Undo / redo | Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) | ↶ ↷ |
| Open / save | Ctrl+O / Ctrl+S, or drop a `.flame` / `.map` / `.ugr` file on the page | buttons |

On phones the view stays docked and the panels become tabs underneath it.

## Files

```
index.html, main.js, css/app.css
engine/
  flame.js          data model (Flame / Layer / XForm, as in JWildfire)
  flamexml.js       .flame reader / writer, .map / .ugr gradients
  iterator.js       chaos game: XForm.transformPoint, xaos tables, view projection, plotting
  tonemap.js        LogScaleCalculator + LogDensityFilter + GammaCorrectionFilter
  filters.js        spatial filter kernels
  renderer.js       worker pool, histogram merge, progress
  render-worker.js  worker loop
  random.js         random flames, mutations, random gradients, view fitting
  scripts/
    list.js         GENERATED: the scripts that run (loaded up front)
    generated.js    GENERATED: JWildfire's random-flame scripts translated to JS (LGPL 2.1), loaded on demand
    scriptapi.js    the JWildfire API the scripts use, on top of Campfire's flame model
    runscript.js    the RunRandomScript generator (base flame, run, retry)
  gpu/
    gpurenderer.js  WebGL2 renderer (same interface as renderer.js)
    glslgen.js      builds the iterate shader for a flame, packs its numbers into a texture, plot shaders
    gpuvars.js      GENERATED: JWildfire's GPU variation code translated to GLSL (LGPL 2.1)
    prelude.js      GLSL helpers with C semantics
  variations/
    varbase.js      Java semantics for translated code (MathLib, XYZPoint, VariationFunc, ...)
    generated.js    GENERATED: translated JWildfire variations (LGPL 2.1)
    registry.js     name -> variation lookup
    jwfnames.js     all JWildfire variation names and legacy aliases
ui/                 widgets, phone tabs, triangle / camera overlay
examples/           JWildfire's example flames
tools/              Java -> JS translator and validation harness
tests/run.mjs       Node test suite (node tests/run.mjs)
```

## Variations

`engine/variations/generated.js` is produced by `tools/build_variations.sh`:

1. picks JWildfire `*Func.java` files whose imports the runtime supports (692 of 1027);
2. translates them to JS with `tools/jwf2js.mjs`. The translator handles Java integer division, `(int)` casts, `int` multiplication overflow, `float` rounding, arrays, field access and small nested data classes (655 translate);
3. compiles the original Java against small stubs (`tools/jstub`) and runs Java and JS on the same 40 inputs and random sequence. Anything that differs is dropped (647 pass, 4 differ: see `tests/variation_fail.json`);
4. drops the 3 "pre/post inverse" variations the renderer can't run yet, leaving 644.

Regenerate with:

```
JWF=/path/to/JWildfire/src/org/jwildfire/create/tina/variation tools/build_variations.sh
```

## GPU

The GPU renderer runs every walker of the chaos game in parallel in a WebGL2 fragment shader (65,536 walkers for the preview, 262,144 for final renders), one iteration per pass, then draws each walker's point into a 32-bit float raster with additive blending. The raster has the same layout as the CPU histogram and goes through the same tone mapping, so CPU and GPU images match. Iteration uses 32-bit floats (the CPU uses 64-bit), so very deep zooms can look softer on the GPU.

It needs WebGL2 with `EXT_color_buffer_float` and `EXT_float_blend` (all current desktop browsers and most phones). If those are missing, the GPU option is disabled.

`engine/gpu/gpuvars.js` is produced by `tools/gpu_build.mjs` from the CUDA-style GPU code JWildfire itself ships for its variations:

1. `tools/cuda2glsl.mjs` translates each snippet to GLSL ES 3.00 (a small typed compiler that adds the int / float conversions GLSL needs; 557 of the 575 snippets translate);
2. every translated variation runs in headless Chrome on the same inputs and random numbers as its validated JS version. Variations that use randomness in a different order are compared by output distribution (Kolmogorov–Smirnov test) instead;
3. 510 match and are kept (julia3D uses a hand-written snippet, because JWildfire's GPU version scales z differently from its Java version). The rest are listed in `tests/gpu_fail.json`.

Rendering all 33 example flames on both devices gives images that correlate at 0.999 or better, except TINA0011 (0.94). That flame has one transform, so the CPU follows very few chaotic paths while the GPU follows 65,536; the GPU version fills the outer area a little more evenly.

```
node tools/gpu_build.mjs gpu.jsonl     # gpu.jsonl: one {cls, name, gpu, code, codeZ, fn} per variation, dumped from JWildfire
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

- About 370 JWildfire variations: mostly ones that use `Complex`, GLSL-style helpers (`js.glsl`), noise / Voronoi tools, images, fonts, meshes or sub-flames. They are kept on save.
- Depth of field, solid / shaded rendering, weighting fields, background gradients and images, gradient maps, smooth gradients, motion curves and blur, and `mod_gamma` / `mod_contrast` / `mod_saturation` / `mod_hue`.
- The `TARGET`, `TARGETG` and `DISTANCE` colour types (rendered as diffusion).
- The adaptive filter approximates JWildfire's `MITCHELL_SINEPOW` choice per pixel.
- Very large renders are limited by browser memory. Each worker holds a full-resolution histogram, so the app uses fewer workers for big images.

## Tests

- `tests/gpu_compare.html` renders the example flames on the CPU and the GPU in the browser and compares them.
- `node tests/run.mjs` runs 1250 checks. It exercises every variation; parses, round-trips and renders all examples; covers Apophysis / flam3 / multi-layer input, gradients, filter normalisation and the generators.
- The UI was checked in headless Chrome at 1440×900, 390×844 and 844×390. Checks covered pan, wheel zoom, pinch, double-tap, the triangle drag, undo, adding a variation, tone-only edits, the XML round trip and the final PNG render.

## Changelog

- **0.3.0**: JWildfire's script-based random generator: 119 of JWildfire's built-in random-flame scripts, chosen at random or one at a time from the Random Style list (the scripts load only when used). 14 more variations (glynnSim1/2/2b/3, circleLinear, circleRand, circleTrans1, nBlur, synth, ringer, voron, truchet_ae, bwrands, extrude), now 644; the GPU renderer runs 510. Fixed in the translator: hex literals ending in `f` or `d` (like `0x7fffffff`) lost their last digit, which had kept several noise-based variations out.
- **0.2.0**: GPU rendering. New Device switch (CPU / GPU) in the Render panel; it applies to the preview and the final PNG and is remembered. The GPU renderer is a WebGL2 port of the same pipeline (xaos, pre / normal / post variations, final transforms, opacity, layers, post symmetry, 3D camera, antialiasing) with 503 variations translated from JWildfire's GPU code and validated against the CPU versions. Flames the GPU can't render fall back to the CPU, and the status bar says so. Fixed: a point that became NaN after a final transform could be plotted in the corner pixel.
- **0.1.3**: added a "Created with help from Claude AI" credit to the About panel and README. Faster. Preview now renders at screen (CSS) pixels like JWildfire's preview instead of device pixels (about 4× less work on HiDPI screens; "Device pixels" is still an option). Uses all CPU cores by default, with a Threads setting. The iteration loop is about 25% faster (leaner point setup, no per-sample copy when there's no final transform, folded projection). Tone mapping reuses its buffers.
- **0.1.2**: renamed to Campfire. Saved settings and the last flame move to `campfire.*` storage keys; anything saved under the earlier names is carried over on first load.
- **0.1.1**: renamed from Ekpyrosis to Spark; added a not-affiliated note.
- **0.1.0**: first release: worker renderer, JWildfire-compatible files, 630 validated variations, triangle editor, random generator, PNG render, phone layout.

## Licence and credits

The renderer pipeline, filters, tone mapping and all variation code are derived from JWildfire
(Copyright © 1995–2021 Andreas Maschke and the JWildfire contributors). JWildfire is licensed under the GNU LGPL 2.1 or later.
Individual variation authors are credited in the comments of `generated.js`, copied from the Java sources.
The random-flame scripts are JWildfire's built-in scripts by their named authors (Michael Bourne, Brad Stefanov, Geoffrey Barnes, MickHogan and others), translated in `engine/scripts/generated.js` with their header comments.
The example flames are JWildfire's own. Campfire is © 2026 Brad Stefanov (snicker02) and is distributed under the same licence: GNU LGPL 2.1 or later (see `LICENSE`).

---

Created with help from Claude AI
