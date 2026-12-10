// Tile pickers (step 3): each picker is drawn as a grid of thumbnails. The <select> stays the source of truth (its
// handler in ui.js, its options from hair.js / faces.js, its value in Undo/Redo): a tile sets the select's value and
// fires "change"; the grid is redrawn from the select's options whenever they change.
// Thumbnails: data/thumbs.js (window.__LAB_THUMBS), sprite sheets rendered by the Lab itself (lab-staging/thumbs/).

import { state } from "./state.js";
import { byId } from "./util.js";

const T = () => window.__LAB_THUMBS || { sheets: {} };
const sexKey = () => (state.flags.male ? "M" : "F");

// Sprite cell for (sheet, id): a span sized by CSS aspect-ratio, background positioned in percent.
function thumbEl(sheet, id) {
  const S = T().sheets[sheet];
  const span = document.createElement("span");
  span.className = "th";
  const i = S && id != null ? S.ids[id] : undefined;
  if (i === undefined) {
    span.classList.add("th-none");
    return span;
  }
  const col = i % S.cols, row = Math.floor(i / S.cols);
  span.style.backgroundImage = `url(${S.src})`;
  span.style.backgroundSize = `${S.cols * 100}% ${S.rows * 100}%`;
  span.style.backgroundPosition = `${S.cols > 1 ? (col / (S.cols - 1)) * 100 : 0}% ${S.rows > 1 ? (row / (S.rows - 1)) * 100 : 0}%`;
  return span;
}

// Which thumbnail an option shows. The "(preset)" entry (value "") uses its data-thumb hint (the catalogue item the
// preset's own one is); without one, the preset's own head shot.
const PICKERS = {
  avatar: { sheet: () => "presets", key: (o) => o.text, shape: "portrait", groups: true },
  faceshape: { sheet: () => "faces_" + sexKey(), key: (o) => o.value || o.dataset.thumb, fallback: "presets_head", shape: "square", below: true },
  brows: { sheet: () => "brows_" + sexKey(), key: (o) => o.value || o.dataset.thumb, shape: "wide", below: true },
  glasses: { sheet: () => "glasses", key: (o) => (o.value === "none" ? "none" : o.value || o.dataset.thumb), shape: "wide", below: true },
  hairstyle: { sheet: () => "hair_" + sexKey(), key: (o) => o.value || o.dataset.thumb, fallback: "presets_head", shape: "square", below: true },
  beardstyle: { sheet: () => "beards", key: (o) => o.value || o.dataset.thumb, shape: "square", below: true },
};

// same-shape hairstyles share one thumbnail (labels.js sameShape): the first member that has one
function resolve(sheet, key) {
  const S = T().sheets[sheet];
  if (!S || !key) return key;
  if (S.ids[key] !== undefined) return key;
  const G = window.__LAB_LABELS && window.__LAB_LABELS.sameShape && window.__LAB_LABELS.sameShape.hair;
  const g = G && G.find((x) => x.includes(key));
  return (g && g.find((x) => S.ids[x] !== undefined)) || key;
}

// Captions drop the picker's own word (Elie, 8 Dec 2026): "B · thin arch" under Brows, not "Brows B · thin arch".
// The summary chips keep the full name.
const OBVIOUS = /^(Brows|Face) (?=[A-Z] · )/;
function caption(o) {
  const name = (o.label || o.text).replace(/ \(preset\)$/, "").replace(OBVIOUS, "");
  const cap = document.createElement("span");
  cap.className = "tc";
  if (/ \(preset\)$/.test(o.label || o.text)) {
    const b = document.createElement("span");
    b.className = "badge-preset";
    b.textContent = "Preset";
    cap.append(b, " ");
  }
  cap.append(name);
  return cap;
}

// Presets: group tabs (Elie, 7 Dec 2026): All · Healthcare · Business · Everyday, real tabs over the preset grid (from
// the preset list's groups). A search looks through every group (the All tab is shown while the box has text).
let presetGroup = "";
function buildGroupTabs(sel, q) {
  const box = byId("preset-groups");
  if (!box) return;
  const labels = [...sel.children].filter((n) => n.tagName === "OPTGROUP").map((n) => n.label);
  if (presetGroup && !labels.includes(presetGroup)) presetGroup = "";
  const cur = q ? "" : presetGroup;
  const all = ["", ...labels];
  box.replaceChildren(
    ...all.map((l, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "ptab-" + i;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "tiles-avatar");
      b.textContent = l ? l.replace(/ clothes$/i, "") : "All";
      b.title = l ? l + " presets" : "All presets";
      b.setAttribute("aria-selected", String(l === cur));
      b.tabIndex = l === cur ? 0 : -1;
      b.onclick = () => {
        if (byId("preset-search")) byId("preset-search").value = "";
        presetGroup = l;
        build("avatar");
      };
      b.onkeydown = (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const k = (i + d + all.length) % all.length;
        byId("ptab-" + k) && byId("ptab-" + k).click();
        byId("ptab-" + k) && byId("ptab-" + k).focus(); // keyboard: focus follows the tab (the list is rebuilt)
      };
      return b;
    }),
  );
  const g = byId("tiles-avatar");
  if (g) g.setAttribute("aria-labelledby", "ptab-" + all.indexOf(cur));
}

// Preset search (7 Dec 2026): name + internal id + group + outfit + role words + sex, each typed word must start a
// word of that text ("doc" finds the doctors, "man" does not find "woman").
const OUTFIT_WORDS = {
  "white coat": "doctor physician clinician medical healthcare hospital clinic lab coat gloves",
  suit: "business formal office executive professional",
  shirt: "business office professional work",
  hoodie: "casual student teen young",
  "tee-shirt": "t-shirt tshirt tee casual",
  pullover: "sweater jumper casual",
  sweatshirt: "sweater jumper casual",
  "teddy jacket": "jacket bomber varsity casual",
  "puffer coat": "coat jacket winter outdoor",
  "long coat": "coat jacket winter outdoor",
};
function searchText(o) {
  const L = window.__LAB_LABELS && window.__LAB_LABELS.presets && window.__LAB_LABELS.presets[o.text];
  let male = false;
  try {
    male = !!JSON.parse(o.dataset.flags || "{}").male;
  } catch {}
  const grp = (o.parentElement && o.parentElement.label) || "";
  return [o.label, o.text.replace(/[_-]/g, " "), grp, L && L.outfit, L && OUTFIT_WORDS[L.outfit], male ? "man men male" : "woman women female"]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function matches(o, q) {
  const h = searchText(o);
  return q.split(/\s+/).every((w) => new RegExp("(^|[^a-z0-9])" + esc(w)).test(h));
}

function build(id) {
  const sel = byId(id), P = PICKERS[id], grid = byId("tiles-" + id);
  if (!sel || !grid) return;
  const q = id === "avatar" && byId("preset-search") ? byId("preset-search").value.trim().toLowerCase() : "";
  const only = id === "avatar" && !q ? presetGroup : "";
  if (id === "avatar") buildGroupTabs(sel, q);
  const frag = document.createDocumentFragment();
  let section = null;
  const addTile = (o) => {
    if (q && !(id === "avatar" ? matches(o, q) : (o.label + " " + o.text).toLowerCase().includes(q))) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tile pick " + P.shape;
    b.dataset.value = o.value;
    b.setAttribute("aria-pressed", String(o.value === sel.value));
    let key = P.key(o), sheet = P.sheet();
    key = resolve(sheet, key);
    let th = thumbEl(sheet, key);
    if (th.classList.contains("th-none") && P.fallback && !o.value) th = thumbEl(P.fallback, state.avatarName);
    b.title = o.label || o.text;
    const ov = document.createElement("span"); // caption on the picture (Elie, 8 Dec 2026): every tile the same size
    ov.className = "ov";
    ov.append(caption(o));
    b.append(th, ov);
    b.onclick = () => {
      if (sel.value === o.value) return;
      sel.value = o.value;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      sync();
    };
    (section || frag).appendChild(b);
  };
  for (const node of sel.children) {
    if (node.tagName === "OPTGROUP") {
      if (only && node.label !== only) continue;
      const kids = [...node.children];
      if (P.groups) {
        const h = document.createElement("h4");
        h.className = "tile-group";
        h.textContent = node.label;
        const g = document.createElement("div");
        g.className = "tile-grid " + P.shape;
        section = g;
        kids.forEach(addTile);
        section = null;
        if (g.children.length) frag.append(...(only ? [g] : [h, g])); // one group shown: its tab is the heading
      } else {
        kids.forEach(addTile);
      }
    } else {
      addTile(node);
    }
  }
  if (id === "avatar" && q && !frag.querySelector("button")) {
    // nothing found: say where outfits are (any preset can wear them)
    const outfits = [...document.querySelectorAll("#row-outfit [data-outfit] .tn")].slice(1).map((t) => t.textContent);
    const p = document.createElement("p");
    p.className = "hint search-empty";
    p.textContent = `No preset matches "${q}". ` + (outfits.length ? `Outfits (${outfits.join(", ")}) fit every preset: pick a preset, then the Outfit tab.` : "");
    frag.appendChild(p);
  }
  grid.replaceChildren(frag);
  grid.classList.toggle("grouped", !!P.groups);
  grid.classList.toggle("below", !!P.below); // face shape, brows, glasses, hair, beards: caption under the picture (only presets and outfits have it on the picture)
}

// pressed state follows the select's value (also after Undo/Redo, preset changes, programmatic changes)
export function sync() {
  for (const id of Object.keys(PICKERS)) {
    const sel = byId(id), grid = byId("tiles-" + id);
    if (!sel || !grid) continue;
    grid.querySelectorAll("button.pick").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.value === sel.value));
      b.disabled = sel.disabled;
    });
  }
  outfitThumbs();
  filterOutfits();
}

// Outfit tab: group tabs like the presets' (Elie, 8 Dec 2026): All · Healthcare · Business · Everyday. Each kit tile
// says its group in data-group (both index.html); the "Preset outfit" tile shows under All and under its preset's own
// group (a Business preset's suit counts as a Business outfit). Business has no kit yet: an empty tab says so.
const OUTFIT_GROUPS = ["", "Healthcare", "Business", "Everyday"];
let outfitGroup = "";
const groupKey = (g) => (g || "").replace(/ clothes$/i, "");
function presetGroupOf() {
  const sel = byId("avatar"), o = sel && sel.selectedOptions[0];
  return groupKey(o && o.parentElement && o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : "");
}
function buildOutfitTabs() {
  const tiles = document.querySelector("#row-outfit .tiles");
  if (!tiles || byId("outfit-groups")) return;
  const box = document.createElement("div");
  box.id = "outfit-groups";
  box.className = "ptabs";
  box.setAttribute("role", "tablist");
  box.setAttribute("aria-label", "Outfit groups");
  box.append(
    ...OUTFIT_GROUPS.map((l, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "otab-" + i;
      b.dataset.group = l;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "outfit-tiles");
      b.textContent = l || "All";
      b.title = l ? l + " outfits" : "All outfits";
      b.onclick = () => {
        outfitGroup = l;
        filterOutfits();
      };
      b.onkeydown = (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const t = byId("otab-" + ((i + d + OUTFIT_GROUPS.length) % OUTFIT_GROUPS.length));
        t.click();
        t.focus();
      };
      return b;
    }),
  );
  tiles.id = "outfit-tiles";
  tiles.setAttribute("role", "tabpanel");
  tiles.before(box);
  const empty = document.createElement("p");
  empty.className = "hint outfit-empty";
  empty.id = "outfit-empty";
  empty.hidden = true;
  tiles.after(empty);
  filterOutfits();
}
function filterOutfits() {
  const box = byId("outfit-groups");
  if (!box) return;
  const pg = presetGroupOf();
  box.querySelectorAll("[role=tab]").forEach((b) => {
    const on = b.dataset.group === outfitGroup;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
  });
  byId("outfit-tiles").setAttribute("aria-labelledby", "otab-" + OUTFIT_GROUPS.indexOf(outfitGroup));
  let n = 0;
  document.querySelectorAll("#row-outfit [data-outfit]").forEach((b) => {
    const g = b.dataset.outfit ? b.dataset.group || "" : pg;
    const show = !outfitGroup || g === outfitGroup;
    b.classList.toggle("tab-off", !show);
    if (show) n++;
  });
  const e = byId("outfit-empty");
  e.hidden = n > 0;
  if (!n) e.textContent = `No ${outfitGroup.toLowerCase()} outfits yet. ` + (outfitGroup === "Business" ? "For a suit or a shirt, pick a Business preset and keep its own outfit." : "");
}

// Outfit tab: the four outfit tiles get pictures (the preset's own clothes = its bust shot)
let outfitFor = "";
function outfitThumbs() {
  const k = state.avatarName + "|" + sexKey();
  if (k === outfitFor || !state.avatarName) return;
  outfitFor = k;
  document.querySelectorAll("#row-outfit [data-outfit]").forEach((b) => {
    const old = b.querySelector(".th");
    if (old) old.remove();
    const v = b.dataset.outfit;
    b.prepend(v ? thumbEl("outfits_" + sexKey(), v) : thumbEl("presets", state.avatarName));
    if (!b.querySelector(":scope > .ov")) {
      // name, subtitle and greyed reason go on the picture (8 Dec 2026)
      const ov = document.createElement("span");
      ov.className = "ov";
      ov.append(...b.querySelectorAll(":scope > .tn, :scope > .ts, :scope > .why"));
      b.append(ov);
    }
  });
}

export function initTiles() {
  if (!window.__LAB_THUMBS) return; // no thumbnails: the plain pickers stay
  document.body.classList.add("has-tiles");
  for (const id of Object.keys(PICKERS)) {
    const sel = byId(id);
    if (!sel) continue;
    const grid = document.createElement("div");
    grid.id = "tiles-" + id;
    grid.className = "tile-grid " + PICKERS[id].shape;
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", sel.getAttribute("aria-label") || id);
    (sel.closest(".avrow") || sel).after(grid);
    if (id === "avatar") {
      const tabs = document.createElement("div");
      tabs.id = "preset-groups";
      tabs.className = "ptabs";
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Preset groups");
      grid.before(tabs);
      grid.setAttribute("role", "tabpanel");
    }
    sel.classList.add("as-tiles");
    new MutationObserver(() => build(id)).observe(sel, { childList: true, subtree: true });
    sel.addEventListener("change", sync);
    build(id);
  }
  const s = byId("preset-search");
  if (s) s.addEventListener("input", () => build("avatar"));
  outfitThumbs();
  buildOutfitTabs();
}
