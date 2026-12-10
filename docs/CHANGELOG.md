# Avatar Lab staging (4 Dec 2026, layout shell)

Complete source of the **staging Lab**: the claude.ai artifact "Wonda Avatar Lab — faces test".
Start any work on the new editor layout from here, not from `lab-src/` (see "Differences from lab-src").

- Staging artifact: https://claude.ai/artifact/GAgeTfSEjkRmbYHpg8WQXN
  slug `7ad334da-6237-49c1-9b93-c65007ac7335`, version **1796384041-a02a** (layout shell, names, 4 Dec fixes, step 2: presets show their parts, step 3: tile pickers, step 4: greyed options), private to Elie (read "owner").
- Live Lab: https://claude.ai/artifact/276g59LfHVm9MHPZWPxznu
  slug `08f31908-a7bc-458e-bb0a-d64eeb266f82`, version 1796306127-a34b, **public** (anyone with the link).
  Do not publish to it without Elie's go; when you do, every call needs `shared_live: "public"` and `artifact_title: "Wonda Avatar Lab"`.
- Plan: project doc `claude/avatar-lab-editor-build-plan.md`. Layout decisions: `claude/avatar-lab-editor-ui-decisions.md`. Faces: `claude/face-split-study.md`.

## Contents
- `site/`: every file of the staging artifact, 231 files, byte-identical to version 1796384041-a02a (`FILES.sha256`; check with `cd site && shasum -a 256 -c ../FILES.sha256`).
  - `index.html` (layout v2: top bar, 5 tabs, preview + animation bar), `js/` (ES modules, no build step; `js/editor.js` = tabs, camera follow, summary chips, Undo/Redo, Export menu), `data/manifest.js` (avatar list; blob URLs point to the staging artifact's own assets), `vendor/three-r187.js` (three.js r187 bundle).
  - `kits/`: outfit kits (gown, scrubs, nurse), hair, beard and glasses kits, `kits/faces/` (faces, brows, lipsticks: built by `customAvatars/faces/lab_kit.py`).
  - `avatars/` (local test avatars used by the harness), `clips/` (animations), `beards/`, `hair/` (bald textures, hair maps and layers).
- `test/harness.py`: headless test harness (Playwright + swiftshader). Serves `site/` on localhost and answers every `/_blob/` avatar request with a local file (women → `avatars/Female010_Tee-shirt.json`, men → `avatars/Male009_Tee-shirt.json`), so the *face, brows, lips, hair* logic of the picked avatar runs but its body is always one of those two. Logs console errors, page errors and HTTP ≥ 400.
  - `run(steps, outdir)`: steps are `(name, js_to_run, wait_ms, probe_js)`; a screenshot per step. `pick('Female016')` selects an avatar.
  - `test/t_full.py`: smoke test (cycles every hairstyle, glasses and beard style). Expected 404s: `hair/layers/Female001.png`, `Female010.png`, `beards/layers/Male012.png` (missing layers are probed, then the Lab falls back to the mask).
  - `test/t_shell.py`: layout-shell sweep (every tab, camera follow and manual override, controls inside tabs, Undo/Redo incl. an outfit rebuild, Export menu, Copy recipe, men/children rules). Prints one JSON probe per step.
  - `OUT=/path` sets the screenshot folder of `t_full.py` and `t_shell.py`.
  - `test/t_step4.py` (greyed options and reasons, Person-wins fallback, Undo), `test/t_toast.py` (fallback notice, pregnancy greys Doctor/Nurse), `test/t_haircol.py` (hair colour kept on swaps; real avatar files via `MDIR`).
  - `test/t_tiles.py`: tile pickers (tiles per picker, preset search, tile clicks, pressed state after Undo, preset tile).
  - `test/t_step2.py`: presets name their parts (first entry of each picker, outfit tile, chips) on **real avatar files**: set `MDIR` to a folder of `<Avatar_Label>.json` files ({"gz": base64 gzipped GLB}) made from the separate-mesh masters (`master` URLs in `scripts/rpm_library.json`; the single-mesh `glb` files have no glasses/hair meshes). Uses `test/blobmap.json` (avatar label -> staging blob id).
  - `test/t_fixes.py`: 4 Dec fixes (preset groups, Auburn/Copper swatches, Dilated pupils chip, pregnancy by age stage incl. teen side view).
  - `test/t_labels.py`: names check (preset groups and names, every picker's names, export keeps internal ids).
  - `test/example_lipsticks_test.py`: example with face view, lip swatches and skin swatches.
  - Set `LABROOT=/path/to/site` (default `/home/claude/lab`). Keep each run under ~3 min (tool timeout).

## Working from a cloud session
1. Stage the folder into the container: tar it on the device (`device_bash`: `cd ~/mnt/customAvatars && tar czf lab-staging.tgz lab-staging`), `device_stage_files`, untar.
2. Playwright and Chromium are preinstalled in the cloud container (`/opt/pw-browsers`); otherwise `pip install playwright && playwright install chromium`.
3. Run `LABROOT=$PWD/site python3 test/t_full.py`.
4. Publish changed files only: `publish_files` on the staging slug, `mode: "patch"`, `base_version` = current version (check with `get_artifact` first), paths relative to `site/` as `as`.
5. Bring the changed files back to `customAvatars/lab-staging/site/` (`device_commit_files`) so this folder stays the source of truth.

## Differences from lab-src (do not mix)
- `js/body.js` here (sha 4ec1fe60…) is the live Lab's; `lab-src/src/js/body.js` (a52cb312…) is older.
- `vendor/three-r187.js` here (ee6dfca4…) is the live bundle; a local esbuild rebuild gives a different hash.
- `js/faces.js` (new) and the faces changes in `avatar.js`, `personaliser.js`, `hair.js`, `textures.js`, `state.js`, `ui.js`, `index.html` exist only here (also mirrored in `customAvatars/faces/lab-copy/`).
- `data/manifest.js` points to the staging artifact's assets, not the live Lab's.

## Layout shell (step 1 of `claude/avatar-lab-editor-build-plan.md`)
- Controls were moved, not rewritten: every id and data-* attribute of the faces-test index.html is still there, so `ui.js` handlers are unchanged. Tabs: Presets (source avatar + sex filter) · Person (age, skin, size, pregnancy, Advanced) · Face (shape, fullness, brows, lips, eyes, pupils, condition, freckles, glasses, Expressions) · Hair (style, colour, beard) · Outfit (text tiles).
- `editor.js` only drives existing controls/functions. Undo/Redo snapshots `{sex filter, avatar, state.settings}` after each user change in the panel; restoring rebuilds the avatar when the avatar or outfit / hairstyle / beard style / glasses / face shape differ, otherwise redraws in place (age, colours, size, details, brows, lips, eyes).
- `export.js`: the recipe object moved into `recipeObject()` (same keys, same order); Copy recipe copies `{wonda_avatar: recipeObject()}`.
- Summary chips: small and muted on desktop, hidden under 860 px. Last tab remembered in localStorage.
- Not in step 1: Randomise, tile thumbnails, greyed options with reasons (children still hide Doctor/Nurse).

## Client-facing names (4 Dec 2026)
- `site/data/labels.js` holds every display name, keyed by internal id (presets, faces, brows, hairstyles, beards, glasses), plus hairstyles hidden as same-mesh copies. Ids, recipes and export are unchanged; only the pickers show names. Presets: the option's `label` shows the name, its text stays the internal avatar name (all code keeps using it).
- Rebuild it with `names-review/make_labels.py` (edit the name tables there, run it, it writes `site/data/labels.js`). `names-review/NAMES.md` lists every name with its id; the `.jpg` contact sheets are the renders the names were chosen from.
- Code: `util.js` `displayName()` / `hiddenOption()` / `sameShape()`, used by the pickers in `hair.js` and `faces.js`; `ui.js` `fillSelect` sets `option.label`; `editor.js` shows the library id in the Presets tab.
- Preset groups (Elie, 4 Dec): Healthcare (scrubs), Business (shirt, suit), Everyday clothes (the rest); names keep the library number ("Man 024 · …"). The list is sorted by group then number, so the Lab opens on Female013_Scrub.

## 4 Dec fixes
- Hair colours: new **Auburn** #75343a (Female015's hair); the former "Auburn" #97441c (Female017/027's hair) is now **Copper**.
- Pupils row removed (Pinpoint dropped); **Dilated pupils** is a Condition chip (toggles settings.pup between "dil" and ""; old recipes with "pin" still render).
- Pregnancy for women at **Teen, Adult, Mid-life** (`PREGNANCY_STAGES` in state.js); none for Child and Elderly, nor with Doctor/Nurse. Switching to a stage without it resets pregnancy to 0.

## Step 2: presets show their parts (4 Dec 2026)
- No more "Own …": each picker's first entry names what the preset has, with " (preset)": face ("Face B · strong jaw (preset)", or "Face 013 (preset)" for the 40 faces not in the faces kit), brows (its shape group's name), hairstyle, beard, glasses ("No glasses (preset)" when none). Colour swatches: "Preset skin/hair/eye colour", "Preset lips". Beard row: Preset / None. Outfit tab: the first tile names the preset's clothes ("Teddy jacket · From the preset", from `presets[...].outfit` in labels.js).
- Values unchanged: the first entry is still "" (= the preset's own), so recipes and export are as before.
- Summary chips follow the pickers (refreshed when a picker refills after a load) and include the preset's own glasses and beard; "(preset)" is dropped in the chips.
- `util.js` `fromPreset()`; `hair.js` / `faces.js` first entries; `editor.js` outfit tile + chips. Not done (by design, see the build plan): presets as explicit recipes (outfits still come with the preset's body until the outfit split; 40 faces not in the kit), curated Wonda presets (parked by Elie).

## Step 3: tile pickers with thumbnails (4 Dec 2026)
- `js/tiles.js` draws presets, faces, brows, glasses, hairstyles and beards as thumbnail grids, plus pictures on the four outfit tiles. The `<select>`s stay in the page (hidden) as the source of truth: a tile sets the select's value and fires `change`, so ui.js handlers, Undo/Redo, the "(preset)" entries and the hidden duplicates all work as before. Grids rebuild when a select's options change; pressed state follows the select (`sync()`, also called from the summary refresh).
- Presets: grouped tiles (Healthcare / Business / Everyday clothes) + a search box (name, hair, outfit, number) next to the sex filter.
- The "(preset)" entry shows the catalogue item the preset's own one is (`data-thumb` set in hair.js / faces.js); without one (40 faces not in the kit, Male023's shaved head) the preset's head shot.
- A preset whose own face or brows are in the kit no longer lists them a second time.
- Thumbnails: `thumbs/` (tools, raw renders, README). 12 WebP sheets, 776 KB. No thumbnails file = the plain pickers come back.

## 4 Dec afternoon: hair colour on swaps, stubbles, step 4
- **Hair colour kept on swaps** (editor.js "hair colour kept across swaps"): with hair colour on "Preset", picking a hairstyle, beard or brows first pins the preset's own hair colour (`state.perso.hairMean`, captured when the preset's own hair is on) into settings.hair, so the borrowed item takes it. "Preset hair colour" after a swap = that colour. One Undo step restores both. Brows then follow that colour exactly (as with any swatch).
- **Stubbles hidden**: Stubble (Male002) and Light stubble (Male005) in `labels.js` hidden.beards (still load in old recipes, still shown as a preset's own beard).
- **Step 4, greyed options with reasons** (state.js `outfitReason()` / `pregnancyReason()`, ui.js `syncControls`, util.js `setWhy()`): Doctor/Nurse "Adults only" (Child, Teen) or "Not during pregnancy"; pregnancy "Not for children" / "Not at the Elderly stage" / "Not with the Doctor or Nurse outfit" (hidden for men); body size "Comes with the Patient, Doctor and Nurse outfits…"; beard tiles "Adults only" for boys (hidden for women). **Person wins**: choosing Child/Teen in Doctor/Nurse puts the preset's outfit back with a notice ("The nurse outfit is for adults: back to the preset's outfit. Undo to go back."); Undo restores both. Pregnancy vs Doctor/Nurse is greyed both ways (no automatic change).
- Male child in the gown: not reproduced headless (14 male presets, both orders, all sizes, animated, loaded straight as child + gown). Waiting for Elie's screenshot and steps.

## 4 Dec, 15:00: male gown "corset" on children (staging 1796392538-d704)
- Elie: the male child in the gown looked like he wore a corset (pinched waist, chest bulge); not on teens, girls or regular outfits.
- Cause: `kits/gown_male.json` carried a `wondaChild` morph on Wolf3D_Outfit_Top that widened the chest by up to 5 cm (14% wider, 23% deeper at chest height) and left the waist alone. `deformKid` applies it at full strength for Child (k = 1) and 0.4 for Teen, so the gown bulged at the chest and looked pinched below. The female kit's `wondaChild` is close to zero, hence girls were fine. Missed earlier because the first check looked at "does it load", not at the silhouette.
- Fix (data, not code): that morph's values zeroed in `kits/gown_male.json` (the target is kept, so code and export structure are unchanged). Male child and teen gowns now hang straight like the girls'. Checked on Male009, Male001, Male012, Male022 at Thin/Medium/Large, front, side and walking: no body poking through. Female kit untouched.
- Test: `test/t_gownkid.py` (real avatar files via MDIR).

## 4 Dec, 15:30: gown fix live + narrower noses for children (staging 1796393457-82a3)
- The male gown fix (`kits/gown_male.json`) is also on the live Lab (Elie's go, live version 1796392846-f228; only that file changed, live hash was identical to staging's old file).
- Elie: children's noses (boys most) look too wide from the front; the side was already reduced. `kidOffset` in `js/body.js` now pulls the nose wings and lower nose towards the midline (x only, so the side view is unchanged): weight = Gaussian around the nose tip height (P.ny − 6 mm, σ 2 cm) × |x| < 1.6–3.4 cm × front of the face (z > tip − 4.5/2.5 cm). Strength `NW` × stage k: boys 0.32, girls 0.18, so Child (k = 1) up to −32% / −18% width at the wings, Teen (k = 0.4) about −13% / −7%; adults, mid-life and elderly unchanged (k = 0). `P.male` added to the landmarks. Tuning hook: `window.__noseW` overrides NW (for tests).
- Test: `test/t_nose.py` (real avatar files).
- 15:20 (staging 1796394034-97f8), Elie: "Too strong for boys, teens and females seem ok". Boys' Child now 20% (was 32%); boys' Teen (13%) and girls (18% / 7%) unchanged, checked pixel-identical. `window.__noseW` now overrides the amount per unit of stage k.

## 4 Dec, 16:00: one beard picker + the platform's animations (staging 1796395875-6862)
- **Beard (Elie):** the Preset/None buttons are gone; "No beard" is a tile in the Beard picker (offered when the preset has a beard). `""` = preset's beard, `"none"` = no beard (no rebuild unless another beard was on), an id = that beard (rebuild). Recipe unchanged (`beard: "none"` / `beardStyle`). Undo keeps the picker in sync (editor.js restore). Code: hair.js `fillBeardSelect`, ui.js `#beardstyle` handler, index.html row `row-beard` removed. Test: `test/t_beard.py`; `t_shell.py` updated.
- **Animations (Elie):** the preview menu now plays the Wonda platform's own clips, extracted from `customAvatars/reference/glb_{feminine,masculine}_atlas_textured.glb` by `anims/extract_wonda_clips.py` into `site/clips/wonda/{F,M}/<Name>.json` (three.js clip JSON, 5.5 MB for 22 clips). Menu = `data/animations.js` (kept out of `data/manifest.js`, whose avatar URLs differ between live and staging): Neutral, Neutral talking (Neutral body + Mouth_talking_loop together), Default movements, Happy, Angry, Fear, Thinking (loop and one-shot). `{sex}` picks F or M for the current avatar.
  - Playback (animation.js): same RPM skeleton, so rotations play as they are, fingers included; hip height rescaled per avatar (children, elderly); face blendshape tracks bound to every mesh with that blendshape. While a clip drives a blendshape (or the eyes), the idle face leaves it alone (face-idle.js `skip` / `skipEyes`); stopping a clip zeroes its blendshapes and re-applies the face sliders.
  - Old Mixamo clips (`clips/*.json`) removed from the artifact; on Elie's machine they sit in `_to_delete/old_clips/`.
  - Known (Elie): arms cross through the body in Thinking; a platform issue, left as is.
  - Test: `test/t_anims.py` (every menu entry, woman + man, real files). Checked child in the Large gown, elderly, gown Large: feet on the floor, no errors.

## 4 Dec, 16:05: live
- Elie's go: staging published onto the live Lab, version 1796396698-8a1e (246 files, old Mixamo clips removed). Live differs from `site/` only by `data/manifest.js` and the title/badge in `index.html`: see `live/README.md`.
- Incident: the first live publish (1796396631-32c5) had unescaped quotes in the manifest note, so the page did not load; fixed 20 s later (1796396698-8a1e). Always parse `live/manifest.js` before publishing.
- Checked on the live file set (live manifest, real avatar files): `t_full` (no errors), `t_anims`, `t_beard`, `t_shell`; served `index.html`, `data/manifest.js`, `data/animations.js` hashes match the local copies.

## 4 Dec, 17:45: export for Wonda import (staging 1796402694-0bc8)
- Elie: the .glb in the export zip is now named `<avatar>_female.glb` / `<avatar>_male.glb` (sex of the current avatar); the zip also holds `thumbnail.png`.
- `thumbnail.png` (js/thumbnail.js): 512×512, transparent background, bust (top of the head + room for hair, down to the chest), looking straight ahead. Rendered in a separate offscreen renderer from the exported .glb itself, so it matches the file (rest pose, neutral face, eyes forward, child/teen/elderly proportions, outfit). Framing scales with the avatar's head (HeadTop_End, Neck, Spine2 bones). If the thumbnail fails, the zip still has the .glb.
- `zipFiles()` in export.js writes multi-file zips (stored); `zipSingleFile()` kept as a wrapper.
- "Default movements" removed from the animation menu (a Wonda platform field, not an animation); its clips removed; `anims/extract_wonda_clips.py` skips it.
- Test: `test/t_export_zip.py` stubs the downloads capability, exports, unpacks the zip and saves the thumbnails (checked on 8 avatars incl. child, teen in the Large gown, elderly).

## 7 Dec: thumbnail like the platform's (staging 1796632248-c264)
- Elie sent 4 Wonda platform thumbnails (Blender "RenderAPI", 800×800 transparent PNG) as the reference. `thumbnail.png` now matches them:
  - 800×800, transparent; standing in the platform's Neutral pose (first frame of `clips/wonda/{F,M}/Neutral_loop.json`), arms 20% back towards rest so they sit a little away from the body; hips square to the camera; head turned back to its rest orientation, eyes at rest: looking straight ahead.
  - One fixed camera for adults like the platform (frame covers 1.03 m, top at 1.928 m, fov 24°): a man's hair top at ~9%, women lower, cut around the belt, so heights still read. Children and teens: same camera scaled by head height / 1.7 m.
  - Lights: soft warm-white front key, orange rim from the right, blue rim from the left, low hemisphere; AgX tone mapping, exposure 1.2.
- `renderBustThumbnail(glb, male, child)`; export.js passes sex and `isChildStage()`.
- Checked with `test/t_export_zip.py` side by side with the references (woman, man in a white coat, elderly woman, woman in a shirt, child).

## 7 Dec, 09:50: upright thumbnail, Neutral by default, live (staging 1796633241-1f98, live 1796633306-9ded)
- Elie: the women's thumbnails were slightly bent. Cause: the women's Neutral pose has a sideways hip sway; with the hips squared to the camera, the spine's sideways bend left the upper body leaning. Now Spine/Spine1/Spine2/Neck keep only their forward/back bend, and the arms are set symmetrically (upper arm 11° away from the body, a little forward, forearm bent slightly forward) instead of the clip's asymmetric arms; hands and fingers still come from the clip. Code: `poseNeutral()` / `poseArms()` in js/thumbnail.js.
- Neutral plays by default when the Lab opens (`window.__LAB_DEFAULT_ANIM` in data/animations.js) and after preset changes, until the user picks another animation (including "Rest pose"), which then sticks (ui.js `state.animChosen`). Test: `test/t_defanim.py`.
- Elie's go: published to live with the export changes (`_female`/`_male` .glb name, thumbnail.png, no "Default movements"). Served hashes of index.html, js/export.js, js/thumbnail.js, js/ui.js, data/animations.js, data/manifest.js match the local files.

## 7 Dec, 10:05: brighter thumbnail front (staging 1796634190-a2ca)
- Elie: thumbnails a bit too dark in front, the right side in particular. Front key 2.3 → 2.9, plus a warm-white front fill from the right of the image (1.3, at x 2.6). Lit pixels about 15% brighter overall, 20% on the right half; rims unchanged.
- Then (Elie: "let's do 25% brighter and publish"): key 3.7, fill 1.7, exposure 1.3; lit pixels +25% on average vs the 9:48 live version (dark clothes more, white coats less: AgX keeps highlights from clipping). Staging 1796634878-9539, live 1796634879-99e2.

## 7 Dec, 11:20: export zip outside claude.ai (staging 1796638719-59f6)
- Elie: first step towards hosting the Lab on a Wonda URL (GitHub Pages). Outside claude.ai (no downloads capability) the Export button used to download the bare .glb; it now builds the same zip (`<avatar>_female|_male.glb` + `thumbnail.png`) and downloads it as an ordinary browser download. Inside claude.ai nothing changes (checked: same zip, same sizes).
- Export hint text updated (thumbnail.png: 800×800, transparent background).
- Test: `test/t_export_download.py` (no claude.ai capability, catches the browser download and unpacks it).
- Live Lab not updated (the claude.ai path is unchanged there; only the hint text differs).
- Still needed for GitHub Pages: an avatar list pointing to the "path (master GLB)" links of the master sheet (Wonda's content server allows cross-site loading), and a deploy workflow.

## 7 Dec, 11:50: GitHub Pages
- Elie made the repo public and turned Pages on; the page showed the README because Pages served the repo root (the Lab is in `site/`).
- `.github/workflows/pages.yml` deploys `site/` with `pages/manifest.js` and `live/index.html` (needs Settings > Pages > Source: "GitHub Actions").
- `pages/manifest.js`, built by `pages/make_manifest.py` from `live/manifest.js` and the master sheet: the 44 presets stored as artifact files point to their "path (master GLB)" links (matched by library number; Female026 is "Female026_Sweatshirt" in the sheet); the 9 presets already in `site/avatars/` stay local. The 53 master files are byte-identical (MD5) to the avatar files used in every test so far.
- Checked locally under `/avatar-editor/` with the avatars fetched from Wonda's content server: presets load (incl. Female026, Male024), Neutral plays, the export downloads the zip (.glb + thumbnail.png); only the expected 404 probes for optional hair layers.

## 7 Dec, 14:00: sex in the export metadata, faster asset switches (local / repo only)
- Elie: the sex should be in the .glb metadata, not only in the `_female` / `_male` file-name suffix. The recipe (`asset.extras.wonda_avatar`, also Export > Copy recipe) now has `sex: "female" | "male"` right after `height_m`, from the preset's `flags.male` (all 53 presets checked in the three manifests). The file-name suffix stays and uses the same helper (`avatarSex()` in export.js). New field only, `recipe_version` unchanged. `test/t_export_zip.py` now prints the recipe's sex and checks it matches the suffix.
- Why hairstyle / outfit / beard / glasses / face-shape changes are slower than colours: colours repaint textures on the loaded model; the others rebuild the avatar from its file (`loadAvatar()`), plus a kit for outfits. Measured headless with rendering paused (container CPU; a Mac is faster): warm rebuild ~0.5-0.65 s vs ~0.1 s for a colour. Each rebuild re-decoded base64 + gunzip of the avatar and of the outfit kit (~20%), and on GitHub Pages refetched the master .glb from Wonda's server (`loadAsync`); the first switch of each kind also waited for its kit (hair kit 3.5 MB).
- Changes in js/avatar.js: (1) decoded .glb bytes cached per URL (LRU of 14; each parse gets a copy, since the Lab edits some attributes in place); remote/dropped .glb files go through the same cache (`fetchPlainGlb`, parsed with the URL's folder as base path). (2) 4 s after an avatar shows, the kits of its sex (hair, gown/scrubs/nurse, glasses, beards for men) are downloaded and decoded in idle time, once per sex; parsing stays lazy.
- Result (same harness, 2 runs averaged): warm switches -5 to -25% (about -20% typical), first hair switch -31%, first outfit switches -21/-22%; on Pages no network during rebuilds (checked: Male014_Scrub from content.spaces.wondavr.com, two hairstyle changes + nurse outfit: no requests besides background prefetch).
- Checks: t_full (only the expected optional-layer 404 probes), t_beard, t_haircol, t_export_zip (Female013_Scrub, Male009 in gown), Pages build locally. Same state reached directly vs after hair and outfit rebuilds: identical render except 22 px at the hair edge, same as with the old code (pre-existing).
- Not done (bigger): swapping hair / beard / glasses meshes on the live model without a rebuild (would bring these close to colour speed); remaining rebuild time is mostly the GLTF parse, setupModel (textures) and the first frame's GPU upload.
- Shared Labs (Pages, claude.ai) not updated: Pages updates when Elie pushes.

## 7 Dec, 17:00: T-shirt outfit kit (local / repo only)
- Elie: first non-medical outfit, chosen from the client NPC library analysis (project doc `claude/outfit-kit-candidates.md`): same garment on both sexes, real sizes, complete outfit (mix-and-match postponed, not needed for the beta).
- Kit `tshirt` = RPM `tshirt-01` (white) + `pants-casual-01` (black) + `tennis-casual-02` (blue). Same three assets at every size, taken from client avatars (`pipeline/outfit_kits/sources.json`). **All sizes real**, both sexes: Lab Thin / Medium / Large = RPM body shape 0 / 1 / 2 (Lab Large matches shape 2 on the Doctor kit's trouser depth; women's shape 3 is bigger than any Lab size). Checks: the presets that already wear this T-shirt are exactly the kit's Thin (Female003) and Medium (Female010) shapes.
- New builder `pipeline/outfit_kits/build_outfit_kit.py` (generalised from the Doctor builder): outfit meshes checked identical in topology across sizes; the visible body (RPM trims it under the clothes: 3,310 vs 3,334 vertices between shapes) is matched to the Medium body by UV; standard RPM body UVs, so `ownBodyMap: true` (the avatar's own skin texture on the arms). Kits: women 587 KB, men 944 KB.
- Lab: `OUTFIT_KITS.tshirt` (body.js); Outfit tile "T-shirt · White tee, black trousers, trainers" in `site/index.html` and `live/index.html`; Outfit tab hint no longer says "clinical". Allowed at every age stage and with pregnancy (not in `ADULT_ONLY_OUTFITS`). Thumbnails: `thumbs.py` (new `OUTFITS=` option) rendered only the T-shirt cell; `outfits_F/M.webp` repacked (cell 3 was free), other sheets untouched; `thumbs/raw.tgz` updated.
- Tests: new `test/t_tshirt.py` (both sexes, three sizes front/side, child/teen/elderly, pregnancy, recipe); `t_export_zip.py` now selects any outfit kit (`Female024_Shirt:tshirt:large`, `Male009_Tee-shirt:tshirt:child`): standard mesh names, recipe `outfit: tshirt`, sex, size, stage. t_full clean (only the expected optional-layer 404 probes). Pages build checked locally (Male014 from Wonda's server, Large, dark skin).
- Seen, left as is: the white tee shows the collar's inner band more than darker colours do, and the Large collar is visibly low-poly: both are RPM's own geometry (identical to the presets' T-shirt).
- Next if Elie agrees: colourways (T-shirt, Nurse): luminance tint of the kit texture at runtime; the T-shirt's UVs are shared by both sexes, so one tint serves both.
- Shared Labs not updated: Pages updates when Elie pushes.

## 7 Dec, 17:15: one claude.ai Lab (team staging) + T-shirt colours
- Elie: the claude.ai copy is now the **team staging** (shared with the Wonda organisation by Elie, renamed "Wonda Avatar Lab (staging)", slug 7ad334da…, version 1796660097-9715); clients use GitHub Pages. The former public claude.ai Lab (08f31908…, link 276g59Lf…) now only shows "The Avatar Lab has moved" with a link to the Pages URL (version 1796659453-bd19; its old files are still stored, unused). Notion: Claude Artifacts Registry row "Wonda Avatar Lab" points to staging, release flow written there. `site/index.html` title "Wonda Avatar Lab (staging)"; both index.html files carry a `claude:search` description. `live/manifest.js` is no longer used (`live/index.html` still is: it is the Pages page).
- **Outfit colourways** (first: T-shirt): `OUTFIT_COLOURS` in state.js (per kit: id, label, hex), `js/outfit-colour.js` tints the kit's top texture at runtime from its own shading (linear luminance relative to the fabric's 90th percentile, × the colour), cached per material and colour; no rebuild (~0.15 s the first time per colour in headless, then instant). Called from `applySettings()`, so rebuilds (hairstyle, size…), Undo/Redo and presets keep it. New setting `outfitColour` ("" = the kit's own colour), reset when the outfit changes; recorded in the recipe. Outfit tab: "Colour · <name>" swatch row under the outfit tiles, only for outfits with colourways; summary chip "T-shirt · navy". T-shirt colours: White (own), Navy #2e4268, Wine #7c2336, Heather grey #9b9fa6; tile subtitle "Tee in 4 colours, black trousers, trainers".
- Tests: `test/t_outfitcolour.py` (swatches, recolour, kept through a hairstyle rebuild, Undo/Redo, reset on outfit change, summary chip, recipe); `t_export_zip.py "Male009_Tee-shirt:tshirt:wine"`: the exported .glb carries the tinted texture (thumbnail chest is wine) and `outfitColour: wine`. t_full and t_tshirt clean.
- Nurse colourways: not yet (its navy is baked into the kit; it needs a neutral base texture from the builder, `customAvatars/lab-src/tools/nurse/build_nurse_kit.py`).

## 7 Dec, 17:30: preset group tabs, more colours, no internal note (staging 1796661026-91f5)
- Elie: **Presets tab**: group tabs All · Healthcare · Business · Everyday (built from the preset list's groups; one group shown = no group heading; typing in the search looks through every group and shows All). `js/tiles.js` (`buildGroupTabs`), `.preset-groups` in both index.html.
- **T-shirt colours**: Heather grey removed (too close to white); added Black #26272a and Dark green #1d3a3f (Woman 003's own T-shirt is a flat #183135; the tint maps the fabric's bright folds to the hex, so the average matches). Now White · Black · Navy · Dark green · Wine.
- **Nurse colours**: Navy (own) · Ceil blue #7aa6d6 · Green #3f7f6e · Wine #7a2a40, on the top and the trousers. `OUTFIT_COLOURS` entries now have `parts` (meshes to tint) and `keepNeutral` (low-saturation texels keep their colour: the white undershirt, zip pull, black seams; soft ramp on saturation 0.12–0.25). Tile subtitles: "Scrubs in 4 colours", "Tee in 5 colours, black trousers, trainers".
- **Internal text hidden**: the staging preset list's note started with "FACES TEST COPY…"; it now reads like the client version's. Badge tooltip: "Team staging copy of the Lab (clients use the GitHub Pages version)".
- Tests: `t_outfitcolour.py` (T-shirt green/black, Nurse ceil/green/wine, recipe), `t_export_zip.py "Female024_Shirt:nurse:ceil"`, t_full clean; renders checked (Nurse V-neck stays white in every colour).

## 7 Dec, 18:05: preset tabs, women/men icons, search, no long note (staging 1796663013-5e93)
- Elie: **the long note** ("All avatars from the Wonda NPC Avatars…") is no longer shown (`#note` removed from both index.html; ui.js only fills it if present). It carried the **CC BY 4.0 credit** for the gown's legs and socks, which must stay visible: it is now one small line in the Outfit tab ("Patient outfit: legs and socks based on … by anonim, CC BY 4.0").
- **Women / men filter**: three icon buttons All · ♀ · ♂ (inline SVG, titles/aria-labels "Women", "Men") next to the search box; the `#sex` select stays as the hidden source of truth (Undo/Redo, editor.js), `syncSexButtons()` in `syncControls`.
- **Group tabs** are now real tabs (`role="tablist"`, underline style, grid as `tabpanel`, arrow keys move between tabs), not segmented buttons.
- **Search with metadata**: each preset is found by its name, library id, group, outfit word, role words per outfit (white coat → doctor, physician, clinician, medical, hospital…; suit/shirt → business, office…; hoodie → student, teen…; coats → winter, outdoor…) and women/men. Every typed word must start a word ("doc" finds the doctors, "man" no longer finds women). No result → a hint that outfits (Patient, Doctor, Nurse, T-shirt) fit every preset. Placeholder "Search: doctor, blonde, 013…".
- Checks: t_full, t_shell, t_step4, t_labels clean; desktop + phone screenshots.

## 8 Dec: "gender" in the export metadata, Hoodie and Cardigan outfits (staging 1796748664-d6aa)
- Export recipe (`asset.extras.wonda_avatar`): field **`sex` renamed `gender`** (values `female` / `male`, same as the file name suffix). `sex` was already on GitHub Pages since commit bfd11a5 (7 Dec): files exported on 7–8 Dec carry `sex`; any importer should read `gender` and fall back to `sex`.
- Two new outfit kits (`site/kits/hoodie_*.json`, `cardigan_*.json`, `OUTFIT_KITS` in body.js, tiles in both index.html, thumbnails in `thumbs/outfits_F/M.webp`, now 3×2):
  - **Hoodie**: `hoodie-01-default` yellow + black trousers + trainers. Women: real Thin / Medium / Large. Men: real Thin and Large, **Medium guessed**.
  - **Cardigan**: knit cardigan over a turtleneck, black trousers. Women: real Thin and Large, **Medium guessed**. Men: **only Thin real**, Medium and Large guessed from Thin.
- Finding: an RPM avatar's `Wolf3D_Body` is identical (0.0 mm) at a given body shape whatever it wears, so a kit can take its top from one avatar and its trousers, shoes and body from another (e.g. the T-shirt sources). The client sheet's "Body shape level" is wrong for some rows (cardigan: m1 is really shape 0, f3 is shape 2, m3 is shape 3): identify shapes by comparing the body mesh with the T-shirt source bodies.
- Missing sizes: the top is moved by the T-shirt kit's top+bottom+body change between sizes (nearest points, k=8, smoothed), averaged from both neighbouring real sizes when they exist (~5–6 mm off on known sizes; one-sided 8–17 mm, midpoint interpolation 8–10 mm). `pipeline/outfit_kits/build_outfit_kit.py` (size spec `{"top": …, "rest": …}`, `{"guess": {"from": [...], "ref": "tshirt"}}`), `sizeguess.py`; rebuilds the T-shirt kits byte-identically.
- Checks: t_export_zip (hoodie, cardigan Large, scrubs: `gender` present, no `sex`, suffix matches), t_tshirt, t_outfitcolour, t_shell, t_full clean (expected layer 404s only); hoodie/cardigan on child and elderly both sexes. No colourways yet for the new kits.

## 8 Dec, 18:20: Hoodie / Cardigan colours, outfit group tabs (staging 1796750483-7bb0)
- Elie: colours for the hoodie and the cardigan, no grey. `OUTFIT_COLOURS` in state.js:
  - **Hoodie** (white drawstrings kept): Yellow (own) · Navy #2e4268 · Red #a8322d · Forest green #2f5a3c · Sky blue #7aa6d6 · Black #26272a.
  - **Cardigan** (white turtleneck kept): Beige (own) · Navy #2e4268 · Wine #6e2433 · Forest green #2f4a3a · Rust #9a4a2f.
- `keepNeutral` can now be an object `{ sat, val, lo, hi }` (js/outfit-colour.js): texels are tinted by a ramp on `sat × saturation − val × value`. The cardigan's beige knit (saturation 0.2–0.3, value 0.4–0.6) is barely more saturated than its turtleneck (≤ 0.2, value ≥ 0.7), so saturation alone could not tell them apart; `{ sat: 2, val: 1, lo: -0.32, hi: -0.2 }` does. `true` keeps the old saturation ramp (0.12 → 0.25).
- **Outfit group tabs** (Elie): All · Healthcare · Business · Everyday above the outfit tiles, same look as the preset tabs (`js/tiles.js` `buildOutfitTabs` / `filterOutfits`; each kit tile has `data-group` in both index.html; hidden tiles get `.tab-off`, since `syncControls` resets `hidden`). The "preset outfit" tile shows under All and under its preset's own group (a Business preset's shirt or suit appears under Business). An empty tab says "No business outfits yet. For a suit or a shirt, pick a Business preset and keep its own outfit."
- Tile subtitles: "Hoodie in 6 colours…", "Knit cardigan in 5 colours…".
- Checks: new `test/t_outfittabs.py` (tabs, empty Business tab, every colour, both sexes, recipe), t_export_zip (cardigan rust, hoodie red: tint in the exported .glb and thumbnail), t_outfitcolour, t_shell clean.

## 8 Dec, 19:15: smooth camera views, face view follows the head (staging 1796753783-089e)
- New `js/camera.js`. **Full body / Side / Face** (chips and the tab-following camera) now glide in 0.45 s (ease-in-out on camera position and orbit target) instead of jumping; instant with "reduce motion"; dragging the view stops a move in progress.
- Elie: **the face close-up stays on the face when the head moves** (age stage; also age slider, body size, pregnancy, preset change, any rebuild). A few frames after such a change, if the camera is a close-up (within 1.6 m of its target) aimed at the head (target within 0.35 m of where the head was), camera and target shift by the head's move. Full body and side views are never touched (checked: child in body view keeps the body framing).
- The Size row's greyed reason now lists every kit ("Comes with the outfits in the Outfit tab (Patient, Doctor, Nurse, T-shirt, Hoodie, Cardigan)…"); it still named only Patient, Doctor, Nurse.
- Client sheet checks (Elie): rpm_67459 (b223b700, sheet "Obese / 3") wears the same cardigan mesh and body as rpm_661d8 (a60f3620): it is **shape 2 = Lab Large**, as Elie thought; the kit already uses that mesh. rpm_66eae man (4baaeb20, sheet "Medium / 1") has the same cardigan mesh and body as Male007 (6b17c25f): it is **shape 0 = Thin**; no men's Medium cardigan exists in the library, so men's Medium stays guessed.
- Checks: new `test/t_camera.py` (face view through child / teen / elderly / adult: target stays 7 cm above the head; body and side views unchanged after age changes; tab follow; preset change), frame sampling of the moves, drag cancel; t_shell (same camera positions as before ±1 cm head sway), t_step4, t_full clean.

## 8 Dec, 20:25: captions on thumbnails, no camera jump on age change, real men's Medium hoodie (staging 1796757948-fd78)
- Elie: **tile captions sit on the picture** (bottom, semi-transparent panel, `color-mix(var(--panel) 80%)` + blur), so every tile of a picker has its picture's size whatever the text: presets, hair, faces, brows, glasses, beards (`.ov` wrapper in `js/tiles.js` `addTile`) and outfits (name, subtitle and greyed reason moved into `.ov` by `outfitThumbs`; `setWhy` writes into `.ov` when there is one). Presets: 3 lines at 11 px; subtitles 2 lines. Checked: one tile height per picker, light and dark theme.
- Elie: **face view, age change glitch**. Frame capture showed 2–3 frames with the camera still on the old head (the new adult filling the top of the frame, or a child below the frame) before the follow. `js/camera.js` now shifts the camera on the very frame the new model shows, then a short glide (0.25 s) a few frames later for the animated pose. Frame capture after: one clean switch.
- **Men's Hoodie Medium is now real**: rpm_66434 (bb9eb1d0, sheet Medium / 1) has the shape-1 body (0.0 mm from the T-shirt Medium body) and its own hoodie mesh; the 7 Dec note "did not match shape 1" was wrong. The guess was 8.4 mm off it. Rebuilt `kits/hoodie_male.json` (top from bb9eb1d0, trousers/shoes/body from the T-shirt Medium source).
- **Client sheet corrected** (Google Sheet, both "All NPCs + tags" and "Unique NPCs by outfit", with a note in "Tagging notes"): rpm_67459 (b223b700) and Hilma Lemmetyinen (d5868a80) Obese / 3 → Large / 2; rpm_66eae man (4baaeb20) Medium / 1 → Thin / 0. Other women's shape-2 rows still say "Medium" in "Body size" (the sheet's own convention).
- Checks: t_tiles, t_camera, t_outfittabs clean; men's hoodie T/M/L front and side renders.

## 8 Dec, 20:45: captions under the picture where it matters, shorter names (staging 1796758944-5d12)
- Elie: on the face shape, brows, glasses and beard pickers the caption on the picture hid the jaw, brows, glasses or beard: those four go back to the caption **under** the picture, with two lines kept free so every tile is still the same size (`below: true` in `PICKERS`, `.tile-grid.below` in CSS). Presets, outfits and hairstyles keep the caption on the picture.
- Elie: captions drop the picker's own word: "B · thin arch" under Brows, "A · balanced" under Face shape (`OBVIOUS` in `js/tiles.js`); "Face 024" (a preset's own face) and the summary chips keep the full name.
- Checks: tile heights (one per picker), t_labels, beard / brows / face screenshots.

## 10 Dec: first Business outfit (Shirt), hair captions under the picture (staging 1796914724-560d)
- Elie: hairstyle tiles back to the caption under the picture; only presets and outfits keep it on the picture.
- **Shirt** outfit kit (Business tab), from Elie's picks Female020_Shirt and Male018_Shirt: RPM fixed sets with their own trousers and shoes (not the everyday trousers, Elie). Women `outfit-classic-06-v2-f`, men `outfit-classic-07-v2-m`, **all sizes real** (sources in `pipeline/outfit_kits/sources.json`; Medium = Female020 / Male018 themselves, so the kit has their exact colours). The set trims the body and gives it its own UVs: `ownBodyMap: false` (skin colour painted, like the Doctor). All ages and pregnancy allowed, like the everyday kits.
- Sizes: the sheet's levels were wrong for the men's set (Male018 and Jean rpm_2025-07-23 tagged 0 are shape 1; the classic-06/07 rows tagged 1 are shape 2). Checked by grouping avatars with identical bodies and ordering the groups by trouser hip size; women's levels were right.
- **5 colour pairs** (shirt · trousers, Elie: corporate colours): Original (white with brown trousers for women, charcoal for men) · Light blue · navy · White · black · Pale pink · charcoal · Navy · beige. A colourway can now colour each part differently (`parts: { mesh: hex | null }` in `OUTFIT_COLOURS`); the swatch is split diagonally (`.sw-split`, `hex2`, per sex for the original).
- Outfit sheets now 3×3 (7 outfits). Size row's greyed reason lists the Shirt.
- Checks: new `test/t_business.py` (Business tab, T/M/L front and side, every colour pair, child / elderly, recipe, hair captions), t_export_zip (shirt blue, shirt navy Large), t_shell, t_tiles clean.
