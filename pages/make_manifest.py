"""Build pages/manifest.js (avatar list of the GitHub Pages Lab) from live/manifest.js and the master sheet.

Every avatar that the claude.ai Lab loads from its own artifact files (/_blob/...) gets its
"path (master GLB)" link instead (Wonda's content server allows cross-site loading). Avatars are matched by
their library number (Female026, Male024...), since a few sheet names differ from the Lab's labels
(Female026_Sweatshirt in the sheet = Female026_Tee-shirt in the Lab).

Usage: python3 pages/make_manifest.py <sheet export>
  <sheet export>: the first tab ("Default NPCs - Jan 2026 update") of "Wonda NPC Avatars panel Master (Jan 2026)"
  as CSV, or a multi-tab text export starting with "## Sheet name: ..." lines.
"""
import csv, io, json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = open(sys.argv[1], encoding='utf-8').read()
if raw.startswith('## Sheet name:'):
    raw = raw.split('## Sheet name: ')[1].split('\n', 1)[1]
urls = {}
for r in csv.DictReader(io.StringIO(raw)):
    name = (r.get('name') or '').strip() or (r.get('media_name') or '').strip()
    url = (r.get('path (master GLB)') or '').strip()
    m = re.match(r'(Female|Male)\d{3}', name)
    if m and url.startswith('http'):
        urls[m.group(0)] = url

head, body = open(os.path.join(ROOT, 'live', 'manifest.js'), encoding='utf-8').read().split('window.__LAB_MANIFEST =', 1)
man = json.loads(body.strip().rstrip(';'))
missing = []
for a in man['avatars']:
    if a['url'].startswith('/_blob/'):
        key = re.match(r'(Female|Male)\d{3}', a['label']).group(0)
        if key in urls:
            a['url'] = urls[key]
        else:
            missing.append(a['label'])
if missing:
    sys.exit('no master GLB in the sheet for: ' + ', '.join(missing))
hdr = ('// Avatar list for the GitHub Pages Lab (https://wonda-inc.github.io/avatar-editor/).\n'
       '// Same presets, groups and default settings as the live claude.ai Lab (live/manifest.js); avatars that live\n'
       '// there as artifact files (/_blob/...) point here to their "path (master GLB)" on Wonda\'s content server\n'
       '// (master sheet "Wonda NPC Avatars panel Master (Jan 2026)", first tab). Rebuild with pages/make_manifest.py.\n')
open(os.path.join(ROOT, 'pages', 'manifest.js'), 'w', encoding='utf-8').write(
    hdr + 'window.__LAB_MANIFEST = ' + json.dumps(man, indent=1, ensure_ascii=False) + ';\n')
print('pages/manifest.js:', len(man['avatars']), 'avatars')
