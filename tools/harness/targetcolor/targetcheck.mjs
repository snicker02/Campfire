// Compares engine/iterator.js's transformPoint (TARGET, TARGETG, DISTANCE colour types) with TargetRun.java's output.
//   node targetcheck.mjs out.jsonl[.gz]
import fs from 'fs';
import zlib from 'zlib';
import { _compileXForm as compileXForm, _transformPoint as transformPoint } from '../../../engine/iterator.js';
import { newXForm } from '../../../engine/flame.js';
import { XYZPoint } from '../../../engine/variations/varbase.js';
const f = process.argv[2];
let txt = fs.readFileSync(f); if (f.endsWith('.gz')) txt = zlib.gunzipSync(txt);
const lines = txt.toString('utf8').trim().split('\n').map(l => JSON.parse(l));
const palette = lines[0].palette;
const pal = new Float64Array(768); for (let i = 0; i < 768; i++) pal[i] = palette[i] * 200.0 / 256.0;
const layer = { getXForms: () => [], getFinalXForms: () => [], getPalette: () => [], getWeight: () => 1 };
let n = 0, bad = 0; const fails = [];
for (const o of lines.slice(1)) {
  // a transform with no variations: its output point is the post affine's offset (dst), exactly
  const m = newXForm({ variations: [], colorType: o.t, color: o.color, colorSymmetry: o.sym, targetColor: o.target,
    post: [1, 0, 0, 1, o.dst[0], o.dst[1]], yzPost: [1, 0, 0, 1, 0, o.dst[2]] });
  const xf = compileXForm(m, false, {}, layer, new Set());
  const src = new XYZPoint(), dst = new XYZPoint();
  [src.x, src.y, src.z, src.color, src.redColor, src.greenColor, src.blueColor] = o.src;
  transformPoint(xf, {}, src, dst, pal);
  const got = [dst.color, dst.redColor, dst.greenColor, dst.blueColor];
  n++;
  if (dst.x !== o.dst[0] || dst.y !== o.dst[1] || dst.z !== o.dst[2] || got.some((v, i) => v !== o.r[i])) { bad++; if (fails.length < 10) fails.push(`${o.t} ${JSON.stringify(o)}: ${JSON.stringify(got)}`); }
}
console.log(JSON.stringify({ n, bad })); for (const s of fails) console.log('  ' + s);
process.exit(bad ? 1 : 0);
