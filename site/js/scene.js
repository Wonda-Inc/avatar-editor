// Renderer, scene, camera, orbit controls and lights.

import * as THREE from "../vendor/three-r187.js";
import { OrbitControls } from "../vendor/three-r187.js";
import { byId } from "./util.js";

export const stageEl = byId("stage");

export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

renderer.outputColorSpace = THREE.SRGBColorSpace;

stageEl.appendChild(renderer.domElement);

export const scene = new THREE.Scene();

export function applyStageBackground() {
  let s = getComputedStyle(document.documentElement).getPropertyValue("--stage").trim();
  scene.background = new THREE.Color(s || "#8b8f96");
}

applyStageBackground();

if (window.matchMedia) {
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", applyStageBackground);
}

new MutationObserver(applyStageBackground).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});

export const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);

camera.position.set(0.6, 1.3, 4.2);

export const controls = new OrbitControls(camera, renderer.domElement);

controls.target.set(0, 0.95, 0);

controls.update();

scene.add(new THREE.HemisphereLight(16777215, 6711920, 1.6));

export const keyLight = new THREE.DirectionalLight(16777215, 2.2);

keyLight.position.set(2, 3, 3);

scene.add(keyLight);

export const backLight = new THREE.DirectionalLight(16777215, 0.8);

backLight.position.set(-2, 2, -3);

scene.add(backLight);

export const floorGrid = new THREE.GridHelper(4, 8, 5593697, 8027781);

scene.add(floorGrid);

export const clock = new THREE.Clock();

export function resizeRenderer() {
  let s = stageEl.clientWidth;
  let e = stageEl.clientHeight;
  renderer.setSize(s, e);
  camera.aspect = s / e;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resizeRenderer);
