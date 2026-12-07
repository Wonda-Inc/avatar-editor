# Wonda Avatar Lab

Browser tool to build Wonda NPC avatars from the Ready Player Me library: pick a preset, change age, skin, body size, face, hair, beard, glasses and outfit, preview it with the Wonda platform's animations, then export a `.glb` for the Wonda platform.

- Live Lab (public): https://claude.ai/artifact/276g59LfHVm9MHPZWPxznu
- Staging Lab (private test copy): https://claude.ai/artifact/GAgeTfSEjkRmbYHpg8WQXN

The Lab is a static site (ES modules, three.js r187, no build step) published as a claude.ai artifact. `site/` is the whole site.

## What the export contains
`Export > Download GLB` saves `wonda-avatar-<avatar>.zip` with:
- `<avatar>_female.glb` or `<avatar>_male.glb`: the avatar in rest pose, with the chosen shape, proportions, colours and outfit baked in, and the recipe in `asset.extras.wonda_avatar`.
- `thumbnail.png`: 800×800, transparent background, upright in the platform's Neutral pose, looking straight ahead, framed and lit like the platform's own thumbnails.

The zip is the same wherever the Lab runs: saved through claude.ai's downloads feature in the artifact, and as an ordinary browser download anywhere else (GitHub Pages, a local copy).

`Export > Copy recipe` copies the same recipe as JSON. Animations are not exported: they are set in the platform.

## Folders
| Folder | What it holds |
| --- | --- |
| `site/` | The Lab, as published on staging. `index.html`, `js/` (modules), `data/` (avatar list, names, thumbnails index, animation menu), `kits/` (outfits, hair, beards, glasses, faces), `clips/wonda/` (platform animations), `thumbs/` (picker thumbnails), `avatars/`, `hair/`, `beards/`, `vendor/three-r187.js`. `FILES.sha256` lists every file. |
| `live/` | What differs on the live Lab: `manifest.js` (the live artifact's own avatar file URLs) and `index.html` (no "Staging" badge). See `live/README.md` for how to publish. |
| `test/` | Headless test harness (Playwright + swiftshader) and one test per feature. |
| `names-review/` | Client-facing names: `make_labels.py` builds `site/data/labels.js`; contact sheets and `NAMES.md`. |
| `thumbs/` | Tools that render the picker thumbnails and pack them into sprite sheets. |
| `pipeline/outfit_kits/` | Outfit kit builder (`build_outfit_kit.py`, RPM masters at Thin/Medium/Large → `site/kits/<id>_<sex>.json`) and `sources.json` (which client avatars each kit is built from). |
| `anims/` | `extract_wonda_clips.py`: extracts the platform animations from the reference atlas avatars into `site/clips/wonda/`. |
| `docs/CHANGELOG.md` | What changed, step by step, with the reasons and the artifact versions. |

## Run it locally
```bash
cd site && python3 -m http.server 8000   # then open http://localhost:8000
```
Outside claude.ai, the avatars listed in `data/manifest.js` as `/_blob/...` do not load (they are the artifact's own files); the test harness maps them to local avatar files.

## Tests
```bash
pip install playwright && playwright install chromium
cd test
LABROOT=../site OUT=/tmp/lab-full python3 t_full.py             # smoke test, ~3 min
LABROOT=../site OUT=/tmp/lab-shell python3 t_shell.py           # layout and editor
LABROOT=../site MDIR=<folder of real avatar files> OUT=/tmp/zip python3 t_export_zip.py Female009_Shirt Male013_Scrub
LABROOT=../site MDIR=<folder of real avatar files> OUT=/tmp/dl python3 t_export_download.py Female009_Shirt   # same export outside claude.ai
```
- The harness serves two stand-in bodies (Female010 / Male009) for every preset. Anything that depends on the preset's own meshes (glasses, outfit, hair colour, beard, export, thumbnail) needs real avatar files: set `MDIR` to a folder of `<Avatar_Label>.json` files (`{"gz": base64 gzipped GLB}`) made from the separate-mesh masters; `test/blobmap.json` maps avatar labels to the staging artifact's file ids.
- Expected 404s in `t_full.py`: probes for optional hair and beard layer files.

## GitHub Pages
https://wonda-inc.github.io/avatar-editor/ is deployed by `.github/workflows/pages.yml` on every push to `main` (repo Settings > Pages > Source: "GitHub Actions"). It publishes `site/` with two files swapped:
- `data/manifest.js` → `pages/manifest.js`: the same presets as the live Lab, loaded from their "path (master GLB)" links on Wonda's content server. Rebuild it with `python3 pages/make_manifest.py <export of the master sheet's first tab>` when presets change.
- `index.html` → `live/index.html` (no "Staging" badge).

## Publishing
- Staging first, live only with a go from the product owner (Elie).
- Live = every file of `site/`, except `data/manifest.js` → `live/manifest.js` and `index.html` → `live/index.html`. Parse `live/manifest.js` as JavaScript before publishing (a stray quote broke the live Lab once). Details in `live/README.md`.

## Related
- Project docs in the claude.ai project "New Wonda AI Characters": `claude/avatar-lab-editor-build-plan.md` (plan, status, handoff), `claude/avatar-lab-names.md` (names).
- Blender pipeline and the older Lab source live elsewhere (`customAvatars/lab-src`, `scripts`); do not mix them with this folder.
