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
  faceshape: { sheet: () => "faces_" + sexKey(), key: (o) => o.value || o.dataset.thumb, fallback: "presets_head", shape: "square" },
  brows: { sheet: () => "brows_" + sexKey(), key: (o) => o.value || o.dataset.thumb, shape: "wide" },
  glasses: { sheet: () => "glasses", key: (o) => (o.value === "none" ? "none" : o.value || o.dataset.thumb), shape: "wide" },
  hairstyle: { sheet: () => "hair_" + sexKey(), key: (o) => o.value || o.dataset.thumb, fallback: "presets_head", shape: "square" },
  beardstyle: { sheet: () => "beards", key: (o) => o.value || o.dataset.thumb, shape: "square" },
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

function caption(o) {
  const name = (o.label || o.text).replace(/ \(preset\)$/, "");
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

function build(id) {
  const sel = byId(id), P = PICKERS[id], grid = byId("tiles-" + id);
  if (!sel || !grid) return;
  const q = id === "avatar" && byId("preset-search") ? byId("preset-search").value.trim().toLowerCase() : "";
  const frag = document.createDocumentFragment();
  let section = null;
  const addTile = (o) => {
    if (q && !(o.label + " " + o.text).toLowerCase().includes(q)) return;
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
    b.append(th, caption(o));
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
        if (g.children.length) frag.append(h, g);
      } else {
        kids.forEach(addTile);
      }
    } else {
      addTile(node);
    }
  }
  grid.replaceChildren(frag);
  grid.classList.toggle("grouped", !!P.groups);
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
    sel.classList.add("as-tiles");
    new MutationObserver(() => build(id)).observe(sel, { childList: true, subtree: true });
    sel.addEventListener("change", sync);
    build(id);
  }
  const s = byId("preset-search");
  if (s) s.addEventListener("input", () => build("avatar"));
  outfitThumbs();
}
