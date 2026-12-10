# Thumbnails for the Avatar Lab tile pickers, rendered by the Lab itself (headless Chromium + swiftshader).
# usage: LABROOT=../site [MDIR=...] python3 thumbs.py <outdir> <job> [...]   then: python3 pack_thumbs.py <outdir> ../site
# Keep each run under the tool timeout or run it in the background (nohup ... &): ~6 s per thumbnail.
#   jobs: F:faceshape F:brows F:glasses F:hairstyle M:faceshape M:brows M:hairstyle M:beardstyle F:outfit M:outfit
#         presets[:Label,Label...]   (presets use the real avatar files in $MDIR; the others the harness stand-ins)
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'test'))
import harness
from playwright.sync_api import sync_playwright
from PIL import Image

out = sys.argv[1]; jobs = sys.argv[2:]
MDIR = os.environ.get('MDIR', '')  # folder of <Avatar_Label>.json real avatar files (separate-mesh masters), for presets
bm = json.load(open(os.path.join(HERE, '..', 'test', 'blobmap.json'))); inv = {v: k for k, v in bm.items()}
port = harness.serve()
WAIT = "() => !/^Loading/.test(document.querySelector('#status').textContent)"
BG = '#e6e9ee'
# shot = (offset of the camera target from the face-view target, camera offset from that target, crop w:h)
SHOTS = {
    'head': ((0, -0.005, 0), (0.29, 0.03, 0.64), (1, 1)),
    'eyes': ((0, 0.022, 0), (0.0, 0.0, 0.44), (2, 1)),
    'lower': ((0, -0.06, 0), (0.22, -0.01, 0.58), (1, 1)),
    'bust': (None, None, (4, 5)),
    'body': (None, None, (4, 5)),
}
SIZE = {(1, 1): (240, 240), (2, 1): (240, 120), (4, 5): (240, 300), (3, 5): (180, 300)}

def route_for(real):
    def route(r):
        lab = inv.get(r.request.url.split('/_blob/')[1].split('?')[0], '')
        f = os.path.join(MDIR, lab + '.json')
        if not (real and os.path.exists(f)):
            f = os.path.join(harness.ROOT, 'avatars/Male009_Tee-shirt.json' if lab.startswith('Male') else 'avatars/Female010_Tee-shirt.json')
        r.fulfill(path=f, content_type='application/json')
    return route

def setup(pg, real):
    pg.route('**/_blob/**', route_for(real))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(4000); pg.wait_for_function(WAIT, timeout=90000)
    pg.add_style_tag(content='#info,.camchips,#toast,#status{display:none!important}')
    pg.evaluate(f"import('./js/scene.js').then(m=>{{m.floorGrid.visible=false; m.scene.background.set('{BG}')}})")
    pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")

def idle(pg, t=1.2):
    pg.evaluate("""(()=>{const s=document.querySelector('#anim');const o=[...s.options].find(o=>o.text==='Idle');
      if(o&&s.value!==o.value){s.value=o.value;s.dispatchEvent(new Event('change'))}})()""")
    pg.wait_for_timeout(1500)
    pg.evaluate(f"window.__viewer.seek({t})")

def aim(pg, kind):
    tgt, cam, _ = SHOTS[kind]
    if kind == 'bust':
        pg.evaluate("""(()=>{document.querySelector('#view-face').onclick();const v=window.__viewer,t=v.controls.target;
          const y=t.y-0.11;v.controls.target.set(t.x,y,t.z);v.camera.position.set(t.x+0.26,y+0.05,t.z+1.02);v.controls.update()})()""")
    elif kind == 'body':
        pg.evaluate("""(()=>{const v=window.__viewer;v.controls.target.set(0,0.9,0);v.camera.position.set(0.75,1.05,3.55);v.controls.update()})()""")
    else:
        pg.evaluate(f"""(()=>{{document.querySelector('#view-face').onclick();const v=window.__viewer,t=v.controls.target;
          t.set(t.x+{tgt[0]},t.y+{tgt[1]},t.z+{tgt[2]});v.camera.position.set(t.x+{cam[0]},t.y+{cam[1]},t.z+{cam[2]});v.controls.update()}})()""")
    pg.wait_for_timeout(250)

def shoot(pg, kind, path):
    aim(pg, kind)
    tmp = path + '.full.png'
    pg.locator('#stage canvas').screenshot(path=tmp)
    im = Image.open(tmp).convert('RGB'); W, H = im.size
    aw, ah = SHOTS[kind][2]
    h = min(H, int(W * ah / aw)); w = int(h * aw / ah)
    x0, y0 = (W - w) // 2, (H - h) // 2
    im.crop((x0, y0, x0 + w, y0 + h)).resize(SIZE[(aw, ah)], Image.LANCZOS).save(path)
    os.remove(tmp)

def set_select(pg, sel, v):
    pg.evaluate(f"(()=>{{const s=document.querySelector('#{sel}');s.value={json.dumps(v)};s.dispatchEvent(new Event('change',{{bubbles:true}}))}})()")
    pg.wait_for_timeout(700); pg.wait_for_function(WAIT, timeout=90000); pg.wait_for_timeout(900)

def click(pg, css, wait=True):
    pg.evaluate(f"document.querySelector('{css}').click()")
    pg.wait_for_timeout(700)
    if wait: pg.wait_for_function(WAIT, timeout=90000); pg.wait_for_timeout(700)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for job in jobs:
        pg = b.new_page(viewport={'width': 1100, 'height': 860})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        if job.startswith('presets'):
            setup(pg, True)
            names = job.split(':', 1)[1].split(',') if ':' in job else list(bm)
            d = os.path.join(out, 'presets'); os.makedirs(d, exist_ok=True)
            for n in names:
                pg.evaluate(harness.pick(n)); pg.wait_for_timeout(800); pg.wait_for_function(WAIT, timeout=90000); pg.wait_for_timeout(1200)
                idle(pg); shoot(pg, 'bust', os.path.join(d, n + '.png'))
                if not os.environ.get('NO_HEAD'):
                    os.makedirs(d + '_head', exist_ok=True); shoot(pg, 'head', os.path.join(d + '_head', n + '.png'))
                print('presets', n, flush=True)
            pg.close(); continue
        sex, sel = job.split(':')
        setup(pg, False)
        pg.evaluate(harness.pick('Male009' if sex == 'M' else 'Female010')); pg.wait_for_timeout(800); pg.wait_for_function(WAIT, timeout=90000); pg.wait_for_timeout(1200)
        d = os.path.join(out, f'{sex}_{sel}'); os.makedirs(d, exist_ok=True)
        if sel == 'outfit':
            for o in os.environ.get('OUTFITS', 'gown,scrubs,nurse,tshirt,hoodie,cardigan,shirt').split(','):
                click(pg, f'[data-outfit={o}]'); idle(pg); shoot(pg, 'body', os.path.join(d, o + '.png')); print(job, o, flush=True)
            pg.close(); continue
        click(pg, '[data-hair="#523427"]', wait=False)           # one hair colour for every tile (colour is its own setting)
        if sex == 'M' and sel != 'beardstyle':
            click(pg, '[data-beard=none]', wait=False)            # no beard on the men's face, brow, hair tiles
        if sel in ('faceshape', 'brows', 'glasses'):
            set_select(pg, 'hairstyle', 'bald')                 # nothing over the face, brows or glasses
        if sel == 'beardstyle':
            set_select(pg, 'hairstyle', 'Male013')              # short crop, out of the way
        kind = {'faceshape': 'head', 'hairstyle': 'head', 'brows': 'eyes', 'glasses': 'eyes', 'beardstyle': 'lower'}[sel]
        opts = pg.evaluate(f"[...document.querySelector('#{sel}').options].map(o=>o.value)")
        for v in opts[:int(os.environ.get("LIMIT", "999"))]:
            if sel == 'brows':
                pg.evaluate(f"(()=>{{const s=document.querySelector('#brows');s.value={json.dumps(v)};s.dispatchEvent(new Event('change',{{bubbles:true}}))}})()"); pg.wait_for_timeout(900)
            else:
                set_select(pg, sel, v)
            shoot(pg, kind, os.path.join(d, (v or '_preset') + '.png')); print(job, v, flush=True)
        pg.close()
    b.close()
print('DONE', flush=True)
