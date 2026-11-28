# Campfire

A browser flame fractal editor and renderer that reads and writes JWildfire `.flame` files.
The renderer pipeline and the variations are ported from [JWildfire](https://github.com/thargor6/JWildfire)
(Andreas Maschke and contributors). No dependencies, no build step: open `index.html` from any static server.

**Version 0.1.3**

Campfire is an independent project and is not affiliated with or endorsed by the JWildfire project.

## What it does

- **Render**: progressive chaos-game renderer running in Web Workers. Uses JWildfire's transform pipeline (pre / normal / post variations, post affine, final transforms, xaos tables, colour symmetry, opacity), view projection (2D rotate, 3D pitch / yaw / bank / perspective), post symmetry, log-density tone mapping, gamma threshold, vibrancy, white level, saturation and spatial filter kernels.
- **630 variations** from JWildfire. Each one is a mechanical translation of its Java source, and only variations whose output matched the compiled Java code on the same inputs are included (see *Variations* below).
- **Files**: opens JWildfire (`<flame>` and multi-layer `<jwf-flame>`), Apophysis and flam3 files, including several flames in one file. Saves `.flame` files JWildfire can open. Variations this build does not support yet are kept in the file when you save, but are not rendered.
- **Edit**: transforms list, weight / colour / symmetry / opacity, numeric affine and post affine, a draggable triangle editor (corners, move / rotate / scale), variations with parameters and pre / normal / post placement, xaos matrix, camera, colouring, filter and post symmetry, palette presets, random palettes, shift / hue / saturation / lightness, `.map` / `.ugr` gradient import.
- **Explore**: random flame generator (Classic, Symmetric, Spiral, Blur-lit, Exotic), Nudge / Mutate, the 33 JWildfire example flames, undo / redo, and the last flame is restored on reload.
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
2. translates them to JS with `tools/jwf2js.mjs`. The translator handles Java integer division, `(int)` casts, `int` multiplication overflow, `float` rounding, arrays and field access (646 translate);
3. compiles the original Java against small stubs (`tools/jstub`) and runs Java and JS on the same 40 inputs and random sequence. Anything that differs is dropped (633 pass, 9 differ: see `tests/variation_fail.json`);
4. drops the 3 "pre/post inverse" variations the renderer can't run yet, leaving 630.

Regenerate with:

```
JWF=/path/to/JWildfire/src/org/jwildfire/create/tina/variation tools/build_variations.sh
```

## Not supported yet

- About 380 JWildfire variations: mostly ones that use `Complex`, GLSL-style helpers (`js.glsl`), noise / Voronoi tools, images, fonts, meshes or sub-flames. They are kept on save.
- Depth of field, solid / shaded rendering, weighting fields, background gradients and images, gradient maps, smooth gradients, motion curves and blur, and `mod_gamma` / `mod_contrast` / `mod_saturation` / `mod_hue`.
- The `TARGET`, `TARGETG` and `DISTANCE` colour types (rendered as diffusion).
- The adaptive filter approximates JWildfire's `MITCHELL_SINEPOW` choice per pixel.
- Very large renders are limited by browser memory. Each worker holds a full-resolution histogram, so the app uses fewer workers for big images.

## Tests

- `node tests/run.mjs` runs 1236 checks. It exercises every variation; parses, round-trips and renders all examples; covers Apophysis / flam3 / multi-layer input, gradients, filter normalisation and the generators.
- The UI was checked in headless Chrome at 1440×900, 390×844 and 844×390. Checks covered pan, wheel zoom, pinch, double-tap, the triangle drag, undo, adding a variation, tone-only edits, the XML round trip and the final PNG render.

## Changelog

- **0.1.3**: added a "Created with help from Claude AI" credit to the About panel and README. Faster. Preview now renders at screen (CSS) pixels like JWildfire's preview instead of device pixels (about 4× less work on HiDPI screens; "Device pixels" is still an option). Uses all CPU cores by default, with a Threads setting. The iteration loop is about 25% faster (leaner point setup, no per-sample copy when there's no final transform, folded projection). Tone mapping reuses its buffers.
- **0.1.2**: renamed to Campfire. Saved settings and the last flame move to `campfire.*` storage keys; anything saved under the earlier names is carried over on first load.
- **0.1.1**: renamed from Ekpyrosis to Spark; added a not-affiliated note.
- **0.1.0**: first release: worker renderer, JWildfire-compatible files, 630 validated variations, triangle editor, random generator, PNG render, phone layout.

## Licence and credits

The renderer pipeline, filters, tone mapping and all variation code are derived from JWildfire
(Copyright © 1995–2021 Andreas Maschke and the JWildfire contributors). JWildfire is licensed under the GNU LGPL 2.1 or later.
Individual variation authors are credited in the comments of `generated.js`, copied from the Java sources.
The example flames are JWildfire's own. Campfire is © 2026 Brad Stefanov (snicker02) and is distributed under the same licence: GNU LGPL 2.1 or later (see `LICENSE`).

---

Created with help from Claude AI
