// Small helpers: DOM lookup, maths, colours, geometry utilities shared by every module.

import * as THREE from "../vendor/three-r187.js";

export const randBetween = (s, e) => s + Math.random() * (e - s);

export const smoothClamp01 = (s) => ((s = Math.min(1, Math.max(0, s))), s * s * (3 - 2 * s));

export function readAttribute(s, e) {
  let t = new Float32Array(s.count * e);
  let n = ["getX", "getY", "getZ"];
  for (let i = 0; i < s.count; i++) {
    for (let r = 0; r < e; r++) {
      t[i * e + r] = s[n[r]](i);
    }
  }
  return t;
}

export function colourToSRGB255(s) {
  let e = new THREE.Color(s);
  e.convertLinearToSRGB();
  return [e.r * 255, e.g * 255, e.b * 255];
}

export function meanRGB(s) {
  let e = 0;
  let t = 0;
  let n = 0;
  let i = s.length / 4;
  for (let r = 0; r < s.length; r += 4) {
    e += s[r];
    t += s[r + 1];
    n += s[r + 2];
  }
  return [e / i, t / i, n / i];
}

export function rgbDistance(s, e) {
  return Math.hypot(s[0] - e[0], s[1] - e[1], s[2] - e[2]);
}

export function weldVertices(s) {
  let e = new Map();
  let t = new Uint32Array(s.length / 3);
  for (let n = 0; n < t.length; n++) {
    let i =
      Math.round(s[n * 3] * 1e5) +
      "," +
      Math.round(s[n * 3 + 1] * 1e5) +
      "," +
      Math.round(s[n * 3 + 2] * 1e5);
    let r = e.get(i);
    if (r === undefined) {
      r = e.size;
      e.set(i, r);
    }
    t[n] = r;
  }
  return {
    ids: t,
    count: e.size,
  };
}

export function recomputeWeldedNormals(s, e) {
  let t = s.attributes.position.array;
  let n = s.index.array;
  let i = new Float32Array(e.count * 3);
  let r = s.attributes.normal.array;
  for (let o = 0; o < n.length; o += 3) {
    let a = n[o] * 3;
    let l = n[o + 1] * 3;
    let c = n[o + 2] * 3;
    let h = t[l] - t[a];
    let u = t[l + 1] - t[a + 1];
    let f = t[l + 2] - t[a + 2];
    let d = t[c] - t[a];
    let p = t[c + 1] - t[a + 1];
    let _ = t[c + 2] - t[a + 2];
    let m = u * _ - f * p;
    let g = f * d - h * _;
    let M = h * p - u * d;
    for (let S of [n[o], n[o + 1], n[o + 2]]) {
      let y = e.ids[S] * 3;
      i[y] += m;
      i[y + 1] += g;
      i[y + 2] += M;
    }
  }
  for (let o = 0; o < e.ids.length; o++) {
    let a = e.ids[o] * 3;
    let l = Math.hypot(i[a], i[a + 1], i[a + 2]) || 1;
    r[o * 3] = i[a] / l;
    r[o * 3 + 1] = i[a + 1] / l;
    r[o * 3 + 2] = i[a + 2] / l;
  }
  s.attributes.normal.needsUpdate = true;
}

export const byId = (s) => document.getElementById(s);

// Client-facing name of a catalogue entry (data/labels.js: window.__LAB_LABELS[kind][id]); the kit's own
// label when none is set. kind: faces, brows, hair, beards, glasses. Ids and recipes are unchanged.
export function displayName(kind, id, fallback) {
  const L = window.__LAB_LABELS && window.__LAB_LABELS[kind];
  const v = L && L[id];
  return (v && (typeof v === "string" ? v : v.name)) || fallback || id;
}

// Two entries with the same shape (only the colour differs), e.g. a hairstyle and the avatar's own hairstyle.
export function sameShape(kind, a, b) {
  const G = window.__LAB_LABELS && window.__LAB_LABELS.sameShape && window.__LAB_LABELS.sameShape[kind];
  return a === b || !!(G && G.some((g) => g.includes(a) && g.includes(b)));
}

// Reason line shown under a greyed control (step 4); "" removes it.
export function setWhy(el, text) {
  if (!el) return;
  el = el.querySelector(":scope > .ov") || el; // tiles with the caption on the picture: the reason goes there too
  let w = el.querySelector(":scope > .why");
  if (!text) {
    if (w) w.remove();
    return;
  }
  if (!w) {
    w = document.createElement(el.tagName === "BUTTON" ? "span" : "p");
    w.className = "why";
    el.appendChild(w);
  }
  w.textContent = text;
}

// First entry of a picker: what the current preset has, by name (step 2: no more "Own …").
export const fromPreset = (name) => name + " (preset)";

// Options merged into another one (near-identical look): left out of the pickers, unless already chosen.
export function hiddenOption(kind, id) {
  const H = window.__LAB_LABELS && window.__LAB_LABELS.hidden && window.__LAB_LABELS.hidden[kind];
  return !!(H && H.includes(id));
}

export /* Hospital gown as an outfit option for any avatar (Wonda Avatar Lab).
Swaps the avatar's body and clothes for the shared gown kit of its gender while the avatar loads,
before the Lab sets it up, so body size, pregnancy, child stages, colours and export treat it
exactly like the former dedicated gown avatars. */
function addMorphTarget(m, nm, arr, A) {
  let g = m.geometry;
  let ma = g.morphAttributes;
  if (!(ma.position && ma.position.length)) {
    g.morphTargetsRelative = true;
  }
  ma.position = ma.position || [];
  let i = ma.position.length;
  let at = new A(arr, 3);
  at.name = nm;
  ma.position.push(at);
  if (ma.normal) {
    ma.normal.push(new A(new Float32Array(arr.length), 3));
  }
  if (ma.color) {
    ma.color.push(
      new A(
        new Float32Array(g.attributes.position.count * (ma.color[0].itemSize || 4)),
        ma.color[0].itemSize || 4,
      ),
    );
  }
  m.morphTargetDictionary = m.morphTargetDictionary || {};
  m.morphTargetDictionary[nm] = i;
  m.morphTargetInfluences = m.morphTargetInfluences || [];
  m.morphTargetInfluences[i] = 0;
}

export function base64ToFloat32(b) {
  let s = atob(b);
  let u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    u[i] = s.charCodeAt(i);
  }
  return new Float32Array(u.buffer);
}

export function bindPosition(m, n) {
  let i = m.skeleton.bones.findIndex((b) => b.name === n);
  return i < 0
    ? null
    : new THREE.Vector3().setFromMatrixPosition(m.skeleton.boneInverses[i].clone().invert());
}

export function smoothstep(a, b, x) {
  let t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function strokeRibbon(c, P, W, col) {
  let n = P.length;
  if (n < 2) {
    return;
  }
  let N = 24;
  let Q = [];
  for (let k = 0; k < N; k++) {
    let s = (k / (N - 1)) * (n - 1);
    let i = Math.min(n - 2, Math.floor(s));
    let f = s - i;
    Q.push([P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]);
  }
  let L = [];
  let R = [];
  for (let k = 0; k < N; k++) {
    let a = Q[Math.max(0, k - 1)];
    let b = Q[Math.min(N - 1, k + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let d = Math.hypot(dx, dy) || 1;
    let t = k / (N - 1);
    let h = (W / 2) * (0.08 + 0.92 * Math.pow(Math.sin(Math.PI * t), 0.75));
    L.push([Q[k][0] - (dy / d) * h, Q[k][1] + (dx / d) * h]);
    R.push([Q[k][0] + (dy / d) * h, Q[k][1] - (dx / d) * h]);
  }
  c.fillStyle = col;
  c.beginPath();
  L.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  for (let i = R.length - 1; i >= 0; i--) {
    c.lineTo(R[i][0], R[i][1]);
  }
  c.closePath();
  c.fill();
}
