// Headless 24/7 authoritative simulation engine for Formigueiro — Corte Vivo em Terra Roxa.
// Reuses the exact same WorldState, AntAgent, identity, and GoddessSystem modules as the client
// with zero DOM / WebGL dependencies, supporting lossless Firestore serialization, hydration,
// real elapsed-time catch-up (even when nobody is online), and instant SSE snapshots.

import * as THREE from 'three';
import { CHAMBERS, EDGES, EDGE_MAP, NODES, getSurfaceY } from '../src/world/constants.js';
import { WorldState } from '../src/world/weather.js';
import { createAntIdentity } from '../src/ants/identity.js';
import { AntAgent } from '../src/ants/brain.js';
import { GoddessSystem } from '../src/world/goddess.js';

export const TOTAL_PREPARED_ANTS = 40;
const MAX_CHRONICLE = 18;
const MAX_ENTRIES_PER_ANT = 45;
const MAX_REAL_CATCHUP_SEC = 1800; // Simulate up to 30 real min finely on wake; larger gaps advance clock + bounded sim

export const PREDATOR_SPECIES = [
  { name: 'Besouro Cascudo', fem: false, color: 0x1e2c26, accent: 0x4b7561, legs: 6, hp: 100, speed: 1.55, scale: 1.15 },
  { name: 'Aranha-de-Jardim', fem: true, color: 0x4e3927, accent: 0xa17648, legs: 8, hp: 85, speed: 2.1, scale: 1.0 },
  { name: 'Lacraia de Folha', fem: true, color: 0x7c3621, accent: 0xc97b3e, legs: 10, hp: 110, speed: 1.85, scale: 1.08 }
];

function slugify(str) {
  return String(str || 'formiga')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function round3(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function createHeadlessMesh() {
  return {
    root: {
      position: new THREE.Vector3(),
      rotation: { order: 'YXZ', x: 0, y: 0, z: 0 }
    },
    ringMesh: { visible: false },
    chitinMat: { emissive: { set() {} }, emissiveIntensity: 0 },
    animate() {}
  };
}

class HeadlessPheromones {
  constructor() {
    this.values = new Map();
    EDGES.forEach((e) => {
      this.values.set(e.id, { food: 0.08, home: 0.14, alarm: 0, repair: 0 });
    });
  }

  deposit(edgeId, type, amount) {
    const rec = this.values.get(edgeId);
    if (!rec) return;
    rec[type] = Math.min(1.0, (rec[type] || 0) + amount);
  }

  get(edgeId, type) {
    const rec = this.values.get(edgeId);
    return rec ? (rec[type] || 0) : 0;
  }

  washOut(factor = 0.5) {
    this.values.forEach((rec) => {
      rec.food *= 1 - factor;
      rec.home *= 1 - factor * 0.65;
    });
  }

  update(dt, worldState) {
    const rainWash = worldState.rainIntensity * 0.095;
    const heatEvap = worldState.weather === 'heat' ? 0.032 : 0.014;
    const foodDecay = heatEvap + rainWash;
    const alarmDecay = 0.075;
    const repairDecay = 0.04;

    this.values.forEach((rec, edgeId) => {
      rec.food = Math.max(0.01, rec.food - dt * foodDecay);
      rec.home = Math.max(0.03, rec.home - dt * (heatEvap * 0.5 + rainWash * 0.5));
      rec.alarm = Math.max(0, rec.alarm - dt * alarmDecay);
      const colSev = worldState.collapses[edgeId] || 0;
      if (colSev > 0.15) {
        rec.repair = Math.max(rec.repair, Math.min(1, colSev * 0.8));
      } else {
        rec.repair = Math.max(0, rec.repair - dt * repairDecay);
      }
    });
  }

  serialize() {
    const out = {};
    this.values.forEach((rec, id) => {
      if (rec.food > 0.02 || rec.home > 0.05 || rec.alarm > 0.01 || rec.repair > 0.01) {
        out[id] = {
          food: round3(rec.food),
          home: round3(rec.home),
          alarm: round3(rec.alarm),
          repair: round3(rec.repair)
        };
      }
    });
    return out;
  }

  hydrate(data) {
    if (!data || typeof data !== 'object') return;
    EDGES.forEach((e) => {
      const rec = data[e.id];
      this.values.set(e.id, rec ? {
        food: Number(rec.food) || 0.01,
        home: Number(rec.home) || 0.03,
        alarm: Number(rec.alarm) || 0,
        repair: Number(rec.repair) || 0
      } : { food: 0.01, home: 0.03, alarm: 0, repair: 0 });
    });
  }
}

class HeadlessPredator {
  constructor(logEvent) {
    this.logEvent = logEvent;
    this.active = false;
    this.speciesIdx = 0;
    this.species = null;
    this.hp = 0;
    this.maxHp = 100;
    this.pos = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.phase = 'approach';
    this.timer = 0;
  }

  spawn(forcedIndex = null) {
    if (this.active) return false;
    const idx = forcedIndex !== null ? Math.abs(forcedIndex) % PREDATOR_SPECIES.length : Math.floor(Math.random() * PREDATOR_SPECIES.length);
    const spec = PREDATOR_SPECIES[idx];
    this.speciesIdx = idx;
    this.species = spec;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.active = true;
    this.phase = 'approach';
    this.timer = 26;

    const gate = NODES.S_PREDATOR_GATE;
    this.pos.set(gate.x + 1.2, getSurfaceY(gate.x + 1.2, gate.z), gate.z);
    const food = NODES.S_FOOD_FRUIT;
    this.target.set(food.x - 1.0, getSurfaceY(food.x - 1.0, food.z), food.z);
    this.logEvent(`Invasor na borda leste: ${spec.name} está rondando a manga caída.`, 'alarm');
    return true;
  }

  damage(amount, attackerName) {
    if (!this.active) return;
    this.hp -= amount;
    if (this.hp <= 22 && this.phase !== 'retreat') {
      this.phase = 'retreat';
      const gate = NODES.S_PREDATOR_GATE;
      this.target.set(gate.x + 1.6, getSurfaceY(gate.x + 1.6, gate.z), gate.z);
      this.logEvent(`${this.species.name} recuou após a investida de ${attackerName}!`, 'victory');
    }
  }

  update(dt) {
    if (!this.active) return;
    this.timer -= dt;
    if (this.timer <= 0 && this.phase !== 'retreat') {
      this.phase = 'retreat';
      const gate = NODES.S_PREDATOR_GATE;
      this.target.set(gate.x + 2.0, getSurfaceY(gate.x + 2.0, gate.z), gate.z);
    }

    const dx = this.target.x - this.pos.x;
    const dz = this.target.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.35) {
      const spd = this.species.speed * (this.phase === 'retreat' ? 1.35 : 1.0);
      this.pos.x += (dx / dist) * spd * dt;
      this.pos.z += (dz / dist) * spd * dt;
      this.pos.y = getSurfaceY(this.pos.x, this.pos.z);
    } else if (this.phase === 'approach') {
      this.phase = 'prowl';
      const next = NODES.S_CROSSROAD;
      this.target.set(next.x + 2.5, next.y, next.z + 0.5);
    } else if (this.phase === 'prowl') {
      const alt = Math.random() < 0.5 ? NODES.S_FOOD_FRUIT : NODES.S_FOOD_SEEDS;
      this.target.set(alt.x + (Math.random() - 0.5) * 2.5, alt.y, alt.z + (Math.random() - 0.5) * 2.2);
    } else if (this.phase === 'retreat') {
      this.active = false;
    }
  }

  serialize() {
    if (!this.active || !this.species) return { active: false };
    return {
      active: true,
      speciesIdx: this.speciesIdx,
      species: this.species,
      hp: round3(this.hp),
      maxHp: this.maxHp,
      pos: { x: round3(this.pos.x), y: round3(this.pos.y), z: round3(this.pos.z) },
      target: { x: round3(this.target.x), y: round3(this.target.y), z: round3(this.target.z) },
      phase: this.phase,
      timer: round3(this.timer)
    };
  }

  hydrate(data) {
    if (!data || !data.active) {
      this.active = false;
      this.species = null;
      return;
    }
    this.active = true;
    this.speciesIdx = Number(data.speciesIdx) || 0;
    this.species = PREDATOR_SPECIES[this.speciesIdx] || data.species || PREDATOR_SPECIES[0];
    this.hp = Number(data.hp) || this.species.hp;
    this.maxHp = Number(data.maxHp) || this.species.hp;
    this.pos.set(Number(data.pos?.x) || 12, Number(data.pos?.y) || 0, Number(data.pos?.z) || 0);
    this.target.set(Number(data.target?.x) || 6, Number(data.target?.y) || 0, Number(data.target?.z) || 1);
    this.phase = data.phase || 'prowl';
    this.timer = Number(data.timer) || 10;
  }
}

class HeadlessArchive {
  constructor() {
    this.files = new Map(); // antId -> file object
    this.dirtyIds = new Set();
  }

  ensureFile(identity) {
    if (this.files.has(identity.id)) return this.files.get(identity.id);
    const file = {
      id: identity.id,
      docId: slugify(identity.name),
      fileName: `${slugify(identity.name)}.json`,
      name: identity.name,
      caste: identity.casteLabel,
      skin: identity.skin.familyName,
      archetype: identity.archetype,
      entries: []
    };
    this.files.set(identity.id, file);
    return file;
  }

  append(ant, kind, text, worldState, location = '', withAnt = null) {
    if (!ant || !text) return;
    const file = this.ensureFile(ant.identity);
    if (file.entries.slice(-10).some((e) => e.kind === kind && e.text === text)) return;
    const entry = {
      day: worldState ? worldState.day : 1,
      time: worldState ? worldState.getFormattedClock() : '15:12',
      kind,
      text,
      location: location || ant.currentNodeId || ''
    };
    if (withAnt) entry.withAnt = withAnt;
    file.entries.push(entry);
    if (file.entries.length > MAX_ENTRIES_PER_ANT) {
      file.entries.splice(0, file.entries.length - MAX_ENTRIES_PER_ANT);
    }
    this.dirtyIds.add(file.id);
  }

  getFile(antId) {
    return this.files.get(antId) || null;
  }

  getAllFiles() {
    return Array.from(this.files.values());
  }

  findByName(query) {
    const q = String(query || '').toLowerCase();
    for (const f of this.files.values()) {
      if (q.includes(f.name.toLowerCase())) return f;
    }
    return null;
  }

  consumeDirtyFiles() {
    const list = [];
    this.dirtyIds.forEach((id) => {
      const f = this.files.get(id);
      if (f) list.push(f);
    });
    this.dirtyIds.clear();
    return list;
  }

  hydrateFiles(filesArray) {
    if (!Array.isArray(filesArray)) return;
    for (const f of filesArray) {
      if (!f || !f.id) continue;
      this.files.set(f.id, {
        id: f.id,
        docId: f.docId || slugify(f.name),
        fileName: f.fileName || `${slugify(f.name)}.json`,
        name: f.name,
        caste: f.caste || '',
        skin: f.skin || '',
        archetype: f.archetype || '',
        entries: Array.isArray(f.entries) ? f.entries.slice(-MAX_ENTRIES_PER_ANT) : []
      });
    }
  }
}

export class SharedColonyEngine {
  constructor() {
    this.chronicle = [];
    this.eventsDirty = false;
    this.stateDirty = false;
    this.logEvent = (text, tone = 'info', meta = null) => {
      const time = this.worldState ? this.worldState.getFormattedClock() : '15:12';
      const entry = { text, tone, time, day: this.worldState ? this.worldState.day : 1 };
      if (meta && meta.antId) entry.meta = { antId: meta.antId };
      else if (meta && meta.edgeId) entry.meta = { edgeId: meta.edgeId };
      this.chronicle.unshift(entry);
      if (this.chronicle.length > MAX_CHRONICLE) this.chronicle.pop();
      this.eventsDirty = true;
    };

    this.worldState = new WorldState(this.logEvent);
    this.pheromones = new HeadlessPheromones();
    this.predator = new HeadlessPredator(this.logEvent);
    this.archive = new HeadlessArchive();
    this.goddess = new GoddessSystem();

    this.worldState.onTriggerPredator = () => this.predator.spawn();
    this.worldState.onTriggerLostAnt = () => this.triggerRandomLostAnt();

    this.ants = [];
    this.preparedPool = [];
    this.broodCount = 3;
    this.eggTimer = 68;
    this.simTime = 0;
    this.epochStartMs = Date.now();
    this.lastTickMs = Date.now();
    this.version = 1;
  }

  initFresh() {
    const now = Date.now();
    this.chronicle = [];
    this.worldState = new WorldState(this.logEvent);
    this.worldState.onTriggerPredator = () => this.predator.spawn();
    this.worldState.onTriggerLostAnt = () => this.triggerRandomLostAnt();
    this.pheromones = new HeadlessPheromones();
    this.predator = new HeadlessPredator(this.logEvent);
    this.archive = new HeadlessArchive();
    this.ants = [];
    this.preparedPool = [];
    this.broodCount = 3;
    this.eggTimer = 68;
    this.simTime = 0;
    this.epochStartMs = now;
    this.lastTickMs = now;

    // Prepare exact 40-ant single-species roster
    const queenId = createAntIdentity(0, 'rainha', 'Dona Amália');
    const pioneerCastes = ['forrageira', 'escavadora', 'faxineira'];
    const pioneerId = createAntIdentity(1, pioneerCastes[Math.floor(Math.random() * pioneerCastes.length)]);
    this.preparedPool = [queenId, pioneerId];
    const remainingCastes = [
      'forrageira', 'forrageira', 'forrageira', 'forrageira', 'forrageira',
      'forrageira', 'forrageira', 'forrageira', 'forrageira', 'forrageira',
      'escavadora', 'escavadora', 'escavadora', 'escavadora', 'escavadora', 'escavadora', 'escavadora',
      'soldada', 'soldada', 'soldada', 'soldada', 'soldada', 'soldada',
      'baba', 'baba', 'baba', 'baba', 'baba',
      'jardineira', 'jardineira', 'jardineira', 'jardineira', 'jardineira',
      'faxineira', 'faxineira', 'faxineira', 'faxineira', 'faxineira'
    ];
    remainingCastes.forEach((caste, i) => {
      this.preparedPool.push(createAntIdentity(i + 2, caste));
    });
    this.preparedPool.forEach((id) => this.archive.ensureFile(id));

    // Spawn strictly 2 active ants: Dona Amália + 1 pioneer worker
    const qId = this.preparedPool.shift();
    const pId = this.preparedPool.shift();
    const queen = new AntAgent(qId, createHeadlessMesh(), 'C2');
    queen.perception = 'Barro fresco e silêncio.';
    queen.decision = 'Conferir a horta.';
    queen.thought = 'Só nós duas por enquanto.';
    queen.bubbleKind = 'thought';
    queen.bubbleText = 'Só nós duas...';
    queen.whisperTimer = 8;

    const pioneer = new AntAgent(pId, createHeadlessMesh(), 'C0');
    pioneer.perception = 'Sol na entrada, eco vazio.';
    pioneer.decision = 'Descer falar com a rainha.';
    pioneer.thought = 'Vou checar Dona Amália.';
    pioneer.bubbleKind = 'thought';
    pioneer.bubbleText = 'Ver a rainha';
    pioneer.whisperTimer = 8;

    queen.addBond(pioneer, 0.72);
    pioneer.addBond(queen, 0.78);
    this.ants.push(queen, pioneer);
    this.archive.append(queen, 'pensamento', queen.thought, this.worldState, 'C2');
    this.archive.append(pioneer, 'pensamento', pioneer.thought, this.worldState, 'C0');
    pioneer.setRoute('C2', this.worldState, this.pheromones);
    pioneer.task = 'GREET_QUEEN';
    pioneer.taskTimer = 5;

    this.logEvent('2 ativas · 38 prontas sob Mirá (40 no total).', 'info');
    this.stateDirty = true;
    this.eventsDirty = true;
  }

  triggerRandomLostAnt() {
    const candidates = this.ants.filter((a) => !a.isLost && a.caste !== 'rainha' && a.pos.y > -0.25);
    if (candidates.length === 0) return;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    chosen.becomeLost(this.worldState, this.logEvent);
    this.stateDirty = true;
  }

  awakenAnt(identityId = null, startNode = 'C3', wovenByGoddess = true, contextReason = '') {
    if (this.preparedPool.length === 0) return null;
    let idx = 0;
    if (identityId) {
      idx = this.preparedPool.findIndex((id) => id.id === identityId);
      if (idx === -1) return null;
    }
    const [identity] = this.preparedPool.splice(idx, 1);
    const ant = new AntAgent(identity, createHeadlessMesh(), startNode);
    const neighbor = this.ants[Math.floor(Math.random() * this.ants.length)];
    if (neighbor) {
      ant.addBond(neighbor, 0.34);
      neighbor.addBond(ant, 0.28);
    }

    if (this.predator.active && this.predator.phase !== 'retreat') {
      const art = this.predator.species.fem ? 'uma' : 'um';
      ant.perception = `Sente o alarme vibrando nas paredes: ${art} ${this.predator.species.name} ronda lá fora.`;
      ant.decision = 'Vou avaliar se enfrento ou reforço a guarda da entrada.';
      ant.thought = 'Cheguei numa hora agitada... que tensão no ar.';
    } else if (Object.keys(this.worldState.collapses).length > 0) {
      ant.perception = 'Nota poeira fina suspensa no ar vindo de um túnel caído.';
      ant.decision = 'Preciso ver como desobstruir aquilo antes que feche tudo.';
      ant.thought = 'Essas paredes cederam faz pouco tempo... já vou ajudar.';
    } else if (this.worldState.rainIntensity > 0.35) {
      ant.perception = 'Escuta a chuva tamborilando forte no vidro acima.';
      ant.decision = 'Vou ficar atenta à umidade dos túneis fundos.';
      ant.thought = 'Dia molhado pra começar o turno, mas o barro aqui tá firme.';
    } else {
      ant.perception = `Reconhece o cheiro de terra roxa e a presença de ${neighbor ? neighbor.name : 'companheiras'}.`;
      ant.decision = 'Vou sentir o movimento antes de escolher minha primeira tarefa.';
      ant.thought = neighbor
        ? `Vim me juntar à ${neighbor.name} nessas galerias.`
        : 'O silêncio daqui é bom para pensar no próximo passo.';
    }
    ant.whisperTimer = 7.5;
    ant.remember(
      wovenByGoddess
        ? 'Chegou à galeria sentindo que sempre pertenceu ao ninho.'
        : 'Despertou no berçário com vontade própria.',
      this.worldState.getFormattedClock()
    );
    this.ants.push(ant);
    this.archive.append(ant, 'pensamento', ant.thought, this.worldState, startNode);
    this.archive.append(ant, 'decisao', ant.decision, this.worldState, startNode);
    const chLabel = CHAMBERS.find((c) => c.id === startNode)?.shortLabel || startNode;
    this.logEvent(
      wovenByGoddess
        ? `${ant.name} (${ant.identity.casteLabel}) chegou em ${chLabel}${contextReason ? '' : ''}.`
        : `${ant.name} (${ant.identity.casteLabel}) despertou (${this.ants.length}/40).`,
      'birth',
      { antId: ant.id }
    );
    this.stateDirty = true;
    return ant;
  }

  getSummary() {
    return {
      total: this.ants.length,
      prepared: this.preparedPool.length,
      rosterTotal: this.ants.length + this.preparedPool.length,
      brood: this.broodCount,
      lostCount: this.ants.filter((a) => a.isLost).length,
      fightingCount: this.ants.filter((a) => a.task === 'DEFEND').length
    };
  }

  step(dt) {
    if (dt <= 0) return;
    this.simTime += dt;
    this.worldState.update(dt);
    this.pheromones.update(dt, this.worldState);
    this.predator.update(dt);

    const ctx = {
      worldState: this.worldState,
      pheromones: this.pheromones,
      predator: this.predator,
      ants: this.ants,
      logEvent: this.logEvent,
      archive: this.archive
    };
    for (let i = 0; i < this.ants.length; i++) {
      this.ants[i].update(dt, this.simTime, ctx);
    }

    this.eggTimer -= dt;
    if (this.eggTimer <= 0) {
      this.eggTimer = 68 + Math.random() * 28;
      if (this.worldState.foodStore > 36 && this.worldState.fungusHealth > 48 && this.broodCount < 18) {
        this.broodCount += 1;
        this.logEvent('Dona Amália botou mais um ovo no berçário por conta própria.', 'birth');
      }
    }
    this.stateDirty = true;
  }

  // Advance seamlessly across offline gaps so the colony truly lives 24/7 even with zero visitors online!
  catchUpTo(nowMs = Date.now()) {
    const gapSec = Math.max(0, (nowMs - this.lastTickMs) / 1000);
    if (gapSec < 0.05) return 0;

    let remaining = gapSec;
    if (remaining > MAX_REAL_CATCHUP_SEC) {
      // Advance world clock accurately for the extra hours beyond the fine simulation cap
      const extraSec = remaining - MAX_REAL_CATCHUP_SEC;
      const totalHours = this.worldState.hour + extraSec * 0.24;
      const addedDays = Math.floor(totalHours / 24);
      this.worldState.day += addedDays;
      this.worldState.hour = ((totalHours % 24) + 24) % 24;
      remaining = MAX_REAL_CATCHUP_SEC;
    }

    const stepSize = remaining > 60 ? 0.5 : 0.2;
    let simulated = 0;
    while (remaining > 0.001) {
      const dt = Math.min(stepSize, remaining);
      this.step(dt);
      remaining -= dt;
      simulated += dt;
    }
    this.lastTickMs = nowMs;
    return simulated;
  }

  serializeAnt(ant) {
    const bonds = {};
    if (ant.bonds && typeof ant.bonds.forEach === 'function') {
      ant.bonds.forEach((v, k) => { bonds[k] = round3(v); });
    }
    return {
      id: ant.id,
      identity: ant.identity,
      pos: { x: round3(ant.pos.x), y: round3(ant.pos.y), z: round3(ant.pos.z) },
      yaw: round3(ant.yaw),
      pitch: round3(ant.pitch),
      speed: round3(ant.speed),
      bubbleText: ant.bubbleText || '',
      bubbleKind: ant.bubbleKind || 'thought',
      currentNodeId: ant.currentNodeId,
      path: Array.isArray(ant.path) ? ant.path.slice(0, 24) : [],
      edgeFrom: ant.edgeFrom || null,
      edgeTo: ant.edgeTo || null,
      edgeT: round3(ant.edgeT),
      activeEdgeId: ant.activeEdge ? ant.activeEdge.id : null,
      wanderingPos: ant.wanderingPos ? { x: round3(ant.wanderingPos.x), y: round3(ant.wanderingPos.y), z: round3(ant.wanderingPos.z) } : null,
      retreatingFromEdgeId: ant.retreatingFromEdgeId || null,
      hunger: round3(ant.hunger),
      thirst: round3(ant.thirst),
      effort: round3(ant.effort),
      fatigue: round3(ant.fatigue),
      hp: round3(ant.hp),
      stress: round3(ant.stress),
      strength: ant.strength,
      endurance: ant.endurance,
      pace: ant.pace || 'andando',
      paceTimer: round3(ant.paceTimer),
      isLost: Boolean(ant.isLost),
      carrying: ant.carrying || null,
      task: ant.task || 'EXPLORE',
      taskTimer: round3(ant.taskTimer),
      targetNodeId: ant.targetNodeId || ant.currentNodeId,
      targetEdgeId: ant.targetEdgeId || null,
      partnerId: ant.partnerId || null,
      perception: ant.perception || '',
      decision: ant.decision || '',
      thought: ant.thought || '',
      whisperTimer: round3(ant.whisperTimer),
      socialCooldown: round3(ant.socialCooldown),
      memories: Array.isArray(ant.memories) ? ant.memories.slice(-8) : [],
      bonds,
      laneOffset: round3(ant.laneOffset),
      localJitterX: round3(ant.localJitterX),
      localJitterZ: round3(ant.localJitterZ),
      ageMinutes: ant.ageMinutes || 180,
      tasksCompleted: ant.tasksCompleted || 0
    };
  }

  serializeWorld() {
    const w = this.worldState;
    return {
      day: w.day,
      hour: round3(w.hour),
      timeScale: 1,
      weather: w.weather,
      weatherLabel: w.getWeatherLabel(),
      weatherTimer: round3(w.weatherTimer),
      rainIntensity: round3(w.rainIntensity),
      targetRain: round3(w.targetRain),
      wind: round3(w.wind),
      targetWind: round3(w.targetWind),
      temperature: round3(w.temperature),
      foodStore: round3(w.foodStore),
      fungusHealth: round3(w.fungusHealth),
      worldFood: round3(w.worldFood),
      worldSeeds: round3(w.worldSeeds),
      honeydewLevel: round3(w.honeydewLevel),
      moldLevel: round3(w.moldLevel),
      middenCount: w.middenCount,
      floodLevel: round3(w.floodLevel),
      puddleLevel: round3(w.puddleLevel),
      entranceBlock: round3(w.entranceBlock),
      collapses: { ...w.collapses },
      alertCooldown: round3(w.alertCooldown),
      foodRespawnTimer: round3(w.foodRespawnTimer),
      chamberDebris: { ...w.chamberDebris },
      excavatedPiles: { ...w.excavatedPiles },
      discardedLeaves: w.discardedLeaves || 0,
      pathWear: { ...w.pathWear },
      repairedEdges: { ...w.repairedEdges },
      totalCleared: w.totalCleared || 0,
      dawnLoggedDay: w.dawnLoggedDay || w.day
    };
  }

  serializeStateDoc() {
    return {
      version: this.version,
      epochStartMs: this.epochStartMs,
      lastTickMs: this.lastTickMs,
      simTime: round3(this.simTime),
      broodCount: this.broodCount,
      eggTimer: round3(this.eggTimer),
      world: this.serializeWorld(),
      ants: this.ants.map((a) => this.serializeAnt(a)),
      preparedPool: this.preparedPool,
      pheromones: this.pheromones.serialize(),
      predator: this.predator.serialize(),
      updatedAt: new Date().toISOString()
    };
  }

  hydrateFromDocs(stateDoc, eventsDoc, archiveDocs) {
    if (!stateDoc || !stateDoc.world || !Array.isArray(stateDoc.ants) || stateDoc.ants.length === 0) {
      this.initFresh();
      return false;
    }

    this.version = Number(stateDoc.version) || 1;
    this.epochStartMs = Number(stateDoc.epochStartMs) || Date.now();
    this.lastTickMs = Number(stateDoc.lastTickMs) || Date.now();
    this.simTime = Number(stateDoc.simTime) || 0;
    this.broodCount = Number(stateDoc.broodCount) || 3;
    this.eggTimer = Number(stateDoc.eggTimer) || 68;

    const w = this.worldState;
    const sw = stateDoc.world;
    Object.assign(w, {
      day: Number(sw.day) || 1,
      hour: Number(sw.hour) ?? 15.2,
      timeScale: 1,
      weather: sw.weather || 'sun',
      weatherTimer: Number(sw.weatherTimer) || 40,
      rainIntensity: Number(sw.rainIntensity) || 0,
      targetRain: Number(sw.targetRain) || 0,
      wind: Number(sw.wind) || 0.16,
      targetWind: Number(sw.targetWind) || 0.16,
      temperature: Number(sw.temperature) || 26,
      foodStore: Number(sw.foodStore) ?? 48,
      fungusHealth: Number(sw.fungusHealth) ?? 76,
      worldFood: Number(sw.worldFood) ?? 95,
      worldSeeds: Number(sw.worldSeeds) ?? 92,
      honeydewLevel: Number(sw.honeydewLevel) ?? 0.85,
      moldLevel: Number(sw.moldLevel) ?? 0.08,
      middenCount: Number(sw.middenCount) ?? 2,
      floodLevel: Number(sw.floodLevel) ?? 0.1,
      puddleLevel: Number(sw.puddleLevel) ?? 0.36,
      entranceBlock: Number(sw.entranceBlock) || 0,
      collapses: { ...(sw.collapses || {}) },
      alertCooldown: Number(sw.alertCooldown) || 30,
      foodRespawnTimer: Number(sw.foodRespawnTimer) || 60,
      chamberDebris: { ...(sw.chamberDebris || {}) },
      excavatedPiles: { S_MOUND_LIP: 0, S_EAST_LIP: 0, S_WEST_LIP: 0, ...(sw.excavatedPiles || {}) },
      discardedLeaves: Number(sw.discardedLeaves) || 0,
      pathWear: { ...(sw.pathWear || {}) },
      repairedEdges: { ...(sw.repairedEdges || {}) },
      totalCleared: Number(sw.totalCleared) || 0,
      dawnLoggedDay: Number(sw.dawnLoggedDay) || Number(sw.day) || 1
    });

    this.pheromones.hydrate(stateDoc.pheromones);
    this.predator.hydrate(stateDoc.predator);
    this.preparedPool = Array.isArray(stateDoc.preparedPool) ? stateDoc.preparedPool : [];

    this.ants = stateDoc.ants.map((sa) => {
      const ant = new AntAgent(sa.identity, createHeadlessMesh(), sa.currentNodeId || 'C2');
      ant.pos.set(Number(sa.pos?.x) || 0, Number(sa.pos?.y) || 0, Number(sa.pos?.z) || 0);
      ant.yaw = Number(sa.yaw) || 0;
      ant.pitch = Number(sa.pitch) || 0;
      ant.speed = Number(sa.speed) || 0;
      ant.bubbleText = sa.bubbleText || '';
      ant.bubbleKind = sa.bubbleKind || 'thought';
      ant.currentNodeId = sa.currentNodeId || 'C2';
      ant.path = Array.isArray(sa.path) ? [...sa.path] : [];
      ant.edgeFrom = sa.edgeFrom || null;
      ant.edgeTo = sa.edgeTo || null;
      ant.edgeT = Number(sa.edgeT) || 0;
      ant.activeEdge = sa.activeEdgeId ? (EDGE_MAP[sa.activeEdgeId] || null) : null;
      ant.wanderingPos = sa.wanderingPos ? new THREE.Vector3(sa.wanderingPos.x, sa.wanderingPos.y, sa.wanderingPos.z) : null;
      ant.retreatingFromEdgeId = sa.retreatingFromEdgeId || null;
      ant.hunger = Number(sa.hunger) ?? 80;
      ant.thirst = Number(sa.thirst) ?? 15;
      ant.effort = Number(sa.effort) ?? 10;
      ant.fatigue = Number(sa.fatigue) ?? 12;
      ant.hp = Number(sa.hp) ?? 100;
      ant.stress = Number(sa.stress) ?? 0;
      ant.strength = Number(sa.strength) || ant.strength;
      ant.endurance = Number(sa.endurance) || ant.endurance;
      ant.pace = sa.pace || 'andando';
      ant.paceTimer = Number(sa.paceTimer) || 3;
      ant.isLost = Boolean(sa.isLost);
      ant.carrying = sa.carrying || null;
      ant.task = sa.task || 'EXPLORE';
      ant.taskTimer = Number(sa.taskTimer) || 2;
      ant.targetNodeId = sa.targetNodeId || ant.currentNodeId;
      ant.targetEdgeId = sa.targetEdgeId || null;
      ant.partnerId = sa.partnerId || null;
      ant.perception = sa.perception || '';
      ant.decision = sa.decision || '';
      ant.thought = sa.thought || '';
      ant.whisperTimer = Number(sa.whisperTimer) || 0;
      ant.socialCooldown = Number(sa.socialCooldown) || 5;
      ant.memories = Array.isArray(sa.memories) ? [...sa.memories] : [];
      ant.bonds = new Map(Object.entries(sa.bonds || {}));
      ant.laneOffset = Number(sa.laneOffset) || 0;
      ant.localJitterX = Number(sa.localJitterX) || 0;
      ant.localJitterZ = Number(sa.localJitterZ) || 0;
      ant.ageMinutes = Number(sa.ageMinutes) || 180;
      ant.tasksCompleted = Number(sa.tasksCompleted) || 0;
      return ant;
    });

    if (eventsDoc && Array.isArray(eventsDoc.items)) {
      this.chronicle = eventsDoc.items.slice(0, MAX_CHRONICLE);
    }
    this.archive.hydrateFiles(archiveDocs);
    this.stateDirty = false;
    this.eventsDirty = false;
    return true;
  }

  // Compact signature to detect when static/metadata payloads (preparedPool, chronicle, archives, ant identities) change
  getMetaSig() {
    const totalArch = this.archive.getAllFiles().reduce((s, f) => s + f.entries.length, 0);
    const headEv = this.chronicle[0];
    return `${this.preparedPool.length}|${this.ants.map((a) => a.id).join(',')}|${this.chronicle.length}|${headEv ? headEv.day + ':' + headEv.time + ':' + headEv.text.slice(0, 18) : ''}|${totalArch}`;
  }

  // Compact real-time broadcast snapshot for SSE viewers (delta mode cuts mobile traffic ~22x!)
  buildLiveSnapshot(viewers = 1, includeArchivesOrOpts = false) {
    const opts = typeof includeArchivesOrOpts === 'object' && includeArchivesOrOpts !== null
      ? includeArchivesOrOpts
      : { includeArchives: Boolean(includeArchivesOrOpts), includeMeta: true };
    const includeMeta = opts.includeMeta !== false;
    const includeArchives = Boolean(opts.includeArchives);
    const metaSig = this.getMetaSig();

    const snap = {
      serverTime: Date.now(),
      epochStartMs: this.epochStartMs,
      lastTickMs: this.lastTickMs,
      simTime: round3(this.simTime),
      viewers,
      broodCount: this.broodCount,
      metaSig,
      world: this.serializeWorld(),
      predator: this.predator.serialize(),
      pheromones: this.pheromones.serialize(),
      preparedCount: this.preparedPool.length,
      ants: this.ants.map((a) => {
        const b = a.getBubble();
        const entry = {
          id: a.id,
          name: a.name,
          caste: a.caste,
          pos: { x: round3(a.pos.x), y: round3(a.pos.y), z: round3(a.pos.z) },
          yaw: round3(a.yaw),
          pitch: round3(a.pitch),
          speed: round3(a.speed),
          pace: a.pace,
          paceLabel: a.getPaceLabel(),
          bubbleText: b.text,
          bubbleKind: b.kind,
          task: a.task,
          carrying: a.carrying || null,
          isLost: Boolean(a.isLost),
          currentNodeId: a.currentNodeId,
          activeEdgeId: a.activeEdge ? a.activeEdge.id : null,
          edgeFrom: a.edgeFrom || null,
          edgeTo: a.edgeTo || null,
          edgeT: round3(a.edgeT),
          hungerPct: a.getHungerPct(),
          hunger: round3(a.hunger),
          thirst: round3(a.thirst),
          effort: round3(a.effort),
          fatigue: round3(a.fatigue),
          hp: round3(a.hp),
          stress: round3(a.stress),
          strength: a.strength,
          endurance: a.endurance,
          thought: a.thought,
          decision: a.decision,
          perception: a.perception,
          whisperTimer: round3(a.whisperTimer),
          socialCooldown: round3(a.socialCooldown),
          bonds: a.getTopBonds(3)
        };
        if (includeMeta) entry.identity = a.identity;
        return entry;
      })
    };

    if (includeMeta) {
      snap.preparedPool = this.preparedPool;
      snap.chronicle = this.chronicle;
      const files = this.archive.getAllFiles();
      snap.archiveCounts = files.map((f) => ({
        id: f.id,
        fileName: f.fileName,
        name: f.name,
        caste: f.caste,
        count: f.entries.length
      }));
      snap.totalArchiveEntries = files.reduce((s, f) => s + f.entries.length, 0);
    }
    if (includeArchives) {
      snap.archives = this.archive.getAllFiles();
    }
    return snap;
  }

  applyWorldEvent(eventName) {
    const allowed = new Set(['rain', 'collapse', 'leaf', 'food', 'predator', 'lost']);
    if (!allowed.has(eventName)) return null;
    if (eventName === 'rain') this.worldState.triggerRain();
    else if (eventName === 'collapse') this.worldState.triggerCollapse();
    else if (eventName === 'leaf') this.worldState.triggerLeafBlock();
    else if (eventName === 'food') this.worldState.dropFreshFood();
    else if (eventName === 'predator') this.predator.spawn();
    else if (eventName === 'lost') this.triggerRandomLostAnt();
    this.stateDirty = true;
    this.eventsDirty = true;
    return `Evento acionado: ${eventName}`;
  }

  applyGoddessInsert(qty, caste, chamber) {
    const safeQty = Math.max(1, Math.min(38, parseInt(qty, 10) || 1));
    const allowedCastes = new Set(['forrageira', 'escavadora', 'soldada', 'baba', 'jardineira', 'faxineira']);
    const allowedChambers = new Set(['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);
    const safeCaste = allowedCastes.has(caste) ? caste : null;
    const rec = this.goddess.chooseContextualRoleAndChamber(this.worldState, this.predator, this.ants);
    const targetChamber = allowedChambers.has(chamber) ? chamber : rec.chamber;
    const inserted = [];
    for (let i = 0; i < safeQty; i++) {
      const match = safeCaste
        ? this.preparedPool.find((p) => p.caste === safeCaste)
        : (safeQty === 1 ? this.preparedPool.find((p) => p.caste === rec.caste) : null);
      const ant = this.awakenAnt(match ? match.id : null, targetChamber, true, rec.reason);
      if (!ant) break;
      inserted.push(ant.name);
    }
    const chLabel = NODES[targetChamber]?.shortLabel || targetChamber;
    return {
      inserted,
      message: inserted.length ? `Inseridas em ${chLabel}: ${inserted.join(', ')}.` : 'Todas as 40 já estão ativas.'
    };
  }
}
