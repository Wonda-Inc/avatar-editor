// Animation clips: loading JSON / FBX clips, normalising Mixamo rest poses and retargeting them to
// RPM skeletons, face sliders.

import { FBXLoader } from "../vendor/three-r187.js";
import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { setStatus } from "./ui.js";
import { byId } from "./util.js";

export const RPM_REST_WORLD_QUATERNIONS = {
  Hips: [0.006459, 0, 0, 0.999979],
  Spine: [-0.073716, 0, 0, 0.997279],
  Spine1: [-0.073716, 0, 0, 0.997279],
  Spine2: [-0.06086, 0, 0, 0.998146],
  RightShoulder: [0.459001, -0.537883, 0.559937, 0.431822],
  RightArm: [0.5, -0.5, 0.5, 0.5],
  RightForeArm: [0.5, -0.5, 0.5, 0.5],
  RightHand: [0.5, -0.5, 0.5, 0.5],
  RightHandPinky1: [0.499742, -0.500258, 0.500262, 0.499737],
  RightHandPinky2: [0.499318, -0.500681, 0.500685, 0.499314],
  RightHandPinky3: [0.499567, -0.500433, 0.500437, 0.499563],
  RightHandPinky4: [0.498802, -0.499627, 0.5012, 0.500368],
  RightHandMiddle1: [0.50025, -0.49975, 0.499748, 0.500251],
  RightHandMiddle2: [-0.499825, 0.500175, -0.500173, -0.499826],
  RightHandMiddle3: [-0.499986, 0.500014, -0.500012, -0.499987],
  RightHandMiddle4: [0.499439, -0.499632, 0.50056, 0.500368],
  RightHandRing1: [-0.499922, 0.500078, -0.500078, -0.499922],
  RightHandRing2: [0.500033, -0.499967, 0.499967, 0.500033],
  RightHandRing3: [0.500089, -0.499911, 0.499911, 0.500089],
  RightHandRing4: [0.500416, -0.499438, 0.499584, 0.500562],
  RightHandIndex1: [0.500082, -0.499918, 0.499917, 0.500082],
  RightHandIndex2: [-0.499954, 0.500046, -0.500045, -0.499955],
  RightHandIndex3: [-0.499998, 0.500002, -0.500001, -0.499999],
  RightHandIndex4: [0.499453, -0.499544, 0.500546, 0.500456],
  RightHandThumb1: [0.678972, -0.197477, 0.51238, 0.487306],
  RightHandThumb2: [0.676575, -0.20554, 0.515636, 0.483859],
  RightHandThumb3: [0.674746, -0.211465, 0.518082, 0.481239],
  RightHandThumb4: [0.743219, -0.230412, 0.412339, 0.473828],
  Neck: [-0.06086, 0, 0, 0.998146],
  Head: [-0.06086, 0, 0, 0.998146],
  HeadTop_End: [-0.06086, 0, 0, 0.998146],
  LeftShoulder: [-0.458993, -0.53789, 0.559935, -0.431824],
  LeftArm: [0.500001, 0.499999, -0.5, 0.5],
  LeftForeArm: [0.500001, 0.499999, -0.5, 0.5],
  LeftHand: [0.500001, 0.499999, -0.5, 0.5],
  LeftHandThumb1: [0.678736, 0.198286, -0.512706, 0.486962],
  LeftHandThumb2: [0.676611, 0.205421, -0.51557, 0.483929],
  LeftHandThumb3: [0.674993, 0.210676, -0.51768, 0.481672],
  LeftHandThumb4: [0.744063, 0.237208, -0.411523, 0.469843],
  LeftHandIndex1: [-0.499979, -0.500021, 0.500022, -0.499977],
  LeftHandIndex2: [0.500032, 0.499968, -0.49997, 0.50003],
  LeftHandIndex3: [-0.499999, -0.500001, 0.500003, -0.499996],
  LeftHandIndex4: [0.499803, 0.499819, -0.500199, 0.500179],
  LeftHandMiddle1: [-0.499985, -0.500015, 0.500016, -0.499984],
  LeftHandMiddle2: [-0.499996, -0.500005, 0.500005, -0.499994],
  LeftHandMiddle3: [0.500006, 0.499994, -0.499995, 0.500005],
  LeftHandMiddle4: [0.499507, 0.499468, -0.500493, 0.500531],
  LeftHandRing1: [0.500004, 0.499996, -0.499997, 0.500003],
  LeftHandRing2: [0.500004, 0.499996, -0.499997, 0.500003],
  LeftHandRing3: [0.500004, 0.499996, -0.499997, 0.500003],
  LeftHandRing4: [0.500259, 0.500235, -0.499742, 0.499764],
  LeftHandPinky1: [0.50102, 0.498979, -0.498974, 0.501024],
  LeftHandPinky2: [0.500915, 0.499084, -0.49908, 0.500918],
  LeftHandPinky3: [0.500881, 0.499117, -0.499114, 0.500885],
  LeftHandPinky4: [0.500343, 0.498873, -0.499654, 0.501128],
  RightUpLeg: [0, 0.003898, 0.999992, 0],
  RightLeg: [0, -0.034196, 0.999415, 0],
  RightFoot: [0, 0.429103, 0.903255, 0],
  RightToeBase: [0, 0.707081, 0.707133, 0],
  RightToe_End: [-0.008208, 0.707033, 0.707085, -0.008207],
  LeftUpLeg: [0, 0.00391, 0.999992, 0],
  LeftLeg: [0, -0.034205, 0.999415, 0],
  LeftFoot: [0, 0.429103, 0.903255, 0],
  LeftToeBase: [0, 0.707081, 0.707133, 0],
  LeftToe_End: [0.008393, 0.707031, 0.707083, 0.008393],
};

export const clipCache = {};

export const fbxLoader = new FBXLoader();

export const FINGER_BONE_RE = /Hand(Thumb|Index|Middle|Ring|Pinky)\d/;

export function retargetClip(s) {
  let e = state.model.getObjectByName("Hips");
  let t = [];
  for (let n of s.tracks) {
    let i = n.name.lastIndexOf(".");
    let r = n.name.slice(0, i).replace(/^mixamorig:?/, "");
    let o = n.name.slice(i + 1);
    if (state.model.getObjectByName(r) && !FINGER_BONE_RE.test(r)) {
      if (o === "quaternion") {
        t.push(new THREE.QuaternionKeyframeTrack(r + ".quaternion", n.times, n.values));
      } else if (o === "position" && r === "Hips" && e) {
        let a = e.position.y / (n.values[1] || 1);
        t.push(
          new THREE.VectorKeyframeTrack(
            "Hips.position",
            n.times,
            Array.from(n.values, (l) => l * a),
          ),
        );
      }
    }
  }
  return new THREE.AnimationClip(s.name, s.duration, t);
}

export function trimFbxBuffer(s) {
  let e = new DataView(s);
  if (
    s.byteLength < 40 ||
    new TextDecoder().decode(new Uint8Array(s, 0, 20)) !== "Kaydara FBX Binary  "
  ) {
    return s;
  }
  let t = e.getUint32(23, true) >= 7500;
  let n = t ? 25 : 13;
  let i = 27;
  for (; i + n <= s.byteLength;) {
    let o = t ? Number(e.getBigUint64(i, true)) : e.getUint32(i, true);
    if (o === 0) {
      i += n;
      break;
    }
    if (o <= i || o > s.byteLength) {
      return s;
    }
    i = o;
  }
  let r = new Uint8Array(i + 160);
  r.set(new Uint8Array(s, 0, i));
  return r.buffer;
}

export const stripMixamoPrefix = (s) => s.replace(/^mixamorig\d*:?/, "");

export function worldBoneQuaternions(s) {
  let e = {};
  s.updateMatrixWorld(true);
  s.traverse((t) => {
    if (t.isBone) {
      e[stripMixamoPrefix(t.name)] = t.getWorldQuaternion(new THREE.Quaternion());
    }
  });
  return e;
}

export function normaliseFbxRestPose(s, e) {
  let t = worldBoneQuaternions(s);
  let n = Object.keys(RPM_REST_WORLD_QUATERNIONS).filter((_) => t[_]);
  if (!n.length) {
    return e;
  }
  let i = {};
  for (let _ of n) {
    i[_] = new THREE.Quaternion(...RPM_REST_WORLD_QUATERNIONS[_]);
  }
  if (n.every((_) => t[_].angleTo(i[_]) < 0.02)) {
    return e;
  }
  let r = {};
  for (let _ of n) {
    r[_] = t[_].clone().invert().multiply(i[_]);
  }
  let o = [];
  s.traverse((_) => {
    if (_.isBone && r[stripMixamoPrefix(_.name)]) {
      o.push(_);
    }
  });
  let a = new THREE.AnimationMixer(s);
  a.clipAction(e).play();
  let l = Math.max(2, Math.round(e.duration * 30) + 1);
  let c = new Float32Array(l);
  let h = {};
  for (let _ of o) {
    h[_.name] = new Float32Array(l * 4);
  }
  let u = {};
  let f = new THREE.Quaternion();
  let d = new THREE.Quaternion();
  for (let _ = 0; _ < l; _++) {
    c[_] = (_ / (l - 1)) * e.duration;
    a.setTime(c[_]);
    s.updateMatrixWorld(true);
    for (let m of o) {
      u[m.name] = m
        .getWorldQuaternion(new THREE.Quaternion())
        .multiply(r[stripMixamoPrefix(m.name)]);
    }
    for (let m of o) {
      if (m.parent && u[m.parent.name]) {
        d.copy(u[m.parent.name]);
      } else {
        m.parent.getWorldQuaternion(d);
      }
      f.copy(d)
        .invert()
        .multiply(u[m.name])
        .toArray(h[m.name], _ * 4);
    }
  }
  a.stopAllAction();
  let p = o.map((_) => new THREE.QuaternionKeyframeTrack(_.name + ".quaternion", c, h[_.name]));
  for (let _ of e.tracks) {
    if (/Hips\.position$/.test(_.name)) {
      p.push(_);
    }
  }
  return new THREE.AnimationClip(e.name, e.duration, p);
}

export async function loadClip(s) {
  if (clipCache[s]) {
    return clipCache[s];
  }
  let e;
  if (/\.json$/i.test(s)) {
    e = THREE.AnimationClip.parse(await (await fetch(s)).json());
  } else {
    let t = fbxLoader.parse(trimFbxBuffer(await (await fetch(s)).arrayBuffer()), "");
    e = t.animations.sort((n, i) => i.duration - n.duration)[0];
    if (e) {
      e = normaliseFbxRestPose(t, e);
    }
  }
  if (!e || e.duration < 0.05) {
    throw new Error("no animation in this file");
  }
  return (clipCache[s] = e);
}

// Wonda platform clips (clips/wonda/{sex}/<Name>.json, extracted from the platform's RPM atlas avatars by
// lab-staging/anims/extract_wonda_clips.py): same RPM skeleton, so bone rotations play as they are (fingers
// included), the hips' height is rescaled to the avatar, and face blendshape tracks ("__morph__") are bound to
// every mesh that has that blendshape. A menu value may join several clips with "+" (body + talking mouth).
export const isWondaClipUrl = (u) => /(^|\/)clips\/wonda\//.test(u);

export function clipUrls(value) {
  let sex = state.flags && state.flags.male ? "M" : "F";
  return value.split("+").map((u) => u.replace("{sex}", sex));
}

export function retargetWondaClip(s) {
  let hips = state.model.getObjectByName("Hips");
  let meshes = [];
  state.model.traverse((o) => {
    if (o.isMesh && o.morphTargetDictionary) {
      meshes.push(o);
    }
  });
  let tracks = [];
  let morphs = new Set();
  let eyes = false;
  for (let n of s.tracks) {
    let m = /^__morph__\.morphTargetInfluences\[(.+)\]$/.exec(n.name);
    if (m) {
      morphs.add(m[1]);
      for (let h of meshes) {
        if (h.morphTargetDictionary[m[1]] !== undefined) {
          tracks.push(
            new THREE.NumberKeyframeTrack(
              h.uuid + ".morphTargetInfluences[" + m[1] + "]",
              n.times,
              n.values,
              n.getInterpolation(),
            ),
          );
        }
      }
      continue;
    }
    let i = n.name.lastIndexOf(".");
    let bone = n.name.slice(0, i);
    let prop = n.name.slice(i + 1);
    if (!state.model.getObjectByName(bone)) {
      continue;
    }
    if (prop === "quaternion") {
      tracks.push(n.clone());
      if (/^(Left|Right)Eye$/.test(bone) && n.times.length > 1) {
        eyes = true;
      }
    } else if (prop === "position" && bone === "Hips" && hips) {
      let a = hips.position.y / (n.values[1] || 1);
      tracks.push(
        new THREE.VectorKeyframeTrack(
          "Hips.position",
          n.times,
          Array.from(n.values, (v) => v * a),
          n.getInterpolation(),
        ),
      );
    }
  }
  let c = new THREE.AnimationClip(s.name, s.duration, tracks);
  c.userData = { morphs, eyes };
  return c;
}

// Face blendshapes driven by the playing clips: zeroed when the clip stops (then the face sliders are re-applied),
// and left alone by the idle face (blinks, smile, gaze) while it plays.
function releaseAnimatedFace() {
  let names = state.animatedMorphs;
  if (names && names.size && state.model) {
    state.model.traverse((o) => {
      if (o.isMesh && o.morphTargetDictionary) {
        for (let nm of names) {
          let k = o.morphTargetDictionary[nm];
          if (k !== undefined) {
            o.morphTargetInfluences[k] = 0;
          }
        }
      }
    });
    applyFaceSliders();
  }
  state.animatedMorphs = null;
  if (state.faceIdle) {
    state.faceIdle.skip = null;
    state.faceIdle.skipEyes = false;
  }
}

export async function playSelectedAnimation() {
  if (!state.model) {
    return;
  }
  let s = byId("anim").value;
  state.mixer.stopAllAction();
  state.action = null;
  state.actions = [];
  releaseAnimatedFace();
  state.model.traverse((e) => {
    if (e.isBone && e.userData.rest) {
      e.quaternion.copy(e.userData.rest.q);
      e.position.copy(e.userData.rest.p);
    }
  });
  state.model.traverse((e) => {
    if (e.isBone && !e.userData.rest) {
      e.userData.rest = {
        q: e.quaternion.clone(),
        p: e.position.clone(),
      };
    }
  });
  if (!s) {
    setStatus("");
    return;
  }
  setStatus("Loading animation\u2026");
  let model = state.model;
  try {
    let urls = clipUrls(s);
    let raw = await Promise.all(urls.map(loadClip));
    if (state.model !== model || byId("anim").value !== s) {
      return; // the avatar or the menu changed while loading
    }
    let morphs = new Set();
    let eyes = false;
    raw.forEach((clip, k) => {
      let c = isWondaClipUrl(urls[k]) ? retargetWondaClip(clip) : retargetClip(clip);
      if (c.userData && c.userData.morphs) {
        c.userData.morphs.forEach((m) => morphs.add(m));
        eyes = eyes || c.userData.eyes;
      }
      let a = state.mixer.clipAction(c);
      a.play();
      a.paused = state.animPaused;
      state.actions.push(a);
    });
    state.action = state.actions[0] || null;
    state.animatedMorphs = morphs;
    if (state.faceIdle && morphs.size) {
      state.faceIdle.skip = morphs;
    }
    if (state.faceIdle && eyes) {
      state.faceIdle.skipEyes = true;
    }
    setStatus("");
  } catch (e) {
    setStatus("Animation failed: " + e.message);
  }
}

export const FACE_SLIDER_MORPHS = {
  jaw: ["jawOpen"],
  smile: ["mouthSmileLeft", "mouthSmileRight"],
  blink: ["eyeBlinkLeft", "eyeBlinkRight"],
  viseme: ["viseme_O"],
};

export function applyFaceSliders() {
  if (state.model) {
    state.model.traverse((s) => {
      if (!(!s.isMesh || !s.morphTargetDictionary)) {
        for (let [e, t] of Object.entries(FACE_SLIDER_MORPHS)) {
          for (let n of t) {
            let i = s.morphTargetDictionary[n];
            if (i !== undefined) {
              s.morphTargetInfluences[i] = +byId(e).value;
            }
            if (state.faceIdle) {
              state.faceIdle.base[n] = +byId(e).value;
            }
          }
        }
      }
    });
  }
}

export const PLAY_ICON =
  '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M5 3l8 5-8 5z"/></svg>';

export const PAUSE_ICON =
  '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 3h3v10H4zM9 3h3v10H9z"/></svg>';

export function updatePlayButton() {
  let b = byId("play");
  if (b) {
    b.innerHTML = state.animPaused ? PLAY_ICON : PAUSE_ICON;
    b.setAttribute("aria-label", state.animPaused ? "Play animation" : "Pause animation");
    b.title = state.animPaused ? "Play" : "Pause";
  }
}
