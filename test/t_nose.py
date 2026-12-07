# Child/teen nose width: face front + side per preset, stage and __noseW value. Usage: OUT=... MDIR=<masters> LABROOT=<site> VALS=0,null STAGES=child,teen python3 t_nose.py Male009_Tee-shirt Female010_Tee-shirt
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
bm = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve(); out = os.environ['OUT']; os.makedirs(out, exist_ok=True)
WAIT = "() => !/^Loading/.test(document.querySelector('#status').textContent)"
def route(r):
    lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
    r.fulfill(path=os.path.join(os.environ.get('MDIR', '/home/claude/masters_sep'), lab + '.json'), content_type='application/json')
errs = []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=120000); pg.wait_for_timeout(900)
def click(pg, sel, t=900): pg.evaluate("s=>document.querySelector(s).click()", sel); w(pg, t)
VALS = os.environ.get('VALS', 'null').split(',')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1000, 'height': 800})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/_blob/**', route)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")
    pg.evaluate("(()=>{const s=document.querySelector('#anim');s.value='';s.dispatchEvent(new Event('change',{bubbles:true}))})()")
    for who in sys.argv[1:]:
        pg.evaluate(harness.pick(who)); w(pg)
        for st in os.environ.get('STAGES', 'child,teen').split(','):
            for v in VALS:
                pg.evaluate(f"window.__noseW={v}")
                click(pg, '[data-stage=adult]', 1200); click(pg, f'[data-stage={st}]', 1500)
                click(pg, '#view-face', 800); pg.locator('#stage canvas').screenshot(path=f'{out}/{who}_{st}_{v}_front.png')
                click(pg, '#view-side', 800); pg.locator('#stage canvas').screenshot(path=f'{out}/{who}_{st}_{v}_side.png')
        click(pg, '[data-stage=adult]', 1200)
    b.close()
print('errors:', errs[:5])
