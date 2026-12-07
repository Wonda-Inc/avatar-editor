// Avatar thumbnail for the export zip (Elie, 4 and 7 Dec 2026): thumbnail.png, 800x800, transparent background,
// matching the Wonda platform's own avatar thumbnails (RenderAPI): standing in the platform's Neutral pose (arms
// down, upright), facing and looking straight ahead, framed from just above the hair down to the hips, with a soft front
// light and warm (right) / cool (left) rim lights. Rendered from the exported .glb itself, so it shows exactly what
// Wonda imports: neutral face, the avatar's own proportions, outfit and colours.
import * as THREE from "../vendor/three-r187.js";
import { gltfLoader } from "./avatar.js";
import { loadClip } from "./animation.js";

const worldPos = (root, name) => {
  let o = root.getObjectByName(name);
  return o ? o.getWorldPosition(new THREE.Vector3()) : null;
};

// The platform's Neutral pose (first frame of Neutral_loop): arms down along the body. The hips are kept square
// to the camera, and the head and eyes are turned back to their rest orientation so the avatar looks straight
// ahead.
// Arms: set the same way on both sides (the Neutral clip's arms are asymmetric, made for its hip sway): upper arm
// hanging ARM_OUT degrees away from the body and slightly forward, forearm bent forward a little.
const ARM_OUT = 11;
const ARM_FWD = 0.06;
const FOREARM_FWD = 0.22;

function aimBone(bone, child, target) {
  let a = bone.getWorldPosition(new THREE.Vector3());
  let b = child.getWorldPosition(new THREE.Vector3());
  let dir = b.sub(a).normalize();
  let q = new THREE.Quaternion().setFromUnitVectors(dir, target.clone().normalize());
  let world = bone.getWorldQuaternion(new THREE.Quaternion());
  let parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(q.multiply(world)));
  bone.updateMatrixWorld(true);
}

function poseArms(root) {
  for (let [side, sx] of [["Left", 1], ["Right", -1]]) {
    let arm = root.getObjectByName(side + "Arm");
    let fore = root.getObjectByName(side + "ForeArm");
    let hand = root.getObjectByName(side + "Hand");
    if (!arm || !fore || !hand) {
      continue;
    }
    let r = THREE.MathUtils.degToRad(ARM_OUT);
    let up = new THREE.Vector3(sx * Math.sin(r), -Math.cos(r), ARM_FWD);
    aimBone(arm, fore, up);
    aimBone(fore, hand, up.clone().normalize().add(new THREE.Vector3(0, 0, FOREARM_FWD)));
  }
}

async function poseNeutral(root, male) {
  let headRest = null;
  let head = root.getObjectByName("Head");
  if (head) {
    headRest = head.getWorldQuaternion(new THREE.Quaternion());
  }
  let clip;
  try {
    clip = await loadClip("clips/wonda/" + (male ? "M" : "F") + "/Neutral_loop.json");
  } catch (e) {
    return; // no clip: keep the rest pose
  }
  for (let t of clip.tracks) {
    let m = /^(.+)\.quaternion$/.exec(t.name);
    if (!m || /^(Hips|Head|LeftEye|RightEye|(Left|Right)(Shoulder|Arm|ForeArm))$/.test(m[1])) {
      continue;
    }
    let b = root.getObjectByName(m[1]);
    if (b) {
      let rest = b.quaternion.clone();
      b.quaternion.fromArray(t.values, 0);
      if (/^(Spine|Spine1|Spine2|Neck)$/.test(m[1])) {
        // keep only the forward/back bend: the women's Neutral pose has a sideways hip sway that, with the hips
        // squared to the camera, leaves the upper body leaning to one side (Elie, 7 Dec)
        b.quaternion.set(b.quaternion.x, 0, 0, b.quaternion.w).normalize();
      }
    }
  }
  root.updateMatrixWorld(true);
  poseArms(root);
  if (head && headRest) {
    let parentQ = head.parent.getWorldQuaternion(new THREE.Quaternion());
    head.quaternion.copy(parentQ.invert().multiply(headRest));
    root.updateMatrixWorld(true);
  }
}

export async function renderBustThumbnail(glb, male, child = false, size = 800) {
  let gltf = await gltfLoader.parseAsync(glb.slice(0), "");
  let root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false; // skinned meshes: their bind-pose bounds are not reliable
    }
  });
  let scene = new THREE.Scene();
  scene.add(root);
  root.updateMatrixWorld(true);
  await poseNeutral(root, male);

  scene.add(new THREE.HemisphereLight(0xfff1e6, 0x2a2a3a, 0.4));
  let key = new THREE.DirectionalLight(0xfff3ea, 3.7); // soft front key, a little above and to the right
  key.position.set(0.6, 1.8, 4);
  scene.add(key);
  let fill = new THREE.DirectionalLight(0xfff1e6, 1.7); // front fill from the right of the image (Elie, 7 Dec: brighter front, right side)
  fill.position.set(2.6, 1.4, 3.2);
  scene.add(fill);
  let warm = new THREE.DirectionalLight(0xff6a1f, 6.0); // warm rim, right side
  warm.position.set(3, 1.5, -1.4);
  scene.add(warm);
  let cool = new THREE.DirectionalLight(0x3f50ff, 5.5); // cool rim, left side
  cool.position.set(-3, 1.8, -1.2);
  scene.add(cool);

  // Framing like the platform's RenderAPI thumbnails (references: 800 px, adult man's head top at ~9%, women's
  // lower at 15-20%, cut at the belt): one fixed camera for adults, so heights still read; children and teens get
  // the same camera scaled to their size, so they are not lost at the bottom of the frame.
  let top = worldPos(root, "HeadTop_End");
  let neck = worldPos(root, "Neck");
  if (!top || !neck) {
    let box = new THREE.Box3().setFromObject(root);
    top = top || new THREE.Vector3(0, box.max.y, 0);
    neck = neck || new THREE.Vector3(0, top.y - 0.25, 0);
  }
  let k = child ? Math.min(1, top.y / 1.7) : 1;
  let span = 1.03 * k; // metres covered by the frame height
  let yTop = 1.928 * k;
  let cy = yTop - span / 2;
  let cx = neck.x;
  let cz = neck.z;
  let fov = 24;
  let cam = new THREE.PerspectiveCamera(fov, 1, 0.05, 30);
  let dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  cam.position.set(cx, cy, cz + dist);
  cam.lookAt(cx, cy, cz);

  let canvas = document.createElement("canvas");
  let r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  try {
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.AgXToneMapping; // filmic look, like the platform's Blender renders
    r.toneMappingExposure = 1.3;
    r.setClearColor(0x000000, 0);
    r.render(scene, cam);
    let blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    root.traverse((o) => {
      if (o.geometry) {
        o.geometry.dispose();
      }
      for (let m of [].concat(o.material || [])) {
        for (let k in m) {
          if (m[k] && m[k].isTexture) {
            m[k].dispose();
          }
        }
        m.dispose();
      }
    });
    r.dispose();
    r.forceContextLoss();
  }
}
