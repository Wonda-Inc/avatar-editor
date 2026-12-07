// Faces kit (test copy of the Lab). A face is a head shape; the skin is a clean base per sex in a reference tone,
// recoloured to the chosen skin colour; brows and lip colour are layers drawn over it. Painted hair and beards keep
// coming from the hairstyle and beard code. Files: kits/faces/faces.json (catalogue), base_female.png /
// base_male.png (clean skin), brows/<id>.png (R = brow coverage, G = strand shading, 128 = the brow colour),
// lipstick_mask.png, heads/<id>.json (head, eyes and teeth geometry with the 67 blendshapes).

import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { fetchAvatarGlb } from "./avatar.js";
import { avatarId } from "./hair.js";
import { displayName, fromPreset } from "./util.js";

let catalogue = null;
const imageCache = {};
const headCache = {};

export function loadFacesCatalogue() {
  if (!catalogue) {
    catalogue = fetch("kits/faces/faces.json")
      .then((r) => {
        if (!r.ok) {
          throw new Error("faces: HTTP " + r.status);
        }
        return r.json();
      })
      .catch((e) => {
        catalogue = null;
        throw e;
      });
  }
  return catalogue;
}

// Pixels of an image file at w x h (cached per size).
async function imagePixels(url, w, h) {
  const k = url + "@" + w + "x" + h;
  if (!imageCache[k]) {
    imageCache[k] = fetch(url)
      .then((r) => {
        if (!r.ok) {
          throw new Error(url + ": HTTP " + r.status);
        }
        return r.blob();
      })
      .then((b) => createImageBitmap(b))
      .then((bm) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(bm, 0, 0, w, h);
        return x.getImageData(0, 0, w, h).data;
      })
      .catch((e) => {
        delete imageCache[k];
        throw e;
      });
  }
  return imageCache[k];
}

async function loadHead(url) {
  if (!headCache[url]) {
    headCache[url] = fetchAvatarGlb(url)
      .then((buf) => {
        const n = new DataView(buf).getUint32(0, true);
        const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
        return { index, data: new Float32Array(buf, 4 + n) };
      })
      .catch((e) => {
        delete headCache[url];
        throw e;
      });
  }
  return headCache[url];
}

function sexOf() {
  return state.flags.male ? "M" : "F";
}

// Called while the avatar loads, first: put the chosen face shape on the avatar (head, eyes and teeth, blendshapes
// included). Skinning is untouched: every RPM head of one sex shares the same mesh and weights.
export async function applyFaceShape(gltf) {
  const id = state.settings.faceShape || "";
  if (!id) {
    return;
  }
  let entry = null;
  try {
    entry = (await loadFacesCatalogue()).faces.find((f) => f.id === id && f.sex === sexOf());
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
    return;
  }
  if (!entry) {
    return;
  }
  const { index, data } = await loadHead(entry.file);
  gltf.scene.traverse((o) => {
    const ent = o.isMesh && index[o.name];
    if (!ent) {
      return;
    }
    const g = o.geometry;
    if (g.attributes.position.count !== ent.n) {
      console.warn("Avatar Lab: face shape does not match", o.name);
      return;
    }
    const take = (off) => new Float32Array(data.subarray(off, off + ent.n * 3));
    g.setAttribute("position", new THREE.BufferAttribute(take(ent.pos), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(take(ent.nrm), 3));
    const dict = o.morphTargetDictionary || {};
    const morphs = g.morphAttributes.position || [];
    for (const [name, i] of Object.entries(dict)) {
      const off = ent.targets[name];
      if (off !== undefined && morphs[i]) {
        morphs[i] = new THREE.BufferAttribute(take(off), 3);
      }
    }
    g.morphAttributes.position = morphs;
    if (g.morphAttributes.normal) {
      delete g.morphAttributes.normal;
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });
}

// Called while the avatar loads, after the hairstyle and beard: the face texture becomes the clean base of its sex
// (reference tone), keeping only the painted hair and painted beard of the current texture. Leaves the avatar's own
// texture in state.faces.orig so the default skin colour stays the avatar's own.
export async function composeFaceTexture(gltf) {
  state.faces = null;
  let head = null;
  gltf.scene.traverse((o) => {
    if (o.isMesh && o.name === "Wolf3D_Head") {
      head = o;
    }
  });
  if (!head || !head.material || !head.material.map || !head.material.map.image) {
    return;
  }
  let cat;
  try {
    cat = await loadFacesCatalogue();
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
    return;
  }
  const tex = head.material.map;
  const w = tex.image.width;
  const h = tex.image.height;
  const orig = document.createElement("canvas");
  orig.width = w;
  orig.height = h;
  const ox = orig.getContext("2d", { willReadFrequently: true });
  ox.drawImage(tex.image, 0, 0, w, h);
  const P = ox.getImageData(0, 0, w, h);
  const B = await imagePixels(cat.base[sexOf()], w, h);
  const id = avatarId(state.avatarName);
  // Painted hair and beard are laid on the clean base as layers (RGBA, face layout), so no skin of the source
  // avatar comes along. Without a layer file, fall back to copying the painted pixels through their mask.
  const hairLayer =
    state.hair && state.hair.layer
      ? state.hair.layer
      : state.hair && !state.hair.style
        ? await bitmapOrNull(`hair/layers/${id}.png`)
        : null;
  const hairMask = !hairLayer && state.hair && state.hair.map && !state.hair.style ? await imagePixelsFromBitmap(state.hair.map, w, h) : null;
  const beardId = state.flags.beardMap ? state.settings.beardStyle || id : null;
  const beardLayer = beardId ? await bitmapOrNull(`beards/layers/${beardId}.png`) : null;
  let beardMask = null;
  if (state.flags.beardMap && !beardLayer) {
    try {
      beardMask = await imagePixels(state.flags.beardMap, w, h);
    } catch (e) {
      console.warn("Avatar Lab:", e.message);
    }
  }
  const layered = (withBeard) => {
    const out = new ImageData(w, h);
    const O = out.data;
    const D = P.data;
    for (let p = 0; p < O.length; p += 4) {
      let m = hairMask ? hairMask[p] / 255 : 0;
      if (withBeard && beardMask) {
        m = Math.max(m, beardMask[p] / 255);
      }
      O[p] = B[p] + (D[p] - B[p]) * m;
      O[p + 1] = B[p + 1] + (D[p + 1] - B[p + 1]) * m;
      O[p + 2] = B[p + 2] + (D[p + 2] - B[p + 2]) * m;
      O[p + 3] = 255;
    }
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    cx.putImageData(out, 0, 0);
    if (hairLayer) {
      cx.drawImage(hairLayer, 0, 0, w, h);
    }
    if (withBeard && beardLayer) {
      cx.drawImage(beardLayer, 0, 0, w, h);
    }
    return cx.getImageData(0, 0, w, h);
  };
  const out = layered(true);
  const noBeard = state.flags.beardMap ? layered(false) : out;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d").putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = tex.flipY;
  t.colorSpace = tex.colorSpace;
  t.wrapS = tex.wrapS;
  t.wrapT = tex.wrapT;
  t.channel = tex.channel;
  head.material = head.material.clone();
  head.material.map = t;
  // preload the layers the texture redraw needs synchronously
  const sex = sexOf();
  const browId = state.settings.brows || ownBrowsId(cat);
  const brow = cat.brows.find((b) => b.id === browId && b.sex === sex) || null;
  state.faces = {
    cat,
    orig: P,
    w,
    h,
    brow,
    browPx: brow ? await imagePixels(brow.file, w, h) : null,
    lipPx: await imagePixels(cat.lipMask, w, h),
    withBeard: out,
    noBeard,
  };
}

async function bitmapOrNull(url) {
  try {
    const r = await fetch(url);
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch {
    return null;
  }
}

async function imagePixelsFromBitmap(bm, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(bm, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

function ownBrowsId(cat) {
  const id = avatarId(state.avatarName);
  return cat.brows.some((b) => b.id === id) ? id : "";
}

// Brows chosen in the picker (or the avatar's own): reload the layer, then redraw.
export async function setBrows(id) {
  state.settings.brows = id || "";
  const F = state.faces;
  if (!F) {
    return;
  }
  const browId = state.settings.brows || ownBrowsId(F.cat);
  F.brow = F.cat.brows.find((b) => b.id === browId && b.sex === sexOf()) || null;
  F.browPx = F.brow ? await imagePixels(F.brow.file, F.w, F.h) : null;
  if (state.perso && state.perso.ok) {
    state.perso.drawTextures();
  }
}

export function lipsChoice() {
  const F = state.faces;
  const v = state.settings.lips || "";
  if (v === "natural") {
    return null;
  }
  if (v) {
    return v;
  }
  return F ? F.cat.ownLips[avatarId(state.avatarName)] || null : null;
}

// Drawn on the face canvas after skin, hair, beard and age: lipstick, then brows. e = age (greying), i = hair colour.
export function drawFaceLayers(K, l, c, e, i) {
  const F = state.faces;
  if (!F || F.w !== l.w || F.h !== l.h) {
    return;
  }
  const w = l.w;
  const h = l.h;
  const im = c.getImageData(0, 0, w, h);
  const W = im.data;
  const lip = lipsChoice();
  if (lip && F.lipPx && F.cat.lips[lip]) {
    const col = F.cat.lips[lip];
    const M = F.lipPx;
    // one mask per lipstick: R = plum, G = red (cat.lipChannel)
    const ch = (F.cat.lipChannel && F.cat.lipChannel[lip]) || 0;
    let s = 0;
    let n = 0;
    for (let p = 0; p < W.length; p += 4) {
      if (M[p + ch] > 180) {
        s += W[p] + W[p + 1] + W[p + 2];
        n++;
      }
    }
    const mean = n ? s / n : 300;
    // [r, g, b, opacity, adapt]: the softer shades follow the skin (darker on dark skin), the bold ones stay as painted
    const op = col.length > 3 ? col[3] : 0.92;
    const f = col[4] && F.cat.lipRef ? Math.pow(Math.min(1.1, Math.max(0.5, mean / F.cat.lipRef)), 0.45) : 1;
    const cc = [col[0] * f, col[1] * f, col[2] * f];
    for (let p = 0; p < W.length; p += 4) {
      const a = (M[p + ch] / 255) * op;
      if (!a) {
        continue;
      }
      // keep a little of the lips' own shading (the source lipsticks are flat paint)
      const sh = 1 + 0.4 * (Math.min(1.3, Math.max(0.6, (W[p] + W[p + 1] + W[p + 2]) / mean)) - 1);
      for (let k = 0; k < 3; k++) {
        W[p + k] = W[p + k] * (1 - a) + Math.min(255, cc[k] * sh) * a;
      }
    }
  }
  if (F.browPx && F.brow) {
    const A = F.browPx;
    let base = i || F.brow.colour;
    if (!i) {
      // default brow colour: keep it darker than the skin (a brown brow from a light face reads light on very dark skin)
      let sl = 0;
      let sn = 0;
      for (let y = Math.round(h * 0.29) - 6; y <= Math.round(h * 0.29) + 6; y += 2) {
        for (let x = Math.round(w * 0.5) - 6; x <= Math.round(w * 0.5) + 6; x += 2) {
          const q = (y * w + x) * 4;
          sl += W[q] + W[q + 1] + W[q + 2];
          sn++;
        }
      }
      sl /= sn;
      const bl = base[0] + base[1] + base[2];
      if (bl > 0.5 * sl) {
        const k = (0.5 * sl) / bl;
        base = [base[0] * k, base[1] * k, base[2] * k];
      }
    }
    const u = 0.75 * Math.min(1, e * 1.1);
    const lum = (base[0] + base[1] + base[2]) / 765;
    const grey = Math.min(1, Math.max(0, 0.55 + 0.9 * (lum - 0.3))) * 255;
    for (let p = 0; p < W.length; p += 4) {
      const a = A[p] / 255;
      if (a < 0.01) {
        continue;
      }
      const k = Math.min(1, Math.max(0, (a - 0.5) / 0.4));
      const sh = 1 + (Math.min(1.4, Math.max(0.6, A[p + 1] / 127.5)) - 1) * k;
      for (let q = 0; q < 3; q++) {
        let v = Math.min(255, base[q] * sh);
        v += (grey * (q === 2 ? 1 : 0.98) - v) * u;
        W[p + q] = W[p + q] * (1 - a) + v * a;
      }
    }
  }
  c.putImageData(im, 0, 0);
}

// Pickers: face shapes and brows of the avatar's sex.
export async function fillFacePickers() {
  let cat;
  try {
    cat = await loadFacesCatalogue();
  } catch {
    return;
  }
  const sex = sexOf();
  const fs = document.getElementById("faceshape");
  if (fs) {
    fs.innerHTML = "";
    const ownId = avatarId(state.avatarName);
    const ownFace = cat.faces.find((f) => f.id === ownId && f.sex === sex);
    // faces outside the faces kit (40 of 52) have no letter yet: named by the preset's library number
    fs.add(new Option(fromPreset(ownFace ? displayName("faces", ownId, ownFace.label) : "Face " + ownId.slice(-3)), ""));
    fs.options[0].dataset.thumb = ownFace ? ownId : ""; // "" = the preset's own head shot
    // the preset's own face is the first entry already: not listed twice
    for (const f of cat.faces.filter((f) => f.sex === sex && f.id !== ownId)) {
      fs.add(new Option(displayName("faces", f.id, f.label), f.id));
    }
    fs.value = state.settings.faceShape || "";
  }
  const bs = document.getElementById("brows");
  if (bs) {
    bs.innerHTML = "";
    // the preset's brows, by the name of their shape group (identical shapes are merged into one entry)
    const ownB = cat.brows.find((b) => b.id === ownBrowsId(cat) && b.sex === sex);
    const pick = ownB && cat.brows.find((b) => b.sex === sex && b.shape === ownB.shape && !b.weak && b.pick !== false);
    bs.add(new Option(fromPreset(pick ? displayName("brows", pick.id, pick.label) : "Brows"), ""));
    bs.options[0].dataset.thumb = pick ? pick.id : "";
    // one entry per brow shape: avatars sharing the same brow shape are merged (b.pick = the cleanest of them)
    for (const b of cat.brows.filter((b) => b.sex === sex && !b.weak && b.pick !== false && !(pick && b.id === pick.id))) {
      bs.add(new Option(displayName("brows", b.id, b.label || "Brows of " + b.id), b.id));
    }
    bs.value = state.settings.brows || "";
  }
}
