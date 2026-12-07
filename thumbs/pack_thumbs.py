# Packs the rendered thumbnails into sprite sheets (site/thumbs/*.webp) + data/thumbs.js (window.__LAB_THUMBS).
import os, sys, json, math, glob
from PIL import Image
raw, site = sys.argv[1], sys.argv[2]
BG = (0xe6, 0xe9, 0xee)
SHEETS = {  # sheet: (raw folder, cell size, {raw name: key})
    'faces_F': ('F_faceshape', (240, 240), {'_preset': None}), 'faces_M': ('M_faceshape', (240, 240), {'_preset': None}),
    'brows_F': ('F_brows', (240, 120), {'_preset': None}), 'brows_M': ('M_brows', (240, 120), {'_preset': None}),
    'glasses': ('F_glasses', (240, 120), {'_preset': 'none'}),
    'hair_F': ('F_hairstyle', (240, 240), {'_preset': 'Female010'}), 'hair_M': ('M_hairstyle', (240, 240), {'_preset': 'Male009'}),
    'beards': ('M_beardstyle', (240, 240), {'_preset': 'Male009'}),
    'outfits_F': ('F_outfit', (240, 300), {}), 'outfits_M': ('M_outfit', (240, 300), {}),
    'presets': ('presets', (240, 300), {}), 'presets_head': ('presets_head', (240, 240), {}),
}
os.makedirs(os.path.join(site, 'thumbs'), exist_ok=True)
index = {'note': 'Thumbnails rendered by the Lab itself (lab-staging/thumbs/thumbs.py), packed by pack_thumbs.py', 'sheets': {}}
total = 0
for name, (folder, (cw, ch), remap) in SHEETS.items():
    files = sorted(glob.glob(os.path.join(raw, folder, '*.png')))
    items = []
    for f in files:
        k = os.path.basename(f)[:-4]
        k = remap.get(k, k)
        if k is None: continue
        items.append((k, f))
    if not items: print('EMPTY', name); continue
    n = len(items); cols = min(n, max(1, round(math.sqrt(n * ch / cw)))); rows = math.ceil(n / cols)
    S = Image.new('RGB', (cols * cw, rows * ch), BG)
    ids = {}
    for i, (k, f) in enumerate(items):
        im = Image.open(f).convert('RGB')
        if im.size != (cw, ch):  # e.g. 180x300 body shots into 240x300 cells: centred on the background
            c = Image.new('RGB', (cw, ch), BG); c.paste(im, ((cw - im.size[0]) // 2, (ch - im.size[1]) // 2)); im = c
        S.paste(im, ((i % cols) * cw, (i // cols) * ch)); ids[k] = i
    p = os.path.join(site, 'thumbs', name + '.webp')
    S.save(p, 'WEBP', quality=80, method=6)
    total += os.path.getsize(p)
    index['sheets'][name] = {'src': 'thumbs/' + name + '.webp', 'cols': cols, 'rows': rows, 'cell': [cw, ch], 'ids': ids}
    print(name, n, f'{cols}x{rows}', os.path.getsize(p) // 1024, 'KB')
open(os.path.join(site, 'data', 'thumbs.js'), 'w').write('// Tile thumbnails (step 3): sprite sheets in thumbs/, one cell per catalogue item. Built by pack_thumbs.py.\nwindow.__LAB_THUMBS = ' + json.dumps(index) + ';\n')
print('total', total // 1024, 'KB')
