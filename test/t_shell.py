# Layout-shell sweep: every tab, camera follow, controls moved into tabs still work, undo/redo, export menu, copy recipe.
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, pick
P = lambda js: f"(()=>{{{js}}})()"
st = "JSON.stringify({tab:document.querySelector('[role=tab][aria-selected=true]').dataset.tab, cam:[window.__viewer.camera.position.x,window.__viewer.camera.position.y,window.__viewer.camera.position.z].map(v=>+v.toFixed(2)), mode:document.querySelector('#cam-mode').textContent, chips:[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent), hist:window.__editor.history(), undo:document.querySelector('#undo').disabled, redo:document.querySelector('#redo').disabled, status:document.querySelector('#status').textContent, s:(()=>{const x=window.__viewer.perso()&&1;return x})()})"
click = lambda sel: f"document.querySelector('{sel}').click()"
steps = [
  ('presets', pick('Female010'), 9000, st),
  ('person', "window.__editor.showTab('person')", 800, st),
  ('stage_elderly', click('[data-stage=elderly]'), 2500, st),
  ('skin', click('[data-skin=\"#835138\"]'), 1500, st),
  ('face', "window.__editor.showTab('face')", 1200, st),
  ('fx_tired', click('[data-fx=tired]'), 1500, st),
  ('lips_red', click('[data-lips=red]'), 1500, st),
  ('hair', "window.__editor.showTab('hair')", 800, st),
  ('outfit', "window.__editor.showTab('outfit')", 800, st),
  ('outfit_nurse', click('[data-outfit=nurse]'), 9000, st),
  ('person_size', "window.__editor.showTab('person');" + click('[data-body=\"1\"]'), 2500, st),
  ('undo1', click('#undo'), 2500, st + "+' size='+document.querySelector('[data-body][aria-pressed=true]').textContent"),
  ('undo2', click('#undo'), 9000, st + "+' outfit='+JSON.stringify(window.__viewer.perso()?1:0)+document.querySelector('[data-outfit][aria-pressed=true] .tn').textContent"),
  ('undo3', click('#undo'), 2500, st + "+' lips='+document.querySelector('[data-lips][aria-pressed=true]').title"),
  ('redo1', click('#redo'), 2500, st + "+' lips='+document.querySelector('[data-lips][aria-pressed=true]').title"),
  ('cam_manual', click('#view-side'), 800, st),
  ('export_menu', click('#export-menu'), 600, "JSON.stringify({open:!document.querySelector('#export-pop').hidden, dl:!document.querySelector('#export').hidden, items:[...document.querySelectorAll('#export-pop button:not([hidden])')].map(b=>b.textContent)})"),
  ('copy_recipe', click('#copy-recipe'), 800, "JSON.stringify({toast:document.querySelector('#toast').textContent, open:!document.querySelector('#export-pop').hidden})"),
  ('male', "window.__editor.showTab('presets');" + pick('Male009'), 9000, st),
  ('male_hair', "window.__editor.showTab('hair')", 1200, st + "+' beardrow_removed='+!document.querySelector('#row-beard')+' beardstyle='+!document.querySelector('#row-beardstyle').hidden"),
  ('male_person', "window.__editor.showTab('person')", 800, st + "+' preg='+!document.querySelector('#row-preg').hidden"),
  ('child_outfit', click('[data-stage=child]') + ";window.__editor.showTab('outfit')", 4000, "[...document.querySelectorAll('[data-outfit]')].filter(b=>!b.hidden).map(b=>b.textContent).join('|')"),
  ('phone', "document.documentElement.style.width='390px'", 1500, None),
]
logs, res = run(steps, os.environ.get('OUT', '/home/claude/test/out_shell'))
print('\n'.join(l for l in logs if 'HTTP' in l or 'PAGEERROR' in l or 'STEPERR' in l or l.startswith('error')) or 'no errors')
for k, v in res.items(): print(k, '=>', v)
