# Live Lab overrides

The live Lab (slug 08f31908-a7bc-458e-bb0a-d64eeb266f82, public) = every file of `site/` except:
- `data/manifest.js` → `live/manifest.js` here (the live avatars' own blob URLs; same 53 avatars, order and params as staging; its note has no "FACES TEST COPY" line).
- `index.html` → same file with `<title>Wonda Avatar Lab</title>` and without the orange "Staging" badge in the top bar (`live/index.html` = the version published on 7 Dec; rebuild it from `site/index.html` whenever that changes).

Publish (patch): `publish_files` with `shared_live: "public"`, `artifact_title: "Wonda Avatar Lab"`.
Check `live/manifest.js` parses as JS before publishing (e.g. `node -e "global.window={};eval(require('fs').readFileSync('live/manifest.js','utf8'))"`):
on 4 Dec an unescaped quote in the note broke the live Lab for ~20 s.
