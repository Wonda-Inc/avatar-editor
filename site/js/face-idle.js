// Idle face: random blinks, small gaze shifts and a faint breathing smile, driven by ARKit morph
// targets.

import * as THREE from "../vendor/three-r187.js";
import { randBetween } from "./util.js";

export const FaceIdle = class {
  constructor(e, t = {}) {
    this.model = e;
    this.o = Object.assign(
      {
        blinkMin: 2,
        blinkMax: 6,
        gazeYaw: 9,
        gazePitch: 5,
        expression: 1,
      },
      t,
    );
    this.meshes = [];
    e.traverse((n) => {
      if (n.isMesh && n.morphTargetDictionary) {
        this.meshes.push(n);
      }
    });
    this.eyes = ["LeftEye", "RightEye"].map((n) => e.getObjectByName(n)).filter(Boolean);
    this.rest = this.eyes.map((n) => n.quaternion.clone());
    this.enabled = true;
    this.base = {};
    this.t = 0;
    this.blink = 0;
    this.blinkT = -1;
    this.nextBlink = randBetween(0.5, 2);
    this.yaw = 0;
    this.pitch = 0;
    this.tYaw = 0;
    this.tPitch = 0;
    this.nextGaze = randBetween(0.5, 1.5);
    this._q = new THREE.Quaternion();
    this._p = new THREE.Quaternion();
    this._m = new THREE.Quaternion();
    this._e = new THREE.Euler();
  }
  set(e, t) {
    if (this.skip && this.skip.has(e)) {
      return; // driven by the playing clip
    }
    t = Math.min(1, (this.base[e] || 0) + t);
    for (let n of this.meshes) {
      let i = n.morphTargetDictionary[e];
      if (i !== undefined) {
        n.morphTargetInfluences[i] = t;
      }
    }
  }
  update(e) {
    if (!this.enabled) {
      return;
    }
    this.t += e;
    this.nextBlink -= e;
    if (this.nextBlink <= 0 && this.blinkT < 0) {
      this.blinkT = 0;
      this.nextBlink = Math.random() < 0.17 ? 0.35 : randBetween(this.o.blinkMin, this.o.blinkMax);
    }
    if (this.blinkT >= 0) {
      this.blinkT += e;
      let n = 0.07;
      let i = 0.13;
      this.blink = this.blinkT < n ? this.blinkT / n : Math.max(0, 1 - (this.blinkT - n) / i);
      if (this.blinkT > n + i) {
        this.blinkT = -1;
        this.blink = 0;
      }
    }
    this.nextGaze -= e;
    if (this.nextGaze <= 0) {
      let n = Math.random() < 0.4;
      this.tYaw = n ? randBetween(-this.o.gazeYaw, this.o.gazeYaw) : randBetween(-1.5, 1.5);
      this.tPitch = n ? randBetween(-this.o.gazePitch, this.o.gazePitch * 0.6) : randBetween(-1, 1);
      this.nextGaze = n ? randBetween(0.4, 1.4) : randBetween(1.2, 3.5);
    }
    let t = Math.min(1, e * 22);
    this.yaw += (this.tYaw - this.yaw) * t;
    this.pitch += (this.tPitch - this.pitch) * t;
    this.apply();
  }
  apply() {
    let e = Math.max(0, this.pitch) / 30;
    let t = Math.min(1, this.blink + e);
    this.set("eyeBlinkLeft", t);
    this.set("eyeBlinkRight", t);
    if (this.o.expression) {
      let n = 0.5 + 0.5 * Math.sin(this.t * 0.35);
      let i = 0.5 + 0.5 * Math.sin(this.t * 0.23 + 1.7);
      this.set("browInnerUp", 0.1 * i * this.o.expression);
      this.set("mouthSmileLeft", (0.03 + 0.05 * n) * this.o.expression);
      this.set("mouthSmileRight", (0.03 + 0.05 * n) * this.o.expression);
    }
    this.model.getWorldQuaternion(this._m);
    this._e.set(THREE.MathUtils.degToRad(this.pitch), THREE.MathUtils.degToRad(this.yaw), 0, "YXZ");
    this._q.setFromEuler(this._e).premultiply(this._m).multiply(this._m.clone().invert());
    if (this.skipEyes) {
      return; // the playing clip moves the eyes
    }
    this.eyes.forEach((n, i) => {
      n.parent.getWorldQuaternion(this._p);
      n.quaternion
        .copy(this._p)
        .invert()
        .multiply(this._q)
        .multiply(this._p)
        .multiply(this.rest[i]);
    });
  }
  reset() {
    this.blink = 0;
    this.yaw = this.pitch = 0;
    for (let e of [
      "eyeBlinkLeft",
      "eyeBlinkRight",
      "browInnerUp",
      "mouthSmileLeft",
      "mouthSmileRight",
    ]) {
      this.set(e, 0);
    }
    this.eyes.forEach((e, t) => e.quaternion.copy(this.rest[t]));
  }
};
