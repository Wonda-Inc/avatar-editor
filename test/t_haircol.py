import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
bm = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve(); out = '/home/claude/test/out_haircol'; os.makedirs(out, exist_ok=True)
WAIT = "() => !/^Loading/.test(document.querySelector('#status').textContent)"
def route(r):
    lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
    r.fulfill(path=os.path.join(os.environ.get('MDIR', ''), lab + '.json'), content_type='application/json')
errs = []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=90000); pg.wait_for_timeout(900)
def setsel(pg, sel, v): pg.evaluate(f"(()=>{{const s=document.querySelector('#{sel}');s.value='{v}';s.dispatchEvent(new Event('change',{{bubbles:true}}))}})()"); w(pg)
P = "JSON.stringify({hair: window.__dbg && 0, set: (()=>{const s=document.querySelector('#hairstyle');return s.value})(), chips:[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent).join(' | '), presetPressed: document.querySelector('[data-hair=\"\"]').getAttribute('aria-pressed')})"
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 760})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/_blob/**', route)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")
    pg.evaluate(harness.pick('Female013_Scrub')); w(pg); pg.evaluate("window.__editor.showTab('hair')"); pg.wait_for_timeout(400)
    pg.locator('#stage canvas').screenshot(path=f'{out}/0_F013_own.png')
    setsel(pg, 'hairstyle', 'Female025'); pg.evaluate("window.__editor.showTab('hair')"); pg.wait_for_timeout(400)
    pg.locator('#stage canvas').screenshot(path=f'{out}/1_F013_afro.png'); print('F013 afro', pg.evaluate(P))
    pg.evaluate("document.querySelector('#undo').click()"); w(pg, 1500); print('undo', pg.evaluate(P))
    pg.evaluate(harness.pick('Male009_Tee-shirt')); w(pg); pg.evaluate("window.__editor.showTab('hair')"); pg.wait_for_timeout(400)
    pg.locator('#stage canvas').screenshot(path=f'{out}/2_M009_own.png')
    setsel(pg, 'beardstyle', 'Male010'); setsel(pg, 'brows', 'Male014'); pg.evaluate("window.__editor.showTab('hair')"); pg.wait_for_timeout(400)
    pg.locator('#stage canvas').screenshot(path=f'{out}/3_M009_beard_brows.png'); print('M009 beard+brows', pg.evaluate(P))
    print('beard options:', pg.evaluate("[...document.querySelector('#beardstyle').options].map(o=>o.text).join(' | ')"))
    b.close()
print('errors:', errs[:5])
