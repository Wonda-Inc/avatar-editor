# Export outside claude.ai (no downloads capability, e.g. GitHub Pages or a local copy): the Export button must
# download the same zip (<avatar>_female|_male.glb + thumbnail.png) as an ordinary browser download.
# Usage: OUT=... MDIR=<masters> LABROOT=<site> python3 t_export_download.py Female009_Shirt Male013_Scrub
import sys, os, json, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
bm = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve(); out = os.environ['OUT']; os.makedirs(out, exist_ok=True)
WAIT = "() => !/^(Loading|Preparing|Rendering)/.test(document.querySelector('#status').textContent)"
def route(r):
    lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
    r.fulfill(path=os.path.join(os.environ.get('MDIR', ''), lab + '.json'), content_type='application/json')
errs = []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=180000); pg.wait_for_timeout(900)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 800}, accept_downloads=True)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/_blob/**', route)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    print('claude capability present:', pg.evaluate("!!(window.claude&&window.claude.use)"), '| export button visible:', pg.evaluate("!document.querySelector('#export').hidden"))
    for who in sys.argv[1:]:
        pg.evaluate(harness.pick(who)); w(pg)
        with pg.expect_download(timeout=240000) as d:
            pg.evaluate("document.querySelector('#export').click()")
        dl = d.value; path = f"{out}/{dl.suggested_filename}"; dl.save_as(path); w(pg, 500)
        z = zipfile.ZipFile(path)
        print(who, dl.suggested_filename, [(i.filename, i.file_size) for i in z.infolist()], 'testzip:', z.testzip())
    b.close()
print('errors:', errs[:5])
