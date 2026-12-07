// Per-avatar personalisation: rebuilds geometry (pregnancy, body and face size, child stages) and
// redraws the face, body and hair textures (skin, hair colour, age) from the current settings.

import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { applyOutfitColour } from "./outfit-colour.js";
import {
  applySizeTargets,
  deformClothesPregnancy,
  deformGownPregnancy,
  deformKid,
} from "./body.js";
import { AGE_STAGES } from "./state.js";
import { drawFaceLayers } from "./faces.js";
import {
  drawFaceDetails,
  recolourBeardMesh,
  recolourPaintedBeard,
  recolourPaintedHair,
} from "./textures.js";
import {
  colourToSRGB255,
  meanRGB,
  readAttribute,
  recomputeWeldedNormals,
  rgbDistance,
  smoothClamp01,
  strokeRibbon,
  weldVertices,
} from "./util.js";

export const BELLY_MESHES = ["Wolf3D_Body", "Wolf3D_Outfit_Top", "Wolf3D_Outfit_Bottom"];

export const Personaliser = class {
  constructor(e) {
    this.model = e;
    this.params = {
      age: 0,
      pregnancy: 0,
      armSpace: 0,
      skin: null,
      hair: null,
    };
    this.meshes = {};
    e.traverse((n) => {
      if (n.isSkinnedMesh) {
        this.meshes[n.name] = n;
      }
    });
    this.geo = {};
    for (let [n, i] of Object.entries(this.meshes)) {
      i.geometry = i.geometry.clone();
      for (let o of ["position", "normal"]) {
        i.geometry.setAttribute(
          o,
          new THREE.BufferAttribute(readAttribute(i.geometry.attributes[o], 3), 3),
        );
      }
      let r = i.geometry.attributes.position;
      this.geo[n] = {
        base: new Float32Array(r.array),
        baseN: new Float32Array(i.geometry.attributes.normal.array),
        merge: weldVertices(r.array),
        arm: null,
      };
    }
    let t = Object.values(this.meshes)[0];
    this.bind = {};
    if (t) {
      t.skeleton.bones.forEach((n, i) => {
        this.bind[n.name] = new THREE.Vector3().setFromMatrixPosition(
          t.skeleton.boneInverses[i].clone().invert(),
        );
      });
    }
    this.ok = !!(
      this.meshes.Wolf3D_Head &&
      this.meshes.EyeLeft &&
      this.meshes.EyeRight &&
      this.bind.Hips
    );
    if (!!this.ok) {
      this.L = this.landmarks();
      this.tex = {};
      for (let [n, i] of [
        ["face", "Wolf3D_Head"],
        ["body", "Wolf3D_Body"],
        ["hair", "Wolf3D_Hair"],
      ]) {
        let r = this.meshes[i];
        if (!r || !r.material.map || !r.material.map.image) {
          continue;
        }
        let o = r.material.map.image;
        let a = o.width;
        let l = o.height;
        let c = document.createElement("canvas");
        c.width = a;
        c.height = l;
        c.getContext("2d", {
          willReadFrequently: true,
        }).drawImage(o, 0, 0);
        let h = document.createElement("canvas");
        h.width = a;
        h.height = l;
        let u = new THREE.CanvasTexture(h);
        let f = r.material.map;
        u.flipY = f.flipY;
        u.colorSpace = f.colorSpace;
        u.wrapS = f.wrapS;
        u.wrapT = f.wrapT;
        u.channel = f.channel;
        r.material = r.material.clone();
        r.material.map = u;
        this.tex[n] = {
          orig: c,
          work: h,
          t: u,
          w: a,
          h: l,
          data: c.getContext("2d").getImageData(0, 0, a, l),
        };
      }
      this.curves = this.tex.face ? this.wrinkleCurves() : [];
      this.tone = this.tex.face
        ? this.sample(this.tex.face, this.uvAt([this.L.eyeX, (this.L.eyeY + this.L.mouth.y) / 2]))
        : [200, 160, 140];
      this.hairMean = this.tex.hair ? meanRGB(this.tex.hair.data.data) : null;
      // faces kit: the face texture is the clean base in a reference tone; the avatar's own tone is the default skin
      this.ownTone = null;
      if (state.faces && this.tex.face && state.faces.w === this.tex.face.w) {
        this.ownTone = this.sample(
          { w: state.faces.w, h: state.faces.h, data: state.faces.orig },
          this.uvAt([this.L.eyeX, (this.L.eyeY + this.L.mouth.y) / 2]),
        );
      }
      this.drawTextures();
    }
  }
  set(e) {
    let t = this.params;
    this.params = Object.assign({}, t, e);
    if (this.ok) {
      if (
        t.pregnancy !== this.params.pregnancy ||
        t.body !== this.params.body ||
        t.armSpace !== this.params.armSpace ||
        t.stage !== this.params.stage ||
        t.face !== this.params.face
      ) {
        this.applyGeometry();
      }
      if (t.age !== this.params.age || t.skin !== this.params.skin || t.hair !== this.params.hair) {
        this.drawTextures();
      }
    }
  }
  applyGeometry() {
    let { pregnancy: e, armSpace: t } = this.params;
    let n = this.bind.Hips;
    let i = this.bind.Spine1;
    let r = n.y + 0.4 * (i.y - n.y) + 0.02;
    let o = (this.geo.Wolf3D_Outfit_Top || this.geo.Wolf3D_Body).base;
    let a = -1 / 0;
    for (let c = 0; c < o.length; c += 3) {
      if (Math.abs(o[c + 1] - r) < 0.03 && Math.abs(o[c]) < 0.05) {
        a = Math.max(a, o[c + 2]);
      }
    }
    if (!isFinite(a)) {
      a = n.z + 0.1;
    }
    let l = a - 0.03;
    for (let [c, h] of Object.entries(this.meshes)) {
      let u = this.geo[c];
      let f = h.geometry.attributes.position.array;
      let d = u.base;
      f.set(d);
      let p = false;
      if (e && BELLY_MESHES.includes(c) && (state.settings.outfit || "") === "gown") {
        if (c === "Wolf3D_Outfit_Top") {
          p = true;
          deformGownPregnancy(this, d, f, e);
        }
      } else if (e && BELLY_MESHES.includes(c)) {
        p = true;
        deformClothesPregnancy(this, d, f, e);
      }
      p = applySizeTargets(this, c, h, u, f) || p;
      p = deformKid(this, c, h, u, f, d) || p;
      if (p || u.dirty) {
        h.geometry.attributes.position.needsUpdate = true;
        if (p) {
          recomputeWeldedNormals(h.geometry, u.merge);
        } else {
          h.geometry.attributes.normal.array.set(u.baseN);
          h.geometry.attributes.normal.needsUpdate = true;
        }
        h.geometry.computeBoundingSphere();
        u.dirty = p;
      }
    }
  }
  swingArms(e, t, n, i) {
    if (!t.arm) {
      let a = e.skeleton.bones;
      let l = new Int8Array(a.length);
      for (let [_, m] of [
        ["LeftArm", 1],
        ["RightArm", 2],
      ]) {
        let g = a.find((M) => M.name === _);
        if (g) {
          g.traverse((M) => {
            let S = a.indexOf(M);
            if (S >= 0) {
              l[S] = m;
            }
          });
        }
      }
      let c = e.geometry.attributes.skinIndex;
      let h = e.geometry.attributes.skinWeight;
      let u = c.count;
      let f = new Float32Array(u);
      let d = new Float32Array(u);
      let p = false;
      for (let _ = 0; _ < u; _++) {
        let m = 0;
        for (let g = 0; g < 4; g++) {
          m += h.getComponent(_, g);
        }
        for (let g = 0; g < 4; g++) {
          let M = l[c.getComponent(_, g)];
          let S = h.getComponent(_, g) / (m || 1);
          if (M === 1) {
            f[_] += S;
          } else {
            if (M === 2) {
              d[_] += S;
            }
          }
        }
        if (f[_] || d[_]) {
          p = true;
        }
      }
      t.arm = {
        wl: f,
        wr: d,
        any: p,
      };
    }
    if (!t.arm.any) {
      return false;
    }
    let r = t.base;
    let o = THREE.MathUtils.degToRad(i);
    for (let [a, l, c] of [
      [t.arm.wl, 1, this.bind.LeftArm],
      [t.arm.wr, -1, this.bind.RightArm],
    ]) {
      let h = Math.cos(l * o);
      let u = Math.sin(l * o);
      for (let f = 0; f < a.length; f++) {
        if (!a[f]) {
          continue;
        }
        let d = f * 3;
        let p = r[d] - c.x;
        let _ = r[d + 1] - c.y;
        n[d] += a[f] * (c.x + p * h - _ * u - r[d]);
        n[d + 1] += a[f] * (c.y + p * u + _ * h - r[d + 1]);
      }
    }
    return true;
  }
  landmarks() {
    let e = (p) => {
      let _ = p.geometry.attributes.position.array;
      let m = new THREE.Vector3();
      for (let g = 0; g < _.length; g += 3) {
        m.add(new THREE.Vector3(_[g], _[g + 1], _[g + 2]));
      }
      return m.multiplyScalar(3 / _.length);
    };
    let t = e(this.meshes.EyeLeft);
    let n = e(this.meshes.EyeRight);
    let i = this.meshes.Wolf3D_Head;
    let r = this.geo.Wolf3D_Head.base;
    let o = i.morphTargetDictionary.mouthPucker;
    let a = readAttribute(i.geometry.morphAttributes.position[o], 3);
    let l = 0;
    for (let p = 0; p < a.length; p += 3) {
      l = Math.max(l, Math.hypot(a[p], a[p + 1], a[p + 2]));
    }
    let c = new THREE.Vector3();
    let h = 0;
    for (let p = 0; p < a.length; p += 3) {
      if (Math.hypot(a[p], a[p + 1], a[p + 2]) > l * 0.5) {
        c.add(new THREE.Vector3(r[p], r[p + 1], r[p + 2]));
        h++;
      }
    }
    c.multiplyScalar(1 / h);
    let u = (t.y + n.y) / 2;
    let f = new THREE.Vector3(0, 0, -1 / 0);
    let d = 1 / 0;
    for (let p = 0; p < r.length; p += 3) {
      let _ = r[p];
      let m = r[p + 1];
      let g = r[p + 2];
      if (Math.abs(_) < 0.008 && m > c.y && m < u && g > f.z) {
        f.set(_, m, g);
      }
      if (Math.abs(_) < 0.01 && m < c.y && g > c.z - 0.03) {
        d = Math.min(d, m);
      }
    }
    return {
      eyeX: Math.abs(t.x - n.x) / 2,
      eyeY: u,
      mouth: c,
      nose: f,
      chinY: d,
    };
  }
  uvAt(e) {
    let t = this.meshes.Wolf3D_Head.geometry;
    let n = this.geo.Wolf3D_Head.base;
    let i = t.index.array;
    let r = this.headUV || (this.headUV = readAttribute(t.attributes.uv, 2));
    let o = null;
    let a = -1 / 0;
    for (let l = 0; l < i.length; l += 3) {
      let c = i[l] * 3;
      let h = i[l + 1] * 3;
      let u = i[l + 2] * 3;
      let f = n[h] - n[c];
      let d = n[h + 1] - n[c + 1];
      let p = n[u] - n[c];
      let _ = n[u + 1] - n[c + 1];
      let m = f * _ - p * d;
      if (Math.abs(m) < 1e-12) {
        continue;
      }
      let g = e[0] - n[c];
      let M = e[1] - n[c + 1];
      let S = (g * _ - p * M) / m;
      let y = (f * M - g * d) / m;
      if (S < -1e-4 || y < -1e-4 || S + y > 1 + 1e-4) {
        continue;
      }
      let A = n[c + 2] + S * (n[h + 2] - n[c + 2]) + y * (n[u + 2] - n[c + 2]);
      if (A > a) {
        a = A;
        let w = i[l] * 2;
        let x = i[l + 1] * 2;
        let T = i[l + 2] * 2;
        o = [
          r[w] + S * (r[x] - r[w]) + y * (r[T] - r[w]),
          r[w + 1] + S * (r[x + 1] - r[w + 1]) + y * (r[T + 1] - r[w + 1]),
        ];
      }
    }
    return o;
  }
  sample(e, t) {
    if (!t) {
      return [200, 160, 140];
    }
    let n = Math.min(e.w - 1, Math.max(0, Math.floor(t[0] * e.w)));
    let r = (Math.min(e.h - 1, Math.max(0, Math.floor(t[1] * e.h))) * e.w + n) * 4;
    let o = e.data.data;
    return [o[r], o[r + 1], o[r + 2]];
  }
  wrinkleCurves() {
    let e = this.L;
    let t = e.eyeX;
    let n = e.eyeY;
    let i = e.mouth;
    let r = e.nose;
    let o = [];
    let a = Array.from(
      {
        length: 14,
      },
      (c, h) => h / 13,
    );
    let l = (c, h, u) => {
      let f = c.map((d) => this.uvAt(d)).filter(Boolean);
      if (f.length > 1) {
        o.push({
          uvs: f,
          strength: h,
          width: u,
        });
      }
    };
    [0.04, 0.051, 0.062].forEach((c, h) => {
      let u = 0.046 - 0.006 * h;
      l(
        Array.from(
          {
            length: 20,
          },
          (f, d) => {
            let p = -u + (2 * u * d) / 19;
            return [p, n + c + 0.004 * Math.cos((p / u) * 1.5)];
          },
        ),
        0.8,
        1,
      );
    });
    for (let c of [-1, 1]) {
      l(
        a.map((p) => [c * 0.0065, n + 0.021 + 0.013 * p]),
        0.6,
        0.8,
      );
      for (let p of [-38, -8, 24]) {
        let _ = (p * Math.PI) / 180;
        l(
          a.map((m) => [
            c * (t + 0.02 + 0.013 * m * Math.cos(_)),
            n - 0.001 + 0.013 * m * Math.sin(_),
          ]),
          0.75,
          0.8,
        );
      }
      l(
        a.map((p) => [c * (t - 0.009 + 0.024 * p), n - 0.0135 - 0.004 * Math.sin(Math.PI * p)]),
        0.8,
        1.2,
      );
      let h = 0.0235;
      let u = r.y - 0.006;
      let f = 0.033;
      let d = i.y + 0.002;
      l(
        a.map((p) => [c * (h + (f - h) * p + 0.004 * Math.sin(Math.PI * p)), u + (d - u) * p]),
        1,
        1.5,
      );
      l(
        a.map((p) => [c * (0.027 + 0.004 * p), i.y - 0.004 - 0.02 * p]),
        0.7,
        1.1,
      );
    }
    this.browUV = [];
    for (let c of [-1, 1]) {
      for (let h of a) {
        let u = this.uvAt([c * (0.008 + 0.05 * h), n + 0.019 + 0.004 * Math.sin(Math.PI * h)]);
        if (u) {
          this.browUV.push(u);
        }
      }
    }
    return o;
  }
  drawTextures() {
    let { age: e, skin: t, hair: n } = this.params;
    let i = n ? colourToSRGB255(n) : null;
    let r = null;
    let rb = null;
    if (t) {
      let a = colourToSRGB255(t);
      r = [a[0] / this.tone[0], a[1] / this.tone[1], a[2] / this.tone[2]].map((l) =>
        Math.min(3, l),
      );
    }
    if (this.ownTone) {
      // faces kit: the face is recoloured from the reference tone, the body (flat skin colour) from the avatar's own
      let a = t ? colourToSRGB255(t) : this.ownTone;
      r = [a[0] / this.tone[0], a[1] / this.tone[1], a[2] / this.tone[2]].map((l) => Math.min(3, l));
      rb = t ? [a[0] / this.ownTone[0], a[1] / this.ownTone[1], a[2] / this.ownTone[2]].map((l) => Math.min(10, l)) : null;
    }
    for (let a of ["face", "body"]) {
      let l = this.tex[a];
      if (!l) {
        continue;
      }
      let c = l.work.getContext("2d");
      let r0 = r;
      if (a === "body" && this.ownTone) {
        r = rb;
      }
      if (r) {
        let h = l.data.data;
        let u = c.createImageData(l.w, l.h);
        let f = u.data;
        for (let d = 0; d < h.length; d += 4) {
          f[d] = Math.min(255, h[d] * r[0]);
          f[d + 1] = Math.min(255, h[d + 1] * r[1]);
          f[d + 2] = Math.min(255, h[d + 2] * r[2]);
          f[d + 3] = 255;
        }
        c.putImageData(u, 0, 0);
      } else {
        c.drawImage(l.orig, 0, 0);
      }
      if (a === "face" && (e > 0 || i || r)) {
        recolourPaintedHair(this, l, c, e, i);
      }
      if (a === "face") {
        recolourPaintedBeard(this, l, c, e, i);
      }
      if (a === "face") {
        recolourBeardMesh(e, i);
      }
      if (a === "face" && (e > 0 || i)) {
        this.drawAge(l, c, e, i);
      }
      if (a === "face" && this.ownTone) {
        drawFaceLayers(this, l, c, e, i);
      }
      if (
        a === "face" &&
        ((state.settings.fx || []).length || (AGE_STAGES[state.settings.stage] || {}).e)
      ) {
        drawFaceDetails(this, l, c);
      }
      l.t.needsUpdate = true;
      r = r0;
    }
    let o = this.tex.hair;
    if (o) {
      let a = o.work.getContext("2d");
      if (e > 0 || i) {
        let l = o.data.data;
        let c = a.createImageData(o.w, o.h);
        let h = c.data;
        let u = Math.min(1, e * 1.1);
        let f = (this.hairMean[0] + this.hairMean[1] + this.hairMean[2]) / 3 / 255;
        for (let d = 0; d < l.length; d += 4) {
          let p = (l[d] + l[d + 1] + l[d + 2]) / 3 / 255;
          let _ = l[d];
          let m = l[d + 1];
          let g = l[d + 2];
          if (i) {
            let S = Math.min(1.7, p / (f || 1));
            _ = Math.min(255, i[0] * S);
            m = Math.min(255, i[1] * S);
            g = Math.min(255, i[2] * S);
          }
          let M = Math.min(1, Math.max(0, 0.55 + 0.9 * (p - f))) * 255;
          h[d] = _ + (M * 0.98 - _) * u;
          h[d + 1] = m + (M * 0.98 - m) * u;
          h[d + 2] = g + (M - g) * u;
          h[d + 3] = 255;
        }
        a.putImageData(c, 0, 0);
      } else {
        a.drawImage(o.orig, 0, 0);
      }
      o.t.needsUpdate = true;
    }
  }
  drawAge(e, t, n, i) {
    let r = e.w;
    let o = e.h;
    if (
      !this.$$hm &&
      this.hairMean &&
      this.browUV.length &&
      rgbDistance(this.hairMean, this.tone) > 0.3 * 255
    ) {
      let a = Math.ceil(r * 0.014);
      let l = r;
      let c = o;
      let h = 0;
      let u = 0;
      for (let f of this.browUV) {
        l = Math.min(l, f[0] * r - a);
        h = Math.max(h, f[0] * r + a);
        c = Math.min(c, f[1] * o - a);
        u = Math.max(u, f[1] * o + a);
      }
      l = Math.max(0, Math.floor(l));
      c = Math.max(0, Math.floor(c));
      h = Math.min(r, Math.ceil(h));
      u = Math.min(o, Math.ceil(u));
      if (h > l && u > c) {
        let f = t.getImageData(l, c, h - l, u - c);
        let d = f.data;
        let p = e.data.data;
        let _ = 0.85 * Math.min(1, n * 1.1);
        for (let m = c; m < u; m++) {
          for (let g = l; g < h; g++) {
            let M = false;
            for (let C of this.browUV) {
              if (Math.hypot(C[0] * r - g, C[1] * o - m) < a) {
                M = true;
                break;
              }
            }
            if (!M) {
              continue;
            }
            let S = (m * r + g) * 4;
            let y = [p[S], p[S + 1], p[S + 2]];
            let A = rgbDistance(y, this.hairMean) / 255;
            let w = rgbDistance(y, this.tone) / 255;
            let x = smoothClamp01((0.24 - A) / 0.1) * smoothClamp01((w - A) / 0.05);
            if (x <= 0) {
              continue;
            }
            let T = ((m - c) * (h - l) + (g - l)) * 4;
            let U = (d[T] + d[T + 1] + d[T + 2]) / 3 / 255;
            let P = Math.min(0.9, 0.5 + 0.8 * U) * 255;
            if (i) {
              for (let C = 0; C < 3; C++) {
                d[T + C] += (i[C] * 0.85 - d[T + C]) * 0.9 * x;
              }
            }
            for (let C = 0; C < 3; C++) {
              d[T + C] += (P - d[T + C]) * _ * x;
            }
          }
        }
        t.putImageData(f, l, c);
      }
    }
    if (!(n <= 0)) {
      t.save();
      t.globalCompositeOperation = "multiply";
      t.lineCap = "round";
      t.lineJoin = "round";
      0;
      for (let [bl, wd, al, cl] of [
        [0.0034, 2.4, 0.42, 165],
        [0.0016, 0.85, 0.55, 150],
      ]) {
        if ("filter" in t) {
          t.filter = `blur(${(r * bl).toFixed(2)}px)`;
        }
        for (let a of this.curves) {
          t.strokeStyle = `rgba(${cl},${cl},${cl},${(al * Math.min(1, a.strength * n)).toFixed(3)})`;
          strokeRibbon(
            t,
            a.uvs.map((l) => [l[0] * r, l[1] * o]),
            Math.max(1, r * 0.0024 * a.width * wd),
            t.strokeStyle,
          );
        }
      }
      t.restore();
    }
  }
};

export function applySettings() {
  if (state.perso) {
    state.perso.set(state.settings);
  }
  applyOutfitColour();
}
