# Builds work/data/labels.js: client-facing names for presets, faces, brows, hairstyles, beards, glasses.
# Internal ids stay the keys (recipes, master sheet); this file is the mapping. Reviewed against renders (4 Dec 2026).
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
FACES = {  # letter + the measured trait (mm vs the average face of the same sex, see faces study)
 'Female005': 'Face A · balanced', 'Female009': 'Face B · short chin', 'Female025': 'Face C · strong features',
 'Female022': 'Face D · long face', 'Female016': 'Face E · wide cheekbones', 'Female008': 'Face F · small nose',
 'Male015': 'Face A · balanced', 'Male008': 'Face B · strong jaw', 'Male005': 'Face C · narrow jaw',
 'Male007': 'Face D · small nose', 'Male010': 'Face E · lean cheeks', 'Male018': 'Face F · long face'}
BROWS = {
 'Female001': 'Brows A · high arch', 'Female005': 'Brows B · thin arch', 'Female009': 'Brows C · full, feathered',
 'Female012': 'Brows D · thick, straight', 'Female013': 'Brows E · long, thin', 'Female014': 'Brows F · thick, angled tail',
 'Female016': 'Brows G · bold, angled', 'Female017': 'Brows H · faint', 'Female019': 'Brows I · rounded',
 'Female020': 'Brows J · thin, straight', 'Female023': 'Brows K · peaked', 'Female028': 'Brows L · soft, straight',
 'Male001': 'Brows A · straight', 'Male003': 'Brows B · thin, straight', 'Male005': 'Brows C · bushy, arched',
 'Male006': 'Brows D · bushy', 'Male007': 'Brows E · thick, flat', 'Male012': 'Brows F · thick, soft arch',
 'Male013': 'Brows G · short, feathered', 'Male014': 'Brows H · bold, straight', 'Male018': 'Brows I · feathered',
 'Male020': 'Brows J · angled', 'Male022': 'Brows K · soft, straight'}
HAIR = {
 'Female001': 'Side-swept pixie', 'Female002': 'Long curls', 'Female003': 'Pixie, long fringe', 'Female004': 'Braided updo',
 'Female005': 'Pulled-back bun', 'Female006': 'Long, side part', 'Female007': 'High bun, loose strands', 'Female008': 'Bob with fringe',
 'Female009': 'Short crop', 'Female010': 'Bob with fringe', 'Female011': 'Long, shaved side', 'Female012': 'Crown braids',
 'Female013': 'Twin buns', 'Female014': 'High bun, loose strands', 'Female015': 'Short pixie', 'Female016': 'Sleek high bun',
 'Female017': 'Long layers', 'Female018': 'Pulled-back bun', 'Female019': 'Long straight', 'Female020': 'Twin buns',
 'Female021': 'Layered, side-swept', 'Female022': 'Short afro', 'Female023': 'Long bob', 'Female024': 'Bob with fringe',
 'Female025': 'Afro', 'Female026': 'Voluminous waves', 'Female027': 'Long wavy', 'Female028': 'Pulled-back bun', 'Female029': 'High ponytail',
 'Male001': 'Tousled', 'Male002': 'Curly', 'Male003': 'Long side fringe', 'Male004': 'Curly', 'Male005': 'Short quiff',
 'Male006': 'Short crop, high hairline', 'Male007': 'Balding', 'Male008': 'Short side part', 'Male009': 'Curly', 'Male010': 'Slicked undercut',
 'Male011': 'Short crop', 'Male012': 'Messy fringe', 'Male013': 'Short crop', 'Male014': 'Textured crop', 'Male015': 'Slicked back',
 'Male016': 'Full top', 'Male017': 'Side-swept quiff', 'Male018': 'Close crop, receding', 'Male019': 'Side part, short sides',
 'Male020': 'Short crop', 'Male021': 'Close crop, parted', 'Male023': 'Shaved head', 'Male022': 'Short classic', 'Male024': 'Short classic'}
# same hair mesh as another entry (checked vertex for vertex): only the colour differs, and colour is its own setting
SAME_HAIR = [['Female005', 'Female018', 'Female028'], ['Female007', 'Female014'], ['Female008', 'Female010', 'Female024'], ['Female013', 'Female020'],
             ['Male002', 'Male004', 'Male009'], ['Male006', 'Male011', 'Male013', 'Male020'], ['Male022', 'Male024']]
HIDDEN_HAIR = ['Female007', 'Female010', 'Female018', 'Female020', 'Female024', 'Female028', 'Male004', 'Male009', 'Male011', 'Male020', 'Male024']
# Stubble and Light stubble look like a stain more than a beard (Elie, 4 Dec 2026): hidden for now, still load
HIDDEN_BEARDS = ['Male002', 'Male005']
BEARDS = {
 'Male002': 'Stubble', 'Male005': 'Light stubble', 'Male006': 'Full beard', 'Male007': 'Jawline shadow', 'Male008': 'Bushy beard',
 'Male010': 'Boxed beard', 'Male011': 'Short beard', 'Male012': 'Moustache', 'Male015': 'Light goatee', 'Male016': 'Chinstrap',
 'Male019': 'Thin goatee', 'Male020': 'Circle beard', 'Male022': 'Short full beard', 'Male023': 'Trimmed beard', 'Male024': 'Pointed beard'}
GLASSES = {
 'Female004': 'Half-rim, black', 'Female005': 'Octagonal metal', 'Female008': 'Cat-eye, white', 'Female009': 'Half-rim, red',
 'Female016': 'Rectangular, black', 'Female024': 'Round, black', 'Female026': 'Rimless', 'Male008': 'Round wire, gold', 'Male016': 'Half-rim, slim'}
# Presets (Elie, 4 Dec 2026): grouped by clothes, Healthcare / Business / Everyday clothes (age is free, so no age
# groups); named "Woman 013 · <hair colour> <hairstyle>" (+ " · <outfit>" outside Healthcare). The library number stays
# in the name so the team can match it to Female013_Scrub. The internal avatar name stays the option's value and text.
GROUP_BY_OUTFIT = {'Scrub': 'Healthcare', 'Shirt': 'Business', 'Suit': 'Business'}
ORDER = ['Healthcare', 'Business', 'Everyday clothes']
OUTFIT = {'Coat-puffer': 'puffer coat', 'Coat-long': 'long coat', 'Hoodie': 'hoodie', 'Hoodie-large': 'hoodie', 'Pullover': 'pullover',
          'Pullover-large': 'pullover', 'Sweatshirt': 'sweatshirt', 'Teddy': 'teddy jacket', 'Tee-shirt': 'tee-shirt', 'Shirt': 'shirt',
          'Suit': 'suit', 'Scrub': 'white coat'}
SPECIAL_HAIR = {'Male021': 'Male001', 'Male023': None}  # Male021: hat dropped, starts Tousled; Male023: shaved (painted)
# hair colour checked on renders of the real avatars (the master sheet's haircol is wrong for these); the Lab's own
# starting colour (manifest params.hair) still wins where it is set
SEEN_COLOUR = {'Female015_Scrub': 'auburn', 'Male014_Scrub': 'black', 'Male015_Scrub': 'blonde', 'Female023_Shirt': 'black',
  'Female027_Shirt': 'copper', 'Female017_Shirt': 'copper', 'Female028_Shirt': 'dark auburn', 'Male019_Shirt': 'brown', 'Male020_Suit': 'black', 'Male001_Hoodie': 'brown',
  'Male003_Hoodie-large': 'brown', 'Female004_Teddy': 'brown', 'Male004_Teddy': 'chestnut', 'Male012_Pullover': 'black', 'Male021_Pullover': '',
  'Male010_Sweatshirt': 'black', 'Male009_Tee-shirt': 'ginger', 'Male011_Tee-shirt': 'brown', 'Female009_Shirt': 'dark brown', 'Female024_Shirt': 'blonde'}
rows = json.load(open(os.path.join(HERE, 'presets_raw.json')))
presets = {}
for r in rows:
    aid = r['id'].split('_')[0]
    sex = 'Man' if aid.startswith('Male') else 'Woman'
    hs = SPECIAL_HAIR.get(aid, aid) if aid in SPECIAL_HAIR else aid
    style = HAIR.get(hs) if hs else 'shaved head'
    col = (r['col'] or '').strip().lower()
    if r['id'] in SEEN_COLOUR and not r['params'].get('hair'):
        col = SEEN_COLOUR[r['id']]
    hair = (col + ' ' + style.lower()).strip() if style != 'shaved head' else 'shaved head'
    grp = GROUP_BY_OUTFIT.get(r['outfit'], 'Everyday clothes')
    name = f"{sex} {aid[-3:]} · {hair}"
    if grp != 'Healthcare':
        name += ' · ' + OUTFIT[r['outfit']]
    presets[r['id']] = {'name': name, 'group': grp, 'outfit': OUTFIT[r['outfit']]}  # outfit: the Outfit tab's preset tile
# uniqueness: add the size (master sheet corpulence) where two presets would read the same
seen = {}
for k, v in presets.items(): seen.setdefault((v['group'], v['name']), []).append(k)
for (g, n), ks in seen.items():
    if len(ks) > 1:
        print('DUPLICATE NAME', n, ks)
        for i, k in enumerate(ks[1:], 2): presets[k]['name'] += f' ({i})'
data = {'presets': presets, 'presetGroups': ORDER, 'faces': FACES, 'brows': BROWS, 'hair': HAIR, 'beards': BEARDS, 'glasses': GLASSES,
        'hidden': {'hair': HIDDEN_HAIR, 'beards': HIDDEN_BEARDS}, 'sameShape': {'hair': SAME_HAIR}}
js = '''// Client-facing names (4 Dec 2026). Keys are the internal ids (source avatars, kit ids): recipes, the master sheet and
// every script keep using those. Edit names here only; "hidden" ids are left out of the pickers (same shape as another
// entry) but still load. Presets: the picker shows name and group; the option text stays the internal avatar name.
window.__LAB_LABELS = ''' + json.dumps(data, indent=1, ensure_ascii=False) + ''';

// Decorate the avatar list: client name, role group, groups in a fixed order, women then men, then by name.
(function () {
  const M = window.__LAB_MANIFEST, L = window.__LAB_LABELS;
  if (!M || !M.avatars) return;
  for (const a of M.avatars) {
    const p = L.presets[a.label];
    if (p) { a.display = p.name; a.group = p.group; }
  }
  const rank = (a) => { const i = L.presetGroups.indexOf(a.group); return i < 0 ? 99 : i; };
  M.avatars.sort((a, b) => rank(a) - rank(b) || (a.flags && a.flags.male ? 1 : 0) - (b.flags && b.flags.male ? 1 : 0) || (a.display || a.label).localeCompare(b.display || b.label));
})();
'''
open(os.path.join(HERE, '..', 'site', 'data', 'labels.js'), 'w').write(js)
for g in ORDER:
    print('==', g)
    for k, v in presets.items():
        if v['group'] == g: print('  ', k.ljust(24), v['name'])
