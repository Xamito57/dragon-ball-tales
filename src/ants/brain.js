// Individual autonomous ant consciousness & brain:
// - Never asks what to do; continuously perceives weather, soil, brood, risks & nestmates
// - Forms self-initiated intentions (`decision`), inner awareness (`perception`), and first-person thoughts
// - Real ant-to-ant encounters trigger organic Portuguese dialogue logged to the colony chronicle
// - Dynamic A* pathfinding across curved 3D tunnels and continuous surface terrain.

import * as THREE from 'three';
import {
  NODES,
  ADJACENCY,
  EDGE_MAP,
  evalTunnelFloorPose,
  formatEdgeLabel,
  formatNodePrep,
  getChamberFloorY,
  getExactCavityZ,
  getSurfaceY
} from '../world/constants.js';
import { CASTE_META } from './identity.js';

export const TASK_LABELS = {
  ROYAL: 'Avaliando o ninho e os ovos',
  FORAGE: 'Buscando alimento por conta própria',
  CARRY_FOOD: 'Levando alimento à despensa',
  TEND_FUNGUS: 'Cuidando da horta de fungos',
  NURSE_BROOD: 'Aquecendo os ovos',
  EVACUATE_BROOD: 'Evacuando ovos da umidade',
  EXCAVATE: 'Desobstruindo túnel desabado',
  CLEAR_DEBRIS: 'Limpando barro caído no piso',
  CLEAR_BLOCK: 'Puxando folha do olheiro',
  CLEAN_WASTE: 'Removendo resíduo para o lixão',
  DEFEND: 'Confrontando invasor',
  RESCUE: 'Procurando companheira perdida',
  LOST: 'Recalculando o próprio rastro',
  TROPHALLAXIS: 'Dividindo néctar',
  DRINK: 'Bebendo orvalho',
  REST: 'Repousando em silêncio',
  EXPLORE: 'Explorando por curiosidade',
  GREET_QUEEN: 'Conversando com a companheira'
};

function findPath(startId, goalId, worldState, pheromones, ant) {
  if (startId === goalId) return [startId];
  const open = [startId];
  const cameFrom = {};
  const gScore = { [startId]: 0 };
  const fScore = { [startId]: distNode(startId, goalId) };

  const inOpen = new Set(open);
  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if ((fScore[open[i]] ?? Infinity) < (fScore[open[bestIdx]] ?? Infinity)) {
        bestIdx = i;
      }
    }
    const curr = open.splice(bestIdx, 1)[0];
    inOpen.delete(curr);

    if (curr === goalId) {
      const path = [curr];
      let k = curr;
      while (cameFrom[k]) {
        k = cameFrom[k];
        path.unshift(k);
      }
      return path;
    }

    const neighbors = ADJACENCY[curr] || [];
    for (const { to, edge } of neighbors) {
      const na = NODES[curr];
      const nb = NODES[to];
      let cost = Math.hypot(nb.x - na.x, nb.y - na.y, nb.z - na.z);

      const collapse = worldState.collapses[edge.id] || 0;
      if (collapse > 0.15 && !(ant.task === 'EXCAVATE' && ant.targetEdgeId === edge.id)) {
        cost += 220 * collapse;
      }

      if ((edge.a === 'S_MOUND_LIP' || edge.b === 'S_MOUND_LIP') && worldState.entranceBlock > 0.25) {
        if (ant.task !== 'CLEAR_BLOCK') cost += 18;
      }

      if (edge.floodProne && worldState.floodLevel > 0.52) {
        cost += 12 * worldState.floodLevel;
      }

      const alarm = pheromones.get(edge.id, 'alarm');
      if (alarm > 0.15 && ant.task !== 'DEFEND') {
        cost += (1.3 - ant.identity.personality.coragem) * 9 * alarm;
      }

      const wear = worldState.pathWear?.[edge.id] || 0;
      if (wear > 0.05) {
        cost *= 1 - wear * 0.15;
      }

      const tentative = (gScore[curr] ?? Infinity) + cost;
      if (tentative < (gScore[to] ?? Infinity)) {
        cameFrom[to] = curr;
        gScore[to] = tentative;
        fScore[to] = tentative + distNode(to, goalId);
        if (!inOpen.has(to)) {
          open.push(to);
          inOpen.add(to);
        }
      }
    }
  }
  return [startId];
}

function distNode(a, b) {
  const na = NODES[a];
  const nb = NODES[b];
  if (!na || !nb) return 99;
  return Math.hypot(na.x - nb.x, na.y - nb.y, na.z - nb.z);
}

export class AntAgent {
  constructor(identity, mesh, startNodeId) {
    this.identity = identity;
    this.id = identity.id;
    this.name = identity.name;
    this.caste = identity.caste;
    this.mesh = mesh;

    const start = NODES[startNodeId] || NODES.C0;
    this.pos = new THREE.Vector3(
      start.x + (Math.random() - 0.5) * 0.7,
      start.walkY,
      start.z + (Math.random() - 0.5) * 0.28
    );
    this.yaw = Math.random() * Math.PI * 2;
    this.pitch = 0;
    this.speed = 0;
    this.bubbleText = '';
    this.bubbleKind = 'thought'; // 'speech' | 'thought'

    // Navigation
    this.currentNodeId = startNodeId;
    this.path = [];
    this.edgeFrom = null;
    this.edgeTo = null;
    this.edgeT = 0;
    this.activeEdge = null;
    this.wanderingPos = null;

    // Individual physiological & conscious state
    this.hunger = 72 + Math.random() * 24;   // internal satiety (100 = full); getHungerPct() = fome (0..100)
    this.thirst = 12 + Math.random() * 20;   // sede (0 = hidratada, 100 = muita sede)
    this.effort = 8;                         // nível de esforço atual (0..100)
    this.fatigue = 8 + Math.random() * 20;   // cansaço acumulado (0..100)
    this.hp = 92 + Math.random() * 8;
    this.stress = Math.random() * 14;
    this.strength = identity.physical ? identity.physical.forca : 65;
    this.endurance = identity.physical ? identity.physical.resistencia : 1.0;
    this.pace = 'andando'; // 'devagar' | 'andando' | 'correndo'
    this.paceTimer = 3 + Math.random() * 4;
    this.isLost = false;
    this.carrying = null;
    this.task = this.caste === 'rainha' ? 'ROYAL' : 'EXPLORE';
    this.taskTimer = 2.0 + Math.random() * 2.5;
    this.targetNodeId = startNodeId;
    this.targetEdgeId = null;
    this.partnerId = null;

    // Subjective awareness fields (compact!)
    this.perception = 'Barro fresco, ar calmo.';
    this.decision = 'Sentir o ambiente.';
    this.thought = 'Que silêncio bom...';
    this.whisperTimer = 0;
    this.socialCooldown = 8;

    this.memories = [];
    this.bonds = new Map();
    this.infraredMode = false;

    this.laneOffset = (Math.random() - 0.5) * 0.24;
    this.localJitterX = (Math.random() - 0.5) * 0.55;
    this.localJitterZ = (Math.random() - 0.5) * 0.2;
    this.ageMinutes = 180 + Math.floor(Math.random() * 600);
    this.tasksCompleted = 0;

    this.mesh.root.position.copy(this.pos);
    this.mesh.root.rotation.order = 'YXZ';
    this.mesh.root.rotation.y = this.yaw;
  }

  getHungerPct() {
    return Math.round(Math.max(0, Math.min(100, 100 - this.hunger)));
  }

  getPaceLabel() {
    if (this.speed < 0.26) return 'Parada';
    if (this.pace === 'correndo') return 'Correndo';
    if (this.pace === 'devagar') return 'Devagar';
    return 'Andando';
  }

  decidePace(worldState) {
    const p = this.identity.personality;
    // Urgent situations push ants to run unless physically exhausted!
    if (this.fatigue > 78 || this.hp < 45) {
      this.pace = 'devagar';
    } else if (this.task === 'DEFEND' || this.task === 'EVACUATE_BROOD' || this.task === 'RESCUE') {
      this.pace = this.fatigue < 86 ? 'correndo' : 'andando';
    } else if (this.task === 'REST' || this.task === 'ROYAL' || this.task === 'NURSE_BROOD') {
      this.pace = 'devagar';
    } else {
      const energy = 100 - this.fatigue;
      const runUrge = (energy / 100) * 0.55 + p.diligencia * 0.25 + p.coragem * 0.15 + (worldState.rainIntensity > 0.35 ? 0.18 : 0);
      if (this.carrying && this.strength < 58) {
        this.pace = Math.random() < 0.5 ? 'devagar' : 'andando';
      } else if (runUrge > 0.84 && Math.random() < 0.42) {
        this.pace = 'correndo';
      } else if (energy < 42 || Math.random() < 0.24) {
        this.pace = 'devagar';
      } else {
        this.pace = 'andando';
      }
    }
    this.paceTimer = 4 + Math.random() * 5;
  }

  getBubble() {
    if (this.bubbleText) return { text: this.bubbleText, kind: this.bubbleKind };
    if (this.isLost) return { text: 'Sem trilha...', kind: 'thought' };
    if (this.task === 'DEFEND') return { text: 'Pra trás!', kind: 'speech' };
    if (this.task === 'RESCUE') return { text: 'Cadê ela?', kind: 'thought' };
    if (this.task === 'TROPHALLAXIS') return { text: 'Toma néctar', kind: 'speech' };
    if (this.task === 'GREET_QUEEN') return { text: 'Tudo firme?', kind: 'speech' };
    if (this.task === 'EVACUATE_BROOD') return { text: 'Água subindo!', kind: 'thought' };
    if (this.thirst > 68 && this.task !== 'DRINK') return { text: 'Muita sede', kind: 'thought' };
    if (this.getHungerPct() > 70 && this.task !== 'CARRY_FOOD') return { text: 'Muita fome', kind: 'thought' };
    if (this.fatigue > 78 && this.task !== 'REST') return { text: 'Exausta...', kind: 'thought' };
    if (this.task === 'EXCAVATE') return { text: this.carrying === 'clay' ? 'Barro fora' : 'Barro solto', kind: 'thought' };
    if (this.task === 'CLEAR_DEBRIS') return { text: this.carrying === 'debris' ? 'Entulho fora' : 'Limpar piso', kind: 'thought' };
    if (this.task === 'CLEAR_BLOCK') return { text: 'Puxa folha', kind: 'thought' };
    if (this.task === 'CLEAN_WASTE') return { text: 'Pro lixão', kind: 'thought' };
    if (this.task === 'CARRY_FOOD') return { text: 'Pesado...', kind: 'thought' };
    if (this.task === 'FORAGE') return { text: 'Buscar comida', kind: 'thought' };
    if (this.task === 'TEND_FUNGUS') return { text: 'Horta úmida', kind: 'thought' };
    if (this.task === 'NURSE_BROOD') return { text: 'Ovos firmes', kind: 'thought' };
    if (this.task === 'DRINK') return { text: 'Que sede', kind: 'thought' };
    if (this.task === 'REST') return { text: 'Descansar...', kind: 'thought' };
    if (this.task === 'ROYAL') return { text: 'Tudo calmo', kind: 'thought' };
    return { text: 'Olha ali', kind: 'thought' };
  }

  remember(text, clockStr) {
    this.memories.unshift({ text, time: clockStr });
    if (this.memories.length > 6) this.memories.pop();
  }

  addBond(other, delta = 0.12) {
    if (!other || other.id === this.id) return;
    const prev = this.bonds.get(other.id) || { name: other.name, score: 0 };
    prev.score = Math.min(1, prev.score + delta);
    this.bonds.set(other.id, prev);
  }

  getTopBonds(limit = 3) {
    return Array.from(this.bonds.entries())
      .map(([id, v]) => ({ id, name: v.name, score: v.score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  getMoodLabel() {
    if (this.isLost) return 'Reflexiva e sem trilha';
    if (this.task === 'DEFEND') return 'Determinada';
    if (this.stress > 65) return 'Inquieta';
    if (this.fatigue > 72) return 'Exausta';
    if (this.thirst > 68) return 'Com sede';
    if (this.hunger < 30) return 'Com fome';
    if (this.hp < 55) return 'Ferida';
    return this.identity.personality.sociabilidade > 0.65 ? 'Acolhedora' : 'Autônoma';
  }

  setRoute(goalId, worldState, pheromones) {
    this.retreatingFromEdgeId = null;
    this.targetNodeId = goalId;
    this.path = findPath(this.currentNodeId, goalId, worldState, pheromones, this);
    if (this.path.length > 1) {
      this.edgeFrom = this.path[0];
      this.edgeTo = this.path[1];
      this.activeEdge = EDGE_MAP[`${this.edgeFrom}__${this.edgeTo}`];
      this.edgeT = 0;
    } else {
      this.activeEdge = null;
    }
  }

  // Sensory appraisal of the world around this specific ant
  senseEnvironment(worldState, predator, ants) {
    const isSmallColony = ants.length <= 4;
    if (predator.active && predator.phase !== 'retreat') {
      const art = predator.species.fem ? 'uma' : 'um';
      return `Percebe vibrações pesadas: há ${art} ${predator.species.name} rondando a superfície.`;
    }
    if (worldState.rainIntensity > 0.35) {
      return 'Ouve gotas batendo no vidro e sente a terra ficando úmida e fria.';
    }
    if (worldState.floodLevel > 0.5) {
      return 'Sente o cheiro forte de água subindo na drenagem lá embaixo.';
    }
    if (Object.keys(worldState.collapses).length > 0) {
      return 'Percebe poeira solta de um túnel desabado no eco das paredes.';
    }
    if (worldState.entranceBlock > 0.2) {
      return 'A corrente de ar do olheiro parou — tem algo tapando a entrada.';
    }
    const dirty = worldState.getDirtyChambers ? worldState.getDirtyChambers() : [];
    if (dirty.length > 0) {
      return `Nota barro solto caído ${formatNodePrep(dirty[0][0], 'em')} — precisa limpar o piso.`;
    }
    if (worldState.weather === 'heat') {
      return 'Nota o solo quente e ressecado; a horta precisa de umidade.';
    }
    if (worldState.getTotalExcavated && worldState.getTotalExcavated() >= 3) {
      return `Percebe o monte mais alto lá fora com os ${worldState.getTotalExcavated()} torrões que tiramos.`;
    }
    if (worldState.repairedEdges && Object.keys(worldState.repairedEdges).length > 0 && Math.random() < 0.35) {
      return 'Sente o piso recém-limpo onde reabrimos a passagem.';
    }
    if (worldState.discardedLeaves > 0 && this.pos.y > -0.2) {
      return 'Vê a folha seca empurrada pro lado do olheiro.';
    }
    if (worldState.hour > 19 || worldState.hour < 5) {
      return isSmallColony
        ? `Noite quieta no formigueiro; apenas ${ants.length} consciências acesas.`
        : 'Escuridão calma no quintal; lá dentro a argila guarda o calor da tarde.';
    }
    return isSmallColony
      ? `Sente o tamanho imenso dessas galerias ainda vazias para apenas ${ants.length} formigas.`
      : 'Sente o vai e vem constante das irmãs e o aroma fresco do fungo.';
  }

  // Autonomous self-reflection & choice (no external command!)
  deliberateNextChoice(ctx) {
    const { worldState, pheromones, predator, ants, logEvent } = ctx;
    const p = this.identity.personality;
    const clock = worldState.getFormattedClock();
    const isSmallColony = ants.length <= 4;

    this.perception = this.senseEnvironment(worldState, predator, ants);

    // Active Foundress Queen: moves freely between royal chamber, nursery, fungus, and entrance when small!
    if (this.caste === 'rainha') {
      if (isSmallColony) {
        const choices = worldState.floodLevel > 0.52
          ? ['C0', 'C1']
          : worldState.fungusHealth < 62
            ? ['C2', 'C3']
            : ['C4', 'C3', 'C2', 'C0'];
        const nextRoom = choices[Math.floor(Math.random() * choices.length)];
        this.task = nextRoom === 'C3' ? 'NURSE_BROOD' : nextRoom === 'C2' ? 'TEND_FUNGUS' : 'ROYAL';
        this.setRoute(nextRoom, worldState, pheromones);
        this.taskTimer = 6 + Math.random() * 5;
        this.decision = nextRoom === 'C3'
          ? 'Decidi checar pessoalmente se os ovos estão quentinhos.'
          : nextRoom === 'C2'
            ? 'Quero inspecionar o fungo antes de voltar à câmara funda.'
            : nextRoom === 'C0'
              ? 'Vou sentir o ar da entrada com minhas próprias antenas.'
              : 'Prefiro descansar um instante na câmara das raízes.';
        this.thought = worldState.rainIntensity > 0.4
          ? 'Chovendo lá fora... melhor ficar de olho na umidade das nossas galerias.'
          : nextRoom === 'C3'
            ? 'Poucos ovos ainda, mas cada um vai dar vida a este lugar.'
            : 'Não preciso ficar parada esperando. Quero conhecer cada canto que nos resta.';
        this.whisperTimer = 6.5;
        if (ctx.archive && Math.random() < 0.35) {
          ctx.archive.append(this, 'pensamento', this.thought, worldState, this.currentNodeId);
          ctx.archive.append(this, 'decisao', this.decision, worldState, this.currentNodeId);
        }
        return;
      }
      this.task = 'ROYAL';
      this.setRoute('C4', worldState, pheromones);
      this.taskTimer = 7 + Math.random() * 5;
      this.decision = 'Mantendo o ritmo da postura enquanto a colônia sustenta as câmaras.';
      this.thought = 'Escuto o movimento crescer. O cheiro das operárias me tranquiliza.';
      if (ctx.archive && Math.random() < 0.25) {
        ctx.archive.append(this, 'pensamento', this.thought, worldState, this.currentNodeId);
      }
      return;
    }

    const recordMind = () => {
      if (ctx.archive) {
        ctx.archive.append(this, 'pensamento', this.thought, worldState, this.currentNodeId);
        ctx.archive.append(this, 'decisao', this.decision, worldState, this.currentNodeId);
      }
    };

    // Physiological self-care
    if (this.fatigue > 78 || this.hp < 44) {
      this.task = 'REST';
      const restHome = isSmallColony ? 'C3' : this.caste === 'baba' ? 'C3' : 'C7';
      this.setRoute(restHome, worldState, pheromones);
      this.taskTimer = 6.5 + Math.random() * 4.5;
      this.decision = 'Resolvi parar por vontade própria antes de esgotar minhas forças.';
      this.thought = this.hp < 50
        ? 'Machuquei a pata... vou me recolher até melhorar.'
        : 'Meu corpo pediu descanso. Vou encostar na argila quentinha um pouco.';
      this.whisperTimer = 5.5;
      recordMind();
      return;
    }

    if (this.hunger < 34 && !this.carrying) {
      this.task = 'TROPHALLAXIS';
      this.setRoute(worldState.foodStore > 3 ? 'C1' : 'S_FOOD_FRUIT', worldState, pheromones);
      this.taskTimer = 5;
      this.decision = worldState.foodStore > 3
        ? 'Vou comer algo na despensa para manter o foco.'
        : 'A despensa está baixa; decidi subir atrás de fruta.';
      this.thought = 'Estou com fome de verdade. Ninguém trabalha bem de estômago vazio.';
      this.whisperTimer = 5;
      recordMind();
      return;
    }

    if (this.thirst > 72 && !this.carrying) {
      this.task = 'DRINK';
      this.setRoute('S_DEW_POOL', worldState, pheromones);
      this.taskTimer = 5;
      this.decision = 'Estou com muita sede; subindo até a poça de orvalho.';
      this.thought = 'Preciso beber água agora antes que falte fôlego.';
      this.whisperTimer = 5;
      recordMind();
      return;
    }

    // Crisis 1: Predator (bold ants confront; cautious ants hide or warn companion)
    if (predator.active && predator.phase !== 'retreat') {
      const f = predator.species.fem;
      const brave = (this.caste === 'soldada' ? 0.85 : 0.25) + p.coragem * 0.65;
      if (brave > 0.58 && this.hp > 45) {
        this.task = 'DEFEND';
        this.setRoute('S_FOOD_FRUIT', worldState, pheromones);
        this.taskTimer = 8;
        this.decision = `Escolhi encarar ${f ? 'a' : 'o'} ${predator.species.name} agora antes que ${f ? 'ela' : 'ele'} encontre o olheiro.`;
        this.thought = `Medo eu tenho, mas não vou deixar ${f ? 'essa' : 'esse'} ${predator.species.name} chegar perto da Dona Amália.`;
        this.whisperTimer = 7;
        recordMind();
        if (ctx.archive) ctx.archive.append(this, 'fala', 'Pra trás!', worldState, this.currentNodeId);
        return;
      }
      this.task = 'REST';
      this.setRoute('C4', worldState, pheromones);
      this.decision = 'Julguei arriscado demais enfrentar sozinha; vou avisar lá embaixo.';
      this.thought = `${f ? 'Aquela' : 'Aquele'} ${predator.species.name} é grande demais pra mim agora. Vou recuar.`;
      this.whisperTimer = 6;
      recordMind();
      return;
    }

    // Crisis 2: Flood rising
    if (worldState.floodLevel > 0.52) {
      this.task = 'EVACUATE_BROOD';
      if (this.carrying === 'egg') {
        this.setRoute('C0', worldState, pheromones);
        this.decision = 'Levando este ovo para a parte mais alta e seca.';
      } else {
        this.setRoute('C3', worldState, pheromones);
        this.decision = 'Senti a infiltração cedo e decidi proteger os ovos antes que piore.';
      }
      this.thought = 'A água tá subindo sem pedir licença. Vou agir logo.';
      this.whisperTimer = 6;
      this.taskTimer = 6;
      recordMind();
      return;
    }

    // Urgent biological survival: if critically hungry or thirsty while hauling non-egg cargo, drop cargo & care for self
    if (this.carrying && this.carrying !== 'egg' && (this.hunger < 22 || this.thirst > 84)) {
      this.carrying = null;
      this.bubbleKind = 'thought';
      this.bubbleText = this.thirst > 84 ? 'Muita sede' : 'Muita fome';
      this.whisperTimer = 4;
      if (this.thirst > 84) {
        this.task = 'DRINK';
        this.setRoute('S_DEW_POOL', worldState, pheromones);
      } else {
        this.task = 'TROPHALLAXIS';
        this.setRoute(worldState.foodStore > 3 ? 'C1' : 'S_FOOD_FRUIT', worldState, pheromones);
      }
      return;
    }

    // Finish carried item BEFORE accepting new excavation/leaf jobs (prevents carrying clay forever!)
    if (this.carrying === 'food' || this.carrying === 'seed' || this.carrying === 'honeydew') {
      this.task = 'CARRY_FOOD';
      this.setRoute('C1', worldState, pheromones);
      this.decision = 'Guardando o que conquistei na despensa seca.';
      this.thought = 'Consegui carregar isso até aqui. Dá um orgulho danado.';
      return;
    }
    if (this.carrying === 'clay') {
      this.task = 'EXCAVATE';
      const dump = worldState.entranceBlock > 0.2 ? 'S_EAST_LIP' : 'S_MOUND_LIP';
      this.setRoute(dump, worldState, pheromones);
      this.decision = 'Levando a terra solta para fora do formigueiro.';
      this.thought = 'Cada grão que sai abre espaço pra vivermos melhor.';
      return;
    }
    if (this.carrying === 'debris') {
      this.task = 'CLEAR_DEBRIS';
      const dump = worldState.entranceBlock > 0.2 ? 'S_EAST_LIP' : 'S_MOUND_LIP';
      this.setRoute(dump, worldState, pheromones);
      this.decision = 'Levando o entulho do piso para reforçar o monte lá fora.';
      this.thought = 'Limpando lá dentro e levantando proteção lá fora.';
      return;
    }
    if (this.carrying === 'waste') {
      this.task = 'CLEAN_WASTE';
      this.setRoute('S_MIDDEN', worldState, pheromones);
      this.decision = 'Afastando o bolor da despensa para manter o ninho limpo.';
      this.thought = 'Lugar de lixo é longe de onde dormimos.';
      return;
    }
    if (this.carrying === 'water') {
      this.task = 'TEND_FUNGUS';
      this.setRoute('C2', worldState, pheromones);
      this.decision = 'Hidratando a horta com a gota que trouxe da poça.';
      this.thought = 'Se o fungo ficar forte, a colônia inteira aguenta qualquer estiagem.';
      return;
    }

    // Crisis 3: Tunnel collapse (only when hands are free!)
    const collapsedEdges = Object.entries(worldState.collapses).filter(([, sev]) => sev > 0.12);
    if (collapsedEdges.length > 0 && !this.carrying && (isSmallColony || this.caste === 'escavadora' || p.diligencia > 0.52 || Math.random() < 0.35)) {
      const [edgeId] = collapsedEdges[Math.floor(Math.random() * collapsedEdges.length)];
      const edge = EDGE_MAP[edgeId];
      if (edge) {
        this.task = 'EXCAVATE';
        this.targetEdgeId = edgeId;
        this.setRoute(edge.a, worldState, pheromones);
        this.decision = 'Decidi desobstruir o túnel caído agora para não ficarmos ilhadas.';
        this.thought = 'Se ninguém mexer nesse barro ele só piora. Vou puxar eu mesma.';
        this.whisperTimer = 6;
        this.taskTimer = 7;
        recordMind();
        return;
      }
    }

    // Crisis 3b: Heavy cave-in debris inside chambers takes priority; light silt waits behind the blocked Olheiro
    const dirtyChambers = worldState.getDirtyChambers
      ? [...worldState.getDirtyChambers()].sort((a, b) => b[1] - a[1])
      : [];
    const canSweep = !this.carrying && (isSmallColony || this.caste === 'faxineira' || this.caste === 'escavadora' || Math.random() < 0.4);
    if (dirtyChambers.length > 0 && dirtyChambers[0][1] > 0.55 && canSweep) {
      const [chId] = dirtyChambers[0];
      this.task = 'CLEAR_DEBRIS';
      this.setRoute(chId, worldState, pheromones);
      this.decision = `Vou até ${formatNodePrep(chId, 'a')} tirar o barro que caiu lá dentro.`;
      this.thought = 'Esse entulho não pode ficar no chão. Vou levar pra fora.';
      this.whisperTimer = 5.5;
      this.taskTimer = 6;
      recordMind();
      return;
    }

    // Crisis 4: Blocked entrance leaf (preempts light silt so airflow & main exit stay open)
    if (worldState.entranceBlock > 0.18 && !this.carrying && (isSmallColony || this.caste === 'escavadora' || p.diligencia > 0.5)) {
      this.task = 'CLEAR_BLOCK';
      this.setRoute('S_MOUND_LIP', worldState, pheromones);
      this.decision = 'Vou subir e arrastar aquela folha seca da entrada.';
      this.thought = 'O ar abafou aqui dentro. Quero ver a luz lá fora de novo.';
      this.whisperTimer = 6;
      this.taskTimer = 6;
      recordMind();
      return;
    }

    // Crisis 4b: Light residual silt inside chambers once entrances are clear
    if (dirtyChambers.length > 0 && canSweep) {
      const [chId] = dirtyChambers[0];
      this.task = 'CLEAR_DEBRIS';
      this.setRoute(chId, worldState, pheromones);
      this.decision = `Vou até ${formatNodePrep(chId, 'a')} varrer o resto de barro do piso.`;
      this.thought = 'Falta pouco pra deixar essa câmara limpa de novo.';
      this.whisperTimer = 5.0;
      this.taskTimer = 6;
      recordMind();
      return;
    }

    // Crisis 5: Lost companion
    const lostFriend = ants.find((a) => a.isLost && a.id !== this.id);
    if (lostFriend) {
      this.task = 'RESCUE';
      this.partnerId = lostFriend.id;
      this.setRoute(lostFriend.currentNodeId || 'S_CROSSROAD', worldState, pheromones);
      this.decision = `Percebi que ${lostFriend.name} sumiu da trilha; vou procurá-la agora.`;
      this.thought = worldState.rainIntensity > 0.25
        ? `Não gosto de ver ${lostFriend.name} sozinha lá fora na chuva.`
        : `Não gosto de ver ${lostFriend.name} sem trilha lá fora na superfície.`;
      this.whisperTimer = 6.5;
      this.taskTimer = 7;
      recordMind();
      return;
    }

    // Free-will utility scoring modulated by personality, weather, physiology, and colony reality
    const scores = {
      FORAGE: (isSmallColony ? 0.95 : this.caste === 'forrageira' ? 1.0 : 0.35) + (1 - worldState.foodStore / 110) * 0.65 + p.curiosidade * 0.35,
      TEND_FUNGUS: (isSmallColony ? 0.65 : this.caste === 'jardineira' ? 1.0 : 0.22) + (1 - worldState.fungusHealth / 95) * 0.8 + p.diligencia * 0.2,
      NURSE_BROOD: (isSmallColony ? 0.55 : this.caste === 'baba' ? 1.0 : 0.18) + p.sociabilidade * 0.4,
      CLEAN_WASTE: (this.caste === 'faxineira' ? 0.8 : 0.22) + worldState.moldLevel * 0.9,
      DRINK: (worldState.weather === 'heat' ? 0.55 : 0.16) + (this.thirst / 100) * 1.15 + (this.thirst > 58 ? 0.48 : 0),
      EXPLORE: (isSmallColony ? 0.62 : 0.3) + p.curiosidade * 0.7,
      GREET_QUEEN: (isSmallColony ? 0.58 : 0.22) + p.sociabilidade * 0.42
    };

    if (this.thirst > 60) {
      scores.FORAGE *= 0.7;
      scores.EXPLORE *= 0.6;
    }
    if (this.fatigue > 62) {
      scores.FORAGE *= 0.75;
      scores.EXPLORE *= 0.55;
    }

    if (worldState.rainIntensity > 0.55) {
      scores.FORAGE *= 0.45 + p.coragem * 0.4;
      scores.EXPLORE *= 0.4;
    }

    const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const pool = entries.slice(0, 3);
    const total = pool.reduce((s, [, v]) => s + Math.max(0.05, v), 0);
    let roll = Math.random() * total;
    let picked = pool[0][0];
    for (const [k, v] of pool) {
      roll -= Math.max(0.05, v);
      if (roll <= 0) {
        picked = k;
        break;
      }
    }

    if ((picked === 'FORAGE' || picked === 'EXPLORE') && worldState.rainIntensity > 0.45 && p.curiosidade > 0.5 && Math.random() < 0.28) {
      this.becomeLost(worldState, logEvent);
      return;
    }

    this.task = picked;
    this.taskTimer = 5 + Math.random() * 6;
    this.whisperTimer = isSmallColony ? 6.2 : 0;

    if (picked === 'FORAGE') {
      const target = Math.random() < 0.46 ? 'S_FOOD_FRUIT' : Math.random() < 0.74 ? 'S_APHIDS' : 'S_FOOD_SEEDS';
      this.setRoute(target, worldState, pheromones);
      this.decision = target === 'S_APHIDS'
        ? 'Resolvi subir no broto ver se os pulgões já têm melado.'
        : target === 'S_FOOD_SEEDS'
          ? 'Decidi vasculhar as sementes caídas perto do vaso.'
          : 'Vou buscar um pedaço daquela manga antes que o sol mude.';
      this.thought = isSmallColony
        ? 'Enquanto formos só duas, cada pedacinho que eu trouxer vale ouro.'
        : 'Senti o cheiro doce da manga lá de baixo — não vou deixar passar.';
    } else if (picked === 'TEND_FUNGUS') {
      if (worldState.weather === 'heat' || worldState.fungusHealth < 62) {
        this.setRoute('S_DEW_POOL', worldState, pheromones);
        this.decision = 'Resolvi buscar uma gota de água na poça para o fungo.';
        this.thought = 'O fungo tá meio opaco... aposto que um pouco de orvalho reanima.';
      } else {
        this.setRoute('C2', worldState, pheromones);
        this.decision = 'Vou mexer e arejar a horta de fungos.';
        this.thought = 'Gosto do frescor úmido ali debaixo da pedra.';
      }
    } else if (picked === 'NURSE_BROOD') {
      this.setRoute('C3', worldState, pheromones);
      this.decision = 'Quero conferir os ovos e aquecer o berçário um pouco.';
      this.thought = 'Fico tranquila só quando cheiro de perto e vejo os ovos intactos.';
    } else if (picked === 'CLEAN_WASTE') {
      const from = worldState.moldLevel > 0.32 ? 'S_FOOD_FRUIT' : 'C6';
      this.setRoute(from, worldState, pheromones);
      this.decision = from === 'S_FOOD_FRUIT'
        ? 'Vi o bolor começando na fruta; vou arrancar agora.'
        : 'Vou esvaziar os restos da câmara lateral.';
      this.thought = 'A limpeza mantém a gente viva aqui embaixo.';
    } else if (picked === 'DRINK') {
      this.setRoute('S_DEW_POOL', worldState, pheromones);
      this.decision = 'Bateu sede — indo beber direto na poça de orvalho.';
      this.thought = 'Nada como água fria nas antenas nesse calor.';
    } else if (picked === 'GREET_QUEEN') {
      const queen = ants.find((a) => a.caste === 'rainha');
      const goal = queen ? queen.currentNodeId : 'C4';
      this.setRoute(goal, worldState, pheromones);
      this.decision = 'Senti vontade de ver como a Dona Amália está.';
      this.thought = isSmallColony
        ? 'Quando a gente é só duas, trocar uma antena muda o dia inteiro.'
        : 'Vou lá embaixo sentir a presença da rainha.';
    } else {
      const spots = ['S_PATROL_N', 'S_TERRACOTTA', 'S_CROSSROAD', 'S_PREDATOR_GATE'];
      const spot = spots[Math.floor(Math.random() * spots.length)];
      this.setRoute(spot, worldState, pheromones);
      this.decision = 'Decidi explorar além da trilha só para entender o terreno.';
      this.thought = 'Não quero viver presa no escuro; quero conhecer este quintal.';
    }

    if (isSmallColony || Math.random() < 0.25) {
      this.remember(`Decidiu: ${this.decision}`, clock);
    }
    if (ctx.archive) {
      ctx.archive.append(this, 'pensamento', this.thought, worldState, this.currentNodeId);
      ctx.archive.append(this, 'decisao', this.decision, worldState, this.currentNodeId);
    }
  }

  becomeLost(worldState, logEvent) {
    if (this.caste === 'rainha' || this.isLost) return;
    this.isLost = true;
    this.task = 'LOST';
    this.activeEdge = null;
    this.path = [];
    this.stress = Math.min(100, this.stress + 28);
    this.perception = 'Sem cheiro claro de trilha no chão.';
    this.decision = 'Vou girar em espiral curta até reconhecer alguma pedra ou cheiro familiar.';
    this.thought = worldState.rainIntensity > 0.3
      ? 'A chuva apagou o caminho... vou me orientar pelo vento e pelas pedras.'
      : 'Acabei indo longe demais por curiosidade. Calma, já acho o rumo.';
    this.whisperTimer = 9;
    this.remember('Perdeu o rastro e passou a se orientar sozinha.', worldState.getFormattedClock());
    logEvent(`${this.name} se afastou da trilha e tenta reencontrar o olheiro por conta própria.`, 'lost', { antId: this.id });
  }

  converseWith(other, worldState, ants, logEvent, archive = null) {
    if (this.socialCooldown > 0 || other.socialCooldown > 0) return;
    this.socialCooldown = 22 + Math.random() * 14;
    other.socialCooldown = 22 + Math.random() * 14;
    this.addBond(other, 0.08);
    other.addBond(this, 0.08);

    const isSmall = ants.length <= 4;
    let lineA = '';
    let lineB = '';
    if (worldState.rainIntensity > 0.35) {
      lineA = `${other.name}, o cheiro da chuva tá forte lá em cima.`;
      lineB = `Senti também, ${this.name}. Vou reforçar a guarda dos ovos.`;
    } else if (Object.keys(worldState.collapses).length > 0) {
      lineA = `O barro cedeu ali no túnel, ${other.name}.`;
      lineB = `Já percebi. Vou puxar uma parte quando passar lá.`;
    } else if (worldState.foodStore < 28) {
      lineA = `Nossa despensa tá baixando devagar, ${other.name}.`;
      lineB = `Vou subir na manga fresca assim que respirar.`;
    } else if (isSmall) {
      const pairs = [
        [`Estranho um formigueiro tão grande só pra nós duas, ${other.name}.`, `Pelo menos temos espaço pra construir do nosso jeito, ${this.name}.`],
        [`O fungo parece firme hoje, ${other.name}.`, `Ótimo. Isso me dá sossego pra cuidar dos ovos.`],
        [`Ouvi o vento batendo no vaso lá em cima.`, `Eu vou lá conferir mais tarde, não se preocupa.`]
      ];
      [lineA, lineB] = pairs[Math.floor(Math.random() * pairs.length)];
    } else {
      lineA = `Bom ver você firme por aqui, ${other.name}.`;
      lineB = `Seguimos no ritmo, ${this.name}!`;
    }

    this.thought = lineA;
    other.thought = lineB;
    this.bubbleKind = 'speech';
    other.bubbleKind = 'speech';
    this.bubbleText = worldState.rainIntensity > 0.35
      ? 'Chuva forte!'
      : Object.keys(worldState.collapses).length > 0
        ? 'Túnel caiu!'
        : worldState.foodStore < 28
          ? 'Pouca comida'
          : 'Tudo firme?';
    other.bubbleText = worldState.rainIntensity > 0.35
      ? 'Senti também'
      : Object.keys(worldState.collapses).length > 0
        ? 'Já vou lá'
        : 'Tudo certo';
    this.whisperTimer = 5.5;
    other.whisperTimer = 5.0;
    const clock = worldState.getFormattedClock();
    this.remember(`Falou com ${other.name}: “${this.bubbleText}”`, clock);
    other.remember(`Respondeu a ${this.name}: “${other.bubbleText}”`, clock);
    if (archive) {
      archive.append(this, 'fala', lineA, worldState, this.currentNodeId, other.name);
      archive.append(other, 'fala', lineB, worldState, other.currentNodeId, this.name);
    }
    if (isSmall || Math.random() < 0.25) {
      logEvent(`${this.name} → ${other.name}: “${this.bubbleText}”`, 'info', { antId: this.id });
    }
  }

  update(dt, time, ctx) {
    const { worldState, pheromones, predator, ants, logEvent } = ctx;
    const meta = CASTE_META[this.caste] || CASTE_META.forrageira;
    const p = this.identity.personality;

    this.ageMinutes += dt * 0.15;
    if (this.whisperTimer > 0) this.whisperTimer = Math.max(0, this.whisperTimer - dt);
    if (this.socialCooldown > 0) this.socialCooldown = Math.max(0, this.socialCooldown - dt);
    this.senseTimer = (this.senseTimer ?? 2.0) - dt;
    if (this.senseTimer <= 0) {
      this.senseTimer = 3.5;
      this.perception = this.senseEnvironment(worldState, predator, ants);
    }

    if (this.caste !== 'rainha') {
      this.paceTimer -= dt;
      if (this.paceTimer <= 0) this.decidePace(worldState);

      const loadFactor = this.carrying ? (1.28 - this.strength / 260) : 0;
      const paceEffort = this.pace === 'correndo' ? 38 : this.pace === 'devagar' ? 8 : 18;
      const slopeEffort = this.pitch > 0.2 ? 26 * this.pitch : 0;
      const combatEffort = this.task === 'DEFEND' ? 42 : 0;
      const targetEffort = this.task === 'REST'
        ? 4
        : Math.min(100, Math.max(4, paceEffort + loadFactor * 36 + slopeEffort + combatEffort));
      this.effort += (targetEffort - this.effort) * Math.min(1, dt * 1.4);

      const heatThirst = worldState.weather === 'heat' ? 0.48 : worldState.rainIntensity > 0.3 ? 0.06 : 0.2;
      this.thirst = Math.max(0, Math.min(100, this.thirst + dt * (heatThirst + this.effort * 0.006)));
      this.hunger = Math.max(0, Math.min(100, this.hunger - dt * (0.19 + this.effort * 0.005)));

      const fatigueRate = this.task === 'REST'
        ? -2.8
        : ((this.effort / 45) / this.endurance) * (1.2 - p.diligencia * 0.28);
      this.fatigue = Math.max(0, Math.min(100, this.fatigue + dt * fatigueRate));
      this.stress = Math.max(0, Math.min(100, this.stress - dt * (this.task === 'REST' ? 3.5 : 0.7)));
      if (this.task === 'REST') this.hp = Math.min(100, this.hp + dt * 3.8);
    } else {
      this.effort = 12;
      this.thirst = Math.max(0, Math.min(100, this.thirst + dt * 0.14));
      this.hunger = Math.max(0, Math.min(100, this.hunger - dt * 0.16));
      // Queen sips moisture from the fungus/damp walls & colony nectar stores so she never pins starved at 100%
      if (this.thirst > 58 && worldState.fungusHealth > 20) {
        this.thirst = Math.max(12, this.thirst - 38);
      }
      if (this.hunger < 42 && worldState.foodStore > 4) {
        this.hunger = Math.min(92, this.hunger + 36);
        worldState.foodStore = Math.max(0, worldState.foodStore - 0.8);
      }
      this.fatigue = Math.max(8, this.fatigue - dt * 0.4);
      this.stress = Math.max(0, this.stress - dt * 1.2);
      if (this.hunger > 45 && this.thirst < 65) {
        this.hp = Math.min(100, this.hp + dt * 0.6);
      }
    }

    // Autonomous spiral navigation when lost
    if (this.isLost) {
      if (!this.wanderingPos || this.pos.distanceTo(this.wanderingPos) < 0.4) {
        const angle = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * 2.4;
        const nx = Math.max(-13, Math.min(13, this.pos.x + Math.cos(angle) * r));
        const nz = Math.max(-7, Math.min(3.4, this.pos.z + Math.sin(angle) * r));
        this.wanderingPos = new THREE.Vector3(nx, getSurfaceY(nx, nz) + 0.04, nz);
      }
      const dx = this.wanderingPos.x - this.pos.x;
      const dz = this.wanderingPos.z - this.pos.z;
      const d = Math.hypot(dx, dz) + 1e-4;
      const spd = 1.15;
      this.pos.x += (dx / d) * spd * dt;
      this.pos.z += (dz / d) * spd * dt;
      this.pos.y = getSurfaceY(this.pos.x, this.pos.z) + 0.04;
      this.yaw = Math.atan2(-dz, dx);
      this.speed = spd;

      for (const other of ants) {
        if (other.id === this.id || other.isLost) continue;
        if (other.pos.distanceTo(this.pos) < 1.55) {
          this.isLost = false;
          this.stress = Math.max(0, this.stress - 28);
          this.addBond(other, 0.25);
          other.addBond(this, 0.25);
          this.thought = `Que bom cruzar com você, ${other.name}. Agora lembro o rumo.`;
          other.thought = `Te achei, ${this.name}! Vamos voltar pro abrigo.`;
          this.whisperTimer = 6.5;
          this.remember(`Reencontrou ${other.name} e voltou à trilha.`, worldState.getFormattedClock());
          logEvent(`${other.name} reencontrou ${this.name} e ambas voltaram juntas ao olheiro.`, 'rescue', { antId: this.id });
          this.currentNodeId = 'S_CROSSROAD';
          this.setRoute('C0', worldState, pheromones);
          this.task = 'REST';
          break;
        }
      }
      this.syncMesh(dt, time);
      return;
    }

    // Active combat vs predator
    if (this.task === 'DEFEND' && predator.active && predator.phase !== 'retreat' && this.pos.y > -0.3) {
      const distPred = this.pos.distanceTo(predator.pos);
      if (distPred < 6.5) {
        const dx = predator.pos.x - this.pos.x;
        const dz = predator.pos.z - this.pos.z;
        const d = Math.hypot(dx, dz) + 1e-4;
        const spd = meta.speed * (this.fatigue > 80 ? 0.85 : 1.48);
        if (d > 0.72) {
          this.pos.x += (dx / d) * spd * dt;
          this.pos.z += (dz / d) * spd * dt;
          this.pos.y = getSurfaceY(this.pos.x, this.pos.z) + 0.04;
          this.yaw = Math.atan2(-dz, dx);
          this.speed = spd;
        } else {
          predator.damage((15 + p.coragem * 18) * dt, this.name);
          this.hp = Math.max(15, this.hp - 5.0 * dt);
          this.stress = Math.min(100, this.stress + 12 * dt);
          this.yaw = Math.atan2(-dz, dx);
          this.speed = 0.4;
          if (this.activeEdge) pheromones.deposit(this.activeEdge.id, 'alarm', 0.45 * dt);
          this.thought = `Vou espantar ${predator.species.fem ? 'essa' : 'esse'} ${predator.species.name} agora mesmo!`;
          this.whisperTimer = 4;
        }
        this.syncMesh(dt, time);
        return;
      }
    }

    // Real conscious encounter & dialogue when passing close to a nestmate (fast culling for 40-ant mode!)
    const canShare = !this.carrying && this.hunger < 44;
    if (this.socialCooldown <= 0 || canShare) {
      for (const other of ants) {
        if (other.id === this.id) continue;
        if (Math.abs(other.pos.x - this.pos.x) > 1.15 || Math.abs(other.pos.y - this.pos.y) > 1.15) continue;
        if (other.pos.distanceTo(this.pos) < 1.15) {
          if (canShare && other.hunger > 62) {
            this.hunger = Math.min(100, this.hunger + 34);
            other.hunger = Math.max(35, other.hunger - 14);
            this.addBond(other, 0.16);
            other.addBond(this, 0.16);
            this.task = 'TROPHALLAXIS';
            this.taskTimer = 1.6;
            this.thought = `${other.name} percebeu minha fome e dividiu néctar.`;
            this.whisperTimer = 5;
            this.remember(`Compartilhou néctar com ${other.name}.`, worldState.getFormattedClock());
            if (ctx.archive) ctx.archive.append(this, 'fala', 'Toma néctar', worldState, this.currentNodeId, other.name);
          } else if (this.socialCooldown <= 0) {
            this.converseWith(other, worldState, ants, logEvent, ctx.archive);
          }
        }
      }
    }

    // Smooth path movement with physically coherent floor height, Z clearance, and slope pitch
    if (this.activeEdge) {
      const na = NODES[this.edgeFrom];
      const nb = NODES[this.edgeTo];
      const len = Math.max(0.6, Math.hypot(nb.x - na.x, nb.y - na.y, nb.z - na.z));
      const paceMult = this.pace === 'correndo' ? 1.58 : this.pace === 'devagar' ? 0.56 : 1.0;
      const carrySlow = this.carrying ? Math.max(0.58, 0.72 + (this.strength / 420)) : 1.0;
      const baseSpeed = (this.caste === 'rainha' ? 1.15 : meta.speed) * paceMult * carrySlow * (this.hp < 50 ? 0.72 : 1.0);
      const rainSlow = !this.activeEdge.tunnel ? 1 - worldState.rainIntensity * 0.25 : 1.0;
      const trailWear = worldState.pathWear?.[this.activeEdge.id] || 0;
      const trailBoost = 1 + trailWear * 0.14;
      const debrisSlow = (worldState.chamberDebris?.[this.edgeFrom] || 0) > 0.2 && this.edgeT < 0.25 ? 0.78 : 1.0;
      const moveSpeed = baseSpeed * rainSlow * trailBoost * debrisSlow;

      this.edgeT += (moveSpeed / len) * dt;
      this.speed = moveSpeed;

      // Physically stop right in front of collapse rubble instead of walking through rocks!
      // Guard with retreatingFromEdgeId so reversing edgeT (0.34 -> 0.66) never re-triggers in an infinite ping-pong!
      const colSev = worldState.collapses[this.activeEdge.id] || 0;
      if (colSev > 0.15 && this.edgeT >= 0.34 && this.retreatingFromEdgeId !== this.activeEdge.id) {
        const origin = this.edgeFrom;
        const blocked = this.edgeTo;
        if (this.task === 'EXCAVATE' && !this.carrying) {
          worldState.collapses[this.activeEdge.id] = Math.max(0, colSev - 0.36);
          this.carrying = 'clay';
          this.tasksCompleted += 1;
          this.bubbleKind = 'thought';
          this.bubbleText = 'Barro fora';
          if (worldState.collapses[this.activeEdge.id] <= 0.08) {
            const label = formatEdgeLabel(this.activeEdge);
            delete worldState.collapses[this.activeEdge.id];
            if (worldState.repairedEdges) worldState.repairedEdges[this.activeEdge.id] = worldState.day;
            logEvent(`${this.name} reabriu o túnel ${label}.`, 'repair', { antId: this.id });
          }
          // Turn around cleanly from the exact rubble face back toward origin, then onto an open exit lip
          const dumpLip = worldState.entranceBlock > 0.2 ? 'S_EAST_LIP' : 'S_MOUND_LIP';
          const tailPath = findPath(origin, dumpLip, worldState, pheromones, this);
          this.targetNodeId = dumpLip;
          this.path = [blocked, ...tailPath];
          this.edgeFrom = blocked;
          this.edgeTo = origin;
          this.edgeT = 1 - Math.min(0.66, this.edgeT);
          this.retreatingFromEdgeId = this.activeEdge.id;
        } else {
          // Turn back smoothly to origin before choosing a detour (zero teleport)
          this.targetNodeId = origin;
          this.path = [blocked, origin];
          this.edgeFrom = blocked;
          this.edgeTo = origin;
          this.edgeT = 1 - Math.min(0.66, this.edgeT);
          this.retreatingFromEdgeId = this.activeEdge.id;
          this.bubbleKind = 'thought';
          this.bubbleText = 'Bloqueado!';
          this.whisperTimer = 3.2;
        }
        this.syncMesh(dt, time);
        return;
      }

      if (this.carrying === 'food' || this.carrying === 'seed' || this.carrying === 'honeydew') {
        pheromones.deposit(this.activeEdge.id, 'food', dt * 0.34);
      } else if (this.task === 'EXCAVATE') {
        pheromones.deposit(this.activeEdge.id, 'repair', dt * 0.36);
      } else {
        pheromones.deposit(this.activeEdge.id, 'home', dt * 0.14);
      }

      const clampedT = Math.min(1, this.edgeT);
      const isForward = this.activeEdge.a === this.edgeFrom;
      const curveT = isForward ? clampedT : 1 - clampedT;

      const prevX = this.pos.x;
      const prevY = this.pos.y;
      const prevZ = this.pos.z;

      if (this.activeEdge.tunnel) {
        const pt = evalTunnelFloorPose(this.activeEdge, curveT);
        // Clamp Z strictly inside curved soil cavity AND on top of the floor ribbon!
        const wallZ = getExactCavityZ(pt.x, pt.y);
        const safeZ = Math.max(wallZ + 0.22, Math.min(4.62, pt.z + this.laneOffset * 0.35));
        this.pos.set(pt.x, pt.y + 0.03, safeZ);
      } else {
        const x = na.x + (nb.x - na.x) * clampedT + this.laneOffset * 0.55;
        const z = na.z + (nb.z - na.z) * clampedT;
        this.pos.set(x, getSurfaceY(x, z) + 0.03, z);
      }

      const dx = this.pos.x - prevX;
      const dy = this.pos.y - prevY;
      const dz = this.pos.z - prevZ;
      const horiz = Math.hypot(dx, dz);
      if (horiz > 0.002) {
        this.yaw = Math.atan2(-dz, dx);
        this.pitch = Math.max(-1.18, Math.min(1.18, Math.atan2(dy, horiz)));
      } else if (Math.abs(dy) > 0.002) {
        this.pitch = dy >= 0 ? 1.15 : -1.15;
      }

      if (this.edgeT >= 1) {
        if (this.activeEdge && worldState.wearPath) {
          worldState.wearPath(this.activeEdge.id, 0.08);
        }
        this.retreatingFromEdgeId = null;
        this.currentNodeId = this.edgeTo;
        this.path.shift();
        if (this.path.length > 1) {
          this.edgeFrom = this.path[0];
          this.edgeTo = this.path[1];
          this.activeEdge = EDGE_MAP[`${this.edgeFrom}__${this.edgeTo}`];
          this.edgeT = 0;
        } else {
          this.activeEdge = null;
          this.onArriveAtGoal(ctx);
        }
      }
    } else {
      this.speed = 0.22;
      this.taskTimer -= dt;
      const node = NODES[this.currentNodeId];
      if (node) {
        const spanX = node.kind === 'chamber' ? node.rx * 0.52 : 0.48;
        const tx = node.x + Math.sin(time * 0.7 + this.identity.skin.seed) * spanX + this.localJitterX * 0.25;
        const tz = node.z + Math.cos(time * 0.5 + this.identity.skin.seed) * (node.kind === 'surface' ? 0.5 : 0.14);
        const prevX = this.pos.x;
        const prevY = this.pos.y;
        const prevZ = this.pos.z;
        const lerpK = Math.min(1, Math.max(0, dt * 1.4));
        this.pos.x += (tx - this.pos.x) * lerpK;
        this.pos.z += (tz - this.pos.z) * lerpK;
        if (node.kind === 'surface') {
          this.pos.x = Math.max(-15.4, Math.min(15.4, this.pos.x));
          this.pos.z = Math.max(-8.0, Math.min(4.85, this.pos.z));
          this.pos.y = getSurfaceY(this.pos.x, this.pos.z) + 0.03;
        } else if (node.kind === 'chamber') {
          this.pos.y = getChamberFloorY(node, this.pos.x) + 0.03;
          const wallZ = getExactCavityZ(this.pos.x, this.pos.y);
          this.pos.z = Math.max(wallZ + 0.22, Math.min(4.78, this.pos.z));
        } else {
          this.pos.y = node.walkY + 0.03;
        }
        const dx = this.pos.x - prevX;
        const dy = this.pos.y - prevY;
        const dz = this.pos.z - prevZ;
        const horiz = Math.hypot(dx, dz);
        if (horiz > 0.001) {
          this.yaw += (Math.atan2(-dz, dx) - this.yaw) * Math.min(1, dt * 4);
          this.pitch = Math.max(-0.55, Math.min(0.55, Math.atan2(dy, horiz)));
        } else {
          this.pitch *= 0.9;
        }
      }
      if (this.taskTimer <= 0) {
        this.bubbleText = '';
        this.bubbleKind = 'thought';
        this.deliberateNextChoice(ctx);
      }
    }

    this.syncMesh(dt, time);
  }

  onArriveAtGoal(ctx) {
    const { worldState, pheromones, logEvent } = ctx;
    const node = this.currentNodeId;
    const clock = worldState.getFormattedClock();

    if (this.task === 'FORAGE') {
      if (node === 'S_FOOD_FRUIT' && worldState.worldFood > 4) {
        worldState.worldFood = Math.max(0, worldState.worldFood - 4.5);
        this.carrying = 'food';
        this.tasksCompleted += 1;
        this.remember('Colheu manga fresca por conta própria.', clock);
        this.task = 'CARRY_FOOD';
        this.setRoute('C1', worldState, pheromones);
        this.decision = 'Voltando para guardar a manga na despensa.';
        this.thought = 'Cheiro doce demais... vai ajudar muito lá embaixo.';
        this.whisperTimer = 5;
        return;
      }
      if (node === 'S_FOOD_SEEDS' && worldState.worldSeeds > 4) {
        worldState.worldSeeds = Math.max(0, worldState.worldSeeds - 5);
        this.carrying = 'seed';
        this.tasksCompleted += 1;
        this.remember('Recolheu semente junto ao vaso.', clock);
        this.task = 'CARRY_FOOD';
        this.setRoute('C1', worldState, pheromones);
        return;
      }
      if (node === 'S_APHIDS' && worldState.honeydewLevel > 0.15) {
        worldState.honeydewLevel = Math.max(0, worldState.honeydewLevel - 0.18);
        this.carrying = 'honeydew';
        this.tasksCompleted += 1;
        this.remember('Coletou gota de melado dos pulgões.', clock);
        this.task = 'CARRY_FOOD';
        this.setRoute('C1', worldState, pheromones);
        return;
      }
    }

    if (this.task === 'CARRY_FOOD' && node === 'C1' && this.carrying) {
      worldState.foodStore = Math.min(120, worldState.foodStore + (this.carrying === 'honeydew' ? 9 : 6));
      this.hunger = Math.min(100, this.hunger + 16);
      this.carrying = null;
      this.tasksCompleted += 1;
      this.thought = 'Mais um pedaço salvo na despensa. Dá paz ver isso cheio.';
      this.whisperTimer = 4.5;
      this.taskTimer = 1.6;
      return;
    }

    if (this.task === 'EXCAVATE') {
      if (this.targetEdgeId && (worldState.collapses[this.targetEdgeId] || 0) > 0.08 && !this.carrying) {
        worldState.collapses[this.targetEdgeId] = Math.max(0, worldState.collapses[this.targetEdgeId] - 0.36);
        this.carrying = 'clay';
        this.tasksCompleted += 1;
        if (worldState.collapses[this.targetEdgeId] <= 0.08) {
          const label = formatEdgeLabel(EDGE_MAP[this.targetEdgeId]);
          delete worldState.collapses[this.targetEdgeId];
          if (worldState.repairedEdges) worldState.repairedEdges[this.targetEdgeId] = worldState.day;
          logEvent(`${this.name} reabriu o túnel ${label} sozinha.`, 'repair', { antId: this.id });
        }
        this.setRoute(worldState.entranceBlock > 0.2 ? 'S_EAST_LIP' : 'S_MOUND_LIP', worldState, pheromones);
        this.thought = 'Um torrão a menos obstruindo nosso caminho.';
        return;
      }
      if (this.carrying === 'clay' && (node === 'S_MOUND_LIP' || node === 'S_EAST_LIP' || node === 'S_WEST_LIP')) {
        if (worldState.depositClay) worldState.depositClay(node);
        this.carrying = null;
        this.thought = 'Deixei o barro no monte lá fora.';
        this.whisperTimer = 4.2;
        if (ctx.archive) ctx.archive.append(this, 'pensamento', this.thought, worldState, node);
        this.taskTimer = 1.4;
        return;
      }
    }

    if (this.task === 'CLEAR_DEBRIS') {
      if (!this.carrying && worldState.chamberDebris && (worldState.chamberDebris[node] || 0) > 0.05) {
        const cleared = worldState.clearChamberDebris ? worldState.clearChamberDebris(node, 0.42) : true;
        this.carrying = 'debris';
        this.tasksCompleted += 1;
        if (cleared) {
          logEvent(`${this.name} deixou o piso ${formatNodePrep(node, 'de')} limpo de novo.`, 'repair', { antId: this.id });
          this.thought = `O chão ${formatNodePrep(node, 'de')} ficou limpinho. Levando o último torrão.`;
        } else {
          this.thought = `Juntei mais barro caído ${formatNodePrep(node, 'em')}.`;
        }
        if (ctx.archive) ctx.archive.append(this, 'pensamento', this.thought, worldState, node);
        this.setRoute(worldState.entranceBlock > 0.2 ? 'S_EAST_LIP' : 'S_MOUND_LIP', worldState, pheromones);
        return;
      }
      if (this.carrying === 'debris' && (node === 'S_MOUND_LIP' || node === 'S_EAST_LIP' || node === 'S_WEST_LIP')) {
        if (worldState.depositClay) worldState.depositClay(node);
        this.carrying = null;
        this.thought = 'O entulho reforçou a borda lá fora.';
        this.whisperTimer = 4.2;
        if (ctx.archive) ctx.archive.append(this, 'pensamento', this.thought, worldState, node);
        this.taskTimer = 1.4;
        return;
      }
      this.taskTimer = 1.0;
      return;
    }

    if (this.task === 'CLEAR_BLOCK' && node === 'S_MOUND_LIP') {
      if (worldState.entranceBlock > 0.05) {
        worldState.entranceBlock = Math.max(0, worldState.entranceBlock - 0.35);
        this.tasksCompleted += 1;
        this.thought = 'Empurrei a folha pro lado! Já dá pra sentir o vento.';
        if (worldState.entranceBlock <= 0.05) {
          worldState.entranceBlock = 0;
          worldState.discardedLeaves = Math.min(5, (worldState.discardedLeaves || 0) + 1);
          logEvent(`${this.name} decidiu e conseguiu liberar o olheiro principal.`, 'repair', { antId: this.id });
          if (ctx.archive) {
            ctx.archive.append(this, 'decisao', 'Arrastei a folha seca para a encosta do monte e abri o olheiro.', worldState, node);
          }
        }
      }
      this.taskTimer = 2.0;
      return;
    }

    if (this.task === 'CLEAN_WASTE') {
      if (!this.carrying && (node === 'S_FOOD_FRUIT' || node === 'C6')) {
        if (node === 'S_FOOD_FRUIT') worldState.moldLevel = Math.max(0, worldState.moldLevel - 0.25);
        this.carrying = 'waste';
        this.setRoute('S_MIDDEN', worldState, pheromones);
        this.thought = 'Levando esse bolor pro lixão antes que espalhe.';
        return;
      }
      if (this.carrying === 'waste' && node === 'S_MIDDEN') {
        worldState.middenCount += 1;
        this.carrying = null;
        this.tasksCompleted += 1;
        this.thought = 'Bem longe de onde vivemos.';
        this.taskTimer = 1.4;
        return;
      }
    }

    if (this.task === 'TEND_FUNGUS') {
      if (node === 'S_DEW_POOL' && !this.carrying) {
        this.carrying = 'water';
        this.setRoute('C2', worldState, pheromones);
        this.thought = 'Gotinha boa pra refrescar a horta.';
        return;
      }
      if (node === 'C2') {
        worldState.fungusHealth = Math.min(100, worldState.fungusHealth + (this.carrying === 'water' ? 14 : 6));
        this.carrying = null;
        this.tasksCompleted += 1;
        this.thought = 'O jardim de fungos responde rápido quando cuido bem.';
        this.taskTimer = 2.6;
        return;
      }
    }

    if (this.task === 'EVACUATE_BROOD') {
      if (node === 'C3' && !this.carrying) {
        this.carrying = 'egg';
        this.setRoute('C0', worldState, pheromones);
        this.thought = 'Tirando esse ovo do perigo.';
        return;
      }
      if (node === 'C0' && this.carrying === 'egg') {
        this.carrying = null;
        this.tasksCompleted += 1;
        this.thought = 'Salvo em terreno seco.';
        this.taskTimer = 1.8;
        return;
      }
    }

    if (this.task === 'DRINK' && node === 'S_DEW_POOL') {
      this.thirst = Math.max(0, this.thirst - 68);
      this.hunger = Math.min(100, this.hunger + 10);
      this.stress = Math.max(0, this.stress - 14);
      this.bubbleKind = 'thought';
      this.bubbleText = 'Água fria';
      this.thought = 'Que água boa! Deu até ânimo pra continuar.';
      this.whisperTimer = 4.2;
      this.remember('Bebeu água na poça de orvalho.', clock);
      this.taskTimer = 2.0;
      return;
    }

    if (this.task === 'TROPHALLAXIS' && node === 'C1') {
      if (worldState.foodStore > 2) {
        worldState.foodStore -= 2;
        this.hunger = Math.min(100, this.hunger + 48);
        this.thought = 'Bem melhor agora. Pronta pra decidir meu próximo passo.';
      }
      this.taskTimer = 1.5;
      return;
    }

    this.taskTimer = 2.2 + Math.random() * 2.0;
  }

  syncMesh(dt, time) {
    this.mesh.root.position.copy(this.pos);
    let diff = this.yaw - this.mesh.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.mesh.root.rotation.y += diff * Math.min(1, dt * 11);
    const targetPitch = this.pitch || 0;
    this.mesh.root.rotation.z += (targetPitch - this.mesh.root.rotation.z) * Math.min(1, dt * 9);

    this.mesh.animate(dt, time, this.speed, {
      hp: this.hp,
      hunger: this.hunger,
      fatigue: this.fatigue,
      task: this.task,
      carrying: this.carrying,
      isLost: this.isLost,
      infraredMode: this.infraredMode
    });
  }
}
