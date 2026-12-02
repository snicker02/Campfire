// gpurenderer.js — WebGL2 chaos-game renderer with the same interface as Renderer (renderer.js).
// Each walker is one texel of a state texture; one pass = one iteration of every walker,
// followed by a point-plot pass that adds the walkers' colours into an RGBA32F raster with
// additive blending. The raster has exactly the CPU accumulator's layout, so it is read back
// and tone mapped by the same toneMap() as the CPU path.
import { computeView } from '../iterator.js';
import { toneMap, achievedDensity } from '../tonemap.js';
import { gpuUnsupportedReason, layerKey, packLayer, iterateShader, plotShaders, gpuPost, gpuDOF, dofUniforms, PAR_W, TABLE, FUSE } from './glslgen.js';

const EPS = 1e-8;
const TILE_BYTES = 256 * 1024 * 1024;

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
  constructor({ onImage, onProgress, onWarnings, toneLive = true, walkers = 256, tileBytes = TILE_BYTES } = {}) {
    this.tileBytes = tileBytes;
    this.onImage = onImage || (() => {});
    this.onProgress = onProgress || (() => {});
    this.onWarnings = onWarnings || (() => {});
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
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1; this.canvas.height = 1;
    const gl = this.canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend')) { this.lastError = 'WebGL2 float rendering not available'; return false; }
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.running = false; this.onWarnings(['GPU context lost — switch to CPU or restart']); });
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
      [...L.s0, ...L.s1, ...(L.s4 || []), L.p0, ...L.p1, L.parTex, L.nextTex, L.palTex].forEach(t => t && gl.deleteTexture(t));
      L.fb.forEach(f => gl.deleteFramebuffer(f));
    }
    for (const T of this.tiles || []) { gl.deleteTexture(T.tex); gl.deleteFramebuffer(T.fb); }
    this.layers = []; this.tiles = [];
  }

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
    // v1.15 post symmetries / conformal maps: copies drawn by the plot shader, with their count weights for toneMap
    let post = null;
    try { post = gpuPost(flame, view.imageW, view.imageH); } catch (e) { this.lastError = 'post symmetry: ' + (e.message || e); return false; }
    if (post) view.postWeights = { countScale: post.countScale, k1Div: post.k1Div };
    this.post = post;
    if (view.rasterW > this.maxTex) { this.lastError = `raster ${view.rasterW}px wide is over the GPU texture limit ${this.maxTex}`; return false; }
    try {
      this.freeAll();
      this.view = view;
      // raster tiles (horizontal strips)
      const rowsPer = Math.max(1, Math.min(this.maxTex, Math.floor(this.tileBytes / (view.rasterW * 16)), view.rasterH));
      this.tiles = [];
      for (let y0 = 0; y0 < view.rasterH; y0 += rowsPer) {
        const h = Math.min(rowsPer, view.rasterH - y0);
        const tex = this.tex(view.rasterW, h, gl.RGBA32F, gl.RGBA);
        const fb = this.fbo([tex]);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        this.tiles.push({ tex, fb, y0, h });
      }
      // per-layer state + programs
      const { SW, SH } = this;
      const init1 = new Float32Array(SW * SH * 4);
      for (let i = 0; i < SW * SH; i++) init1[i * 4 + 1] = -1; // fuse < 0 => reset on first pass
      // depth of field: projected in the plot shader (gpuDOF; the shapes it can't do never get here)
      const dof = view.project3D ? gpuDOF(flame) : null;
      this.dof = dof && !dof.problem ? dofUniforms(flame, dof) : null;
      const plot = plotShaders(flame, view, post, dof);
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
        // state slots 3..6 (variations that remember more): a fifth render target, ping-ponged like p1
        let s4 = null;
        if (pk.stateExtra) {
          if ((gl.getParameter(gl.MAX_DRAW_BUFFERS) | 0) < 5 || (gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) | 0) < 5) throw new Error('this GPU has 4 render targets; the flame needs more variation state than that (CPU)');
          s4 = [this.tex(SW, SH, gl.RGBA32F, gl.RGBA), this.tex(SW, SH, gl.RGBA32F, gl.RGBA)];
        }
        const fb = s4 ? [this.fbo([s0[1], s1[1], p0, p1[1], s4[1]]), this.fbo([s0[0], s1[0], p0, p1[0], s4[0]])] : [this.fbo([s0[1], s1[1], p0, p1[1]]), this.fbo([s0[0], s1[0], p0, p1[0]])];
        const parTex = this.tex(PAR_W, pk.parH, gl.R32F, gl.RED, pk.par);
        const nextTex = this.tex(TABLE, pk.nXf, gl.R32F, gl.RED, pk.next);
        const palTex = this.tex(256, 1, gl.RGBA32F, gl.RGBA, pk.pal);
        this.layers.push({ prog, s0, s1, s4, p0, p1, fb, cur: 0, parTex, nextTex, palTex, weight: L.weight, density: L.density, key: layerKey(flame, L) });
      }
      if (!this.layers.length) { this.lastError = 'nothing to render'; return false; }
    } catch (e) {
      this.lastError = String(e.message || e).slice(0, 400);
      console.warn('GPU start failed', e);
      this.freeAll();
      return false;
    }
    const n = view.rasterW * view.rasterH * 4;
    if (!this.acc || this.acc.length !== n) { this.acc = null; this.acc = new Float32Array(n); }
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
      const gap = Math.max(120, this.toneCost * 4);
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
      gl.uniform1ui(u.uSeed, seed);
      gl.uniform1f(u.uDens2, L.density < 1 ? L.density * L.density : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      L.cur ^= 1;
      // plot (not while every walker is still warming up: the first FUSE + 1 passes can't plot anything)
      if (this.passCount <= FUSE) continue;
      const Q = this.plotProg, q = Q.u;
      gl.useProgram(Q.pr);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.p0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.p1[L.cur]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.palTex);
      gl.uniform1i(q.uP0, 0); gl.uniform1i(q.uP1, 1); gl.uniform1i(q.uPal, 2);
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
    const aa = f.antialiasAmount > EPS && f.antialiasRadius > EPS;
    gl.uniform1f(q.uAA, aa ? f.antialiasAmount : 0);
    gl.uniform1f(q.uAAr, f.antialiasRadius);
    gl.uniform1ui(q.uSeed, (seed ^ 0x5bd1e995) >>> 0);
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
