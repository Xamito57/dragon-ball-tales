// Formigueiro — Corte Vivo em Terra Roxa
// Main Three.js orchestrator, smooth orbit/follow camera, ant raycasting, and autonomous simulation loop.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

import { CAMERA_PRESETS } from './world/constants.js';
import { buildTerrariumWorld } from './world/terrain.js';
import { buildEnvironment } from './world/environment.js';
import { WorldState } from './world/weather.js';
import { PredatorSystem } from './world/predator.js';
import { PheromoneField } from './ants/pheromones.js';
import { ColonyManager } from './ants/colony.js';
import { GoddessSystem } from './world/goddess.js';
import { createHUD } from './ui/hud.js';

const mount = document.getElementById('canvas-mount');
const hudRoot = document.getElementById('hud-root');

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
mount.appendChild(renderer.domElement);

// --- Scene & Camera (starts on an intimate macro cutaway shot — antialgorithm "one detail very close") ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.2, 220);
const startPreset = CAMERA_PRESETS.close;
camera.position.set(...startPreset.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 4.2;
controls.maxDistance = 56;
controls.maxPolarAngle = Math.PI * 0.62;
controls.target.set(...startPreset.target);
controls.update();

// --- Event Chronicle ---
let worldState = null;
let hud = null;
const chronicle = [];
function logEvent(text, tone = 'info', meta = null) {
  const time = worldState ? worldState.getFormattedClock() : '15:12';
  chronicle.unshift({ text, tone, time, meta });
  if (chronicle.length > 16) chronicle.pop();
  if (hud) hud.renderChronicle(chronicle);
}

// --- World & Simulation Systems ---
const terrarium = buildTerrariumWorld(scene);
const environment = buildEnvironment(scene, terrarium);
worldState = new WorldState(logEvent);
const pheromones = new PheromoneField(scene);
const predator = new PredatorSystem(scene, logEvent);
const colony = new ColonyManager(scene, worldState, pheromones, predator, logEvent);
const goddess = new GoddessSystem(scene);

worldState.onTriggerPredator = () => predator.spawn();
worldState.onTriggerLostAnt = () => colony.triggerRandomLostAnt();

// Initial chronicle notes grounded in the live 2-ant conscious world
logEvent('Apenas 2 formigas despertaram primeiro; outras 38 estão preparadas sob Mirá (40 no total).', 'info');
logEvent('Nenhuma sabe da Deusa nem espera ordens — clique em Mirá para saber de tudo.', 'food');

// --- Camera Transitions & Follow ---
let camGoalPos = null;
let camGoalTarget = null;
let selectedAntId = null;
let followSelected = false;

function moveToPreset(presetId) {
  const p = CAMERA_PRESETS[presetId] || CAMERA_PRESETS.overview;
  followSelected = false;
  camGoalPos = new THREE.Vector3(...p.pos);
  camGoalTarget = new THREE.Vector3(...p.target);
}

function selectAnt(id, focusCam = false) {
  selectedAntId = id;
  colony.ants.forEach((a) => {
    a.mesh.ringMesh.visible = a.id === id;
  });
  const ant = id ? colony.getAntById(id) : null;
  if (ant && focusCam) {
    followSelected = true;
    camGoalPos = null;
    camGoalTarget = null;
  } else if (!ant) {
    followSelected = false;
  }
  hud.renderInspector(ant, followSelected);
  hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
}

// --- HUD Wiring ---
hud = createHUD(hudRoot, {
  onCameraPreset: moveToPreset,
  onLens: (mode) => {
    environment.setLensMode(mode);
    pheromones.setMode(mode);
    colony.setInfraredMode(mode === 'infrared');
    goddess.setInfraredMode(mode === 'infrared');
  },
  onSpeed: (spd) => {
    worldState.timeScale = spd;
  },
  onWorldEvent: (ev) => {
    if (ev === 'rain') worldState.triggerRain();
    else if (ev === 'collapse') worldState.triggerCollapse();
    else if (ev === 'leaf') worldState.triggerLeafBlock();
    else if (ev === 'food') worldState.dropFreshFood();
    else if (ev === 'predator') predator.spawn();
    else if (ev === 'lost') colony.triggerRandomLostAnt();
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));
  },
  onAwakenAnt: (identityId) => {
    const rec = goddess.chooseContextualRoleAndChamber(worldState, predator, colony.ants);
    const ant = colony.awakenAnt(identityId, rec.chamber, true, rec.reason);
    if (ant) {
      goddess.emitInsertionBeacon(ant.pos.x, ant.pos.y, ant.pos.z);
      hud.renderPulse(worldState, colony.getSummary(), predator);
      hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
      hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));
    }
  },
  onAskGoddess: (text) => {
    const reply = goddess.handlePrompt(text, colony, worldState, predator, chronicle, (pos) => {
      goddess.emitInsertionBeacon(pos.x, pos.y, pos.z);
    });
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));
    return reply;
  },
  onGoddessInsert: (qty, caste, chamber) => {
    const rec = goddess.chooseContextualRoleAndChamber(worldState, predator, colony.ants);
    const targetChamber = chamber || rec.chamber;
    const inserted = [];
    for (let i = 0; i < qty; i++) {
      const match = caste
        ? colony.preparedPool.find((p) => p.caste === caste)
        : (qty === 1 ? colony.preparedPool.find((p) => p.caste === rec.caste) : null);
      const ant = colony.awakenAnt(match ? match.id : null, targetChamber, true, rec.reason);
      if (!ant) break;
      inserted.push(ant);
      goddess.emitInsertionBeacon(ant.pos.x, ant.pos.y, ant.pos.z);
    }
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));
    if (inserted.length === 0) return 'Todas as 40 formigas preparadas já vivem no formigueiro.';
    const names = inserted.map((a) => `${a.name} (${a.identity.casteLabel})`).join(', ');
    return `Inseri em silêncio em ${targetChamber}: ${names}. Nenhuma percebeu minha presença — já acordaram integradas ao momento do ninho.`;
  },
  onSelectAnt: selectAnt,
  onToggleFollow: () => {
    followSelected = !followSelected;
    hud.renderInspector(colony.getAntById(selectedAntId), followSelected);
  },
  onRequestRefresh: () => {
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));
  }
});
hud.renderChronicle(chronicle);
hud.renderPulse(worldState, colony.getSummary(), predator);
hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));

// Stop preset glide the moment user manually orbits
controls.addEventListener('start', () => {
  camGoalPos = null;
  camGoalTarget = null;
});

// --- Mouse Raycasting (hover & click any ant OR click Mirá hovering above!) ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };
let hoveredAntId = null;

function pickSceneTarget(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const gHits = raycaster.intersectObjects(goddess.root.children, true);
  if (gHits.some((h) => h.object?.userData?.isGoddess || h.object?.parent?.userData?.isGoddess)) {
    return { type: 'goddess' };
  }

  const hits = raycaster.intersectObjects(colony.antGroup.children, true);
  for (const h of hits) {
    let node = h.object;
    while (node) {
      if (node.userData && node.userData.antId) return { type: 'ant', id: node.userData.antId };
      node = node.parent;
    }
  }
  return null;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  const hit = pickSceneTarget(e.clientX, e.clientY);
  if (hit?.type === 'goddess') {
    hoveredAntId = null;
    hud.updateHoverTag({ name: 'Mirá', isLost: false, identity: { casteLabel: 'Deusa Onisciente' } }, e.clientX, e.clientY);
    renderer.domElement.style.cursor = 'pointer';
    return;
  }
  hoveredAntId = hit?.id || null;
  const ant = hoveredAntId ? colony.getAntById(hoveredAntId) : null;
  hud.updateHoverTag(ant, e.clientX, e.clientY);
  renderer.domElement.style.cursor = ant ? 'pointer' : 'grab';
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (moved < 6) {
    const hit = pickSceneTarget(e.clientX, e.clientY);
    if (hit?.type === 'goddess') hud.openGoddess();
    else if (hit?.type === 'ant') selectAnt(hit.id, false);
  }
});

// Screen projection helper for diegetic world labels
const tmpVec = new THREE.Vector3();
function projectToScreen(x, y, z, cam, w, h) {
  tmpVec.set(x, y, z).project(cam);
  const visible = tmpVec.z > -1 && tmpVec.z < 1;
  return {
    visible,
    x: (tmpVec.x * 0.5 + 0.5) * w,
    y: (-tmpVec.y * 0.5 + 0.5) * h
  };
}

// --- Resize Handling ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Main Loop ---
let lastTime = performance.now();
let simTime = 0;
let uiAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;

  const dt = rawDt * worldState.timeScale;
  simTime += dt > 0 ? dt : rawDt * 0.15;

  if (dt > 0) {
    worldState.update(dt);
    pheromones.update(dt, worldState);
    predator.update(dt, simTime);
    colony.update(dt, simTime);
  }

  const focusAnt = selectedAntId ? colony.getAntById(selectedAntId) : colony.ants[0];
  goddess.update(rawDt, simTime, focusAnt ? focusAnt.pos : null);

  terrarium.updateEcology(worldState, simTime);
  environment.update(rawDt, simTime, worldState);

  if (camGoalPos && camGoalTarget) {
    camera.position.lerp(camGoalPos, Math.min(1, rawDt * 4.5));
    controls.target.lerp(camGoalTarget, Math.min(1, rawDt * 4.5));
    if (camera.position.distanceTo(camGoalPos) < 0.08) {
      camGoalPos = null;
      camGoalTarget = null;
    }
  } else if (followSelected && selectedAntId) {
    const ant = colony.getAntById(selectedAntId);
    if (ant) {
      const targetPos = ant.pos.clone();
      targetPos.y += 0.25;
      controls.target.lerp(targetPos, Math.min(1, rawDt * 4.2));
      const desiredCam = new THREE.Vector3(targetPos.x + 1.2, targetPos.y + 1.5, Math.max(targetPos.z + 6.8, 10.6));
      camera.position.lerp(desiredCam, Math.min(1, rawDt * 2.6));
    }
  }

  controls.update();
  renderer.render(scene, camera);

  hud.updateProjectedLabels(camera, window.innerWidth, window.innerHeight, projectToScreen, colony.ants, selectedAntId);

  uiAccum += rawDt;
  if (uiAccum >= 0.25) {
    uiAccum = 0;
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle));
    if (selectedAntId) {
      hud.renderInspector(colony.getAntById(selectedAntId), followSelected);
    }
  }
}

requestAnimationFrame(animate);
