# Gown on children: front/side at Thin/Medium/Large + walking. Usage: OUT=... MDIR=<masters> LABROOT=<site> python3 t_gownkid.py Male009_Tee-shirt Female010_Tee-shirt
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
def click(pg, sel, t=900): pg.evaluate("s=>document.querySelector(s).click()", sel); w(pg, t)
def shot(pg, name): pg.locator('#stage canvas').screenshot(path=f'{out}/{name}.png')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 900})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/_blob/**', route)
    pg.add_init_script('window.__noKidMorph=' + os.environ.get('NOKID', 'false'))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")
    print(pg.evaluate("[...document.querySelector('#anim').options].map(o=>o.value).join(',')"))
    for who in sys.argv[1:]:
        pg.evaluate(harness.pick(who)); w(pg)
        click(pg, '[data-outfit=gown]', 3000); click(pg, '[data-stage=child]', 2000)
        for body in ['-1', '0', '1']:
            click(pg, "[data-body='%s']" % body, 1500)
            pg.evaluate("document.querySelector('#play').click()") if False else None
            click(pg, '#view-body', 600); shot(pg, f'{who}_{body}_front')
            if body == '-1':
                pg.evaluate("(()=>{const s=document.querySelector('#anim');s.value='clips/wonda/{sex}/Happy_loop.json';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(4000); shot(pg, f'{who}_walk'); pg.evaluate("(()=>{const s=document.querySelector('#anim');s.value='';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(1500)
            click(pg, '#view-side', 600); shot(pg, f'{who}_{body}_side')
        click(pg, '[data-stage=adult]', 2000)
    b.close()
print('errors:', errs[:5])
