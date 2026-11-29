// glslgen.js — builds the WebGL2 iterate shader for one flame layer from the validated
// GPU variation snippets (gpuvars.js), and packs the layer's numbers into a parameter texture.
// The shader structure depends only on the flame's "shape" (which variations, colour types,
// final xforms, preserveZ); every number (affine coefficients, amounts, variation parameters,
// colour speed, opacity) is read from the parameter texture, so editing values never recompiles.
import { GPU_VARS } from './gpuvars.js';
import { GLSL_PRELUDE } from './prelude.js';
import { createVariation, resolveName } from '../variations/registry.js';
import { tableFor } from './gputables.js';

const EPS = 1e-8;
export const PAR_W = 4096;
export const TABLE = 1024;
export const FUSE = 43;

export const MAX_STATE = 3; // per-walker floats for variations that remember something between iterations

export function gpuSupportsVariation(name) { return !!GPU_VARS[resolveName(name)]; }

// why a flame can't run on the GPU (null = it can)
export function gpuUnsupportedReason(flame) {
  const bad = new Set();
  for (const L of flame.layers) {
    if (!L.visible || !L.xforms.length) continue;
    // variations that keep state between iterations share MAX_STATE floats per walker
    let st = 0;
    for (const xf of [...L.xforms, ...L.finalXForms]) for (const v of xf.variations) { const g = (v.amount || v.amount === 0) && GPU_VARS[resolveName(v.name)]; if (g && g.state) st += g.state.length; }
    if (st > MAX_STATE) bad.add('more than ' + MAX_STATE + ' state values (dc_dmodulus, ...) in one layer');
    for (const xf of [...L.xforms, ...L.finalXForms]) {
      const ct = xf.colorType;
      if (ct && !['DIFFUSION', 'NONE', 'CYCLIC'].includes(ct)) bad.add('color type ' + ct);
      for (const v of xf.variations) {
        if (!v.amount && v.amount !== 0) continue;
        const n = resolveName(v.name);
        const g = GPU_VARS[n];
        if (!g) { bad.add(v.name); continue; }
        // a priority override that moves a variation out of its natural group ("enforced") stays on the CPU
        const up = (v.priority === null || v.priority === undefined) ? g.prio : v.priority;
        if (Math.sign(up) !== Math.sign(g.prio)) bad.add(v.name + ' (priority override)');
      }
    }
  }
  return bad.size ? [...bad] : null;
}

// numeric parameter values in the order the GPU snippet expects
function paramValues(v, g) {
  const f = createVariation(v.name);
  const out = {};
  if (f) {
    for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
    for (const [pn, pv] of Object.entries(v.params || {})) { try { f.setParameter(pn, pv); } catch (e) { } }
    // a dynamic parameter list (JWildfire's dynamicParameterExpansion): the GPU code reads the hidden ones too
    if (f.constructor.ALL_PARAMS && f.allParameterValues) { const av = f.allParameterValues(); f.constructor.ALL_PARAMS.forEach((n, i) => { out[n] = Number(av[i]); }); }
    else { const names = f.getParameterNames() || [], vals = f.getParameterValues() || []; names.forEach((n, i) => { out[n] = Number(vals[i]); }); }
  }
  return g.params.map(p => { const x = out[p]; return x === x && x !== undefined ? x : 0; });
}

// structure key: changes only when the shader has to change
export function layerKey(flame, L) {
  const xk = (xf, fin) => [xf.colorType || (fin ? 'NONE' : 'DIFFUSION'), xf.variations.filter(v => v.amount || v.amount === 0).map(v => resolveName(v.name))];
  return JSON.stringify([!!flame.preserveZ, L.xforms.map(x => xk(x, false)), L.finalXForms.map(x => xk(x, true))]);
}

// ------------------------------------------------------------------ parameter packing
// per xform: [0..5] coefs, [6..11] yz, [12..17] zx, [18..23] post, [24..29] yzPost, [30..35] zxPost,
//            [36] c1, [37] c2, [38] colorSymmetry, [39] opacity, then per variation: amount, params...
const XF_FIXED = 40;

function packXForm(xf, fin, arr, st) {
  const base = arr.length;
  const id = [1, 0, 0, 1, 0, 0];
  for (const k of ['coefs', 'yz', 'zx', 'post', 'yzPost', 'zxPost']) arr.push(...(xf[k] || id).slice(0, 6));
  const colorType = xf.colorType || (fin ? 'NONE' : 'DIFFUSION');
  const sym = Math.max(-1, Math.min(1, xf.colorSymmetry));
  let c1 = (1 + sym) * 0.5, c2 = xf.color * (1 - sym) * 0.5;
  if (colorType !== 'DIFFUSION') { c1 = 1; c2 = 0; }
  arr.push(c1, c2, sym, xf.opacity);
  const vars = [];
  for (const v of xf.variations) {
    if (!v.amount && v.amount !== 0) continue;
    const g = GPU_VARS[resolveName(v.name)];
    const off = arr.length;
    arr.push(v.amount, ...paramValues(v, g));
    // a variation with a table (numbers its CPU instance computes from the parameters) gets it right after them
    let tb = -1;
    if (g.table) { tb = arr.length; const t = tableFor(resolveName(v.name), v); for (let i = 0; i < t.length; i++) arr.push(t[i]); }
    const slot = st.init.length;
    if (g.state) st.init.push(...g.state);
    vars.push({ g, off, slot, tb });
  }
  return { base, colorType, vars };
}

export function packLayer(flame, L) {
  const arr = [];
  const st = { init: [] };
  const xfs = L.xforms.map(x => packXForm(x, false, arr, st));
  const fin = L.finalXForms.map(x => packXForm(x, true, arr, st));
  // next-xform tables (same as Layer.refreshModWeightTables)
  const n = L.xforms.length;
  const next = new Float32Array(TABLE * n);
  for (let k = 0; k < n; k++) {
    const tp = new Float64Array(n);
    let tot = 0;
    for (let i = 0; i < n; i++) {
      const mw = L.xforms[k].modWeights && L.xforms[k].modWeights[i] !== undefined ? L.xforms[k].modWeights[i] : 1.0;
      tp[i] = L.xforms[i].weight * mw; tot += tp[i];
    }
    const row = next.subarray(k * TABLE, (k + 1) * TABLE);
    row.fill(-1);
    if (tot > 0) {
      let loop = 0;
      for (let i = 0; i < TABLE; i++) {
        let total = 0, j = -1;
        do { j++; total += tp[j]; } while (!((total > loop) || (j === n - 1)));
        row[i] = j;
        loop += tot / TABLE;
      }
    }
  }
  const h = Math.max(1, Math.ceil(arr.length / PAR_W));
  const par = new Float32Array(PAR_W * h);
  par.set(arr);
  const pal = new Float32Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const c = L.palette[i] || [0, 0, 0];
    pal[i * 4] = c[0] * 200.0 / 256.0; pal[i * 4 + 1] = c[1] * 200.0 / 256.0; pal[i * 4 + 2] = c[2] * 200.0 / 256.0; pal[i * 4 + 3] = 1;
  }
  return { par, parH: h, next, nXf: n, xfs, fin, pal, stateInit: st.init };
}

// ------------------------------------------------------------------ shader source
const P = (k) => `PAR(${k})`;
const fmtF = (v) => { const t = String(Number(v)); return /[.eE]/.test(t) ? t : t + '.0'; };

function xformFunc(name, x, preserveZ) {
  const b = x.base;
  const lines = [];
  lines.push(`void ${name}() {`);
  // colour
  if (x.colorType === 'CYCLIC') lines.push(`  float aCol = c_fmod(T_col + ${P(b + 38)}, 1.0); if (aCol < 0.0) aCol += 1.0;`);
  else lines.push(`  float aCol = T_col * ${P(b + 36)} + ${P(b + 37)};`);
  // affine (XY, then YZ, then ZX, then the offsets — as XForm.transformPoint)
  lines.push(`  float x = T_x, y = T_y, z = T_z, nx, ny, nz;
  nx = ${P(b)} * x + ${P(b + 2)} * y; ny = ${P(b + 1)} * x + ${P(b + 3)} * y; x = nx; y = ny;
  ny = ${P(b + 6)} * y + ${P(b + 8)} * z; nz = ${P(b + 7)} * y + ${P(b + 9)} * z; y = ny; z = nz;
  nx = ${P(b + 12)} * x + ${P(b + 14)} * z; nz = ${P(b + 13)} * x + ${P(b + 15)} * z; x = nx; z = nz;
  S_x = x + ${P(b + 4)} + ${P(b + 16)}; S_y = y + ${P(b + 5)} + ${P(b + 10)}; S_z = z + ${P(b + 11)} + ${P(b + 17)};
  S_x0 = S_x; S_y0 = S_y; S_z0 = S_z;
  S_doHide = T_hide; S_pal = aCol;
  S_px = 0.0; S_py = 0.0; S_pz = 0.0;
  precalc();`);
  const groups = [x.vars.filter(v => v.g.prio < 0), x.vars.filter(v => v.g.prio === 0), x.vars.filter(v => v.g.prio > 0)];
  groups.forEach((grp, gi) => {
    for (const v of grp) {
      let code = preserveZ ? (v.g.codeZ || v.g.code) : v.g.code;
      if (preserveZ && v.g.zAdd) code += '\nS_pz += @AMT@ * S_z;';
      // xform->a..f = x' = a*x + b*y + c, y' = d*x + e*y + f  (coefs[0..5] = 00 01 10 11 20 21)
      const XFI = { a: 0, b: 2, c: 4, d: 1, e: 3, f: 5 };
      code = code.replace(/@XF:(p?)([a-f])@/g, (m, q, l) => P(b + (q ? 18 : 0) + XFI[l])).replace(/@ST([0-2])@/g, (m, i) => 'W_st' + (v.slot + +i)).replace(/@TB@/g, String(v.tb)).replace(/@AMT@/g, P(v.off)).replace(/@P:([A-Za-z0-9_ ]+)@/g, (m, pn) => P(v.off + 1 + v.g.params.indexOf(pn)));
      lines.push('  {', code.split('\n').map(l => '    ' + l).join('\n'), '  }');
      if (gi === 0) lines.push('  precalc();');
    }
  });
  // post affine
  lines.push(`  x = S_px; y = S_py; z = S_pz;
  nx = ${P(b + 18)} * x + ${P(b + 20)} * y; ny = ${P(b + 19)} * x + ${P(b + 21)} * y; x = nx; y = ny;
  ny = ${P(b + 24)} * y + ${P(b + 26)} * z; nz = ${P(b + 25)} * y + ${P(b + 27)} * z; y = ny; z = nz;
  nx = ${P(b + 30)} * x + ${P(b + 32)} * z; nz = ${P(b + 31)} * x + ${P(b + 33)} * z; x = nx; z = nz;
  T_x = x + ${P(b + 22)} + ${P(b + 34)}; T_y = y + ${P(b + 23)} + ${P(b + 28)}; T_z = z + ${P(b + 29)} + ${P(b + 35)};
  T_col = S_pal; T_hide = S_doHide;`);
  if (x.colorType !== 'NONE') lines.push('  T_rgb = S_pal;');
  lines.push('}');
  return lines.join('\n');
}

export function iterateShader(flame, packed) {
  const preserveZ = !!flame.preserveZ;
  const helpers = new Set();
  const funcs = [];
  packed.xfs.forEach((x, i) => { x.vars.forEach(v => v.g.fn && helpers.add(v.g.fn)); funcs.push(xformFunc('XF' + i, x, preserveZ)); });
  packed.fin.forEach((x, i) => { x.vars.forEach(v => v.g.fn && helpers.add(v.g.fn)); funcs.push(xformFunc('FIN' + i, x, preserveZ)); });
  const dispatch = packed.xfs.map((x, i) => `${i ? 'else ' : ''}if (k == ${i}) XF${i}();`).join('\n    ');
  const finals = packed.fin.map((x, i) => `FIN${i}();`).join(' ');
  const opac = packed.xfs.map((x, i) => `${i ? 'else ' : ''}if (k == ${i}) op = ${P(x.base + 39)};`).join(' ');
  return `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uS0, uS1, uPar, uNext, uS3;
uniform uint uSeed;
uniform float uDens2;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
layout(location=2) out vec4 o2;
layout(location=3) out vec4 o3;
uint g_s;
float rnd() {
  g_s = g_s * 747796405u + 2891336453u;
  uint w = ((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u;
  w = (w >> 22u) ^ w; g_s = w;
  return float(w >> 8) * (1.0 / 16777216.0);
}
float PAR(int k) { return texelFetch(uPar, ivec2(k & ${PAR_W - 1}, k >> ${Math.log2(PAR_W)}), 0).r; }
float PART(int b, int i) { return PAR(b + i); }
${GLSL_PRELUDE}
float S_x, S_y, S_z, S_px, S_py, S_pz, S_pal, S_r2, S_r, S_rinv, S_phi, S_theta, S_x0, S_y0, S_z0;
bool S_doHide;
float W_st0, W_st1, W_st2;   // per-walker variation state, kept in o3.yzw
float T_x, T_y, T_z, T_col, T_rgb; bool T_hide;
void precalc() {
  S_r2 = S_x * S_x + S_y * S_y; S_r = sqrt(S_r2); S_rinv = 1.0 / S_r;
  S_phi = atan(S_x, S_y); S_theta = 0.5 * PI - S_phi; if (S_theta > PI) S_theta -= 2.0 * PI;
}
${[...helpers].join('\n')}
${funcs.join('\n')}
bool bad(float v) { return isnan(v) || isinf(v); }
void main() {
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 s0 = texelFetch(uS0, id, 0), s1 = texelFetch(uS1, id, 0), s3 = texelFetch(uS3, id, 0);
  W_st0 = s3.y; W_st1 = s3.z; W_st2 = s3.w;
  g_s = uint(id.x) | (uint(id.y) << 12);
  g_s = g_s * 747796405u + 2891336453u ^ uSeed; rnd(); g_s ^= uSeed * 2654435761u; rnd();
  float px = s0.x, py = s0.y, pz = s0.z, pcol = s0.w;
  int xf = int(s1.x); float fuse = s1.y, prgb = s1.z; bool phide = s1.w > 0.5;
  bool plot = false;
  float qx = 0.0, qy = 0.0, qz = 0.0, qrgb = 0.0;
  bool reset = fuse < 0.0;
  if (!reset && !(fuse <= 0.0 && uDens2 < 1.0 && rnd() > uDens2)) {   // warm-up iterations ignore layer density, like preFuse
    int k = int(texelFetch(uNext, ivec2(int(rnd() * ${TABLE}.0), xf), 0).r);
    if (k < 0) reset = true;
    else {
      T_x = px; T_y = py; T_z = pz; T_col = pcol; T_rgb = prgb; T_hide = phide;
    ${dispatch}
      if (bad(T_x) || bad(T_y) || bad(T_z)) reset = true;
      else {
        xf = k; px = T_x; py = T_y; pz = T_z; pcol = T_col; prgb = T_rgb; phide = T_hide;
        float op = 1.0;
        ${opac}
        plot = fuse <= 0.0 && abs(op) > ${EPS} && !(abs(op - 1.0) > ${EPS} && rnd() > op);
        if (plot) {
          ${finals}
          plot = !T_hide && !(bad(T_x) || bad(T_y) || bad(T_z));
          qx = T_x; qy = T_y; qz = T_z; qrgb = T_rgb;
        }
        fuse = max(fuse - 1.0, 0.0);
      }
    }
  }
  if (reset) {
    px = 2.0 * rnd() - 1.0; py = 2.0 * rnd() - 1.0; pz = 0.0; pcol = rnd(); prgb = pcol;
    xf = 0; fuse = ${FUSE}.0; phide = false; plot = false;
    ${(packed.stateInit || []).map((v, i) => `W_st${i} = ${fmtF(v)};`).join(' ')}
  }
  o0 = vec4(px, py, pz, pcol);
  o1 = vec4(float(xf), fuse, prgb, phide ? 1.0 : 0.0);
  o2 = vec4(qx, qy, qz, plot ? 1.0 : 0.0);
  o3 = vec4(qrgb, W_st0, W_st1, W_st2);
}
`;
}

// ------------------------------------------------------------------ plot shaders
// one vertex per walker (x one instance per post-symmetry copy); projection and binning match
// FlameIterator.projectSym/project exactly, raster row sy lands in readPixels row sy.
export function plotShaders(flame, view) {
  const sym = flame.postSymmetryType || 'NONE';
  const vs = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uP0, uP1, uPal;
uniform int uW;
uniform float uLw;
uniform vec3 uA, uB;          // fx = px*ax + py*bx + cx ; fy = py*ay - px*by + cy
uniform float uRW, uRH, uTile0, uTileH;
uniform mat3 uCam; uniform vec3 uCamPos; uniform float uPersp; uniform int u3D;
uniform int uSym; uniform vec2 uSymC; uniform float uSymHalf, uSymCa, uSymSa; uniform int uSymRot; uniform float uSymDa;
uniform float uAA, uAAr, uBws, uBhs; uniform uint uSeed;
out vec4 vCol;
uint g_s;
float rnd() {
  g_s = g_s * 747796405u + 2891336453u;
  uint w = ((g_s >> ((g_s >> 28u) + 4u)) ^ g_s) * 277803737u;
  w = (w >> 22u) ^ w; g_s = w;
  return float(w >> 8) * (1.0 / 16777216.0);
}
void off() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vCol = vec4(0.0); }
void main() {
  ivec2 t = ivec2(gl_VertexID % uW, gl_VertexID / uW);
  vec4 a = texelFetch(uP0, t, 0);
  if (a.w < 0.5) { off(); return; }
  float x = a.x, y = a.y, z = a.z;
  int inst = gl_InstanceID;
  if (uSym == 1) {            // POINT: original, then 'order' rotations (the first is the identity, as on the CPU)
    if (inst > 0) {
      float an = float(inst - 1) * uSymDa, c = cos(an), s = sin(an);
      float dx = x - uSymC.x, dy = y - uSymC.y;
      x = uSymC.x + dx * c + dy * s; y = uSymC.y + dy * c - dx * s;
    }
  } else if (uSym == 2 || uSym == 3) {   // X_AXIS / Y_AXIS mirror pair
    bool second = inst == 1;
    if (uSym == 2) { float dx = x - uSymC.x; x = second ? uSymC.x - dx - uSymHalf : uSymC.x + dx + uSymHalf; }
    else { float dy = y - uSymC.y; y = second ? uSymC.y - dy - uSymHalf : uSymC.y + dy + uSymHalf; }
    if (uSymRot == 1) {
      float dx = x - uSymC.x, dy = y - uSymC.y;
      float sa = second ? -uSymSa : uSymSa;
      x = uSymC.x + dx * uSymCa + dy * sa; y = uSymC.y + dy * uSymCa - dx * sa;
    }
  }
  float px = x, py = y;
  if (u3D == 1) {
    vec3 c = uCam * vec3(x, y, z) + uCamPos;
    float zr = 1.0 - uPersp * c.z + uCamPos.z;
    if (zr < 1e-8) { off(); return; }
    px = c.x / zr; py = c.y / zr;
  }
  float fx = px * uA.x + py * uA.y + uA.z;
  float fy = py * uB.x - px * uB.y + uB.z;
  if (!(fx >= 0.0 && fx <= uRW && fy >= 0.0 && fy <= uRH)) { off(); return; }
  float sx, sy;
  g_s = uint(gl_VertexID) * 9781u + uint(inst) * 6271u + uSeed; rnd();
  if (uAA > 0.0 && rnd() > 1.0 - uAA) {
    float dr = exp(uAAr * sqrt(-log(rnd()))) - 1.0;
    float da = rnd() * 6.283185307179586;
    sx = trunc(fx + dr * cos(da) + 0.5); sy = trunc(fy + dr * sin(da) + 0.5);
    if (sx < 0.0 || sy < 0.0) { off(); return; }
  } else { sx = floor(fx + 0.5); sy = floor(fy + 0.5); }
  if (sx >= uRW || sy >= uRH) { off(); return; }
  float ty = sy - uTile0;
  if (ty < 0.0 || ty >= uTileH) { off(); return; }
  float c = texelFetch(uP1, t, 0).x;
  float fi = trunc(c * 254.0 + 0.5);
  int idx = isnan(fi) ? 0 : int(clamp(fi, 0.0, 255.0));
  vCol = vec4(texelFetch(uPal, ivec2(idx, 0), 0).rgb * uLw, 1.0);
  gl_Position = vec4(-1.0 + 2.0 * (sx + 0.5) / uRW, -1.0 + 2.0 * (ty + 0.5) / uTileH, 0.0, 1.0);
  gl_PointSize = 1.0;
}`;
  const fs = `#version 300 es
precision highp float;
in vec4 vCol; out vec4 o;
void main() { o = vCol; }`;
  let instances = 1, symCode = 0;
  if (sym === 'POINT') { const order = Math.min(64, Math.max(1, flame.postSymmetryOrder | 0)); if (order > 1) { instances = order + 1; symCode = 1; } }
  else if (sym === 'X_AXIS') { instances = 2; symCode = 2; }
  else if (sym === 'Y_AXIS') { instances = 2; symCode = 3; }
  return { vs, fs, instances, symCode };
}
