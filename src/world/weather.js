// Autonomous day-night cycle, Brazilian weather phases, ecology regeneration,
// and emergent everyday crises (tunnel collapses, seepage floods, wind leaf blockages, food mold).

import { EDGES, formatEdgeLabel } from './constants.js';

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

    this.onTriggerPredator = null;
    this.onTriggerLostAnt = null;
    this.dawnLoggedDay = 1;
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
    const hh = Math.floor(this.hour) % 24;
    const mm = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  getActiveAlerts() {
    const list = [];
    if (this.entranceBlock > 0.18) list.push({ type: 'block', text: 'Folha bloqueando o olheiro' });
    const colCount = Object.values(this.collapses).filter((v) => v > 0.12).length;
    if (colCount > 0) list.push({ type: 'collapse', text: colCount === 1 ? '1 túnel desabado' : `${colCount} túneis desabados` });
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
    const candidates = EDGES.filter((e) => e.collapsible && !(this.collapses[e.id] > 0.25));
    if (!candidates.length) return null;
    const edge = edgeId ? candidates.find((e) => e.id === edgeId) : candidates[Math.floor(Math.random() * candidates.length)];
    if (!edge) return null;
    this.collapses[edge.id] = 0.92;
    this.logEvent(`Desabamento no túnel ${formatEdgeLabel(edge)}.`, 'collapse', { edgeId: edge.id });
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

    // Puddle & Sump seepage physics
    if (this.rainIntensity > 0.2) {
      this.puddleLevel = Math.min(1, this.puddleLevel + dt * 0.045 * this.rainIntensity);
      this.floodLevel = Math.min(0.95, this.floodLevel + dt * 0.022 * this.rainIntensity);
      if (this.floodLevel > 0.68 && Math.random() < dt * 0.045) {
        this.triggerCollapse();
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
      if ((this.floodLevel > 0.28 || this.rainIntensity > 0.25 || Math.random() < 0.45) && Object.keys(this.collapses).length < 2) {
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
      this.alertCooldown = 34 + Math.random() * 24;
    }
  }
}
