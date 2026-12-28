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

// 7b) the JWildfire variations translated by tools/j2js.mjs with the js.glsl helpers (engine/variations/morevars.js,
//     tools/jwf_more/build.mjs): same outputs as the compiled Java, two cases per class (tests/more_java_cases.jsonl.gz)
{
  const { execFileSync } = await import('child_process');
  try {
    const r = execFileSync(process.execPath, [new URL('../tools/jwf_more/casecheck.mjs', import.meta.url).pathname, new URL('./more_java_cases.jsonl.gz', import.meta.url).pathname,
      new URL('../engine/variations/morevars.js', import.meta.url).pathname], { encoding: 'utf8' });
    ok(true, 'morevars variations match the Java'); console.log('morevars: ' + r.split('\n')[0]);
  } catch (e) { ok(false, 'morevars variations: ' + (e.stdout || e.message).split('\n').slice(0, 4).join(' / ')); }
}

// 7c) the image variations on a real picture (tests/image_java_cases.json, tools/jwf_more/ImageCaseRun.java): the
//     Java decodes a test PNG from the variation's inlined_image resource; the JavaScript gets the same pixels by the
//     bytes' hash, as the browser's decoder hands them over (engine/variations/images.js). Then the picture round-trips
//     through .flame as the same hex text
{
  const fs = await import('fs');
  const IM = await import('../engine/variations/images.js');
  const { XYZPoint } = await import('../engine/variations/varbase.js');
  const T = JSON.parse(fs.readFileSync(new URL('./image_java_cases.json', import.meta.url), 'utf8'));
  const bytes = IM.hexToBytes(T.png);
  IM.registerImages([{ hash: IM.javaBytesHash(bytes), w: T.w, h: T.h, px: Int32Array.from(T.px) }]);
  const names = { ColorMapWFFunc: 'colormap_wf', PostColorMapWFFunc: 'post_colormap_wf', DisplacementMapWFFunc: 'displacemap_wf', PostDisplacementMapWFFunc: 'post_displacemap_wf', PostBumpMapWFFunc: 'post_bumpmap_wf', KaleidoImgFunc: 'kaleidoimg' };
  const pal = Array.from({ length: 256 }, (_, i) => [(i * 37) % 256, (i * 91 + 17) % 256, 255 - (i * 3) % 256]);
  const layer = { getPalette: () => pal }, xf = { getOwner: () => layer };
  const byCls = new Map();
  for (const r of T.cases) { if (!byCls.has(r[0])) byCls.set(r[0], []); byCls.get(r[0]).push(r); }
  let n = 0, bad = 0, first = '';
  for (const [cls, rows] of byCls) {
    const f = createVariation(names[cls]);
    if (!f) { bad += rows.length; first = first || cls + ' missing'; continue; }
    f.setRessource('inlined_image', IM.resourceValue(f, 'inlined_image', T.png));
    let seed = 1;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const ctx = { random: (k) => k === undefined ? rnd() : Math.trunc(rnd() * k), isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
    f.init(ctx, layer, xf, 0.8);
    for (const r of rows) {
      const at = new XYZPoint(), vt = new XYZPoint();
      at.x = ctx.random() * 4 - 2; at.y = ctx.random() * 4 - 2; at.z = ctx.random() - 0.5; at.color = ctx.random();
      vt.x = at.x * 0.3; vt.y = at.y * 0.3; vt.z = at.z; vt.color = at.color;
      f.transform(ctx, xf, at, vt, 0.8);
      const js = [vt.x, vt.y, vt.z, vt.color, vt.rgbColor, vt.redColor, vt.greenColor, vt.blueColor];
      const same = js.every((v, i) => { const w = r[i + 1]; return typeof v === 'boolean' ? v === w : w === null ? Number.isNaN(v) : Math.abs(v - w) <= 1e-9 + 1e-7 * Math.abs(w); });
      n++; if (!same) { bad++; first = first || `${cls}: java ${r.slice(1).join(' ')} / js ${js.join(' ')}`; }
    }
  }
  ok(!bad, `image variations on a test picture: ${n - bad} / ${n} match the Java` + (first ? ' (' + first + ')' : ''));
  console.log(`images: ${n - bad} / ${n} points match the Java`);
  const { newFlame, newXForm } = await import('../engine/flame.js');
  const fl = newFlame(); fl.layers[0].xforms.push(newXForm());
  fl.layers[0].xforms[0].variations = [{ name: 'colormap_wf', amount: 1, params: {}, res: { inlined_image: T.png }, priority: null }];
  const back = parseFlames(flameToXML(fl)).flames[0].layers[0].xforms[0].variations[0];
  ok(back.res && back.res.inlined_image === T.png, 'colormap_wf: an inlined picture round-trips through .flame');
  const own = IM.imagePayload(fl).filter(e => e.bundled === undefined);
  ok(IM.flameImages(fl).length === 1 && own.length === 1 && own[0].w === T.w, 'a flame\'s pictures go to the render workers');
}

// 7d) the variations that read JWildfire's own pictures (tests/bundled_java_cases.json, tools/jwf_more/BundledCaseRun.java):
//     wangtiles on all 105 tile sets and brush_stroke_wf on five brush settings; the Java reads the pictures from
//     JWildfire's class path, the JavaScript from assets/jwildfire (engine/variations/images.js)
{
  const fs = await import('fs');
  await import('../engine/variations/images.js');
  const { XYZPoint } = await import('../engine/variations/varbase.js');
  const T = JSON.parse(fs.readFileSync(new URL('./bundled_java_cases.json', import.meta.url), 'utf8'));
  const pal = Array.from({ length: 256 }, (_, i) => [(i * 37) % 256, (i * 91 + 17) % 256, 255 - (i * 3) % 256]);
  const layer = { getPalette: () => pal }, xf = { getOwner: () => layer };
  const run = (f, rows) => {
    let seed = 1;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const ctx = { random: (k) => k === undefined ? rnd() : Math.trunc(rnd() * k), isPreserveZCoordinate: () => false };
    f.initOnce(ctx, layer, xf, 1); f.init(ctx, layer, xf, 1);
    let bad = 0;
    for (const r of rows) {
      const at = new XYZPoint(), vt = new XYZPoint();
      at.x = ctx.random() * 4 - 2; at.y = ctx.random() * 4 - 2; at.color = ctx.random();
      f.transform(ctx, xf, at, vt, 1);
      if ([vt.x, vt.y, vt.color].some((v, q) => !(Math.abs(v - r[q + 1]) <= 1e-9 + 1e-7 * Math.abs(r[q + 1])))) bad++;
    }
    return bad;
  };
  let n = 0, bad = 0;
  for (let id = 0; id < 105; id++) {
    const rows = T.wangtiles.filter(r => r[0] === id), f = createVariation('wangtiles');
    f.setParameter('id', id);
    bad += run(f, rows); n += rows.length;
  }
  T.brush.cfg.forEach(([ps, bl], k) => {
    const rows = T.brush.rows.filter(r => r[0] === k), f = createVariation('brush_stroke_wf');
    if (bl) f.setRessource('brush_list', bl);
    if (ps) for (const kv of ps.split(';')) { const [a, b] = kv.split('='); f.setParameter(a, +b); }
    bad += run(f, rows); n += rows.length;
  });
  ok(!bad, `wangtiles / brush_stroke_wf on JWildfire's pictures: ${n - bad} / ${n} match the Java`);
  console.log(`bundled pictures: ${n - bad} / ${n} points match the Java`);
}

// 7e) the sub-flame variations (engine/variations/subflame.js, ported by hand): subflame_wf alone on a transform draws
//     its flame (JWildfire's default sub-flame, compared with rendering that flame itself); the others run and keep
//     their flame through .flame
{
  const { FlameIterator } = await import('../engine/iterator.js');
  const { newXForm } = await import('../engine/flame.js');
  const { DFLT_FLAME_XML } = await import('../engine/variations/subflame_xml.js');
  const W = 120, H = 90;
  const render = (f) => { const it = new FlameIterator(f, W, H, 7); const acc = new Float64Array(it.view.rasterW * it.view.rasterH * 4); for (let k = 0; k < 400; k++) it.iterate(4000, acc); return { acc, w: [...it.warnings] }; };
  const corr = (a, b) => { let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0; for (let i = 3; i < a.length; i += 4) { const x = Math.sqrt(a[i]), y = Math.sqrt(b[i]); sa += x; sb += y; saa += x * x; sbb += y * y; sab += x * y; n++; } return (sab - sa * sb / n) / Math.sqrt((saa - sa * sa / n) * (sbb - sb * sb / n)); };
  const A = parseFlames(DFLT_FLAME_XML).flames[0]; A.width = W; A.height = H;
  const mk = (name, params) => { const B = JSON.parse(JSON.stringify(A)); const xf = newXForm(); xf.weight = 1; xf.variations = [{ name, amount: 1, params, res: { flame: DFLT_FLAME_XML }, priority: null }]; B.layers[0].xforms = [xf]; B.layers[0].finalXForms = []; return B; };
  const ra = render(A), rb = render(mk('subflame_wf', { color_mode: -2 }));
  const r = corr(ra.acc, rb.acc);
  ok(!rb.w.length && r > 0.95, `subflame_wf draws its flame as the flame itself renders (r ${r.toFixed(3)})`);
  for (const [name, params] of [['pre_subflame_wf', {}], ['ringsubflame', { hide_outer: 0 }], ['glynns3subfl', { weight: 0.3 }]]) {
    const R = render(mk(name, params));
    let tot = 0; for (let i = 3; i < R.acc.length; i += 4) tot += R.acc[i];
    ok(!R.w.length && tot > 0 && isFinite(tot), `${name} runs its sub-flame`);
  }
  const back = parseFlames(flameToXML(mk('ringsubflame', {}))).flames[0].layers[0].xforms[0].variations[0];
  ok(back.res && back.res.flame === DFLT_FLAME_XML, 'a sub-flame round-trips through .flame');
}

// 7f) camera angles in .flame: JWildfire keeps pitch, yaw and bank ("cam_roll") in radians, roll ("rotate") in degrees;
//     Campfire up to 0.8.8 wrote degrees (cam_pitch, cam_yaw, cam_bank) and still reads those files as it wrote them
{
  const j = parseFlames('<flame version="JWildfire V8.50" size="100 100" cam_pitch="0.9250245035569946" cam_yaw="-0.5" cam_roll="0.25" rotate="30"><xform weight="1" linear="1" coefs="1 0 0 1 0 0"/></flame>').flames[0];
  ok(Math.abs(j.camPitch - 53) < 1e-9 && Math.abs(j.camYaw + 0.5 * 180 / Math.PI) < 1e-9 && Math.abs(j.camBank - 0.25 * 180 / Math.PI) < 1e-9 && j.camRoll === 30, 'JWildfire camera angles: pitch / yaw / bank in radians, roll in degrees');
  const old = parseFlames('<flame version="Campfire 0.8.8" size="100 100" cam_pitch="53" cam_yaw="10" cam_bank="5"><xform weight="1" linear="1" coefs="1 0 0 1 0 0"/></flame>').flames[0];
  ok(old.camPitch === 53 && old.camYaw === 10 && old.camBank === 5, 'Campfire 0.8.8 files keep their camera angles (degrees)');
  const xml = flameToXML(old, '0.8.9');
  const back = parseFlames(xml).flames[0];
  ok(/cam_pitch="0\.925/.test(xml) && !/cam_bank=/.test(xml) && Math.abs(back.camPitch - 53) < 1e-9 && Math.abs(back.camYaw - 10) < 1e-9 && Math.abs(back.camBank - 5) < 1e-9, 'camera angles are written in radians, as JWildfire reads them, and read back');
}

// 7g) the YZ and ZX affines (JWildfire's XY / YZ / ZX edit planes): one step through all six, as
//     TransformationAffineFullStep / TransformationPostAffineStep compose them, and the .flame round trip
{
  const { _compileXForm, _transformPoint } = await import('../engine/iterator.js');
  const { newXForm, newVariation } = await import('../engine/flame.js');
  const m = newXForm({ weight: 1, variations: [newVariation('linear3D', 1)] });
  m.coefs = [0.8, 0.1, -0.2, 0.9, 0.15, -0.1]; m.yz = [0.7, 0.3, -0.4, 0.6, 0.05, 0.2]; m.zx = [0.9, -0.25, 0.35, 0.75, -0.3, 0.12];
  m.post = [1.1, 0.05, 0.1, 0.95, 0.02, 0.03]; m.yzPost = [0.85, -0.15, 0.2, 1.05, -0.07, 0.11]; m.zxPost = [0.95, 0.3, -0.1, 0.8, 0.04, -0.09];
  const ctx = { random: () => 0.5, isPreserveZCoordinate: () => true, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
  const rt = _compileXForm(m, false, ctx, { getXForms: () => [], getFinalXForms: () => [], getPalette: () => [], getWeight: () => 1 }, new Set());
  const src = new XYZPoint(); src.x = 0.37; src.y = -0.21; src.z = 0.44; src.color = 0.5;
  const dst = new XYZPoint();
  _transformPoint(rt, ctx, src, dst, new Float64Array(768));
  const step = (p, xy, yz, zx) => {
    let [x, y, z] = p, n;
    n = [xy[0] * x + xy[2] * y, xy[1] * x + xy[3] * y]; x = n[0]; y = n[1];
    n = [yz[0] * y + yz[2] * z, yz[1] * y + yz[3] * z]; y = n[0]; z = n[1];
    n = [zx[0] * x + zx[2] * z, zx[1] * x + zx[3] * z]; x = n[0]; z = n[1];
    return [x + xy[4] + zx[4], y + xy[5] + yz[4], z + yz[5] + zx[5]];
  };
  const want = step(step([0.37, -0.21, 0.44], m.coefs, m.yz, m.zx), m.post, m.yzPost, m.zxPost);
  ok(Math.abs(dst.x - want[0]) < 1e-12 && Math.abs(dst.y - want[1]) < 1e-12 && Math.abs(dst.z - want[2]) < 1e-12, `YZ / ZX affines and post affines as JWildfire applies them (${dst.x.toFixed(6)}, ${dst.y.toFixed(6)}, ${dst.z.toFixed(6)})`);
  const f = parseFlames('<flame size="100 100"><xform weight="1" linear3D="1" coefs="1 0 0 1 0 0"/></flame>').flames[0];
  Object.assign(f.layers[0].xforms[0], { yz: m.yz, zx: m.zx, yzPost: m.yzPost, zxPost: m.zxPost });
  const xml = flameToXML(f, '0.9.0');
  const g = parseFlames(xml).flames[0].layers[0].xforms[0];
  ok(/yzCoefs="0\.7 0\.3/.test(xml) && /zxPost=/.test(xml) && ['yz', 'zx', 'yzPost', 'zxPost'].every(k => g[k].every((v, i) => Math.abs(v - m[k][i]) < 1e-12)), 'yzCoefs / yzPost / zxCoefs / zxPost written and read back (JWildfire\'s attribute names)');
}

// 7h) depth of field: JWildfire's FlameRendererView DOF code with its own blur shapes, on seeded camera-space points
//     (tools/harness/dof, saved in tests/dof_java_cases.json); the .flame attributes; a render with each shape
{
  const { createDOF } = await import('../engine/dof.js');
  const { DOF_SHAPES, applyDOFShapeDefaults } = await import('../engine/dofshapes.js');
  const { newFlame, newXForm, newVariation, is3dProjectionRequired } = await import('../engine/flame.js');
  const { ensureFlameImages } = await import('../engine/variations/images.js');
  const G = JSON.parse(fs.readFileSync(path.join(here, 'dof_java_cases.json'), 'utf8'));
  const cases = [];
  let cur = null;
  for (const line of G.cases.split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'case') cur = { id: t[1], shape: t[2], seed: +t[3], set: {}, pts: [] };
    else if (t[0] === 'set') cur.set[t[1]] = +t[2];
    else if (t[0] === 'pt') cur.pts.push(t.slice(1).map(Number));
    else if (t[0] === 'end') cases.push(cur);
  }
  const java = new Map(G.java.map(o => [o.case, o]));
  const close = (a, b) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const byShape = new Map();
  for (const c of cases) {
    let seed = c.seed | 0;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296.0; };
    const ctx = { random: (n) => n === undefined ? rnd() : Math.trunc(rnd() * n), isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0, getRandGen: () => ({ random: rnd }) };
    const S = c.set, f = { camDOF: S.camDOF, newCamDOF: !!S.newCamDOF, camZ: S.camZ || 0, focusX: S.focusX || 0, focusY: S.focusY || 0, focusZ: S.focusZ || 0, camDOFArea: S.camDOFArea ?? 0.5, camDOFExponent: S.camDOFExponent ?? 2, camDOFShape: c.shape, camDOFScale: S.camDOFScale ?? 1, camDOFAngle: S.camDOFAngle || 0, camDOFFade: S.camDOFFade || 0 };
    for (let i = 1; i <= 6; i++) f['camDOFParam' + i] = S['p' + i] || 0;
    const dof = createDOF(f, ctx, rnd, new Set());
    const o = new Float64Array(2), J = java.get(c.id);
    let good = !!dof && !!J && !J.error;
    if (good) c.pts.forEach((p, i) => { dof.apply(p[0], p[1], p[2], p[3], o); if (!close(o[0], J.out[i][0]) || !close(o[1], J.out[i][1])) good = false; });
    byShape.set(c.shape, (byShape.get(c.shape) ?? true) && good);
  }
  for (const [shape, good] of byShape) ok(good, `DOF ${shape}: as JWildfire on ${cases.filter(c => c.shape === shape).length * 40} points (legacy and new DOF, rotation, fade, scale, parameters)`);
  // file attributes and defaults
  const j = parseFlames('<flame version="JWildfire V8" size="100 100" cam_dof="0.4" new_dof="1" cam_xfocus="0.2" cam_yfocus="-0.1" cam_zfocus="0.3" cam_dof_area="0.3" cam_dof_exponent="1.5" cam_dof_shape="FLOWER" cam_dof_scale="1.5" cam_dof_rotate="30" cam_dof_fade="0" cam_dof_param1="0.4" cam_dof_param2="7"><xform weight="1" linear3D="1" coefs="1 0 0 1 0 0"/></flame>').flames[0];
  const back = parseFlames(flameToXML(j, '0.9.1')).flames[0];
  ok(['camDOF', 'newCamDOF', 'focusX', 'focusY', 'focusZ', 'camDOFArea', 'camDOFExponent', 'camDOFShape', 'camDOFScale', 'camDOFAngle', 'camDOFFade', 'camDOFParam1', 'camDOFParam2'].every(k => back[k] === j[k]) && j.camDOFShape === 'FLOWER' && j.newCamDOF === true && j.focusZ === 0.3, 'DOF attributes read and written back (cam_dof, new_dof, cam_?focus, cam_dof_*)');
  const off = flameToXML(parseFlames('<flame size="10 10"><xform weight="1" linear="1" coefs="1 0 0 1 0 0"/></flame>').flames[0], '0.9.1');
  const plain = parseFlames('<flame size="10 10" cam_dof="0.2" cam_dof_shape="NOPE"><xform weight="1" linear="1" coefs="1 0 0 1 0 0"/></flame>').flames[0];
  ok(!/dof|focus/.test(off) && plain.camDOFShape === 'BUBBLE' && plain.camDOFScale === 1 && plain.camDOFFade === 1 && is3dProjectionRequired(plain), 'DOF off: nothing written; an unknown shape reads as the bubble with its defaults (scale 1, fade 1); DOF turns the 3D camera on');
  // a small render with every shape (sub-flame included: its flame is JWildfire's default sub-flame)
  for (const name of Object.keys(DOF_SHAPES)) {
    const f = newFlame(); f.width = 64; f.height = 48; f.pixelsPerUnit = 20; f.camPitch = 40; f.camDOF = 0.6; f.newCamDOF = true; f.camDOFArea = 0.2;
    applyDOFShapeDefaults(f, name);
    const L = f.layers[0];
    L.xforms = [newXForm({ weight: 1, coefs: [0.5, 0, 0, 0.5, 0.5, 0], variations: [newVariation('linear3D', 1)] }), newXForm({ weight: 1, coefs: [0.5, 0, 0, 0.5, -0.5, 0.3], variations: [newVariation('julia3D', 0.8)] })];
    await ensureFlameImages(f);
    const it = new FlameIterator(f, 64, 48, 5);
    const acc = new Float32Array(it.view.rasterW * it.view.rasterH * 4);
    it.iterate(20000, acc);
    let hits = 0, finite = true;
    for (let i = 3; i < acc.length; i += 4) { hits += acc[i]; if (!Number.isFinite(acc[i - 1])) finite = false; }
    ok(it.dof && it.dof.shape === name && hits > 1000 && finite && !it.warnings.size, `DOF ${name}: renders (${hits} hits${it.warnings.size ? ', ' + [...it.warnings] : ''})`);
  }
}

// 7i) solid rendering: JWildfire's NormalsCalculator, AOCalculator, ShadowCalculator + LightViewCalculator, the
//     lighting of LogDensityFilter.addSolidColors (with its interpolated materials) and the post DOF on a synthetic
//     raster (tools/harness/solid, SolidRun.java, saved in tests/solid_java_cases.json); the inputs are made here as
//     there, with arithmetic only
{
  const S = await import('../engine/solid.js');
  const J = JSON.parse(fs.readFileSync(path.join(here, 'solid_java_cases.json'), 'utf8'));
  const W = 40, H = 30, n = W * H, ZMIN = S.ZMIN;
  const view = { rasterW: W, rasterH: H };
  const mk = (sizes) => new S.SolidRaster(view, { mode: 'full', shadowSizes: sizes });
  const R = mk([256, 256]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x, u = x / (W - 1), v = y / (H - 1);
    if ((x * 7 + y * 13) % 17 === 0) continue;
    const X = 2 * u - 1 + 0.1 * v, Y = 2 * v - 1, Z = 0.5 * (X * X - Y * Y) + 0.2 * u * v;
    R.ox[c] = X; R.oy[c] = Y; R.oz[c] = Z; R.z[c] = (Z * 0.8 + 0.3 * Y) * 40.0;
    R.r[c] = 255 * u; R.g[c] = 255 * v; R.b[c] = 128; R.mat[c] = ((x * 3 + y * 5) % 7) / 3.5;
  }
  const flame = (shadowType, smooth, ao, blur) => {
    const f = { ...S.solidDefaults(), solidRendering: true, solidAo: ao, solidAoBlurRadius: blur, solidAoSearchRadius: 5.0, solidAoIntensity: 0.8, solidShadowType: shadowType, solidShadowSmoothRadius: smooth, solidShadowmapSize: 256, solidShadowmapBias: 0.02, bgColor: [10, 20, 30], balanceRed: 1, balanceGreen: 1, balanceBlue: 1 };
    Object.assign(f.solidLights[1], { castShadows: true, red: 0.9, green: 0.6, blue: 0.3 });
    f.solidMaterials.push({ ...S.newMaterial(), ambient: 0.3, diffuse: 0.9, phong: 0.8, phongSize: 12, phongRed: 1, phongGreen: 0.8, phongBlue: 0.6, reflMapIntensity: 0.25, lightDiffFunc: 'COSA_HALVE' });
    f.solidMaterials.push({ ...S.newMaterial(), lightDiffFunc: 'COSA_SQUARE' });
    return f;
  };
  const eq = (a, b, tol = 0) => (a === null && b === ZMIN) || (a !== null && b !== ZMIN && (tol ? Math.abs(a - b) <= tol * Math.max(1, Math.abs(a)) : Math.fround(a) === Math.fround(b)));
  const cmp = (javaArr, jsArr, tol) => { let bad = 0; for (let c = 0; c < n; c++) if (!eq(javaArr[c], jsArr[c], tol)) bad++; return bad; };
  const N = S.computeNormals(R);
  ok(cmp(J.normals.nx, N.nx) + cmp(J.normals.ny, N.ny) + cmp(J.normals.nz, N.nz) === 0, `solid: normals as JWildfire's NormalsCalculator (${n} cells, with holes and edges)`);
  for (const blur of [1.5, 0.3]) {
    const ao = S.computeAO(flame('OFF', 0, true, blur), R, N);
    const bad = cmp(J['ao_' + blur], ao);
    ok(bad === 0, `solid: ambient occlusion as JWildfire's AOCalculator, ${blur >= 0.42 ? 'with' : 'without'} its blur (${n - bad} / ${n} cells)`);
  }
  for (const st of ['FAST', 'SMOOTH']) {
    const f = flame(st, st === 'SMOOTH' ? 12.0 : 2.0, true, 1.5), lv = S.lightView(f), Jst = J['shadow_' + st];
    ok(lv.every((l, i) => l.dir.every((v, k) => v === Jst.dirs[i][k])), `solid: light directions as LightViewCalculator (${st})`);
    const Rs = mk([256, 256]);
    for (const k of ['ox', 'oy', 'oz', 'z', 'r', 'g', 'b', 'mat']) Rs[k].set(R[k]);
    for (let i = 0; i < 2; i++) {
      const a = lv[i].m;
      for (let k = 0; k < 45000; k++) {
        const s = (k * 0.6180339887498949) % 1.0, t = (k * 0.7548776662466927) % 1.0;
        let X = 2 * s - 1 + 0.1 * t, Y = 2 * t - 1, Z = 0.5 * (X * X - Y * Y) + 0.2 * s * t;
        if (k % 7 === 0) { X = X * 0.4 + 0.1; Y = Y * 0.4 - 0.1; Z = Z + 0.6; }
        Rs.plotShadow(i, X * a[0] + Y * a[1] + Z * a[2], X * a[3] + Y * a[4] + Z * a[5], X * a[6] + Y * a[7] + Z * a[8]);
      }
    }
    const vis = S.computeShadows(f, Rs);
    let bad = 0, shadowed = 0;
    for (let i = 0; i < 2; i++) for (let c = 0; c < n; c++) { if (Math.abs(vis[i][c] - Jst['v' + i][c]) > 1e-6) bad++; if (Jst['v' + i][c] < 0.999) shadowed++; }
    ok(bad === 0 && shadowed > 50, `solid: ${st.toLowerCase()} shadows as JWildfire's ShadowCalculator (2 lights, ${shadowed} cells in some shadow, ${2 * n - bad} / ${2 * n} cells)`);
    const ao = S.computeAO(f, Rs, N), out = [0, 0, 0];
    let badC = 0, lit = 0;
    for (let c = 0; c < n; c++) {
      if (N.nx[c] === ZMIN) continue;
      S.shadeCell(f, c, Rs, N, ao, vis, lv, out);
      lit++;
      if ([Jst.r[c], Jst.g[c], Jst.b[c]].some((v, k) => Math.abs(v - out[k]) > 1e-6 * Math.max(1, Math.abs(v)))) badC++;
    }
    ok(badC === 0, `solid: lighting as LogDensityFilter.addSolidColors (3 materials and their blends, 2 lights, AO, ${st.toLowerCase()} shadows: ${lit - badC} / ${lit} cells)`);
  }
  for (const kern of ['SINEPOW15', 'GAUSSIAN']) {
    const f = { ...S.solidDefaults(), postBokehFilterKernel: kern, postBokehIntensity: 0.4, postBokehActivation: 0.1 };
    const mkImg = () => {
      const img = new Uint8ClampedArray(n * 4), dof = new Float32Array(n);
      for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
        let r = (j * 37 + i * 11) % 256, g = (j * 13 + i * 29) % 256, b = ((j + i) % 3 === 0) ? 0 : 200;
        if ((j * 5 + i * 3) % 11 === 0) r = g = b = 0;
        const o = (i * W + j) * 4; img[o] = r; img[o + 1] = g; img[o + 2] = b; img[o + 3] = 255;
        dof[i * W + j] = ((j * 3 + i) % 9) * 0.13;
      }
      return { img, dof };
    };
    const A = mkImg(); S.postDOF(f, A.img, A.dof, W, H, true);
    const B = mkImg(); S.postDOF(f, B.img, B.dof, W, H, false);
    const Jp = J['postdof_' + kern];
    let bad = 0, off = 0;
    for (let c = 0; c < n; c++) for (let k = 0; k < 3; k++) { if (A.img[c * 4 + k] !== Jp[c * 3 + k]) bad++; off = Math.max(off, Math.abs(B.img[c * 4 + k] - Jp[c * 3 + k])); }
    ok(bad === 0 && off <= 1, `solid: post DOF and bokeh as JWildfire's PostDOFCalculator (${kern}: exact; the fast kernel table within ${off} colour level${off === 1 ? '' : 's'})`);
  }
}

// 7j) solid rendering end to end: the render workers' records merged on the main side give the same z-buffer as
//     plotting directly; the shadow maps' scales from a probe; a solid flame renders, with shadows and with DOF;
//     transform material and .flame round trip
{
  const S = await import('../engine/solid.js');
  const { newFlame, newXForm, newVariation } = await import('../engine/flame.js');
  const mkFlame = () => {
    const f = newFlame(); f.width = 96; f.height = 72; f.pixelsPerUnit = 30; f.camPitch = 35; f.camYaw = 20;
    f.solidRendering = true; S.applySolidRenderingDefaults(f);
    const L = f.layers[0];
    L.xforms = [newXForm({ weight: 1, coefs: [0.5, 0, 0, 0.5, 0.5, 0], material: 0.6, materialSpeed: 0.2, variations: [newVariation('spherical3D', 1)] }),
      newXForm({ weight: 1, coefs: [0.5, 0, 0, 0.5, -0.5, 0.3], variations: [newVariation('linear3D', 1)] }), newXForm({ weight: 0.5, coefs: [0.5, 0, 0, 0.5, 0, -0.5], variations: [newVariation('bubble', 0.6)] })];
    return f;
  };
  const f = mkFlame();
  f.solidShadowType = 'FAST';
  const run = (mode, bounds, n) => { const it = new FlameIterator(f, 96, 72, 11, { solid: { mode, bounds } }); const acc = new Float64Array(it.view.rasterW * it.view.rasterH * 4); for (let k = 0; k < n; k++) it.iterate(5000, acc); return it; };
  const probe = new FlameIterator(f, 96, 72, 3, { solid: { mode: 'probe' } });
  for (let k = 0; k < 50 && !probe.solidR.bounds().every((b, i) => b || !probe.solidR.maps[i]); k++) probe.iterate(2000, null);
  const bounds = probe.solidR.bounds();
  ok(bounds[0] && bounds[0].xs > 0 && bounds[1] === null, 'solid: the probe fixes the shadow map scales (the light that casts shadows has one, the other none)');
  const A = run('full', bounds, 30), B = run('records', bounds, 30);
  const M = new S.SolidRaster(A.view, { mode: 'full', shadowSizes: S.shadowMapSizes(f, 1), bounds });
  M.merge(B.solidR.takeRecords());
  let same = true;
  for (const k of ['z', 'r', 'g', 'b', 'ox', 'oy', 'oz', 'mat']) for (let c = 0; c < A.solidR.n; c++) if (!Object.is(A.solidR[k][c], M[k][c])) { same = false; break; }
  for (let c = 0; same && c < M.maps[0].z.length; c++) if (A.solidR.maps[0].z[c] !== M.maps[0].z[c]) same = false;
  let filled = 0; for (let c = 0; c < A.solidR.n; c++) if (A.solidR.z[c] > S.ZMIN) filled++;
  ok(same && filled > 500, `solid: worker records merged = the z-buffer and shadow map plotted directly (${filled} cells)`);
  let mats = new Set(); for (let c = 0; c < A.solidR.n; c++) if (A.solidR.z[c] > S.ZMIN) mats.add(Math.round(A.solidR.mat[c] * 100));
  ok(mats.size > 3, 'solid: points carry their transforms\' materials (material / material_speed)');
  for (const [label, set] of [['plain', (g) => { }], ['smooth shadows', (g) => { g.solidShadowType = 'SMOOTH'; }], ['DOF (post bokeh)', (g) => { g.camDOF = 0.3; g.newCamDOF = true; g.camDOFArea = 0.1; }], ['no AO, transparent', (g) => { g.solidAo = false; g.bgTransparency = true; }]]) {
    const g = mkFlame(); set(g);
    const it = new FlameIterator(g, 96, 72, 5);
    const acc = new Float64Array(it.view.rasterW * it.view.rasterH * 4);
    while (it.samples < 30 * it.view.rasterW * it.view.rasterH) it.iterate(20000, acc);
    const img = toneMap(g, acc, it.view, achievedDensity(it.samples, it.view));
    let lit = 0, finite = true;
    for (let i = 0; i < img.length; i += 4) { if (img[i] + img[i + 1] + img[i + 2] > 30) lit++; if (img[i] !== img[i]) finite = false; }
    ok(finite && lit > 300 && !it.warnings.size, `solid: a ${label} solid flame renders (${lit} lit pixels)`);
  }
  // light globes (Campfire): point lights with a visible glow
  {
    const g = mkFlame();
    const it = new FlameIterator(g, 96, 72, 5);
    const acc = new Float64Array(it.view.rasterW * it.view.rasterH * 4);
    while (it.samples < 30 * it.view.rasterW * it.view.rasterH) it.iterate(20000, acc);
    const v = it.view, Rr = it.solidR;
    const img0 = toneMap(g, acc, v, achievedDensity(it.samples, v));
    const g0 = JSON.parse(JSON.stringify(g)); g0.solidGlobes = [];
    ok(toneMap(g0, acc, v, achievedDensity(it.samples, v)).every((x, i) => x === img0[i]), 'globes: a flame without globes shades as before');
    // a globe far away against a distant light's direction (where the light comes from) lights a surface exactly as
    // that light does
    const L = { ...S.newLight(), altitude: 40, azimuth: 70, intensity: 0.7, red: 1, green: 1, blue: 1, castShadows: false };
    const d = S.lightView({ solidLights: [L] })[0].dir;
    const nn = Math.hypot(d[0] + 0.2, d[1], d[2] + 0.3);
    const R1 = { ox: [0.1], oy: [-0.2], oz: [0.3], r: [180], g: [120], b: [90], mat: [0] }, N1 = { nx: [(d[0] + 0.2) / nn], ny: [d[1] / nn], nz: [(d[2] + 0.3) / nn] };
    // (the normals point into the surface: a lit surface's normal runs along the light's direction)
    const base = { ...S.solidDefaults(), solidAo: false, balanceRed: 1, balanceGreen: 1, balanceBlue: 1, bgColor: [0, 0, 0] };
    const a = [0, 0, 0], b = [0, 0, 0];
    S.shadeCell({ ...base, solidLights: [L], solidGlobes: [] }, 0, R1, N1, null, null, S.lightView({ solidLights: [L] }), a);
    S.shadeCell({ ...base, solidLights: [], solidGlobes: [{ ...S.newGlobe(), x: 0.1 - d[0] * 1e5, y: -0.2 - d[1] * 1e5, z: 0.3 - d[2] * 1e5, intensity: 0.7, reach: 1e12, red: 1, green: 1, blue: 1 }] }, 0, R1, N1, null, null, [], b);
    ok(a.every((x, i) => Math.abs(x - b[i]) < 1e-6) && a[0] > 100, 'globes: a far globe lights a surface as a distant light from that direction does');
    // tapping the image finds a surface point and a normal towards the camera; a globe there is drawn
    const h = S.pickSurface(Rr, v, v.rasterW / 2, v.rasterH / 2, 8);
    const m = v.m;
    ok(h && h.p.every(Number.isFinite) && Math.abs(Math.hypot(...h.n) - 1) < 1e-6 && m[2] * h.n[0] + m[5] * h.n[1] + m[8] * h.n[2] >= 0, 'globes: picking finds the surface under a point, with its normal towards the camera');
    const off = 0.05 * v.camW, gG = JSON.parse(JSON.stringify(g));
    gG.solidLights.forEach(q => q.intensity = 0);
    const G = { ...S.newGlobe(), x: h.p[0] + h.n[0] * off, y: h.p[1] + h.n[1] * off, z: h.p[2] + h.n[2] * off, intensity: 3, reach: 0.2 * v.camW, size: 0.03 * v.camW, red: 1, green: 0.5, blue: 0.2 };
    gG.solidGlobes = [G];
    const lum = (im, x, y) => { const o = (y * v.imageW + x) * 4; return im[o] + im[o + 1] + im[o + 2]; };
    const c = S.projectPoint(v, G.x, G.y, G.z), cx = Math.round((c.fx - v.borderWidth) / v.os), cy = Math.round((c.fy - v.borderWidth) / v.os);
    const imgG = toneMap(gG, acc, v, achievedDensity(it.samples, v));
    const gH = JSON.parse(JSON.stringify(gG)); gH.solidGlobes[0].visible = false;
    const imgH = toneMap(gH, acc, v, achievedDensity(it.samples, v));
    const gN = JSON.parse(JSON.stringify(gG)); gN.solidGlobes = [];
    const imgN = toneMap(gN, acc, v, achievedDensity(it.samples, v));
    let litNear = 0, lit0 = 0;
    for (let y = 0; y < v.imageH; y++) for (let x = 0; x < v.imageW; x++) { litNear += lum(imgH, x, y); lit0 += lum(imgN, x, y); }
    ok(lum(imgG, cx, cy) > 450 && lum(imgG, cx, cy) > lum(imgH, cx, cy) + 100, 'globes: a visible globe is drawn as a bright ball where it is');
    ok(litNear > lit0 * 1.2, 'globes: a globe lights the surfaces around it (hidden or not)');
    // a globe behind a surface: its ball is hidden
    const gB = JSON.parse(JSON.stringify(gG)); gB.solidGlobes[0] = { ...G, x: h.p[0] - h.n[0] * off, y: h.p[1] - h.n[1] * off, z: h.p[2] - h.n[2] * off, intensity: 0.001 };
    const cb = S.projectPoint(v, gB.solidGlobes[0].x, gB.solidGlobes[0].y, gB.solidGlobes[0].z);
    const imgB = toneMap(gB, acc, v, achievedDensity(it.samples, v));
    const bx = Math.round((cb.fx - v.borderWidth) / v.os), by = Math.round((cb.fy - v.borderWidth) / v.os);
    ok(Math.abs(lum(imgB, bx, by) - lum(imgN, bx, by)) < 6, 'globes: a globe behind a surface isn\'t seen');
    // a large globe's glow ends without an edge (no visible square around it)
    {
      const { computeView: cv } = await import('../engine/iterator.js');
      const fg = mkFlame(); fg.width = 1000; fg.height = 1000; fg.pixelsPerUnit = 200; fg.bgColor = [0, 0, 0];
      const vg = cv(fg, 1000, 1000), Rg = new S.SolidRaster(vg, { mode: 'full' });
      let worst = 0;
      for (const [size, glow] of [[0.25, 4], [0.6, 2]]) {
        fg.solidGlobes = [{ ...S.newGlobe(), x: 0.4, y: 0.3, z: 0, size, glow }];
        const im = S.solidImage(fg, Rg, vg, null, true);
        const c0 = S.projectPoint(vg, 0.4, 0.3, 0), e0 = S.projectPoint(vg, 0.4 + size * vg.m[0], 0.3 + size * vg.m[3], size * vg.m[6]);
        const gx = (c0.fx - vg.borderWidth) / vg.os, gy = (c0.fy - vg.borderWidth) / vg.os, rp = Math.hypot(e0.fx - c0.fx, e0.fy - c0.fy) / vg.os;
        for (let y = 1; y < 1000; y++) for (let x = 1; x < 1000; x++) {
          if (Math.hypot(x - gx, y - gy) < rp * 4) continue;
          const o = (y * 1000 + x) * 4;
          worst = Math.max(worst, Math.abs(im[o] - im[o - 4]), Math.abs(im[o] - im[o - 4000]));
        }
      }
      ok(worst <= 1, 'globes: the glow fades out smoothly (largest step in its outer part: ' + worst + ')');
    }
    // globe shadows: cube maps. A box on a floor, a globe above and beside it (points plotted directly)
    {
      const boxScene = (type, cast, records) => {
        const fb = newFlame(); fb.width = 200; fb.height = 150; fb.pixelsPerUnit = 35; fb.camPitch = 50; fb.camYaw = 20;
        fb.solidRendering = true; S.applySolidRenderingDefaults(fb); fb.solidAo = false;
        fb.layers[0].xforms = [newXForm({ variations: [newVariation('linear3D', 1)] })];
        fb.solidLights.forEach(q => { q.intensity = 0.1; q.castShadows = false; });
        fb.solidMaterials[0].ambient = 0.25; fb.solidShadowType = type;
        fb.solidGlobes = [{ ...S.newGlobe(), x: 0.9, y: 0.7, z: 1.4, intensity: 3, reach: 1.5, size: 0.06, castShadows: cast, shadowIntensity: 0.9 }];
        const itb = new FlameIterator(fb, 200, 150, 1, { solid: { mode: records ? 'records' : 'full' } });
        itb.curP = { material: 0, receiveOnlyShadows: false };
        let sd = 12345; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        const plot = (x, y, z) => itb.projectSolid({ x, y, z, redColor: 200, greenColor: 200, blueColor: 200 }, null, 1);
        for (let k = 0; k < 400000; k++) plot(rnd() * 5 - 2.5, rnd() * 5 - 2.5, 0);
        for (let k = 0; k < 200000; k++) { const a = rnd() * 0.8 - 0.4, b = rnd() * 0.8 - 0.4, c = rnd() * 0.8 + 0.1, fc = Math.floor(rnd() * 5);
          plot(...(fc === 0 ? [a, b, 0.9] : fc === 1 ? [0.4, a, c] : fc === 2 ? [-0.4, a, c] : fc === 3 ? [a, 0.4, c] : [a, -0.4, c])); }
        return { fb, it: itb };
      };
      const off = boxScene('OFF', false), on = boxScene('FAST', true), soft = boxScene('SMOOTH', true);
      ok(S.withShadows(on.fb) && on.it.solidR.maps.length === 3 && on.it.solidR.maps[2].cube && S.shadowMapSizes(on.fb, 1)[2].cube > 0, 'globe shadows: a globe that casts shadows gets a cube map after the lights\' maps');
      // the floor cells whose way to the globe crosses the box (the shadow), and the rest of the floor near the globe
      const Gp = [0.9, 0.7, 1.4], hitsBox = (P) => {
        let t0 = 0, t1 = 1;
        for (const [k, lo, hi] of [[0, -0.4, 0.4], [1, -0.4, 0.4], [2, 0.1, 0.9]]) {
          const d = Gp[k] - P[k];
          if (Math.abs(d) < 1e-12) { if (P[k] < lo || P[k] > hi) return false; continue; }
          let a = (lo - P[k]) / d, b = (hi - P[k]) / d; if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
        }
        return true;
      };
      const floorMeans = (sc) => {
        const Rb = sc.it.solidR, v2 = sc.it.view, img = S.solidImage(sc.fb, Rb, v2, null, true);
        let sh = 0, nsh = 0, li = 0, nli = 0;
        for (let y = 0; y < v2.imageH; y++) for (let x = 0; x < v2.imageW; x++) {
          const c = (y * v2.os + v2.borderWidth) * Rb.W + x * v2.os + v2.borderWidth;
          if (Rb.oz[c] !== 0) continue;
          const P = [Rb.ox[c], Rb.oy[c], 0], o = (y * v2.imageW + x) * 4, l = img[o] + img[o + 1] + img[o + 2];
          if (hitsBox(P)) { sh += l; nsh++; } else if (Math.hypot(P[0] - 0.9, P[1] - 0.7) < 1.5) { li += l; nli++; }
        }
        return { shadow: sh / nsh, lit: li / nli, n: nsh };
      };
      const mOff = floorMeans(off), mOn = floorMeans(on), mSoft = floorMeans(soft);
      // the globe's own share of the light there (without it: the ambient and the dim distant lights)
      const none = boxScene('OFF', false); none.fb.solidGlobes[0].intensity = 0;
      const mNone = floorMeans(none), share = (m) => (m.shadow - mNone.shadow) / (mOff.shadow - mNone.shadow);
      ok(mOn.n > 200 && share(mOn) < 0.25 && share(mSoft) < 0.45, `globe shadows: the floor behind the box is in shadow (the globe's light left: fast ${share(mOn).toFixed(2)}, smooth ${share(mSoft).toFixed(2)})`);
      ok(Math.abs(mOn.lit - mOff.lit) < mOff.lit * 0.05, 'globe shadows: the floor the globe sees stays lit (' + (mOn.lit / mOff.lit).toFixed(3) + ')');
      // the box face towards the globe (x = 0.4) doesn't shadow itself
      const faceMean = (sc) => { const Rb = sc.it.solidR, v2 = sc.it.view, img = S.solidImage(sc.fb, Rb, v2, null, true); let t = 0, n = 0;
        for (let y = 0; y < v2.imageH; y++) for (let x = 0; x < v2.imageW; x++) { const c = (y * v2.os + v2.borderWidth) * Rb.W + x * v2.os + v2.borderWidth;
          if (Math.abs(Rb.ox[c] - 0.4) > 1e-6) continue; const o = (y * v2.imageW + x) * 4; t += img[o] + img[o + 1] + img[o + 2]; n++; } return n ? t / n : -1; };
      const fOff = faceMean(off), fOn = faceMean(on);
      ok(fOff > 0 && Math.abs(fOn - fOff) < fOff * 0.08, 'globe shadows: the box face towards the globe doesn\'t shadow itself (' + (fOn / fOff).toFixed(3) + ')');
      // the render workers' records carry the cube maps (records mode = plotted directly)
      const rec = boxScene('FAST', true, true), M = new S.SolidRaster(rec.it.view, { mode: 'full', shadowSizes: S.shadowMapSizes(rec.fb, 1) });
      M.merge(rec.it.solidR.takeRecords());
      ok(M.maps[2].z.every((z, k) => z === on.it.solidR.maps[2].z[k]), 'globe shadows: the workers\' records rebuild the cube map exactly');
      // cubeCell: the six faces and their corners stay in their own cells
      const Sz = 64, seen = new Set();
      for (const d of [[1, 0.2, -0.3], [-1, 0.2, -0.3], [0.2, 1, 0.3], [0.2, -1, 0.3], [0.1, 0.2, 1], [0.1, 0.2, -1], [1, 1, 1], [-1, -1, -1], [1, -0.999, 0.999]]) {
        const k = S.cubeCell(...d, Sz); seen.add(Math.floor((k % (6 * Sz)) / Sz)); if (!(k >= 0 && k < 6 * Sz * Sz)) seen.add('bad');
      }
      ok(!seen.has('bad') && seen.size === 6 && S.cubeCell(0, 0, 0, Sz) === -1, 'globe shadows: every direction lands in one of the six faces');
    }
    // .flame: Campfire's attributes, read back the same; none written without globes
    const { flameToXML: toX, parseFlames: pf } = await import('../engine/flamexml.js');
    const back = pf(toX(gG)).flames[0];
    ok(JSON.stringify(back.solidGlobes) === JSON.stringify(gG.solidGlobes) && !/sld_render_globe/.test(toX(g0)), 'globes: saved and read back; a flame without globes writes none');
  }
  // the renderers' fast AO and smooth shadows (exact: false): kept between images, only cells near changes worked out
  // again, which must give what a fresh pass gives; close to the exact (JWildfire) form up to the jitter's noise
  {
    const g = mkFlame(); g.solidShadowType = 'SMOOTH'; g.solidShadowSmoothRadius = 3;
    const it = new FlameIterator(g, 96, 72, 9), R = it.solidR;
    for (let k = 0; k < 8; k++) it.iterate(5000, null);
    let N = S.computeNormals(R);
    S.computeAO(g, R, N, false);
    for (let k = 0; k < 4; k++) it.iterate(5000, null);
    let changed = 0; for (let c = 0; c < R.n; c++) changed += R.changed[c];
    N = S.computeNormals(R);
    const inc = S.computeAO(g, R, N, false).slice();
    R.aoCache = null;
    const fresh = S.computeAO(g, R, N, false), exact = S.computeAO(g, R, N, true);
    let same = true, d = 0, m = 0, cnt = 0;
    for (let c = 0; c < R.n; c++) if (N.nx[c] !== S.ZMIN) { if (inc[c] !== fresh[c]) same = false; d += Math.abs(fresh[c] - exact[c]); m += exact[c]; cnt++; }
    ok(same && changed > 50 && cnt > 500, `solid: fast AO after more points (${changed} cells changed) = AO worked out afresh (${cnt} cells)`);
    ok(d / cnt < 0.1 * (m / cnt) + 1e-4, `solid: fast AO close to JWildfire's (mean difference ${(d / cnt).toExponential(2)}, mean AO ${(m / cnt).toExponential(2)})`);
    const v1 = S.computeShadows(g, R, N, false), v0 = S.computeShadows(g, R);
    let sd = 0; for (let i = 0; i < v0.length; i++) if (v0[i]) for (let c = 0; c < R.n; c++) if (N.nx[c] !== S.ZMIN) sd = Math.max(sd, Math.abs(v0[i][c] - v1[i][c]));
    ok(v0.some(v => v) && sd < 1e-5, `solid: smooth shadows split into row and column passes = JWildfire's 2D loop (max difference ${sd.toExponential(1)})`);
  }
  // GPU solid rendering (engine/gpu): the flame isn't sent to the CPU, the walker's material is state slot 0, and
  // the buffers a GPU render reads back (z with an RGBA stride, interleaved attributes, shadow maps in texel order)
  // load into the finisher's raster as the same z-buffer and shadow map
  {
    const G = await import('../engine/gpu/glslgen.js');
    ok(G.gpuUnsupportedReason(f) === null, 'solid on GPU: a solid flame with GPU variations runs on the GPU');
    const pk = G.packLayer(f, f.layers[0]), src = G.iterateShader(f, pk);
    ok(pk.solid && pk.stateInit[0] === 0 && /W_st0 = rnd\(\)/.test(src) && /nmat = W_st0 \* PAR\(40\) \+ PAR\(41\)/.test(src) && Math.abs(pk.par[40] - 0.6) < 1e-6 && Math.abs(pk.par[41] - 0.6 * 0.8 * 0.5) < 1e-6, 'solid on GPU: material1 / material2 packed, the material moves with the walker');
    const plain = mkFlame(); plain.solidRendering = false;
    ok(!G.packLayer(plain, plain.layers[0]).solid && !/nmat/.test(G.iterateShader(plain, G.packLayer(plain, plain.layers[0]))), 'solid on GPU: a flame without solid rendering has no material state');
    const R0 = A.solidR, n = R0.n, Z = new Float32Array(n * 4), GA = new Float32Array(n * 4), GB = new Float32Array(n * 4);
    for (let c = 0; c < n; c++) { Z[c * 4] = R0.z[c]; GA.set([R0.r[c], R0.g[c], R0.b[c], R0.mat[c]], c * 4); GB.set([R0.ox[c], R0.oy[c], R0.oz[c], 0], c * 4); }
    const m0 = R0.maps[0], S0 = m0.size, T = new Float32Array(S0 * S0);
    for (let px = 0; px < S0; px++) for (let py = 0; py < S0; py++) T[py * S0 + px] = m0.z[px * S0 + py];
    const L = new S.SolidRaster(A.view, { mode: 'full', shadowSizes: S.shadowMapSizes(f, 1), bounds });
    S.loadGPURaster(L, { z: Z, zStride: 4, A: GA, B: GB, maps: [{ data: T, stride: 1 }, null] });
    let eq = true;
    for (const k of ['z', 'r', 'g', 'b', 'ox', 'oy', 'oz', 'mat']) for (let c = 0; c < n; c++) if (!Object.is(R0[k][c], L[k][c])) { eq = false; break; }
    for (let c = 0; eq && c < m0.z.length; c++) if (m0.z[c] !== L.maps[0].z[c]) eq = false;
    ok(eq, 'solid on GPU: read-back buffers load as the same z-buffer and shadow map');
  }
  const xml = flameToXML(f, '0.9.2'), back = parseFlames(xml).flames[0];
  ok(back.solidRendering && back.solidShadowType === 'FAST' && back.layers[0].xforms[0].material === 0.6 && back.layers[0].xforms[0].materialSpeed === 0.2 && back.solidLights.length === 2 && back.spatialOversampling === 2, 'solid: settings, lights, materials and transform material saved and read back');
}

// 7k) JWildfire's TARGET, TARGETG and DISTANCE colour types: transformPoint against TransformationInitStep +
//     TransformationTargetColorStep / TransformationDistanceColorStep on seeded points (tools/harness/targetcolor,
//     saved in tests/target_java_cases.jsonl.gz); in place (src = dst); .flame targetcolor; GPU support
{
  const { execFileSync } = await import('child_process');
  try { const o = execFileSync(process.execPath, [new URL('../tools/harness/targetcolor/targetcheck.mjs', import.meta.url).pathname, new URL('./target_java_cases.jsonl.gz', import.meta.url).pathname], { encoding: 'utf8' }); ok(/"bad":0/.test(o), 'TARGET / TARGETG / DISTANCE colour steps match the Java: ' + o.trim()); }
  catch (e) { ok(false, 'TARGET / TARGETG / DISTANCE colour steps: ' + (e.stdout || e.message).split('\n').slice(0, 4).join(' / ')); }
  const { _compileXForm, _transformPoint } = await import('../engine/iterator.js');
  const { newXForm, newFlame } = await import('../engine/flame.js');
  const pal = new Float64Array(768).map((v, i) => (i * 37 % 256) * 200 / 256);
  const layer = { getXForms: () => [], getFinalXForms: () => [], getPalette: () => [], getWeight: () => 1 };
  const m = newXForm({ variations: [], post: [0.9, 0.1, 0.2, 1.1, 0.05, 0.4], colorType: 'DISTANCE', color: 0.2, colorSymmetry: 0.3, coefs: [0.7, 0.2, -0.1, 0.8, 0.3, -0.2] });
  const xf = _compileXForm(m, false, {}, layer, new Set());
  const a = new XYZPoint(), b = new XYZPoint(), c = new XYZPoint();
  a.x = 0.4; a.y = -0.3; a.z = 0.1; a.color = 0.5; c.assign(a);
  _transformPoint(xf, {}, a, b, pal); _transformPoint(xf, {}, c, c, pal);
  ok(b.redColor === c.redColor && b.greenColor === c.greenColor && b.x === c.x && b.redColor > 0, 'DISTANCE: the distance from the incoming point also when transforming in place');
  const fl = newFlame(); fl.layers[0].xforms = [newXForm({ colorType: 'TARGET', targetColor: [12, 200, 255], color: 0.4 }), newXForm({ colorType: 'TARGETG' }), newXForm({ colorType: 'DISTANCE' })];
  const xml = flameToXML(fl), back = parseFlames(xml).flames[0].layers[0].xforms;
  ok(/targetcolor="0\.047058823529411764 0\.7843137254901961 1"/.test(xml) && back[0].targetColor.join() === '12,200,255' && back[0].color === 0.4 && back[1].colorType === 'TARGETG' && back[2].colorType === 'DISTANCE', 'TARGET colour type: targetcolor written as JWildfire does and read back');
  const G = await import('../engine/gpu/glslgen.js');
  const only = (t) => { const g = newFlame(); g.layers[0].xforms = [newXForm({ colorType: t })]; return G.gpuUnsupportedReason(g); };
  ok(only('DISTANCE') === null && /TARGET \(CPU only\)/.test(String(only('TARGET'))) && /TARGETG \(CPU only\)/.test(String(only('TARGETG'))), 'colour types on the GPU: DISTANCE yes, TARGET / TARGETG on the CPU');
}

// 7l) the 3D mesh variations (obj_mesh_wf, obj_mesh_primitive_wf, terrain3D, lsystem3D_js, metaballs3d_wf, dla3d_wf,
//     knots3D, sattractor3D: in morevars.js, checked against the Java above): Campfire's OBJ loading against JWildfire's
//     with oobjloader on its primitives and test files (tools/harness/objmesh, tests/obj_java_meshes.jsonl), the
//     texts reaching the workers, and renders (solid too)
{
  const { execFileSync } = await import('child_process');
  try {
    const o = execFileSync(process.execPath, ['--max-old-space-size=4096', new URL('../tools/harness/objmesh/objcheck.mjs', import.meta.url).pathname, new URL('./obj_java_meshes.jsonl', import.meta.url).pathname,
      new URL('../assets/jwildfire/mesh', import.meta.url).pathname, new URL('../tools/harness/objmesh/cases', import.meta.url).pathname], { encoding: 'utf8' });
    ok(/"differ":0/.test(o), 'OBJ meshes as JWildfire loads them: ' + o.trim().split('\n').pop());
  } catch (e) { ok(false, 'OBJ meshes: ' + (e.stdout || e.message).split('\n').slice(0, 4).join(' / ')); }
  const M = await import('../engine/variations/meshes.js');
  const { newFlame, newXForm, newVariation } = await import('../engine/flame.js');
  for (const n of ['obj_mesh_wf', 'obj_mesh_primitive_wf', 'terrain3D', 'lsystem3D_js', 'metaballs3d_wf', 'dla3d_wf', 'knots3D', 'sattractor3D'])
    ok(variationNames().includes(n) && createVariation(n), 'mesh variation available: ' + n);
  // a user's OBJ file by its name: the flame keeps the name, the text goes to the workers with the flame
  const objText = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 2 4\nf 1 3 4\nf 2 3 4\n';
  await M.loadObjFile('tetra test.obj', { text: async () => objText });
  const fo = newFlame();
  const xo = newXForm(); xo.variations = [newVariation('obj_mesh_wf', 1, {})]; xo.variations[0].res = { obj_filename: 'tetra test.obj' };
  fo.layers[0].xforms = [xo];
  const pay = M.meshPayload(fo);
  ok(pay.length === 1 && pay[0].text === objText && JSON.stringify(M.objInfo('tetra test.obj')) === '{"vertices":4,"faces":4}', 'obj_mesh_wf: the loaded file reaches the workers by name');
  const back = parseFlames(flameToXML(fo)).flames[0].layers[0].xforms[0].variations[0];
  ok(back.res && back.res.obj_filename === 'tetra test.obj', 'obj_mesh_wf: the file name round-trips through a .flame file');
  // points land on the tetrahedron's faces (x, y, z >= 0, x + y + z <= 1, one coordinate 0 or the sum 1)
  const it = new FlameIterator(fo, 64, 64, 3);
  const acc = new Float32Array(it.view.rasterW * it.view.rasterH * 4);
  it.iterate(4000, acc);
  let onFace = 0, tot = 0;
  const f = createVariation('obj_mesh_wf'); f.setRessource('obj_filename', new TextEncoder().encode('tetra test.obj')); f.init(it.ctx, { getPalette: () => [] }, {}, 1);
  for (let k = 0; k < 300; k++) { const a = new XYZPoint(), q = new XYZPoint(); f.transform(it.ctx, {}, a, q, 1); tot++; const m = Math.min(q.x, q.y, q.z), sm = q.x + q.y + q.z; if (m >= -1e-6 && sm <= 1 + 1e-6 && (Math.abs(m) < 1e-6 || Math.abs(sm - 1) < 1e-6)) onFace++; }
  ok(tot === 300 && onFace === 300, `obj_mesh_wf: points on the loaded mesh's faces (${onFace} / ${tot})`);
  // obj_mesh_primitive_wf's primitives come from assets/jwildfire/mesh; a solid render of one
  ok(JSON.stringify(M.flameBundledTexts({ layers: [{ xforms: [{ variations: [{ name: 'obj_mesh_primitive_wf', params: { primitive: 5 } }] }] }] })) === '["org/jwildfire/create/tina/variation/mesh/box.obj"]', 'obj_mesh_primitive_wf: primitive 5 is JWildfire\'s box');
  const fp = newFlame(); fp.width = 80; fp.height = 60; fp.pixelsPerUnit = 30; fp.camPitch = 50; fp.camYaw = 30;
  const xp = newXForm(); xp.variations = [newVariation('obj_mesh_primitive_wf', 1, { primitive: 5 })];
  fp.layers[0].xforms = [xp];
  const Sd = await import('../engine/solid.js');
  fp.solidRendering = true; Sd.applySolidRenderingDefaults(fp);
  const ip = new FlameIterator(fp, 80, 60, 4);
  for (let k = 0; k < 6; k++) ip.iterate(10000, null);
  let filled = 0; for (let c = 0; c < ip.solidR.n; c++) if (ip.solidR.z[c] > Sd.ZMIN) filled++;
  const img = Sd.solidImage(fp, ip.solidR, ip.view, null, true);
  let lit = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 40) lit++;
  ok(filled > 500 && lit > 500 && ip.warnings.size === 0, `obj_mesh_primitive_wf: a solid box (${filled} cells, ${lit} lit pixels)`);
}

// 7m) the mesh variations on the GPU (0.9.8): their tables (engine/gpu/gputables.js) hold what the CPU instance
//     samples, and the settings the GPU code doesn't cover keep the flame on the CPU (glslgen.js CPU_ONLY_WHEN)
{
  const { instanceTable } = await import('../engine/gpu/gputables.js');
  const { gpuUnsupportedReason } = await import('../engine/gpu/glslgen.js');
  const { newFlame, newXForm, newVariation } = await import('../engine/flame.js');
  const { GPU_VARS } = await import('../engine/gpu/gpuvars.js');
  const NAMES = ['obj_mesh_wf', 'obj_mesh_primitive_wf', 'terrain3D', 'lsystem3D_js', 'metaballs3d_wf', 'dla3d_wf', 'knots3D', 'sattractor3D'];
  ok(NAMES.every(n => GPU_VARS[n] && GPU_VARS[n].table), 'mesh variations on the GPU: ' + NAMES.filter(n => !(GPU_VARS[n] && GPU_VARS[n].table)).join(', '));
  // the box: 12 faces, 8 vertices, every face's run of one entry; its table's points are the CPU mesh's vertices
  const box = instanceTable('obj_mesh_primitive_wf', { primitive: 5 }, {});
  ok(box[0] === 12 && box[1] === 12 && box[2] === 8 && box[3] === 0 && box[4] === 0 && box.length === 8 + 12 * 4 + 8 * 3 && Array.from(box.slice(8 + 12 * 4)).every(v => Math.abs(v) === 0.5), 'GPU mesh table: JWildfire\'s box');
  // the mandelbulb: its 36.9M-entry face list as 124k runs
  const mb = instanceTable('obj_mesh_primitive_wf', { primitive: 24 }, {});
  ok(mb[0] > 3e7 && mb[1] < 2e5 && mb[4] === 0 && mb.length < 1e6, `GPU mesh table: the mandelbulb as runs (${mb[1]} faces, ${mb.length} numbers)`);
  // lsystem3D_js colour mode 2: RGB faces
  const ls = instanceTable('lsystem3D_js', { presetId: 3, color_mode: 2 }, {});
  ok(ls[3] === 1 && ls[8 + 4 * ls[1]] === 2, 'GPU mesh table: lsystem3D_js face colours');
  const dl = instanceTable('dla3d_wf', { seed: 42 }, {});
  ok(dl[0] > 10 && dl[1] === 0 && dl[2 + 4] === -1 && Array.from({ length: dl[0] - 1 }, (_, i) => dl[2 + 5 * (i + 1) + 4]).every(q => q >= 0 && q < dl[0]), 'GPU table: dla3d_wf cluster with parent links');
  const mt = instanceTable('metaballs3d_wf', { mb_seed: 7, mb_count: 20 }, {});
  ok(mt[6] === 20 && mt.length === 8 + 80, 'GPU table: metaballs3d_wf');
  const reason = (name, params, res) => { const f = newFlame(); f.layers[0].xforms = [newXForm({ weight: 1, variations: [newVariation(name, 1, params)] })]; if (res) f.layers[0].xforms[0].variations[0].res = res; return gpuUnsupportedReason(f); };
  ok(NAMES.every(n => reason(n, n === 'obj_mesh_primitive_wf' ? { primitive: 5 } : {}) === null), 'mesh flames on the GPU: ' + NAMES.map(n => n + ' ' + reason(n, {})).filter(s => !/ null$/.test(s)).join('; '));
  ok(/receive_only_shadows/.test(String(reason('obj_mesh_primitive_wf', { primitive: 5, receive_only_shadows: 1 }))), 'receive_only_shadows keeps a mesh flame on the CPU');
  // sattractor3D whose orbit runs off (NaN vertices merged into two): the CPU throws as JWildfire does; not sent to the GPU
  const runaway = { presetId: 0, steps: 5, radius: 0.45, stepTime: 0.015, facets: 3, start_x: 1, start_y: 0, start_z: 4.5, warmup: 1000, param_a: 5, param_b: -10, param_c: -0.38 };
  ok(instanceTable('sattractor3D', runaway, {})[4] === 3 && /broken mesh/.test(String(reason('sattractor3D', runaway))), 'a broken mesh stays on the CPU');
}

// 7n) sub-flames on the GPU (0.9.9): their flame's transforms compiled into the shader, the walker's sub-flame point
//     in 5 state slots; and the brush strokes' table
{
  const { gpuUnsupportedReason, packLayer, iterateShader, MAX_STATE } = await import('../engine/gpu/glslgen.js');
  const { parseFlames } = await import('../engine/flamexml.js');
  const { instanceTable } = await import('../engine/gpu/gputables.js');
  const hex = (t) => Buffer.from(t, 'utf8').toString('hex').toUpperCase();
  const sub = (xf) => `<flame name="s" size="100 100" scale="50">${xf}</flame>`;
  const main = (xfs) => parseFlames(`<flame name="m" size="100 100" scale="50">${xfs}</flame>`).flames[0];
  const sfx = (res, extra = '') => `<xform weight="1" color="0" coefs="1 0 0 1 0 0" subflame_wf="1"${res ? ` subflame_wf_flame="${hex(res)}"` : ''}${extra} />`;
  const plain = sub('<xform weight="1" color="0" linear="1" coefs="0.5 0 0 0.5 0 0" /><xform weight="1" color="1" linear="1" coefs="0.5 0 0 0.5 0.5 0" />');
  const f1 = main(sfx(null));
  ok(gpuUnsupportedReason(f1) === null, 'subflame_wf with JWildfire\'s default flame on the GPU: ' + gpuUnsupportedReason(f1));
  const pk = packLayer(f1, f1.layers[0]);
  ok(pk.stateInit.length === 5 && pk.stateExtra === 1 && /void SF0_XF0\(\)/.test(iterateShader(f1, pk)), 'subflame_wf: its state slots and compiled transforms');
  const f2 = main(sfx(plain) + sfx(plain).replace('color="0"', 'color="1"'));
  const pk2 = packLayer(f2, f2.layers[0]);
  ok(gpuUnsupportedReason(f2) === null && pk2.stateInit.length === 10 && pk2.stateExtra === 2 && MAX_STATE === 11, 'two sub-flames in a layer: a sixth render target');
  const nested = sub(`<xform weight="1" color="0" coefs="1 0 0 1 0 0" subflame_wf="1" />`);
  ok(/inside a sub-flame/.test(String(gpuUnsupportedReason(main(sfx(nested))))), 'a sub-flame inside a sub-flame stays on the CPU');
  const none = sub('<xform weight="1" color="0" linear="1" color_type="NONE" coefs="0.5 0 0 0.5 0 0" /><xform weight="1" color="1" linear="1" coefs="0.5 0 0 0.5 0.5 0" />');
  ok(/colour type NONE/.test(String(gpuUnsupportedReason(main(sfx(none))))), 'a sub-flame transform with colour type NONE stays on the CPU');
  const dist = sub('<xform weight="1" color="0" linear="1" color_type="DISTANCE" coefs="0.5 0 0 0.5 0 0" /><xform weight="1" color="1" linear="1" coefs="0.5 0 0 0.5 0.5 0" />');
  ok(gpuUnsupportedReason(main(sfx(dist))) === null, 'a sub-flame with colour type DISTANCE on the GPU');
  const dc = sub('<xform weight="1" color="0" dc_cairotiles="1" coefs="0.5 0 0 0.5 0 0" />');
  ok(/direct colour/.test(String(gpuUnsupportedReason(main(sfx(dc))))), 'a direct-colour variation inside a sub-flame stays on the CPU');
  const ring = main('<xform weight="1" color="0" coefs="1 0 0 1 0 0" ringsubflame="1" />'), glynn = main('<xform weight="1" color="0" coefs="1 0 0 1 0 0" glynns3subfl="1" />');
  const pkr = packLayer(ring, ring.layers[0]), pkg = packLayer(glynn, glynn.layers[0]);
  ok(gpuUnsupportedReason(ring) === null && gpuUnsupportedReason(glynn) === null && pkr.stateInit.length === 7 && pkg.stateInit.length === 5 && /SF0_XF0/.test(iterateShader(ring, pkr)), 'ringsubflame (7 state values) and glynns3subfl (5) on the GPU');
  ok(/more than 11 state values/.test(String(gpuUnsupportedReason(main('<xform weight="1" color="0" coefs="1 0 0 1 0 0" ringsubflame="1" /><xform weight="1" color="0" coefs="1 0 0 1 0 0" glynns3subfl="1" />')))), 'ringsubflame and glynns3subfl in one layer: more state than a walker carries (CPU)');
  ok(/colour mode FLAME/.test(String(gpuUnsupportedReason(main(`<xform weight="1" color="0" coefs="1 0 0 1 0 0" pre_subflame_wf="1" pre_subflame_wf_color_mode="-2" />`)))), 'pre_subflame_wf colour mode FLAME stays on the CPU');
  // brush_stroke_wf: 13 generations of brush points, the noise forms' pieces adding up to the doubles
  const bt = instanceTable('brush_stroke_wf', {}, {});
  const B = bt[0], g = 0.025, SY = 32768 * 0.42 + Math.PI;
  const sumOf = (o) => Array.from(bt.slice(o, o + 6)).reduce((a, b) => a + b, 0);
  ok(B === 12 && bt[75] > 1000 && bt[74] === 74 + 2 * (B + 1) && Math.abs(sumOf(8 + 12) - SY * g) < 1e-9 && Math.abs(sumOf(2) - 32768 * 0.666 * g) < 1e-9, `GPU table: brush_stroke_wf (${bt.length} numbers)`);
}

// 7o) the picture variations on the GPU (0.10.0): the picture as the variation's table, packed RGB + alpha per pixel
{
  const { instanceTable } = await import('../engine/gpu/gputables.js');
  const { GPU_VARS } = await import('../engine/gpu/gpuvars.js');
  const { createVariation } = await import('../engine/variations/registry.js');
  const NAMES = ['colormap_wf', 'post_colormap_wf', 'displacemap_wf', 'post_displacemap_wf', 'post_bumpmap_wf', 'plane_wf', 'grid3d_wf', 'hamid_js'];
  ok(NAMES.every(n => GPU_VARS[n]), 'picture variations, grid3d_wf, hamid_js on the GPU: ' + NAMES.filter(n => !GPU_VARS[n]).join(', '));
  const t = instanceTable('colormap_wf', {}, {});
  const f = createVariation('colormap_wf'); f.init({ random: () => 0.5, isPreserveZCoordinate: () => false }, null, null, 1);
  const px = f.colorMap.pixels, w = f.colorMap.imageWidth;
  const at = (i) => [t[4 + 2 * i], t[5 + 2 * i]];
  ok(t[0] === w && t[2] === 1 && [0, 1000, 65535].every(i => at(i)[0] === (px[i] & 0xFFFFFF) && at(i)[1] === ((px[i] >>> 24) & 255)), 'GPU table: colormap_wf\'s default picture, packed');
  const pl = instanceTable('plane_wf', {}, {});
  ok(pl[0] === 4 && pl[1] === 8 && pl[2] === 0 && pl[3] === 0 && pl.length === 12, 'GPU table: plane_wf without pictures');
}

// 7p) fract_formula_julia_wf / fract_formula_mand_wf (0.10.2): their defaults come from initParams() (JWildfire runs it
//     in AbstractFractWFFunc's constructor), and on the GPU their formula runs from the table
{
  const { createVariation } = await import('../engine/variations/registry.js');
  const { instanceTable } = await import('../engine/gpu/gputables.js');
  const { gpuUnsupportedReason } = await import('../engine/gpu/glslgen.js');
  const { parseFlames } = await import('../engine/flamexml.js');
  const { GPU_VARS } = await import('../engine/gpu/gpuvars.js');
  const fj = createVariation('fract_formula_julia_wf'), fm = createVariation('fract_formula_mand_wf');
  const pv = (f, n) => f.getParameterValues()[f.getParameterNames().indexOf(n)];
  ok(pv(fj, 'power') === 3 && pv(fj, 'xseed') === 0.1 && pv(fj, 'max_iter') === 30 && pv(fm, 'power') === 2 && pv(fm, 'xmin') === -2.35, 'fract_formula_*: JWildfire\'s defaults (initParams)');
  ok(GPU_VARS.fract_formula_julia_wf && GPU_VARS.fract_formula_mand_wf, 'fract_formula_* on the GPU');
  const t = instanceTable('fract_formula_julia_wf', {}, { formula: '((z^n)+c)' });
  ok(Array.from(t).join(',') === '5,1,122,110,94,99,43', 'GPU table: the default formula, postfix');
  const hex = (x) => Buffer.from(x).toString('hex');
  const bad = parseFlames(`<flame name="f" size="100 100" scale="40"><xform weight="1" color="0" coefs="1 0 0 1 0 0" fract_formula_julia_wf="1" fract_formula_julia_wf_formula="${hex('(z*z)/(c+1.5)')}" /></flame>`).flames[0];
  ok(/can't evaluate/.test(String(gpuUnsupportedReason(bad))), 'a formula JWildfire would overrun stays on the CPU');
}

// 7q) polyhedral_sphere on the GPU (0.10.3): projections 0-4 from its table; projection 5 (sphere chain) on the CPU
{
  const { instanceTable } = await import('../engine/gpu/gputables.js');
  const { gpuUnsupportedReason } = await import('../engine/gpu/glslgen.js');
  const { parseFlames } = await import('../engine/flamexml.js');
  const { GPU_VARS } = await import('../engine/gpu/gpuvars.js');
  const { paramChoices, choiceText } = await import('../engine/variations/choices.js');
  ok(GPU_VARS.polyhedral_sphere, 'polyhedral_sphere on the GPU');
  const t = instanceTable('polyhedral_sphere', { group: 2 }, {});
  ok(t[0] === 120 && t[1] === 60 && t[128] === 160 + 9 * 120, 'polyhedral_sphere table: Ih, 120 elements from 160');
  const tt = instanceTable('polyhedral_sphere', { group: 14, order: 7, tri_q: 3, tri_r: 2 }, {});
  ok(tt[98] === 2 && Math.abs(tt[152] + tt[153] - tt[110]) < 1e-6, 'polyhedral_sphere table: hyperbolic (7,3,2), Wythoff point as a float pair');
  const fl = (pr) => parseFlames(`<flame name="f" size="100 100" scale="40"><xform weight="1" color="0" coefs="1 0 0 1 0 0" polyhedral_sphere="1" polyhedral_sphere_projection="${pr}" /></flame>`).flames[0];
  ok(/sphere chain/.test(String(gpuUnsupportedReason(fl(5)))) && !gpuUnsupportedReason(fl(4)), 'polyhedral_sphere: projection 5 on the CPU, 4 on the GPU');
  const dnd = (dc) => parseFlames(`<flame name="f" size="100 100" scale="40"><xform weight="1" color="0" coefs="1 0 0 1 0 0" polyhedral_sphere="1" polyhedral_sphere_group="13" polyhedral_sphere_order="3" polyhedral_sphere_projection="4" polyhedral_sphere_direct_color="${dc}" /></flame>`).flames[0];
  ok(/symmetry element/.test(String(gpuUnsupportedReason(dnd(9)))) && !gpuUnsupportedReason(dnd(5)), 'polyhedral_sphere: Dnd at its default weights keeps the tile colour modes on the CPU');
  ok(choiceText(paramChoices('polyhedral_sphere', 'projection'), 4).startsWith('4: 3D') && paramChoices('polyhedral_sphere', 'group').length === 16 && !paramChoices('linear', 'x'), 'Variations panel: polyhedral_sphere\'s choices named');
}

// 7r) the variations sheet behind the "?" next to Variations (0.10.4)
{
  const fsm = await import('fs');
  const j = JSON.parse(fsm.readFileSync(new URL('../assets/sheets/variations.json', import.meta.url), 'utf8'));
  ok(fsm.existsSync(new URL('../assets/sheets/' + j.file, import.meta.url)), 'variations sheet: the workbook it was read from is there to download');
  const ps = j.rows.find(r => r[1] === 'polyhedral_sphere');
  ok(j.rows.length > 1000 && ps && ps[8].length === 40 && /GPU/.test(ps[6]), 'variations sheet: rows, Campfire column, variables (continuation rows merged)');
  const { variationNames } = await import('../engine/variations/registry.js');
  const linked = new Set(j.rows.map(r => r[1]).filter(Boolean));
  const missing = variationNames().filter(n => !linked.has(n) && n !== 'quad_cf');
  ok(missing.length === 0, 'variations sheet: every Campfire variation has a row' + (missing.length ? ' (missing ' + missing.slice(0, 8).join(', ') + ')' : ''));
  const html = fsm.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  ok(/id="bVarRef"/.test(html), 'variations sheet: the ? button');
}

// 7s) inversion and curliecue2 (0.10.6): the two the source scan had missed
{
  const { variationNames } = await import('../engine/variations/registry.js');
  const { GPU_VARS } = await import('../engine/gpu/gpuvars.js');
  const { instanceTable } = await import('../engine/gpu/gputables.js');
  const names = new Set(variationNames());
  ok(names.has('inversion') && names.has('curliecue2'), 'inversion and curliecue2 in Campfire');
  ok(GPU_VARS.inversion && !GPU_VARS.curliecue2, 'inversion on the GPU, curliecue2 on the CPU');
  const t = instanceTable('inversion', { shape: 4, a: 5, b: 2 }, {});
  ok(Math.abs(t[0] - 4 * Math.PI) < 1e-5, 'inversion table: the rhodonea\'s period (5/2: 4 pi)');
}

// 7t) the editing grid (0.10.7): snapping in flame units
{
  const G = await import('../ui/grid.js');
  const M = { ppu: 200, W: 800, H: 600, toW: (sx, sy) => [(sx - 400) / 200, (sy - 300) / 200], P: (x, y) => [x * 200 + 400, y * 200 + 300] };
  const g = G.gridOf({ ...G.GRID_DEFAULTS, on: true, type: 'square', size: 1, sub: 4 });
  const r = G.gridSnap(g, 0.5, 0.26, 0.24, M);
  ok(Math.abs(r.x - 0.25) < 1e-12 && Math.abs(r.y - 0.25) < 1e-12, 'grid: a point near a node snaps onto it');
  const far = G.gridSnap(g, 0.5, 0.125, 0.125, M);
  ok(far.x === 0.125 && far.y === 0.125, 'grid: out of reach, no pull');
  ok(Math.abs(G.snapAngle(g, 0.5, 44 * Math.PI / 180) - Math.PI / 4) < 1e-12 && G.snapAngle(g, 0, 0.3) === 0.3, 'grid: rotation snaps to 15° steps within the tolerance');
  ok(Math.abs(G.snapLength(g, 0.5, 0.74, M) - 0.75) < 1e-12, 'grid: scaling snaps to the spacing');
  let fine = true;
  for (const [t] of G.GRID_TYPES) {
    const gt = G.gridOf({ ...G.GRID_DEFAULTS, on: true, type: t, angle: 17 });
    const tg = G.gridSnapTargets(gt, 0.37, -0.81, M);
    if (!tg.points.length || [...tg.points, ...tg.lines.flatMap(l => l.pts)].some(p => !isFinite(p.x) || !isFinite(p.y))) fine = false;
    const sn = G.gridSnap(gt, 1, 0.37, -0.81, M);
    if (!isFinite(sn.x) || !isFinite(sn.y)) fine = false;
  }
  ok(fine, 'grid: every type gives finite snap targets');
  ok(G.gridOf({ on: false }) === null, 'grid: off');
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

// 9) Brad Stefanov's JWildfire extensions v1.15 (tools/build_jwf_ext.sh): Campfire's ports match the compiled Java on
//    the sample in tests/ext_java_cases.json.gz (post-processing chain, GPU forms, trail mode, colour types, relief and
//    contours); flame attributes, random symmetry, the GPU's choices and every new colour type / effect render
{
  const { execFileSync } = await import('child_process');
  const zlib = await import('zlib');
  const os = await import('os');
  const D = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(here, 'ext_java_cases.json.gz'))));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'campfire-ext-'));
  const w = (n, t) => { const f = path.join(tmp, n); fs.writeFileSync(f, t); return f; };
  const H = (s) => new URL('../tools/harness/' + s, import.meta.url).pathname;
  const cases = w('cases.txt', D.cases);
  for (const [name, script, args] of [
    ['post symmetry chain', 'postsym/chaincheck.mjs', [cases, w('chain.jsonl', D.chain)]],
    ['GPU forms of post symmetry / conformal maps', 'postsym/twincheck.mjs', [cases, w('twin.jsonl', D.twin)]],
    ['trail mode', 'trail/trailcheck.mjs', [w('trail.txt', D.trailCases), w('trail.jsonl', D.trail)]],
    ['colour types', 'colortypes/colorcheck.mjs', [w('color.jsonl', D.color)]],
    ['relief and contours', 'relief/reliefcheck.mjs', [w('relief.jsonl', D.relief)]],
  ]) {
    try { execFileSync(process.execPath, [H(script), ...args], { encoding: 'utf8' }); ok(true, name); }
    catch (e) { ok(false, name + ' vs Java: ' + (e.stdout || e.message).split('\n').slice(0, 4).join(' / ')); }
  }
  fs.rmSync(tmp, { recursive: true, force: true });

  const { newFlame, newXForm, extensionDefaults } = await import('../engine/flame.js');
  const { gpuUnsupportedReason, gpuPost, plotShaders, iterateShader, packLayer } = await import('../engine/gpu/glslgen.js');
  const { computeView } = await import('../engine/iterator.js');
  const { COLOR_TYPES } = await import('../engine/colortypes.js');
  const { createSample } = await import('../engine/randgen/batch.js');
  // the Painterly generator: brush strokes in a final transform, 1..5 different brushes
  {
    const s = createSample({ generator: 'Painterly', w: 32, h: 24, quality: 'LOW' });
    const bv = s.flame.layers.flatMap(L => L.finalXForms).flatMap(x => x.variations).find(v => /^(post_)?brush_stroke_wf$/.test(v.name));
    const ids = bv && bv.res && String(bv.res.brush_list || '').split(',').map(t => t.trim());
    ok(bv && ids.length >= 1 && ids.length <= 5 && new Set(ids).size === ids.length && ids.every(t => /^\d{3}$/.test(t)) && bv.params.grid_size >= 0.015 && bv.params.grid_size <= 0.035, 'Painterly: a brush-stroke final transform with 1..5 different brushes');
  }
  // a JWildfire v1.15 flame's attributes are read, and written back the same way
  const jx = `<flame name="ext" size="320 240" center="0 0" scale="40" post_symmetry_type="HYPERBOLIC_M" post_symmetry_order="5" post_symmetry_centre_x="0.1" post_symmetry_centre_y="0" post_symmetry_distance="2.2" post_symmetry_rotation="0" post_symmetry_aspect="1.0" post_symmetry_angle="75.0" post_symmetry_hyper_view="BAND" post_symmetry_pan="0.3" post_symmetry_pan_angle="40" post_symmetry_hyper_p="5" post_symmetry_hyper_q="4" post_symmetry_cut="1" post_symmetry_cut_angle="33" post_symmetry_cut_offset="0.25" post_symmetry_gap="0.02" relief="1" relief_depth="12" conformal_type="DROSTE" conformal_twist="2" conformal_cut="0" conformal_ratio="3.5" contour_mode="OVERLAY" contour_levels="9" trail_mode="ARCS" trail_samples="5" trail_points="0" trail_param1="0.4"><xform weight="1" color="0.3" symmetry="0.2" color_type="VORONOI" coefs="0.5 0 0 0.5 0 0" linear="1"/><xform weight="1" color="0.6" symmetry="0" coefs="0.5 0 0 0.5 1 0" linear="1"/><xform weight="1" color="0.9" symmetry="0" coefs="0.5 0 0 0.5 0 1" linear="1"/><palette count="1" format="RGB">FF0000</palette></flame>`;
  const jf = parseFlames(jx).flames[0];
  ok(jf.postSymmetryType === 'HYPERBOLIC_M' && jf.postSymmetryHyperView === 'BAND' && jf.postSymmetryHyperP === 5 && jf.postSymmetryCut === true && jf.postSymmetryGap === 0.02, 'v1.15 post symmetry attributes read');
  ok(jf.conformalType === 'DROSTE' && jf.conformalTwist === 2 && jf.conformalCut === false && jf.reliefEnabled && jf.reliefDepth === 12 && jf.contourMode === 'OVERLAY' && jf.trailMode === 'ARCS' && jf.trailPoints === false, 'v1.15 conformal / relief / contour / trail attributes read');
  ok(jf.layers[0].xforms[0].colorType === 'VORONOI', 'v1.15 colour type read');
  const back = parseFlames(flameToXML(jf)).flames[0];
  ok(Object.keys(extensionDefaults()).every(k => JSON.stringify(back[k]) === JSON.stringify(jf[k])), 'v1.15 attributes round-trip');
  ok(!/post_symmetry_phason|post_symmetry_space_group|post_symmetry_tilt/.test(flameToXML(jf)), 'only the attributes of the flame\'s symmetry kind are written (as JWildfire)');
  ok(parseFlames(jx.replace('HYPERBOLIC_M', 'NO_SUCH_TYPE')).flames[0].postSymmetryType === 'NONE', 'an unknown post symmetry type is ignored (as JWildfire)');
  // the GPU renders what JWildfire's GPU renderer does, with the same count weights scheme; the rest on the CPU
  const g = (o) => ({ ...newFlame(), width: 320, height: 240, pixelsPerUnit: 40, ...o });
  ok(gpuUnsupportedReason(g({ postSymmetryType: 'P4M', postSymmetryCut: true, conformalType: 'LOG' })) === null, 'GPU: wallpaper + Cut + conformal map');
  ok(String(gpuUnsupportedReason(g({ postSymmetryType: 'QUASI_10' }))).includes('CPU only'), 'GPU: quasiperiodic stays on the CPU');
  ok(String(gpuUnsupportedReason(g({ postSymmetryType: 'SPACE_GROUP' }))).includes('CPU only'), 'GPU: space groups stay on the CPU');
  ok(!gpuUnsupportedReason(g({ trailMode: 'LINES' })) && !gpuUnsupportedReason(g({ trailMode: 'CHORDS', trailParam1: 2 })) && !gpuUnsupportedReason(g({ trailMode: 'RIBBONS' })), 'GPU: trail modes LINES / CHORDS (2 back) / RIBBONS on the GPU');
  ok(String(gpuUnsupportedReason(g({ trailMode: 'MOTION' }))).includes('MOTION') && String(gpuUnsupportedReason(g({ trailMode: 'CHORDS', trailParam1: 5 }))).includes('CHORDS'), 'GPU: trail MOTION and CHORDS further back stay on the CPU');
  ok(gpuUnsupportedReason(g({ postSymmetryType: 'POINT', postSymmetryOrder: 4, conformalType: 'MOBIUS' })) === null, 'GPU: point symmetry + conformal map');
  const gp = gpuPost(g({ postSymmetryType: 'DIHEDRAL', postSymmetryOrder: 5 }), 320, 240);
  ok(gp && gp.kSym === 10 && gp.countScale === 1 && gp.k1Div === 10, 'GPU: dihedral plots all 2n copies (weights as the CPU)');
  const gp2 = gpuPost(g({ postSymmetryType: 'P6', conformalType: 'DROSTE' }), 320, 240);
  ok(gp2 && gp2.snippets.length === 2 && gp2.countScale > 1, 'GPU: wallpaper + Droste snippets and count weight');
  {
    // wallpaper / frieze lattice on the GPU: the CPU's exact range, no padding cells outside the view
    const { javaFlame } = await import('../engine/postsym.js');
    const { EXTRA_CLASSES: X } = await import('../engine/variations/postsym_gen.js');
    for (const [t, wall] of [['P4M', true], ['P6M', true], ['FRIEZE_P2MG', false]]) {
      const fl = g({ postSymmetryType: t, postSymmetryDistance: 1.5 });
      const gq = gpuPost(fl, 320, 240), jf = javaFlame(fl, 320, 240);
      const s = wall ? new X.WallpaperSymmetry().__init$0(jf, 320, 240) : new X.FriezeSymmetry().__init$0(jf, 320, 240);
      const r = s.getTranslationRange(), cells = wall ? r[2] * r[3] : r[1];
      ok(gq && Math.abs(gq.countScale * gq.kSym - s.getOps().length * cells) < 1e-9, 'GPU: ' + t + ' uses the CPU lattice range (weight ' + s.getOps().length * cells + ')');
    }
  }
  {
    // a priority override (enforced variation) runs on the GPU, wrapped as iterator.js runs it
    const { layerKey } = await import('../engine/gpu/glslgen.js');
    const pf = (pr, name = 'epispiral') => { const fl = parseFlames('<flame name="p" size="320 240" center="0 0" scale="40"><xform weight="1" color="0" linear="1" swirl="0.3" coefs="0.6 0.2 -0.2 0.6 0.3 0.1"/><xform weight="1" color="1" spherical="1" coefs="0.5 0 0 0.5 0 0"/><palette count="2" format="RGB">FF0000 00FF00</palette></flame>').flames[0]; fl.layers[0].xforms[0].variations.push({ name, amount: 0.05, params: {}, priority: pr }); return fl; };
    ok(gpuUnsupportedReason(pf(1)) === null && gpuUnsupportedReason(pf(-1)) === null && gpuUnsupportedReason(pf(0, 'post_curl')) === null && gpuUnsupportedReason(pf(1, 'pre_blur')) === null, 'GPU: variations moved by a priority override run on the GPU');
    ok(String(gpuUnsupportedReason(pf(2))).includes('priority override'), 'GPU: priority 2 on an ordinary variation stays on the CPU');
    const L0 = (fl) => fl.layers[0];
    ok(layerKey(pf(1), L0(pf(1))) !== layerKey(pf(null), L0(pf(null))) && layerKey(pf(1), L0(pf(1))) !== layerKey(pf(-1), L0(pf(-1))), 'GPU: a priority override changes the shader cache key');
    const sh = (fl) => iterateShader(fl, packLayer(fl, fl.layers[0]));
    ok(sh(pf(1)).includes('float e_x = S_x') && sh(pf(-1)).includes('float e_px = S_px') && !sh(pf(null)).includes('e_x = S_x') && !sh(pf(null)).includes('e_px = S_px'), 'GPU: moved variations get the enforced wrapper, others none');
  }
  {
    // the "?" sheet lists each linked variation's real parameter names (a cell may hold a note above the name)
    const R = await import('../engine/variations/registry.js');
    const sheet = JSON.parse(fs.readFileSync(new URL('../assets/sheets/variations.json', import.meta.url), 'utf8'));
    const off = sheet.rows.filter(r => r[1] && R.hasVariation(r[1])).filter(r => {
      const names = r[8].map(c => c.split('\n').pop().trim());
      return R.allParamNames(r[1]).some(n => !names.includes(n));
    }).map(r => r[0]);
    ok(off.length === 0, 'variations sheet: every linked variation lists its real parameter names' + (off.length ? ' (not: ' + off.slice(0, 8).join(', ') + ')' : ''));
  }
  {
    // layers made in Campfire (name, visible, weight, density) are written as JWildfire's <layer> and read back
    const { newLayer, newXForm, newVariation } = await import('../engine/flame.js');
    const fl = g({});
    fl.layers[0].xforms.push(newXForm({ variations: [newVariation('julia', 1)] }));
    const L2 = newLayer(); L2.name = 'second'; L2.visible = false; L2.weight = 2.5; L2.density = 0.4;
    L2.xforms.push(newXForm({ variations: [newVariation('spherical', 0.7)] }), newXForm({ variations: [newVariation('linear3D', 1)] }));
    fl.layers.push(L2);
    const rb = parseFlames(flameToXML(fl)).flames[0];
    ok(rb.layers.length === 2 && rb.layers[1].name === 'second' && rb.layers[1].visible === false && rb.layers[1].weight === 2.5 && rb.layers[1].density === 0.4 && rb.layers[1].xforms.length === 2 && rb.layers[1].xforms[0].variations[0].name === 'spherical', 'layers: name, visible, weight, density and transforms round-trip');
    ok(gpuUnsupportedReason(rb) === null, 'layers: a flame with a hidden layer renders on the GPU');
  }
  {
    // Brad Stefanov's scripts (tools/scripts/brad-stefanov) are in the Style list and run
    const { SCRIPT_LIST } = await import('../engine/scripts/list.js');
    const RS = await import('../engine/scripts/runscript.js');
    const brad = SCRIPT_LIST.filter(x => x.credit === 'Brad Stefanov');
    ok(brad.length >= 55, 'scripts: ' + brad.length + ' of Brad Stefanov\'s scripts are listed');
    const runs = (n) => { try { const f = RS.runScript(n); return f && f.layers.length && f.layers.some(L => L.xforms.length) ? f : null; } catch (e) { return null; } };
    // each one: its own class (sub-flame), new Variation(amount, func), AllRandomFlameGenerator + files, RandomBGColorMutation, a commented-out dialog
    const circ = runs('Circular-flame-BS'), pw = [0, 1, 2, 3, 4].map(() => runs('Patchwork Subflame BS JS')).find(Boolean);
    ok(circ && circ.layers[0].xforms.some(x => x.variations.some(v => v.name === 'subflame_wf' && v.res && /<flame/.test(v.res.flame || ''))), 'scripts: a script\'s own sub-flame generator embeds the flame as subflame_wf');
    ok(runs('Brownian Tile BS') && runs('Mobiglynn BS'), 'scripts: new Variation(amount, func) and addVariation(variation)');
    ok(pw && pw.layers[0].xforms.filter(x => x.variations.some(v => v.name === 'subflame_wf')).length >= 1, 'scripts: AllRandomFlameGenerator, FlameWriter.writeFlame and Tools.readFile (Patchwork Subflame)');
    ok(runs('Lazy Gnarl BS EF') && runs('Solid-3D-Gnarl-Random-Chooser-BS-MH-TZ'), 'scripts: a commented-out dialog doesn\'t rule a script out');
    ok(SCRIPT_LIST.some(x => x.name === 'Wrap into SubFlame'), 'scripts: JWildfire\'s Wrap into SubFlame runs (embedFlame)');
  }
  const ps = plotShaders(g({ postSymmetryType: 'P6', conformalType: 'DROSTE' }), computeView(g({}), 320, 240), gp2);
  ok(ps.vs.includes('uPost0') && ps.vs.includes('uPost1') && ps.instances === gp2.kSym * gp2.kConf, 'GPU: plot shader with the post snippets, one instance per copy');
  // every colour type and effect renders on the CPU (and the colour types build a GPU shader)
  for (const ct of COLOR_TYPES) {
    const fl = parseFlames(jx).flames[0];
    Object.assign(fl, { postSymmetryType: 'P4M', postSymmetryCut: false, conformalType: 'NONE', trailMode: 'OFF', reliefEnabled: false, contourMode: 'OFF' });
    fl.layers[0].xforms[0].colorType = ct;
    fl.layers[0].xforms.push(newXForm({ coefs: [0.5, 0, 0, 0.5, 0.5, 0], color: 0.8, colorType: ct }));
    const it = new FlameIterator(fl, 64, 48, 3);
    const acc = new Float64Array(it.view.rasterW * it.view.rasterH * 4);
    it.iterate(3000, acc);
    let hits = 0; for (let i = 3; i < acc.length; i += 4) hits += acc[i];
    ok(hits > 0 && it.warnings.size === 0, 'colour type ' + ct + ' renders');
    ok(iterateShader(fl, packLayer(fl, fl.layers[0])).includes('void XF0()'), 'colour type ' + ct + ' builds a GPU shader');
  }
  // pre/post-inverse variations on the GPU: the inverse part among the pre variations, the forward part among the
  // post ones (tools/gpu_manual "// inverse", both checked against the CPU by tools/gpu_build.mjs)
  {
    const { GPU_VARS } = await import('../engine/gpu/gpuvars.js');
    const { newVariation } = await import('../engine/flame.js');
    // where a whole snippet starts in the shader: its @..@ placeholders are replaced and its lines indented, so its
    // other pieces are matched in order (the two parts of one variation can share their first lines)
    const at = (src, code) => {
      const parts = code.split('\n').map(l => l.trim()).filter(Boolean).flatMap(l => l.split(/@[^@]*@/)).filter(t => t.length > 3);
      for (let start = src.indexOf(parts[0]); start >= 0; start = src.indexOf(parts[0], start + 1)) {
        let i = start, good = true;
        for (const t of parts.slice(1)) { const j = src.indexOf(t, i + 1); if (j < 0 || j - i > 300) { good = false; break; } i = j; }
        if (good) return start;
      }
      return -1;
    };
    for (const name of ['prepost_affine', 'prepost_blob', 'prepost_circlize', 'prepost_mobius', 'ringtile']) {
      const G = GPU_VARS[name];
      ok(G && G.prio === 2 && G.inv && G.code, name + ': on the GPU with both parts');
      const fl = g({});
      fl.layers[0].xforms = [newXForm({ coefs: [0.7, 0.3, -0.3, 0.7, 0.25, 0], variations: [newVariation('julia', 0.8), newVariation(name, 0.9)] }), newXForm({ variations: [newVariation('spherical', 1)] })];
      ok(gpuUnsupportedReason(fl) === null, name + ': the flame renders on the GPU');
      const src = iterateShader(fl, packLayer(fl, fl.layers[0]));
      const xf0 = src.slice(src.indexOf('void XF0()'), src.indexOf('void XF1()'));
      const pInv = at(xf0, G.inv), pJul = at(xf0, GPU_VARS.julia.code), pFwd = at(xf0, G.code);
      ok(pInv >= 0 && pJul > pInv && pFwd > pJul, `${name}: inverse before the normal variations, forward after (${pInv} < ${pJul} < ${pFwd})`);
      fl.layers[0].xforms[0].variations[1].priority = 1;
      ok(String(gpuUnsupportedReason(fl)).includes('priority override'), name + ': a priority override stays on the CPU');
    }
  }
  for (const [name, o] of [['all effects', {}], ['trail MOTION', { trailMode: 'MOTION' }], ['space group', { postSymmetryType: 'SPACE_GROUP', conformalType: 'NONE', postSymmetryCut: false }], ['quasiperiodic', { postSymmetryType: 'QUASI_5' }], ['polyhedral', { postSymmetryType: 'POLY_IH', postSymmetryCut: false }]]) {
    const fl = { ...parseFlames(jx).flames[0], ...o };
    const it = new FlameIterator(fl, 64, 48, 5);
    const v = it.view, acc = new Float64Array(v.rasterW * v.rasterH * 4);
    it.iterate(4000, acc);
    const img = toneMap(fl, acc, v, achievedDensity(it.samples, v));
    let lit = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 0) lit++;
    ok(lit > 0 && img.every(x => x === x), 'renders with ' + name);
  }
  // the random symmetry generators of the extensions
  for (const sym of ['Wallpaper groups', 'Frieze groups', 'Dihedral', 'Quasiperiodic', 'Hyperbolic', 'Space groups', 'Polyhedral', 'All symmetry groups']) {
    let good = true;
    try { for (let i = 0; i < 2; i++) { const s = createSample({ symmetry: sym, w: 32, h: 24, quality: 'LOW' }); if (!s.flame || s.flame.postSymmetryType === 'NONE') good = false; } } catch (e) { good = false; }
    ok(good, 'random symmetry ' + sym);
  }
}

// 14) image size defaults: Campfire starts at 1920x1080 (at the framing of JWildfire's 800x600, 50 px/unit); a .flame
//     without size / scale and a script's new Flame() mean JWildfire's own 800x600 at 50
{
  const { newFlame } = await import('../engine/flame.js');
  const f = newFlame();
  ok(f.width === 1920 && f.height === 1080 && Math.abs(f.pixelsPerUnit - 50 * 1920 / 800) < 1e-9, 'new flame: 1920x1080 at the 800-wide framing');
  const g = parseFlames('<flames><flame name="x"><xform weight="1" color="0" linear="1" coefs="1 0 0 1 0 0"/></flame></flames>').flames[0];
  ok(g.width === 800 && g.height === 600 && g.pixelsPerUnit === 50, 'flame file without size: JWildfire 800x600, scale 50');
  const h = parseFlames('<flames><flame name="x" size="1280 720" scale="90"><xform weight="1" color="0" linear="1" coefs="1 0 0 1 0 0"/></flame></flames>').flames[0];
  ok(h.width === 1280 && h.height === 720 && h.pixelsPerUnit === 90, 'flame file size and scale kept');
  const { Flame } = await import('../engine/scripts/scriptapi.js');
  const sf = new Flame();
  ok(sf.width === 800 && sf.height === 600 && sf.pixelsPerUnit === 50, "script new Flame(): JWildfire's 800x600");
  const r = goodRandomFlame('Classic');
  ok(r && r.width === 1920 && r.height === 1080, 'random flame: 1920x1080');
}

// 15) pre/post-inverse variations (priority 2: prepost_*, ringtile): as XForm.initTransform, the inverse before the
//     normal variations and the forward map after them, the same instance
{
  const { _compileXForm, _transformPoint } = await import('../engine/iterator.js');
  const { newXForm, newVariation } = await import('../engine/flame.js');
  for (const name of ['prepost_mobius', 'prepost_affine', 'prepost_circlize', 'ringtile']) {
    ok(variationNames().includes(name), name + ' is available');
    const m = newXForm({ weight: 1, color: 0.3, variations: [newVariation(name, 0.9), newVariation('spherical', 0.7)] });
    m.coefs = [0.8, 0.1, -0.2, 0.9, 0.15, -0.1];
    const pal = new Float64Array(256 * 3);
    let seed = 99;
    const ctx = { random(n) { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return n === undefined ? r : Math.trunc(r * n); }, isPreserveZCoordinate: () => false, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
    const warn = new Set();
    const rt = _compileXForm(m, false, ctx, { getXForms: () => [], getFinalXForms: () => [], getPalette: () => [], getWeight: () => 1 }, warn);
    ok(rt.pre.length === 1 && rt.pre[0].inv && rt.postv.length === 1 && !rt.postv[0].inv && rt.postv[0].f === rt.pre[0].f && rt.norm.length === 1, name + ': inverse before, forward after, one instance');
    const src = new XYZPoint(); src.x = 0.37; src.y = -0.21; src.color = 0.5;
    const dst = new XYZPoint();
    seed = 99; _transformPoint(rt, ctx, src, dst, pal);
    // by hand
    const f = createVariation(name); f.init(ctx, {}, rt.proxy, 0.9);
    const g = createVariation('spherical'); g.init(ctx, {}, rt.proxy, 0.7);
    const A = new XYZPoint(), V = new XYZPoint();
    A.x = 0.8 * 0.37 + -0.2 * -0.21 + 0.15; A.y = 0.1 * 0.37 + 0.9 * -0.21 - 0.1; A.color = 0.5;
    seed = 99; f.invtransform(ctx, rt.proxy, A, V, 0.9); A.invalidate(); g.transform(ctx, rt.proxy, A, V, 0.7); f.transform(ctx, rt.proxy, A, V, 0.9);
    ok(Math.abs(dst.x - V.x) < 1e-12 && Math.abs(dst.y - V.y) < 1e-12 && Number.isFinite(dst.x), `${name}: one step as JWildfire composes it (${dst.x.toFixed(6)}, ${dst.y.toFixed(6)})`);
  }
}

// toon effect: off changes nothing, on makes opaque bands with outlines, survives an XML round trip
{
  const { applyToon } = await import('../engine/toon.js');
  const { flames } = parseFlames(fs.readFileSync(path.join(here, '..', 'examples', 'TINA0003.flame'), 'utf8'));
  const f = flames[0];
  const W = 96, H = 72;
  const it = new FlameIterator(f, W, H, 5);
  const acc = new Float64Array(it.view.rasterW * it.view.rasterH * 4);
  it.iterate(W * H * 40, acc);
  const dens = achievedDensity(it.samples, it.view);
  const a = toneMap(f, acc, it.view, dens).slice();
  const b = toneMap(f, acc, it.view, dens);
  ok(a.every((v, i) => v === b[i]), 'toon off leaves the image alone');
  Object.assign(f, { toonEnabled: true, toonBackground: 1 });
  const c = toneMap(f, acc, it.view, dens);
  let diff = 0, dark = 0;
  for (let i = 0; i < c.length; i += 4) { if (c[i] !== a[i] || c[i + 1] !== a[i + 1]) diff++; if (c[i] + c[i + 1] + c[i + 2] < 60) dark++; }
  ok(diff > W * H * 0.2, 'toon changes the image');
  ok(dark > 0 && dark < W * H * 0.5, 'toon draws outlines');
  const back = parseFlames(flameToXML(f)).flames[0];
  ok(back.toonEnabled === true && back.toonLevels === f.toonLevels && back.toonLineColor === 'BLACK' && back.toonPastel === f.toonPastel, 'toon settings round trip');
  const g = parseFlames(flameToXML(Object.assign(parseFlames(fs.readFileSync(path.join(here, '..', 'examples', 'TINA0003.flame'), 'utf8')).flames[0], {}))).flames[0];
  ok(!g.toonEnabled, 'toon stays off in files without it');
}

// 0.10.20: JWildfire's randomize button (a click: randomize(), a right click: mutate(1))
{
  const R = await import('../engine/variations/registry.js');
  const withParams = R.variationNames().filter(n => (R.createVariation(n).getParameterNames() || []).length > 0);
  const off = withParams.filter(n => !R.canRandomize(n));
  ok(R.canRandomize('julian') && R.canRandomize('kleinian3D') && R.canRandomize('hopalong'), 'randomize button on for julian, kleinian3D, hopalong');
  ok(!R.canRandomize('elliptic') && !R.canRandomize('ztwister') && !R.canRandomize('dc_worley') && !R.canRandomize('glsl_mandala') && !R.canRandomize('curliecue'), 'randomize button off where JWildfire turns it off');
  ok(!R.canRandomize('linear3D') && !R.canRandomize('spherical'), 'randomize button off without parameters');
  ok(off.length === 73, `73 variations with parameters turn the button off (${off.length})`);
  // every randomizable variation randomizes and nudges without errors or non-finite values
  let failed = [], nonFinite = 0, nudgeNone = 0;
  for (const n of withParams.filter(x => R.canRandomize(x))) {
    const v = { name: n, params: R.defaultParams(n) };
    const st = R.newVariationState(n); if (st.res) v.res = st.res;
    const a = R.randomizeVariation(v), b = R.randomizeVariation(v, true);
    if (!a || !b) { failed.push(n); continue; }
    if (b.length === 0) nudgeNone++;
    for (const x of Object.values(v.params)) if (!isFinite(x)) nonFinite++;
  }
  ok(failed.length === 0, 'every randomizable variation randomizes and nudges: ' + failed.join(' '));
  ok(nonFinite === 0, 'randomizing stores only finite values');
  // the variation's own ranges (AmoebaFunc.randomize: lobes 2 .. 15, amp -0.5 .. 0.5)
  let lo = Infinity, hi = -Infinity, alo = Infinity, ahi = -Infinity;
  const am = { name: 'amoeba', params: R.defaultParams('amoeba') };
  for (let i = 0; i < 400; i++) { R.randomizeVariation(am); lo = Math.min(lo, am.params.lobes); hi = Math.max(hi, am.params.lobes); alo = Math.min(alo, am.params.amp); ahi = Math.max(ahi, am.params.amp); }
  ok(lo >= 2 && hi <= 15 && hi - lo > 10 && alo >= -0.5 && ahi <= 0.5, `amoeba randomizes in its own ranges (lobes ${lo.toFixed(2)}..${hi.toFixed(2)}, amp ${alo.toFixed(2)}..${ahi.toFixed(2)})`);
  // the default mutate nudges one parameter by about 1% or 0.1 (ints by 1)
  const ju = { name: 'julian', params: { power: 5, dist: 1 } };
  const ch = R.randomizeVariation(ju, true);
  ok(ch.length === 1 && (ch[0].name === 'power' ? Math.abs(ch[0].to - ch[0].from) === 1 : Math.abs(Math.abs(ch[0].to - ch[0].from) - 0.1) < 1e-9 || Math.abs(Math.abs(ch[0].to - ch[0].from) - 0.01) < 1e-9), 'julian: a nudge changes one parameter by a step');
  // a Java field named like the method (hopalong's java.util.Random randomize) doesn't hide it
  const ho = { name: 'hopalong', params: R.defaultParams('hopalong') };
  ok(Array.isArray(R.randomizeVariation(ho)) && Object.values(ho.params).every(x => isFinite(x)), 'hopalong randomizes despite its randomize field');
  const rp = R.randomizedParams('hopalong'), dp = R.defaultParams('hopalong');
  ok(Object.keys(dp).some(k => rp[k] !== dp[k]), 'random flames randomize hopalong too');
}

// the mutation grid's checks (ui/mutgrid.js) and the gallery's pictures
{
  const { coverage, difference, childOK, breed } = await import('../ui/mutgrid.js');
  const { scriptFile, scriptLabel, NO_PICTURE } = await import('../ui/simple.js');
  const { SCRIPT_LIST } = await import('../engine/scripts/list.js');
  const W = 32, H = 32, img = (f) => { const a = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a.set([...f(x, y), 255], (y * W + x) * 4); return a; };
  const left = img((x) => x < 16 ? [200, 90, 20] : [0, 0, 0]), top = img((x, y) => y < 16 ? [200, 90, 20] : [0, 0, 0]), none = img(() => [0, 0, 0]);
  ok(Math.abs(coverage(left) - 0.5) < 1e-9 && coverage(none) === 0, 'coverage of a tile');
  ok(difference(left, left, W, H) === 0 && difference(left, top, W, H) > 0.1, 'difference between tiles');
  ok(childOK(top, left, W, H, [0, 0, 0]) && !childOK(left, left, W, H, [0, 0, 0]) && !childOK(none, left, W, H, [0, 0, 0]), 'a child must show something, and not the same as its parent');
  for (let k = 0; k < 40; k++) {
    const p = goodRandomFlame('Classic'), before = JSON.stringify(p), c = breed(p, 0.6, true);
    ok(JSON.stringify(p) === before && JSON.stringify(c.layers[0].palette) === JSON.stringify(p.layers[0].palette) && c.layers[0].xforms.every((x, i) => x.color === p.layers[0].xforms[i].color), 'breed leaves the parent alone and can keep the colours');
  }
  const files = SCRIPT_LIST.filter((s) => !NO_PICTURE.includes(s.name)).map((s) => scriptFile(s.name)), root = path.join(here, '..');
  ok(new Set(files).size === files.length && SCRIPT_LIST.every((s) => scriptLabel(s.name)), 'every script has its own picture name and a label');
  ok(NO_PICTURE.every((n) => SCRIPT_LIST.some((s) => s.name === n)), 'the scripts without a picture exist');
  const lost = files.filter((f) => !fs.existsSync(path.join(root, 'thumbs/scripts', f + '.jpg'))), ex = JSON.parse(fs.readFileSync(path.join(root, 'examples/index.json'), 'utf8')).filter((e) => !fs.existsSync(path.join(root, 'thumbs/examples', e.file.replace(/\.flame$/, '.jpg'))));
  ok(!lost.length && !ex.length, 'every example and script in the gallery has a picture: ' + lost.concat(ex.map((e) => e.file)).join(', '));
}

// motion curves (engine/motion.js): JWildfire's Envelope.evaluate, a flame JWildfire wrote and its values per frame,
// the round trip, and keys recorded from edits as JWildfire's editor does
{
  const M = await import('../engine/motion.js');
  const { newFlame, cloneFlame } = await import('../engine/flame.js');
  const mdir = path.join(here, 'motion');
  // a) the envelope, against JWildfire's own classes (Envelope + Spline / Bezier / Linear interpolation)
  const cases = JSON.parse(fs.readFileSync(path.join(mdir, 'envelope_java_cases.json'), 'utf8'));
  let n = 0, bad = 0;
  for (const c of cases) c.t.forEach((t, k) => { n++; const v = M.evalEnvelope({ x: c.x, y: c.y, interpolation: c.i }, t); if (Math.abs(v - c.v[k]) > 1e-9 * Math.max(1, Math.abs(c.v[k]))) bad++; });
  ok(bad === 0, `envelope matches JWildfire on ${n} points (${bad} differ)`);
  // b) a flame written by JWildfire (JwfAnimHarness.java.txt) and JWildfire's values at every frame
  const xml = fs.readFileSync(path.join(mdir, 'jwf_anim.flame'), 'utf8');
  const ref = JSON.parse(fs.readFileSync(path.join(mdir, 'jwf_anim_frames.json'), 'utf8'));
  const check = (f, tag) => {
    let worst = 0;
    const d = (a, b) => { const e = Math.abs(a - b) / Math.max(1, Math.abs(b)); if (!(e <= worst)) worst = e; };
    for (const r of ref) {
      const g = M.frameFlame(f, r.frame), L = g.layers[0], x1 = L.xforms[0], x2 = L.xforms[1], v = x1.variations[0];
      d(g.brightness, r.brightness); d(g.camRoll, r.camRoll); d(g.pixelsPerUnit, r.pixelsPerUnit); d(L.density, r.density); d(x1.weight, r.w1);
      r.c1.forEach((c, i) => d(x1.coefs[i], c)); r.c2.forEach((c, i) => d(x2.coefs[i], c)); r.p2.forEach((c, i) => d(x2.post[i], c));
      d(v.amount, r.amount); d(v.params.power, r.power); d(v.params.dist, r.dist);
    }
    ok(worst < 1e-12, `${tag}: every curve matches JWildfire at all ${ref.length} frames (worst ${worst})`);
  };
  const f = parseFlames(xml).flames[0];
  ok(f.frameCount === 60 && f.fps === 30 && f.frame === 1, 'frame, frame_count and fps read');
  const names = M.allCurves(f).map(c => c.name).sort().join(' ');
  ok(names === 'amount brightness camRoll density dist pixelsPerUnit power weight xyCoeff20 xyPostRotate xyRotate xyScale', 'all its curves read: ' + names);
  ok(!!f.curves.pixelsPerUnit.parent && f.curves.pixelsPerUnit.parent.x.length === 2, 'a parent curve is read');
  ok(!Object.keys(f.extra).some(k => /Curve_/.test(k)) && f.layers[0].xforms.every(x => !Object.keys(x.extra).some(k => /Curve_|_point_count/.test(k))), 'curve attributes do not stay in extra');
  check(f, 'read');
  const back = parseFlames(flameToXML(f, 'test')).flames[0];
  check(back, 'written and read again');
  ok(/brightnessCurve_point_count="3"/.test(flameToXML(f, 'test')) && /julian_amountCurve_x1="60"/.test(flameToXML(f, 'test')) && /julian_power_point_count="3"/.test(flameToXML(f, 'test')), 'written with JWildfire\'s attribute names');
  const plain = parseFlames(flameToXML(newFlame(), 'test')).flames[0];
  ok(!/frame_count|Curve_/.test(flameToXML(newFlame(), 'test')) && plain.frameCount === 100 && plain.fps === 25, 'a flame without animation writes none');
  // c) materialized: the fields hold the frame's values; only rotate / scale curves need a copy to render
  const g = cloneFlame(f);
  M.applyFrame(g, 30);
  ok(Math.abs(g.brightness - ref[29].brightness) < 1e-12 && Math.abs(g.layers[0].xforms[0].weight - ref[29].w1) < 1e-12, 'applyFrame sets the fields');
  ok(M.renderFlame(g, 30) !== g && M.renderFlame(newFlame(), 1).layers.length === 1, 'renderFlame copies only for rotate / scale curves');
  const nf = newFlame(); ok(M.renderFlame(nf, 5) === nf && !M.hasCurves(nf) && M.hasCurves(f), 'hasCurves / renderFlame of a still flame');
  // d) recording keys (FrameControlsUtil.updateKeyFrame)
  const h = newFlame();
  let snap = M.snapshot(h);
  h.brightness = 5; ok(M.record(h, snap, 1).length === 0 && !h.curves, 'an edit on frame 1 without a curve is just an edit');
  snap = M.snapshot(h); h.brightness = 7;
  const r1 = M.record(h, snap, 40);
  ok(r1.length === 1 && h.curves.brightness.enabled && h.curves.brightness.x.join() === '1,40' && h.curves.brightness.y.join() === '5,7', 'an edit on frame 40 keys frame 1 (old value) and 40');
  snap = M.snapshot(h); h.brightness = 8; M.record(h, snap, 40);
  ok(h.curves.brightness.x.join() === '1,40' && h.curves.brightness.y[1] === 8, 'a second edit updates the key');
  snap = M.snapshot(h); h.brightness = 4; M.record(h, snap, 1);
  ok(h.curves.brightness.y[0] === 4, 'an edit on frame 1 updates the curve\'s first key');
  const xf0 = h.layers[0].xforms[0] || (h.layers[0].xforms[0] = { weight: 0.5, color: 0, colorSymmetry: 0, opacity: 1, material: 0, materialSpeed: 0, coefs: [1, 0, 0, 1, 0, 0], post: [1, 0, 0, 1, 0, 0], yz: [1, 0, 0, 1, 0, 0], yzPost: [1, 0, 0, 1, 0, 0], zx: [1, 0, 0, 1, 0, 0], zxPost: [1, 0, 0, 1, 0, 0], variations: [{ name: 'julia', amount: 1, params: {} }], extra: {} });
  snap = M.snapshot(h); xf0.coefs[4] = 0.25; xf0.variations[0].amount = 0.5; M.record(h, snap, 20);
  ok(xf0.curves.xyCoeff20.x.join() === '1,20' && xf0.curves.xyCoeff20.y[1] === 0.25 && xf0.variations[0].curves.amount.y.join() === '1,0.5', 'transform and variation edits are keyed');
  M.applyFrame(h, 10);
  ok(h.brightness > 4 && h.brightness < 8, 'between keys the value is interpolated');
  ok(M.nextKeyFrame(h, 1, true) === 20 && M.nextKeyFrame(h, 20, true) === 40 && M.nextKeyFrame(h, 40, false) === 20 && M.hasKeyAt(h, 40), 'next / previous key');
  ok(M.deleteKeysAt(h, 40) === 1 && h.curves.brightness.x.join() === '1', 'deleting the keys at a frame');
  const nc = M.newCurve([1, 50], [0, 1]); M.setKey(nc, 25, 3); M.moveKey(nc, 1, 60, 2);
  ok(nc.x.join() === '1,49,50' && nc.y.join() === '0,2,1', 'keys stay in frame order');
}

console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
