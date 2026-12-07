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
- Sizes: Lab Thin / Medium / Large = RPM body shape 0 / 1 / 2, both sexes (checked against the Doctor kit's trousers:
  Lab Large matches shape 2). Women's shape 3 is larger than any Lab size.
- Outfit meshes must have the same topology at the three sizes (the builder checks). The body is matched to the Medium
  body by UV, so a few extra or missing body vertices between shapes are fine.
- RPM separate garments (`tshirt-01`, `hoodie-01-default`, ...) share UVs between sexes: one texture can serve both,
  which makes colourways cheap.

## Kits

| Kit | Sources | Notes |
|---|---|---|
| `tshirt` (7 Dec 2026) | `tshirt-01` white + `pants-casual-01` black + `tennis-casual-02` blue; real Thin / Medium / Large both sexes | `ownBodyMap: true` (standard RPM body UVs: the avatar's own skin). All ages, pregnancy allowed. |

The Doctor (`scrubs`), Nurse and gown kits were built with older one-off builders in `customAvatars/lab-src/tools/`
(not in this repo).
