// Export: rest-pose .glb with the recipe written into asset.extras, zipped for the downloads
// capability.

import { GLTFExporter } from "../vendor/three-r187.js";
import { state } from "./state.js";
import { applyFaceSliders, playSelectedAnimation } from "./animation.js";
import { loadAvatar, restTransforms } from "./avatar.js";
import { armClearanceDeg, bakeBoneScales, hasScaledBones, postureState } from "./body.js";
import { AGE_STAGES, isChildStage } from "./state.js";
import { setStatus } from "./ui.js";
import { byId } from "./util.js";
import { renderBustThumbnail } from "./thumbnail.js";

export async function exportGlb() {
  if (!state.model) {
    return null;
  }
  state.exporting = true;
  try {
    state.model.traverse((e) => {
      let t = restTransforms.get(e);
      if (t) {
        e.position.copy(t.p);
        e.quaternion.copy(t.q);
        e.scale.copy(t.s);
      }
      if (e.morphTargetInfluences) {
        e.morphTargetInfluences.fill(0);
      }
      for (let n of [].concat(e.material || [])) {
        for (let i of [
          "map",
          "normalMap",
          "emissiveMap",
          "roughnessMap",
          "metalnessMap",
          "aoMap",
        ]) {
          let r = n[i];
          if (r && !r.userData.mimeType) {
            r.userData.mimeType = i === "map" && !n.transparent ? "image/jpeg" : "image/png";
          }
        }
      }
    });
    postureState.clear();
    state.model.updateMatrixWorld(true);
    if (
      state.ageRig &&
      (isChildStage() || (AGE_STAGES[state.settings.stage] || {}).h || hasScaledBones())
    ) {
      bakeBoneScales();
      state.bakedForExport = true;
    }
    state.strippedWondaTargets = stripWondaTargets();
    let s = state.model.children.length === 1 ? state.model.children[0] : state.model;
    return writeRecipeIntoGlb(
      await new GLTFExporter().parseAsync(s, {
        binary: true,
        onlyVisible: true,
        trs: true,
      }),
    );
  } finally {
    restoreWondaTargets(state.strippedWondaTargets);
    state.strippedWondaTargets = null;
    state.exporting = false;
    if (state.faceIdle) {
      state.faceIdle.reset();
    }
    applyFaceSliders();
    playSelectedAnimation();
    if (state.bakedForExport) {
      state.bakedForExport = false;
      loadAvatar(byId("avatar").value, state.avatarName);
    }
  }
}

export function writeRecipeIntoGlb(s) {
  let e = new DataView(s);
  let t = e.getUint32(12, true);
  let n = JSON.parse(new TextDecoder().decode(new Uint8Array(s, 20, t)));
  for (let c of n.nodes) {
    delete c.extras;
    if (c.mesh !== undefined && !n.meshes[c.mesh].name) {
      n.meshes[c.mesh].name = c.name;
    }
  }
  if (
    n.skins &&
    n.skins.length > 1 &&
    n.skins.every(
      (c) =>
        c.joints.length === n.skins[0].joints.length &&
        c.joints.every((h, u) => h === n.skins[0].joints[u]),
    )
  ) {
    n.skins = [n.skins[0]];
    for (let c of n.nodes) {
      if (c.skin !== undefined) {
        c.skin = 0;
      }
    }
  }
  n.asset = Object.assign({}, n.asset, {
    extras: Object.assign({}, n.asset && n.asset.extras, {
      wonda_avatar: recipeObject(),
    }),
  });
  let i = new TextEncoder().encode(JSON.stringify(n));
  let r = (4 - (i.length % 4)) % 4;
  let o = new Uint8Array(s, 20 + t);
  let a = new Uint8Array(20 + i.length + r + o.length);
  let l = new DataView(a.buffer);
  a.set(new Uint8Array(s, 0, 12));
  l.setUint32(8, a.length, true);
  l.setUint32(12, i.length + r, true);
  l.setUint32(16, 1313821514, true);
  a.set(i, 20);
  a.fill(32, 20 + i.length, 20 + i.length + r);
  a.set(o, 20 + i.length + r);
  return a.buffer;
}

// "female" or "male": the source avatar's gender (manifest flags.male), used for the recipe and the export file name.
export function avatarGender() {
  return state.flags && state.flags.male ? "male" : "female";
}

// The recipe written into the exported .glb (asset.extras.wonda_avatar), also copied by Export > Copy recipe.
export function recipeObject() {
  return {
    age_stage: state.settings.stage,
    height_m: state.exportHeight,
    // Elie, 7-8 Dec 2026: the gender travels in the metadata too, not only in the file name's _female / _male suffix
    // (named "sex" in the 7 Dec release, "gender" since 8 Dec).
    gender: avatarGender(),
    arm_clearance_deg: armClearanceDeg(),
    body_size: state.flags.body
      ? ["Thin", "Medium", "Large"][Math.round(+state.settings.body || 0) + 1]
      : "Medium",
    note: "Age proportions are baked into the mesh and skeleton; keep the file at its native size",
    recipe_version: 1,
    source_avatar: state.avatarName,
    source_file: byId("avatar").value,
    exported_at: new Date().toISOString(),
    flags: JSON.parse(JSON.stringify(state.flags)),
    settings: JSON.parse(JSON.stringify(state.settings)),
  };
}

export const CRC32_TABLE = (() => {
  let s = new Uint32Array(256);
  for (let e = 0; e < 256; e++) {
    let t = e;
    for (let n = 0; n < 8; n++) {
      t = t & 1 ? 3988292384 ^ (t >>> 1) : t >>> 1;
    }
    s[e] = t >>> 0;
  }
  return s;
})();

// Stored (uncompressed) zip of several files: [{ name, data: Uint8Array }].
export function zipFiles(files) {
  let parts = [];
  let central = [];
  let offset = 0;
  for (let f of files) {
    let e = f.data;
    let t = 4294967295;
    for (let c = 0; c < e.length; c++) {
      t = CRC32_TABLE[(t ^ e[c]) & 255] ^ (t >>> 8);
    }
    t = (t ^ 4294967295) >>> 0;
    let n = new TextEncoder().encode(f.name);
    let i = e.length;
    let r = (sig, h) => {
      let u = new DataView(new ArrayBuffer(h ? 46 : 30));
      let o = 0;
      let d = (_) => {
        u.setUint16(o, _, true);
        o += 2;
      };
      let p = (_) => {
        u.setUint32(o, _, true);
        o += 4;
      };
      p(sig);
      if (h) {
        d(20);
      }
      d(20);
      d(2048);
      d(0);
      d(0);
      d(33);
      p(t);
      p(i);
      p(i);
      d(n.length);
      d(0);
      if (h) {
        d(0);
        d(0);
        d(0);
        p(0);
        p(offset);
      }
      return new Uint8Array(u.buffer);
    };
    let local = r(67324752, false);
    parts.push(local, n, e);
    central.push(r(33639248, true), n);
    offset += local.length + n.length + i;
  }
  let cdSize = central.reduce((a, b) => a + b.length, 0);
  let l = new DataView(new ArrayBuffer(22));
  l.setUint32(0, 101010256, true);
  l.setUint16(8, files.length, true);
  l.setUint16(10, files.length, true);
  l.setUint32(12, cdSize, true);
  l.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(l.buffer)]);
}

export function zipSingleFile(s, e) {
  return zipFiles([{ name: s, data: e }]);
}

export async function initExport() {
  let s = byId("export");
  if (!s) {
    return;
  }
  let e = !!(window.claude && window.claude.use);
  let t = e ? await window.claude.use("downloads") : null;
  if (!(e && !t)) {
    s.hidden = false;
    if (byId("export-hint")) {
      byId("export-hint").hidden = false;
    }
    s.onclick = async () => {
      if (state.model) {
        s.disabled = true;
        setStatus("Preparing export\u2026");
        try {
          let n = await exportGlb();
          let i =
            (state.avatarName || "avatar")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "") || "avatar";
          // Wonda import (Elie, 4 Dec 2026): the .glb name ends in _female or _male, and the zip carries
          // thumbnail.png (bust, transparent background).
          let glbName = i + "_" + avatarGender() + ".glb";
          // Same zip everywhere (Elie, 7 Dec 2026): through claude.ai's downloads capability when the Lab runs
          // as an artifact, as an ordinary browser download anywhere else (GitHub Pages, a local copy).
          setStatus("Rendering thumbnail\u2026");
          let files = [{ name: glbName, data: new Uint8Array(n) }];
          try {
            files.push({ name: "thumbnail.png", data: await renderBustThumbnail(n, !!(state.flags && state.flags.male), isChildStage()) });
          } catch (err) {
            console.warn("thumbnail failed", err);
          }
          let zipName = "wonda-avatar-" + i + ".zip";
          let zip = zipFiles(files);
          if (t) {
            await t.save({ filename: zipName, data: zip });
          } else {
            let r = document.createElement("a");
            r.href = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
            r.download = zipName;
            document.body.appendChild(r);
            r.click();
            r.remove();
            setTimeout(() => URL.revokeObjectURL(r.href), 5e3);
          }
          setStatus("");
        } catch (n) {
          setStatus(
            n && n.code === "declined"
              ? ""
              : "Export failed: " + ((n && (n.message || n.code)) || n),
          );
        } finally {
          s.disabled = false;
        }
      }
    };
  }
}

export function stripWondaTargets() {
  let L = [];
  if (state.model) {
    state.model.traverse((e) => {
      let D = e.morphTargetDictionary;
      if (!e.isMesh || !D) {
        return;
      }
      let ks = Object.keys(D);
      if (!ks.some((k) => /^wonda/.test(k))) {
        return;
      }
      let g = e.geometry;
      let ma = g.morphAttributes;
      let o = {
        p: ma.position,
        n: ma.normal,
        d: D,
        i: e.morphTargetInfluences,
      };
      let keep = ks.filter((k) => !/^wonda/.test(k)).sort((a, b) => D[a] - D[b]);
      if (keep.length) {
        ma.position = keep.map((k) => o.p[D[k]]);
        if (o.n) {
          ma.normal = keep.map((k) => o.n[D[k]]);
        }
        let nd = {};
        keep.forEach((k, i) => (nd[k] = i));
        e.morphTargetDictionary = nd;
        e.morphTargetInfluences = keep.map(() => 0);
      } else {
        delete ma.position;
        delete ma.normal;
        e.morphTargetDictionary = undefined;
        e.morphTargetInfluences = undefined;
      }
      L.push([e, o]);
    });
  }
  return L;
}

export function restoreWondaTargets(L) {
  for (let [e, o] of L || []) {
    let ma = e.geometry.morphAttributes;
    ma.position = o.p;
    if (o.n) {
      ma.normal = o.n;
    } else {
      delete ma.normal;
    }
    e.morphTargetDictionary = o.d;
    e.morphTargetInfluences = o.i;
    e.geometry.dispose();
  }
}
