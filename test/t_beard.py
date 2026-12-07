# One beard picker ("Preset" / "No beard" / other beards): options, visibility, rebuilds, Undo, recipe fields.
# Usage: OUT=... MDIR=<masters> LABROOT=<site> python3 t_beard.py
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
errs = []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=120000); pg.wait_for_timeout(900)
P = """()=>{const s=document.querySelector('#beardstyle'); let vis=[];
 const tiles=[...document.querySelectorAll('#row-beardstyle [aria-pressed]')];
 return {opts:[...s.options].slice(0,4).map(o=>o.value+'='+(o.label||o.text)), n:s.options.length, value:s.value,
   pressed: (tiles.find(t=>t.getAttribute('aria-pressed')==='true')||{}).textContent,
   rowBeard: !!document.querySelector('#row-beard'),
   chips:[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent).filter(t=>/eard/.test(t)).join('|'),
   recipe: (()=>{try{return JSON.stringify(window.__lab_recipe ? window.__lab_recipe() : null)}catch(e){return 'x'}})()}}"""
def tile(pg, val, t=900):
    pg.evaluate("v=>{const s=document.querySelector('#beardstyle');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))}", val); w(pg, t)
def shot(pg, n): pg.evaluate("window.__editor.showTab('hair')"); pg.wait_for_timeout(500); pg.locator('#stage canvas').screenshot(path=f'{out}/{n}.png')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 800})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/_blob/**', route)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")
    loads = []
    pg.on('request', lambda r: loads.append(r.url) if '/_blob/' in r.url else None)
    pg.evaluate(harness.pick('Male009_Tee-shirt')); w(pg); shot(pg, '0_M009'); print('M009', pg.evaluate(P))
    n0 = len(loads); tile(pg, 'none'); shot(pg, '1_none'); print('none (reloads:', len(loads) - n0, ')', pg.evaluate(P))
    tile(pg, 'Male022', 1500); shot(pg, '2_M022'); print('Male022', pg.evaluate(P))
    tile(pg, 'none', 1500); shot(pg, '3_none_after_style'); print('none after style', pg.evaluate(P))
    pg.evaluate("document.querySelector('#undo').click()"); w(pg, 1500); print('undo ->', pg.evaluate(P))
    pg.evaluate("document.querySelector('#undo').click()"); w(pg, 1500); print('undo ->', pg.evaluate(P))
    pg.evaluate("document.querySelector('#undo').click()"); w(pg, 1500); print('undo ->', pg.evaluate(P))
    pg.evaluate(harness.pick('Male001_Hoodie')); w(pg); print('M001 (no beard)', pg.evaluate(P))
    b.close()
print('errors:', errs[:5])
