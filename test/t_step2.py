# Step 2: each picker's first entry names what the preset has. Runs on the real avatar files (masters_json).
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
bm = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve(); out = os.environ.get('OUT', '/home/claude/test/out_step2'); os.makedirs(out, exist_ok=True)
WAIT = "() => !/^Loading/.test(document.querySelector('#status').textContent)"
def route(r):
    lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
    f = os.path.join(os.environ.get('MDIR', '/home/claude/masters_sep'), lab + '.json')
    if not os.path.exists(f): f = os.path.join(harness.ROOT, 'avatars/Male009_Tee-shirt.json' if lab.startswith('Male') else 'avatars/Female010_Tee-shirt.json')
    r.fulfill(path=f, content_type='application/json')
probe = """JSON.stringify({face: document.querySelector('#faceshape').options[0].text, brows: document.querySelector('#brows').options[0].text,
 hair: (document.querySelector('#hairstyle').options[0]||{}).text, glasses: document.querySelector('#glasses').options[0].text,
 beard: document.querySelector('#row-beardstyle').hidden ? '-' : document.querySelector('#beardstyle').options[0].text,
 outfit: document.querySelector('#preset-outfit').textContent, chips: [...document.querySelectorAll('#summary .chip')].map(c=>c.textContent).join(' | ')})"""
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 760})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/_blob/**', route)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(4000); pg.wait_for_function(WAIT, timeout=90000)
    pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")
    for n in sys.argv[1:]:
        pg.evaluate(harness.pick(n)); pg.wait_for_timeout(800); pg.wait_for_function(WAIT, timeout=90000); pg.wait_for_timeout(1500)
        print(n, pg.evaluate(probe), flush=True)
        pg.evaluate("window.__editor.showTab('face')"); pg.wait_for_timeout(400)
        pg.screenshot(path=f'{out}/{n}.png')
        pg.evaluate("window.__editor.showTab('outfit')"); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/{n}_outfit.png')
        pg.evaluate("window.__editor.showTab('hair')"); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/{n}_hair.png')
    b.close()
print('page errors:', errs or 'none')
