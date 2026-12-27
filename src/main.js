// Formigueiro — Corte Vivo em Terra Roxa (Live 24/7 Shared Spectator Client)
// Connects to the continuous 24/7 colony via Server-Sent Events (/api/stream),
// smoothly interpolating ant motion, living terrain mutations, pheromones, weather,
// intruders, and Mirá's archives at 60 FPS for all visitors simultaneously.
// Watching is completely open; intervening (inserting ants or triggering events)
// prompts Google Sign-In and verifies the ID token server-side.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

import { CAMERA_PRESETS, CHAMBERS, EDGE_MAP, NODES, evalTunnelFloorPose, getChamberFloorY, getSurfaceY } from './world/constants.js';
import { buildTerrariumWorld } from './world/terrain.js';
import { buildEnvironment } from './world/environment.js';
import { WorldState } from './world/weather.js';
import { PredatorSystem } from './world/predator.js';
import { PheromoneField } from './ants/pheromones.js';
import { createAntMesh } from './ants/antMesh.js';
import { GoddessSystem } from './world/goddess.js';
import { createHUD } from './ui/hud.js';

const mount = document.getElementById('canvas-mount');
const hudRoot = document.getElementById('hud-root');
const bootSplash = document.getElementById('boot-splash');
const isMobilePortrait = () => window.innerWidth < 768 && window.innerHeight > window.innerWidth;
const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || window.innerWidth < 768;

// --- Renderer (ultra-light defaults on mobile phones so browsers open cleanly & never crash) ---
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: !isMobileDevice && window.devicePixelRatio <= 1.5,
    powerPreference: 'default'
  });
} catch {
  if (bootSplash) {
    const sub = bootSplash.querySelector('.boot-sub');
    if (sub) sub.textContent = 'Não foi possível iniciar o 3D neste navegador. Tente atualizar ou abrir no Chrome/Safari.';
  }
  throw new Error('WebGL unavailable');
}
const getPixelRatio = () => (isMobileDevice ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setPixelRatio(getPixelRatio());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isMobileDevice;
if (!isMobileDevice) renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
mount.appendChild(renderer.domElement);

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  if (bootSplash) {
    bootSplash.classList.remove('is-hidden');
    bootSplash.style.display = 'flex';
    const sub = bootSplash.querySelector('.boot-sub');
    if (sub) sub.textContent = 'Memória gráfica esgotada neste aparelho. Recarregue a página.';
  }
});

// --- Scene & Camera ---
const scene = new THREE.Scene();
const getCamFov = () => (isMobilePortrait() ? 60 : 44);
const camera = new PerspectiveCameraCompat(
  getCamFov(),
  window.innerWidth / window.innerHeight,
  0.3,
  520
);
function PerspectiveCameraCompat(fov, aspect, near, far) {
  return new THREE.PerspectiveCamera(fov, aspect, near, far);
}

function getPresetPose(presetId) {
  const base = CAMERA_PRESETS[presetId] || CAMERA_PRESETS.overview;
  if (!isMobilePortrait()) return base;
  const aspect = Math.max(0.38, window.innerWidth / Math.max(1, window.innerHeight));
  const vTan = Math.tan(THREE.MathUtils.degToRad(getCamFov() * 0.5));
  const hTan = vTan * aspect;
  if (presetId === 'overview') {
    // Fit the full 32-unit wide ant nest + open Cerrado flank margins cleanly edge-to-edge on any portrait phone!
    const neededDist = Math.max(60, 18.8 / hTan + 3.5);
    return {
      ...base,
      pos: [0.0, 3.4, Math.min(115, neededDist)],
      target: [0.0, -3.1, 0.5]
    };
  }
  if (presetId === 'surface') {
    const neededDist = Math.max(46, 17.2 / hTan);
    return {
      ...base,
      pos: [6.0, 18.0, Math.min(95, neededDist * 0.72)],
      target: [0.0, 0.2, -4.0]
    };
  }
  return {
    ...base,
    pos: [base.pos[0], base.pos[1] + 1.0, Math.min(82, base.pos[2] * 1.48)],
    target: [base.target[0], base.target[1] + 0.4, base.target[2]]
  };
}

const startPreset = getPresetPose('overview');
camera.position.set(...startPreset.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 4.6;
controls.maxDistance = 135;
controls.maxPolarAngle = Math.PI * 0.62;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN
};
controls.target.set(...startPreset.target);
controls.update();

// --- Subtle Auth / Connection Toast (domain copy only) ---
let toastTimer = null;
let toastEl = null;
function showToast(message, showBrowserLink = false) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'auth-toast';
    document.body.appendChild(toastEl);
  }
  const linkHtml = showBrowserLink
    ? `<a href="${window.location.href}" target="_blank" rel="noopener noreferrer">Abrir no navegador</a>`
    : '';
  toastEl.innerHTML = `<span>${message}</span>${linkHtml}`;
  toastEl.style.display = 'flex';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toastEl) toastEl.style.display = 'none';
  }, showBrowserLink ? 9000 : 4200);
}

// --- World, Live State Mirror & Visual Systems ---
const terrarium = buildTerrariumWorld(scene, isMobileDevice);
const environment = buildEnvironment(scene, terrarium, isMobileDevice);
const worldState = new WorldState(() => {});
const pheromones = new PheromoneField(scene);
const predator = new PredatorSystem(scene, () => {});
const goddess = new GoddessSystem();

const antGroup = new THREE.Group();
antGroup.name = 'colony-ants';
scene.add(antGroup);

// 3D Brood Cluster synced to live broodCount
const broodMeshes = [];
const eggGeo = new THREE.CapsuleGeometry(0.065, 0.095, 4, 7);
const eggMat = new THREE.MeshStandardMaterial({ color: 0xf7f0dd, roughness: 0.35, emissive: 0x2a2214 });
const nursery = CHAMBERS.find((c) => c.id === 'C3');
const royal = CHAMBERS.find((c) => c.id === 'C4');
for (let i = 0; i < 18; i++) {
  const m = new THREE.Mesh(eggGeo, eggMat);
  const home = i < 12 ? nursery : royal;
  const ex = home.x + ((i % 6) - 2.5) * 0.24;
  const ey = getChamberFloorY(home, ex) + 0.06 + (i % 2) * 0.03;
  m.position.set(ex, ey, home.z - 0.05 + ((i % 3) - 1) * 0.08);
  m.rotation.set(Math.PI * 0.5, i * 0.7, (i % 2) * 0.2);
  m.visible = i < 3;
  antGroup.add(m);
  broodMeshes.push({ mesh: m, home, baseY: m.position.y });
}

let liveInfo = { live: false, viewers: 1 };
let latestChronicle = [];
let latestPheromones = null;
let latestPredator = { active: false };
let broodCount = 3;
let infraredMode = false;
let hud = null;

// Live remote archive mirror (reads persisted files straight from the 24/7 server)
const remoteArchive = {
  files: new Map(), // antId -> { id, fileName, name, caste, count, entries }
  totalEntries: 0,
  getAllFiles() {
    return Array.from(this.files.values());
  },
  getFile(antId) {
    return this.files.get(antId) || null;
  },
  findByName(query) {
    const q = String(query || '').toLowerCase();
    for (const f of this.files.values()) {
      if (q.includes(f.name.toLowerCase())) return f;
    }
    return null;
  },
  updateCounts(counts) {
    if (!Array.isArray(counts)) return;
    let total = 0;
    for (const c of counts) {
      total += Number(c.count) || 0;
      const existing = this.files.get(c.id);
      if (existing) {
        existing.count = c.count;
      } else {
        this.files.set(c.id, {
          id: c.id,
          fileName: c.fileName,
          name: c.name,
          caste: c.caste,
          count: c.count,
          entries: []
        });
      }
    }
    this.totalEntries = total;
  },
  hydrateFull(list) {
    if (!Array.isArray(list)) return;
    let total = 0;
    for (const f of list) {
      total += Array.isArray(f.entries) ? f.entries.length : 0;
      this.files.set(f.id, {
        ...f,
        count: Array.isArray(f.entries) ? f.entries.length : 0,
        entries: Array.isArray(f.entries) ? f.entries : []
      });
    }
    this.totalEntries = total;
  },
  async loadFile(antId) {
    try {
      const res = await fetch(`/api/archive/${encodeURIComponent(antId)}`, { cache: 'no-store' });
      if (!res.ok) return null;
      const f = await res.json();
      f.count = Array.isArray(f.entries) ? f.entries.length : 0;
      this.files.set(f.id, f);
      return f;
    } catch {
      return null;
    }
  },
  exportFile(antId) {
    const a = document.createElement('a');
    a.href = `/api/archive/${encodeURIComponent(antId)}?download=1`;
    a.download = '';
    a.click();
  },
  exportAll() {
    const a = document.createElement('a');
    a.href = '/api/archives?download=1';
    a.download = 'arquivos-formigueiro.json';
    a.click();
  }
};

// Remote ant visual cache (smooth 60 FPS lerp between server snapshots)
const antViews = new Map();
const remoteColony = {
  ants: [],
  preparedPool: [],
  antGroup,
  getAntById(id) {
    return this.ants.find((a) => a.id === id) || null;
  },
  getSummary() {
    return {
      total: this.ants.length,
      prepared: this.preparedPool.length,
      rosterTotal: this.ants.length + this.preparedPool.length,
      brood: broodCount,
      lostCount: this.ants.filter((a) => a.isLost).length,
      fightingCount: this.ants.filter((a) => a.task === 'DEFEND').length
    };
  },
  setInfraredMode(active) {
    infraredMode = active;
    this.ants.forEach((a) => {
      a.infraredMode = active;
      if (!active) {
        a.mesh.chitinMat.emissive.set(a.identity.skin.primaryHex);
        a.mesh.chitinMat.emissiveIntensity = a.caste === 'rainha' ? 0.16 : 0.06;
      }
    });
  }
};

function upsertViewAnt(sa) {
  const nowMs = performance.now();
  let v = antViews.get(sa.id);
  if (!v) {
    const mesh = createAntMesh(sa.identity);
    mesh.root.position.set(sa.pos.x, sa.pos.y, sa.pos.z);
    mesh.root.rotation.order = 'YXZ';
    mesh.root.rotation.y = sa.yaw;
    antGroup.add(mesh.root);
    v = {
      id: sa.id,
      mesh,
      pos: new THREE.Vector3(sa.pos.x, sa.pos.y, sa.pos.z),
      targetPos: new THREE.Vector3(sa.pos.x, sa.pos.y, sa.pos.z),
      snapPos: new THREE.Vector3(sa.pos.x, sa.pos.y, sa.pos.z),
      vel: new THREE.Vector3(),
      lastSnapMs: nowMs,
      activeEdgeId: sa.activeEdgeId || null,
      edgeFrom: sa.edgeFrom || null,
      edgeTo: sa.edgeTo || null,
      edgeT: sa.edgeT || 0,
      predEdgeT: sa.edgeT || 0,
      visSpeed: sa.speed || 0,
      yaw: sa.yaw || 0,
      targetYaw: sa.yaw || 0,
      pitch: sa.pitch || 0,
      targetPitch: sa.pitch || 0,
      infraredMode,
      getHungerPct() { return this.hungerPct; },
      getPaceLabel() { return this.paceLabel || 'Andando'; },
      getBubble() { return { text: this.bubbleText || 'Atenta', kind: this.bubbleKind || 'thought' }; },
      getTopBonds() { return this._bonds || []; }
    };
    antViews.set(sa.id, v);
  } else {
    const dtSnap = Math.max(0.08, Math.min(2.0, (nowMs - v.lastSnapMs) * 0.001));
    const vx = (sa.pos.x - v.snapPos.x) / dtSnap;
    const vy = (sa.pos.y - v.snapPos.y) / dtSnap;
    const vz = (sa.pos.z - v.snapPos.z) / dtSnap;
    const vLen = Math.hypot(vx, vy, vz);
    if (vLen > 8.0) {
      // Teleport / large catch-up jump: snap cleanly
      v.pos.set(sa.pos.x, sa.pos.y, sa.pos.z);
      v.vel.set(0, 0, 0);
    } else {
      v.vel.lerp(new THREE.Vector3(vx, vy, vz), 0.65);
    }
    const edgeChanged = v.activeEdgeId !== (sa.activeEdgeId || null) || v.edgeFrom !== (sa.edgeFrom || null);
    v.activeEdgeId = sa.activeEdgeId || null;
    v.edgeFrom = sa.edgeFrom || null;
    v.edgeTo = sa.edgeTo || null;
    v.edgeT = Number(sa.edgeT) || 0;
    if (edgeChanged || Math.abs(v.predEdgeT - v.edgeT) > 0.28) {
      v.predEdgeT = v.edgeT;
    } else {
      v.predEdgeT += (v.edgeT - v.predEdgeT) * 0.55;
    }
    v.snapPos.set(sa.pos.x, sa.pos.y, sa.pos.z);
    v.lastSnapMs = nowMs;
  }
  v.name = sa.name;
  v.caste = sa.caste;
  if (sa.identity) v.identity = sa.identity;
  v.targetPos.set(sa.pos.x, sa.pos.y, sa.pos.z);
  v.targetYaw = sa.yaw || 0;
  v.targetPitch = sa.pitch || 0;
  v.speed = sa.speed || 0;
  v.pace = sa.pace || 'andando';
  v.paceLabel = sa.paceLabel || 'Andando';
  v.bubbleText = sa.bubbleText || '';
  v.bubbleKind = sa.bubbleKind || 'thought';
  v.task = sa.task;
  v.carrying = sa.carrying || null;
  v.isLost = Boolean(sa.isLost);
  v.currentNodeId = sa.currentNodeId;
  v.hungerPct = sa.hungerPct ?? Math.round(Math.max(0, Math.min(100, 100 - (sa.hunger ?? 80))));
  v.hunger = sa.hunger ?? 80;
  v.thirst = sa.thirst ?? 15;
  v.effort = sa.effort ?? 10;
  v.fatigue = sa.fatigue ?? 12;
  v.hp = sa.hp ?? 100;
  v.stress = sa.stress ?? 0;
  v.strength = sa.strength ?? 65;
  v.endurance = sa.endurance ?? 1.0;
  v.thought = sa.thought || '';
  v.decision = sa.decision || '';
  v.perception = sa.perception || '';
  v.whisperTimer = sa.whisperTimer || 0;
  v.socialCooldown = sa.socialCooldown || 0;
  v._bonds = Array.isArray(sa.bonds) ? sa.bonds : [];
  v.infraredMode = infraredMode;
  return v;
}

let lastGoddessUiMs = 0;
function applySnapshot(snap) {
  if (!snap || !snap.world) return;
  liveInfo = { live: true, viewers: Number(snap.viewers) || 1 };
  broodCount = Number(snap.broodCount) || 3;
  Object.assign(worldState, {
    day: snap.world.day,
    hour: snap.world.hour,
    timeScale: 1,
    weather: snap.world.weather,
    weatherTimer: snap.world.weatherTimer,
    rainIntensity: snap.world.rainIntensity,
    targetRain: snap.world.targetRain,
    wind: snap.world.wind,
    targetWind: snap.world.targetWind,
    temperature: snap.world.temperature,
    foodStore: snap.world.foodStore,
    fungusHealth: snap.world.fungusHealth,
    worldFood: snap.world.worldFood,
    worldSeeds: snap.world.worldSeeds,
    honeydewLevel: snap.world.honeydewLevel,
    moldLevel: snap.world.moldLevel,
    middenCount: snap.world.middenCount,
    floodLevel: snap.world.floodLevel,
    puddleLevel: snap.world.puddleLevel,
    entranceBlock: snap.world.entranceBlock,
    collapses: snap.world.collapses || {},
    chamberDebris: snap.world.chamberDebris || {},
    excavatedPiles: snap.world.excavatedPiles || { S_MOUND_LIP: 0, S_EAST_LIP: 0, S_WEST_LIP: 0 },
    discardedLeaves: snap.world.discardedLeaves || 0,
    pathWear: snap.world.pathWear || {},
    repairedEdges: snap.world.repairedEdges || {},
    totalCleared: snap.world.totalCleared || 0
  });

  latestPheromones = snap.pheromones || null;
  latestPredator = snap.predator || { active: false };
  const hasMeta = Array.isArray(snap.preparedPool) || Array.isArray(snap.chronicle);
  if (Array.isArray(snap.chronicle)) latestChronicle = snap.chronicle;
  if (Array.isArray(snap.preparedPool)) remoteColony.preparedPool = snap.preparedPool;

  const nextIds = new Set();
  const list = [];
  if (Array.isArray(snap.ants)) {
    for (const sa of snap.ants) {
      if (!antViews.has(sa.id) && !sa.identity) continue;
      nextIds.add(sa.id);
      list.push(upsertViewAnt(sa));
    }
  }
  antViews.forEach((v, id) => {
    if (!nextIds.has(id)) {
      antGroup.remove(v.mesh.root);
      v.mesh.dispose?.();
      antViews.delete(id);
    }
  });
  remoteColony.ants = list;

  if (snap.archives) remoteArchive.hydrateFull(snap.archives);
  if (snap.archiveCounts) remoteArchive.updateCounts(snap.archiveCounts);

  if (hud) {
    if (hasMeta) hud.renderChronicle(latestChronicle);
    hud.renderPulse(worldState, remoteColony.getSummary(), predator, liveInfo);
    const nowUi = performance.now();
    if (hasMeta || nowUi - lastGoddessUiMs > 1200) {
      lastGoddessUiMs = nowUi;
      hud.renderRoster(remoteColony.ants, remoteColony.preparedPool, selectedAntId);
      hud.renderGoddessReport(goddess.buildOmniscientReport(remoteColony, worldState, predator, latestChronicle, remoteArchive), remoteArchive);
    }
    if (selectedAntId) {
      hud.renderInspector(remoteColony.getAntById(selectedAntId), followSelected);
    }
  }
}

// --- Authenticated Shared Colony Actions (Firebase Auth lazy-loaded only on demand!) ---
async function sendAuthorizedAction(body) {
  const { getIdTokenOrPrompt, isEmbeddedFrame } = await import('./lib/firebaseClient.js');
  let token;
  try {
    token = await getIdTokenOrPrompt();
  } catch (err) {
    const code = err?.code || '';
    const needsBrowser = isEmbeddedFrame()
      || code === 'auth/popup-blocked'
      || code === 'auth/popup-closed-by-user'
      || code === 'auth/cancelled-popup-request'
      || code === 'auth/unauthorized-domain';
    const msg = needsBrowser
      ? 'Para intervir na colônia ao vivo, abra no navegador e entre com Google.'
      : 'Entre com Google para intervir na colônia ao vivo.';
    showToast(msg, needsBrowser);
    throw new Error(msg);
  }

  const res = await fetch('/api/action', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error || 'Não foi possível concluir a ação.';
    showToast(errMsg, false);
    throw new Error(errMsg);
  }
  if (data.snapshot) applySnapshot(data.snapshot);
  return data.message || 'Feito.';
}

// --- Camera Transitions & Follow ---
let camGoalPos = null;
let camGoalTarget = null;
let selectedAntId = null;
let followSelected = false;

function moveToPreset(presetId) {
  if (presetId === 'royal') {
    const queen = remoteColony.ants.find((a) => a.caste === 'rainha');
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
  remoteColony.ants.forEach((a) => {
    a.mesh.ringMesh.visible = a.id === id;
  });
  const ant = id ? remoteColony.getAntById(id) : null;
  if (ant && focusCam) {
    followSelected = true;
    camGoalPos = null;
    camGoalTarget = null;
  } else if (!ant) {
    followSelected = false;
  }
  if (ant && window.innerWidth < 768 && hud?.closeSheet) {
    hud.closeSheet();
  }
  hud?.renderInspector(ant, followSelected);
  hud?.renderRoster(remoteColony.ants, remoteColony.preparedPool, selectedAntId);
}

// --- HUD Wiring ---
hud = createHUD(hudRoot, {
  onCameraPreset: moveToPreset,
  onLens: (mode) => {
    environment.setLensMode(mode);
    pheromones.setMode(mode);
    remoteColony.setInfraredMode(mode === 'infrared');
    goddess.setInfraredMode(mode === 'infrared');
  },
  onWorldEvent: (ev) => {
    sendAuthorizedAction({ type: 'world_event', event: ev }).catch(() => {});
  },
  onAwakenAnt: (identityId) => {
    sendAuthorizedAction({ type: 'awaken_ant', identityId }).catch(() => {});
  },
  onGoddessInsert: async (qty, caste, chamber) => {
    return sendAuthorizedAction({ type: 'goddess_insert', qty, caste, chamber });
  },
  onAskGoddess: async (text) => {
    const lower = text.trim().toLowerCase();
    const insertMatch = lower.match(/\b(insira|inserir|coloque|colocar|traga|trazer|desperte|despertar|adicion|bot[ae]|mande|crie|solte)\b/);
    if (insertMatch) {
      let qty = 1;
      const numMatch = lower.match(/\b(\d+)\b/);
      if (numMatch) qty = Math.max(1, Math.min(38, parseInt(numMatch[1], 10)));
      else if (lower.includes('todas') || lower.includes('tudo')) qty = remoteColony.preparedPool.length || 1;
      else if (lower.includes('duas')) qty = 2;
      else if (lower.includes('três') || lower.includes('tres')) qty = 3;
      else if (lower.includes('quatro')) qty = 4;
      else if (lower.includes('cinco')) qty = 5;

      let caste = null;
      if (lower.includes('soldad')) caste = 'soldada';
      else if (lower.includes('forrageir')) caste = 'forrageira';
      else if (lower.includes('escavador')) caste = 'escavadora';
      else if (lower.includes('bab')) caste = 'baba';
      else if (lower.includes('jardineir')) caste = 'jardineira';
      else if (lower.includes('faxineir') || lower.includes('batedor')) caste = 'faxineira';

      let chamber = null;
      if (lower.includes('guarita') || lower.includes('entrada')) chamber = 'C0';
      else if (lower.includes('despensa')) chamber = 'C1';
      else if (lower.includes('horta') || lower.includes('fungo')) chamber = 'C2';
      else if (lower.includes('berçário') || lower.includes('bercario') || lower.includes('creche')) chamber = 'C3';
      else if (lower.includes('real') || lower.includes('rainha')) chamber = 'C4';
      else if (lower.includes('drenagem') || lower.includes('poço')) chamber = 'C5';
      else if (lower.includes('descarte')) chamber = 'C6';
      else if (lower.includes('abrigo') || lower.includes('raiz')) chamber = 'C7';

      return sendAuthorizedAction({ type: 'goddess_insert', qty, caste, chamber });
    }
    // Read-only queries answer instantly from the live synced state without login!
    const found = remoteArchive.findByName(lower);
    if (found && (!found.entries || found.entries.length === 0)) {
      await remoteArchive.loadFile(found.id);
    }
    return goddess.handlePrompt(text, remoteColony, worldState, predator, latestChronicle, () => {}, remoteArchive);
  },
  onSelectArchive: async (antId) => {
    await remoteArchive.loadFile(antId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(remoteColony, worldState, predator, latestChronicle, remoteArchive), remoteArchive);
  },
  onExportAntFile: (antId) => remoteArchive.exportFile(antId),
  onExportAllFiles: () => remoteArchive.exportAll(),
  onSelectAnt: selectAnt,
  onToggleFollow: () => {
    followSelected = !followSelected;
    hud.renderInspector(remoteColony.getAntById(selectedAntId), followSelected);
  },
  onRequestRefresh: () => {
    hud.renderRoster(remoteColony.ants, remoteColony.preparedPool, selectedAntId);
    hud.renderGoddessReport(goddess.buildOmniscientReport(remoteColony, worldState, predator, latestChronicle, remoteArchive), remoteArchive);
  }
});

// --- Live 24/7 Server-Sent Events Stream ---
let sse = null;
function connectStream() {
  if (sse) {
    try { sse.close(); } catch {}
  }
  sse = new EventSource('/api/stream');
  sse.onmessage = (ev) => {
    try {
      applySnapshot(JSON.parse(ev.data));
    } catch {
      // ignore malformed frame
    }
  };
  sse.onerror = () => {
    liveInfo = { ...liveInfo, live: false };
    hud.renderPulse(worldState, remoteColony.getSummary(), predator, liveInfo);
    try { sse.close(); } catch {}
    setTimeout(connectStream, 3500);
  };
}
connectStream();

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

  const hits = raycaster.intersectObjects(antGroup.children, true);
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
  const ant = hoveredAntId ? remoteColony.getAntById(hoveredAntId) : null;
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
  camera.fov = getCamFov();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(getPixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Smooth 60 FPS Visual Render Loop (curve-locked dead-reckoning over authoritative 24/7 state) ---
let lastTime = null;
let simTime = 0;
let bubbleAccum = 0;
const tmpTarget = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);
  if (lastTime === null) lastTime = now;
  const rawDt = Math.max(0, Math.min(0.05, (now - lastTime) * 0.001));
  lastTime = now;
  simTime += rawDt;

  // Gently advance local sky clock between snapshots so light stays silky smooth
  if (rawDt > 0) {
    worldState.hour = (worldState.hour + rawDt * 0.24) % 24;
  }

  // Curve-locked 60 FPS ant interpolation (zero stepping/stutter between server snapshots!)
  const nowMs = performance.now();
  const lerpPos = Math.min(1, rawDt * 9.5);
  for (let i = 0; i < remoteColony.ants.length; i++) {
    const a = remoteColony.ants[i];
    const ageSec = Math.min(0.45, Math.max(0, (nowMs - a.lastSnapMs) * 0.001));
    const prevX = a.pos.x;
    const prevY = a.pos.y;
    const prevZ = a.pos.z;

    const edge = a.activeEdgeId ? EDGE_MAP[a.activeEdgeId] : null;
    if (edge && a.edgeFrom && a.edgeTo && NODES[a.edgeFrom] && NODES[a.edgeTo]) {
      const na = NODES[a.edgeFrom];
      const nb = NODES[a.edgeTo];
      const len = Math.max(0.6, Math.hypot(nb.x - na.x, nb.y - na.y, nb.z - na.z));
      // Advance smoothly along the exact tunnel/surface curve at real ant speed
      const maxT = a.edgeT + (a.speed * 0.45) / len;
      a.predEdgeT = Math.min(1, Math.min(maxT, a.predEdgeT + (a.speed / len) * rawDt));
      if (edge.tunnel) {
        const isFwd = edge.a === a.edgeFrom;
        const ct = isFwd ? a.predEdgeT : 1 - a.predEdgeT;
        const pt = evalTunnelFloorPose(edge, Math.max(0, Math.min(1, ct)));
        tmpTarget.set(pt.x, pt.y + 0.03, a.snapPos.z);
      } else {
        const x = na.x + (nb.x - na.x) * a.predEdgeT;
        const z = na.z + (nb.z - na.z) * a.predEdgeT;
        tmpTarget.set(x, getSurfaceY(x, z) + 0.03, z);
      }
      a.pos.lerp(tmpTarget, lerpPos);
    } else {
      // Smooth velocity extrapolation inside chambers/wandering (clamped <= 0.45s!)
      tmpTarget.set(
        a.snapPos.x + a.vel.x * ageSec,
        a.snapPos.y + a.vel.y * ageSec,
        a.snapPos.z + a.vel.z * ageSec
      );
      a.pos.lerp(tmpTarget, lerpPos);
    }

    const dx = a.pos.x - prevX;
    const dy = a.pos.y - prevY;
    const dz = a.pos.z - prevZ;
    const frameSpd = rawDt > 0.002 ? Math.hypot(dx, dy, dz) / rawDt : a.speed;
    a.visSpeed += (Math.min(5.5, frameSpd) - a.visSpeed) * Math.min(1, rawDt * 8);

    // Orient smoothly along visual movement direction when moving
    const horiz = Math.hypot(dx, dz);
    if (horiz > 0.003) {
      a.targetYaw = Math.atan2(-dz, dx);
      a.targetPitch = Math.max(-1.18, Math.min(1.18, Math.atan2(dy, horiz)));
    }
    let diff = a.targetYaw - a.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.yaw += diff * Math.min(1, rawDt * 12);
    a.pitch += (a.targetPitch - a.pitch) * Math.min(1, rawDt * 10);

    a.mesh.root.position.copy(a.pos);
    a.mesh.root.rotation.y = a.yaw;
    a.mesh.root.rotation.z = a.pitch;
    a.mesh.animate(rawDt, simTime, a.visSpeed > 0.08 ? a.visSpeed : a.speed, {
      hp: a.hp,
      hunger: a.hunger,
      fatigue: a.fatigue,
      task: a.task,
      carrying: a.carrying,
      isLost: a.isLost,
      infraredMode: a.infraredMode
    });
  }

  // Update brood eggs, intruder mesh, pheromone sprites, mutable terrain, and atmosphere
  broodMeshes.forEach((b, idx) => {
    b.mesh.visible = idx < broodCount;
    const lift = worldState.floodLevel > 0.55 && b.home.id === 'C3' ? 0.28 : 0;
    b.mesh.position.y = b.baseY + lift + Math.sin(simTime * 2.1 + idx) * 0.015;
  });
  predator.syncFromServer(latestPredator, rawDt, simTime);
  if (latestPheromones) pheromones.syncFromServer(latestPheromones, rawDt);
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
    const ant = remoteColony.getAntById(selectedAntId);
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

  if (bootSplash && !bootSplash.classList.contains('is-hidden')) {
    bootSplash.classList.add('is-hidden');
    setTimeout(() => { bootSplash.remove(); }, 340);
  }

  // Update tightly glued bubbles & labels (~30 Hz desktop, ~20 Hz mobile)
  bubbleAccum += rawDt;
  if (bubbleAccum >= (isMobileDevice ? 0.048 : 0.032)) {
    bubbleAccum = 0;
    hud.updateProjectedLabels(camera, window.innerWidth, window.innerHeight, projectToScreen, remoteColony.ants, selectedAntId);
  }
}

requestAnimationFrame(animate);
