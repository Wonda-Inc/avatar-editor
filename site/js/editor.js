// Editor shell (layout v2, step 1): tabs, camera that follows the tab, summary chips, Undo/Redo and the
// Export menu. It drives the Lab only through the existing controls and functions: every control keeps
// its id and its handler in ui.js.

import { state, OUTFIT_COLOURS } from "./state.js";
import { loadAvatar } from "./avatar.js";
import { applyAgeProportions } from "./body.js";
import { recipeObject } from "./export.js";
import { setBrows } from "./faces.js";
import { applySettings } from "./personaliser.js";
import { controls, resizeRenderer, stageEl } from "./scene.js";
import { applyBeard, drawEyes } from "./textures.js";
import { fillSelect, syncControls } from "./ui.js";
import { byId } from "./util.js";
import { sync as syncTiles } from "./tiles.js";

const TABS = ["presets", "person", "face", "hair", "outfit"];
const FACE_TABS = { face: 1, hair: 1 }; // the camera frames the face on these tabs, the full body elsewhere
// Settings whose change rebuilds the avatar (as their controls do); the others are redrawn in place.
const REBUILD_KEYS = ["outfit", "hairStyle", "beardStyle", "glasses", "faceShape"];
const HISTORY_MAX = 60;

let tab = "presets";
let camManual = false;
let past = [];
let present = null;
let future = [];
let restoring = false;
let recordTimer = 0;

const clone = (o) => JSON.parse(JSON.stringify(o));
const loading = () => /^Loading/.test(byId("status").textContent || "");

// ---- tabs and camera -------------------------------------------------------------------------

function showTab(t, focus) {
  if (!TABS.includes(t)) {
    t = "presets";
  }
  tab = t;
  for (const x of TABS) {
    const b = byId("tab-" + x);
    b.setAttribute("aria-selected", String(x === t));
    b.tabIndex = x === t ? 0 : -1;
    byId("panel-" + x).hidden = x !== t;
  }
  if (focus) {
    byId("tab-" + t).focus();
  }
  try {
    localStorage.setItem("wondaLab.tab", t);
  } catch {}
  camManual = false;
  followCamera();
}

function aim(view) {
  const b = byId("view-" + view);
  if (b && b.onclick) {
    b.onclick(); // the handler set in ui.js; a direct call is not a user click (see camera buttons below)
  }
  for (const v of ["body", "side", "face"]) {
    byId("view-" + v).classList.toggle("on", v === view);
  }
}

function followCamera() {
  byId("cam-mode").textContent = camManual ? "Camera set by hand" : "Camera follows tab";
  if (!camManual) {
    aim(FACE_TABS[tab] ? "face" : "body");
  }
}

function initTabs() {
  for (const t of TABS) {
    byId("tab-" + t).addEventListener("click", () => showTab(t));
  }
  // arrow keys move between tabs (WAI-ARIA tabs pattern)
  document.querySelector(".tabs").addEventListener("keydown", (e) => {
    const i = TABS.indexOf(tab);
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (k) {
      e.preventDefault();
      showTab(TABS[(i + k + TABS.length) % TABS.length], true);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      showTab(e.key === "Home" ? TABS[0] : TABS[TABS.length - 1], true);
    }
  });
  // a camera button pressed by the user overrides the tab until the next tab change
  for (const v of ["body", "side", "face"]) {
    byId("view-" + v).addEventListener("click", () => {
      camManual = true;
      for (const w of ["body", "side", "face"]) {
        byId("view-" + w).classList.toggle("on", w === v);
      }
      byId("cam-mode").textContent = "Camera set by hand";
    });
  }
  let saved = null;
  try {
    saved = localStorage.getItem("wondaLab.tab");
  } catch {}
  showTab(saved || "presets");
}

// ---- summary chips ---------------------------------------------------------------------------

function optionText(id) {
  const s = byId(id);
  const o = s && s.selectedOptions[0];
  return o ? o.text : "";
}

function pressedText(sel) {
  const b = document.querySelector(sel + '[aria-pressed="true"]');
  return b ? (b.querySelector(".tn") || b).textContent.trim() : "";
}

function renderSummary() {
  const s = state.settings;
  const el = byId("summary");
  if (!state.avatarName) {
    el.textContent = "";
    return;
  }
  const chips = [];
  const add = (label, t) => chips.push([label, t]);
  const po = byId("avatar").selectedOptions[0];
  add((po && po.label) || state.avatarName.replace(/_/g, " · "), "presets");
  // Outfit tab: the preset's own clothes, by name (Regular outfit until outfits become a collection)
  const L = window.__LAB_LABELS && window.__LAB_LABELS.presets && window.__LAB_LABELS.presets[state.avatarName];
  if (byId("preset-outfit")) {
    const w = (L && L.outfit) || "Preset outfit";
    byId("preset-outfit").textContent = w[0].toUpperCase() + w.slice(1);
  }
  const pid = byId("preset-id");
  if (pid) {
    pid.textContent = "Library id: " + state.avatarName; // the internal name (master sheet, recipe source_avatar)
  }
  const person = [state.flags.male ? "Man" : "Woman", pressedText("[data-stage]")];
  if (state.flags.body) {
    person.push(pressedText("[data-body]"));
  }
  if (+s.pregnancy > 0) {
    person.push("pregnant");
  }
  add(person.filter(Boolean).join(" · "), "person");
  const face = [optionText("faceshape") || "Face"];
  if (s.brows) {
    face.push(optionText("brows"));
  }
  const fx = [...document.querySelectorAll('[data-fx][aria-pressed="true"], .chip[data-pup][aria-pressed="true"]')].map((b) => b.textContent.trim().toLowerCase());
  if (fx.length) {
    face.push(fx.join(", "));
  }
  add(face.join(" · "), "face");
  const hair = [optionText("hairstyle") || "Hairstyle"];
  const hc = document.querySelector('[data-hair][aria-pressed="true"]');
  syncPresetSwatch();
  if (s.hair && hc && s.hair !== state.presetHair) {
    hair.push(hc.title.toLowerCase());
  }
  if (state.flags.male && s.beard === "none") {
    hair.push("no beard");
  } else if (state.flags.male && !byId("row-beardstyle").hidden) {
    const bd = optionText("beardstyle"); // the chosen beard, or the preset's own
    if (bd && !/^No beard/.test(bd)) {
      hair.push(bd.toLowerCase());
    }
  }
  add(hair.join(" · "), "hair");
  const oc = ((OUTFIT_COLOURS[s.outfit || ""] || {}).colours || []).find((c) => c.id && c.id === (s.outfitColour || ""));
  add((pressedText("[data-outfit]") || "Outfit") + (oc ? " · " + oc.label.toLowerCase() : ""), "outfit");
  const g = optionText("glasses"); // the preset's own glasses too
  if (g && !/^No glasses/.test(g)) {
    add(g, "face");
  }
  syncTiles(); // tile pickers follow the selects (Undo/Redo and preset changes set them without a change event)
  el.replaceChildren(
    ...chips.map(([label, t]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = label.replace(/ \(preset\)/g, ""); // the chips are a summary: no need to say where each part comes from
      b.title = "Edit in the " + t[0].toUpperCase() + t.slice(1) + " tab";
      b.onclick = () => showTab(t);
      return b;
    }),
  );
}

// ---- undo / redo -----------------------------------------------------------------------------

function snapshot() {
  return { sex: byId("sex").value, avatar: byId("avatar").value, settings: clone(state.settings) };
}

const same = (a, b) => a && b && a.avatar === b.avatar && JSON.stringify(a.settings) === JSON.stringify(b.settings);

function updateHistoryButtons() {
  const busy = restoring || loading();
  byId("undo").disabled = busy || !past.length;
  byId("redo").disabled = busy || !future.length;
}

// After a user change: a new step if the avatar or its settings changed.
function record() {
  clearTimeout(recordTimer);
  recordTimer = setTimeout(() => {
    if (restoring) {
      return;
    }
    const now = snapshot();
    if (!present) {
      present = now;
    } else if (!same(now, present)) {
      past.push(present);
      if (past.length > HISTORY_MAX) {
        past.shift();
      }
      present = now;
      future = [];
    }
    updateHistoryButtons();
    renderSummary();
  }, 0);
}

function avatarOptions(sex) {
  const all = (window.__LAB_MANIFEST && window.__LAB_MANIFEST.avatars) || [];
  return all.filter((a) => !sex || (sex === "m") === !!(a.flags && a.flags.male));
}

async function restore(snap) {
  restoring = true;
  updateHistoryButtons();
  try {
    const prev = present;
    if (byId("sex").value !== snap.sex) {
      byId("sex").value = snap.sex;
      fillSelect(byId("avatar"), avatarOptions(snap.sex)); // the list only, without the filter's reload
    }
    byId("avatar").value = snap.avatar;
    const o = byId("avatar").selectedOptions[0];
    state.settings = clone(snap.settings);
    const rebuild =
      !prev ||
      prev.avatar !== snap.avatar ||
      REBUILD_KEYS.some((k) => (prev.settings[k] || "") !== (snap.settings[k] || ""));
    present = snap;
    if (rebuild) {
      // as the avatar and outfit controls do: flags from the avatar's entry, then a full rebuild
      state.flags = o && o.dataset.flags ? JSON.parse(o.dataset.flags) : { pregnancy: true };
      syncControls();
      await loadAvatar(snap.avatar, o ? o.text : state.avatarName);
    } else {
      // as the age, colour, size and detail controls do: redraw in place
      syncControls();
      applyAgeProportions();
      applySettings();
      await applyBeard();
      if (byId("beardstyle")) {
        // "No beard" lives in the beard picker; the style itself only changes with a rebuild
        byId("beardstyle").value = snap.settings.beard === "none" && !snap.settings.beardStyle ? "none" : snap.settings.beardStyle || "";
      }
      if (byId("brows")) {
        byId("brows").value = snap.settings.brows || "";
      }
      await setBrows(snap.settings.brows || ""); // ends with a texture redraw (lips, details)
      drawEyes();
    }
  } finally {
    restoring = false;
    updateHistoryButtons();
    renderSummary();
    followCamera();
  }
}

function undo() {
  if (!past.length || restoring || loading()) {
    return;
  }
  future.unshift(present);
  restore(past.pop());
}

function redo() {
  if (!future.length || restoring || loading()) {
    return;
  }
  past.push(present);
  restore(future.shift());
}

function initHistory() {
  const panel = document.querySelector(".panel");
  // the handlers in ui.js run first (on the control itself); this one, on the panel, after them
  panel.addEventListener("click", (e) => {
    if (e.target.closest("button")) {
      record();
    }
  });
  panel.addEventListener("change", record, true);
  byId("undo").addEventListener("click", undo);
  byId("redo").addEventListener("click", redo);
  document.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "z") {
      return;
    }
    if (e.target.closest && e.target.closest("input[type=text], textarea")) {
      return;
    }
    e.preventDefault();
    (e.shiftKey ? redo : undo)();
  });
}

// ---- export menu -----------------------------------------------------------------------------

let toastTimer = 0;
function toast(msg) {
  const t = byId("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), msg.length > 40 ? 4500 : 2600);
}

function setMenu(open) {
  byId("export-pop").hidden = !open;
  byId("export-menu").setAttribute("aria-expanded", String(open));
  if (open) {
    const first = byId("export-pop").querySelector("button:not([hidden])");
    if (first) {
      first.focus();
    }
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  // inside a sandboxed frame the Clipboard API can be refused: fall back to a selected textarea
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;left:-9999px;top:0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.remove();
  return ok;
}

function initExportMenu() {
  const btn = byId("export-menu");
  btn.addEventListener("click", () => setMenu(byId("export-pop").hidden));
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".menu-wrap")) {
      setMenu(false);
    }
  });
  byId("export-pop").addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setMenu(false);
      btn.focus();
    }
  });
  // Download GLB: its handler is the one export.js sets; the menu only closes after the click
  byId("export").addEventListener("click", () => setMenu(false));
  byId("copy-recipe").addEventListener("click", async () => {
    setMenu(false);
    if (!state.model) {
      toast("No avatar loaded yet");
      return;
    }
    const json = JSON.stringify({ wonda_avatar: recipeObject() }, null, 2);
    toast((await copyText(json)) ? "Recipe copied" : "Copy blocked by the browser");
  });
}

function onLoaded() {
  capturePresetHair();
  if (!restoring) {
    if (!present) {
      present = snapshot();
    } else if (present.avatar === byId("avatar").value) {
      present.settings = clone(state.settings); // settings the load itself adjusted (e.g. hair colour)
    }
  }
  updateHistoryButtons();
  renderSummary();
  followCamera();
}

// ---- hair colour kept across swaps (Elie, 4 Dec 2026) ----------------------------------------
// A borrowed hairstyle, beard or brows used to show its source avatar's hair colour while the colour was "Preset".
// The preset's own hair colour (mean of its hair texture) is pinned into settings.hair before such a swap.

function presetHairHex() {
  const m = state.perso && state.perso.hairMean;
  return m ? "#" + m.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("") : null;
}

function capturePresetHair() {
  if (state.presetHairFor !== state.avatarName) {
    state.presetHairFor = state.avatarName;
    state.presetHair = null;
  }
  // the preset's own hair mesh is on (no hairstyle swapped): its colour is the preset's hair colour
  if (!state.settings.hairStyle && !state.presetHair) {
    state.presetHair = presetHairHex();
  }
}

const swapped = () => !!(state.settings.hairStyle || state.settings.beardStyle || state.settings.brows);

function pinHairColour() {
  if (state.settings.hair || !state.presetHair) {
    return;
  }
  state.settings.hair = state.presetHair;
  applySettings();
}

function initHairColour() {
  const panel = document.querySelector(".panel");
  // capture phase: runs before the select's own handler, which rebuilds the avatar or redraws the brows
  panel.addEventListener(
    "change",
    (e) => {
      if (["hairstyle", "beardstyle", "brows"].includes(e.target.id)) {
        pinHairColour();
      }
    },
    true,
  );
  // "Preset hair colour" after a swap = the preset's colour, not the borrowed item's
  panel.addEventListener("click", (e) => {
    const b = e.target.closest('[data-hair=""]');
    if (b && swapped() && !state.settings.hair && state.presetHair) {
      state.settings.hair = state.presetHair;
      applySettings();
      syncPresetSwatch();
    }
  });
}

// the "Preset hair colour" swatch stays pressed while the pinned colour is the preset's
function syncPresetSwatch() {
  const b = document.querySelector('[data-hair=""]');
  if (b && state.presetHair && state.settings.hair === state.presetHair) {
    b.setAttribute("aria-pressed", "true");
  }
}

// ---- start -----------------------------------------------------------------------------------

export function initEditor() {
  initTabs();
  initHistory();
  initExportMenu();
  initHairColour();
  document.addEventListener("lab:notice", (e) => toast(e.detail));
  // pregnancy greys Doctor/Nurse out (step 4): refresh the controls when the slider is released
  byId("p-preg").addEventListener("change", () => syncControls());
  // the preview resizes with the layout (panel, phone stacking), not only with the window
  if (window.ResizeObserver) {
    new ResizeObserver(() => resizeRenderer()).observe(stageEl);
  }
  // an avatar finished loading: "Loading avatar…" leaves the status line
  let wasLoading = loading();
  new MutationObserver(() => {
    const now = loading();
    if (wasLoading && !now) {
      onLoaded();
    }
    wasLoading = now;
    updateHistoryButtons();
  }).observe(byId("status"), { childList: true, characterData: true, subtree: true });
  // the pickers fill in after a load (async): the summary follows their names
  let sumTimer = 0;
  const refill = new MutationObserver(() => {
    clearTimeout(sumTimer);
    sumTimer = setTimeout(renderSummary, 50);
  });
  for (const id of ["faceshape", "brows", "hairstyle", "beardstyle", "glasses"]) {
    refill.observe(byId(id), { childList: true, subtree: true });
  }
  // dragging the view is a manual camera choice too, until the next tab change
  controls.addEventListener("start", () => {
    camManual = true;
    byId("cam-mode").textContent = "Camera set by hand";
  });
  window.__editor = { showTab, undo, redo, history: () => ({ past: past.length, future: future.length }) };
}
