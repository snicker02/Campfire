// Node test suite: node tests/run.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { variationNames, createVariation, variationInfo } from '../engine/variations/registry.js';
import { XYZPoint } from '../engine/variations/varbase.js';
import { parseFlames, flameToXML, parseGradientFile } from '../engine/flamexml.js';
import { FlameIterator } from '../engine/iterator.js';
import { toneMap, achievedDensity } from '../engine/tonemap.js';
import { goodRandomFlame, mutateFlame, GENERATORS } from '../engine/random.js';
import { KERNEL_NAMES, makeFilter } from '../engine/filters.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log('FAIL', msg); } };

// 1) every registered variation instantiates, inits and transforms
{
  const xf = { getXYCoeff00: () => 1, getXYCoeff01: () => 0, getXYCoeff10: () => 0, getXYCoeff11: () => 1, getXYCoeff20: () => 0, getXYCoeff21: () => 0, getXYPostCoeff00: () => 1, getXYPostCoeff01: () => 0, getXYPostCoeff10: () => 0, getXYPostCoeff11: () => 1, getXYPostCoeff20: () => 0, getXYPostCoeff21: () => 0, getColor: () => 0.5, getColorSymmetry: () => 0, getWeight: () => 0.5, getOpacity: () => 1, getOwner: () => null };
  for (const k of ['XY', 'XYPost', 'YZ', 'YZPost', 'ZX', 'ZXPost']) { xf['isHas' + k + 'Coeffs'] = () => false; ['00', '01', '10', '11', '20', '21'].forEach((q, i) => { xf['get' + k + 'Coeff' + q] = () => [1, 0, 0, 1, 0, 0][i]; }); }
  const ctx = { random: (n) => n === undefined ? Math.random() : Math.floor(Math.random() * n), isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
  let n = 0;
  for (const name of variationNames()) {
    const f = createVariation(name);
    try {
      // as the renderer does: parameters (some variations build their data in setParameter), then initOnce / init
      for (const p of variationInfo(name).params) f.setParameter(p.name, p.value);
      f.initOnce(ctx, null, xf, 1);
      f.init(ctx, null, xf, 1);
      const a = new XYZPoint(), v = new XYZPoint();
      a.x = 0.3; a.y = -0.45; a.z = 0.1;
      f.transform(ctx, xf, a, v, 1);
      const info = variationInfo(name);
      ok(info.params.length === (f.getParameterNames() || []).length, 'params ' + name);
      n++;
    } catch (e) { ok(false, `variation ${name}: ${e.message}`); }
  }
  console.log(`variations: ${n} exercised`);
}

// 2) examples: parse, render, round-trip
{
  const dir = path.join(here, '..', 'examples');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.flame'));
  for (const fn of files) {
    const xml = fs.readFileSync(path.join(dir, fn), 'utf8');
    const { flames, warnings } = parseFlames(xml);
    ok(flames.length === 1, fn + ' parses');
    ok(warnings.length === 0, fn + ' has no unsupported variations: ' + warnings.join(','));
    const f = flames[0];
    const back = parseFlames(flameToXML(f)).flames[0];
    const sig = (fl) => JSON.stringify(fl.layers.map(L => [L.palette, L.xforms.map(x => [x.coefs, x.post, x.weight, x.color, x.colorSymmetry, x.variations]), L.finalXForms.length]));
    ok(sig(f) === sig(back), fn + ' XML round trip');
    for (const k of ['pixelsPerUnit', 'centreX', 'centreY', 'camRoll', 'brightness', 'gamma', 'gammaThreshold', 'vibrancy', 'sampleDensity', 'spatialFilterRadius']) ok(f[k] === back[k], `${fn} round trip ${k}`);
    const W = 96, H = Math.max(16, Math.round(96 * f.height / f.width));
    const it = new FlameIterator(f, W, H, 5);
    const v = it.view;
    const acc = new Float64Array(v.rasterW * v.rasterH * 4);
    it.iterate(W * H * 20, acc);
    let nan = 0, hits = 0;
    for (let i = 0; i < acc.length; i += 4) { if (acc[i] !== acc[i]) nan++; if (acc[i + 3] > 0) hits++; }
    ok(nan === 0, fn + ' no NaN in histogram');
    ok(hits > W * H * 0.01, fn + ' renders something');
    const img = toneMap(f, acc, v, achievedDensity(it.samples, v));
    ok(img.length === W * H * 4, fn + ' tonemap size');
  }
  console.log(`examples: ${files.length} rendered`);
}

// 3) flam3 / Apophysis-style input and multi-layer JWildfire input
{
  const apo = `<flames><flame name="apo" size="640 480" center="0 0" scale="100" rotate="0" brightness="4" gamma="4" quality="50">
   <xform weight="0.5" color="0" color_speed="0.5" spherical="1" coefs="0.5 0 0 0.5 0 0"/>
   <xform weight="0.5" color="1" symmetry="0" julian="1" julian_power="3" julian_dist="1" coefs="0.5 0 0 0.5 0.5 0" chaos="1 0.5"/>
   <finalxform color="0" symmetry="1" linear="1" some_unknown_var="1" coefs="1 0 0 1 0 0"/>
   <color index="0" rgb="255 0 0"/><color index="255" rgb="0 0 255"/>
  </flame><flame name="second" size="100 100" scale="20"><xform weight="1" linear="1" coefs="1 0 0 1 0 0"/></flame></flames>`;
  const { flames } = parseFlames(apo);
  ok(flames.length === 2, 'two flames in <flames>');
  const f = flames[0];
  ok(Math.abs(f.layers[0].xforms[0].colorSymmetry - 0) < 1e-12, 'color_speed 0.5 -> symmetry 0');
  ok(f.layers[0].xforms[1].variations[0].params.power === 3, 'julian power param');
  ok(f.layers[0].xforms[1].modWeights[1] === 0.5, 'chaos parsed');
  ok(f.layers[0].finalXForms.length === 1, 'final xform parsed');
  ok(f.layers[0].finalXForms[0].extra.some_unknown_var === '1', 'unknown attrs preserved');
  ok(f.layers[0].palette[128][0] > 0 && f.layers[0].palette[128][2] > 0, 'sparse <color> palette interpolated');
  const two = `<jwf-flame name="L" size="200 100" scale="40"><layer weight="1" visible="1"><xform weight="1" linear="1" coefs="0.5 0 0 0.5 0 0"/><palette count="1" format="RGB">FF0000</palette></layer><layer weight="0.5" visible="1"><xform weight="1" spherical="1" coefs="1 0 0 1 0 0"/></layer></jwf-flame>`;
  const g = parseFlames(two).flames[0];
  ok(g.layers.length === 2 && g.layers[1].weight === 0.5, 'jwf-flame layers');
  const xml = flameToXML(g);
  ok(/<jwf-flame/.test(xml) && (xml.match(/<layer /g) || []).length === 2, 'multi-layer written as jwf-flame');
}

// 4) gradients
{
  const map = Array.from({ length: 256 }, (_, i) => `${i} ${255 - i} 0`).join('\n');
  const g = parseGradientFile(map, 'x.map');
  ok(g.length === 1 && g[0].palette[0][0] === 0 && g[0].palette[255][1] === 0, '.map gradient');
  const ugr = 'test {\n gradient: title="t" smooth=no\n index=0 color=255\n index=200 color=16711680\n}';
  const u = parseGradientFile(ugr, 't.ugr');
  ok(u.length === 1 && u[0].palette[0][0] === 255, '.ugr gradient');
}

// 5) filters normalise to os^2
for (const k of KERNEL_NAMES) for (const os of [1, 2, 3]) {
  const f = makeFilter(k, os, 1.0);
  if (f.empty) continue;
  const s = f.w.reduce((a, b) => a + b, 0);
  ok(Math.abs(s - os * os) < 1e-6, `filter ${k} os${os} sum`);
}

// 6) random generator and mutation
for (const st of GENERATORS) {
  const f = goodRandomFlame(st, 10);
  ok(!!f && f.layers[0].xforms.length >= 2, 'generator ' + st);
  const m = mutateFlame(f, 1);
  ok(m.layers[0].xforms.length === f.layers[0].xforms.length, 'mutation keeps xform count');
}

// 7) plot variations: same state and outputs as JWildfire's Java classes (tests/plot_java_cases.jsonl,
//    written by tools/harness/plot/PlotRun.java), formulas round-trip through .flame resources
{
  const { execFileSync } = await import('child_process');
  let r = '';
  try { r = execFileSync(process.execPath, [new URL('../tools/harness/plot/plotcheck.mjs', import.meta.url).pathname, new URL('./plot_java_cases.jsonl', import.meta.url).pathname], { encoding: 'utf8' }); ok(true, 'plot variations match JWildfire'); }
  catch (e) { ok(false, 'plot variations: ' + (e.stdout || e.message).split('\n').slice(0, 4).join(' / ')); }
  const { newFlame, newXForm } = await import('../engine/flame.js');
  const fl = newFlame(); fl.layers[0].xforms.push(newXForm());
  fl.layers[0].xforms[0].variations = [{ name: 'parplot2d_wf', amount: 1, params: { preset_id: -1, umin: 0, umax: 3, vmin: 0, vmax: 3 }, res: { xformula: 'u*cos(v) + param_a/2', yformula: 'sin(u)*v', zformula: '1/2 + u' }, priority: null }];
  const back = parseFlames(flameToXML(fl)).flames[0].layers[0].xforms[0].variations[0];
  ok(back && back.res && back.res.xformula === 'u*cos(v) + param_a/2' && back.res.zformula === '1/2 + u', 'plot formulas round-trip through .flame');
}

// 8) variations written for JWildfire that aren't in its repository yet (tools/jwf_extra, translated by
//    tools/j2js.mjs): same outputs as the Java classes (tests/extra_java_cases.jsonl.gz, tools/build_extra.sh);
//    dynamic parameter lists and the ifs_tile spec resource round-trip through .flame
{
  const { execFileSync } = await import('child_process');
  try { execFileSync(process.execPath, [new URL('../tools/harness/extra/casecheck.mjs', import.meta.url).pathname, new URL('./extra_java_cases.jsonl.gz', import.meta.url).pathname], { encoding: 'utf8' }); ok(true, 'extra variations match the Java'); }
  catch (e) { ok(false, 'extra variations: ' + (e.stdout || e.message).split('\n').slice(0, 4).join(' / ')); }
  const { newFlame, newXForm } = await import('../engine/flame.js');
  const fl = newFlame(); fl.layers[0].xforms.push(newXForm());
  fl.layers[0].xforms[0].variations = [
    { name: 'inversion3D', amount: 1, params: { shape: 1, a: 1.7, b: 0.6, c: 2.5, color_measure: 0, color_low_threshold: 0.3 }, priority: null },
    { name: 'ifs_tile', amount: 1, params: { preset: 0, seed: 0, mode: 1 }, res: { spec: '[2a]C2[x^2-x+2]\n#tile 0 0 0 | 1 -1 0' }, priority: null },
  ];
  const xml = flameToXML(fl);
  const back = parseFlames(xml).flames[0].layers[0].xforms[0].variations;
  ok(back[0].params.a === 1.7 && back[0].params.c === 2.5 && back[0].params.shape === 1, 'inversion3D: parameters shown for shape 1 round-trip');
  ok(!/inversion3D_color_low_threshold/.test(xml), 'inversion3D: hidden parameters are not written (as JWildfire)');
  ok(back[1].res && back[1].res.spec === '[2a]C2[x^2-x+2]\n#tile 0 0 0 | 1 -1 0', 'ifs_tile spec round-trips through .flame');
  ok(/ifs_tile_graph=/.test(xml), 'ifs_tile preset 0 writes its search parameters');
}

console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
