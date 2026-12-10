// User interface: control wiring, status line, keeping buttons in sync with the settings, and the
// main loop.

import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import {
  FACE_SLIDER_MORPHS,
  applyFaceSliders,
  clipCache,
  fbxLoader,
  loadClip,
  playSelectedAnimation,
  trimFbxBuffer,
  updatePlayButton,
  worldBoneQuaternions,
} from "./animation.js";
import { gltfLoader, loadAvatar } from "./avatar.js";
import { applyArmClearance, applyPosture, setStage } from "./body.js";
import { exportGlb, initExport, zipSingleFile } from "./export.js";
import { applySettings } from "./personaliser.js";
import { camera, clock, controls, renderer, resizeRenderer, scene } from "./scene.js";
import { DEFAULT_SETTINGS, applyStageAge, isChildStage, outfitAllowed, outfitReason, pregnancyAllowed, pregnancyReason } from "./state.js";
import { applyBeard, drawEyes } from "./textures.js";
import { byId, setWhy } from "./util.js";
import { setBrows } from "./faces.js";
import { outfitColours } from "./outfit-colour.js";
import { setView, updateCamera } from "./camera.js";

export function setStatus(s) {
  byId("status").textContent = s;
}

export function syncFaceButtons() {
  document
    .querySelectorAll("[data-fx]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String((state.settings.fx || []).includes(b.dataset.fx))),
    );
  document
    .querySelectorAll("[data-pup]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.pup === (state.settings.pup || ""))),
    );
  document
    .querySelectorAll("[data-stage]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.stage === state.settings.stage)),
    );
  document
    .querySelectorAll("[data-eye]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String((b.dataset.eye || null) === state.settings.eye)),
    );
}

// Outfit colourways (7 Dec 2026): swatches for the current outfit kit, none for outfits without colourways.
function syncOutfitColours() {
  const row = byId("row-outfitcolour");
  if (!row) {
    return;
  }
  const list = outfitColours();
  if (!list) {
    row.hidden = true;
    row.dataset.for = "";
    if (state.settings.outfitColour) {
      state.settings.outfitColour = "";
    }
    return;
  }
  const box = byId("outfit-swatches");
  const forKey = state.settings.outfit + (state.flags.male ? ":m" : ":f");
  if (row.dataset.for !== forKey) {
    row.dataset.for = forKey;
    box.replaceChildren(
      ...list.map((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sw";
        b.dataset.ocolour = c.id;
        b.style.setProperty("--c", c.hex);
        if (c.hex2) {
          // two-part colourway (shirt · trousers): the swatch is split; the kit's own colours differ by sex
          const h2 = typeof c.hex2 === "string" ? c.hex2 : c.hex2[state.flags.male ? "male" : "female"];
          b.classList.add("sw-split");
          b.style.setProperty("--c2", h2);
        }
        b.title = c.label;
        b.setAttribute("aria-label", c.label + (c.id ? "" : " (the outfit's own colour)"));
        b.onclick = () => {
          if ((state.settings.outfitColour || "") === c.id) {
            return;
          }
          state.settings.outfitColour = c.id;
          syncControls();
          applySettings();
        };
        return b;
      }),
    );
  }
  row.hidden = false;
  const cur = list.find((c) => c.id === (state.settings.outfitColour || "")) || list[0];
  box.querySelectorAll("[data-ocolour]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ocolour === cur.id)));
  byId("outfitcolour-name").textContent = "· " + cur.label;
}

function syncSexButtons() {
  const v = byId("sex") ? byId("sex").value : "";
  document.querySelectorAll("[data-sexf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sexf === v)));
}

export function syncControls() {
  syncSexButtons();
  if (byId("p-preg")) {
    syncFaceButtons();
    byId("p-preg").value = state.settings.pregnancy;
    byId("p-arm").value = state.settings.armSpace;
    document
      .querySelectorAll("[data-skin]")
      .forEach((s) =>
        s.setAttribute("aria-pressed", String((s.dataset.skin || null) === state.settings.skin)),
      );
    document
      .querySelectorAll("[data-hair]")
      .forEach((s) =>
        s.setAttribute("aria-pressed", String((s.dataset.hair || null) === state.settings.hair)),
      );
    // Avatars whose own hair colour is a fantasy colour start with a natural one and offer no "Original".
    document
      .querySelectorAll('[data-hair=""]')
      .forEach((s) => (s.hidden = !!state.flags.noOriginalHair));
    // step 4: greyed with a reason instead of hidden (pregnancy and beard stay hidden for the other sex)
    if (byId("row-preg")) {
      const pr = pregnancyReason();
      byId("row-preg").hidden = pr === "hidden";
      byId("p-preg").disabled = !!pr;
      setWhy(byId("row-preg"), pr === "hidden" ? "" : pr);
    }
    if (byId("row-beardstyle")) {
      byId("row-beardstyle").hidden = !state.flags.male;
      byId("beardstyle").disabled = isChildStage();
      setWhy(byId("row-beardstyle"), state.flags.male && isChildStage() ? "Adults only: no beard for children and teens" : "");
    }
    if (byId("row-body")) {
      byId("row-body").hidden = false;
      setWhy(byId("row-body"), state.flags.body ? "" : "Comes with the outfits in the Outfit tab (Patient, Doctor, Nurse, T-shirt, Hoodie, Cardigan, Shirt). A preset's own outfit keeps its body.");
    }
    document.querySelectorAll("[data-body]").forEach((s) => {
      s.disabled = !state.flags.body;
      s.setAttribute("aria-pressed", String(!!state.flags.body && +s.dataset.body === (+state.settings.body || 0)));
    });
    document.querySelectorAll("[data-outfit]").forEach((s) => {
      s.setAttribute("aria-pressed", String((s.dataset.outfit || "") === (state.settings.outfit || "")));
      const why = outfitReason(s.dataset.outfit);
      s.hidden = false;
      s.disabled = !!why;
      setWhy(s, why);
    });
    syncOutfitColours();
    let og = document.querySelector("#row-outfit [role=group]");
    if (og) {
      og.style.gridTemplateColumns = "repeat(" + og.querySelectorAll("[data-outfit]:not([hidden])").length + ",1fr)";
    }
    document
      .querySelectorAll("[data-face]")
      .forEach((s) =>
        s.setAttribute("aria-pressed", String(+s.dataset.face === (+state.settings.face || 0))),
      );
    document
      .querySelectorAll("[data-beard]")
      .forEach((s) =>
        s.setAttribute(
          "aria-pressed",
          String((s.dataset.beard || "") === (state.settings.beard || "")),
        ),
      );
    document
      .querySelectorAll("[data-lips]")
      .forEach((s) =>
        s.setAttribute("aria-pressed", String((s.dataset.lips || "") === (state.settings.lips || ""))),
      );
    if (byId("row-beard")) {
      byId("row-beard").hidden = !(
        (state.flags.beardMap || (state.model && state.model.getObjectByName("Wolf3D_Beard"))) &&
        !isChildStage()
      );
    }
  }
}

export function fillSelect(s, e, t) {
  s.innerHTML = "";
  if (t) {
    s.add(new Option(t, ""));
  }
  let n = {};
  for (let i of e) {
    let r = new Option(i.label, i.url);
    if (i.display) {
      r.label = i.display; // shown in the picker; r.text stays the internal name the Lab works with
    }
    if (i.anim) {
      r.dataset.anim = i.anim;
    }
    if (i.params) {
      r.dataset.params = JSON.stringify(i.params);
    }
    if (i.flags) {
      r.dataset.flags = JSON.stringify(i.flags);
    }
    if (!i.group) {
      s.add(r);
      continue;
    }
    if (!n[i.group]) {
      n[i.group] = document.createElement("optgroup");
      n[i.group].label = i.group;
      s.appendChild(n[i.group]);
    }
    n[i.group].appendChild(r);
  }
}

export async function main() {
  resizeRenderer();
  let s = {
    avatars: [],
    animations: [],
  };
  try {
    if (window.__LAB_MANIFEST) {
      s = window.__LAB_MANIFEST;
    } else {
      let t = await fetch("manifest.json");
      if (!t.ok) {
        throw new Error("no manifest");
      }
      s = await t.json();
    }
  } catch {
    try {
      s = await (await fetch("/api/list")).json();
    } catch {
      setStatus(
        'No file list: start the viewer with "python3 viewer/serve.py", or drop .glb and .fbx files here.',
      );
    }
  }
  fillSelect(byId("avatar"), s.avatars);
  // Women / men filter as icon buttons (7 Dec 2026); the hidden select stays the source of truth (Undo/Redo, editor.js)
  document.querySelectorAll("[data-sexf]").forEach((b) => {
    b.onclick = () => {
      const sel = byId("sex");
      if (!sel || sel.value === b.dataset.sexf) return;
      sel.value = b.dataset.sexf;
      sel.onchange && sel.onchange();
      syncSexButtons();
    };
  });
  if (byId("sex")) {
    byId("sex").onchange = () => {
      let v = byId("sex").value;
      let cur = byId("avatar").value;
      fillSelect(
        byId("avatar"),
        s.avatars.filter((a) => !v || (v === "m") === !!(a.flags && a.flags.male)),
      );
      let o = [...byId("avatar").options].find((o) => o.value === cur);
      if (o) {
        byId("avatar").value = cur;
      } else {
        byId("avatar").selectedIndex = 0;
        byId("avatar").onchange();
      }
    };
  }
  fillSelect(byId("anim"), window.__LAB_ANIMATIONS || s.animations, "Rest pose (no animation)");
  byId("anim").addEventListener("change", () => {
    state.animChosen = true;
  });
  byId("avatar").onchange = () => {
    let t = byId("avatar").selectedOptions[0];
    // The default animation (data/animations.js, else the manifest) only until the user picks one himself.
    let n = t.dataset.anim || (state.animChosen ? null : window.__LAB_DEFAULT_ANIM || s.defaultAnim);
    let i = n && [...byId("anim").options].find((r) => r.text === n);
    if (i) {
      byId("anim").value = i.value;
    }
    state.flags = t.dataset.flags
      ? JSON.parse(t.dataset.flags)
      : {
          pregnancy: true,
        };
    state.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      {
        stage: state.settings.stage || "adult",
        outfit: state.settings.outfit || "",
      },
      t.dataset.params ? JSON.parse(t.dataset.params) : {},
    );
    applyStageAge();
    if (!outfitAllowed(state.settings.outfit)) {
      state.settings.outfit = "";
    }
    if (!pregnancyAllowed()) {
      state.settings.pregnancy = 0;
    }
    syncControls();
    loadAvatar(byId("avatar").value, t.text);
  };
  if (byId("p-preg")) {
    document.querySelectorAll("[data-stage]").forEach((t) => {
      t.onclick = () => setStage(t.dataset.stage);
    });
    document.querySelectorAll("[data-eye]").forEach((t) => {
      t.onclick = () => {
        state.settings.eye = t.dataset.eye || null;
        syncControls();
        drawEyes();
      };
    });
    document.querySelectorAll("[data-fx]").forEach((t) => {
      t.onclick = () => {
        let v = t.dataset.fx;
        let a = state.settings.fx || [];
        state.settings.fx = a.includes(v) ? a.filter((x) => x !== v) : [...a, v];
        syncControls();
        if (state.perso && state.perso.ok) {
          state.perso.drawTextures();
        }
        if (v === "red") {
          drawEyes();
        }
      };
    });
    document.querySelectorAll("[data-pup]").forEach((t) => {
      t.onclick = () => {
        // a chip toggles (Condition > Dilated pupils); a segment button sets its value
        state.settings.pup =
          t.classList.contains("chip") && state.settings.pup === t.dataset.pup ? "" : t.dataset.pup;
        syncControls();
        drawEyes();
      };
    });
    byId("p-preg").oninput = () => {
      state.settings.pregnancy = +byId("p-preg").value;
      applySettings();
    };
    byId("p-arm").oninput = () => {
      state.settings.armSpace = +byId("p-arm").value;
      applySettings();
    };
    document.querySelectorAll("[data-body]").forEach((t) => {
      t.onclick = () => {
        state.settings.body = +t.dataset.body;
        syncControls();
        applySettings();
      };
    });
    document.querySelectorAll("[data-face]").forEach((t) => {
      t.onclick = () => {
        state.settings.face = +t.dataset.face;
        syncControls();
        applySettings();
      };
    });
    document.querySelectorAll("[data-beard]").forEach((t) => {
      t.onclick = () => {
        state.settings.beard = t.dataset.beard || "";
        syncControls();
        applyBeard();
      };
    });
    document.querySelectorAll("[data-outfit]").forEach((t) => {
      t.onclick = () => {
        let v = t.dataset.outfit || "";
        if (v === (state.settings.outfit || "")) {
          return;
        }
        state.settings.outfit = v;
        state.settings.outfitColour = ""; // colourways belong to one outfit: a new outfit starts in its own colour
        if (!pregnancyAllowed()) {
          state.settings.pregnancy = 0; // no pregnancy with the doctor outfit
        }
        let o = byId("avatar").selectedOptions[0];
        state.flags =
          o && o.dataset.flags
            ? JSON.parse(o.dataset.flags)
            : {
                pregnancy: true,
              };
        syncControls();
        loadAvatar(byId("avatar").value, state.avatarName);
      };
    });
    document.querySelectorAll("[data-skin]").forEach((t) => {
      t.onclick = () => {
        state.settings.skin = t.dataset.skin || null;
        syncControls();
        applySettings();
      };
    });
    document.querySelectorAll("[data-hair]").forEach((t) => {
      t.onclick = () => {
        state.settings.hair = t.dataset.hair || null;
        syncControls();
        applySettings();
      };
    });
    // Beard style (adult men): the avatar is rebuilt with the new beard (see hair.js).
    if (byId("beardstyle")) {
      // One picker for the beard: "" = the preset's own, "none" = no beard (settings.beard = "none", no rebuild
      // unless another beard was on), an id = that beard (settings.beardStyle, rebuild). Recipe fields unchanged.
      byId("beardstyle").onchange = () => {
        let v = byId("beardstyle").value || "";
        let style = v === "none" ? "" : v;
        let beard = v === "none" ? "none" : "";
        if (style === (state.settings.beardStyle || "") && beard === (state.settings.beard || "")) {
          return;
        }
        let rebuild = style !== (state.settings.beardStyle || "");
        state.settings.beardStyle = style;
        state.settings.beard = beard;
        if (!rebuild) {
          syncControls();
          applyBeard();
          return;
        }
        let o = byId("avatar").selectedOptions[0];
        state.flags = o && o.dataset.flags ? JSON.parse(o.dataset.flags) : { pregnancy: true };
        syncControls();
        loadAvatar(byId("avatar").value, state.avatarName);
      };
    }
    // Faces test copy: face shape rebuilds the avatar; brows and lip colour only redraw the face (see faces.js).
    if (byId("faceshape")) {
      byId("faceshape").onchange = () => {
        let v = byId("faceshape").value || "";
        if (v === (state.settings.faceShape || "")) {
          return;
        }
        state.settings.faceShape = v;
        let o = byId("avatar").selectedOptions[0];
        state.flags = o && o.dataset.flags ? JSON.parse(o.dataset.flags) : { pregnancy: true };
        loadAvatar(byId("avatar").value, state.avatarName);
      };
    }
    if (byId("brows")) {
      byId("brows").onchange = () => setBrows(byId("brows").value || "");
    }
    document.querySelectorAll("[data-lips]").forEach((t) => {
      t.onclick = () => {
        state.settings.lips = t.dataset.lips || "";
        syncControls();
        if (state.perso && state.perso.ok) {
          state.perso.drawTextures();
        }
      };
    });
    // Glasses: own, none, or any glasses model; the avatar is rebuilt (see hair.js).
    if (byId("glasses")) {
      byId("glasses").onchange = () => {
        let v = byId("glasses").value || "";
        if (v === (state.settings.glasses || "")) {
          return;
        }
        state.settings.glasses = v;
        let o = byId("avatar").selectedOptions[0];
        state.flags = o && o.dataset.flags ? JSON.parse(o.dataset.flags) : { pregnancy: true };
        loadAvatar(byId("avatar").value, state.avatarName);
      };
    }
    // Hairstyle: like the outfit, the avatar is rebuilt with the new hair (see hair.js).
    if (byId("hairstyle")) {
      byId("hairstyle").onchange = () => {
        let v = byId("hairstyle").value || "";
        if (v === (state.settings.hairStyle || "")) {
          return;
        }
        state.settings.hairStyle = v;
        let o = byId("avatar").selectedOptions[0];
        state.flags = o && o.dataset.flags ? JSON.parse(o.dataset.flags) : { pregnancy: true };
        loadAvatar(byId("avatar").value, state.avatarName);
      };
    }
  }
  byId("anim").onchange = playSelectedAnimation;
  initExport();
  byId("skel").onchange = () => {
    if (state.skeletonHelper) {
      state.skeletonHelper.visible = byId("skel").checked;
    }
  };
  byId("faceidle").onchange = () => {
    if (state.faceIdle) {
      state.faceIdle.enabled = byId("faceidle").checked;
      if (!state.faceIdle.enabled) {
        state.faceIdle.reset();
        applyFaceSliders();
      }
    }
  };
  byId("play").onclick = () => {
    state.animPaused = !state.animPaused;
    for (let a of state.actions || []) {
      a.paused = state.animPaused;
    }
    if (state.action) {
      state.action.paused = state.animPaused;
    }
    updatePlayButton();
  };
  for (let t of Object.keys(FACE_SLIDER_MORPHS)) {
    byId(t).oninput = applyFaceSliders;
  }
  // camera chips: smooth moves, face close-up follows the head (js/camera.js, 8 Dec 2026)
  byId("view-body").onclick = () => setView("body");
  byId("view-side").onclick = () => setView("side");
  byId("view-face").onclick = () => setView("face");
  let e = new URLSearchParams(location.search);
  if (e.get("anim")) {
    let t = [...byId("anim").options].find((n) => n.text === e.get("anim"));
    if (t) {
      byId("anim").value = t.value;
    }
  }
  if (e.get("avatar")) {
    let t = [...byId("avatar").options].find((n) => n.text === e.get("avatar"));
    if (t) {
      byId("avatar").value = t.value;
    }
  }
  if (s.note && byId("note")) {
    byId("note").textContent = s.note; // the note is no longer shown (7 Dec 2026); the gown credit is in the Outfit tab
  }
  if (byId("avatar").value) {
    byId("avatar").onchange();
  }
  window.addEventListener("dragover", (t) => t.preventDefault());
  window.addEventListener("drop", (t) => {
    t.preventDefault();
    for (let n of t.dataTransfer.files) {
      let i = URL.createObjectURL(n);
      let r = n.name.replace(/\.[^.]+$/, "");
      if (/\.glb$/i.test(n.name)) {
        byId("avatar").add(new Option(r, i));
        byId("avatar").value = i;
        byId("avatar").onchange();
      }
      if (/\.fbx$/i.test(n.name)) {
        byId("anim").add(new Option(r, i));
        byId("anim").value = i;
        playSelectedAnimation();
      }
    }
  });
  window.__viewer = {
    face: () => state.faceIdle,
    perso: () => state.perso,
    restWorld: worldBoneQuaternions,
    fbxLoader: fbxLoader,
    normaliseFbx: trimFbxBuffer,
    clips: clipCache,
    getClip: loadClip,
    camera: camera,
    controls: controls,
    exportGlb: exportGlb,
    zipOne: zipSingleFile,
    gltfLoader: gltfLoader,
    seek: (t) => {
      for (let a of state.actions || []) {
        a.paused = true;
        a.time = t % (a.getClip().duration || 1);
      }
      if (state.action) {
        state.action.paused = true;
        state.action.time = t;
        state.mixer.update(0);
        applyPosture();
        applyArmClearance();
      }
    },
  };
  renderer.setAnimationLoop(() => {
    let t = clock.getDelta();
    if (!state.exporting) {
      if (state.mixer) {
        state.mixer.update(t);
      }
      applyPosture();
      applyArmClearance();
      if (state.faceIdle) {
        state.faceIdle.update(t);
      }
      updateCamera(t);
    }
    renderer.render(scene, camera);
  });
}
