# Outfit colourways (7 Dec 2026): T-shirt swatches, instant recolour, kept through a rebuild, Undo/Redo, reset on outfit
# change, summary chip, recipe. Real avatar files (local presets). usage: LABROOT=<site> OUT=<dir> python3 t_outfitcolour.py
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness
OUT = os.environ.get('OUT', '/tmp/t_outfitcolour')
pick = lambda key: f"(()=>{{const s=document.querySelector('#avatar');s.value=[...s.options].find(o=>o.value.includes('{key}')).value;s.dispatchEvent(new Event('change'))}})()"
click = lambda css: f"document.querySelector('{css}').click()"
probe = """(()=>{const r=document.querySelector('#row-outfitcolour');return {hidden:r.hidden,
  pressed:[...document.querySelectorAll('#outfit-swatches [aria-pressed=true]')].map(b=>b.dataset.ocolour),
  name:document.querySelector('#outfitcolour-name').textContent, chips:document.querySelector('#summary').textContent}})()"""
recipe = "import('./js/export.js').then(m=>{const r=m.recipeObject();return {outfit:r.settings.outfit, colour:r.settings.outfitColour}})"
timed = lambda c: f"(()=>{{const t=performance.now();document.querySelector('[data-ocolour=\"{c}\"]').click();return Math.round(performance.now()-t)}})()"
steps = [
    ('F_load', pick('Female024_Shirt'), 7000, probe),
    ('F_tab', click('[data-tab=outfit]'), 800, None),
    ('F_tshirt', click('[data-outfit=tshirt]'), 6000, probe),
    ('F_navy', None, 1500, timed('navy')),
    ('F_navy_p', None, 200, probe),
    ('F_wine', None, 1500, timed('wine')),
    ('F_green', None, 1500, timed('green')),
    ('F_black', None, 1500, timed('black')),
    ('F_navy2', None, 1500, timed('navy')),
    ('F_hair', "(()=>{const s=document.querySelector('#hairstyle');s.value=s.options[3].value;s.dispatchEvent(new Event('change'))})()", 6000, probe),
    ('F_undo', click('#undo'), 6000, probe),
    ('F_undo2', click('#undo'), 2000, probe),
    ('F_redo', click('#redo'), 2000, probe),
    ('F_recipe', None, 200, recipe),
    ('F_gown', click('[data-outfit=gown]'), 6000, probe),
    ('F_gown_recipe', None, 200, recipe),
    ('M_load', pick('Male009_Tee-shirt'), 7000, None),
    ('M_tshirt', click('[data-outfit=tshirt]'), 6000, probe),
    ('M_wine', None, 1500, timed('wine')),
    ('M_white', None, 1500, timed('')),
    ('M_nurse', click('[data-outfit=nurse]'), 6000, probe),
    ('M_ceil', click('[data-ocolour=ceil]'), 1500, probe),
    ('M_green', click('[data-ocolour=green]'), 1500, None),
    ('M_nwine', click('[data-ocolour=wine]'), 1500, recipe),
]
logs, res = harness.run(steps, OUT)
print(json.dumps(res, indent=1))
print('\n'.join(l for l in logs if 'layers/' not in l and 'GPU stall' not in l and 'willReadFrequently' not in l and 'THREE.Clock' not in l))
