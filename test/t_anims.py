# Wonda platform clips in the preview: every menu entry on a woman and a man (real avatar files), full body + face.
# Usage: OUT=... MDIR=<masters> LABROOT=<site> python3 t_anims.py Female010_Tee-shirt Male009_Tee-shirt
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
bm = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve(); out = os.environ['OUT']; os.makedirs(out, exist_ok=True)
WAIT = "() => !/^Loading/.test(document.querySelector('#status').textContent)"
def route(r):
    lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
    r.fulfill(path=os.path.join(os.environ.get('MDIR', ''), lab + '.json'), content_type='application/json')
errs, bad = [], []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=120000); pg.wait_for_timeout(600)
def click(pg, sel, t=900): pg.evaluate("s=>document.querySelector(s).click()", sel); w(pg, t)
SETA = "v=>{const s=document.querySelector('#anim');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))}"
PROBE = """()=>{const v=window.__viewer; let infl={}; let m=null;
  document.querySelector('canvas'); return {status: document.querySelector('#status').textContent}}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1000, 'height': 800})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('response', lambda r: bad.append(f'{r.status} {r.url}') if r.status >= 400 and '/clips/' in r.url else None)
    pg.route('**/_blob/**', route)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    opts = pg.evaluate("[...document.querySelector('#anim').options].map(o=>[o.text,o.value])")
    print('menu:', [o[0] for o in opts])
    for who in sys.argv[1:]:
        pg.evaluate(harness.pick(who)); w(pg)
        for text, val in opts[1:]:
            pg.evaluate(SETA, val); w(pg, 2500)
            st = pg.evaluate("document.querySelector('#status').textContent")
            if st: print(who, text, 'STATUS', st)
            tag = text.replace(', ', '_').replace(' ', '_')
            click(pg, '#view-body', 300); pg.locator('#stage canvas').screenshot(path=f'{out}/{who}_{tag}_body.png')
            click(pg, '#view-face', 300); pg.locator('#stage canvas').screenshot(path=f'{out}/{who}_{tag}_face.png')
        pg.evaluate(SETA, ''); w(pg, 800)
        pg.locator('#stage canvas').screenshot(path=f'{out}/{who}_rest_face.png')
    b.close()
print('errors:', errs[:5], 'clip HTTP errors:', bad[:5])
