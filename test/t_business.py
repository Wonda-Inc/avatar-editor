# Business shirt kit (10 Dec 2026): Business tab, sizes, colour pairs, ages, pregnancy, recipe.
# usage: LABROOT=<site> OUT=<dir> python3 t_business.py
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
OUT = os.environ.get('OUT', '/tmp/t_business')
pick = lambda key: f"(()=>{{const s=document.querySelector('#avatar');s.value=[...s.options].find(o=>o.value.includes('{key}')).value;s.dispatchEvent(new Event('change'))}})()"
click = lambda css: f"document.querySelector('{css}').click()"
probe = """(()=>({tabs:[...document.querySelectorAll('#outfit-groups [role=tab]')].map(b=>b.textContent+(b.getAttribute('aria-selected')==='true'?'*':'')),
 shown:[...document.querySelectorAll('#row-outfit [data-outfit]')].filter(b=>getComputedStyle(b).display!=='none').map(b=>b.dataset.outfit||'preset'),
 sw:[...document.querySelectorAll('#outfit-swatches [data-ocolour]')].map(b=>b.dataset.ocolour+(b.getAttribute('aria-pressed')==='true'?'*':'')+'|'+getComputedStyle(b).backgroundImage.slice(0,40)),
 colour:document.querySelector('#outfitcolour-name').textContent, why:[...document.querySelectorAll('#row-outfit .why')].map(w=>w.textContent).filter(Boolean)}))()"""
steps = []
def add(n, js, w=2500, p=None): steps.append((n, js, w, p))
for who, key in (('F', 'Female024_Shirt'), ('M', 'Male009_Tee')):
    add(f'{who}_load', pick(key), 7000)
    add(f'{who}_biz', click('#tab-outfit') + ';' + click('#otab-2'), 1200, probe)
    add(f'{who}_shirt', click('[data-outfit=shirt]'), 6000, probe)
    for b, n in (('-1', 'thin'), ('1', 'large'), ('0', 'medium')):
        add(f'{who}_{n}', click(f'[data-body="{b}"]'), 2500)
        add(f'{who}_{n}_side', click('#view-side'), 1200)
        add(f'{who}_{n}_body', click('#view-body'), 900)
    for c in ('blue', 'black', 'pink', 'navy'):
        add(f'{who}_c_{c}', click(f'[data-ocolour={c}]'), 2500, probe)
    add(f'{who}_neck', click('#view-face'), 1200)
    add(f'{who}_child', click('#tab-person') + ';' + click('[data-stage=child]'), 4500, probe)
    add(f'{who}_elderly', click('[data-stage=elderly]'), 4500)
    add(f'{who}_adult', click('[data-stage=adult]') + ';' + click('#view-body'), 4500)
add('F2_load', pick('Female024_Shirt'), 7000)
add('F2_shirt', click('#tab-outfit') + ';' + click('[data-outfit=shirt]'), 6000)
add('F2_preg', click('#tab-person') + ";(()=>{const r=document.querySelector('#pregnancy');if(r){r.value=r.max||1;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'))}})()", 3500,
    "(()=>({preg:(document.querySelector('#pregnancy')||{}).value, hidden:(document.querySelector('#row-pregnancy')||{}).hidden}))()")
add('F2_recipe', None, 300, "import('./js/export.js').then(m=>{const r=m.recipeObject();return {outfit:r.settings.outfit, col:r.settings.outfitColour, gender:r.gender, body:r.settings.body}})")
add('hair_tab', click('#tab-hair'), 1500, "(()=>({below:document.querySelector('#tiles-hairstyle').classList.contains('below')}))()")
logs, res = harness.run(steps, OUT)
for k, v in res.items():
    print(k, json.dumps(v))
print([l for l in logs if 'rror' in l and 'layers/' not in l and 'Failed to load' not in l][:8])
