// Loading an avatar: fetching the (gzipped, base64) avatar files, applying the outfit and face kits,
// setting the model up in the scene.

import { GLTFLoader } from "../vendor/three-r187.js";
import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { applyFaceSliders, playSelectedAnimation } from "./animation.js";
import {
  addFaceShapeTargets,
  applyAgeProportions,
  applyGownKit,
  captureAgeRig,
  OUTFIT_KITS,
  postureState,
} from "./body.js";
import { FaceIdle } from "./face-idle.js";
import {
  applyBeardStyle,
  applyGlassesStyle,
  applyHairstyle,
  fillBeardSelect,
  fillGlassesSelect,
  fillHairstyleSelect,
} from "./hair.js";
import { Personaliser, applySettings } from "./personaliser.js";
import { scene } from "./scene.js";
import { applyBeard, setupBeardMeshTexture, setupEyeTexture } from "./textures.js";
import { applyFaceShape, composeFaceTexture, fillFacePickers } from "./faces.js";
import { setStatus, syncControls } from "./ui.js";
import { byId } from "./util.js";

export const gltfLoader = new GLTFLoader();

export function disposeModel() {
  if (state.model) {
    if (state.mixer) {
      state.mixer.stopAllAction();
    }
    scene.remove(state.model);
    if (state.skeletonHelper) {
      scene.remove(state.skeletonHelper);
    }
    state.model.traverse((s) => {
      if (s.geometry) {
        s.geometry.dispose();
      }
    });
    state.model =
      state.mixer =
      state.action =
      state.skeletonHelper =
      state.faceIdle =
      state.perso =
        null;
    postureState.clear();
  }
}

export function setupModel(s, e) {
  disposeModel();
  state.model = s.scene;
  removeStrayObjects(state.model);
  scene.add(state.model);
  state.avatarName = e;
  restTransforms.clear();
  state.model.traverse((o) => {
    restTransforms.set(o, {
      p: o.position.clone(),
      q: o.quaternion.clone(),
      s: o.scale.clone(),
    });
  });
  let t = 0;
  let n = 0;
  let i = 0;
  state.model.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      let a = o.geometry;
      t += (a.index ? a.index.count : a.attributes.position.count) / 3;
      if (o.morphTargetDictionary) {
        n = Math.max(n, Object.keys(o.morphTargetDictionary).length);
      }
    }
    if (o.isBone) {
      i++;
    }
  });
  let r = new THREE.Box3().setFromObject(state.model);
  state.mixer = new THREE.AnimationMixer(state.model);
  state.skeletonHelper = new THREE.SkeletonHelper(state.model);
  state.skeletonHelper.visible = byId("skel").checked;
  scene.add(state.skeletonHelper);
  byId("info").textContent =
    `${e} \xB7 ${Math.round(t).toLocaleString("en")} triangles \xB7 ${i} bones \xB7 ${n} morph targets \xB7 ${(r.max.y - r.min.y).toFixed(2)} m`;
  captureAgeRig();
  setupBeardMeshTexture();
  state.perso = new Personaliser(state.model);
  setupEyeTexture();
  applyAgeProportions();
  applySettings();
  applyBeard();
  state.faceIdle = new FaceIdle(state.model);
  state.faceIdle.enabled = byId("faceidle").checked;
  applyFaceSliders();
  playSelectedAnimation();
}

export const blobTextCache = {};

export const gzipPayloadCache = {};

export async function fetchBase64Slice(u, a, b) {
  if (!blobTextCache[u]) {
    try {
      let r = await fetch(u, {
        headers: {
          Range: "bytes=" + a + "-" + (b - 1),
        },
      });
      if (r.status === 206) {
        let x = await r.text();
        if (x.length === b - a && /^[A-Za-z0-9+/=]+$/.test(x)) {
          return x;
        }
      } else if (r.ok) {
        blobTextCache[u] = r.text();
      }
    } catch {}
    if (!blobTextCache[u]) {
      blobTextCache[u] = fetch(u).then((r) => {
        if (!r.ok) {
          throw new Error("HTTP " + r.status);
        }
        return r.text();
      });
    }
  }
  try {
    return (await blobTextCache[u]).slice(a, b);
  } catch (r) {
    throw (delete blobTextCache[u], r);
  }
}

// Decoded .glb bytes per URL (avatars and kits). Hairstyle, outfit, beard, glasses and face-shape changes rebuild the
// avatar from its file, plus a kit for outfits; without this cache every rebuild decoded the base64 and gunzipped the
// files again (about a fifth of a rebuild), and refetched avatars that live on Wonda's server. A small LRU: kits are
// reused on every rebuild, avatars while they are the current preset (a few MB each).
const GLB_CACHE_MAX = 14;
const glbBufferCache = new Map();

function cachedGlb(key, make) {
  let p = glbBufferCache.get(key);
  if (p) {
    glbBufferCache.delete(key); // most recently used goes last
    glbBufferCache.set(key, p);
  } else {
    p = make();
    glbBufferCache.set(key, p);
    p.catch(() => {
      if (glbBufferCache.get(key) === p) {
        glbBufferCache.delete(key);
      }
    });
    while (glbBufferCache.size > GLB_CACHE_MAX) {
      glbBufferCache.delete(glbBufferCache.keys().next().value);
    }
  }
  // a copy for each parse: GLTFLoader's attributes are views on the buffer, and the Lab edits some in place
  return p.then((b) => b.slice(0));
}

export function fetchAvatarGlb(s) {
  return cachedGlb(s, () => decodeAvatarGlb(s));
}

// A plain .glb by URL (the avatars on Wonda's content server, a dropped file).
export function fetchPlainGlb(s) {
  return cachedGlb(s, () =>
    fetch(s).then((r) => {
      if (!r.ok) {
        throw new Error("HTTP " + r.status);
      }
      return r.arrayBuffer();
    }),
  );
}

async function decodeAvatarGlb(s) {
  let [u, h] = s.split("#");
  let m = h && /^r=(\d+)-(\d+)$/.exec(h);
  if (!gzipPayloadCache[s]) {
    gzipPayloadCache[s] = m
      ? fetchBase64Slice(u, +m[1], +m[2])
      : fetch(s)
          .then((r) => r.json())
          .then((j) => j.gz);
  }
  let e;
  try {
    e = await gzipPayloadCache[s];
  } catch (r) {
    throw (delete gzipPayloadCache[s], r);
  }
  let t = Uint8Array.from(atob(e), (n) => n.charCodeAt(0));
  return await new Response(
    new Blob([t]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

// After an avatar has been on screen for a few seconds: download and decode, in idle time, the kits a switch of that
// sex may need (hair, outfits, glasses, beards), so the first hairstyle or outfit change does not wait for a
// 0.5-3.5 MB file. Parsing stays lazy (it happens on first use, as before). Once per sex per page; the delay keeps
// users who jump straight to another preset from downloading the kits of a sex they don't use.
const prefetchedSexes = new Set();
let prefetchTimer = 0;

function prefetchKits() {
  clearTimeout(prefetchTimer);
  prefetchTimer = setTimeout(prefetchKitsNow, 4000);
}

function prefetchKitsNow() {
  const male = !!(state.flags && state.flags.male);
  const key = male ? "m" : "f";
  if (prefetchedSexes.has(key)) {
    return;
  }
  prefetchedSexes.add(key);
  const urls = [male ? "kits/hair_male.json" : "kits/hair_female.json"];
  for (const k of Object.values(OUTFIT_KITS)) {
    urls.push(male ? k.male : k.female);
  }
  urls.push("kits/glasses.json");
  if (male) {
    urls.push("kits/beard_male.json");
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  const next = () => {
    const u = urls.shift();
    if (!u) {
      return;
    }
    // with a timeout: the render loop can keep the browser from ever being idle
    idle(
      () => {
        fetchAvatarGlb(u)
          .catch(() => {})
          .then(next);
      },
      { timeout: 2000 },
    );
  };
  next();
}
/* Outfit options for any avatar (hospital gown, doctor): applyGownKit swaps the avatar's body and
  clothes for the shared outfit kit of its gender while the avatar loads, before the Lab sets it up,
  so body size, pregnancy, child stages, colours and export treat it like any outfit. */

export async function loadAvatar(s, e) {
  setStatus("Loading avatar\u2026");
  try {
    let __g = /\.json(#|$)|\/_blob\//i.test(s)
      ? await gltfLoader.parseAsync(await fetchAvatarGlb(s), "")
      : await gltfLoader.parseAsync(await fetchPlainGlb(s), /^https?:/i.test(s) ? s.slice(0, s.lastIndexOf("/") + 1) : "");
    state.facesMode = true;
    state.faces = null;
    await applyFaceShape(__g);
    await applyGownKit(__g);
    await applyHairstyle(__g, e);
    await applyBeardStyle(__g, e);
    state.avatarName = e;
    await composeFaceTexture(__g);
    // whether the avatar comes with glasses of its own (for the glasses picker), before any are swapped
    state.ownGlasses = false;
    __g.scene.traverse((o) => {
      if (o.isMesh && /Glasses/i.test(o.name)) {
        state.ownGlasses = true;
      }
    });
    await applyGlassesStyle(__g);
    await addFaceShapeTargets(__g);
    setupModel(__g, e);
    syncControls();
    fillHairstyleSelect(byId("hairstyle"), e);
    fillBeardSelect(byId("beardstyle"), e);
    fillGlassesSelect(byId("glasses"), e, state.ownGlasses);
    fillFacePickers();
    if (state.perso && !state.perso.ok) {
      byId("info").textContent +=
        " · single-mesh file: skin, hair, wrinkle and pregnancy edits unavailable";
    }
    setStatus("");
    prefetchKits();
  } catch (t) {
    setStatus("Could not load " + e + ": " + t.message);
  }
}

export const restTransforms = new Map();

export function removeStrayObjects(r) {
  let x = [];
  r.traverse((o) => {
    if ((o.isMesh && !o.isSkinnedMesh) || /icosphere/i.test(o.name || "")) {
      x.push(o);
    }
  });
  x.forEach((o) => {
    console.warn("Avatar Lab: removed stray object", o.name);
    o.removeFromParent();
  });
  return x.length;
}
