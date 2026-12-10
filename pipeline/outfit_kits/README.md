# Outfit kits

An outfit kit (`site/kits/<id>_female.json`, `<id>_male.json`, format `{"gz": base64 gzipped GLB}`) is an outfit the Lab
can put on any avatar (`OUTFIT_KITS` in `site/js/body.js`). It holds the outfit meshes (`Wolf3D_Outfit_Top / Bottom /
Footwear`) and the visible-skin body (`Wolf3D_Body`), Medium as the base shape, with morph targets `wondaThin` and
`wondaLarge` for the Lab's Size control.

## Build

    python3 build_outfit_kit.py <kit id> <female|male> sources.json ../../site/kits/<kit id>_<sex>.json

`sources.json` names, per kit and sex, the RPM master GLB for each size (downloaded to `./cache/`). Needs numpy, scipy.

## Choosing sources (see the project doc `claude/outfit-kit-candidates.md`)

- One outfit = the same RPM top, bottom and shoes at the three sizes (RPM trims the body under the clothes, so the
  visible body only lines up when the whole combination is the same). Client avatars: Google Sheet "Wonda client NPC
  avatars (tagged, Nov 2026)", columns "Outfit model" and "Body shape level (RPM 0-3)"; asset names from the master
  GLB's materials.
- Sizes: Lab Thin / Medium / Large = RPM body shape 0 / 1 / 2, both sexes. The client sheet's "Body shape level" is sometimes wrong: check a source's shape by comparing its `Wolf3D_Body` with a T-shirt source body (same shape = 0.0 mm, whatever the clothes) (checked against the Doctor kit's trousers:
  Lab Large matches shape 2). Women's shape 3 is larger than any Lab size.
- Outfit meshes must have the same topology at the three sizes (the builder checks). The body is matched to the Medium
  body by UV, so a few extra or missing body vertices between shapes are fine.
- RPM separate garments (`tshirt-01`, `hoodie-01-default`, ...) share UVs between sexes: one texture can serve both,
  which makes colourways cheap.

## Fixed sets (business outfits)

RPM's gendered sets (`outfit-classic-0N-v2-f|m`) come with their own trousers and shoes and trim the body under the clothes, with a body UV layout of their own: take the whole avatar per size (`{"master_glb": …}`), and use `ownBodyMap: false`. Several set numbers share one mesh in different colours (women classic-04/05/06: 1685-vertex top; men classic-06/07: 1779), so any of them can be a size source; textures come from the Medium source. Body shapes can't be read from the body mesh here (different UVs, low resolution): group the avatars by identical body positions and order the groups by trouser hip width and depth (the T-shirt trousers grow +5 / +3 cm width from shape 0 to 1 to 2).

## Guessed sizes

When no client avatar wears the top at a size, a size spec can be `{"top": {"guess": {"from": ["thin", "large"], "ref": "tshirt"}}, "rest": {"master_glb": …}}`: the top is moved by the reference kit's change between sizes (`sizeguess.py`), averaged over the listed real sizes. Two-sided guesses are ~5–6 mm off on sizes we can check; one-sided 8–17 mm.

## Kits

| Kit | Sources | Notes |
|---|---|---|
| `tshirt` (7 Dec 2026) | `tshirt-01` white + `pants-casual-01` black + `tennis-casual-02` blue; real Thin / Medium / Large both sexes | `ownBodyMap: true` (standard RPM body UVs: the avatar's own skin). All ages, pregnancy allowed. |
| `hoodie` (8 Dec 2026) | `hoodie-01-default` yellow + black trousers + trainers. Women: real T/M/L. Men: all sizes real (Medium top from rpm_66434 bb9eb1d0 since 8 Dec evening; it was guessed, 8.4 mm off the real one), trousers/shoes/body from the T-shirt Medium source | `ownBodyMap: true`. All ages. |
| `cardigan` (8 Dec 2026) | Knit cardigan + turtleneck + black trousers. Women: real Thin and Large (top from Female a60f3620, true shape 2), Medium guessed. Men: Thin top from Male007, Medium and Large guessed from Thin; trousers/shoes/body from the T-shirt sources | `ownBodyMap: true`. Men's guessed sizes are the least reliable kit sizes. |
| `shirt` (10 Dec 2026) | Business shirt + its own trousers and shoes. RPM fixed sets: women `outfit-classic-06-v2-f` (Female020_Shirt), men `outfit-classic-07-v2-m` (Male018_Shirt). All sizes real both sexes; top, trousers, shoes and body from the same avatar at each size (the set trims the body) | `ownBodyMap: false` (the set's body has its own UVs: skin colour painted). Colourways colour shirt and trousers together. |

The Doctor (`scrubs`), Nurse and gown kits were built with older one-off builders in `customAvatars/lab-src/tools/`
(not in this repo).
