#!/usr/bin/env python3
"""Pictures for the flame gallery: python3 tools/thumbs.py [--all] [examples | scripts] [name ...]

Opens Campfire in headless Chrome and saves thumbs/examples/<file>.jpg and thumbs/scripts/<script>.jpg (240 x 180).
A script's picture is one of its random flames (the best filled of up to 24). Makes only the missing pictures; --all redoes them.
Needs: pip install playwright pillow, and Google Chrome (set CHROME to its path). Run it after adding an example or a script.
"""
import base64, functools, http.server, io, os, sys, threading, time
from playwright.sync_api import sync_playwright
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
redo = '--all' in sys.argv; args = [a for a in sys.argv[1:] if a != '--all']
kinds = [a for a in args if a in ('examples', 'scripts')] or ['examples', 'scripts']; only = [a for a in args if a not in kinds]

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'

SETUP = """async () => {
  const [{ TileRenderer, coverage }, { parseFlames }, { SCRIPT_LIST }, { scriptFile, NO_PICTURE }, run, { fitView }] = await Promise.all(
    ['ui/mutgrid.js', 'engine/flamexml.js', 'engine/scripts/list.js', 'ui/simple.js', 'engine/scripts/runscript.js', 'engine/random.js'].map((m) => import('/' + m)));
  window.campfire.overlay; document.getElementById('bPause').click();
  const tr = new TileRenderer(2), W = 240, H = 180, TRIES = 24;
  // the middle of the flame's own frame, 4 : 3 as the tiles show it
  const shot = async (f, density) => { const a = f.width / f.height, w = a > W / H ? Math.round(H * a) : W, h = a > W / H ? H : Math.round(W / a); return tr.render(f, w, h, density); };
  const png = (r) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(r.img, r.w, r.h), Math.round((W - r.w) / 2), Math.round((H - r.h) / 2)); return c.toDataURL('image/png').split(',')[1]; };
  window.T = {
    names: async (kind) => kind === 'examples' ? (await (await fetch('examples/index.json')).json()).map((e) => [e.file.replace(/\\.flame$/, ''), e.file]) : SCRIPT_LIST.filter((s) => !NO_PICTURE.includes(s.name)).map((s) => [scriptFile(s.name), s.name]),
    examples: async (file) => { const r = await shot(parseFlames(await (await fetch('examples/' + file)).text()).flames[0], 60); return r && png(r); },
    scripts: async (name) => {
      let best = null;
      for (let k = 0; k < TRIES; k++) {
        let f = null; try { f = run.randomScriptFlame(name); } catch (e) { continue; }
        const r = f && await shot(f, 14); if (!r) continue;
        const c = coverage(r.img, f.bgColor || [0, 0, 0]), s = Math.min(c, 0.5) + (c < 0.98 ? 0.1 : 0);
        if (!best || s > best.s) best = { f, s };
        if (c > 0.35 && c < 0.98) break;
      }
      const r = best && await shot(best.f, 60); return r && png(r);
    },
  };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
    g = b.new_page(viewport={'width': 700, 'height': 500}); g.set_default_timeout(300000)
    g.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
    g.goto(url); g.wait_for_function('window.campfire && campfire.flame'); g.evaluate(SETUP)
    for kind in kinds:
        out = os.path.join(root, 'thumbs', kind); os.makedirs(out, exist_ok=True)
        for file, name in g.evaluate('(k) => T.names(k)', kind):
            to = f'{out}/{file}.jpg'
            if (only and file not in only) or (os.path.exists(to) and not redo and not only): continue
            t = time.time(); d = g.evaluate('([k, n]) => T[k](n)', [kind, name])
            if not d: print('NO PICTURE', kind, name, flush=True); continue
            Image.open(io.BytesIO(base64.b64decode(d))).convert('RGB').save(to, quality=80, optimize=True, progressive=True)
            print(kind, file, f'{time.time() - t:.1f}s', flush=True)
    b.close()
