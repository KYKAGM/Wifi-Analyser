import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { createArchitecturalMaterials } from './scene/materials.js';
import { buildDormScene, ROUTER_POS, POINTS_3D } from './scene/dormBuilder.js';
import { createWifiCoverageSystem } from './scene/wifiShader.js';
import { runDNN, fallbackPredict } from './ml/predictor.js';

const state = {
  room: 'R1',
  point: 'A',
  band: '5 GHz',
  signal: 94,
  weights: null,
};

const CAMERA_PRESETS = {
  overview: { pos: new THREE.Vector3(11.5, 13.5, 12.5), target: new THREE.Vector3(0.5, 0.4, 1.0) },
  R1: { pos: new THREE.Vector3(7.5, 6.2, -0.8), target: new THREE.Vector3(3.75, 0.4, -4.5) },
  R2: { pos: new THREE.Vector3(3.5, 7.2, -0.2), target: new THREE.Vector3(-0.75, 0.4, -4.5) },
  R3: { pos: new THREE.Vector3(4.5, 8.2, 11.5), target: new THREE.Vector3(-1.35, 0.4, 6.0) },
  router: { pos: new THREE.Vector3(4.8, 3.8, 0.5), target: new THREE.Vector3(2.2, 1.2, -2.15) },
};
let camLerpTarget = null;

// --- Renderer, Scene, Environment ---
const container = document.getElementById('canvas-container');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121418);
scene.fog = new THREE.FogExp2(0x121418, 0.018);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.copy(CAMERA_PRESETS.overview.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.copy(CAMERA_PRESETS.overview.target);
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minDistance = 3;
controls.maxDistance = 30;

// --- Post-Processing (Subtle Bloom for Router & Wave Glow) ---
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.32, // strength
  0.45, // radius
  0.82  // threshold
);
composer.addPass(bloomPass);

// --- Studio Lighting ---
scene.add(new THREE.AmbientLight(0xd1d5db, 0.35));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.05);
dirLight.position.set(11, 19, 9);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.bias = -0.0005;
dirLight.shadow.camera.left = -12;
dirLight.shadow.camera.right = 12;
dirLight.shadow.camera.top = 12;
dirLight.shadow.camera.bottom = -12;
scene.add(dirLight);

const routerLight = new THREE.PointLight(0x38bdf8, 1.8, 11);
routerLight.position.copy(ROUTER_POS);
scene.add(routerLight);

const grid = new THREE.GridHelper(32, 32, 0x2b303a, 0x1d2027);
grid.position.y = -0.06;
scene.add(grid);

// --- Build Dorm & Wi-Fi Shader ---
const mats = createArchitecturalMaterials();
const { floorMeshes } = buildDormScene(scene, mats);
const wifiSystem = createWifiCoverageSystem(ROUTER_POS);
scene.add(wifiSystem.group);

// --- Clickable Measurement Markers ---
const markerMeshes = [];
const markerMatDefault = new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  emissive: 0xca8a04,
  emissiveIntensity: 0.45,
});
const markerMatActive = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0ea5e9,
  emissiveIntensity: 1.1,
});

Object.entries(POINTS_3D).forEach(([rName, pts]) => {
  Object.entries(pts).forEach(([pName, pos]) => {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 24), markerMatDefault);
    sphere.position.copy(pos);
    sphere.userData = { room: rName, point: pName };
    scene.add(sphere);
    markerMeshes.push(sphere);
  });
});

const selectionRing = new THREE.Mesh(
  new THREE.RingGeometry(0.28, 0.37, 32),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
);
selectionRing.rotation.x = -Math.PI / 2;
scene.add(selectionRing);

function estimateSignalAt(wx, wz, band) {
  const dist = Math.hypot(wx - ROUTER_POS.x, wz - ROUTER_POS.z);
  const wallPenalty = wz > 2.2 ? 14 : wx < 1.5 ? 6 : 2;
  const atten = band === '5 GHz' ? 5.6 : 3.9;
  return Math.max(22, Math.min(98, Math.round(98 - dist * atten - wallPenalty)));
}

function highlightActiveMarker() {
  markerMeshes.forEach((m) => {
    const isAct = m.userData.room === state.room && m.userData.point === state.point;
    m.material = isAct ? markerMatActive : markerMatDefault;
    m.scale.setScalar(isAct ? 1.28 : 1.0);
    if (isAct) selectionRing.position.set(m.position.x, 0.04, m.position.z);
  });
}

function updatePrediction() {
  const dtVal = document.getElementById('dt-input').value;
  const dt = dtVal ? new Date(dtVal) : new Date();
  const hour = dt.getHours();
  const dayOfWeek = (dt.getDay() + 6) % 7;

  const f = {
    room_id: state.room,
    measurement_point: state.point,
    band: state.band,
    wifi_signal_percent: state.signal,
    channel: state.band === '5 GHz' ? 48 : 6,
    hour,
    day_of_week: dayOfWeek,
    is_weekend: dayOfWeek >= 5 ? 1 : 0,
  };

  const pred = state.weights ? runDNN(state.weights, f) : fallbackPredict(f);
  document.getElementById('pred-value').textContent = pred.toFixed(1);
  document.getElementById('meta-loc').textContent = `${state.room} · ${state.point}`;
  document.getElementById('meta-sig').textContent = `${state.signal}%`;
}

function syncPointSignal() {
  const pos = POINTS_3D[state.room][state.point];
  state.signal = estimateSignalAt(pos.x, pos.z, state.band);
  document.getElementById('sig-slider').value = state.signal;
  document.getElementById('sig-label').textContent = `${state.signal}%`;
}

// --- Raycasting ---
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => {
  camLerpTarget = null;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);

  const hits = raycaster.intersectObjects(markerMeshes);
  if (hits.length > 0) {
    const { room, point } = hits[0].object.userData;
    window.selectRoom(room, false);
    window.selectPoint(point);
    return;
  }

  const floorHits = raycaster.intersectObjects(floorMeshes);
  if (floorHits.length > 0 && floorHits[0].object.userData.room) {
    const r = floorHits[0].object.userData.room;
    const pt = floorHits[0].point;
    window.selectRoom(r, false);
    state.signal = estimateSignalAt(pt.x, pt.z, state.band);
    document.getElementById('sig-slider').value = state.signal;
    document.getElementById('sig-label').textContent = `${state.signal}%`;
    updatePrediction();
  }
});

// --- UI Bindings ---
window.selectRoom = (r, syncSig = true) => {
  state.room = r;
  document.querySelectorAll('[data-room]').forEach((b) => b.classList.toggle('active', b.dataset.room === r));
  if (syncSig) syncPointSignal();
  highlightActiveMarker();
  updatePrediction();
};

window.selectPoint = (p) => {
  state.point = p;
  document.querySelectorAll('[data-pt]').forEach((b) => b.classList.toggle('active', b.dataset.pt === p));
  syncPointSignal();
  highlightActiveMarker();
  updatePrediction();
};

window.selectBand = (b) => {
  state.band = b;
  document.querySelectorAll('[data-band]').forEach((btn) => btn.classList.toggle('active', btn.dataset.band === b));
  syncPointSignal();
  wifiSystem.setBand(b);
  updatePrediction();
};

window.onSliderChange = (v) => {
  state.signal = Number(v);
  document.getElementById('sig-label').textContent = `${v}%`;
  updatePrediction();
};

window.setCameraPreset = (key) => {
  document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === key));
  camLerpTarget = CAMERA_PRESETS[key];
};

window.updatePrediction = updatePrediction;

function applyWeights(json) {
  state.weights = json;
  const badge = document.getElementById('model-badge');
  badge.classList.add('loaded');
  badge.textContent = `Активна обученная нейросеть: ${json.model_name} (Test MAE: ${json.metrics.test_mae} Мбит/с)`;
  updatePrediction();
}

window.handleWeightsUpload = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      applyWeights(JSON.parse(reader.result));
    } catch (err) {
      alert('Ошибка чтения JSON: ' + err.message);
    }
  };
  reader.readAsText(file);
};

fetch('model_weights.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => {
    if (j) applyWeights(j);
  })
  .catch(() => {});

syncPointSignal();
highlightActiveMarker();
updatePrediction();

// --- Render Loop ---
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  wifiSystem.update(elapsed);

  if (camLerpTarget) {
    camera.position.lerp(camLerpTarget.pos, 0.07);
    controls.target.lerp(camLerpTarget.target, 0.07);
    if (camera.position.distanceTo(camLerpTarget.pos) < 0.05) {
      camLerpTarget = null;
    }
  }

  controls.update();
  composer.render();
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
