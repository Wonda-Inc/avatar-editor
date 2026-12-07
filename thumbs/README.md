# Thumbnails for the tile pickers (step 3, 4 Dec 2026)

Rendered by the Lab itself (headless Chromium + swiftshader, the same three.js the users see), then packed into sprite
sheets: `site/thumbs/*.webp` + `site/data/thumbs.js` (cell index per catalogue id). `site/js/tiles.js` draws them.

- `thumbs.py`: renders PNGs into `<outdir>/<job>/<id>.png`. Jobs: `F:faceshape F:brows F:glasses F:hairstyle
  M:faceshape M:brows M:hairstyle M:beardstyle F:outfit M:outfit presets` (`presets:Label,Label` for a few).
  - Faces, brows, glasses: bald reference head (the harness stand-ins Female010 / Male009), one hair colour (Dark brown), no beard.
  - Hairstyles: same, Dark brown. Beards: Male009 with the Short crop hairstyle.
  - Outfits: full body, Idle pose. Presets: head-and-shoulders (`presets/`) and a 3/4 head shot (`presets_head/`, used
    for the "(preset)" face/hair tile when the preset's own item has no thumbnail), on the **real avatar files**:
    set `MDIR` to a folder of `<Avatar_Label>.json` ({"gz": base64 gzipped GLB}) made from the separate-mesh masters
    (`master` URLs in `scripts/rpm_library.json`; Male024's is in the master Google Sheet, column `path (master GLB)`).
  - `OUTFITS=tshirt` renders only the listed outfits (default: all kits).
  - `LIMIT=n` renders the first n options only (to test framings). `NO_HEAD=1` skips the preset head shots.
  - About 6–12 s per thumbnail: run it in the background and poll.
- `pack_thumbs.py <rawdir> ../site`: writes the sheets and `data/thumbs.js`. `_preset` renders map to the reference's
  own item (hair_F: Female010, hair_M and beards: Male009, glasses: none).
- `raw.tgz`: the PNGs of the published sheets (staging version 1796380508-f33c); `tar xzf raw.tgz` gives `raw/`, the input of `pack_thumbs.py`.

When a face, hairstyle, beard, glasses model, outfit or preset is added: render its job, repack, publish
`thumbs/*.webp` + `data/thumbs.js`.
- `sheets.tgz`: byte-exact copy of `site/thumbs/*.webp`. Copying WebP files to this machine through the device tools re-encodes them (same image, different bytes, so `FILES.sha256` fails): send sheets inside a tar and copy them over (`cp`), as done on 4 Dec.
