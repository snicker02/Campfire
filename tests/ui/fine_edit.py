# Fine edit in the browser (Playwright, Python): each drag with Fine edit on vs off, on desktop, a phone, and without
# the kit. Run from the repo: python3 tests/ui/fine_edit.py (serves the repo on :8765). The kit comes from
# snicker02.github.io; put snicker-kit.js / .css in tests/ui/kit/ to test offline.
import asyncio, subprocess, sys, time, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd=__import__('os').path.dirname(__import__('os').path.abspath(__file__)) + '/../..', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
bad = 0
OVJS = "() => { const h = document.getElementById('hint').getBoundingClientRect(), s = document.getElementById('status').getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(document.getElementById('hint')); const hr = range.getBoundingClientRect(); const sr = [...document.getElementById('status').children].map(c => c.getBoundingClientRect()).filter(r => r.width > 0); return sr.some(r => !(hr.right <= r.left || hr.left >= r.right || hr.bottom <= r.top || hr.top >= r.bottom)); }"
def check(c, m):
    global bad
    print(('OK   ' if c else 'FAIL ') + m)
    if not c: bad += 1
CO = "() => { const a = window.campfire, L = a.layer(); return L.xforms.map(x => a.affOf(x).slice()); }"
def big(c0, c1, f):
    return max(f(a, b) for a, b in zip(c0, c1))
async def corner(pg, part):
    return await pg.evaluate("""(part) => { const a = window.campfire, o = a.overlay, f = a.flame, L = a.layer();
      const P = o.triPoints(o.viewFor(f), o.coefsOf(L.xforms[0])); const r = o.cv.getBoundingClientRect();
      const q = part === 'in' ? [(P.O[0] + P.X[0] + P.Y[0]) / 3, (P.O[1] + P.X[1] + P.Y[1]) / 3] : P[part];
      return [r.left + q[0], r.top + q[1]]; }""", part)
async def drag(pg, x, y, dx, dy, button='left', touch=False):
    if touch:
        await pg.evaluate("""([x, y, dx, dy]) => { const cv = document.getElementById('cOverlay');
          const ev = (t, X, Y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: X, clientY: Y, bubbles: true, button: 0, buttons: t === 'pointerup' ? 0 : 1 }));
          ev('pointerdown', x, y); for (let i = 1; i <= 10; i++) ev('pointermove', x + dx * i / 10, y + dy * i / 10); ev('pointerup', x + dx, y + dy); }""", [x, y, dx, dy])
    else:
        await pg.mouse.move(x, y); await pg.mouse.down(button=button)
        for i in range(1, 11): await pg.mouse.move(x + dx * i / 10, y + dy * i / 10)
        await pg.mouse.up(button=button)
    await pg.wait_for_timeout(250)
async def measure(pg, name, fn, touch):
    """fn(pg) does one action and returns a number; run it normal and fine (undoing between) and return the ratio"""
    await pg.evaluate("() => window.campfire.setFine(false)")
    a = await fn(pg)
    await pg.evaluate("() => window.campfireKit.undo()"); await pg.wait_for_timeout(250)
    await pg.evaluate("() => window.campfire.setFine(true)")
    b = await fn(pg)
    await pg.evaluate("() => window.campfireKit.undo()"); await pg.evaluate("() => window.campfire.setFine(false)"); await pg.wait_for_timeout(250)
    return a, b
async def run(pw, label, vp, touch, nokit=False):
    b = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await b.new_context(viewport=vp, has_touch=touch, is_mobile=touch)
    pg = await ctx.new_page()
    if nokit: await pg.route('https://snicker02.github.io/**', lambda r: r.abort())
    elif __import__('os').path.exists(__import__('os').path.dirname(__import__('os').path.abspath(__file__)) + '/kit/snicker-kit.js'):
        await pg.route('https://snicker02.github.io/snicker-kit.js', lambda r: r.fulfill(path=__import__('os').path.dirname(__import__('os').path.abspath(__file__)) + '/kit/snicker-kit.js', content_type='application/javascript'))
        await pg.route('https://snicker02.github.io/snicker-kit.css', lambda r: r.fulfill(path=__import__('os').path.dirname(__import__('os').path.abspath(__file__)) + '/kit/snicker-kit.css', content_type='text/css'))
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(3500)
    await pg.evaluate("""() => { const a = window.campfire; if (!a.showTriangles) a.toggleTriangles();
      const o = a.overlay, f = a.flame, v = o.viewFor(f), L = a.layer(), c = a.affOf(L.xforms[0]);
      const A = o.s2w(v, o.cssW * 0.45, o.cssH * 0.62), B = o.s2w(v, o.cssW * 0.45 + 70, o.cssH * 0.62), s = Math.hypot(B[0] - A[0], B[1] - A[1]);
      c[0] = s; c[1] = 0; c[2] = 0; c[3] = s; c[4] = A[0]; c[5] = A[1];
      a.select('x', 0); a.affineChanged(true); }""")
    await pg.wait_for_timeout(300)
    fb = pg.locator('#bFine')
    check(await fb.count() == 1 and await fb.is_visible(), f'{label}: Fine button visible')
    await fb.click(); await pg.wait_for_timeout(200)
    st = await pg.evaluate("() => [window.campfire.fine, document.body.classList.contains('fine-edit'), document.getElementById('bFine').classList.contains('on'), document.getElementById('hint').textContent.slice(0, 12)]")
    check(st[0] and st[1] and st[2] and (st[3].startswith('FINE EDIT') or st[3].startswith('Fine edit')), f'{label}: clicking it turns Fine edit on (button lit, hint says so) {st}')
    await fb.click(); await pg.wait_for_timeout(200)
    check(not await pg.evaluate("() => window.campfire.fine"), f'{label}: clicking again turns it off')
    # move the whole triangle (drag inside, move mode)
    async def mv(pg):
        c0 = await pg.evaluate(CO); x, y = await corner(pg, 'in'); await drag(pg, x, y, 80, 40, touch=touch); c1 = await pg.evaluate(CO)
        return big(c0, c1, lambda p, q: math.hypot(q[4] - p[4], q[5] - p[5]))
    a, bb = await measure(pg, 'move', mv, touch)
    check(a > 0 and abs(bb / a - 0.05) < 0.01, f'{label}: moving a triangle: fine {bb:.4f} / normal {a:.4f} = {bb / a if a else 0:.3f} (JWildfire: 0.05)')
    # drag the X corner
    async def cx(pg):
        c0 = await pg.evaluate(CO); x, y = await corner(pg, 'X'); await drag(pg, x, y, 60, -50, touch=touch); c1 = await pg.evaluate(CO)
        return big(c0, c1, lambda p, q: math.hypot(q[0] - p[0], q[1] - p[1]))
    a, bb = await measure(pg, 'corner', cx, touch)
    check(a > 0 and abs(bb / a - 0.05) < 0.01, f'{label}: dragging a corner: {bb / a if a else 0:.3f} of normal (0.05)')
    # rotate (mode)
    async def rot(pg):
        await pg.evaluate("() => { window.campfire.triMode = 'rotate'; }")
        c0 = await pg.evaluate(CO); x, y = await corner(pg, 'in'); o = await corner(pg, 'O')
        await drag(pg, x, y, (y - o[1]) * 0.5, -(x - o[0]) * 0.5, touch=touch); c1 = await pg.evaluate(CO)
        await pg.evaluate("() => { window.campfire.triMode = 'move'; }")
        return big(c0, c1, lambda p, q: abs(math.atan2(math.sin(math.atan2(q[1], q[0]) - math.atan2(p[1], p[0])), math.cos(math.atan2(q[1], q[0]) - math.atan2(p[1], p[0])))))
    a, bb = await measure(pg, 'rotate', rot, touch)
    check(a > 0.05 and abs(bb / a - 0.1) < 0.012, f'{label}: rotating: {bb / a if a else 0:.3f} of normal (0.1)')
    # scale (mode)
    async def scl(pg):
        await pg.evaluate("() => { window.campfire.triMode = 'scale'; }")
        c0 = await pg.evaluate(CO); x, y = await corner(pg, 'in'); o = await corner(pg, 'O')
        await drag(pg, x, y, (x - o[0]) * 0.8, (y - o[1]) * 0.8, touch=touch); c1 = await pg.evaluate(CO)
        await pg.evaluate("() => { window.campfire.triMode = 'move'; }")
        return big(c0, c1, lambda p, q: abs(math.log(math.hypot(q[0], q[1]) / math.hypot(p[0], p[1]))))
    a, bb = await measure(pg, 'scale', scl, touch)
    check(a > 0.1 and abs(bb / a - 0.2) < 0.02, f'{label}: scaling: {bb / a if a else 0:.3f} of normal (0.2)')
    # pan the view (drag on an empty spot: top left corner of the view)
    async def pan(pg):
        await pg.evaluate("() => { const a = window.campfire; if (a.showTriangles) a.toggleTriangles(); }")
        f0 = await pg.evaluate("() => [window.campfire.flame.centreX, window.campfire.flame.centreY]")
        r = await pg.locator('#cOverlay').bounding_box()
        await drag(pg, r['x'] + r['width'] * 0.3, r['y'] + r['height'] * 0.3, 90, 60, touch=touch)
        f1 = await pg.evaluate("() => [window.campfire.flame.centreX, window.campfire.flame.centreY]")
        await pg.evaluate("() => { const a = window.campfire; if (!a.showTriangles) a.toggleTriangles(); }")
        return math.hypot(f1[0] - f0[0], f1[1] - f0[1])
    a, bb = await measure(pg, 'pan', pan, touch)
    check(a > 0 and abs(bb / a - 0.1) < 0.012, f'{label}: panning the view: {bb / a if a else 0:.3f} of normal (0.1)')
    if not touch:
        async def wh(pg):
            await pg.evaluate("() => { const a = window.campfire; if (a.showTriangles) a.toggleTriangles(); }")
            p0 = await pg.evaluate("() => window.campfire.flame.pixelsPerUnit")
            r = await pg.locator('#cOverlay').bounding_box(); await pg.mouse.move(r['x'] + r['width'] * 0.3, r['y'] + r['height'] * 0.3)
            await pg.mouse.wheel(0, -300); await pg.wait_for_timeout(500)
            p1 = await pg.evaluate("() => window.campfire.flame.pixelsPerUnit")
            await pg.evaluate("() => { const a = window.campfire; if (!a.showTriangles) a.toggleTriangles(); }")
            return math.log(p1 / p0)
        a, bb = await measure(pg, 'wheel', wh, touch)
        check(a > 0 and abs(bb / a - 0.1) < 0.01, f'{label}: wheel zoom: {bb / a if a else 0:.3f} of normal (0.1)')
        # a kit field (desktop): the Flame section's first scrub field
    if not nokit:
        await pg.evaluate("() => { const b = [...document.querySelectorAll('.sk-ri')].find(x => /Camera/.test(x.textContent)); if (b) b.click(); }")
        await pg.wait_for_timeout(500)
        cell = pg.locator('.sk-num:visible').first
        if await cell.count():
            await cell.scroll_into_view_if_needed()
            pid = await cell.get_attribute('data-id')
            async def kf(pg):
                v0 = await pg.evaluate("() => { const f = window.campfire.flame, o = {}; for (const k in f) if (typeof f[k] === 'number') o[k] = f[k]; return o; }")
                bx = await cell.bounding_box()
                if touch:
                    await pg.evaluate("""([x, y, dx]) => { const c = document.elementFromPoint(x, y).closest('.sk-num');
                      const ev = (t, X) => c.dispatchEvent(new PointerEvent(t, { pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: X, clientY: y, bubbles: true, button: 0 }));
                      ev('pointerdown', x); for (let i = 1; i <= 12; i++) ev('pointermove', x + dx * i / 12); ev('pointerup', x + dx); }""", [bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2, 120])
                    await pg.wait_for_timeout(300)
                else: await drag(pg, bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2, 120, 0)
                v1 = await pg.evaluate("() => { const f = window.campfire.flame, o = {}; for (const k in f) if (typeof f[k] === 'number') o[k] = f[k]; return o; }")
                d = {k: abs(v1[k] - v0[k]) for k in v0 if k in v1}
                k = max(d, key=d.get); kf.key = k
                return d[k]
            a, bb = await measure(pg, 'kit', kf, touch)
            check(a > 0 and abs(bb / a - 0.1) < 0.03, f'{label}: kit field drag ({pid} → {getattr(kf, "key", "?")}): {bb / a if a else 0:.3f} of normal (0.1, the kit\'s Shift)')
        else: check(False, f'{label}: no kit field found')
    if nokit:
        # a native slider (phones; only without the kit): the first visible one; drag 60 px from its thumb
        tb = pg.locator('#tabbar button', has_text='Camera')
        if await tb.count(): await tb.first.click(); await pg.wait_for_timeout(300)
        await pg.evaluate("() => window.campfire.setFine(true)")
        idx = await pg.evaluate("() => [...document.querySelectorAll('input[type=range]')].findIndex(e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 0; })")
        rng = pg.locator('input[type=range]').nth(idx)
        if idx >= 0:
            await rng.scroll_into_view_if_needed()
            v0 = float(await rng.input_value()); mn = float(await rng.get_attribute('min')); mx = float(await rng.get_attribute('max'))
            bx = await rng.bounding_box()
            tx = bx['x'] + (v0 - mn) / (mx - mn) * bx['width']
            yy = bx['y'] + bx['height'] / 2
            await pg.mouse.move(tx, yy); await pg.mouse.down()
            for i in range(1, 7): await pg.mouse.move(tx + 60 * i / 6, yy)
            await pg.mouse.up()
            await pg.wait_for_timeout(250)
            v1 = float(await rng.input_value())
            exp = 60 / bx['width'] * (mx - mn) * 0.1
            check(abs((v1 - v0) - exp) <= max(abs(exp) * 0.15, float(await rng.get_attribute('step') or 0) * 1.01), f'{label}: slider in Fine edit moves {v1 - v0:.4f} for 60 px ({exp:.4f} = a tenth of the slider\'s own speed)')
            await pg.evaluate("() => window.campfire.setFine(false)")
        else: check(False, f'{label}: no slider found')
    check(not errs, f'{label}: no page errors {errs[:2]}')
    await pg.evaluate("() => window.campfire.setFine(true)"); await pg.wait_for_timeout(200)
    ov = await pg.evaluate(OVJS)
    await pg.evaluate("() => window.campfire.setFine(false)")
    ov0 = await pg.evaluate(OVJS)
    await pg.evaluate("() => window.campfire.setFine(true)")
    check(not ov or ov0, f'{label}: the Fine edit hint doesn\'t run into the status text' + (' (it already does with Fine edit off: this layout)' if ov and ov0 else ''))
    await pg.screenshot(path=f'/tmp/fine_{label}.png')
    await b.close()
async def main():
    async with async_playwright() as pw:
        await run(pw, 'desktop', {'width': 1440, 'height': 900}, False)
        await run(pw, 'phone', {'width': 390, 'height': 844}, True)
        await run(pw, 'desktop-nokit', {'width': 1440, 'height': 900}, False, True)
asyncio.run(main()); srv.terminate()
print('ALL OK' if bad == 0 else f'{bad} FAILED')
