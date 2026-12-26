// Autonomous day-night cycle, Brazilian weather phases, ecology regeneration,
// and emergent everyday crises (tunnel collapses, seepage floods, wind leaf blockages, food mold).

import { EDGES } from './constants.js';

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
    if (this.weather === 'rain') return 'Chuva forte';
    if (this.weather === 'wind') return isNight ? 'Vento noturno' : 'Vento e folhas';
    if (this.weather === 'heat') return isNight ? 'Noite abafada' : 'Calor seco';
    return isNight ? 'Noite limpa' : 'Sol aberto';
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
    if (colCount > 0) list.push({ type: 'collapse', text: `${colCount} túnel(eis) desabado(s)` });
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
    this.logEvent(`Desabamento de terra no túnel ${edge.a}–${edge.b}. Escavadoras acionadas.`, 'collapse', { edgeId: edge.id });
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

    // Autonomous weather transitions
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const r = Math.random();
      if (this.weather === 'rain') {
        this.weather = r < 0.65 ? 'sun' : 'wind';
        this.weatherTimer = 38 + Math.random() * 25;
        this.logEvent('A chuva passou e o barro começa a secar devagar.', 'weather');
      } else if (r < 0.34) {
        this.triggerRain();
      } else if (r < 0.6) {
        this.weather = 'wind';
        this.weatherTimer = 28 + Math.random() * 20;
        this.targetRain = 0;
        this.targetWind = 0.78;
        if (Math.random() < 0.65 && this.entranceBlock < 0.1) {
          this.triggerLeafBlock();
        }
      } else if (r < 0.8) {
        this.weather = 'heat';
        this.weatherTimer = 30 + Math.random() * 18;
        this.targetRain = 0;
        this.targetWind = 0.1;
        this.logEvent('Calor seco no solo: o jardim de fungos perde umidade rápido.', 'weather');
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

    // Periodic autonomous fresh food falling onto the yard
    this.foodRespawnTimer -= dt;
    if (this.foodRespawnTimer <= 0 && (this.worldFood < 25 || this.worldSeeds < 25)) {
      this.dropFreshFood();
      this.foodRespawnTimer = 60 + Math.random() * 40;
    }

    // Autonomous everyday problem scheduler (keeps the world alive organically!)
    this.alertCooldown -= dt;
    if (this.alertCooldown <= 0) {
      const roll = Math.random();
      if (roll < 0.3 && this.onTriggerPredator) {
        this.onTriggerPredator();
      } else if (roll < 0.56) {
        this.triggerCollapse();
      } else if (roll < 0.78 && this.entranceBlock < 0.1) {
        this.triggerLeafBlock();
      } else if (this.onTriggerLostAnt) {
        this.onTriggerLostAnt();
      }
      this.alertCooldown = 36 + Math.random() * 28;
    }
  }
}
