// Autonomous day-night cycle, Brazilian weather phases, ecology regeneration,
// and emergent everyday crises (tunnel collapses, seepage floods, wind leaf blockages, food mold).

import { EDGES, NODES, formatEdgeLabel, formatNodePrep } from './constants.js';

export const WEATHER_LABELS = {
  sun: 'Sol aberto',
  wind: 'Vento e folhas',
  rain: 'Chuva forte',
  heat: 'Calor seco'
};

export class WorldState {
  constructor(logEvent) {
    this.logEvent = logEvent;
    this.day = 1;
    this.hour = 15.2; // Start at gorgeous golden late-afternoon light!
    this.timeScale = 1;

    this.weather = 'sun';
    this.weatherTimer = 42;
    this.rainIntensity = 0;
    this.targetRain = 0;
    this.wind = 0.16;
    this.targetWind = 0.16;
    this.temperature = 27;

    // Colony ecological stocks
    this.foodStore = 48;
    this.fungusHealth = 76;
    this.worldFood = 95;
    this.worldSeeds = 92;
    this.honeydewLevel = 0.85;
    this.moldLevel = 0.08;
    this.middenCount = 2;

    // Hazards & everyday problems
    this.floodLevel = 0.1;
    this.puddleLevel = 0.36;
    this.entranceBlock = 0; // 0..1 leaf blocking S_MOUND_LIP
    this.collapses = {};    // edgeId -> severity 0..1
    this.alertCooldown = 14;
    this.foodRespawnTimer = 65;

    // Living mutable terrain state (modified logically by ants and weather!)
    this.chamberDebris = {};   // chamberId -> 0..1 loose fallen dirt clods inside chamber
    this.excavatedPiles = { S_MOUND_LIP: 0, S_EAST_LIP: 0, S_WEST_LIP: 0 }; // real clay clods dumped outside
    this.discardedLeaves = 0;  // dried leaves pushed aside outside Olheiro (0..5)
    this.pathWear = {};        // edgeId -> 0..1 packed footpath wear from ant traffic
    this.repairedEdges = {};   // edgeId -> day repaired (ants remember cleared tunnels)
    this.totalCleared = 0;     // total debris/clay loads removed by ants

    this.onTriggerPredator = null;
    this.onTriggerLostAnt = null;
    this.dawnLoggedDay = 1;
  }

  depositClay(exitId = 'S_MOUND_LIP') {
    const key = this.excavatedPiles[exitId] !== undefined ? exitId : 'S_MOUND_LIP';
    this.excavatedPiles[key] = Math.min(32, this.excavatedPiles[key] + 1);
    this.totalCleared += 1;
  }

  addChamberDebris(chId, amount = 0.68) {
    if (!chId) return;
    this.chamberDebris[chId] = Math.min(1, (this.chamberDebris[chId] || 0) + amount);
  }

  clearChamberDebris(chId, amount = 0.42) {
    const curr = this.chamberDebris[chId] || 0;
    const next = Math.max(0, curr - amount);
    if (next <= 0.05) {
      delete this.chamberDebris[chId];
      return true;
    }
    this.chamberDebris[chId] = next;
    return false;
  }

  getDirtyChambers() {
    return Object.entries(this.chamberDebris).filter(([, sev]) => sev > 0.08);
  }

  wearPath(edgeId, amount = 0.04) {
    if (!edgeId) return;
    this.pathWear[edgeId] = Math.min(1, (this.pathWear[edgeId] || 0) + amount);
  }

  getTotalExcavated() {
    return (this.excavatedPiles.S_MOUND_LIP || 0)
      + (this.excavatedPiles.S_EAST_LIP || 0)
      + (this.excavatedPiles.S_WEST_LIP || 0);
  }

  getLeveeProtection() {
    return Math.min(0.48, this.getTotalExcavated() * 0.035);
  }

  getTerrainSummary(includeDirty = true) {
    const parts = [];
    const ex = this.getTotalExcavated();
    if (ex > 0) parts.push(`Monte +${ex}`);
    const levee = this.getLeveeProtection();
    if (levee >= 0.03) parts.push(`Dique -${Math.round(levee * 100)}%`);
    if (includeDirty) {
      const dirty = this.getDirtyChambers().length;
      if (dirty > 0) parts.push(dirty === 1 ? '1 câmara c/ entulho' : `${dirty} câmaras c/ entulho`);
    }
    if (this.discardedLeaves > 0) parts.push(this.discardedLeaves === 1 ? '1 folha afastada' : `${this.discardedLeaves} folhas afastadas`);
    const worn = Object.values(this.pathWear).filter((v) => v > 0.35).length;
    if (worn > 0) parts.push(worn === 1 ? '1 trilha batida' : `${worn} trilhas batidas`);
    return parts.length ? parts.join(' · ') : (includeDirty ? 'Solo intacto' : '');
  }

  getWeatherLabel() {
    const isNight = this.hour >= 19 || this.hour < 5.5;
    const isDusk = this.hour >= 17.5 && this.hour < 19;
    if (this.weather === 'rain') return 'Chuva forte';
    if (this.weather === 'wind') return isNight ? 'Vento noturno' : isDusk ? 'Vento à tardinha' : 'Vento e folhas';
    if (this.weather === 'heat') return isNight ? 'Noite abafada' : isDusk ? 'Tarde quente' : 'Calor seco';
    return isNight ? 'Noite limpa' : isDusk ? 'Entardecer' : 'Sol aberto';
  }

  getFormattedClock() {
    const totalMin = Math.floor(this.hour * 60 + 1e-4);
    const hh = Math.floor(totalMin / 60) % 24;
    const mm = totalMin % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  getActiveAlerts() {
    const list = [];
    if (this.entranceBlock > 0.18) list.push({ type: 'block', text: 'Folha bloqueando o olheiro' });
    const colCount = Object.values(this.collapses).filter((v) => v > 0.12).length;
    if (colCount > 0) list.push({ type: 'collapse', text: colCount === 1 ? '1 túnel desabado' : `${colCount} túneis desabados` });
    const dirty = this.getDirtyChambers();
    if (dirty.length > 0) {
      list.push({ type: 'debris', text: dirty.length === 1 ? `Barro ${formatNodePrep(dirty[0][0], 'em')}` : `${dirty.length} câmaras p/ limpar` });
    }
    if (this.floodLevel > 0.45) list.push({ type: 'flood', text: 'Infiltração na drenagem' });
    if (this.moldLevel > 0.42) list.push({ type: 'mold', text: 'Bolor crescendo na fruta' });
    return list;
  }

  triggerRain() {
    this.weather = 'rain';
    this.weatherTimer = 34;
    this.targetRain = 1.0;
    this.targetWind = 0.65;
    this.logEvent('Nuvens fechadas: começou uma chuva forte no formigueiro.', 'weather');
  }

  triggerCollapse(edgeId = null) {
    const base = EDGES.filter((e) => e.collapsible && !(this.collapses[e.id] > 0.25));
    if (!base.length) return null;
    const unrepaired = base.filter((e) => this.repairedEdges[e.id] !== this.day);
    const pool = unrepaired.length > 0 && !edgeId ? unrepaired : base;
    const edge = edgeId ? base.find((e) => e.id === edgeId) : pool[Math.floor(Math.random() * pool.length)];
    if (!edge) return null;
    this.collapses[edge.id] = 0.92;
    delete this.repairedEdges[edge.id];

    // Physical mass consequence: loose landslide dirt spills into adjacent chamber floor(s)!
    const spilled = [];
    for (const nid of [edge.a, edge.b]) {
      if (NODES[nid]?.kind === 'chamber') {
        this.addChamberDebris(nid, 0.72);
        spilled.push(formatNodePrep(nid, 'em'));
      }
    }
    const spillMsg = spilled.length ? `; barro caiu ${spilled.join(' e ')}` : '';
    this.logEvent(`Desabamento (${formatEdgeLabel(edge)})${spillMsg}.`, 'collapse', { edgeId: edge.id });
    return edge;
  }

  triggerLeafBlock() {
    this.entranceBlock = 1.0;
    this.weather = 'wind';
    this.weatherTimer = Math.max(this.weatherTimer, 22);
    this.targetWind = 0.92;
    this.logEvent('Rajada de vento jogou uma folha seca bem na boca do olheiro.', 'block');
  }

  dropFreshFood() {
    this.worldFood = Math.min(100, this.worldFood + 65);
    this.worldSeeds = Math.min(100, this.worldSeeds + 45);
    this.moldLevel = Math.max(0, this.moldLevel - 0.35);
    this.logEvent('Um pedaço fresco de manga e sementes caíram na borda leste.', 'food');
  }

  update(dt) {
    // Advance clock (~2.8 real seconds per simulated minute)
    this.hour += dt * 0.24;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day += 1;
      this.logEvent(`Virou a noite — começou o Dia ${this.day} no quintal.`, 'day');
    }
    if (this.hour >= 6 && this.dawnLoggedDay < this.day) {
      this.dawnLoggedDay = this.day;
      this.logEvent(`Amanheceu no quintal (Dia ${this.day}).`, 'day');
    }

    // Autonomous weather transitions matching time of day
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const r = Math.random();
      const isDawn = this.hour >= 5 && this.hour < 8;
      if (this.weather === 'rain') {
        this.weather = r < 0.65 ? 'sun' : 'wind';
        this.weatherTimer = 40 + Math.random() * 24;
        this.targetRain = 0;
        this.targetWind = this.weather === 'wind' ? 0.68 : 0.16;
        this.logEvent('Chuva cessou.', 'weather');
      } else if (isDawn && r < 0.5) {
        this.weather = 'sun';
        this.weatherTimer = 34;
        this.targetRain = 0;
        this.targetWind = 0.12;
        this.puddleLevel = Math.min(1, this.puddleLevel + 0.18);
        this.fungusHealth = Math.min(100, this.fungusHealth + 8);
        this.logEvent('Orvalho da manhã refrescou a horta.', 'weather');
      } else if (r < 0.32) {
        this.triggerRain();
      } else if (r < 0.58) {
        this.weather = 'wind';
        this.weatherTimer = 28 + Math.random() * 20;
        this.targetRain = 0;
        this.targetWind = 0.78;
        this.logEvent('Vento forte no quintal.', 'weather');
      } else if (r < 0.78 && this.hour >= 10 && this.hour <= 17) {
        this.weather = 'heat';
        this.weatherTimer = 30 + Math.random() * 18;
        this.targetRain = 0;
        this.targetWind = 0.1;
        this.logEvent('Calor seco no solo.', 'weather');
      } else {
        this.weather = 'sun';
        this.weatherTimer = 36 + Math.random() * 24;
        this.targetRain = 0;
        this.targetWind = 0.16;
      }
    }

    this.rainIntensity += (this.targetRain - this.rainIntensity) * Math.min(1, dt * 0.45);
    this.wind += (this.targetWind - this.wind) * Math.min(1, dt * 0.6);

    const targetTemp =
      this.weather === 'heat' ? 34 : this.weather === 'rain' ? 20 : this.hour > 20 || this.hour < 6 ? 18 : 26;
    this.temperature += (targetTemp - this.temperature) * Math.min(1, dt * 0.2);

    // Puddle & Sump seepage physics (mitigated by ant-built excavated mound collars!)
    if (this.rainIntensity > 0.2) {
      const levee = this.getLeveeProtection();
      this.puddleLevel = Math.min(1, this.puddleLevel + dt * 0.045 * this.rainIntensity);
      this.floodLevel = Math.min(0.95, this.floodLevel + dt * 0.022 * this.rainIntensity * (1 - levee));
      if (this.floodLevel > 0.68 && Object.keys(this.collapses).length < 2 && Math.random() < dt * 0.032) {
        this.triggerCollapse();
      }
      if (this.floodLevel > 0.62 && Math.random() < dt * 0.05) {
        this.addChamberDebris('C5', 0.22);
      }
      // Rain softly erodes/darkens surface footpath wear
      for (const k of Object.keys(this.pathWear)) {
        this.pathWear[k] = Math.max(0, this.pathWear[k] - dt * 0.008 * this.rainIntensity);
      }
    } else {
      const evap = this.weather === 'heat' ? 0.016 : 0.008;
      this.puddleLevel = Math.max(0.08, this.puddleLevel - dt * evap);
      this.floodLevel = Math.max(0.02, this.floodLevel - dt * 0.012);
    }

    // Honeydew regenerates gently; mold grows if fruit lingers damp
    this.honeydewLevel = Math.min(1, this.honeydewLevel + dt * 0.012);
    if (this.worldFood > 25) {
      const dampBoost = 0.003 + this.rainIntensity * 0.009;
      this.moldLevel = Math.min(0.95, this.moldLevel + dt * dampBoost);
    }

    // Natural fungus metabolism
    const dryPenalty = this.weather === 'heat' ? 0.28 : 0.1;
    this.fungusHealth = Math.max(12, Math.min(100, this.fungusHealth - dt * dryPenalty));

    // Periodic autonomous fresh food falling onto the yard when depleted
    this.foodRespawnTimer -= dt;
    if (this.foodRespawnTimer <= 0 && (this.worldFood < 35 || this.worldSeeds < 35)) {
      this.dropFreshFood();
      this.foodRespawnTimer = 55 + Math.random() * 35;
    }

    // Coherent random world event scheduler (no nonsense events, never spawns ants!)
    this.alertCooldown -= dt;
    if (this.alertCooldown <= 0) {
      const candidates = [];
      if (this.wind > 0.35 && this.entranceBlock < 0.1) candidates.push('leaf');
      if ((this.floodLevel > 0.35 || this.rainIntensity > 0.25 || Math.random() < 0.16) && Object.keys(this.collapses).length < 2) {
        candidates.push('collapse');
      }
      if (this.hour >= 7 && this.hour <= 20 && this.onTriggerPredator) candidates.push('predator');
      if ((this.rainIntensity > 0.3 || this.wind > 0.45) && this.onTriggerLostAnt) candidates.push('lost');
      if (this.worldFood < 50) candidates.push('food');

      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick === 'leaf') this.triggerLeafBlock();
        else if (pick === 'collapse') this.triggerCollapse();
        else if (pick === 'predator') this.onTriggerPredator();
        else if (pick === 'lost') this.onTriggerLostAnt();
        else if (pick === 'food') this.dropFreshFood();
      }
      this.alertCooldown = 48 + Math.random() * 28;
    }
  }
}
