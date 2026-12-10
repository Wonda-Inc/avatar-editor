# Export zip for Wonda: <name>_female|_male.glb + thumbnail.png (bust, transparent). The downloads capability is
# stubbed so the zip path runs; each zip is saved to OUT and unpacked.
# Usage: OUT=... MDIR=<masters> LABROOT=<site> python3 t_export_zip.py "Female013_Scrub" "Male009_Tee-shirt:child" ...
import sys, os, json, base64, zipfile, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from playwright.sync_api import sync_playwright
bm = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve(); out = os.environ['OUT']; os.makedirs(out, exist_ok=True)
WAIT = "() => !/^(Loading|Preparing|Rendering)/.test(document.querySelector('#status').textContent)"
def route(r):
    lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
    r.fulfill(path=os.path.join(os.environ.get('MDIR', ''), lab + '.json'), content_type='application/json')
STUB = """window.__saved=[]; window.claude={use: async (k)=> k==='downloads' ? {save: async (o)=>{
  const b=new Uint8Array(await o.data.arrayBuffer()); let s=''; for(let i=0;i<b.length;i+=32768) s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));
  window.__saved.push({filename:o.filename, b64:btoa(s)});}} : null};"""
errs = []
def w(pg, t=900): pg.wait_for_timeout(t); pg.wait_for_function(WAIT, timeout=180000); pg.wait_for_timeout(900)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1100, 'height': 800})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('warning', 'error') and 'thumbnail' in m.text else None)
    pg.route('**/_blob/**', route)
    pg.add_init_script(STUB)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); w(pg, 4000)
    for arg in sys.argv[1:]:
        who, *mods = arg.split(':')
        pg.evaluate(harness.pick(who)); w(pg)
        for m in mods:
            sel = {'child': '[data-stage=child]', 'teen': '[data-stage=teen]', 'elderly': '[data-stage=elderly]', 'gown': '[data-outfit=gown]',
                   'large': "[data-body='1']", 'glasses': None}.get(m, f'[data-outfit={m}]' if m in ('scrubs', 'nurse', 'tshirt', 'hoodie', 'cardigan', 'shirt') else f'[data-ocolour={m}]' if m in ('navy', 'wine', 'green', 'black', 'ceil', 'red', 'sky', 'rust', 'blue', 'pink') else None)
            if sel: pg.evaluate("s=>document.querySelector(s).click()", sel); w(pg, 2500)
        n0 = pg.evaluate("window.__saved.length")
        pg.evaluate("document.querySelector('#export').click()")
        pg.wait_for_function(f"window.__saved.length > {n0}", timeout=240000); w(pg, 1500)
        sv = pg.evaluate("window.__saved[window.__saved.length-1]")
        data = base64.b64decode(sv['b64']); tag = arg.replace(':', '_')
        open(f"{out}/{tag}.zip", 'wb').write(data)
        z = zipfile.ZipFile(io.BytesIO(data)); print(tag, sv['filename'], [(i.filename, i.file_size) for i in z.infolist()], 'testzip:', z.testzip())
        for i in z.infolist():
            if i.filename.endswith('.png'): open(f"{out}/{tag}_thumbnail.png", 'wb').write(z.read(i))
            if i.filename.endswith('.glb'):  # gender in the recipe (8 Dec 2026, was sex), matching the file name suffix
                g = z.read(i); L = int.from_bytes(g[12:16], 'little'); rec = json.loads(g[20:20 + L])['asset']['extras']['wonda_avatar']
                print('  recipe gender:', rec.get('gender'), '| no sex field:', 'sex' not in rec, '| name suffix ok:', i.filename.endswith('_' + str(rec.get('gender')) + '.glb'))
    b.close()
print('errors:', errs[:5])
