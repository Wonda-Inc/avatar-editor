# Camera (8 Dec 2026): smooth moves between Full body / Side / Face, and the face close-up follows the head when the
# age stage changes (and only then: full body and side views stay put). usage: LABROOT=<site> OUT=<dir> python3 t_camera.py
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
OUT = os.environ.get('OUT', '/tmp/t_camera')
pick = lambda key: f"(()=>{{const s=document.querySelector('#avatar');s.value=[...s.options].find(o=>o.value.includes('{key}')).value;s.dispatchEvent(new Event('change'))}})()"
click = lambda css: f"document.querySelector('{css}').click()"
# head, orbit target, camera, target - head (how the frame sees the head), camera-target distance, chips
headjs = """import('./js/state.js').then(({state})=>{const h=state.model.getObjectByName('Head');state.model.updateMatrixWorld(true);const p=h.getWorldPosition(h.position.clone());
 const v=window.__viewer, t=v.controls.target, c=v.camera.position; const r=(a)=>a.map(x=>+x.toFixed(3));
 return {head:r([p.x,p.y,p.z]), tgt:r([t.x,t.y,t.z]), cam:r([c.x,c.y,c.z]), off:r([t.x-p.x,t.y-p.y,t.z-p.z]), dist:+c.distanceTo(t).toFixed(3),
   on:[...document.querySelectorAll('.camchips .chip.on')].map(b=>b.id).join(','), mode:document.querySelector('#cam-mode').textContent}})"""
steps = []
def add(name, js, wait=2500, pr=None): steps.append((name, js, wait, pr))
add('load', pick('Female024_Shirt'), 7000)
add('person', click('#tab-person'), 1200, headjs)
# smooth move: mid-way after ~0.2 s, there after 1 s
add('face_mid', click('#view-face'), 200, headjs)
add('face', None, 1000, headjs)
for st in ('child', 'teen', 'elderly', 'adult'):
    add(f'face_{st}', click(f'[data-stage={st}]'), 4500, headjs)
add('body', click('#view-body'), 1000, headjs)
add('body_child', click('[data-stage=child]'), 4500, headjs)
add('side', click('#view-side'), 1000, headjs)
add('side_adult', click('[data-stage=adult]'), 4500, headjs)
# tab-following camera: Face tab frames the face (animated), then age change from the Face tab is not possible, so
# check a preset change in face view (head height differs between presets) and the hair tab
add('tab_face', click('#tab-face'), 1200, headjs)
add('face_preset', pick('Female013_Scrub'), 7000, headjs)
add('tab_body', click('#tab-outfit'), 1200, headjs)
logs, res = harness.run(steps, OUT)
for k, v in res.items():
    print(k, json.dumps(v))
print([l for l in logs if 'rror' in l and 'layers/' not in l and 'Failed to load' not in l][:8])
