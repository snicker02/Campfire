// gpu_validate.js — runs in a browser page (tools/gpu_validate.html).
// For every translated GPU variation: run the GLSL on 64 test points and the validated CPU (JS)
// version on the same float32 inputs with the same random-number sequence, then compare.
import { CLASSES as GEN } from '../engine/variations/generated.js';
import { EXTRA_CLASSES } from '../engine/variations/extra.js';
import { INTERNAL_CLASSES, constructVariation } from '../engine/variations/registry.js';
import { EXTRA_CLASSES as MORE_ALL, MORE_VALIDATED } from '../engine/variations/morevars.js';
const MORE = Object.fromEntries(MORE_VALIDATED.map(c => [c, MORE_ALL[c]]));
const CLASSES = { ...GEN, ...MORE, ...EXTRA_CLASSES, ...INTERNAL_CLASSES };
import { instanceTable } from '../engine/gpu/gputables.js';
import { XYZPoint } from '../engine/variations/varbase.js';
import { GLSL_PRELUDE } from './cuda2glsl.mjs';
import { RGB_GLSL } from '../engine/gpu/glslgen.js';

const N = 64, NR = 64;
const f32 = Math.fround;

function mkRand(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 8) / 16777216; }; }

export async function validate(cands) {
  // JWildfire's own meshes, presets and pictures (obj_mesh_primitive_wf, lsystem3D_js, the brushes) are fetched
  // before their tables are built
  { const M = await import('../engine/variations/images.js');
    for (const c of cands) for (const set of [{}, ...(c.sets || [])]) {
      const params = { primitive: 0, presetId: 1, ...set };
      await M.ensureFlameImages({ layers: [{ xforms: [{ variations: [{ name: c.name, params, res: {} }] }] }] }).catch(() => false);
    } }
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no WebGL2 float targets');
  const R = mkRand(12345);
  // test inputs (float32) and random sequences
  const inp = new Float32Array(N * 4), rnd = new Float32Array(N * NR);
  for (let i = 0; i < N; i++) { inp[i * 4] = f32(R() * 4 - 2); inp[i * 4 + 1] = f32(R() * 4 - 2); inp[i * 4 + 2] = f32(R() * 2 - 1); inp[i * 4 + 3] = f32(R()); }
  for (let i = 0; i < rnd.length; i++) rnd[i] = f32(R());
  const tex = (w, h, fmt, ifmt, data) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, gl.FLOAT, data); return t;
  };
  const tIn = tex(N, 1, gl.RGBA, gl.RGBA32F, inp), tRnd = tex(NR, N, gl.RED, gl.R32F, rnd);
  const tO0 = tex(N, 1, gl.RGBA, gl.RGBA32F, null), tO1 = tex(N, 1, gl.RGBA, gl.RGBA32F, null), tO2 = tex(N, 1, gl.RGBA, gl.RGBA32F, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tO0, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tO1, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, tO2, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
  // a test gradient (integers 0..255, as RGBPalette): the CPU instance gets it through xform.getOwner(), the GPU as
  // the renderer's palette texture (* 200 / 256), for the dc_ variations' nearest-gradient-colour mode
  const PAL = [];
  { const PR = mkRand(4711); for (let i = 0; i < 256; i++) PR() < 0.5 && i ? PAL.push(PAL[i - 1].slice()) : PAL.push([Math.floor(PR() * 256), Math.floor(PR() * 256), Math.floor(PR() * 256)]); }
  const palData = new Float32Array(256 * 4);
  PAL.forEach((c, i) => { palData[i * 4] = c[0] * 200 / 256; palData[i * 4 + 1] = c[1] * 200 / 256; palData[i * 4 + 2] = c[2] * 200 / 256; palData[i * 4 + 3] = 1; });
  const tPal = tex(256, 1, gl.RGBA, gl.RGBA32F, palData);
  const owner = { getPalette: () => PAL };
  // the picture variations read the gradient from their layer (their nearest-gradient-colour modes), the others get none as before
  const LAYER_VARS = new Set(['colormap_wf', 'post_colormap_wf', 'displacemap_wf', 'post_displacemap_wf', 'plane_wf']);
  const layerFor = (c) => LAYER_VARS.has(c.name) ? owner : null;
  const vs = `#version 300 es\nvoid main(){ vec2 p = vec2(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1)); gl_Position = vec4(p, 0.0, 1.0); }`;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(e); } return s; };
  const vso = compile(gl.VERTEX_SHADER, vs);
  // statistical test target: SH input points x SW random draws
  const SW = 2048, SH = 8;
  const sT0 = tex(SW, SH, gl.RGBA, gl.RGBA32F, null), sT1 = tex(SW, SH, gl.RGBA, gl.RGBA32F, null), sT2 = tex(SW, SH, gl.RGBA, gl.RGBA32F, null);
  const sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sT0, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, sT1, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, sT2, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
  let R2 = mkRand(777);
  const out0 = new Float32Array(N * 4), out1 = new Float32Array(N * 4);

  const results = [];
  for (const c of cands) {
    // each variation gets its own random sequence, so a result doesn't depend on which others are validated
    { let h = 777; for (const ch of c.name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; R2 = mkRand(h); }
    const C = CLASSES[c.cls];
    const res0 = { name: c.name, key: c.key, ok: false };
    // the defaults, then the parameter sets the snippet lists ("// set:" lines); zAdd is decided on the defaults
    const evalSet = (over, fixedZAdd) => {
    const res = {};
    try {
      // some variations pick random default parameters (julian2's power, ...): make those repeatable too
      const mr = Math.random; Math.random = mkRand(31337); let inst0;
      try { inst0 = constructVariation(C); if (over) for (let q = 0; q < 2; q++) for (const [k, v] of Object.entries(over)) inst0.setParameter(k, v); } finally { Math.random = mr; }
      // a dynamic parameter list: the snippet reads all parameters, hidden ones included
      const vals = {};
      if (C.ALL_PARAMS && inst0.allParameterValues) { const av = inst0.allParameterValues(); C.ALL_PARAMS.forEach((n, i) => { vals[n] = Number(av[i]); }); }
      else (inst0.getParameterNames() || []).forEach((n, i) => { vals[n] = Number(inst0.getParameterValues()[i]); });
      const pn = c.params || inst0.getParameterNames() || [];
      const pv = pn.map(n => n.endsWith('__lo') ? (vals[n.slice(0, -4)] || 0) - Math.fround(vals[n.slice(0, -4)] || 0) : vals[n] === undefined ? 0 : vals[n]);
      // a variation with a table: the numbers its CPU instance computes, in a texture
      let tabTex = null, tabInst = null;
      if (c.table) {
        // an instance with every parameter set (some build their table in setParameter, e.g. the turtle curves' level)
        const tf = constructVariation(C); pn.forEach((n, i) => { if (!n.endsWith('__lo')) tf.setParameter(n, pv[i]); });
        const t = instanceTable(c.name, null, null, tf, c.tableFields); tabInst = tf;
        const h = Math.max(1, Math.ceil(t.length / 4096)), data = new Float32Array(4096 * h); data.set(t);
        tabTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tabTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 4096, h, 0, gl.RED, gl.FLOAT, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      }
      const amount = 0.8;
      // the direct colour a forward variation sets (the dc_ variations): R G B as 0..255 integers, -1 when there is none
      // (rounded, as the GPU carries them: c_rgbpack; a variation that sets fractional values, like maurer_lines, loses
      // less than half a step)
      const r8 = (v) => v === v ? Math.max(0, Math.min(255, Math.floor(v + 0.5))) : v;
      const cRgb = (V) => V.rgbColor ? [r8(V.redColor), r8(V.greenColor), r8(V.blueColor)] : [-1, -1, -1];
      const gRgb = (g2, o) => g2[o] > 0.5 ? [g2[o + 1], g2[o + 2], g2[o + 3]] : [-1, -1, -1];
      const fragFor = (body, stat) => `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uIn; uniform sampler2D uRnd; uniform sampler2D uTab; uniform sampler2D uPalI; uniform float uP[160]; uniform float uX[12];
float PART(int b, int i) { int k = b + i; return texelFetch(uTab, ivec2(k & 4095, k >> 12), 0).r; }
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
int g_ri; int g_pi;
uint g_s;
float rnd() {
${stat ? `g_s = g_s * 747796405u + 2891336453u; uint w = ((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u; w = (w >> 22u) ^ w; g_s = w; return float(w >> 8) * (1.0 / 16777216.0);` : `if (g_ri >= ${NR}) { g_s = g_s * 747796405u + 2891336453u; uint w = ((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u; w = (w >> 22u) ^ w; g_s = w; return float(w >> 8) * (1.0 / 16777216.0); } float v = texelFetch(uRnd, ivec2(g_ri, g_pi), 0).r; g_ri++; return v;`}
}
${GLSL_PRELUDE}
${RGB_GLSL}
${c.fn || ''}
void main() {
  g_pi = int(gl_FragCoord.x); g_ri = 0; g_s = uint(g_pi + int(gl_FragCoord.y) * 4096); g_s = g_s * 747796405u + 2891336453u; g_s = (((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u); g_s = (g_s >> 22u) ^ g_s;
  vec4 a = texelFetch(uIn, ivec2(${stat ? 'int(gl_FragCoord.y)' : 'g_pi'}, 0), 0);
  float S_x = a.x, S_y = a.y, S_z = a.z, S_pal = a.w;
  float aCol = a.w;   // the affine point's colour (pAffineTP.color; xformFunc's aCol)
  ${c.prio > 0 ? 'float S_px = 0.7 * a.x + 0.13, S_py = 0.7 * a.y - 0.21, S_pz = 0.7 * a.z + 0.09;' : 'float S_px = 0.1, S_py = 0.2, S_pz = 0.05;'} bool S_doHide = false;
  bool S_useRgb = false; float S_cR = 0.0, S_cG = 0.0, S_cB = 0.0, S_cA = 0.0;
  float S_x0 = S_x, S_y0 = S_y, S_z0 = S_z;
  float S_r2 = S_x * S_x + S_y * S_y; float S_r = sqrt(S_r2); float S_rinv = 1.0 / S_r;
  float S_phi = atan(S_x, S_y); float S_theta = 0.5 * PI - S_phi; if (S_theta > PI) S_theta -= 2.0 * PI;
  ${(c.state || []).map((v, i) => `float W_st${i} = ${Number(v).toFixed(8)};`).join(' ')}
  {
${body.replace(/@ST([0-9]|10)@/g, 'W_st$1').replace(/@XF:(p?)([a-f])@/g, (m, q, l) => `uX[${(q ? 6 : 0) + 'abcdef'.indexOf(l)}]`).replace(/@TB@/g, '0').replace(/@AMT@/g, 'uP[0]').replace(/@P:([^@]+)@/g, (m, p) => `uP[${1 + pn.indexOf(p)}]`)}
  }
  o0 = vec4(S_px, S_py, S_pz, S_pal); o1 = vec4(S_x, S_y, S_z, S_doHide ? 1.0 : 0.0);
  o2 = S_useRgb ? vec4(1.0, float(c_dc8(S_cR)), float(c_dc8(S_cG)), float(c_dc8(S_cB))) : vec4(0.0);
}`;
      const runGPU = (body, stat) => {
        const fso = compile(gl.FRAGMENT_SHADER, fragFor(body, stat));
        const pr = gl.createProgram(); gl.attachShader(pr, vso); gl.attachShader(pr, fso); gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(pr));
        gl.useProgram(pr);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tIn); gl.uniform1i(gl.getUniformLocation(pr, 'uIn'), 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tRnd); gl.uniform1i(gl.getUniformLocation(pr, 'uRnd'), 1);
        if (tabTex) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tabTex); gl.uniform1i(gl.getUniformLocation(pr, 'uTab'), 2); }
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tPal); gl.uniform1i(gl.getUniformLocation(pr, 'uPalI'), 3);
        const P = new Float32Array(160); P[0] = amount; pv.forEach((v, i) => { P[1 + i] = v; });
        gl.uniform1fv(gl.getUniformLocation(pr, 'uP'), P);
        gl.uniform1fv(gl.getUniformLocation(pr, 'uX'), new Float32Array([XC[0], XC[2], XC[4], XC[1], XC[3], XC[5], XP[0], XP[2], XP[4], XP[1], XP[3], XP[5]]));
        const W = stat ? SW : N, H = stat ? SH : 1;
        gl.bindFramebuffer(gl.FRAMEBUFFER, stat ? sfb : fb); gl.viewport(0, 0, W, H);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const o0 = new Float32Array(W * H * 4), o1 = new Float32Array(W * H * 4), o2 = new Float32Array(W * H * 4);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, o0);
        gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, o1);
        gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, o2);
        gl.deleteProgram(pr); gl.deleteShader(fso);
        return [o0, o1, o2];
      };
      const XC = [0.9, 0.2, -0.3, 1.1, 0.4, -0.25], XP = [1.05, -0.1, 0.15, 0.95, -0.2, 0.3];
      const xf = { getXYCoeff00: () => XC[0], getXYCoeff01: () => XC[1], getXYCoeff10: () => XC[2], getXYCoeff11: () => XC[3], getXYCoeff20: () => XC[4], getXYCoeff21: () => XC[5], getXYPostCoeff00: () => XP[0], getXYPostCoeff01: () => XP[1], getXYPostCoeff10: () => XP[2], getXYPostCoeff11: () => XP[3], getXYPostCoeff20: () => XP[4], getXYPostCoeff21: () => XP[5], getColor: () => 0.4, getColorSymmetry: () => 0.2, getWeight: () => 0.5, getOpacity: () => 1, getOwner: () => owner,
        // no YZ / ZX or post affine (polyhedral_sphere reads these flags in init())
        isHasXYCoeffs: () => false, isHasYZCoeffs: () => false, isHasZXCoeffs: () => false, isHasXYPostCoeffs: () => false, isHasYZPostCoeffs: () => false, isHasZXPostCoeffs: () => false };
      const score = (preserveZ, body) => {
        const [g0, g1, g2] = runGPU(body);
        // "// tableinst": a variation whose init() draws something random of its own (nsudoku's puzzle) is compared
        // against the instance its table came from, not re-initialised (which would draw another)
        let f = c.tableInst && tabInst ? tabInst : constructVariation(C);
        if (f !== tabInst) pn.forEach((n, i) => { if (!n.endsWith('__lo')) f.setParameter(n, pv[i]); });
        let seq = null, k = 0;
        // past the point's 64 numbers (retry loops): a generator of its own, so a loop can't run out
        const ctx = { random: (n) => { const v = k < seq.length ? seq[k++] : R2(); return n === undefined ? v : Math.trunc(v * n); }, isPreserveZCoordinate: () => preserveZ, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
        seq = rnd.subarray(0, NR); k = 0;
        if (f !== tabInst) { f.initOnce(ctx, layerFor(c), xf, amount); f.init(ctx, layerFor(c), xf, amount); }
        let matched = 0, total = 0, firstBad = null;
        for (let i = 0; i < N; i++) {
          const A = new XYZPoint(), V = new XYZPoint();
          A.x = inp[i * 4]; A.y = inp[i * 4 + 1]; A.z = inp[i * 4 + 2]; A.color = inp[i * 4 + 3];
          if (c.prio > 0) { V.x = 0.7 * A.x + 0.13; V.y = 0.7 * A.y - 0.21; V.z = 0.7 * A.z + 0.09; } else { V.x = 0.1; V.y = 0.2; V.z = 0.05; } V.color = A.color;
          if (c.state) { f = constructVariation(C); pn.forEach((n, i) => { if (!n.endsWith('__lo')) f.setParameter(n, pv[i]); }); if (c.reseed) f.setParameter(c.reseed, 7919 * i + 13); seq = rnd.subarray(0, NR); k = 0; f.initOnce(ctx, layerFor(c), xf, amount); f.init(ctx, layerFor(c), xf, amount); }
          seq = rnd.subarray(i * NR, i * NR + NR); k = 0;
          // the inverse part of a pre/post-inverse variation: invtransform, which may write either point (ringtile
          // adds to the variation sum), so both are compared
          if (c.inv) f.invtransform(ctx, xf, A, V, amount); else f.transform(ctx, xf, A, V, amount);
          const gpu = c.inv ? [g1[i * 4], g1[i * 4 + 1], g1[i * 4 + 2], g0[i * 4], g0[i * 4 + 1], g0[i * 4 + 2]] : c.prio < 0 ? [g1[i * 4], g1[i * 4 + 1], g1[i * 4 + 2]] : [g0[i * 4], g0[i * 4 + 1], g0[i * 4 + 2], g0[i * 4 + 3], ...gRgb(g2, i * 4)];
          const cpu = c.inv ? [A.x, A.y, A.z, V.x, V.y, V.z] : c.prio < 0 ? [A.x, A.y, A.z] : [V.x, V.y, V.z, V.color, ...cRgb(V)];
          total++;
          if ((g1[i * 4 + 3] > 0.5) !== !!(c.prio < 0 ? A.doHide : V.doHide)) { if (!firstBad) firstBad = `hide pt${i}`; continue; }
          if ((c.prio < 0 ? A.doHide : V.doHide)) { matched++; continue; }
          let good = true;
          for (let q = 0; q < gpu.length; q++) {
            const a = gpu[q], b = cpu[q];
            const fa = a === a && isFinite(a), fb = b === b && isFinite(b) && Math.abs(b) < 1e30;
            if (!fb) continue;                  // CPU produced junk: the point gets dropped either way
            if (!fa) { good = false; continue; }
            if (Math.abs(a - b) > 2e-3 * Math.max(1, Math.abs(b))) good = false;
          }
          if (good) matched++; else if (!firstBad) firstBad = `pt${i} z=${preserveZ} gpu=${gpu.map(v => v.toPrecision(5))} cpu=${cpu.map(v => v.toPrecision(5))}`;
        }
        return { r: matched / total, firstBad };
      };
      const s0 = score(false, c.code);
      let s1 = score(true, c.codeZ);
      res.zAdd = false;
      if (fixedZAdd !== undefined) { res.zAdd = fixedZAdd; if (fixedZAdd) s1 = score(true, c.codeZ + '\nS_pz += @AMT@ * S_z;'); }
      else if (s1.r < 0.9 && c.prio === 0) {
        const s2 = score(true, c.codeZ + '\nS_pz += @AMT@ * S_z;');
        if (s2.r > s1.r) { s1 = s2; res.zAdd = true; }
      }
      // random-driven variations may draw their random numbers in a different order on the GPU:
      // compare output distributions instead of individual points
      const stat = (preserveZ, body) => {
        const [g0, g1, g2] = runGPU(body, true);
        // "// tableinst": a variation whose init() draws something random of its own (nsudoku's puzzle) is compared
        // against the instance its table came from, not re-initialised (which would draw another)
        let f = c.tableInst && tabInst ? tabInst : constructVariation(C);
        if (f !== tabInst) pn.forEach((n, i) => { if (!n.endsWith('__lo')) f.setParameter(n, pv[i]); });
        const ctx = { random: (n) => { let v = R2(); if (n !== undefined && n > 16777216) v += R2() / 16777216; return n === undefined ? v : Math.trunc(v * n); }, isPreserveZCoordinate: () => preserveZ, isPreview: () => false, getFrame: () => 1, getThreadId: () => 0 };
        if (f !== tabInst) { f.initOnce(ctx, layerFor(c), xf, amount); f.init(ctx, layerFor(c), xf, amount); }
        // the colour columns only for variations whose GPU code sets a direct colour (always-equal columns would
        // inflate the pass ratio of the rest); a CPU direct colour the GPU code doesn't set fails outright
        const rgbCols = !!(c.uses && c.uses.rgb), nc = c.inv ? 6 : c.prio < 0 ? 3 : rgbCols ? 7 : 4;
        let cpuRgb = 0;
        let pass = 0, tests = 0, why = null;
        for (let j = 0; j < SH; j++) {
          const cpu = Array.from({ length: nc }, () => []), gpu = Array.from({ length: nc }, () => []);
          let ch = 0, gh = 0;
          for (let k = 0; k < SW; k++) {
            const A = new XYZPoint(), V = new XYZPoint();
            A.x = inp[j * 4]; A.y = inp[j * 4 + 1]; A.z = inp[j * 4 + 2]; A.color = inp[j * 4 + 3];
            if (c.prio > 0) { V.x = 0.7 * A.x + 0.13; V.y = 0.7 * A.y - 0.21; V.z = 0.7 * A.z + 0.09; } else { V.x = 0.1; V.y = 0.2; V.z = 0.05; } V.color = A.color;
            if (c.state) {
              f = constructVariation(C); pn.forEach((n, i) => { if (!n.endsWith('__lo')) f.setParameter(n, pv[i]); });
              // "// reseed: p": a seed that only orders the variation's own random numbers (the GPU doesn't read it); a
              // fresh instance with the same seed would draw the same numbers every time, so each gets its own
              if (c.reseed) f.setParameter(c.reseed, 7919 * (j * SW + k) + 13);
              if (f !== tabInst) { f.initOnce(ctx, layerFor(c), xf, amount); f.init(ctx, layerFor(c), xf, amount); } }
            if (c.inv) f.invtransform(ctx, xf, A, V, amount); else f.transform(ctx, xf, A, V, amount);
            if (V.rgbColor) cpuRgb++;
            const cv = c.inv ? [A.x, A.y, A.z, V.x, V.y, V.z] : c.prio < 0 ? [A.x, A.y, A.z] : [V.x, V.y, V.z, V.color, ...cRgb(V)];
            const o = (j * SW + k) * 4;
            const gv = c.inv ? [g1[o], g1[o + 1], g1[o + 2], g0[o], g0[o + 1], g0[o + 2]] : c.prio < 0 ? [g1[o], g1[o + 1], g1[o + 2]] : [g0[o], g0[o + 1], g0[o + 2], g0[o + 3], ...gRgb(g2, o)];
            if ((c.prio < 0 ? A.doHide : V.doHide)) ch++; else cv.forEach((v, q) => { if (q < nc && v === v && Math.abs(v) < 1e30) cpu[q].push(v); });
            if (g1[o + 3] > 0.5) gh++; else gv.forEach((v, q) => { if (q < nc && v === v && Math.abs(v) < 1e30) gpu[q].push(v); });
          }
          tests++;
          if (Math.abs(ch - gh) > 0.05 * SW) { if (!why) why = `stat hide ${ch} vs ${gh}`; continue; }
          pass++;
          for (let q = 0; q < nc; q++) {
            tests++;
            const a = cpu[q].sort((x, y) => x - y), b = gpu[q].sort((x, y) => x - y);
            if (Math.abs(a.length - b.length) > 0.05 * SW) { if (!why) why = `stat finite p${j}c${q}`; continue; }
            if (a.length < 100) { pass++; continue; }
            // two-sample Kolmogorov-Smirnov, with the float tolerance
            const A2 = a, B2 = b;
            let ia = 0, ib = 0, D = 0;
            while (ia < A2.length && ib < B2.length) {
              const v = Math.min(A2[ia], B2[ib]);
              // values within the float tolerance count as equal (rounding to a grid would split a point
              // mass in two whenever CPU and GPU land on either side of a grid boundary)
              const tol = 2e-3 * Math.max(1, Math.abs(v));
              while (ia < A2.length && A2[ia] <= v + tol) ia++;
              while (ib < B2.length && B2[ib] <= v + tol) ib++;
              D = Math.max(D, Math.abs(ia / A2.length - ib / B2.length));
            }
            const ok = D < 0.075;
            const qa = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))], spread = qa(a, 0.9) - qa(a, 0.1);
            if (ok) pass++; else if (!why) why = `stat p${j}c${q} D=${D.toFixed(3)} n=${a.length}/${b.length} q10 ${qa(a, .1).toPrecision(4)}/${qa(b, .1).toPrecision(4)} q50 cpu=${qa(a, .5).toPrecision(4)} gpu=${qa(b, .5).toPrecision(4)} q90 ${qa(a, .9).toPrecision(4)}/${qa(b, .9).toPrecision(4)} spread=${spread.toPrecision(3)}`;
          }
        }
        if (cpuRgb && !rgbCols && !c.inv && c.prio >= 0) return { r: 0, firstBad: 'the CPU sets a direct colour, the GPU code does not' };
        return { r: pass / tests, firstBad: why };
      };
      // a distribution match has to hold for three independent random sequences, not just one lucky one
      const statBoth = (preserveZ, body) => {
        const seed = R2;
        const r1 = stat(preserveZ, body);
        { let h = 4242; for (const ch of c.name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; R2 = mkRand(h); }
        const r2 = stat(preserveZ, body);
        { let h = 9001; for (const ch of c.name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; R2 = mkRand(h); }
        const r3 = stat(preserveZ, body);
        R2 = seed;
        return [r1, r2, r3].reduce((w, r) => r.r < w.r ? r : w);
      };
      const strict = c.sets && !c.loose ? 0.98 : 0.9;
      if (c.uses && c.uses.random) {
        if (s0.r < 0.9) { const t = statBoth(false, c.code); if (t.r > s0.r) { s0.r = t.r; s0.firstBad = t.firstBad; res.stat = true; } }
        if (s1.r < 0.9) {
          const t = statBoth(true, c.codeZ + (res.zAdd ? '\nS_pz += @AMT@ * S_z;' : ''));
          if (t.r > s1.r) { s1.r = t.r; s1.firstBad = t.firstBad; res.stat = true; }
          if (s1.r < 0.9 && c.prio === 0 && !res.zAdd && fixedZAdd === undefined) { const t2 = statBoth(true, c.codeZ + '\nS_pz += @AMT@ * S_z;'); if (t2.r > s1.r) { s1.r = t2.r; s1.firstBad = t2.firstBad; res.zAdd = true; res.stat = true; } }
        }
      }
      const matched = Math.min(s0.r, s1.r), total = 1, firstBad = s0.r <= s1.r ? s0.firstBad : s1.firstBad;
      res.match = matched / total;
      // snippets checked on several parameter sets are held to a stricter match
      res.ok = res.match >= strict;
      if (!res.ok) res.why = firstBad;
      if (tabTex) gl.deleteTexture(tabTex);
    } catch (e) { res.match = 0; res.ok = false; res.why = String(e.message || e).slice(0, 300); }
    return res;
    };
    // "// skipdefault": the variation's defaults render on the CPU (glslgen.js CPU_ONLY_WHEN), so only its sets are checked
    const sets = c.skipDefault && c.sets && c.sets.length ? [...c.sets] : [null, ...(c.sets || [])];
    let first = null;
    for (let si = 0; si < sets.length; si++) {
      const r = evalSet(sets[si], first ? first.zAdd : undefined);
      if (!first) { first = r; Object.assign(res0, { zAdd: r.zAdd, stat: r.stat, match: r.match, ok: r.ok, why: r.why }); }
      else if (!r.ok || r.match < res0.match) { res0.match = Math.min(res0.match, r.match); if (!r.ok) { res0.ok = false; res0.why = 'set ' + si + ' ' + JSON.stringify(sets[si]) + ': ' + r.why; } }
      if (r.stat) res0.stat = true;
      if (!res0.ok) break;
    }
    results.push(res0);
  }
  return results;
}
