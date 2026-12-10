// Body shape: outfit kits (hospital gown, doctor), face size targets, pregnancy, body size, child proportions, arm
// clearance and posture.

import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { fetchAvatarGlb, gltfLoader, loadAvatar, restTransforms } from "./avatar.js";
import { applySettings } from "./personaliser.js";
import { AGE_STAGES, applyStageAge, isChildStage, outfitAllowed, pregnancyAllowed } from "./state.js";
import { applyBeard } from "./textures.js";
import { syncControls } from "./ui.js";
import { addMorphTarget, base64ToFloat32, bindPosition, byId, smoothstep } from "./util.js";

export function sampleNeckColour(head) {
  try {
    let mp = head.material && head.material.map;
    let im = mp && mp.image;
    if (!im) {
      return null;
    }
    let c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    let x = c.getContext("2d", {
      willReadFrequently: true,
    });
    x.drawImage(im, 0, 0);
    let D = x.getImageData(0, 0, c.width, c.height).data;
    let g = head.geometry;
    let P = g.attributes.position;
    let U = g.attributes.uv;
    let y0 = 1 / 0;
    for (let i = 0; i < P.count; i++) {
      y0 = Math.min(y0, P.getY(i));
    }
    let R = [];
    let G = [];
    let B = [];
    for (let i = 0; i < P.count; i++) {
      if (P.getY(i) >= y0 + 0.025) {
        continue;
      }
      let px = Math.min(c.width - 1, Math.max(0, Math.floor(U.getX(i) * c.width)));
      let py = Math.min(c.height - 1, Math.max(0, Math.floor(U.getY(i) * c.height)));
      let k = (py * c.width + px) * 4;
      R.push(D[k]);
      G.push(D[k + 1]);
      B.push(D[k + 2]);
    }
    let md = (a) => {
      a.sort((p, q) => p - q);
      return a[a.length >> 1] || 0;
    };
    return R.length ? [md(R), md(G), md(B)] : null;
  } catch (e) {
    return null;
  }
}

export function deformGownPregnancy(K, d, f, e) {
  let H = K.bind.Hips;
  let S1 = K.bind.Spine1;
  let ya = H.y + 0.015;
  let yt = S1.y + 0.03;
  let yb = ya - 0.13;
  let A0 = 0.12;
  let ax = 0.19;
  let tp = 0.2;
  let A = e * A0;
  let zf = K.$$zf;
  if (!zf || zf.src !== d) {
    let mn = 1 / 0;
    let mx = -1 / 0;
    for (let k = 1; k < d.length; k += 3) {
      mn = Math.min(mn, d[k]);
      mx = Math.max(mx, d[k]);
    }
    let nb = Math.ceil((mx - mn) / 0.01) + 1;
    let a = new Float32Array(nb).fill(-1 / 0);
    for (let k = 0; k < d.length; k += 3) {
      if (Math.abs(d[k]) < 0.05) {
        let b = Math.round((d[k + 1] - mn) / 0.01);
        a[b] = Math.max(a[b], d[k + 2]);
      }
    }
    let v = null;
    for (let b = 0; b < nb; b++) {
      if (isFinite(a[b])) {
        v = a[b];
      } else if (v != null) {
        a[b] = v;
      }
    }
    v = null;
    for (let b = nb - 1; b >= 0; b--) {
      if (isFinite(a[b])) {
        v = a[b];
      } else {
        a[b] = v == null ? 0 : v;
      }
    }
    zf = K.$$zf = {
      src: d,
      mn,
      a,
    };
  }
  let Z = (y) => {
    let t = (y - zf.mn) / 0.01;
    let n = zf.a.length - 1;
    let b = Math.max(0, Math.min(n, Math.floor(t)));
    let c = Math.min(n, b + 1);
    let u = Math.min(1, Math.max(0, t - b));
    return zf.a[b] * (1 - u) + zf.a[c] * u;
  };
  let za = Z(ya);
  let ST = gownSizeTargets(K);
  for (let k = 0; k < d.length; k += 3) {
    let x = d[k];
    let y = d[k + 1];
    let z = d[k + 2];
    f[k] += gownFlankBulge(K, ST, k, x, y, z, e, yt, ya, yb);
    let wz = smoothstep(H.z - 0.06, H.z + 0.06, z);
    if (wz <= 0) {
      continue;
    }
    let l = 1 - (x / ax) * (x / ax);
    if (l <= 0) {
      continue;
    }
    l = Math.pow(l, 0.75);
    let D =
      y >= ya
        ? A * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, (y - ya) / (yt - ya)), 2)), 1.2)
        : Math.max(0, A + za - Z(y) - tp * (ya - y));
    f[k + 2] += D * l * wz;
  }
}

/* Outfit kits: an outfit option swaps the avatar's body and clothes for the shared kit of its gender while
   the avatar loads (hospital gown, doctor's coat, nurse scrubs). Each kit carries the wondaThin / wondaLarge body size targets.
   ownBodyMap: the kit's Wolf3D_Body uses the standard RPM body UVs, so the avatar's own body texture fits;
   otherwise the body (neck, wrists) is painted the avatar's skin colour sampled at the neck. */
export const OUTFIT_KITS = {
  gown: { female: "kits/gown_female.json", male: "kits/gown_male.json", label: "hospital gown", ownBodyMap: true },
  scrubs: { female: "kits/scrubs_female.json", male: "kits/scrubs_male.json", label: "doctor outfit", ownBodyMap: false },
  nurse: { female: "kits/nurse_female.json", male: "kits/nurse_male.json", label: "nurse outfit", ownBodyMap: false, skinShade: true },
  // 7 Dec 2026: first everyday outfit kit (RPM tshirt-01 + pants-casual-01 + tennis-casual-02, real Thin/Medium/Large;
  // built by pipeline/outfit_kits/build_outfit_kit.py). All ages and pregnancy allowed.
  tshirt: { female: "kits/tshirt_female.json", male: "kits/tshirt_male.json", label: "T-shirt outfit", ownBodyMap: true },
  // 8 Dec 2026: RPM hoodie-01-default / jacket-occasionwear-01 with the T-shirt's trousers and trainers
  // (pipeline/outfit_kits/sources.json: which sizes are real and which are guessed).
  hoodie: { female: "kits/hoodie_female.json", male: "kits/hoodie_male.json", label: "hoodie outfit", ownBodyMap: true },
  cardigan: { female: "kits/cardigan_female.json", male: "kits/cardigan_male.json", label: "cardigan outfit", ownBodyMap: true },
  // 10 Dec 2026: first Business kit, RPM fixed sets (women outfit-classic-06 = Female020_Shirt's, men outfit-classic-07 =
  // Male018_Shirt's) with their own trousers and shoes, real Thin/Medium/Large. The set's body has its own UVs: skin
  // colour painted, as for the Doctor.
  shirt: { female: "kits/shirt_female.json", male: "kits/shirt_male.json", label: "shirt outfit", ownBodyMap: false },
};

export function outfitKit() {
  return OUTFIT_KITS[state.settings.outfit || ""] || null;
}

export async function applyGownKit(g) {
  let kit = outfitKit();
  if (!kit) {
    return;
  }
  let S = g.scene;
  let head = null;
  let old = [];
  let bones = {};
  S.traverse((o) => {
    if (o.isBone) {
      bones[o.name] = o;
    }
    if (!o.isMesh) {
      return;
    }
    let n = o.name || "";
    if (n === "Wolf3D_Head") {
      head = o;
    } else if (n === "Wolf3D_Body" || /^Wolf3D_Outfit_/.test(n)) {
      old.push(o);
    }
  });
  if (!head || !head.isSkinnedMesh) {
    throw new Error(kit.label + " needs an avatar with a separate head");
  }
  let K = (
    await gltfLoader.parseAsync(
      await fetchAvatarGlb(state.flags.male ? kit.male : kit.female),
      "",
    )
  ).scene;
  let add = [];
  K.traverse((o) => {
    if (o.isMesh && o.name !== "Wolf3D_Head") {
      add.push(o);
    }
  });
  let ob = old.find((o) => o.name === "Wolf3D_Body");
  let bmap =
    kit.ownBodyMap && ob && ob.material && ob.material.map && ob.material.map.image ? ob.material.map : null;
  let nc = bmap ? null : sampleNeckColour(head);
  let par = head.parent;
  for (let m of add) {
    let sk = m.skeleton;
    let nb = sk.bones.map((b) => bones[b.name]);
    if (nb.some((b) => !b)) {
      throw new Error(kit.label + ": skeleton does not match");
    }
  }
  old.forEach((o) => o.removeFromParent());
  for (let m of add) {
    let sk = m.skeleton;
    let nb = sk.bones.map((b) => bones[b.name]);
    let ns = new sk.constructor(
      nb,
      sk.boneInverses.map((x) => x.clone()),
    );
    m.removeFromParent();
    par.add(m);
    m.bind(ns, m.bindMatrix);
    if (m.name === "Wolf3D_Body" && m.material && m.material.map) {
      let mt = (m.material = m.material.clone());
      let km = mt.map;
      if (bmap) {
        mt.map = bmap;
      } else if (nc && kit.skinShade && km.image) {
        // the kit's body map is a grey shading ramp (darker V-neck, lighter arms): tint it with the skin colour
        let im = km.image;
        let c = document.createElement("canvas");
        c.width = im.width;
        c.height = im.height;
        let x = c.getContext("2d");
        x.drawImage(im, 0, 0);
        x.globalCompositeOperation = "multiply";
        x.fillStyle = "rgb(" + nc.join(",") + ")";
        x.fillRect(0, 0, c.width, c.height);
        let t = new km.constructor(c);
        t.colorSpace = km.colorSpace;
        t.flipY = km.flipY;
        t.needsUpdate = true;
        mt.map = t;
      } else if (nc) {
        let c = document.createElement("canvas");
        c.width = c.height = 2;
        let x = c.getContext("2d");
        x.fillStyle = "rgb(" + nc.join(",") + ")";
        x.fillRect(0, 0, 2, 2);
        let t = new km.constructor(c);
        t.colorSpace = km.colorSpace;
        t.flipY = km.flipY;
        t.needsUpdate = true;
        mt.map = t;
      }
    }
  }
  state.flags.body = true;
}

export const faceKitCache = {};

export function loadFaceKit(male) {
  let u = male ? "kits/face_male.json" : "kits/face_female.json";
  return (
    faceKitCache[u] ||
    (faceKitCache[u] = fetch(u)
      .then((r) => {
        if (!r.ok) {
          throw new Error("face shapes: HTTP " + r.status);
        }
        return r.json();
      })
      .then((j) => ({
        thin: base64ToFloat32(j.thin),
        large: base64ToFloat32(j.large),
      }))
      .catch((e) => {
        delete faceKitCache[u];
        throw e;
      }))
  );
}
/* Face size (all avatars) and, in the gown, the neck ring that follows body size.
   The head's Thin/Large change is split by height: the neck ring follows the body (wondaThin/wondaLarge, gown only),
   the rest of the face follows the Face option (wondaFaceThin/wondaFaceLarge). Hair, beards, glasses and hats get
   a horizontal radial push equal to the head's mean outward change at the same height. */

export /* Face size (all avatars) and, in the gown, the neck ring that follows body size.
   The head's Thin/Large change is split by height: the neck ring follows the body (wondaThin/wondaLarge, gown only),
   the rest of the face follows the Face option (wondaFaceThin/wondaFaceLarge). Hair, beards, glasses and hats get
   a horizontal radial push equal to the head's mean outward change at the same height. */
async function addFaceShapeTargets(g) {
  let S = g.scene;
  let head = null;
  let att = [];
  S.traverse((o) => {
    if (!o.isMesh) {
      return;
    }
    let n = o.name || "";
    if (n === "Wolf3D_Head") {
      head = o;
    } else if (
      !/^(EyeLeft|EyeRight|Wolf3D_Teeth|Wolf3D_Body)$/.test(n) &&
      !/^Wolf3D_Outfit_/.test(n)
    ) {
      att.push(o);
    }
  });
  if (!head || !head.isSkinnedMesh) {
    return;
  }
  let ma = head.geometry.morphAttributes.position;
  if (!ma || !ma.length) {
    return;
  }
  let A = ma[0].constructor;
  let hp = head.geometry.attributes.position;
  let N = hp.count;
  let FD;
  try {
    FD = await loadFaceKit(!!state.flags.male);
  } catch (e) {
    console.warn("Avatar Lab:", e.message);
    return;
  }
  if (FD.thin.length !== N * 3) {
    return;
  }
  let gown = !!outfitKit(); // outfit kits: the neck ring follows body size
  let hy = new Float32Array(N);
  let ux = new Float32Array(N);
  let uz = new Float32Array(N);
  let ymin = 1 / 0;
  let ymax = -1 / 0;
  for (let i = 0; i < N; i++) {
    let x = hp.getX(i);
    let z = hp.getZ(i);
    let r = Math.hypot(x, z) || 1e-9;
    hy[i] = hp.getY(i);
    ux[i] = x / r;
    uz[i] = z / r;
    ymin = Math.min(ymin, hy[i]);
    ymax = Math.max(ymax, hy[i]);
  }
  let push = (src, nm) => {
    let rad = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      rad[i] = src[i * 3] * ux[i] + src[i * 3 + 2] * uz[i];
    }
    for (let m of att) {
      let p = m.geometry && m.geometry.attributes.position;
      if (!p) {
        continue;
      }
      let out = new Float32Array(p.count * 3);
      let cache = new Map();
      let any = false;
      for (let j = 0; j < p.count; j++) {
        let x = p.getX(j);
        let y = p.getY(j);
        let z = p.getZ(j);
        let yy = Math.min(ymax, Math.max(ymin, y));
        let key = Math.round(yy * 1000);
        let mv = cache.get(key);
        if (mv === undefined) {
          let s = 0;
          let c = 0;
          for (let i = 0; i < N; i++) {
            if (Math.abs(hy[i] - yy) < 0.006) {
              s += rad[i];
              c++;
            }
          }
          mv = c ? s / c : 0;
          cache.set(key, mv);
        }
        if (mv) {
          let r = Math.hypot(x, z) || 1e-9;
          out[j * 3] = (x / r) * mv;
          out[j * 3 + 2] = (z / r) * mv;
          any = true;
        }
      }
      if (any) {
        addMorphTarget(m, nm, out, A);
      }
    }
  };
  for (let [k, nm] of [
    ["thin", "Thin"],
    ["large", "Large"],
  ]) {
    let D = FD[k];
    let face = new Float32Array(D.length);
    let neck = new Float32Array(D.length);
    for (let i = 0; i < N; i++) {
      let w = smoothstep(0.02, 0.05, hy[i] - ymin);
      for (let c = 0; c < 3; c++) {
        face[i * 3 + c] = D[i * 3 + c] * w;
        neck[i * 3 + c] = D[i * 3 + c] * (1 - w);
      }
    }
    addMorphTarget(head, "wondaFace" + nm, face, A);
    push(face, "wondaFace" + nm);
    if (gown) {
      addMorphTarget(head, "wonda" + nm, neck, A);
      push(neck, "wonda" + nm);
    }
  }
}
/* Pregnancy in regular clothes: the same dome as in the gown, curving back in under the belly. */

export /* Pregnancy in regular clothes: the same dome as in the gown, curving back in under the belly. */
function deformClothesPregnancy(K, d, f, e) {
  let H = K.bind.Hips;
  let S1 = K.bind.Spine1;
  let ya = H.y + 0.015;
  let yt = S1.y + 0.03;
  let yb = ya - 0.13;
  let A0 = 0.12;
  let ax = 0.19;
  let A = e * A0;
  for (let k = 0; k < d.length; k += 3) {
    let x = d[k];
    let y = d[k + 1];
    let z = d[k + 2];
    f[k] += pregnancyFlankBulge(K, x, y, z, e, yt, ya, yb);
    let wz = smoothstep(H.z - 0.06, H.z + 0.06, z);
    if (wz <= 0) {
      continue;
    }
    let l = 1 - (x / ax) * (x / ax);
    if (l <= 0) {
      continue;
    }
    l = Math.pow(l, 0.75);
    let t = y >= ya ? (y - ya) / (yt - ya) : (ya - y) / (ya - yb);
    if (t >= 1) {
      continue;
    }
    f[k + 2] += A * Math.pow(1 - t * t, 1.2) * l * wz;
  }
}

export const POSTURE_BONES = [
  ["Spine", 22],
  ["Spine1", 16],
  ["Spine2", 18],
  ["Neck", -22],
  ["Head", -38],
  ["LeftArm", -48],
  ["RightArm", -48],
];

export const postureState = new Map();

export const _postureParentQ = new THREE.Quaternion();

export const _postureRotQ = new THREE.Quaternion();

export const _xAxis = new THREE.Vector3(1, 0, 0);

export function captureAgeRig() {
  state.ageRig = null;
  armState.clear();
  let H = state.model.getObjectByName("Head");
  let m = null;
  state.model.traverse((o) => {
    if (o.isSkinnedMesh && !m) {
      m = o;
    }
  });
  if (!H || !m) {
    return;
  }
  let A =
    state.model.getObjectByName("Armature") ||
    (state.model.children.length === 1 ? state.model.children[0] : null);
  let h = bindPosition(m, "Head");
  let k = bindPosition(m, "Neck");
  if (!A || !h || !k) {
    return;
  }
  let L = state.model.getObjectByName("LeftShoulder");
  let R = state.model.getObjectByName("RightShoulder");
  let b = new THREE.Box3().setFromObject(state.model);
  state.ageRig = {
    A,
    H,
    L,
    R,
    aS: A.scale.clone(),
    hP: H.position.clone(),
    hS: H.scale.clone(),
    lS: L && L.scale.clone(),
    rS: R && R.scale.clone(),
    y0: h.y,
    n0: h.distanceTo(k),
    hgt: b.max.y - b.min.y,
  };
}

export function applyAgeProportions() {
  if (!state.ageRig || !state.model) {
    return;
  }
  let k = AGE_STAGES[state.settings.stage] || {};
  let z = state.ageRig;
  let { A, H, L, R } = z;
  A.scale.copy(z.aS);
  H.position.copy(z.hP);
  H.scale.copy(z.hS);
  if (L) {
    L.scale.copy(z.lS);
  }
  if (R) {
    R.scale.copy(z.rS);
  }
  let t = z.hgt;
  if (k.y) {
    H.position.multiplyScalar(k.n);
    if (L) {
      L.scale.y *= k.s;
    }
    if (R) {
      R.scale.y *= k.s;
    }
    let f = k.y / (z.y0 - (1 - k.n) * z.n0);
    A.scale.multiplyScalar(f);
    H.scale.multiplyScalar(k.c / f);
    t = k.y + k.c * (z.hgt - z.y0);
  }
  if (k.h) {
    A.scale.multiplyScalar(k.h);
    t = z.hgt * k.h;
  }
  state.exportHeight = +t.toFixed(2);
  for (let o of [A, H, L, R]) {
    if (!o) {
      continue;
    }
    let q = restTransforms.get(o);
    if (q) {
      q.p.copy(o.position);
      q.s.copy(o.scale);
    }
    if (o.userData.rest) {
      o.userData.rest.p.copy(o.position);
    }
  }
  let e = byId("info");
  if (e) {
    e.textContent = e.textContent.replace(/[\d.]+ m(?= ·|$)/, t.toFixed(2) + " m");
  }
}

export function setStage(t) {
  if (AGE_STAGES[t]) {
    state.settings.stage = t;
    applyStageAge();
    if (!pregnancyAllowed()) {
      state.settings.pregnancy = 0;
    }
    if (isChildStage()) {
      if (!outfitAllowed(state.settings.outfit)) {
        // the doctor outfit is not offered for children and teens: back to the avatar's own clothes (Person wins)
        const kit = OUTFIT_KITS[state.settings.outfit];
        document.dispatchEvent(
          new CustomEvent("lab:notice", {
            detail: "The " + (kit ? kit.label : "outfit") + " is for adults: back to the preset's outfit. Undo to go back.",
          }),
        );
        state.settings.outfit = "";
        let o = byId("avatar").selectedOptions[0];
        state.flags = o && o.dataset.flags ? JSON.parse(o.dataset.flags) : { pregnancy: true };
        syncControls();
        loadAvatar(byId("avatar").value, state.avatarName);
        return;
      }
    }
    syncControls();
    applyAgeProportions();
    applySettings();
    applyBeard();
  }
}

export /* Pregnancy, seen from the front: the flanks of the belly bulge sideways, strongly on Thin bodies, slightly on Medium,
   not at all on Large (where the waist is already as wide). Only x moves, so the side view is unchanged. */
function pregnancyFlankBulge(K, x, y, z, e, yt, ya, yb) {
  let b = Math.round(+K.params.body || 0);
  let kb = b < 0 ? 1 : b > 0 ? 0 : 0.45;
  if (!kb) {
    return 0;
  }
  let H = K.bind.Hips;
  let ax = Math.abs(x);
  let t = y >= ya ? (y - ya) / (yt - ya) : (ya - y) / (ya - yb);
  if (t >= 1) {
    return 0;
  }
  let Dn = Math.pow(1 - t * t, 1.2);
  let fl = smoothstep(0.03, 0.1, ax) * (1 - smoothstep(0.17, 0.26, ax));
  let wl = smoothstep(H.z - 0.1, H.z - 0.02, z);
  return Math.sign(x) * e * 0.045 * kb * Dn * fl * wl;
}

/* Pregnancy in the gown, seen from the front: the flanks of the belly widen towards the Large gown's width at the same
   point (90% of the gap), never past it. Body size is added after the pregnancy, so a fixed widening per size let a
   pregnant Thin end up wider than a pregnant Medium; this keeps Thin <= Medium <= Large. Large does not widen.
   Falls back to the fixed widening if the kit has no size targets. */
function gownSizeTargets(K) {
  let m = K.meshes && K.meshes.Wolf3D_Outfit_Top;
  let D = m && m.morphTargetDictionary;
  let ma = m && m.geometry.morphAttributes.position;
  if (!D || !ma || D.wondaThin == null || D.wondaLarge == null) {
    return null;
  }
  let mb = K.geo.Wolf3D_Outfit_Top && K.geo.Wolf3D_Outfit_Top.mb;
  let arr = (i) => (mb ? mb[i] : ma[i].array);
  return { thin: arr(D.wondaThin), large: arr(D.wondaLarge) };
}

function gownFlankBulge(K, T, k, x, y, z, e, yt, ya, yb) {
  if (!T) {
    return pregnancyFlankBulge(K, x, y, z, e, yt, ya, yb);
  }
  let b = Math.max(-1, Math.min(1, +K.params.body || 0));
  let sx = Math.sign(x);
  let dc = b < 0 ? -b * T.thin[k] : b * T.large[k];
  let gap = sx * (T.large[k] - dc);
  if (!(gap > 0)) {
    return 0;
  }
  let H = K.bind.Hips;
  let ax = Math.abs(x);
  let t = y >= ya ? (y - ya) / (yt - ya) : (ya - y) / (ya - yb);
  if (t >= 1) {
    return 0;
  }
  let Dn = Math.pow(1 - t * t, 1.2);
  let fl = smoothstep(0.03, 0.1, ax) * (1 - smoothstep(0.17, 0.26, ax));
  let wl = smoothstep(H.z - 0.1, H.z - 0.02, z);
  return sx * gap * 0.9 * e * Dn * fl * wl;
}

export function hasScaledBones() {
  let r = false;
  if (state.model) {
    state.model.traverse((o) => {
      if (
        (o.isBone || (state.ageRig && o === state.ageRig.A)) &&
        Math.max(Math.abs(o.scale.x - 1), Math.abs(o.scale.y - 1), Math.abs(o.scale.z - 1)) > 1e-4
      ) {
        r = true;
      }
    });
  }
  return r;
}

export function bakeBoneScales() {
  state.model.updateMatrixWorld(true);
  let ms = [];
  state.model.traverse((o) => {
    if (o.isSkinnedMesh) {
      ms.push(o);
    }
  });
  if (!ms.length) {
    return;
  }
  let M4 = state.model.matrixWorld.constructor;
  let M3 = ms[0].normalMatrix.constructor;
  let R = [];
  for (let m of ms) {
    let g = m.geometry;
    let sk = m.skeleton;
    let B = sk.bones.map(
      (b, i) =>
        new M4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]).multiply(m.bindMatrix)
          .elements,
    );
    let si = g.attributes.skinIndex;
    let sw = g.attributes.skinWeight;
    if (!si || !sw) {
      continue;
    }
    let n = g.attributes.position.count;
    let T = new Float32Array(n * 16);
    for (let v = 0; v < n; v++) {
      let o = v * 16;
      for (let k = 0; k < 4; k++) {
        let w = sw.getComponent(v, k);
        if (!w) {
          continue;
        }
        let e = B[si.getComponent(v, k)];
        for (let c = 0; c < 16; c++) {
          T[o + c] += w * e[c];
        }
      }
    }
    R.push({
      m,
      T,
      n,
    });
  }
  let W = new Map();
  let bs = new Set();
  ms.forEach((m) => m.skeleton.bones.forEach((b) => bs.add(b)));
  bs.forEach((b) => {
    let p = new THREE.Vector3();
    let q = new THREE.Quaternion();
    let c = new THREE.Vector3();
    b.matrixWorld.decompose(p, q, c);
    W.set(b, {
      p,
      q,
    });
  });
  let A = (state.ageRig && state.ageRig.A) || state.model.getObjectByName("Armature");
  if (A) {
    A.scale.set(1, 1, 1);
    A.updateWorldMatrix(true, false);
  }
  let L = new M4();
  let P = new M4();
  let one = new THREE.Vector3(1, 1, 1);
  state.model.traverse((o) => {
    let w = W.get(o);
    if (!w) {
      return;
    }
    P.copy(o.parent.matrixWorld).invert();
    L.compose(w.p, w.q, one).premultiply(P);
    L.decompose(o.position, o.quaternion, o.scale);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
  });
  let F = new M4();
  let N = new M3();
  let v = new THREE.Vector3();
  for (let { m, T, n } of R) {
    m.updateWorldMatrix(true, false);
    let iv = m.matrixWorld.clone().invert();
    let g = m.geometry;
    let at = g.attributes;
    let pos = at.position;
    let nor = at.normal;
    let tan = at.tangent;
    let mp = g.morphAttributes.position || [];
    let mnr = g.morphAttributes.normal || [];
    for (let k = 0; k < n; k++) {
      F.fromArray(T, k * 16).premultiply(iv);
      N.getNormalMatrix(F);
      v.fromBufferAttribute(pos, k).applyMatrix4(F);
      pos.setXYZ(k, v.x, v.y, v.z);
      if (nor) {
        v.fromBufferAttribute(nor, k).applyMatrix3(N).normalize();
        nor.setXYZ(k, v.x, v.y, v.z);
      }
      if (tan) {
        v.set(tan.getX(k), tan.getY(k), tan.getZ(k)).transformDirection(F);
        tan.setXYZ(k, v.x, v.y, v.z);
      }
      if (mp.length) {
        let Lm = new M3().setFromMatrix4(F);
        for (let a of mp) {
          v.fromBufferAttribute(a, k).applyMatrix3(Lm);
          a.setXYZ(k, v.x, v.y, v.z);
        }
      }
      for (let a of mnr) {
        v.fromBufferAttribute(a, k).applyMatrix3(N);
        a.setXYZ(k, v.x, v.y, v.z);
      }
    }
    for (let a of [pos, nor, tan, ...mp, ...mnr]) {
      if (a) {
        a.needsUpdate = true;
      }
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    m.skeleton.calculateInverses();
    m.bindMatrix.copy(m.matrixWorld);
    m.bindMatrixInverse.copy(m.matrixWorld).invert();
  }
}

export function loadJawWeights() {
  if (state.jawWeights === null) {
    try {
      let s = atob(window.__LAB_JAW);
      let a = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) {
        a[i] = s.charCodeAt(i);
      }
      state.jawWeights = new Float32Array(a.buffer);
    } catch {
      state.jawWeights = false;
    }
  }
  return state.jawWeights;
}

export function kidLandmarks(K) {
  if (K.$$kp !== undefined) {
    return K.$$kp;
  }
  let L = K.L;
  let g = K.geo;
  let mn = (a) => {
    let s = [0, 0, 0];
    for (let i = 0; i < a.length; i += 3) {
      s[0] += a[i];
      s[1] += a[i + 1];
      s[2] += a[i + 2];
    }
    let n = a.length / 3;
    return s.map((v) => v / n);
  };
  if (!L || !g.EyeLeft || !g.EyeRight || !g.Wolf3D_Head) {
    return (K.$$kp = null);
  }
  let el = mn(g.EyeLeft.base);
  let er = mn(g.EyeRight.base);
  let hb = g.Wolf3D_Head.base;
  let top = -1 / 0;
  for (let i = 1; i < hb.length; i += 3) {
    top = Math.max(top, hb[i]);
  }
  let s2 = K.bind.Spine2 || K.bind.Spine1;
  return (K.$$kp = {
    el,
    er,
    ey: (el[1] + er[1]) / 2,
    ez: (el[2] + er[2]) / 2,
    chin: L.chinY,
    ny: L.nose.y,
    nz: L.nose.z,
    my: L.mouth ? L.mouth.y : null,
    mz: L.mouth ? L.mouth.z : 0,
    top,
    s2y: s2 ? s2.y : null,
    s2z: s2 ? s2.z : 0,
  });
}

export function kidOffset(P, x, y, z, fem, o) {
  let K = P.k || 0;
  let EL = P.e || 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let wf = smoothstep(P.ez - 0.1, P.ez - 0.05, z);
  let wx = 1 - smoothstep(0.06, 0.085, Math.abs(x));
  let y0 = P.ey - 0.028;
  if (y < y0 && isFinite(P.chin) && P.chin < y0) {
    let u = Math.min(y0 - y, y0 - P.chin);
    let S = 0.17 * K;
    let f = u <= 0.015 ? (S * u * u) / 0.03 : S * (u - 0.0075);
    let fd = y < P.chin ? smoothstep(P.chin - 0.04, P.chin, y) : 1;
    dy += f * fd * wf * wx;
    dz -= 0.004 * K * Math.exp(-((x / 0.02) ** 2) - ((y - (P.chin + 0.012)) / 0.015) ** 2) * wf;
  }
  if (isFinite(P.nz)) {
    let wn =
      Math.exp(-((x / 0.017) ** 2) - ((y - P.ny) / 0.022) ** 2) *
      smoothstep(P.nz - 0.035, P.nz - 0.012, z);
    if (wn > 1e-4) {
      dz -= 0.3 * K * wn * Math.max(0, z - (P.nz - 0.03));
      dy += 0.0025 * K * wn;
    }
  }
  if (isFinite(P.nz) && isFinite(P.ny)) {
    // Nose width seen from the front (Elie, 4 Dec 2026): children's noses read too wide, boys' most.
    // Pull the nose wings and the lower nose in towards the midline; cheeks and the face outline stay put.
    // Amount = width reduction at the wings. Girls: 0.18 × k (Child 18%, Teen 7%). Boys: Teen 13% (k 0.4),
    // Child 20% (k 1; 32% was too strong, Elie 4 Dec), linear in between.
    let amt = P.male ? (K <= 0.4 ? 0.32 * K : 0.128 + ((K - 0.4) / 0.6) * (0.2 - 0.128)) : 0.18 * K;
    if (typeof window !== "undefined" && window.__noseW != null) {
      amt = window.__noseW * K;
    }
    let ax = Math.abs(x);
    let w =
      Math.exp(-(((y - (P.ny - 0.006)) / 0.02) ** 2)) *
      (1 - smoothstep(0.016, 0.034, ax)) *
      smoothstep(P.nz - 0.045, P.nz - 0.025, z);
    if (w > 1e-4) {
      dx -= x * amt * w;
    }
  }
  let b0 = P.ey + 0.03;
  if (y > b0 && P.top > b0) {
    let t = Math.min(1, (y - b0) / (P.top - b0));
    dz +=
      0.008 *
      K *
      Math.sin(Math.PI * t) *
      Math.exp(-((x / 0.055) ** 2)) *
      smoothstep(P.ez - 0.06, P.ez - 0.02, z);
    dy += 0.006 * K * t * Math.sqrt(t);
  }
  for (let E of [P.el, P.er]) {
    let ax = x - E[0];
    let ay = y - E[1];
    let az = z - E[2];
    let r = Math.hypot(ax, ay, az);
    if (r < 0.042) {
      let w0 = 1 - smoothstep(0.026, 0.042, r);
      let sc = w0 * (0.1 * K - 0.05 * Math.min(EL, 1.4));
      let w = w0 * K;
      dx += ax * sc + w * Math.sign(E[0]) * 0.0025;
      dy += ay * sc;
      dz += az * sc;
    }
  }
  if (fem && P.s2y != null) {
    let by = P.s2y - 0.012;
    let g =
      Math.exp(-(((x - 0.065) / 0.045) ** 2) - ((y - by) / 0.045) ** 2) +
      Math.exp(-(((x + 0.065) / 0.045) ** 2) - ((y - by) / 0.045) ** 2);
    if (g > 1e-4) {
      dz -= 0.012 * K * g * smoothstep(P.s2z + 0.06, P.s2z + 0.1, z);
    }
  }
  if (EL) {
    let ax = Math.abs(x);
    let fz = smoothstep(P.ez - 0.05, P.ez - 0.02, z);
    let fj = smoothstep(P.ez - 0.09, P.ez - 0.05, z);
    let wc = Math.exp(-(((ax - 0.042) / 0.014) ** 2) - ((y - (P.ey - 0.03)) / 0.014) ** 2) * fz;
    dz -= 0.0035 * EL * wc;
    if (isFinite(P.chin)) {
      let wj =
        Math.exp(-(((ax - 0.035) / 0.018) ** 2) - ((y - (P.chin + 0.012)) / 0.012) ** 2) * fj;
      let wu = Math.exp(-((x / 0.03) ** 2) - ((y - (P.chin - 0.012)) / 0.01) ** 2) * fj;
      dy -= 0.003 * EL * wj + 0.0015 * EL * wu;
      dz += 0.003 * EL * wu;
    }
    if (isFinite(P.nz)) {
      let wn =
        Math.exp(-((x / 0.012) ** 2) - ((y - P.ny) / 0.012) ** 2) *
        smoothstep(P.nz - 0.03, P.nz - 0.01, z);
      dy -= 0.0025 * EL * wn;
    }
    if (P.my != null) {
      let wl =
        Math.exp(-((x / 0.022) ** 2) - ((y - P.my) / 0.009) ** 2) *
        smoothstep(P.mz - 0.02, P.mz - 0.005, z);
      dy -= (y - P.my) * 0.2 * EL * wl;
      dz -= 0.0012 * EL * wl;
    }
  }
  o[0] = dx;
  o[1] = dy;
  o[2] = dz;
}

export function deformKid(K, c, h, u, f, d) {
  let sk = (AGE_STAGES[state.settings.stage] || {}).k || 0;
  let se = (AGE_STAGES[state.settings.stage] || {}).e || 0;
  let on = (sk > 0 || se > 0) && K.ok;
  let ma = h.geometry.morphAttributes.position;
  if (!on && !u.kd) {
    return false;
  }
  if (ma && ma.length && !u.mb) {
    u.mb = ma.map((a) => {
      let b = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) {
        b[i * 3] = a.getX(i);
        b[i * 3 + 1] = a.getY(i);
        b[i * 3 + 2] = a.getZ(i);
      }
      return b;
    });
  }
  let __gi = h.morphTargetDictionary ? h.morphTargetDictionary.wondaChild : undefined;
  let __ga = false;
  if (__gi != null) {
    h.morphTargetInfluences[__gi] = 0;
    if (sk > 0 && u.mb) {
      let b = u.mb[__gi];
      let e = new Float32Array(d);
      for (let i = 0; i < e.length; i++) {
        let v = sk * b[i];
        e[i] += v;
        f[i] += v;
      }
      d = e;
      __ga = true;
    }
  }
  let P = on ? kidLandmarks(K) : null;
  let fem = !!state.flags.pregnancy && __gi == null;
  if (P) {
    P.k = sk;
    P.e = se;
    P.male = !!state.flags.male;
  }
  if (P && sk > 0 && state.flags.male && c === "Wolf3D_Head" && d.length === 6486) {
    let jw = loadJawWeights();
    if (jw && jw.length === 6486) {
      let b = new Float32Array(d);
      for (let i = 0; i < b.length; i++) {
        b[i] += jw[i];
        f[i] += jw[i];
      }
      d = b;
    }
  }
  let o = [0, 0, 0];
  let q = [0, 0, 0];
  let J = new Float32Array(9);
  let hh = 1e-4;
  let mt = false;
  if (u.kd && u.mb) {
    for (let k = 0; k < ma.length; k++) {
      let a = ma[k];
      let b = u.mb[k];
      for (let i = 0; i < a.count; i++) {
        a.setXYZ(i, b[i * 3], b[i * 3 + 1], b[i * 3 + 2]);
      }
      a.needsUpdate = true;
    }
    mt = true;
  }
  u.kd = 0;
  if (!P) {
    if (mt) {
      h.geometry.dispose();
    }
    return __ga;
  }
  let any = false;
  for (let i = 0, n = d.length / 3; i < n; i++) {
    let x = d[i * 3];
    let y = d[i * 3 + 1];
    let z = d[i * 3 + 2];
    kidOffset(P, x, y, z, fem, o);
    if (!o[0] && !o[1] && !o[2]) {
      continue;
    }
    any = true;
    f[i * 3] += o[0];
    f[i * 3 + 1] += o[1];
    f[i * 3 + 2] += o[2];
    if (u.mb) {
      for (let a = 0; a < 3; a++) {
        let p = [x, y, z];
        p[a] += hh;
        kidOffset(P, p[0], p[1], p[2], fem, o);
        p[a] -= 2 * hh;
        kidOffset(P, p[0], p[1], p[2], fem, q);
        for (let r = 0; r < 3; r++) {
          J[r * 3 + a] = (r === a ? 1 : 0) + (o[r] - q[r]) / (2 * hh);
        }
      }
      for (let k = 0; k < ma.length; k++) {
        let b = u.mb[k];
        let X = b[i * 3];
        let Y = b[i * 3 + 1];
        let Z = b[i * 3 + 2];
        if (!X && !Y && !Z) {
          continue;
        }
        ma[k].setXYZ(
          i,
          J[0] * X + J[1] * Y + J[2] * Z,
          J[3] * X + J[4] * Y + J[5] * Z,
          J[6] * X + J[7] * Y + J[8] * Z,
        );
      }
    }
  }
  if (any && u.mb) {
    for (let a of ma) {
      a.needsUpdate = true;
    }
    mt = true;
  }
  if (mt) {
    h.geometry.dispose();
  }
  any = any || __ga;
  u.kd = any ? 1 : 0;
  return any;
}

export function applySizeTargets(K, c, h, u, f) {
  let D = h.morphTargetDictionary;
  if (!D) {
    return false;
  }
  let r = false;
  for (let [n, sg, pp] of [
    ["wondaThin", -1, "body"],
    ["wondaLarge", 1, "body"],
    ["wondaFaceThin", -1, "face"],
    ["wondaFaceLarge", 1, "face"],
  ]) {
    let b = +K.params[pp] || 0;
    let k = D[n];
    if (k == null) {
      continue;
    }
    h.morphTargetInfluences[k] = 0;
    let w = b * sg;
    if (w <= 0) {
      continue;
    }
    let m = h.geometry.morphAttributes.position[k];
    let a = u.mb ? u.mb[k] : m.array;
    for (let i = 0; i < f.length; i++) {
      f[i] += w * a[i];
    }
    r = true;
  }
  return r;
}

export function armClearanceDeg() {
  let b = state.flags.body ? +state.settings.body || 0 : 0;
  return Math.max(0, (+state.settings.armSpace || 0) + 6 * Math.max(0, b) - 3 * Math.max(0, -b));
}

export const armState = new Map();

export function applyArmClearance() {
  if (!state.model) {
    return;
  }
  let a = armClearanceDeg();
  let hp = state.model.getObjectByName("Hips");
  if (!hp) {
    return;
  }
  let fw = new THREE.Vector3(0, 0, 1)
    .applyQuaternion(hp.getWorldQuaternion(new THREE.Quaternion()))
    .normalize();
  for (let [nm, sg] of [
    ["LeftArm", 1],
    ["RightArm", -1],
  ]) {
    let n = state.model.getObjectByName(nm);
    if (!n || !n.parent) {
      continue;
    }
    let i = armState.get(n);
    if (!i) {
      armState.set(
        n,
        (i = {
          base: new THREE.Quaternion(),
          out: new THREE.Quaternion(),
          on: false,
        }),
      );
    }
    if (i.on && n.quaternion.equals(i.out)) {
      n.quaternion.copy(i.base);
    }
    i.on = a > 0;
    if (!i.on) {
      continue;
    }
    i.base.copy(n.quaternion);
    let pq = n.parent.getWorldQuaternion(new THREE.Quaternion());
    let r = new THREE.Quaternion().setFromAxisAngle(fw, (sg * a * Math.PI) / 180);
    n.quaternion.premultiply(pq).premultiply(r).premultiply(pq.invert());
    i.out.copy(n.quaternion);
  }
}

export function applyPosture() {
  if (!state.model) {
    return;
  }
  let s = 0;
  for (let [e, t] of POSTURE_BONES) {
    let n = state.model.getObjectByName(e);
    if (!n) {
      continue;
    }
    let i = postureState.get(n);
    if (!i) {
      postureState.set(
        n,
        (i = {
          base: new THREE.Quaternion(),
          out: new THREE.Quaternion(),
          on: false,
        }),
      );
    }
    if (i.on && n.quaternion.equals(i.out)) {
      n.quaternion.copy(i.base);
    }
    i.on = s > 0;
    if (i.on) {
      i.base.copy(n.quaternion);
      n.parent.getWorldQuaternion(_postureParentQ);
      _postureRotQ.setFromAxisAngle(_xAxis, (t * s * Math.PI) / 180);
      n.quaternion
        .premultiply(_postureParentQ)
        .premultiply(_postureRotQ)
        .premultiply(_postureParentQ.invert());
      i.out.copy(n.quaternion);
    }
  }
}
