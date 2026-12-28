# The Animation section in the browser (Playwright, Python): a JWildfire flame's curves at a frame, keys from an edit,
# undo, the curve editor (double-click, drag), + Curve, Play, desktop-only (phones, a touch tablet, without the kit),
# and a small MP4 render checked with ffprobe. Run from the repo: python3 tests/ui/animation.py (serves it on :8765).
# Chrome: set CHROME=/path/to/chrome if Playwright's own Chromium has no H.264 encoder (Google Chrome has one).
import asyncio, subprocess, sys, time, json, os, shutil, tempfile
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../..'
FLAME = ROOT + '/tests/motion/jwf_anim.flame'
REF = json.load(open(ROOT + '/tests/motion/jwf_anim_frames.json'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
bad = 0
def check(c, m):
    global bad
    print(('OK   ' if c else 'FAIL ') + m)
    if not c: bad += 1
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
SETF = "(n) => { const i = document.querySelector('#animProps .anframe'); i.value = n; i.dispatchEvent(new Event('change')); }"
async def page(b, vp=(1440, 900), touch=False, nokit=False, dev='cpu', downloads=False):
    ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=touch, accept_downloads=downloads)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script(f"localStorage.setItem('campfire.device','{dev}')")
    if nokit: await pg.route('**/kit/snicker-kit.js*', lambda r: r.fulfill(status=404, body=''))
    await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(3000)
    await pg.evaluate("() => window.__kit && window.__kit.setLevel('full', true)")
    await pg.set_input_files('#fileFlame', FLAME); await pg.wait_for_timeout(1500)
    return ctx, pg, errs
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=GL)
        # editing
        ctx, pg, errs = await page(b)
        await pg.locator('.sk-ri[title^="Animation"]').first.click(); await pg.wait_for_timeout(600)
        await pg.evaluate(SETF, 30); await pg.wait_for_timeout(800)
        v = await pg.evaluate("() => ({ f: campfire.frame, b: campfire.flame.brightness, w: campfire.flame.layers[0].xforms[0].weight })")
        check(v['f'] == 30 and abs(v['b'] - REF[29]['brightness']) < 1e-12 and abs(v['w'] - REF[29]['w1']) < 1e-12, f'frame 30 shows JWildfire\'s values {v}')
        r = await pg.evaluate("""() => { const row = [...document.querySelectorAll('#toneProps .row')].find(r => /^Gamma$/.test((r.querySelector('label') || {}).textContent || ''));
          const inp = row.querySelector('input[type=number]'); inp.value = 2.5; inp.dispatchEvent(new Event('change'));
          const c = campfire.flame.curves.gamma; return c ? { x: c.x, y: c.y, en: c.enabled } : null; }""")
        check(r and r['x'] == [1, 30] and r['y'][1] == 2.5 and r['en'], f'editing gamma on frame 30 keys it at 1 and 30: {r}')
        await pg.evaluate(SETF, 1); await pg.wait_for_timeout(500)
        check(abs(await pg.evaluate("() => campfire.flame.gamma") - 4) < 1e-9, 'frame 1 keeps the old gamma')
        await pg.evaluate("() => document.getElementById('bUndo').click()"); await pg.wait_for_timeout(500)
        check(not await pg.evaluate("() => !!(campfire.flame.curves && campfire.flame.curves.gamma)"), 'undo takes the new curve away')
        box = await pg.locator('#animCurve canvas').bounding_box()
        await pg.mouse.dblclick(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.3); await pg.wait_for_timeout(400)
        check(await pg.evaluate("() => campfire.flame.curves.pixelsPerUnit.x.length") == 5, 'double-click in the editor adds a key')
        b0 = await pg.evaluate("() => { const c = campfire.flame.curves.pixelsPerUnit; return [c.x[c.selectedIdx], c.y[c.selectedIdx]]; }")
        await pg.mouse.move(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.3); await pg.mouse.down()
        await pg.mouse.move(box['x'] + box['width'] * 0.55, box['y'] + box['height'] * 0.6, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(400)
        b1 = await pg.evaluate("() => { const c = campfire.flame.curves.pixelsPerUnit; return [c.x[c.selectedIdx], c.y[c.selectedIdx]]; }")
        check(b1[0] > b0[0] and b1[1] < b0[1], f'dragging a key moves it {b0} -> {b1}')
        r2 = await pg.evaluate("""() => { const s = [...document.querySelectorAll('#animProps select')].find(x => [...x.options].some(o => o.value === 'x:color')); s.value = 'x:color'; s.dispatchEvent(new Event('change'));
          [...document.querySelectorAll('#animProps button')].find(b => b.textContent === '+ Curve').click(); const c = campfire.flame.layers[0].xforms[0].curves.color; return c && c.x; }""")
        check(r2 == [1, 60], f'+ Curve adds keys at the first and last frame: {r2}')
        check(await pg.evaluate("() => document.querySelector('#animCurve .antitle').textContent") == 'Layer 1 · Transform 1 · Color', 'the editor shows the new curve')
        f0 = await pg.evaluate("() => campfire.frame")
        await pg.evaluate("() => document.querySelector('.antransport .primary').click()"); await pg.wait_for_timeout(3000)
        await pg.evaluate("() => document.querySelector('.antransport .primary').click()"); await pg.wait_for_timeout(300)
        check(await pg.evaluate("() => campfire.frame") != f0, 'Play moves through the frames')
        check(not errs, f'no page errors {errs[:3]}')
        await ctx.close()
        # desktop only
        for name, vp, touch, nokit, want in [('desktop', (1440, 900), False, False, True), ('phone', (390, 844), True, False, False), ('phone landscape', (844, 390), True, False, False),
                                             ('touch tablet', (1024, 1366), True, False, False), ('phone, no kit', (390, 844), True, True, False), ('desktop, no kit', (1440, 900), False, True, True)]:
            ctx, pg, errs = await page(b, vp, touch, nokit)
            shown = await pg.evaluate("""() => { const ri = document.querySelector('.sk-ri[title^="Animation"]'); if (ri) return !ri.hidden;
              const tab = [...document.querySelectorAll('#tabbar button, .sk-tabs button')].find(x => /Animation/.test(x.textContent)); if (document.body.classList.contains('tabbed')) return !!(tab && !tab.hidden);
              const s = document.querySelector('.sec[data-sec="anim"]'); return !!(s && !s.hidden && s.offsetParent); }""")
            check(shown == want, f'{name}: the Animation section is {"shown" if want else "hidden"}')
            check(abs(await pg.evaluate("() => campfire.flame.brightness") - 2.0) < 1e-12 and not errs, f'{name}: the flame shows its frame 1, no page errors {errs[:2]}')
            await ctx.close()
        # an MP4 render (CPU, small)
        ctx, pg, errs = await page(b, downloads=True)
        await pg.evaluate("() => { const w = document.getElementById('rW'), h = document.getElementById('rH'); w.value = 161; w.dispatchEvent(new Event('change')); h.value = 121; h.dispatchEvent(new Event('change')); }")
        await pg.evaluate("""() => { const p = document.getElementById('animProps'), n = [...p.querySelectorAll('input[type=number]')], g = (l) => n.find(i => i.getAttribute('aria-label') === l);
          g('First frame').value = 1; g('Last frame').value = 12; g('Quality per frame').value = 10; [...p.querySelectorAll('button')].find(b => b.textContent === 'Render animation').click(); }""")
        async with pg.expect_download(timeout=240000) as dl:
            pass
        d = await dl.value
        out = os.path.join(tempfile.mkdtemp(), 'anim.mp4'); await d.save_as(out)
        check(d.suggested_filename.startswith('Campfire ') and d.suggested_filename.endswith('.mp4'), f'named "Campfire YYMMDDHHmm.mp4": {d.suggested_filename}')
        if shutil.which('ffprobe'):
            p = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_read_frames', '-of', 'json', out], capture_output=True, text=True)
            s = json.loads(p.stdout)['streams'][0]
            check(s['codec_name'] == 'h264' and s['width'] == 160 and s['height'] == 120 and s['r_frame_rate'] == '30/1' and int(s['nb_read_frames']) == 12, f'the MP4: {s}')
        check(not errs, f'render: no page errors {errs[:3]}')
        await ctx.close()
        await b.close()
asyncio.run(main()); srv.terminate()
print('bad', bad)
sys.exit(1 if bad else 0)
