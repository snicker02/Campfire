// varref.js — the "?" next to Variations: Brad's JWildfire variations workbook (sheet "JWildfire Variations"), read from
// assets/sheets/variations.json (tools/variation_sheet.mjs builds it from the .ods, which is offered for download too).
// Search covers names, authors and variables; the current transform's variations are one tap away.
import { el } from './widgets.js';

const DATA = 'assets/sheets/variations.json?v=0.10.19';
let data = null, box = null, rowsEl = null, q = null, statusSel = null, countEl = null, chipsEl = null, exact = '';

async function load() {
  if (data) return data;
  const r = await fetch(DATA);
  if (!r.ok) throw new Error('could not load the variations sheet');
  data = await r.json();
  return data;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const yes = (s) => (/^y/i.test(s) ? '✓' : /^n/i.test(s) ? '–' : esc(s));

function build() {
  q = el('input', { type: 'search', placeholder: 'Search names, authors, variables…', spellcheck: 'false', autocomplete: 'off', class: 'vrq' });
  statusSel = el('select', { title: 'Campfire support' },
    el('option', { value: '', text: 'All' }), el('option', { value: 'GPU', text: 'Campfire: GPU' }),
    el('option', { value: 'CPU', text: 'Campfire: CPU only' }), el('option', { value: 'not yet', text: 'Not in Campfire yet' }));
  countEl = el('span', { class: 'muted vrcount' });
  chipsEl = el('div', { class: 'vrchips' });
  rowsEl = el('tbody');
  const close = el('button', { class: 'vrclose', title: 'Close (Esc)', 'aria-label': 'Close', text: '✕', onclick: hide });
  const dl = el('a', { class: 'button', href: 'assets/sheets/' + data.file, download: data.file, title: 'The whole workbook (all its sheets), for LibreOffice or Excel', text: 'Download .ods' });
  const table = el('table', { class: 'vrtable' },
    el('thead', {}, el('tr', {}, ...['Name', 'Author', 'GPU (JWF)', '3D', 'FX', 'Campfire', 'Version', '#', 'Variables'].map((h) => el('th', { text: h })))),
    rowsEl);
  box = el('div', { class: 'vref', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Campfire/JWildfire variations sheet', hidden: true },
    el('div', { class: 'vrpanel' },
      el('div', { class: 'vrhead' }, el('b', { text: 'Campfire/JWildfire Variations' }), el('span', { class: 'muted vrfile', text: data.file }), dl, close),
      el('div', { class: 'vrbar' }, q, statusSel, countEl),
      chipsEl,
      el('div', { class: 'vrscroll' }, table)));
  box.addEventListener('pointerdown', (e) => { if (e.target === box) hide(); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); hide(); } });
  q.addEventListener('input', () => { exact = ''; filter(); });
  statusSel.addEventListener('change', filter);
  // all rows once; filtering only hides them
  rowsEl.innerHTML = data.rows.map((r, i) => {
    const [name, cf, author, gpu, d3, fx, camp, ver, vars] = r;
    const cls = camp === 'not yet' ? 'nyet' : /CPU/.test(camp) && !/GPU/.test(camp) ? 'cpu' : 'gpu';
    return `<tr data-i="${i}"><td class="vrn">${esc(name)}${cf && cf.toLowerCase() !== name.toLowerCase() ? `<div class="muted">${esc(cf)}</div>` : ''}</td>` +
      `<td>${esc(author)}</td><td class="c">${yes(gpu)}</td><td class="c">${yes(d3)}</td><td class="c">${yes(fx)}</td>` +
      `<td class="vrc ${cls}">${esc(camp)}</td><td class="c">${esc(ver)}</td><td class="c">${vars.length || ''}</td><td class="vrv">${esc(vars.join(', '))}</td></tr>`;
  }).join('');
  data.text = data.rows.map((r) => [r[0], r[1], r[2], r[8].join(' ')].join(' ').toLowerCase());
  document.body.append(box);
}

function filter() {
  const t = q.value.trim().toLowerCase(), st = statusSel.value;
  let n = 0;
  const trs = rowsEl.children;
  for (let i = 0; i < trs.length; i++) {
    const r = data.rows[i];
    let show = exact ? (r[1] === exact || r[0] === exact) : (!t || t.split(/\s+/).every((w) => data.text[i].includes(w)));
    if (show && st) show = st === 'GPU' ? /GPU/.test(r[6]) : st === 'CPU' ? r[6] === 'CPU' : r[6] === st;
    trs[i].hidden = !show;
    if (show) n++;
  }
  countEl.textContent = `${n} of ${data.rows.length}`;
}

function hide() { if (box) box.hidden = true; }

// names: the current transform's variations (quick filters)
export async function openVarRef(names = []) {
  try { await load(); } catch (e) { return false; }
  if (!box) build();
  chipsEl.innerHTML = '';
  const linked = [...new Set(names)].filter((n) => data.rows.some((r) => r[1] === n || r[0] === n));
  if (linked.length) {
    chipsEl.append(el('span', { class: 'muted', text: 'This transform:' }));
    for (const n of linked) chipsEl.append(el('button', { class: 'vrchip', text: n, onclick: () => { q.value = n; exact = n; statusSel.value = ''; filter(); } }));
    chipsEl.append(el('button', { class: 'vrchip', text: 'All', onclick: () => { q.value = ''; exact = ''; filter(); } }));
  }
  chipsEl.hidden = !linked.length;
  // opens on the transform's variations when it has any
  q.value = linked.length === 1 ? linked[0] : '';
  exact = linked.length === 1 ? linked[0] : '';
  statusSel.value = '';
  filter();
  box.hidden = false;
  box.querySelector('.vrscroll').scrollTop = 0;
  if (!matchMedia('(pointer: coarse)').matches) q.focus();
  return true;
}
