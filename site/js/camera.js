// Camera views (8 Dec 2026): Full body / Side / Face move smoothly instead of jumping, and a close-up on the face
// stays on the face when the head moves because the avatar changed (age stage, height, preset, size...).
//
// - setView(view): the three camera chips and the tab-following camera call this. The move is a short ease-in-out
//   (0.45 s) of the camera position and the orbit target; instant when the user prefers reduced motion, or when
//   `instant` is set. Dragging the view cancels a move in progress.
// - followHead(): called by the render loop after the animation update. It watches what can move the head
//   (the model itself, age stage, age slider, body size, pregnancy). On the frame a change shows, if the camera is a
//   close-up on the face (camera within 1.6 m of its target, target within 0.35 m of where the head was), camera
//   and target are shifted by the head's move; a few frames later a short glide corrects for the animated pose.
//   The full body and side views are never touched.
import * as THREE from "../vendor/three-r187.js";
import { state } from "./state.js";
import { camera, controls } from "./scene.js";

const MOVE_S = 0.45;
const reduced = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
let move = null; // { p0, t0, p1, t1, t }
const head = new THREE.Vector3();
let anchor = null; // head position the current framing was made for
let watchKey = "";
let pending = 0;

function headPos(out) {
  const h = state.model && state.model.getObjectByName("Head");
  if (!h) {
    return null;
  }
  state.model.updateMatrixWorld(true);
  return h.getWorldPosition(out);
}

function pose(view) {
  if (view === "side") {
    return [new THREE.Vector3(4, 1.25, 1), new THREE.Vector3(0, 0.95, 0)];
  }
  if (view === "face") {
    const n = headPos(new THREE.Vector3()) || new THREE.Vector3(0, 1.5, 0);
    anchor = n.clone();
    return [new THREE.Vector3(n.x + 0.15, n.y + 0.1, n.z + 1), new THREE.Vector3(n.x, n.y + 0.07, n.z)];
  }
  return [new THREE.Vector3(0.6, 1.3, 4.2), new THREE.Vector3(0, 0.95, 0)];
}

export function setView(view, instant) {
  const [p1, t1] = pose(view);
  if (instant || reduced() || camera.position.distanceTo(p1) + controls.target.distanceTo(t1) < 0.01) {
    move = null;
    camera.position.copy(p1);
    controls.target.copy(t1);
    controls.update();
    return;
  }
  move = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, t: 0 };
}

export function cameraMoving() {
  return !!move;
}

controls.addEventListener("start", () => {
  move = null; // the user takes over
});

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Render loop, every frame (dt in seconds).
export function updateCamera(dt) {
  if (move) {
    move.t = Math.min(1, move.t + dt / (move.dur || MOVE_S));
    const k = ease(move.t);
    camera.position.lerpVectors(move.p0, move.p1, k);
    controls.target.lerpVectors(move.t0, move.t1, k);
    controls.update();
    if (move.t >= 1) {
      move = null;
    }
  }
  followHead();
}

function followHead() {
  const s = state.settings || {};
  const key = [state.model ? state.model.uuid : "", s.stage, s.age, s.body, s.pregnancy].join("|");
  if (key !== watchKey) {
    // follow on the very frame the new model is shown (no frame with the camera still on the old head), then once
    // more a few frames later, gliding, once the animation has posed the new model
    watchKey = key;
    shiftToHead(false);
    pending = 4;
    return;
  }
  if (pending && !--pending) {
    shiftToHead(true);
  }
}

function shiftToHead(glide) {
  if (!headPos(head)) {
    return;
  }
  const close = camera.position.distanceTo(controls.target) < 1.6;
  const tgt = move ? move.t1 : controls.target;
  if (anchor && close && tgt.distanceTo(anchor) < 0.35) {
    const d = head.clone().sub(anchor);
    if (d.lengthSq() > 1e-6) {
      if (move) {
        move.p1.add(d);
        move.t1.add(d);
      } else if (glide && !reduced() && d.length() > 0.002) {
        move = { p0: camera.position.clone(), t0: controls.target.clone(), p1: camera.position.clone().add(d), t1: controls.target.clone().add(d), t: 0, dur: 0.25 };
      } else {
        camera.position.add(d);
        controls.target.add(d);
        controls.update();
      }
    }
  }
  anchor = head.clone();
}
