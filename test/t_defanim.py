# Default animation (data/animations.js __LAB_DEFAULT_ANIM = Neutral): plays on open and after preset changes,
# until the user picks another animation, which then sticks across presets.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
port = harness.serve()
WAIT = "() => !/^Loading/.test(document.querySelector('#status').textContent)"
errs = []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=120000); pg.wait_for_timeout(900)
CUR = "()=>{const s=document.querySelector('#anim');return s.selectedOptions[0].text+' | playing='+!!(window.__viewer&&1)}"
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 800})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 5000)
    print('on open:', pg.evaluate("document.querySelector('#anim').selectedOptions[0].text"), '| status:', repr(pg.evaluate("document.querySelector('#status').textContent")))
    pg.evaluate(harness.pick('Male009_Tee-shirt')); w(pg, 2000)
    print('after preset change:', pg.evaluate("document.querySelector('#anim').selectedOptions[0].text"))
    pg.select_option('#anim', label='Happy'); w(pg, 2000)
    pg.evaluate(harness.pick('Female010_Tee-shirt')); w(pg, 2000)
    print('after picking Happy + preset change:', pg.evaluate("document.querySelector('#anim').selectedOptions[0].text"))
    pg.select_option('#anim', label='Rest pose (no animation)'); w(pg, 1500)
    pg.evaluate(harness.pick('Male009_Tee-shirt')); w(pg, 2000)
    print('after picking Rest + preset change:', pg.evaluate("document.querySelector('#anim').selectedOptions[0].text"))
    b.close()
print('errors:', errs[:5])
