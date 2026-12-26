// Formigueiro — Corte Vivo em Terra Roxa
// Lightweight Three.js orchestrator, mobile-tuned touch orbit/follow, raycasting & autonomous loop.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

import { CAMERA_PRESETS, NODES } from './world/constants.js';
import { buildTerrariumWorld } from './world/terrain.js';
import { buildEnvironment } from './world/environment.js';
import { WorldState } from './world/weather.js';
import { PredatorSystem } from './world/predator.js';
import { PheromoneField } from './ants/pheromones.js';
import { ColonyManager } from './ants/colony.js';
import { AntArchive } from './ants/archive.js';
import { GoddessSystem } from './world/goddess.js';
import { createHUD } from './ui/hud.js';

const mount = document.getElementById('canvas-mount');
const hudRoot = document.getElementById('hud-root');
const isMobilePortrait = () => window.innerWidth < 768 && window.innerHeight > window.innerWidth;

// --- Renderer (tuned for smooth 60 FPS across desktop and mobile GPUs) ---
const renderer = new THREE.WebGLRenderer({
  antialias: window.devicePixelRatio <= 1.5,
  powerPreference: 'default'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
mount.appendChild(renderer.domElement);

// --- Scene & Camera ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  isMobilePortrait() ? 52 : 44,
  window.innerWidth / window.innerHeight,
  0.3,
  200
);

function getPresetPose(presetId) {
  const base = CAMERA_PRESETS[presetId] || CAMERA_PRESETS.close;
  if (!isMobilePortrait()) return base;
  // Pull back cleanly on portrait phones so the cutaway fits edge-to-edge
  return {
    ...base,
    pos: [base.pos[0], base.pos[1] + 1.0, base.pos[2] * 1.48],
    target: [base.target[0], base.target[1] + 0.4, base.target[2]]
  };
}

const startPreset = getPresetPose('close');
camera.position.set(...startPreset.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 4.6;
controls.maxDistance = 72;
controls.maxPolarAngle = Math.PI * 0.62;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN
};
controls.target.set(...startPreset.target);
controls.update();

// --- Event Chronicle & Per-Ant Context File Archive ---
let worldState = null;
let hud = null;
let predator = null;
let colony = null;
const archive = new AntArchive();
const chronicle = [];

function logEvent(text, tone = 'info', meta = null) {
  const time = worldState ? worldState.getFormattedClock() : '15:12';
  chronicle.unshift({ text, tone, time, meta });
  if (chronicle.length > 14) chronicle.pop();
  if (hud) {
    hud.renderChronicle(chronicle);
    if (worldState && colony && predator) {
      hud.renderPulse(worldState, colony.getSummary(), predator);
    }
  }
}

// --- World & Simulation Systems ---
const terrarium = buildTerrariumWorld(scene);
const environment = buildEnvironment(scene, terrarium);
worldState = new WorldState(logEvent);
const pheromones = new PheromoneField(scene);
predator = new PredatorSystem(scene, logEvent);
colony = new ColonyManager(scene, worldState, pheromones, predator, logEvent, archive);
const goddess = new GoddessSystem();

worldState.onTriggerPredator = () => predator.spawn();
worldState.onTriggerLostAnt = () => colony.triggerRandomLostAnt();

logEvent('2 ativas · 38 prontas sob Mirá (40 no total).', 'info');

// --- Camera Transitions & Follow ---
let camGoalPos = null;
let camGoalTarget = null;
let selectedAntId = null;
let followSelected = false;

function moveToPreset(presetId) {
  if (presetId === 'royal') {
    const queen = colony.ants.find((a) => a.caste === 'rainha');
    if (queen) {
      const zDist = isMobilePortrait() ? 20.5 : 13.8;
      followSelected = false;
      camGoalTarget = new THREE.Vector3(queen.pos.x, queen.pos.y + 0.15, queen.pos.z);
      camGoalPos = new THREE.Vector3(queen.pos.x + 0.6, queen.pos.y + 0.85, queen.pos.z + zDist);
      selectAnt(queen.id, false);
      return;
    }
  }
  const p = getPresetPose(presetId);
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
  if (ant && window.innerWidth < 768 && hud.closeSheet) {
    hud.closeSheet();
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
  onWorldEvent: (ev) => {
    if (ev === 'rain') worldState.triggerRain();
    else if (ev === 'collapse') worldState.triggerCollapse();
    else if (ev === 'leaf') worldState.triggerLeafBlock();
    else if (ev === 'food') worldState.dropFreshFood();
    else if (ev === 'predator') predator.spawn();
    else if (ev === 'lost') colony.triggerRandomLostAnt();
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);
  },
  onAwakenAnt: (identityId) => {
    const rec = goddess.chooseContextualRoleAndChamber(worldState, predator, colony.ants);
    const ant = colony.awakenAnt(identityId, rec.chamber, true, rec.reason);
    if (ant) {
      hud.renderPulse(worldState, colony.getSummary(), predator);
      hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
      hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);
    }
  },
  onAskGoddess: (text) => {
    const reply = goddess.handlePrompt(text, colony, worldState, predator, chronicle, () => {}, archive);
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);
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
    }
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);
    if (inserted.length === 0) return 'Todas as 40 já estão ativas.';
    const chLabel = NODES[targetChamber]?.shortLabel || targetChamber;
    return `Inseridas em ${chLabel}: ${inserted.map((a) => a.name).join(', ')}.`;
  },
  onExportAntFile: (antId) => archive.exportFile(antId),
  onExportAllFiles: () => archive.exportAll(),
  onSelectAnt: selectAnt,
  onToggleFollow: () => {
    followSelected = !followSelected;
    hud.renderInspector(colony.getAntById(selectedAntId), followSelected);
  },
  onRequestRefresh: () => {
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);
  }
});
hud.renderChronicle(chronicle);
hud.renderPulse(worldState, colony.getSummary(), predator);
hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);

controls.addEventListener('start', () => {
  camGoalPos = null;
  camGoalTarget = null;
});

// --- Mouse & Touch Raycasting (ants only; Mirá is strictly invisible) ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };
let hoveredAntId = null;

function pickAntAt(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(colony.antGroup.children, true);
  for (const h of hits) {
    let node = h.object;
    while (node) {
      if (node.userData && node.userData.antId) return node.userData.antId;
      node = node.parent;
    }
  }
  return null;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  hoveredAntId = pickAntAt(e.clientX, e.clientY);
  const ant = hoveredAntId ? colony.getAntById(hoveredAntId) : null;
  hud.updateHoverTag(ant, e.clientX, e.clientY);
  renderer.domElement.style.cursor = ant ? 'pointer' : 'grab';
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (moved < 9) {
    const id = pickAntAt(e.clientX, e.clientY);
    if (id) selectAnt(id, false);
  }
});

// Screen projection helper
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
  camera.fov = isMobilePortrait() ? 52 : 44;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Main Loop (locked at natural 1× speed) ---
let lastTime = null;
let simTime = 0;
let uiAccum = 0;
let bubbleAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  if (lastTime === null) lastTime = now;
  const rawDt = Math.max(0, Math.min(0.05, (now - lastTime) * 0.001));
  lastTime = now;

  simTime += rawDt;
  worldState.update(rawDt);
  pheromones.update(rawDt, worldState);
  predator.update(rawDt, simTime);
  colony.update(rawDt, simTime);
  goddess.update(rawDt);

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
      const zoomZ = isMobilePortrait() ? 14.5 : 10.6;
      const desiredCam = new THREE.Vector3(targetPos.x + 1.0, targetPos.y + 1.5, Math.max(targetPos.z + 6.8, zoomZ));
      camera.position.lerp(desiredCam, Math.min(1, rawDt * 2.6));
    }
  }

  controls.update();
  renderer.render(scene, camera);

  // Update projected bubbles/labels at ~30 Hz (smooth GPU transforms, halved CPU overhead)
  bubbleAccum += rawDt;
  if (bubbleAccum >= 0.032) {
    bubbleAccum = 0;
    hud.updateProjectedLabels(camera, window.innerWidth, window.innerHeight, projectToScreen, colony.ants, selectedAntId);
  }

  // Refresh telemetry & inspector ~3x/sec
  uiAccum += rawDt;
  if (uiAccum >= 0.34) {
    uiAccum = 0;
    hud.renderPulse(worldState, colony.getSummary(), predator);
    hud.renderRoster(colony.ants, colony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(colony, worldState, predator, chronicle, archive), archive);
    if (selectedAntId) {
      hud.renderInspector(colony.getAntById(selectedAntId), followSelected);
    }
  }
}

requestAnimationFrame(animate);
