// gpurenderer.js — WebGL2 chaos-game renderer with the same interface as Renderer (renderer.js).
// Each walker is one texel of a state texture; one pass = one iteration of every walker,
// followed by a point-plot pass that adds the walkers' colours into an RGBA32F raster with
// additive blending. The raster has exactly the CPU accumulator's layout, so it is read back
// and tone mapped by the same toneMap() as the CPU path.
import { computeView } from '../iterator.js';
import { toneMap, achievedDensity } from '../tonemap.js';
import { gpuUnsupportedReason, gpuTrail, layerKey, packLayer, iterateShader, plotShaders, gpuPost, gpuDOF, dofUniforms, PAR_W, TABLE, FUSE } from './glslgen.js';
import { solidActive, withShadows, shadowMapSizes, lightView, cubeSize, ZMIN } from '../solid.js';
import { probeShadowBounds } from '../renderer.js';

const EPS = 1e-8;
const TILE_BYTES = 256 * 1024 * 1024;
const SOLID_URL = new URL('../solid-worker.js', import.meta.url);

let support = null;
// { ok, reason } — cached; checks WebGL2 plus float render targets and float blending
export function gpuSupport() {
  if (support) return support;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) support = { ok: false, reason: 'WebGL2 is not available' };
    else if (!gl.getExtension('EXT_color_buffer_float')) support = { ok: false, reason: 'no float render targets (EXT_color_buffer_float)' };
    else if (!gl.getExtension('EXT_float_blend')) support = { ok: false, reason: 'no float blending (EXT_float_blend)' };
    else support = { ok: true, reason: '', renderer: gl.getParameter(gl.RENDERER) };
    const lc = gl && gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext();
  } catch (e) { support = { ok: false, reason: String(e.message || e) }; }
  return support;
}

// null when the flame can run on the GPU, otherwise a list of reasons
export function gpuFlameProblems(flame) { return gpuUnsupportedReason(flame); }

const FS_TRI = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1)); gl_Position = vec4(p, 0.0, 1.0); }`;

export class GPURenderer {
  constructor({ onImage, onProgress, onWarnings, onContext, toneLive = true, walkers = 256, tileBytes = TILE_BYTES } = {}) {
    this.tileBytes = tileBytes;
    this.onImage = onImage || (() => {});
    this.onProgress = onProgress || (() => {});
    this.onWarnings = onWarnings || (() => {});
    // GPU resets: onContext('lost'), then onContext('restored') once a new context can be made (the caller restarts
    // its render), or onContext('failed') after 3 resets in a minute (start() then returns false: render on the CPU)
    this.onContext = onContext || (() => {});
    this.losses = []; this.gaveUp = false; this.recoverTimer = null;
    this.toneLive = toneLive;
    this.SW = walkers; this.SH = walkers;
    this.gen = 0;
    this.running = false; this.done = false;
    this.samples = 0; this.acc = null; this.image = null; this.view = null; this.flame = null;
    this.toneCost = 20; this.lastTone = 0;
    this.passes = 4;
    this.seedBase = (Math.random() * 4294967295) >>> 0;
    this.frame = 0;
    this.progs = new Map();
    this.lastError = '';
    this.isGPU = true;
  }

  // ------------------------------------------------------------ GL setup
  initGL() {
    if (this.gl && !this.gl.isContextLost()) return true;
    if (this.gaveUp) { this.lastError = 'the GPU reset 3 times in a minute (pick GPU again in Device to retry)'; return false; }
    if (this.recoverTimer) { this.lastError = 'the GPU is resetting'; return false; }
    const cv = this.canvas = document.createElement('canvas');
    this.canvas.width = 1; this.canvas.height = 1;
    const gl = this.canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend')) { this.lastError = 'WebGL2 float rendering not available'; return false; }
    this.gl = gl;
    // a lost context (a driver reset, the GPU process restarting, memory pressure, sleep) is recovered, not fatal
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.canvas === cv) this.contextLost(); });
    cv.addEventListener('webglcontextrestored', () => { if (this.canvas === cv) this.contextBack(); });
    this.progs = new Map();
    this.vao = gl.createVertexArray();
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    return true;
  }

  compile(type, src) {
    const gl = this.gl, s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('shader: ' + e); }
    return s;
  }
  program(vs, fs) {
    const key = vs + '\u0000' + fs;
    let p = this.progs.get(key);
    if (p) return p;
    const gl = this.gl;
    const pr = gl.createProgram();
    gl.attachShader(pr, this.compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, this.compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(pr));
    const u = {};
    const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i); const nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(pr, a.name); }
    p = { pr, u };
    if (this.progs.size > 24) { for (const [k, v] of this.progs) { gl.deleteProgram(v.pr); this.progs.delete(k); break; } }
    this.progs.set(key, p);
    return p;
  }
  tex(w, h, ifmt, fmt, data) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, gl.FLOAT, data || null);
    return t;
  }
  fbo(texs) {
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texs.map((t, i) => gl.COLOR_ATTACHMENT0 + i));
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete ' + st);
    return f;
  }
  freeAll() {
    const gl = this.gl;
    if (!gl) return;
    for (const L of this.layers || []) {
      [...L.s0, ...L.s1, ...(L.s4 || []), ...(L.s5 || []), ...(L.h1 || []), ...(L.h2 || []), L.p0, ...L.p1, L.parTex, L.nextTex, L.palTex].forEach(t => t && gl.deleteTexture(t));
      L.fb.forEach(f => gl.deleteFramebuffer(f));
    }
    for (const T of this.tiles || []) { [T.tex, T.zTex, T.aTex, T.bTex].forEach(t => t && gl.deleteTexture(t)); [T.fb, T.fbZ, T.fbA].forEach(f => f && gl.deleteFramebuffer(f)); }
    for (const M of this.shadowMaps || []) if (M) { gl.deleteTexture(M.tex); gl.deleteFramebuffer(M.fb); }
    this.layers = []; this.tiles = []; this.shadowMaps = [];
  }

  contextLost() {
    this.stop();
    this.fence = null;
    const now = performance.now();
    this.losses = this.losses.filter(t => now - t < 60000); this.losses.push(now);
    // everything on the GPU is gone with the context: drop it all (nothing to delete)
    this.layers = []; this.tiles = []; this.shadowMaps = []; this.progs = new Map();
    this.passes = 1;   // start the next batches small; they grow back to ~28 ms
    if (this.losses.length >= 3) {
      this.gaveUp = true; this.gl = null; this.canvas = null;
      this.onContext('failed');
      return;
    }
    this.onContext('lost');
    // wait for the browser's 'restored' (the GPU is ready again), or 3 s at most, then start on a fresh context
    clearTimeout(this.recoverTimer);
    this.recoverTimer = setTimeout(() => this.contextBack(), 3000);
  }
  contextBack() {
    if (!this.recoverTimer) return;
    clearTimeout(this.recoverTimer); this.recoverTimer = null;
    this.gl = null; this.canvas = null;
    this.onContext('restored');
  }
  // the Device switch picking GPU again, or a new flame: try the GPU again after giving up
  retryGPU() { this.gaveUp = false; this.losses = []; }

  // ------------------------------------------------------------ public interface
  // returns false (with lastError) when the GPU can't render this flame
  start(flame, width, height, targetDensity) {
    this.stop();
    this.gen++;
    this.lastError = '';
    const probs = gpuUnsupportedReason(flame);
    if (probs) { this.lastError = 'not on GPU: ' + probs.join(', '); return false; }
    if (!this.initGL()) return false;
    const gl = this.gl;
    this.flame = flame;
    this.targetDensity = targetDensity;
    const view = computeView(flame, width, height);
    // solid rendering: the GPU fills the z-buffer, its attributes and the shadow maps; the finisher worker shades
    // them (engine/solid-worker.js), as for the CPU. The shadow maps' scales come from a quick CPU probe (Renderer)
    this.solid = null;
    if (solidActive(flame)) {
      const sh = withShadows(flame);
      // (a light globe's six cube faces sit side by side in one texture: at most a sixth of the texture limit wide)
      const cmax = Math.floor(this.maxTex / 6);
      this.solid = {
        withDOF: Math.abs(flame.camDOF || 0) > EPS, legacy: !flame.newCamDOF,
        sizes: shadowMapSizes(flame, width / flame.width).map(sz => sz && sz.cube > 0 ? { cube: Math.min(sz.cube, cmax, cubeSize(flame, width / flame.width)) } : sz),
        // the distant lights' view matrices (light-space shadow maps; 0.10.18 lost this line, so every flame with a
        // shadow-casting distant light fell back to the CPU)
        lights: sh ? lightView(flame).map(l => l.m) : [],
        globes: flame.solidGlobes || [],
        bounds: sh ? probeShadowBounds(flame, width, height, this.seedBase + this.gen) : null,
      };
    }
    // v1.15 post symmetries / conformal maps: copies drawn by the plot shader, with their count weights for toneMap
    let post = null;
    try { post = gpuPost(flame, view.imageW, view.imageH); } catch (e) { this.lastError = 'post symmetry: ' + (e.message || e); return false; }
    if (post) view.postWeights = { countScale: post.countScale, k1Div: post.k1Div };
    this.post = post;
    if (view.rasterW > this.maxTex) { this.lastError = `raster ${view.rasterW}px wide is over the GPU texture limit ${this.maxTex}`; return false; }
    try {
      this.freeAll();
      this.view = view;
      // raster tiles (horizontal strips). A solid flame's tile is a z-buffer (R32F) and the nearest point's
      // attributes (RGBA32F x 2: colour + material, position + DOF distance) instead of the histogram
      const solid = this.solid;
      const rowsPer = Math.max(1, Math.min(this.maxTex, Math.floor(this.tileBytes / (view.rasterW * (solid ? 36 : 16))), view.rasterH));
      this.tiles = [];
      for (let y0 = 0; y0 < view.rasterH; y0 += rowsPer) {
        const h = Math.min(rowsPer, view.rasterH - y0);
        if (solid) {
          const zTex = this.tex(view.rasterW, h, gl.R32F, gl.RED), aTex = this.tex(view.rasterW, h, gl.RGBA32F, gl.RGBA), bTex = this.tex(view.rasterW, h, gl.RGBA32F, gl.RGBA);
          const fbZ = this.fbo([zTex]);
          gl.clearBufferfv(gl.COLOR, 0, [ZMIN, 0, 0, 0]);
          const fbA = this.fbo([aTex, bTex]);
          gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [ZMIN, ZMIN, ZMIN, 0]);
          this.tiles.push({ zTex, aTex, bTex, fbZ, fbA, y0, h });
          continue;
        }
        const tex = this.tex(view.rasterW, h, gl.RGBA32F, gl.RGBA);
        const fb = this.fbo([tex]);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        this.tiles.push({ tex, fb, y0, h });
      }
      // shadow maps (ShadowCalculator): one light-space z-buffer per shadow-casting light, its scale fixed in advance
      this.shadowMaps = [];
      const nL = solid ? (flame.solidLights || []).length : 0;
      if (solid) solid.sizes.forEach((sz, i) => {
        if (sz && sz.cube > 0) {
          // a light globe's cube shadow map (6S x S)
          const S = sz.cube, G = solid.globes[i - nL];
          const tex = this.tex(6 * S, S, gl.R32F, gl.RED), fb = this.fbo([tex]);
          gl.clearBufferfv(gl.COLOR, 0, [ZMIN, 0, 0, 0]);
          this.shadowMaps.push({ tex, fb, size: S, cube: true, g: [G.x, G.y, G.z] });
          return;
        }
        const b = solid.bounds && solid.bounds[i];
        if (!(sz > 0) || !b) { this.shadowMaps.push(null); return; }
        if (sz > this.maxTex) throw new Error(`shadow map ${sz}px is over the GPU texture limit ${this.maxTex}`);
        const tex = this.tex(sz, sz, gl.R32F, gl.RED), fb = this.fbo([tex]);
        gl.clearBufferfv(gl.COLOR, 0, [ZMIN, 0, 0, 0]);
        this.shadowMaps.push({ tex, fb, size: sz, b, m: solid.lights[i] });
      });
      // per-layer state + programs
      const { SW, SH } = this;
      const init1 = new Float32Array(SW * SH * 4);
      for (let i = 0; i < SW * SH; i++) init1[i * 4 + 1] = -1; // fuse < 0 => reset on first pass
      // depth of field: projected in the plot shader (gpuDOF; the shapes it can't do never get here)
      const dof = view.project3D && !solid ? gpuDOF(flame) : null;
      this.dof = dof && !dof.problem ? dofUniforms(flame, dof) : null;
      const trail = gpuTrail(flame);
      const plot = plotShaders(flame, view, post, dof, solid, trail);
      this.plotProg = this.program(plot.vs, plot.fs);
      this.instances = plot.instances; this.symCode = plot.symCode; this.symN = plot.symN;
      this.layers = [];
      for (const L of flame.layers) {
        if (!L.visible || !L.xforms.length) continue;
        const pk = packLayer(flame, L);
        const prog = this.program(FS_TRI, iterateShader(flame, pk));
        const s0 = [this.tex(SW, SH, gl.RGBA32F, gl.RGBA), this.tex(SW, SH, gl.RGBA32F, gl.RGBA)];
        const s1 = [this.tex(SW, SH, gl.RGBA32F, gl.RGBA, init1), this.tex(SW, SH, gl.RGBA32F, gl.RGBA, init1)];
        // p1 = (plot colour, variation state x3); it ping-pongs too, because the state is read back
        const p0 = this.tex(SW, SH, gl.RGBA32F, gl.RGBA), p1 = [this.tex(SW, SH, gl.RGBA32F, gl.RGBA), this.tex(SW, SH, gl.RGBA32F, gl.RGBA)];
        // state slots 3..6 (variations that remember more): a fifth render target, ping-ponged like p1; slots 7..10
        // (a sub-flame's point with another stateful variation or a second sub-flame) a sixth
        let s4 = null, s5 = null;
        const nx = pk.stateExtra | 0, th = pk.trailHist | 0;
        if (nx || th) {
          const need = 4 + nx + th;
          if ((gl.getParameter(gl.MAX_DRAW_BUFFERS) | 0) < need || (gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) | 0) < need) throw new Error(`this GPU has ${Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS) | 0, gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) | 0)} render targets; the flame needs ${need} for its variations' state${th ? ' and its trail' : ''} (CPU)`);
          if (nx) s4 = [this.tex(SW, SH, gl.RGBA32F, gl.RGBA), this.tex(SW, SH, gl.RGBA32F, gl.RGBA)];
          if (nx > 1) s5 = [this.tex(SW, SH, gl.RGBA32F, gl.RGBA), this.tex(SW, SH, gl.RGBA32F, gl.RGBA)];
        }
        // trail mode: the walkers' last (and the one before) plotted points, empty at first (w = 1e30)
        const hInit = new Float32Array(SW * SH * 4);
        if (th) for (let i = 0; i < SW * SH; i++) hInit[i * 4 + 3] = 1e30;
        const h1 = th > 0 ? [this.tex(SW, SH, gl.RGBA32F, gl.RGBA, hInit), this.tex(SW, SH, gl.RGBA32F, gl.RGBA, hInit)] : null;
        const h2 = th > 1 ? [this.tex(SW, SH, gl.RGBA32F, gl.RGBA, hInit), this.tex(SW, SH, gl.RGBA32F, gl.RGBA, hInit)] : null;
        const fbt = (k) => [s0[k], s1[k], p0, p1[k], ...(s4 ? [s4[k]] : []), ...(s5 ? [s5[k]] : []), ...(h1 ? [h1[k]] : []), ...(h2 ? [h2[k]] : [])];
        const fb = [this.fbo(fbt(1)), this.fbo(fbt(0))];
        const parTex = this.tex(PAR_W, pk.parH, gl.R32F, gl.RED, pk.par);
        const nextTex = this.tex(TABLE, pk.nXf, gl.R32F, gl.RED, pk.next);
        const palTex = this.tex(256, 1, gl.RGBA32F, gl.RGBA, pk.pal);
        this.layers.push({ prog, s0, s1, s4, s5, h1, h2, p0, p1, fb, cur: 0, parTex, nextTex, palTex, weight: L.weight, density: L.density, key: layerKey(flame, L) });
      }
      if (!this.layers.length) { this.lastError = 'nothing to render'; return false; }
    } catch (e) {
      this.lastError = String(e.message || e).slice(0, 400);
      console.warn('GPU start failed', e);
      this.freeAll();
      return false;
    }
    const n = view.rasterW * view.rasterH * 4;
    if (this.solid) { this.acc = null; this.startFinisher(flame, width); }   // no histogram for a solid flame
    else if (!this.acc || this.acc.length !== n) { this.acc = null; this.acc = new Float32Array(n); }
    this.samples = 0; this.image = null; this.passCount = 0;
    this.running = true; this.done = false;
    this.startTime = performance.now();
    this.rate = 0; this.rateSamples = 0; this.rateT0 = this.startTime;
    this.fence = null;
    this.toneDirty = false;
    this.schedule();
    return true;
  }

  // values changed but the structure didn't: refresh parameter textures in place
  // (returns false if a restart is needed)
  canUpdateInPlace(flame) {
    if (!this.layers || !this.layers.length) return false;
    const vis = flame.layers.filter(L => L.visible && L.xforms.length);
    return vis.length === this.layers.length && vis.every((L, i) => layerKey(flame, L) === this.layers[i].key);
  }

  setWorkers() { }

  stop() {
    this.running = false;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
  }

  resume() {
    if (!this.layers || !this.layers.length || this.done) return;
    this.running = true;
    this.schedule();
  }

  destroy() {
    this.stop();
    clearTimeout(this.recoverTimer); this.recoverTimer = null;
    this.onContext = () => {};
    if (this.finisher) { this.finisher.terminate(); this.finisher = null; }
    this.freeAll();
    if (this.gl) { for (const p of this.progs.values()) this.gl.deleteProgram(p.pr); const lc = this.gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); }
    this.gl = null; this.progs = new Map();
  }

  density() { return this.view ? achievedDensity(this.samples, this.view) : 0; }

  retone(flame) {
    if (flame) this.flame = flame;
    this.toneNow(true);
  }

  // ------------------------------------------------------------ the loop
  schedule() {
    if (this.timer || !this.running) return;
    this.timer = setTimeout(() => { this.timer = null; this.tick(); }, 0);
  }

  tick() {
    if (!this.running || !this.gl) return;
    const gl = this.gl;
    const now = performance.now();
    // keep about one batch in flight: wait for the previous batch's fence
    if (this.fence) {
      const st = gl.clientWaitSync(this.fence, 0, 0);
      if (st === gl.TIMEOUT_EXPIRED) { this.timer = setTimeout(() => { this.timer = null; this.tick(); }, 2); return; }
      gl.deleteSync(this.fence); this.fence = null;
      const dt = now - this.batchT0;
      // aim for ~28 ms batches
      if (dt > 0) this.passes = Math.max(1, Math.min(512, Math.round(this.passes * Math.min(2, Math.max(0.5, 28 / dt)))));
    }
    const perPass = this.SW * this.SH * this.layers.length;
    let passes = this.passes;
    // don't overshoot the target much
    const need = this.targetDensity * this.view.rasterW * this.view.rasterH / this.view.os - this.samples;
    passes = Math.max(1, Math.min(passes, Math.ceil(need / perPass) + Math.max(0, FUSE + 1 - this.passCount)));
    this.batchT0 = now;
    // every walker starts with FUSE warm-up iterations that don't plot (CPU preFuse doesn't count them either)
    for (let i = 0; i < passes; i++) { this.pass(); if (++this.passCount > FUSE + 1) { this.samples += perPass; this.rateSamples += perPass; } }
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (this.density() >= this.targetDensity) {
      this.done = true; this.running = false;
      gl.clientWaitSync(this.fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
      this.toneNow(true);
      return;
    }
    if (this.toneLive) {
      // a solid flame is shaded in the finisher worker: only the read-back holds up this thread
      const gap = this.solid ? Math.max(150, (this.readMs || 0) * 4, this.toneCost) : Math.max(120, this.toneCost * 4);
      if (now - this.lastTone > gap) this.toneNow(false);
    } else this.reportProgress();
    this.schedule();
  }

  pass() {
    const gl = this.gl, { SW, SH } = this;
    const v = this.view;
    this.frame++;
    const seed = (Math.imul(this.frame, 0x9E3779B1) ^ this.seedBase) >>> 0;
    gl.bindVertexArray(this.vao);
    for (const L of this.layers) {
      // iterate
      gl.disable(gl.BLEND);
      const P = L.prog, u = P.u;
      gl.useProgram(P.pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb[L.cur]);
      gl.viewport(0, 0, SW, SH);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.s0[L.cur]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.s1[L.cur]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.parTex);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, L.nextTex);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, L.p1[L.cur]);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, L.palTex);
      gl.uniform1i(u.uS0, 0); gl.uniform1i(u.uS1, 1); gl.uniform1i(u.uPar, 2); gl.uniform1i(u.uNext, 3); gl.uniform1i(u.uS3, 4);
      if (u.uPalI) gl.uniform1i(u.uPalI, 5);
      if (L.s4) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, L.s4[L.cur]); gl.uniform1i(u.uS4, 6); }
      if (L.s5) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, L.s5[L.cur]); gl.uniform1i(u.uS5, 7); }
      if (L.h1) { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, L.h1[L.cur]); gl.uniform1i(u.uH1, 8); }
      if (L.h2) { gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, L.h2[L.cur]); gl.uniform1i(u.uH2, 9); }
      gl.uniform1ui(u.uSeed, seed);
      gl.uniform1f(u.uDens2, L.density < 1 ? L.density * L.density : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      L.cur ^= 1;
      // plot (not while every walker is still warming up: the first FUSE + 1 passes can't plot anything)
      if (this.passCount <= FUSE) continue;
      if (this.solid) { this.solidPlot(L, seed); continue; }
      const Q = this.plotProg, q = Q.u;
      gl.useProgram(Q.pr);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.p0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.p1[L.cur]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.palTex);
      gl.uniform1i(q.uP0, 0); gl.uniform1i(q.uP1, 1); gl.uniform1i(q.uPal, 2);
      this.bindTrail(q, L);
      this.plotUniforms(q, L, seed);
      for (const T of this.tiles) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
        gl.viewport(0, 0, v.rasterW, T.h);
        gl.uniform1f(q.uTile0, T.y0); gl.uniform1f(q.uTileH, T.h);
        gl.drawArraysInstanced(gl.POINTS, 0, SW * SH, this.instances);
      }
    }
    gl.disable(gl.BLEND);
  }

  // trail mode: the plot shader draws from the walkers' history as it was before this pass (the iterate pass has
  // just written the new one into the other half of the ping-pong)
  bindTrail(q, L) {
    const gl = this.gl;
    if (L.h1 && q.uH1) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, L.h1[L.cur ^ 1]); gl.uniform1i(q.uH1, 6); }
    if (L.h2 && q.uH2) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, L.h2[L.cur ^ 1]); gl.uniform1i(q.uH2, 7); }
  }

  plotUniforms(q, L, seed) {
    const gl = this.gl, v = this.view, f = this.flame;
    gl.uniform1i(q.uW, this.SW);
    gl.uniform1f(q.uLw, L.weight);
    gl.uniform3f(q.uA, v.cosa * v.bws, v.sina * v.bws, v.rcX * v.bws);
    gl.uniform3f(q.uB, v.cosa * v.bhs, v.sina * v.bhs, v.rcY * v.bhs);
    gl.uniform1f(q.uRW, v.rasterW); gl.uniform1f(q.uRH, v.rasterH);
    gl.uniform1i(q.u3D, v.project3D ? 1 : 0);
    if (v.project3D) {
      gl.uniformMatrix3fv(q.uCam, false, Float32Array.from(v.m));
      gl.uniform3f(q.uCamPos, v.camPosX, v.camPosY, v.camPosZ);
      gl.uniform1f(q.uPersp, v.persp);
    }
    gl.uniform1i(q.uSym, this.symCode);
    gl.uniform1i(q.uSymN, this.symN || 1);
    if (this.post) this.post.snippets.forEach((sn, k) => gl.uniform4fv(q['uPost' + k], sn.values));
    if (this.dof) {
      gl.uniform4fv(q.uDof0, this.dof.d0); gl.uniform4fv(q.uDof1, this.dof.d1); gl.uniform4fv(q.uDof2, this.dof.d2);
      if (q.uDofP) gl.uniform4fv(q.uDofP, this.dof.p);
    }
    if (this.symCode) {
      gl.uniform2f(q.uSymC, f.postSymmetryCentreX, f.postSymmetryCentreY);
      if (this.symCode === 1) gl.uniform1f(q.uSymDa, 2 * Math.PI / Math.min(64, Math.max(1, f.postSymmetryOrder | 0)));
      else {
        const a = f.postSymmetryRotation * 2 * Math.PI / 180.0 / 2.0;
        gl.uniform1f(q.uSymHalf, f.postSymmetryDistance / 2);
        gl.uniform1i(q.uSymRot, Math.abs(a) > EPS ? 1 : 0);
        gl.uniform1f(q.uSymCa, Math.cos(a)); gl.uniform1f(q.uSymSa, Math.sin(a));
      }
    }
    // hamid_js turns the flame's antialiasing off in its init() (as on the CPU: FlameIterator's aaOverride)
    const hamid = f.layers.some(L => L.visible && L.xforms.length && [...L.xforms, ...L.finalXForms].some(x => x.variations.some(v => v.name === 'hamid_js' && (v.amount || v.amount === 0))));
    const aa = !hamid && f.antialiasAmount > EPS && f.antialiasRadius > EPS;
    gl.uniform1f(q.uAA, aa ? f.antialiasAmount : 0);
    gl.uniform1f(q.uAAr, f.antialiasRadius);
    gl.uniform1ui(q.uSeed, (seed ^ 0x5bd1e995) >>> 0);
  }

  // FlameIterator.projectSolid for one layer's points: z-buffer, then the attributes of the points that are now
  // the nearest, then the shadow maps
  solidPlot(L, seed) {
    const gl = this.gl, v = this.view, { SW, SH } = this, S = this.solid;
    const Q = this.plotProg, q = Q.u;
    gl.useProgram(Q.pr);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.p0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.p1[L.cur]);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.palTex);
    gl.uniform1i(q.uP0, 0); gl.uniform1i(q.uP1, 1); gl.uniform1i(q.uPal, 2); gl.uniform1i(q.uZ, 3);
    this.bindTrail(q, L);
    this.plotUniforms(q, L, seed);
    gl.uniform1f(q.uBws, v.bws);
    if (S.withDOF) {
      const area = Number(this.flame.camDOFArea ?? 0.5), f = this.flame;
      gl.uniform4f(q.uSd, area, area / 2.25, 1.0 / (Number(f.camDOFExponent ?? 2) || 2), Number(f.camZ) || 0);
      if (q.uSf) gl.uniform3f(q.uSf, Number(f.focusX) || 0, Number(f.focusY) || 0, Number(f.focusZ) || 0);
    }
    for (const T of this.tiles) {
      gl.uniform1f(q.uTile0, T.y0); gl.uniform1f(q.uTileH, T.h);
      gl.viewport(0, 0, v.rasterW, T.h);
      // the z-buffer: the largest camera z per cell
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbZ);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1i(q.uPass, 0);
      gl.drawArraysInstanced(gl.POINTS, 0, SW * SH, this.instances);
      // the attributes of the points whose z the z-buffer now holds
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbA);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.zTex);
      gl.uniform1i(q.uPass, 1);
      gl.drawArraysInstanced(gl.POINTS, 0, SW * SH, this.instances);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);
    gl.uniform1i(q.uPass, 2);
    for (const M of this.shadowMaps) {
      if (!M || M.cube) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, M.fb);
      gl.viewport(0, 0, M.size, M.size);
      gl.uniformMatrix3fv(q.uLM, false, Float32Array.from(M.m));
      gl.uniform4f(q.uLS, M.b.xs, M.b.ys, M.b.xc, M.b.yc);
      gl.uniform1f(q.uLN, M.size);
      gl.drawArraysInstanced(gl.POINTS, 0, SW * SH, this.instances);
    }
    // light globes' cube maps
    if (this.shadowMaps.some(M => M && M.cube)) {
      gl.uniform1i(q.uPass, 3);
      for (const M of this.shadowMaps) {
        if (!M || !M.cube) continue;
        gl.bindFramebuffer(gl.FRAMEBUFFER, M.fb);
        gl.viewport(0, 0, 6 * M.size, M.size);
        gl.uniform3f(q.uGP, M.g[0], M.g[1], M.g[2]);
        gl.uniform1f(q.uGN, M.size);
        gl.drawArraysInstanced(gl.POINTS, 0, SW * SH, this.instances);
      }
    }
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
  }

  // ------------------------------------------------------------ solid flames: shading in the finisher worker
  startFinisher(flame, width) {
    if (!this.finisher) {
      this.finisher = new Worker(SOLID_URL, { type: 'module' });
      this.finisher.onmessage = (e) => this.onFinished(e.data);
      this.finisher.onerror = (e) => { console.error('solid worker error', e.message || e); this.finBusy = false; };
    }
    this.finBusy = false; this.finPending = false;
    const S = this.solid;
    this.finisher.postMessage({ type: 'init', gen: this.gen, view: this.view, opts: { withDOF: S.withDOF, shadowSizes: S.sizes, bounds: S.bounds } });
  }
  // one float texture as floats: RED reads where the GPU allows it, RGBA (stride 4) otherwise
  readFloat(fb, w, h, chans) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    if (chans === 1 && this.redRead === undefined) {
      this.redRead = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT) === gl.RED && gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) === gl.FLOAT;
    }
    const st = chans === 1 && this.redRead ? 1 : 4;
    const out = new Float32Array(w * h * st);
    gl.readPixels(0, 0, w, h, st === 1 ? gl.RED : gl.RGBA, gl.FLOAT, out);
    return { data: out, stride: st };
  }
  solidReadback() {
    const gl = this.gl, v = this.view, n = v.rasterW * v.rasterH;
    let zs = 0;
    const zt = [], A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (const T of this.tiles) {
      const z = this.readFloat(T.fbZ, v.rasterW, T.h, 1); zs = z.stride; zt.push(z.data);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbA);
      gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, v.rasterW, T.h, gl.RGBA, gl.FLOAT, A, T.y0 * v.rasterW * 4);
      gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, v.rasterW, T.h, gl.RGBA, gl.FLOAT, B, T.y0 * v.rasterW * 4);
    }
    let z = zt[0];
    if (zt.length > 1) { z = new Float32Array(n * zs); let o = 0; for (const t of zt) { z.set(t, o); o += t.length; } }
    const maps = this.shadowMaps.map(M => M ? this.readFloat(M.fb, M.cube ? 6 * M.size : M.size, M.size, 1) : null);
    return { z, zStride: zs, A, B, maps };
  }
  solidTone() {
    if (this.finBusy) { this.finPending = true; return; }
    const t0 = performance.now();
    const d = this.solidReadback();
    this.readMs = performance.now() - t0;
    this.finBusy = true; this.finPending = false;
    this.reqFinal = !!this.done;
    this.lastTone = performance.now();
    const tr = [d.z.buffer, d.A.buffer, d.B.buffer];
    d.maps.forEach(m => { if (m) tr.push(m.data.buffer); });
    this.finisher.postMessage({ type: 'load', gen: this.gen, d }, tr);
    this.finisher.postMessage({ type: 'tone', gen: this.gen, flame: JSON.parse(JSON.stringify(this.flame)), final: this.reqFinal });
  }
  // a solid flame: the surface point and its normal under (u, v), fractions of the image's width and height (or null)
  pickSolid(u, v) {
    if (!this.finisher) return Promise.resolve(null);
    if (!this.picks) { this.picks = new Map(); this.pickId = 0; }
    const id = ++this.pickId;
    return new Promise((resolve) => {
      this.picks.set(id, resolve);
      this.finisher.postMessage({ type: 'pick', gen: this.gen, id, u, v });
      setTimeout(() => { if (this.picks.has(id)) { this.picks.delete(id); resolve(null); } }, 3000);
    });
  }
  onFinished(m) {
    if (m.type === 'pick') { const r = this.picks && this.picks.get(m.id); if (r) { this.picks.delete(m.id); r(m.hit); } return; }
    if (m.type !== 'image') return;
    this.finBusy = false;
    if (m.gen === this.gen && m.img && this.view) {
      this.image = m.img;
      this.toneCost = this.toneCost * 0.7 + ((m.ms || 0) + (this.readMs || 0)) * 0.3;
      this.lastTone = performance.now();
      // a render that only wants its finished image (toneLive off) gets only an image asked for once it was done
      if (this.toneLive || this.reqFinal) this.onImage(this.image, this.view.imageW, this.view.imageH);
      this.reportProgress();
    }
    if (this.finPending && this.gl) this.solidTone();
  }

  readback() {
    const gl = this.gl, v = this.view;
    for (const T of this.tiles) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, v.rasterW, T.h, gl.RGBA, gl.FLOAT, this.acc, T.y0 * v.rasterW * 4);
    }
  }

  toneNow(final) {
    if (!this.view || !this.gl || !this.tiles || !this.tiles.length) return;
    if (this.solid) { this.solidTone(); return; }
    const t0 = performance.now();
    this.readback();
    const dens = Math.max(this.density(), 1e-6);
    this.image = toneMap(this.flame, this.acc, this.view, dens, this.image && this.image.length === this.view.imageW * this.view.imageH * 4 ? this.image : null);
    const t1 = performance.now();
    this.toneCost = this.toneCost * 0.7 + (t1 - t0) * 0.3;
    this.lastTone = t1;
    this.onImage(this.image, this.view.imageW, this.view.imageH);
    this.reportProgress();
  }

  reportProgress() {
    const t = performance.now();
    const dt = (t - this.rateT0) / 1000;
    if (dt > 0.5) { this.rate = this.rateSamples / dt; this.rateSamples = 0; this.rateT0 = t; }
    this.onProgress({ samples: this.samples, density: this.density(), target: this.targetDensity, rate: this.rate, done: this.done, elapsed: (t - this.startTime) / 1000, gpu: true });
  }
}
