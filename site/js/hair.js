// Hairstyles, beards and glasses: put any hairstyle of the avatar's sex on it, or make it bald; put any beard on
// any man; take glasses off or put any glasses on anyone.
//
// A hairstyle is a hair mesh plus the hair painted on the scalp of the face texture (hairline, shaved sides,
// painted crops). Both travel together. Files (all in the face texture layout, 512 x 512):
//   kits/hair_styles.json        the catalogue: id (source avatar), sex, mesh name in the kit, paint layer or not
//   kits/hair_female.json, kits/hair_male.json   the hair meshes, in bind pose; they follow the Head bone only
//   hair/maps/<id>.png           R = painted hair, G = area cleaned when the hairstyle is removed, B = eyebrows
//   hair/bald/<id>.jpg           the face with its painted hair replaced by bare skin (only the G area is used)
//   hair/layers/<id>.png         the painted hair of hairstyle <id>, RGBA, laid on the target face
// The swap happens while the avatar loads (like the gown), so face shape, child stages, colours and export treat
// the new hair exactly like the avatar's own. Hair colour then recolours the hair mesh, the painted hair and the
// eyebrows (see paintedHairMask in textures.js); the beard follows hair colour too.

import * as THREE from "../vendor/three-r187.js";
import { GLTFLoader } from "../vendor/three-r187.js";
import { state } from "./state.js";
import { fetchAvatarGlb } from "./avatar.js";
import { loadReferenceImages, sampleSkinTone } from "./textures.js";
import { displayName, fromPreset, hiddenOption, sameShape } from "./util.js";

const kitLoader = new GLTFLoader();
const kitCache = {};
let catalogue = null;

// "Female003_Tee-shirt" -> "Female003"
export function avatarId(name) {
  return String(name || "").split("_")[0];
}

export async function loadHairStyles() {
  return (await loadCatalogue()).styles;
}

// Avatars that have a bald patch (hair/bald/<id>.jpg), i.e. painted hair to clean.
async function loadHairBald() {
  try {
    return (await loadCatalogue()).bald;
  } catch {
    return [];
  }
}

function loadCatalogue() {
  if (!catalogue) {
    catalogue = fetch("kits/hair_styles.json")
      .then((r) => {
        if (!r.ok) {
          throw new Error("hairstyles: HTTP " + r.status);
        }
        return r.json();
      })
      .then((j) => ({ styles: j.styles, bald: j.bald || [] }))
      .catch((e) => {
        catalogue = null;
        throw e;
      });
  }
  return catalogue;
}

function loadHairKit(male) {
  return loadKit(male ? "kits/hair_male.json" : "kits/hair_female.json");
}

function loadKit(url) {
  if (!kitCache[url]) {
    // kits are .glb files stored like the avatars: {"gz": base64 of the gzipped .glb}
    kitCache[url] = fetchAvatarGlb(url)
      .then((buf) => kitLoader.parseAsync(buf, ""))
      .catch((e) => {
        delete kitCache[url];
        throw e;
      });
  }
  return kitCache[url];
}

// An image from the artifact's own files, or null when there is none.
async function fetchBitmap(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) {
      return null;
    }
    return await createImageBitmap(await r.blob());
  } catch {
    return null;
  }
}

function pixels(img, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

function attachHairMesh(head, source, name = "Wolf3D_Hair", offset = null) {
  const geo = source.geometry.clone();
  if (offset) {
    geo.translate(offset[0], offset[1], offset[2]);
  }
  const n = geo.attributes.position.count;
  const skeleton = head.skeleton;
  const headBone = skeleton.bones.findIndex((b) => b.name === "Head");
  if (headBone < 0) {
    return null;
  }
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    skinIndex[i * 4] = headBone;
    skinWeight[i * 4] = 1;
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));
  const mesh = new THREE.SkinnedMesh(geo, source.material.clone());
  mesh.name = name;
  head.parent.add(mesh);
  mesh.bind(skeleton, head.bindMatrix);
  return mesh;
}

// Called while the avatar loads, before the Lab sets it up. Leaves in state.hair what the colour code needs.
export async function applyHairstyle(gltf, avatarName) {
  state.hair = null;
  const id = avatarId(avatarName);
  const style = state.settings.hairStyle || "";
  let head = null;
  const ownHair = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) {
      return;
    }
    if (o.name === "Wolf3D_Head") {
      head = o;
    } else if (/^(Wolf3D_Hair|hair-\d+|Wolf3D_Headwear)$/.test(o.name)) {
      ownHair.push(o);
    }
  });
  if (!head || !head.isSkinnedMesh || !head.material || !head.material.map) {
    return;
  }
  const map = await fetchBitmap(`hair/maps/${id}.png`);
  if (!style) {
    state.hair = { map, layer: null, style: "" };
    return;
  }
  let styles = [];
  try {
    styles = await loadHairStyles();
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
    return;
  }
  const entry = styles.find((s) => s.id === style);
  if (style !== "bald" && !entry) {
    console.warn("Avatar Lab: unknown hairstyle", style);
    state.hair = { map, layer: null, style: "" };
    return;
  }

  // 1. The hair mesh: the avatar's own goes, the hairstyle's comes in.
  let source = null;
  if (entry && entry.mesh) {
    try {
      const kit = await loadHairKit(!!state.flags.male);
      source = kit.scene.getObjectByName(entry.mesh);
    } catch (e) {
      console.warn("Avatar Lab: hair kit", e.message);
      return;
    }
  }
  ownHair.forEach((m) => m.removeFromParent());
  if (source) {
    attachHairMesh(head, source);
  }

  // 2. The painted hair: clean this face's own (bare skin from hair/bald), then lay the hairstyle's.
  const tex = head.material.map;
  const w = tex.image.width;
  const h = tex.image.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(tex.image, 0, 0, w, h);
  const bald =
    map && (await loadHairBald()).includes(id) ? await fetchBitmap(`hair/bald/${id}.jpg`) : null;
  if (bald) {
    const face = ctx.getImageData(0, 0, w, h);
    const F = face.data;
    const B = pixels(bald, w, h);
    const M = pixels(map, w, h);
    for (let p = 0; p < F.length; p += 4) {
      const a = M[p + 1] / 255;
      if (a > 0) {
        F[p] += (B[p] - F[p]) * a;
        F[p + 1] += (B[p + 1] - F[p + 1]) * a;
        F[p + 2] += (B[p + 2] - F[p + 2]) * a;
      }
    }
    ctx.putImageData(face, 0, 0);
  }
  const layer = entry && entry.paint ? await fetchBitmap(`hair/layers/${style}.png`) : null;
  if (layer) {
    ctx.drawImage(layer, 0, 0, w, h);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = tex.flipY;
  t.colorSpace = tex.colorSpace;
  t.wrapS = tex.wrapS;
  t.wrapT = tex.wrapT;
  t.channel = tex.channel;
  head.material = head.material.clone();
  head.material.map = t;
  state.hair = { map, layer, style };
}

// The mask hair colour applies to on the face texture: painted hair (the hairstyle's layer, or this face's own
// paint when it keeps its hairstyle) and the eyebrows. Null when the avatar has no maps (dropped files).
export function hairColourMask(w, h) {
  const hair = state.hair;
  if (!hair || !hair.map) {
    return null;
  }
  const M = pixels(hair.map, w, h);
  const L = hair.layer ? pixels(hair.layer, w, h) : null;
  const own = !hair.style;
  const out = new Float32Array(w * h);
  let any = false;
  for (let q = 0, p = 0; q < out.length; q++, p += 4) {
    const paint = own ? M[p] / 255 : L ? L[p + 3] / 255 : 0;
    // eyebrows take hair colour and greying a little more softly than hair (0.75), so they stay readable
    // with the faces kit the brows are their own layer (faces.js): the face's painted brows are gone
    const v = Math.max(paint, state.faces || state.facesMode ? 0 : (0.75 * M[p + 2]) / 255);
    if (v > 0.01) {
      out[q] = v;
      any = true;
    }
  }
  return any ? out : null;
}

// Fills the hairstyle picker for the current avatar: Own, Bald, then every hairstyle of the same sex.
export async function fillHairstyleSelect(select, avatarName) {
  if (!select) {
    return;
  }
  const id = avatarId(avatarName);
  const male = !!state.flags.male;
  let styles = [];
  try {
    styles = await loadHairStyles();
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
  }
  select.innerHTML = "";
  // Avatars whose own hair is not offered (Male021's hat) start on another hairstyle.
  if (!state.flags.noOwnHair) {
    const own = styles.find((s) => s.id === id);
    select.add(new Option(fromPreset(displayName("hair", id, own ? own.label : "Preset hairstyle")), ""));
    select.options[select.options.length - 1].dataset.thumb = own ? id : "";
  }
  select.add(new Option("Bald", "bald"));
  const group = document.createElement("optgroup");
  group.label = male ? "Men's hairstyles" : "Women's hairstyles";
  for (const s of styles) {
    if ((s.sex === "m") !== male || s.id === id) {
      continue;
    }
    if ((hiddenOption("hair", s.id) || sameShape("hair", s.id, id)) && s.id !== state.settings.hairStyle) {
      continue;
    }
    group.appendChild(new Option(displayName("hair", s.id, s.label), s.id));
  }
  select.appendChild(group);
  select.value = state.settings.hairStyle || "";
}

// ---------------------------------------------------------------------------------------------------------------
// Beards: put any man's beard on any adult man.
//   kits/beard_styles.json   id (source avatar), mesh name in kits/beard_male.json, painted or not, its beard map
//   kits/beard_male.json      beard meshes in bind pose, Head bone only, with the mouth shapes so they move in speech
//   beards/layers/<id>.png   the painted beard, RGBA, laid on the target face
// The avatar's own beard goes first (mesh hidden, painted beard replaced by the beard-free reference face matched
// to the skin, as the "None" option does). The new beard then becomes the avatar's own: flags.beardMap points at
// its map, so Own / None, hair colour and age treat it like a beard the avatar was made with.

let beardCatalogue = null;

export function loadBeardStyles() {
  if (!beardCatalogue) {
    beardCatalogue = fetch("kits/beard_styles.json")
      .then((r) => {
        if (!r.ok) {
          throw new Error("beards: HTTP " + r.status);
        }
        return r.json();
      })
      .then((j) => j.styles)
      .catch((e) => {
        beardCatalogue = null;
        throw e;
      });
  }
  return beardCatalogue;
}

function attachBeardMesh(head, source) {
  const mesh = attachHairMesh(head, source);
  if (mesh) {
    mesh.name = "Wolf3D_Beard";
    mesh.updateMorphTargets();
  }
  return mesh;
}

export async function applyBeardStyle(gltf, avatarName) {
  const style = state.settings.beardStyle || "";
  if (!style || !state.flags.male) {
    return;
  }
  let styles = [];
  try {
    styles = await loadBeardStyles();
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
    return;
  }
  const entry = styles.find((s) => s.id === style);
  if (!entry || entry.id === avatarId(avatarName)) {
    return;
  }
  let head = null;
  const ownBeard = [];
  gltf.scene.traverse((o) => {
    if (o.isMesh && o.name === "Wolf3D_Head") {
      head = o;
    } else if (o.isMesh && /Beard/i.test(o.name)) {
      ownBeard.push(o);
    }
  });
  if (!head || !head.isSkinnedMesh || !head.material || !head.material.map) {
    return;
  }
  let source = null;
  if (entry.mesh) {
    try {
      const kit = await loadKit("kits/beard_male.json");
      source = kit.scene.getObjectByName(entry.mesh);
    } catch (e) {
      console.warn("Avatar Lab: beard kit", e.message);
      return;
    }
  }
  ownBeard.forEach((m) => m.removeFromParent());

  const tex = head.material.map;
  const w = tex.image.width;
  const h = tex.image.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(tex.image, 0, 0, w, h);
  // The avatar's own painted beard: replaced by the beard-free reference face matched to this skin.
  const ownMap = state.flags.beardMap ? await fetchBitmap(state.flags.beardMap) : null;
  if (ownMap) {
    try {
      const [refFace] = await loadReferenceImages();
      const face = ctx.getImageData(0, 0, w, h);
      const D = face.data;
      const R = pixels(refFace, w, h);
      const M = pixels(ownMap, w, h);
      const ta = sampleSkinTone(D, w, h);
      const tr = sampleSkinTone(R, w, h);
      for (let p = 0; p < D.length; p += 4) {
        const a = M[p + 1] / 255;
        if (!a) {
          continue;
        }
        for (let k = 0; k < 3; k++) {
          D[p + k] = D[p + k] * (1 - a) + Math.min(255, (R[p + k] * ta[k]) / (tr[k] || 1)) * a;
        }
      }
      ctx.putImageData(face, 0, 0);
    } catch (e) {
      console.warn("Avatar Lab: beard removal", e.message);
    }
  }
  const layer = entry.paint ? await fetchBitmap(`beards/layers/${entry.id}.png`) : null;
  if (layer) {
    ctx.drawImage(layer, 0, 0, w, h);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = tex.flipY;
  t.colorSpace = tex.colorSpace;
  t.wrapS = tex.wrapS;
  t.wrapT = tex.wrapT;
  t.channel = tex.channel;
  head.material = head.material.clone();
  head.material.map = t;
  if (source) {
    attachBeardMesh(head, source);
  }
  // From here on the new beard is the avatar's own.
  state.flags.beardMap = entry.paint ? entry.map : null;
}

// Fills the beard picker for the current avatar (adult men): own beard, then every other beard.
export async function fillBeardSelect(select, avatarName) {
  if (!select) {
    return;
  }
  const id = avatarId(avatarName);
  let styles = [];
  try {
    styles = await loadBeardStyles();
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
  }
  const hasOwn = styles.some((s) => s.id === id);
  select.innerHTML = "";
  select.add(new Option(fromPreset(hasOwn ? displayName("beards", id, "Beard") : "No beard"), ""));
  select.options[0].dataset.thumb = hasOwn ? id : "none";
  // "No beard" sits in the same picker (Elie, 4 Dec: one beard control); offered when the preset has a beard.
  if (hasOwn || state.flags.beardMap) {
    select.add(new Option("No beard", "none"));
  }
  for (const s of styles) {
    if (s.id !== id) {
      if (!hiddenOption("beards", s.id) || s.id === state.settings.beardStyle) {
        select.add(new Option(displayName("beards", s.id, s.label), s.id));
      }
    }
  }
  select.value = state.settings.beard === "none" && !state.settings.beardStyle ? "none" : state.settings.beardStyle || "";
  if (select.selectedIndex < 0) {
    select.value = "";
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Glasses: optional, and any glasses on anyone.
//   kits/glasses_styles.json   id (source avatar), sex, mesh name in kits/glasses.json, the avatars that wear it,
//                              and maleOffset: RPM wears the same glasses 9 cm higher and 1.5 cm further back on men
//   kits/glasses.json          the glasses meshes, in the bind pose of their source sex, Head bone only
// settings.glasses: "" keeps the avatar's own (or none), "none" removes them, an id puts those glasses on.

let glassesCatalogue = null;

export function loadGlassesStyles() {
  if (!glassesCatalogue) {
    glassesCatalogue = fetch("kits/glasses_styles.json")
      .then((r) => {
        if (!r.ok) {
          throw new Error("glasses: HTTP " + r.status);
        }
        return r.json();
      })
      .catch((e) => {
        glassesCatalogue = null;
        throw e;
      });
  }
  return glassesCatalogue;
}

export async function applyGlassesStyle(gltf) {
  const style = state.settings.glasses || "";
  if (!style) {
    return;
  }
  let head = null;
  const own = [];
  gltf.scene.traverse((o) => {
    if (o.isMesh && o.name === "Wolf3D_Head") {
      head = o;
    } else if (o.isMesh && /Glasses/i.test(o.name)) {
      own.push(o);
    }
  });
  if (!head || !head.isSkinnedMesh) {
    return;
  }
  if (style === "none") {
    own.forEach((m) => m.removeFromParent());
    return;
  }
  let cat;
  let source = null;
  try {
    cat = await loadGlassesStyles();
    const entry = cat.styles.find((s) => s.id === style);
    if (!entry) {
      return;
    }
    const kit = await loadKit("kits/glasses.json");
    source = kit.scene.getObjectByName(entry.mesh);
    if (!source) {
      return;
    }
    const male = !!state.flags.male;
    const o = cat.maleOffset || [0, 0.09, -0.015];
    let offset = null;
    if (male && entry.sex === "f") {
      offset = o;
    } else if (!male && entry.sex === "m") {
      offset = o.map((v) => -v);
    }
    own.forEach((m) => m.removeFromParent());
    attachHairMesh(head, source, "Wolf3D_Glasses", offset);
  } catch (e) {
    console.warn("Avatar Lab: glasses", e.message);
  }
}

// Fills the glasses picker: own glasses (or none), no glasses, then every glasses model.
export async function fillGlassesSelect(select, avatarName, hasOwn) {
  if (!select) {
    return;
  }
  const id = avatarId(avatarName);
  let cat = { styles: [] };
  try {
    cat = await loadGlassesStyles();
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
  }
  select.innerHTML = "";
  const ownG = hasOwn && cat.styles.find((s) => s.id === id || s.also.includes(id));
  select.add(new Option(fromPreset(ownG ? displayName("glasses", ownG.id, ownG.label) : hasOwn ? "Glasses" : "No glasses"), ""));
  select.options[0].dataset.thumb = ownG ? ownG.id : hasOwn ? "" : "none";
  if (hasOwn) {
    select.add(new Option("No glasses", "none"));
  }
  for (const s of cat.styles) {
    if (s.id === id || s.also.includes(id)) {
      continue;
    }
    if (hiddenOption("glasses", s.id) && s.id !== state.settings.glasses) {
      continue;
    }
    select.add(new Option(displayName("glasses", s.id, s.label), s.id));
  }
  select.value = state.settings.glasses || "";
}
