# Writes NAMES.md (the names review list) from ../site/data/labels.js.
import json, re, os
HERE = os.path.dirname(os.path.abspath(__file__))
L = json.loads(re.search(r'window.__LAB_LABELS = (\{.*?\n\});', open(os.path.join(HERE, '..', 'site', 'data', 'labels.js')).read(), re.S).group(1))
o = ["# Avatar Lab: client-facing names (4 Dec 2026)\n",
"Names shown in the staging Lab's pickers. Source of truth: `customAvatars/lab-staging/site/data/labels.js`, built by `names-review/make_labels.py` (edit the tables there and run it; then `make_names_md.py` rewrites this list). **Internal ids are unchanged everywhere** (recipes, export, master sheet, scripts): only the display changes. Contact sheets used for naming: `names-review/*.jpg`.\n",
"## Rules\n- Presets (Elie, 4 Dec): grouped by clothes, **Healthcare** (scrubs / white coat), **Business** (shirt, suit), **Everyday clothes** (the rest); no age groups since any preset can take any age. Name = \"Woman 013 · <hair colour> <hairstyle>\" + \" · <outfit>\" outside Healthcare; the number is the library number (Female013_Scrub). Hair colour = what the Lab shows at start: its starting colour where it sets one (older avatars), otherwise the avatar's real hair colour (checked on renders and, for the red tones, on the hair texture: the master sheet's haircol is wrong for 19 avatars). The Presets tab also shows the full library id.\n- Faces and brows: **letter + short hint** (Elie: letters where a descriptive name isn't obvious). Face shapes differ by only 3–8 mm; hints come from measuring each head against the average of its sex. Brow hints from bald-head renders.\n- Hairstyles, beards, glasses: descriptive names from renders.\n- Hairstyles with the **same mesh** (checked vertex for vertex; only the colour differs, and colour is its own setting) are listed once; the copies are hidden but still load (old recipes). An avatar's own hairstyle is not listed again under its twin.\n- Hair colour swatches: **Auburn** #75343a (Female015's hair, added 4 Dec); **Copper** #97441c (Female017/027's hair, formerly labelled Auburn).\n"]
def table(title, d):
    o.append(f"\n## {title}\n| Id | Name |\n|---|---|"); o.extend(f"| {k} | {v} |" for k, v in d.items())
table('Faces', L['faces']); table('Brows', L['brows'])
o.append("\n## Hairstyles\n| Id | Name | Note |\n|---|---|---|")
H = set(L['hidden']['hair'])
for k, v in L['hair'].items():
    g = next((g for g in L['sameShape']['hair'] if k in g), None)
    note = ('hidden, same mesh as ' + ', '.join(x for x in g if x != k and x not in H)) if k in H else ('same mesh as ' + ', '.join(x for x in g if x != k) if g else '')
    o.append(f"| {k} | {v} | {note} |")
table('Beards', L['beards']); table('Glasses', L['glasses'])
o.append("\n## Presets\n| Group | Library id | Name |\n|---|---|---|")
for g in L['presetGroups']:
    o.extend(f"| {g} | {k} | {v['name']} |" for k, v in sorted(L['presets'].items(), key=lambda kv: kv[1]['name']) if v['group'] == g)
o.append("\n## Open\n- Male024_Shirt has no master in `rpm_library.json`: not rendered, name has no hair colour.\n- Male021's starting hair colour (hat removed, Tousled) not checked: name has no colour.\n- Thumbnails (step 3) will carry most of the information for faces and brows; names can be revisited then.\n")
open(os.path.join(HERE, 'NAMES.md'), 'w').write("\n".join(o))
