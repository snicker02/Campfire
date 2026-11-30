// tabs.js — the panel layouts:
//   phones: docked view with one panel section shown at a time (tabs);
//   desktops 1200 px and wider: two bars, the transform sections on the right, the flame-wide ones on the left;
//   in between: one panel on the right with every section.
// The sections are moved between the bars (not copied), so their controls keep working.
const MQ = '(max-width: 760px), (max-height: 500px) and (orientation: landscape)';
const KEY = 'campfire.tab';
const TWO_BARS = 1200;
const RIGHT = new Set(['xforms', 'vars', 'xaos', 'palette']);

export function initTabs(onLayoutChange) {
  const panel = document.getElementById('panel');
  const bar = document.getElementById('tabbar');
  const mq = window.matchMedia(MQ);
  const land = window.matchMedia('(orientation: landscape)');

  const left = document.getElementById('panelL');
  // every section, in the page's order (the order they go back in)
  const all = [...panel.querySelectorAll(':scope > .sec')];
  function arrange(two) {
    left.hidden = !two;
    document.body.classList.toggle('twobars', two);
    const want = two ? all.filter(s => !RIGHT.has(s.dataset.sec)) : [];
    if (two) { for (const s of want) if (s.parentElement !== left) left.append(s); }
    else { for (const s of all) if (s.parentElement !== panel) panel.append(s); }
    // keep the page order within each bar
    for (const bar of [panel, left]) for (const s of all) if (s.parentElement === bar) bar.append(s);
  }
  const sections = () => [...panel.querySelectorAll(':scope > .sec')];
  const visible = (s) => !s.hidden && s.style.display !== 'none' && !s.classList.contains('hidden');

  function current() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function select(key) {
    const secs = sections().filter(visible);
    let target = secs.find(s => s.dataset.sec === key) || secs[0];
    if (!target) return;
    for (const s of sections()) s.classList.toggle('tabon', s === target);
    for (const b of bar.children) b.classList.toggle('on', b.dataset.sec === target.dataset.sec);
    try { localStorage.setItem(KEY, target.dataset.sec); } catch (e) { }
    const btn = [...bar.children].find(b => b.dataset.sec === target.dataset.sec);
    if (btn && btn.scrollIntoView) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    panel.scrollTop = 0;
  }
  function build() {
    bar.innerHTML = '';
    for (const s of sections()) {
      if (!visible(s)) continue;
      const h = s.querySelector(':scope > h2');
      const b = document.createElement('button');
      b.textContent = h ? h.textContent : s.dataset.sec;
      b.dataset.sec = s.dataset.sec;
      b.addEventListener('click', () => select(s.dataset.sec));
      bar.append(b);
    }
    if (document.body.classList.contains('tabbed')) select(current());
  }
  function apply() {
    const on = mq.matches;
    arrange(!on && window.innerWidth >= TWO_BARS);
    document.body.classList.toggle('tabbed', on);
    document.body.classList.toggle('land', on && land.matches && window.innerHeight <= 500);
    build();
    if (onLayoutChange) onLayoutChange();
  }
  mq.addEventListener('change', apply);
  land.addEventListener('change', apply);
  window.addEventListener('resize', () => {
    const want = mq.matches && land.matches && window.innerHeight <= 500;
    const two = !mq.matches && window.innerWidth >= TWO_BARS;
    if (document.body.classList.contains('land') !== want || document.body.classList.contains('twobars') !== two) apply();
  });
  // rebuild tabs if sections are shown/hidden
  new MutationObserver((muts) => {
    if (muts.some(m => (m.type === 'childList' && m.target === panel) || (m.type === 'attributes' && m.target.parentElement === panel && m.target.classList.contains('sec')))) build();
  }).observe(panel, { attributes: true, subtree: true, childList: true, attributeFilter: ['hidden'] });
  apply();
  return { select, build };
}
