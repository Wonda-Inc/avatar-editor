# T-shirt outfit kit (7 Dec 2026): sizes, both sexes, child/teen/elderly, pregnancy, export mesh names. Real avatar files (local presets).
# usage: LABROOT=<site> OUT=<dir> python3 t_tshirt.py
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
from PIL import Image
OUT = os.environ.get('OUT', '/tmp/t_tshirt')
W = "() => !/^(Loading|Preparing|Rendering)/.test(document.querySelector('#status').textContent)"
pick = lambda key: f"(()=>{{const s=document.querySelector('#avatar');s.value=[...s.options].find(o=>o.value.includes('{key}')).value;s.dispatchEvent(new Event('change'))}})()"
click = lambda css: f"document.querySelector('{css}').click()"
rest = "(()=>{const a=document.querySelector('#anim');const o=[...a.options].find(o=>/Rest pose/.test(o.text));if(o){a.value=o.value;a.dispatchEvent(new Event('change'))}})()"
probe = """(()=>{const r={};document.querySelectorAll('#row-outfit [data-outfit]').forEach(b=>r[b.dataset.outfit||'preset']=[b.getAttribute('aria-pressed'),b.disabled||b.classList.contains('off')]);
 return {info:document.querySelector('#info').textContent, status:document.querySelector('#status').textContent, tiles:r}})()"""
steps = []
def add(name, js, wait=2500, pr=None): steps.append((name, js, wait, pr))
for who, key in (('F', 'Female024_Shirt'), ('M', 'Male009_Tee-shirt')):
    add(f'{who}_load', pick(key), 7000)
    add(f'{who}_rest', rest, 1500)
    add(f'{who}_tshirt', click('[data-outfit=tshirt]'), 6000, probe)
    for b, nm in (('-1', 'thin'), ('0', 'medium'), ('1', 'large')):
        add(f'{who}_{nm}', click(f'[data-body="{b}"]'), 2500)
        add(f'{who}_{nm}_side', click('#view-side'), 1500)
        add(f'{who}_{nm}_front', click('#view-body'), 1200)
    add(f'{who}_child', click('[data-stage=child]'), 3500, probe)
    add(f'{who}_teen', click('[data-stage=teen]'), 3000)
    add(f'{who}_elderly', click('[data-stage=elderly]'), 3000)
    add(f'{who}_adult', click('[data-stage=adult]'), 3000)
    if who == 'F':
        add('F_preg', "(()=>{const s=document.querySelector('#pregnancy');if(s){s.value=s.max||1;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))}})()", 2500, "document.querySelector('#pregnancy')&&document.querySelector('#pregnancy').value")
        add('F_preg_side', click('#view-side'), 1500)
        add('F_preg_off', "(()=>{const s=document.querySelector('#pregnancy');if(s){s.value=0;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))}})()" + ";" + click('#view-body'), 2000)
    add(f'{who}_recipe', None, 200, "import('./js/export.js').then(m=>{const r=m.recipeObject();return {outfit:r.settings.outfit, body:r.body_size, gender:r.gender}})")
logs, res = harness.run(steps, OUT)
print(json.dumps(res, indent=1))
print('\n'.join(l for l in logs if 'layers/' not in l))
