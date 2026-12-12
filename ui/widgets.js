// widgets.js — tiny DOM helpers for panel controls.

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

export const fmtNum = (v, digits = 6) => {
  if (!isFinite(v)) return '0';
  const s = (+v.toPrecision(digits)).toString();
  return s;
};

// Fine edit (body.fine-edit, main.js): dragging a slider moves its value at a tenth of the pointer's speed, from
// where it was, instead of jumping to the pointer; input / change fire as for a normal drag
export function fineSlider(rng) {
  rng.addEventListener('pointerdown', (e) => {
    if (!document.body.classList.contains('fine-edit') || e.button !== 0) return;
    e.preventDefault();
    const lo = parseFloat(rng.min) || 0, hi = parseFloat(rng.max), st = parseFloat(rng.step);
    const span = (isFinite(hi) ? hi : 100) - lo, w = Math.max(40, rng.getBoundingClientRect().width);
    const v0 = parseFloat(rng.value), x0 = e.clientX, id = e.pointerId;
    let moved = false;
    try { rng.setPointerCapture(id); } catch (err) { }
    rng.focus({ preventScroll: true });
    const mv = (ev) => {
      if (ev.pointerId !== id) return;
      let v = v0 + (ev.clientX - x0) / w * span * 0.1;
      if (isFinite(st) && st > 0) v = lo + Math.round((v - lo) / st) * st;
      v = Math.min(isFinite(hi) ? hi : v, Math.max(lo, v));
      if (String(v) !== rng.value) { rng.value = String(v); moved = true; rng.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      rng.removeEventListener('pointermove', mv); rng.removeEventListener('pointerup', up); rng.removeEventListener('pointercancel', up);
      if (moved) rng.dispatchEvent(new Event('change', { bubbles: true }));
    };
    rng.addEventListener('pointermove', mv); rng.addEventListener('pointerup', up); rng.addEventListener('pointercancel', up);
  });
}

// number row: label + optional slider + number input
// opts: get(), set(v, final), min, max, step, slider (bool), int (bool), digits
export function numRow(label, opts) {
  const { min = -1e9, max = 1e9, step = 0.01, slider = false, int = false, digits = 6 } = opts;
  const smin = opts.smin !== undefined ? opts.smin : min, smax = opts.smax !== undefined ? opts.smax : max;
  const inp = el('input', { type: 'number', step: int ? 1 : step, min: min > -1e9 ? min : null, max: max < 1e9 ? max : null });
  let rng = null;
  const clamp = (v) => Math.min(max, Math.max(min, int ? Math.round(v) : v));
  const show = () => {
    const v = opts.get();
    if (document.activeElement !== inp) inp.value = fmtNum(v, digits);
    if (rng) rng.value = String(Math.min(smax, Math.max(smin, v)));
  };
  const apply = (v, final) => {
    if (!isFinite(v)) return;
    v = clamp(v);
    opts.set(v, final);
  };
  inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (isFinite(v)) { apply(v, false); if (rng) rng.value = String(v); } });
  inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (isFinite(v)) apply(v, true); show(); });
  // wheel to nudge when focused
  inp.addEventListener('wheel', (e) => {
    if (document.activeElement !== inp) return;
    e.preventDefault();
    const v = parseFloat(inp.value) || 0;
    const st = (int ? 1 : step) * (e.shiftKey ? 10 : 1);
    const nv = clamp(v + (e.deltaY < 0 ? st : -st));
    inp.value = fmtNum(nv, digits); apply(nv, true);
  }, { passive: false });
  const kids = [el('label', { text: label, title: label })];
  if (slider) {
    rng = el('input', { type: 'range', min: smin, max: smax, step: int ? 1 : (opts.sstep || step) });
    rng.addEventListener('input', () => { const v = parseFloat(rng.value); inp.value = fmtNum(v, digits); apply(v, false); });
    rng.addEventListener('change', () => { apply(parseFloat(rng.value), true); });
    fineSlider(rng);
    kids.push(rng);
  }
  kids.push(inp);
  const row = el('div', { class: 'row', 'data-wide': String(label).length > 14 ? '' : null }, kids);   // snicker-kit: long labels get a full-width field
  row.refresh = show;
  show();
  return row;
}

export function selectRow(label, options, get, set) {
  const s = el('select', {}, options.map(o => Array.isArray(o) ? el('option', { value: o[0], text: o[1] }) : el('option', { value: o, text: o })));
  s.value = get();
  s.addEventListener('change', () => set(s.value));
  const row = el('div', { class: 'row' }, el('label', { text: label }), s);
  row.refresh = () => { s.value = get(); };
  return row;
}

export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

export function download(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  // the name it was saved under (snicker-ui.js renames image downloads to "Campfire YYMMDDHHmm.png")
  return a.getAttribute('download') || name;
}
