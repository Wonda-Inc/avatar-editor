// Face texture work: eyes (colour, pupils, red eyes), beard (painted maps and beard meshes), painted
// hair detection and recolouring, face details.

import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { hairColourMask } from "./hair.js";
import { AGE_STAGES, isChildStage } from "./state.js";
import { colourToSRGB255, meanRGB, smoothstep, strokeRibbon } from "./util.js";

export function setupEyeTexture() {
  state.eyeTexture = null;
  let ms = ["EyeLeft", "EyeRight"]
    .map((n) => state.model.getObjectByName(n))
    .filter((m) => m && m.isMesh && m.material && m.material.map && m.material.map.image);
  if (!ms.length) {
    return;
  }
  let f = ms[0].material.map;
  let img = f.image;
  let w = img.width;
  let h = img.height;
  let o = document.createElement("canvas");
  o.width = w;
  o.height = h;
  let x = o.getContext("2d", {
    willReadFrequently: true,
  });
  x.drawImage(img, 0, 0);
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let t = new THREE.CanvasTexture(c);
  t.flipY = f.flipY;
  t.colorSpace = f.colorSpace;
  t.wrapS = f.wrapS;
  t.wrapT = f.wrapT;
  t.channel = f.channel;
  let mt = ms[0].material.clone();
  mt.map = t;
  ms.forEach((m) => (m.material = mt));
  state.eyeTexture = {
    w,
    h,
    d: x.getImageData(0, 0, w, h),
    c,
    t,
  };
  drawEyes();
}

export function drawEyes() {
  let E = state.eyeTexture;
  if (!E) {
    return;
  }
  let x = E.c.getContext("2d");
  let S0 = E.d.data;
  let w = E.w;
  let h = E.h;
  let cx = w / 2;
  let cy = h / 2;
  let ri = 0.19 * w;
  let ro = 0.225 * w;
  let red = (state.settings.fx || []).includes("red");
  let pu = state.settings.pup || "";
  if (!state.settings.eye && !red && !pu) {
    x.putImageData(E.d, 0, 0);
    E.t.needsUpdate = true;
    return;
  }
  let S = S0;
  if (pu) {
    if (E.rp == null) {
      let mean = (r) => {
        let s = 0;
        let n = 0;
        for (let a = 0; a < 32; a++) {
          let X = Math.round(cx + r * Math.cos((a / 32) * 6.2832) - 0.5);
          let Y = Math.round(cy + r * Math.sin((a / 32) * 6.2832) - 0.5);
          if (X < 0 || Y < 0 || X >= w || Y >= h) {
            continue;
          }
          let i = (Y * w + X) * 4;
          s += (S0[i] + S0[i + 1] + S0[i + 2]) / 3;
          n++;
        }
        return s / (n || 1);
      };
      let c0 = mean(0.6);
      let ir = mean(ri * 0.75);
      let rp = ri * 0.35;
      for (let r = 1; r < ri * 0.8; r += 0.25) {
        if (mean(r) > c0 + (ir - c0) * 0.5) {
          rp = r;
          break;
        }
      }
      E.rp = rp;
    }
    let rp = E.rp;
    let rn = pu === "pin" ? Math.max(0.8, rp * 0.4) : Math.min(ri * 0.82, rp * 1.75);
    let O = new Uint8ClampedArray(S0);
    for (let y = 0; y < h; y++) {
      for (let X = 0; X < w; X++) {
        let dx = X + 0.5 - cx;
        let dy = y + 0.5 - cy;
        let d = Math.hypot(dx, dy);
        if (d >= ri) {
          continue;
        }
        let ds = d <= rn ? (d * rp) / rn : rp + ((d - rn) * (ri - rp)) / (ri - rn);
        let k = d > 1e-6 ? ds / d : 0;
        let sx = Math.min(w - 1.001, Math.max(0, cx + dx * k - 0.5));
        let sy = Math.min(h - 1.001, Math.max(0, cy + dy * k - 0.5));
        let x0 = Math.floor(sx);
        let y0 = Math.floor(sy);
        let fx = sx - x0;
        let fy = sy - y0;
        let o = (y * w + X) * 4;
        for (let q = 0; q < 3; q++) {
          let a = S0[(y0 * w + x0) * 4 + q];
          let b = S0[(y0 * w + x0 + 1) * 4 + q];
          let c = S0[((y0 + 1) * w + x0) * 4 + q];
          let e = S0[((y0 + 1) * w + x0 + 1) * 4 + q];
          O[o + q] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy;
        }
      }
    }
    S = O;
  }
  let O = new Uint8ClampedArray(S);
  if (state.settings.eye) {
    let T = colourToSRGB255(state.settings.eye);
    let sm = 0;
    let n = 0;
    for (let y = 0; y < h; y++) {
      for (let X = 0; X < w; X++) {
        let i = (y * w + X) * 4;
        let l = (S[i] + S[i + 1] + S[i + 2]) / 3;
        if (Math.hypot(X + 0.5 - cx, y + 0.5 - cy) < ri && l > 25) {
          sm += l;
          n++;
        }
      }
    }
    let mn = sm / (n || 1);
    for (let y = 0; y < h; y++) {
      for (let X = 0; X < w; X++) {
        let d = Math.hypot(X + 0.5 - cx, y + 0.5 - cy);
        let a = d <= ri ? 1 : d >= ro ? 0 : (ro - d) / (ro - ri);
        if (!a) {
          continue;
        }
        let i = (y * w + X) * 4;
        let l = (S[i] + S[i + 1] + S[i + 2]) / 3;
        if (l > mn * 1.8) {
          continue;
        }
        let k = l / mn;
        for (let q = 0; q < 3; q++) {
          O[i + q] = S[i + q] + (Math.min(255, T[q] * k) - S[i + q]) * a;
        }
      }
    }
  }
  if (red) {
    for (let y = 0; y < h; y++) {
      for (let X = 0; X < w; X++) {
        let d = Math.hypot(X + 0.5 - cx, y + 0.5 - cy);
        if (d <= ro) {
          continue;
        }
        let i = (y * w + X) * 4;
        let l = (O[i] + O[i + 1] + O[i + 2]) / 3;
        let m = smoothstep(110, 190, l) * (0.45 + 0.55 * Math.min(1, (d - ro) / (0.5 * w - ro)));
        O[i + 1] *= 1 - 0.3 * m;
        O[i + 2] *= 1 - 0.34 * m;
      }
    }
  }
  x.putImageData(new ImageData(O, w, h), 0, 0);
  E.t.needsUpdate = true;
}

export function loadReferenceImages() {
  return (
    state.referenceImagesPromise ||
    (state.referenceImagesPromise = Promise.all(
      [window.__LAB_FACE, window.__LAB_MASK].map(
        (u) =>
          new Promise((r, j) => {
            let i = new Image();
            i.onload = () => r(i);
            i.onerror = j;
            i.src = u;
          }),
      ),
    ))
  );
}

export function sampleSkinTone(D, w, h) {
  let s = [0, 0, 0];
  let n = 0;
  for (let y = Math.floor(0.344 * h); y < 0.39 * h; y++) {
    for (let x = Math.floor(0.39 * w); x < 0.43 * w; x++) {
      let i = (y * w + x) * 4;
      s[0] += D[i];
      s[1] += D[i + 1];
      s[2] += D[i + 2];
      n++;
    }
  }
  return s.map((v) => v / (n || 1));
} /* Beard option. Painted beards: a per-avatar beard map (beards/<avatar>.png, R = beard opacity, G = area to replace
  when the beard is removed). "Own": original face, hair colour recolours only the beard map. "None": the area is
  replaced by the beard-free reference face matched to the avatar's skin tone, lips kept. Beard meshes are hidden. */

export /* Beard option. Painted beards: a per-avatar beard map (beards/<avatar>.png, R = beard opacity, G = area to replace
when the beard is removed). "Own": original face, hair colour recolours only the beard map. "None": the area is
replaced by the beard-free reference face matched to the avatar's skin tone, lips kept. Beard meshes are hidden. */
async function loadBeardMap(u, w, h) {
  let r = await fetch(u);
  if (!r.ok) {
    throw new Error("beard map HTTP " + r.status);
  }
  let bm = await createImageBitmap(await r.blob());
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let x = c.getContext("2d", {
    willReadFrequently: true,
  });
  x.drawImage(bm, 0, 0, w, h);
  let d = x.getImageData(0, 0, w, h).data;
  let a = new Float32Array(w * h);
  let m = new Float32Array(w * h);
  for (let q = 0, p = 0; q < a.length; q++, p += 4) {
    a[q] = d[p] / 255;
    m[q] = d[p + 1] / 255;
  }
  return {
    a,
    m,
    f: 0.3,
  };
}

export async function applyBeard() {
  if (!state.model) {
    return;
  }
  let kid = isChildStage() && !!state.flags.male;
  let none = !kid && (state.settings.beard || "") === "none";
  let o = state.model;
  state.model.traverse((m) => {
    if (m.isMesh && /Beard/i.test(m.name)) {
      m.visible = !(kid || none);
    }
  });
  let F = state.perso && state.perso.ok && state.perso.tex.face;
  if (!F) {
    return;
  }

  let x = F.orig.getContext("2d", {
    willReadFrequently: true,
  });
  if (!F.bk) {
    F.bk = new ImageData(new Uint8ClampedArray(F.data.data), F.w, F.h);
  }
  if (state.flags.beardMap && F.bm === undefined) {
    F.bm = null;
    try {
      let B = await loadBeardMap(state.flags.beardMap, F.w, F.h);
      let D = F.bk.data;
      let s = 0;
      let n = 0;
      for (let q = 0, p = 0; q < B.a.length; q++, p += 4) {
        if (B.a[q] > 0.5) {
          s += (D[p] + D[p + 1] + D[p + 2]) / 765;
          n++;
        }
      }
      B.f = n ? s / n : 0.3;
      F.bm = B;
    } catch (e) {
      console.warn("Avatar Lab:", e.message);
    }
    if (state.model !== o) {
      return;
    }
    state.perso.drawTextures();
  }
  // Faces kit: the face was composed with and without the beard layer; just switch.
  if (state.faces && state.faces.noBeard && F.w === state.faces.w) {
    let want = kid || none ? state.faces.noBeard : state.faces.withBeard;
    if (F.data !== want) {
      F.orig.getContext("2d").putImageData(want, 0, 0);
      F.data = want;
      F.deb = kid || none ? "faces" : 0;
      state.perso.drawTextures();
    }
    return;
  }
  let mode = kid ? "kid" : none && F.bm ? "adult" : "";
  if (F.deb && F.deb !== mode) {
    x.putImageData(F.bk, 0, 0);
    F.data = new ImageData(new Uint8ClampedArray(F.bk.data), F.w, F.h);
    F.deb = 0;
    if (!mode) {
      state.perso.drawTextures();
    }
  }
  if (!mode || F.deb === mode) {
    return;
  }
  let fi;
  let mi;
  try {
    [fi, mi] = await loadReferenceImages();
  } catch {
    return;
  }
  if (state.model !== o || F.deb) {
    return;
  }
  let w = F.w;
  let h = F.h;
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let cx = c.getContext("2d", {
    willReadFrequently: true,
  });
  cx.drawImage(fi, 0, 0, w, h);
  let R = cx.getImageData(0, 0, w, h).data;
  let M = null;
  if (mode === "kid") {
    cx.clearRect(0, 0, w, h);
    cx.drawImage(mi, 0, 0, w, h);
    M = cx.getImageData(0, 0, w, h).data;
  }
  let D = F.bk.data;
  let ta = sampleSkinTone(D, w, h);
  let tr = sampleSkinTone(R, w, h);
  let O = new Uint8ClampedArray(D);
  for (let i = 0, q = 0; i < O.length; i += 4, q++) {
    let a = M ? M[i] / 255 : F.bm.m[q];
    if (!a) {
      continue;
    }
    for (let k = 0; k < 3; k++) {
      O[i + k] = D[i + k] * (1 - a) + Math.min(255, (R[i + k] * ta[k]) / (tr[k] || 1)) * a;
    }
  }
  let id = new ImageData(O, w, h);
  x.putImageData(id, 0, 0);
  F.data = id;
  F.deb = mode;
  state.perso.drawTextures();
}

export function recolourPaintedBeard(K, F, c, e, i) {
  let B = F.bm;
  if (!B || F.deb) {
    return;
  }
  let sk = !!K.params.skin;
  if (!(e > 0 || i || sk)) {
    return;
  }
  let w = F.w;
  let h = F.h;
  let im = c.getImageData(0, 0, w, h);
  let W = im.data;
  let D = F.data.data;
  let u = Math.min(1, e * 1.1);
  let fb = B.f || 0.3;
  for (let q = 0, p = 0; q < B.a.length; q++, p += 4) {
    let a = B.a[q];
    if (a < 0.02) {
      continue;
    }
    let l = (D[p] + D[p + 1] + D[p + 2]) / 765;
    let r = D[p];
    let g = D[p + 1];
    let b = D[p + 2];
    if (i) {
      let S = Math.min(1.6, Math.max(0.45, Math.sqrt(l / fb)));
      r = Math.min(255, i[0] * S);
      g = Math.min(255, i[1] * S);
      b = Math.min(255, i[2] * S);
    }
    if (u > 0) {
      let G = Math.min(1, Math.max(0, 0.55 + 0.9 * (l - fb))) * 255;
      r += (G * 0.98 - r) * u;
      g += (G * 0.98 - g) * u;
      b += (G - b) * u;
    }
    W[p] += (r - W[p]) * a;
    W[p + 1] += (g - W[p + 1]) * a;
    W[p + 2] += (b - W[p + 2]) * a;
  }
  c.putImageData(im, 0, 0);
}
/* Pregnancy, seen from the front: the flanks of the belly bulge sideways, strongly on Thin bodies, slightly on Medium,
   not at all on Large (where the waist is already as wide). Only x moves, so the side view is unchanged. */

export function drawFaceDetails(K, l, c) {
  let L = K.L;
  if (!L) {
    return;
  }
  let w = l.w;
  let h = l.h;
  let U = (x, y) => {
    let u = K.uvAt([x, y]);
    return u && [u[0] * w, u[1] * h];
  };
  let a = U(L.eyeX, L.eyeY - 0.02);
  let b = U(L.eyeX + 0.01, L.eyeY - 0.02);
  if (!a || !b) {
    return;
  }
  let pm = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.01;
  let ex = L.eyeX;
  let ey = L.eyeY;
  let fx = state.settings.fx || [];
  let poly = (pts) => {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  };
  let ring = (cx, cy, rx, ry, n) => {
    let o = [];
    for (let i = 0; i < n; i++) {
      let t = (i / n) * Math.PI * 2;
      let p = U(cx + rx * Math.cos(t), cy + ry * Math.sin(t));
      if (p) {
        o.push(p);
      }
    }
    return o;
  };
  c.save();
  c.globalCompositeOperation = "multiply";
  c.lineCap = "round";
  c.lineJoin = "round";
  if (fx.includes("tired")) {
    for (let s of [-1, 1]) {
      let o = [];
      for (let t = 0; t <= 1.0001; t += 1 / 14) {
        let p = U(s * (ex - 0.017 + 0.034 * t), ey - 0.0125 - 0.0045 * Math.sin(Math.PI * t));
        if (p) {
          o.push(p);
        }
      }
      c.filter = "blur(" + (0.0035 * pm).toFixed(1) + "px)";
      c.strokeStyle = "rgba(115,78,105,.5)";
      strokeRibbon(c, o, 0.008 * pm, c.strokeStyle);
      strokeRibbon(
        c,
        o.map((p) => [p[0], p[1] - 0.003 * pm]),
        0.004 * pm,
        "rgba(150,110,120,.35)",
      );
    }
  }
  if (fx.includes("black")) {
    let s = -1;
    let cx = s * ex;
    let cy = ey - 0.003;
    c.filter = "blur(" + (0.005 * pm).toFixed(1) + "px)";
    c.fillStyle = "rgba(80,40,75,.62)";
    poly(ring(cx, cy, 0.024, 0.02, 28));
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(150,45,60,.35)";
    poly(ring(cx + s * 0.006, cy - 0.008, 0.016, 0.01, 24));
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(95,60,40,.25)";
    poly(ring(cx + s * 0.01, cy - 0.014, 0.012, 0.008, 20));
    c.closePath();
    c.fill();
  }
  if (fx.includes("acne")) {
    let r = 7;
    let rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    let ch = isFinite(L.chinY) ? L.chinY : ey - 0.1;
    let zs = [
      [0.026, 0.056, ey - 0.046, ey - 0.02, 10],
      [-0.056, -0.026, ey - 0.046, ey - 0.02, 10],
      [-0.035, 0.035, ey + 0.03, ey + 0.055, 7],
      [-0.016, 0.016, ch + 0.006, ch + 0.02, 4],
    ];
    c.filter = "none";
    for (let [x0, x1, y0, y1, n] of zs) {
      for (let i = 0; i < n; i++) {
        let p = U(x0 + (x1 - x0) * rnd(), y0 + (y1 - y0) * rnd());
        if (!p) {
          continue;
        }
        let rr = (0.0016 + 0.0014 * rnd()) * pm;
        let g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], rr);
        g.addColorStop(0, "rgba(175,55,55,.75)");
        g.addColorStop(0.55, "rgba(195,85,80,.45)");
        g.addColorStop(1, "rgba(210,120,110,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(p[0], p[1], rr, 0, 7);
        c.fill();
        if (rnd() < 0.35) {
          c.save();
          c.globalCompositeOperation = "source-over";
          c.fillStyle = "rgba(255,235,215,.55)";
          c.beginPath();
          c.arc(p[0], p[1], rr * 0.28, 0, 7);
          c.fill();
          c.restore();
        }
      }
    }
  }
  if (fx.includes("freckles")) {
    // Small sun freckles over the nose bridge and the upper cheeks, denser in the middle of each patch.
    // Multiplied onto the skin, so they read lightly on dark skin and stronger on fair skin.
    let r = 11;
    let rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    let patches = [
      [0.03, ey - 0.024, 0.026, 0.014, 70],
      [-0.03, ey - 0.024, 0.026, 0.014, 70],
      [0, ey - 0.019, 0.011, 0.012, 26],
    ];
    c.filter = "blur(" + (0.00035 * pm).toFixed(2) + "px)";
    for (let [cx, cy, rx, ry, n] of patches) {
      for (let i = 0; i < n; i++) {
        let t = rnd() * Math.PI * 2;
        let d = Math.pow(rnd(), 0.8);
        let p = U(cx + rx * d * Math.cos(t), cy + ry * d * Math.sin(t));
        if (!p) {
          continue;
        }
        let rr = (0.00045 + 0.0006 * rnd()) * pm;
        let a = (0.28 + 0.3 * rnd()) * (1 - 0.5 * d);
        c.fillStyle = `rgba(150,92,62,${a.toFixed(3)})`;
        c.beginPath();
        c.ellipse(p[0], p[1], rr, rr * (0.75 + 0.3 * rnd()), t, 0, 7);
        c.fill();
      }
    }
  }
  if (fx.includes("red")) {
    c.filter = "blur(" + (0.002 * pm).toFixed(1) + "px)";
    c.strokeStyle = "rgba(205,80,80,.5)";
    c.lineWidth = 0.0035 * pm;
    for (let s of [-1, 1]) {
      poly(ring(s * ex, ey - 0.001, 0.017, 0.0085, 28));
      c.closePath();
      c.stroke();
    }
  }
  let es = (AGE_STAGES[state.settings.stage] || {}).e || 0;
  if (es && L.nose && isFinite(L.nose.y) && L.mouth) {
    c.filter = "blur(" + (0.003 * pm).toFixed(1) + "px)";
    for (let s of [-1, 1]) {
      let o = [];
      let m = [];
      let e2 = [];
      for (let t = 0; t <= 1.0001; t += 1 / 12) {
        let p = U(
          s * (0.0215 + 0.0095 * t + 0.004 * Math.sin(Math.PI * t)),
          L.nose.y - 0.006 + (L.mouth.y + 0.008 - L.nose.y) * t,
        );
        if (p) {
          o.push(p);
        }
        let q = U(s * (0.026 + 0.004 * t), L.mouth.y - 0.004 - 0.022 * t);
        if (q) {
          m.push(q);
        }
      }
      for (let t = 0; t <= 1.0001; t += 1 / 14) {
        let p = U(s * (ex - 0.016 + 0.032 * t), ey - 0.012 - 0.004 * Math.sin(Math.PI * t));
        if (p) {
          e2.push(p);
        }
      }
      c.strokeStyle = "rgba(120,80,75," + Math.min(0.6, 0.32 * es).toFixed(3) + ")";
      strokeRibbon(c, o, 0.006 * pm, c.strokeStyle);
      c.strokeStyle = "rgba(120,80,75," + Math.min(0.5, 0.26 * es).toFixed(3) + ")";
      strokeRibbon(c, m, 0.005 * pm, c.strokeStyle);
      c.strokeStyle = "rgba(110,80,90," + Math.min(0.3, 0.17 * es).toFixed(3) + ")";
      strokeRibbon(c, e2, 0.007 * pm, c.strokeStyle);
    }
  }
  c.restore();
}

export function paintedHairMask(K, F) {
  if (K.$$hmFor === F.data) {
    return K.$$hm;
  }
  K.$$hmFor = F.data;
  K.$$hm = null;
  // Faces kit: the face is a clean base, so there is nothing to guess; painted hair comes only from the maps.
  if (state.faces && !(state.hair && state.hair.map)) {
    return null;
  }
  // Avatars with hair maps (hair/maps/<id>.png): painted hair and eyebrows are known exactly.
  if (state.hair && state.hair.map) {
    return (K.$$hm = hairColourMask(F.w, F.h));
  }
  // Otherwise (dropped files): guess painted hair from its colour.
  let T = K.tone;
  let H = K.hairMean;
  let L = K.L;
  if (!H || !L || !K.meshes.Wolf3D_Head) {
    return null;
  }
  let lum = (a) => (a[0] + a[1] + a[2]) / 3 + 1;
  let lT = lum(T);
  let lH = lum(H);
  let cT = T.map((v) => v / lT);
  let cH = H.map((v) => v / lH);
  let sep = Math.hypot(
    Math.hypot(cT[0] - cH[0], cT[1] - cH[1], cT[2] - cH[2]),
    0.6 * Math.abs(Math.log(lT / lH)),
  );
  if (sep < 0.35) {
    return null;
  }
  let g = K.meshes.Wolf3D_Head.geometry;
  let uv = g.attributes.uv;
  let ix = g.index ? g.index.array : null;
  let P = K.geo.Wolf3D_Head.base;
  let w = F.w;
  let h = F.h;
  if (!uv || !ix) {
    return null;
  }
  let fem = !!state.flags.pregnancy;
  let chn = isFinite(L.chinY) ? L.chinY : -1 / 0;
  let ex = L.eyeX;
  let ey = L.eyeY;
  let my = L.mouth.y;
  let mz = L.mouth.z;
  let ny = L.nose.y;
  let nz = L.nose.z;
  let bad = new Uint8Array(P.length / 3);
  let di = g.morphTargetDictionary || K.meshes.Wolf3D_Head.morphTargetDictionary;
  let pi = di ? di.mouthPucker : undefined;
  let pa = pi !== undefined && g.morphAttributes.position ? g.morphAttributes.position[pi] : null;
  let pl = null;
  let pm = 0;
  if (pa) {
    pl = new Float32Array(pa.count);
    for (let k = 0; k < pa.count; k++) {
      pl[k] = Math.hypot(pa.getX(k), pa.getY(k), pa.getZ(k));
      pm = Math.max(pm, pl[k]);
    }
  }
  for (let k = 0; k < bad.length; k++) {
    let x = P[k * 3];
    let y = P[k * 3 + 1];
    let z = P[k * 3 + 2];
    if (fem ? y < ey + 0.012 : !state.flags.beard ? y < ny + 0.01 : y < chn - 0.035) {
      bad[k] = 1;
      continue;
    }
    for (let s of [-1, 1]) {
      if (((x - s * ex) / 0.016) ** 2 + ((y - ey) / 0.008) ** 2 < 1) {
        bad[k] = 1;
      }
    }
    if (Math.abs(Math.abs(x) - ex) < 0.024 && y - ey > -0.009 && y - ey < 0.0055) {
      bad[k] = 1;
    }
    if (pl && pl[k] > 0.5 * pm) {
      bad[k] = pl[k] > 0.93 * pm ? 1 : 2;
    }
    if (Math.abs(x) < 0.03 && Math.abs(y - my) < 0.02 && z < mz - 0.004) {
      bad[k] = 1;
    }
    if (
      isFinite(nz) &&
      Math.abs(x) < 0.016 &&
      Math.abs(y - (ny - 0.006)) < 0.008 &&
      z > nz - 0.03
    ) {
      bad[k] = 1;
    }
  }
  let cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  let cx = cv.getContext("2d", {
    willReadFrequently: true,
  });
  for (let pass of [0, 1, 2]) {
    cx.fillStyle = ["#404040", "#808080", "#fff"][pass];
    cx.beginPath();
    for (let t = 0; t < ix.length; t += 3) {
      let a = ix[t];
      let b = ix[t + 1];
      let c = ix[t + 2];
      if (bad[a] === 1 || bad[b] === 1 || bad[c] === 1) {
        continue;
      }
      let n3 = bad[a] === 3 || bad[b] === 3 || bad[c] === 3;
      let lip = (bad[a] === 2) + (bad[b] === 2) + (bad[c] === 2) >= 2;
      if ((n3 ? 0 : lip ? 1 : 2) !== pass) {
        continue;
      }
      cx.moveTo(uv.getX(a) * w, uv.getY(a) * h);
      cx.lineTo(uv.getX(b) * w, uv.getY(b) * h);
      cx.lineTo(uv.getX(c) * w, uv.getY(c) * h);
      cx.closePath();
    }
    cx.fill();
  }
  let V = cx.getImageData(0, 0, w, h).data;
  let D = F.data.data;
  let M = new Float32Array(w * h);
  let X = new Float32Array(w * h);
  let Z = new Uint8Array(w * h);
  let any = false;
  for (let p = 0, q = 0; q < M.length; p += 4, q++) {
    if (!V[p]) {
      continue;
    }
    let l = (D[p] + D[p + 1] + D[p + 2]) / 3 + 1;
    let r = D[p] / l;
    let gg = D[p + 1] / l;
    let b = D[p + 2] / l;
    let dS = Math.hypot(
      Math.hypot(r - cT[0], gg - cT[1], b - cT[2]),
      0.6 * Math.abs(Math.log(l / lT)),
    );
    let dH = Math.hypot(
      Math.hypot(r - cH[0], gg - cH[1], b - cH[2]),
      0.6 * Math.abs(Math.log(l / lH)),
    );
    let x = (dS - dH) / sep;
    let _z = ((X[q] = x), (Z[q] = V[p]));
    let m =
      V[p] >= 160
        ? smoothstep(-0.3, 0, x) * Math.min(1, V[p] / 240)
        : V[p] >= 96
          ? smoothstep(-0.25, 0.05, x) * Math.min(1, V[p] / 128)
          : l > 0.5 * lT
            ? smoothstep(-0.25, 0.05, x) * Math.min(1, V[p] / 64)
            : 0;
    if (m > 0.01) {
      M[q] = m;
      any = true;
    }
  }
  for (let it = 0; it < 2; it++) {
    let S = M.slice();
    for (let y = 2; y < h - 2; y++) {
      for (let x0 = 2; x0 < w - 2; x0++) {
        let q = y * w + x0;
        if (Z[q] < 160 || S[q] >= 0.8) {
          continue;
        }
        let nb = 0;
        for (let dy = -2; dy <= 2 && !nb; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (S[q + dy * w + dx] > 0.8) {
              nb = 1;
              break;
            }
          }
        }
        if (!nb) {
          continue;
        }
        let v = smoothstep(-0.45, -0.05, X[q]) * Math.min(1, Z[q] / 240);
        if (v > M[q]) {
          M[q] = v;
          any = true;
        }
      }
    }
  }
  return (K.$$hm = any ? M : null);
}

export function hairColourPixel(o, d, f, i, u, out) {
  let p = (o[d] + o[d + 1] + o[d + 2]) / 3 / 255;
  let _ = o[d];
  let m = o[d + 1];
  let g = o[d + 2];
  if (i) {
    let S = Math.min(1.7, p / (f || 1));
    _ = Math.min(255, i[0] * S);
    m = Math.min(255, i[1] * S);
    g = Math.min(255, i[2] * S);
  }
  let G = Math.min(1, Math.max(0, 0.55 + 0.9 * (p - f))) * 255;
  out[0] = _ + (G * 0.98 - _) * u;
  out[1] = m + (G * 0.98 - m) * u;
  out[2] = g + (G - g) * u;
}

function maskedLuminance(D, M) {
  let s = 0;
  let n = 0;
  for (let q = 0, p = 0; q < M.length; q++, p += 4) {
    if (M[q] > 0.5) {
      s += (D[p] + D[p + 1] + D[p + 2]) / 765;
      n++;
    }
  }
  return n ? s / n : 0.3;
}

export function recolourPaintedHair(K, F, c, e, i) {
  let M = paintedHairMask(K, F);
  if (!M) {
    return;
  }
  let w = F.w;
  let h = F.h;
  let im = c.getImageData(0, 0, w, h);
  let W = im.data;
  let D = F.data.data;
  // Bald avatars have no hair mesh to take the hair's mean brightness from: use the painted pixels' own.
  let f = K.hairMean
    ? (K.hairMean[0] + K.hairMean[1] + K.hairMean[2]) / 3 / 255
    : maskedLuminance(D, M);
  let u = Math.min(1, e * 1.1);
  let o = [0, 0, 0];
  for (let q = 0, p = 0; q < M.length; q++, p += 4) {
    let m = M[q];
    if (!m) {
      continue;
    }
    hairColourPixel(D, p, f, i, u, o);
    W[p] += (o[0] - W[p]) * m;
    W[p + 1] += (o[1] - W[p + 1]) * m;
    W[p + 2] += (o[2] - W[p + 2]) * m;
  }
  c.putImageData(im, 0, 0);
}

export function setupBeardMeshTexture() {
  state.beardMeshTexture = null;
  let m = state.model && state.model.getObjectByName("Wolf3D_Beard");
  if (!m || !m.isMesh || !m.material || !m.material.map || !m.material.map.image) {
    return;
  }
  let f = m.material.map;
  let img = f.image;
  let w = img.width;
  let h = img.height;
  let o = document.createElement("canvas");
  o.width = w;
  o.height = h;
  let x = o.getContext("2d", {
    willReadFrequently: true,
  });
  x.drawImage(img, 0, 0);
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let t = new THREE.CanvasTexture(c);
  t.flipY = f.flipY;
  t.colorSpace = f.colorSpace;
  t.wrapS = f.wrapS;
  t.wrapT = f.wrapT;
  t.channel = f.channel;
  m.material = m.material.clone();
  m.material.map = t;
  let d = x.getImageData(0, 0, w, h);
  state.beardMeshTexture = {
    w,
    h,
    d,
    c,
    t,
    f: meanRGB(d.data).reduce((a, b) => a + b, 0) / 3 / 255,
  };
}

export function recolourBeardMesh(e, i) {
  let B = state.beardMeshTexture;
  if (!B) {
    return;
  }
  let x = B.c.getContext("2d");
  if (!(e > 0 || i)) {
    x.putImageData(B.d, 0, 0);
    B.t.needsUpdate = true;
    return;
  }
  let S = B.d.data;
  let im = x.createImageData(B.w, B.h);
  let O = im.data;
  let u = Math.min(1, e * 1.1);
  let o = [0, 0, 0];
  for (let p = 0; p < S.length; p += 4) {
    hairColourPixel(S, p, B.f, i, u, o);
    O[p] = o[0];
    O[p + 1] = o[1];
    O[p + 2] = o[2];
    O[p + 3] = S[p + 3];
  }
  x.putImageData(im, 0, 0);
  B.t.needsUpdate = true;
}
