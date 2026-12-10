// Outfit colourways (7 Dec 2026). The kit's outfit textures are tinted at runtime from their own shading (luminance),
// like hair colour: no rebuild, instant, kept by Undo/Redo and in the recipe (settings.outfitColour = colour id,
// "" = the kit's own colour). Which kits, parts and colours: OUTFIT_COLOURS in state.js. The tinted textures are
// exported with the avatar.
import { state, OUTFIT_COLOURS } from "./state.js";

const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toSrgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const LIN = new Float32Array(256).map((_, i) => toLin(i / 255));

// The current outfit's colourway list, or null.
export function outfitColours() {
  const k = OUTFIT_COLOURS[state.settings.outfit || ""];
  return k ? k.colours : null;
}

function meshes(names) {
  const out = [];
  if (state.model) {
    state.model.traverse((o) => {
      if (o.isMesh && names.includes(o.name)) {
        out.push(o);
      }
    });
  }
  return out;
}

// The tinted copy of the original map: each texel keeps its shading (its linear luminance relative to the fabric's
// bright level, the 90th percentile) and takes the colour's hue. keepNeutral: low-saturation texels (white, grey,
// black) are left as they are, with a soft ramp so edges stay smooth. true = saturation 0.12 → 0.25; an object
// { sat, val, lo, hi } ramps on sat × saturation - val × value instead (cardigan: white turtleneck vs beige knit).
function tinted(orig, hex, keepNeutral) {
  const N = keepNeutral === true ? { sat: 1, val: 0, lo: 0.12, hi: 0.25 } : keepNeutral || null;
  const im = orig.image;
  const w = im.width;
  const h = im.height;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h);
  const p = d.data;
  const n = w * h;
  const L = new Float32Array(n);
  const W = new Float32Array(n);
  const fabric = [];
  for (let i = 0, q = 0; i < n; i++, q += 4) {
    L[i] = 0.2126 * LIN[p[q]] + 0.7152 * LIN[p[q + 1]] + 0.0722 * LIN[p[q + 2]];
    let wt = 1;
    if (N) {
      const mx = Math.max(p[q], p[q + 1], p[q + 2]);
      const mn = Math.min(p[q], p[q + 1], p[q + 2]);
      const s = mx > 8 ? (mx - mn) / mx : 0;
      const f = N.sat * s - N.val * (mx / 255);
      wt = Math.min(1, Math.max(0, (f - N.lo) / (N.hi - N.lo))); // score lo → 0 (kept), hi → 1 (tinted)
    }
    W[i] = wt;
    if (wt > 0.5) {
      fabric.push(L[i]);
    }
  }
  const ref = fabric.length ? Float32Array.from(fabric).sort()[Math.floor(fabric.length * 0.9)] || 1 : 1;
  const t = [1, 3, 5].map((k) => toLin(parseInt(hex.slice(k, k + 2), 16) / 255));
  for (let i = 0, q = 0; i < n; i++, q += 4) {
    const wt = W[i];
    if (!wt) {
      continue;
    }
    const s = Math.min(L[i] / ref, 1.25);
    for (let k = 0; k < 3; k++) {
      const v = 255 * toSrgb(Math.min(1, t[k] * s));
      p[q + k] = Math.round(p[q + k] * (1 - wt) + v * wt);
    }
  }
  x.putImageData(d, 0, 0);
  const tex = new orig.constructor(c);
  tex.flipY = orig.flipY;
  tex.colorSpace = orig.colorSpace;
  tex.wrapS = orig.wrapS;
  tex.wrapT = orig.wrapT;
  tex.channel = orig.channel;
  tex.needsUpdate = true;
  return tex;
}

// Puts the current colour on the outfit's parts (or their own colour back). Called by applySettings.
export function applyOutfitColour() {
  const K = OUTFIT_COLOURS[state.settings.outfit || ""];
  if (!K) {
    return;
  }
  const col = K.colours.find((k) => k.id && k.id === (state.settings.outfitColour || ""));
  for (const m of meshes(K.parts)) {
    // a colourway can give each part its own colour (shirt + trousers); null = that part keeps its own texture
    const hex = col ? (col.parts ? col.parts[m.name] || null : col.hex) : null;
    const mat = m.material;
    if (!mat || !(mat.map || mat.userData.origMap)) {
      continue;
    }
    const ud = mat.userData;
    if (!ud.origMap) {
      ud.origMap = mat.map;
      ud.tints = {};
    }
    let want = ud.origMap;
    if (hex && ud.origMap.image) {
      want = ud.tints[hex] || (ud.tints[hex] = tinted(ud.origMap, hex, K.keepNeutral || null));
    }
    if (mat.map !== want) {
      mat.map = want;
      mat.needsUpdate = true;
    }
  }
}
