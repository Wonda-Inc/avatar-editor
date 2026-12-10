# Hoodie / Cardigan colourways and outfit group tabs (8 Dec 2026). usage: LABROOT=<site> OUT=<dir> python3 t_outfittabs.py
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
pick = lambda key: f"(()=>{{const s=document.querySelector('#avatar');s.value=[...s.options].find(o=>o.value.includes('{key}')).value;s.dispatchEvent(new Event('change'))}})()"
click = lambda css: f"document.querySelector('{css}').click()"
tab = "(()=>{document.querySelector('[data-tab=outfit]')&&document.querySelector('[data-tab=outfit]').click()})()"
probe = """(()=>({tabs:[...document.querySelectorAll('#outfit-groups [role=tab]')].map(b=>b.textContent+(b.getAttribute('aria-selected')==='true'?'*':'')),
 shown:[...document.querySelectorAll('#row-outfit [data-outfit]')].filter(b=>getComputedStyle(b).display!=='none').map(b=>b.dataset.outfit||'preset'),
 empty:document.querySelector('#outfit-empty').hidden?'':document.querySelector('#outfit-empty').textContent,
 sw:[...document.querySelectorAll('#outfit-swatches [data-ocolour]')].map(b=>b.dataset.ocolour+(b.getAttribute('aria-pressed')==='true'?'*':'')),
 chip:[...document.querySelectorAll('#summary button, #summary .chip')].map(c=>c.textContent).slice(-1)[0]}))()"""
steps=[]
add=lambda n,js,w=2500,p=None: steps.append((n,js,w,p))
add('F_load',pick('Female024_Shirt'),7000)
add('F_tab',click('#tab-outfit'),1500,probe)
for i,g in enumerate(['All','Healthcare','Business','Everyday']):
    add(f'F_g{g}',click(f'#otab-{i}'),800,probe)
add('F_hoodie',click('[data-outfit=hoodie]'),6000,probe)
for c in ('navy','red','green','sky','black'):
    add(f'F_hoodie_{c}',click(f'[data-ocolour={c}]'),2500,probe)
add('F_cardigan',click('[data-outfit=cardigan]'),6000,probe)
for c in ('navy','wine','green','rust'):
    add(f'F_card_{c}',click(f'[data-ocolour={c}]'),2500,probe)
add('F_card_face',click('#view-face') if True else '',2000)
add('S_load',pick('Female013_Scrub'),7000)
add('S_tab',click('#tab-outfit')+';'+click('#otab-2'),1500,probe)
add('S_health',click('#otab-1'),800,probe)
add('M_load',"(()=>{const b=document.querySelector('#tab-presets');b.click();document.querySelector('[data-sexf=m]')&&document.querySelector('[data-sexf=m]').click()})()",1500)
add('M_pick',pick('Male009_Tee'),7000)
add('M_card',click('#tab-outfit')+';'+click('#otab-3')+';'+click('[data-outfit=cardigan]'),6000,probe)
add('M_card_green',click('[data-ocolour=green]')+';'+click('[data-body="1"]'),3500,probe)
add('M_hoodie',click('[data-outfit=hoodie]'),6000)
add('M_hoodie_sky',click('[data-ocolour=sky]'),2500,probe)
add('M_recipe',None,200,"import('./js/export.js').then(m=>{const r=m.recipeObject();return {outfit:r.settings.outfit, col:r.settings.outfitColour, gender:r.gender}})")
logs,res=harness.run(steps,os.environ.get('OUT','/tmp/t_outfittabs'))
for k,v in res.items(): print(k, json.dumps(v))
print([l for l in logs if ('rror' in l) and 'layers/' not in l and 'Failed to load' not in l][:8])
