// Writes DOF cases for DofRun.java / dofcheck.mjs: every blur shape, legacy and new DOF, with rotation, fade,
// scale and the shape's own parameters (JWildfire's defaults and a variation of them).
//   node makecases.mjs > cases.txt
import { DOF_SHAPES } from '../../../engine/dofshapes.js';
let s = 1234567;
const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const out = [];
let id = 0;
for (const [name, sh] of Object.entries(DOF_SHAPES)) {
  if (name === 'SUB_FLAME') continue; // reads a flame file from JWildfire's folder (not in this harness)
  const variants = [
    { newCamDOF: 0, camZ: 0.8, fade: sh.defaults.fade, angle: sh.defaults.angle, scale: 1, p: sh.defaults.p },
    { newCamDOF: 1, focusX: 0.3, focusY: -0.2, focusZ: 0.1, camDOFArea: 0.6, camDOFExponent: 2, fade: sh.defaults.fade, angle: 25, scale: 1.4, p: sh.defaults.p },
    { newCamDOF: 1, focusX: -0.5, focusY: 0.4, focusZ: -0.3, camDOFArea: 0.3, camDOFExponent: 1.5, fade: sh.defaults.fade === 1 ? 0 : 1, angle: 0, scale: 0.7, p: sh.defaults.p.map((v, i) => name === 'BRUSH_STROKE' && i < 3 ? [9, 150, 0][i] : name === 'SNOWFLAKE' ? v : name === 'NBLUR' && i === 1 ? 0 : v * (1 + 0.3 * (i + 1))) },
  ];
  for (const v of variants) {
    out.push(`case c${id++}_${name} ${name} ${1000 + id * 7919}`);
    out.push(`set camDOF ${(0.3 + r()).toFixed(4)}`);
    for (const k of ['newCamDOF', 'camZ', 'focusX', 'focusY', 'focusZ', 'camDOFArea', 'camDOFExponent']) if (v[k] !== undefined) out.push(`set ${k} ${v[k]}`);
    out.push(`set camDOFFade ${v.fade}`, `set camDOFAngle ${v.angle}`, `set camDOFScale ${v.scale}`);
    v.p.forEach((pv, i) => out.push(`set p${i + 1} ${pv}`));
    for (let k = 0; k < 40; k++) out.push(`pt ${(4 * r() - 2).toFixed(6)} ${(4 * r() - 2).toFixed(6)} ${(4 * r() - 2).toFixed(6)} ${(0.5 + 1.5 * r()).toFixed(6)}`);
    out.push('end');
  }
}
console.log(out.join('\n'));
