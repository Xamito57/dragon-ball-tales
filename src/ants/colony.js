// Colony lifecycle manager:
// Pre-generates EXACTLY 40 unique named ants (names, chitin skin DNA, marker dots,
// Big-5 personalities, archetypes, quirks).
// Starts immediately with ONLY 2 conscious ants active in the 3D terrarium
// (Dona Amália + 1 pioneer worker), keeping the other 38 fully prepared in reserve
// to awaken organically as the brood thrives or whenever triggered in the UI.

import * as THREE from 'three';
import { CHAMBERS } from '../world/constants.js';
import { createAntIdentity } from './identity.js';
import { createAntMesh } from './antMesh.js';
import { AntAgent } from './brain.js';

export const TOTAL_PREPARED_ANTS = 40;

export class ColonyManager {
  constructor(scene, worldState, pheromones, predator, logEvent) {
    this.scene = scene;
    this.worldState = worldState;
    this.pheromones = pheromones;
    this.predator = predator;
    this.logEvent = logEvent;
    this.ants = [];
    this.preparedPool = []; // 38 pre-authored identities ready to awaken!
    this.antGroup = new THREE.Group();
    this.antGroup.name = 'colony-ants';
    scene.add(this.antGroup);

    // 3D Brood Cluster — starts with 3 founding eggs tucked inside C3 & C4
    this.broodCount = 3;
    this.eggTimer = 60;
    this.broodMeshes = [];
    const eggGeo = new THREE.CapsuleGeometry(0.065, 0.095, 5, 8);
    const eggMat = new THREE.MeshStandardMaterial({ color: 0xf7f0dd, roughness: 0.3, emissive: 0x2a2214 });
    const nursery = CHAMBERS.find((c) => c.id === 'C3');
    const royal = CHAMBERS.find((c) => c.id === 'C4');

    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(eggGeo, eggMat);
      const home = i < 12 ? nursery : royal;
      m.position.set(
        home.x + (Math.random() - 0.5) * 1.4,
        home.y + home.floorOffset + 0.08 + (i % 2) * 0.03,
        home.z - 0.05 + (Math.random() - 0.5) * 0.22
      );
      m.rotation.set(Math.PI * 0.5, Math.random() * 2, Math.random() * 0.5);
      m.visible = i < this.broodCount;
      this.antGroup.add(m);
      this.broodMeshes.push({ mesh: m, home, baseY: m.position.y });
    }

    this.prepareFullRoster();
    this.spawnInitialTwo();
  }

  prepareFullRoster() {
    // Generate all 40 unique identities upfront so every name, skin & personality is guaranteed unique
    const queenId = createAntIdentity(0, 'rainha', 'Dona Amália');
    const pioneerCastes = ['forrageira', 'escavadora', 'faxineira'];
    const pioneerId = createAntIdentity(1, pioneerCastes[Math.floor(Math.random() * pioneerCastes.length)]);

    this.preparedPool = [queenId, pioneerId];

    // Remaining 38 carefully balanced castes (total = 40!)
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
  }

  spawnInitialTwo() {
    // Pop strictly the first 2 ants (Dona Amália + 1 pioneer) into the active 3D scene!
    const queenId = this.preparedPool.shift();
    const pioneerId = this.preparedPool.shift();

    const queenMesh = createAntMesh(queenId);
    const queen = new AntAgent(queenId, queenMesh, 'C2');
    queen.perception = 'Nota o barro fresco ainda sem trilha e a companheira logo acima.';
    queen.decision = 'Vou checar o fungo antes de voltar aos ovos.';
    queen.thought = 'Só nós duas por enquanto... gostei do cheiro úmido dessa câmara.';
    queen.whisperTimer = 10;
    this.antGroup.add(queenMesh.root);
    this.ants.push(queen);

    const pioneerMesh = createAntMesh(pioneerId);
    const pioneer = new AntAgent(pioneerId, pioneerMesh, 'C0');
    pioneer.perception = 'Sente o sol batendo na entrada e o eco das galerias vazias.';
    pioneer.decision = 'Resolvi descer falar com a Dona Amália antes de subir atrás de manga.';
    pioneer.thought = 'Esse barranco é enorme pra duas formigas, mas vamos dar nosso jeito.';
    pioneer.whisperTimer = 10;
    this.antGroup.add(pioneerMesh.root);
    this.ants.push(pioneer);

    queen.addBond(pioneer, 0.72);
    pioneer.addBond(queen, 0.78);
    queen.remember(`Começou o formigueiro ao lado de ${pioneer.name}.`, this.worldState.getFormattedClock());
    pioneer.remember('Escolheu explorar e cuidar deste corte com Dona Amália.', this.worldState.getFormattedClock());

    pioneer.setRoute('C2', this.worldState, this.pheromones);
    pioneer.task = 'GREET_QUEEN';
    pioneer.taskTimer = 5;
  }

  awakenAnt(identityId = null, startNode = 'C3', wovenByGoddess = false, contextReason = '') {
    if (this.preparedPool.length === 0) return null;
    let idx = 0;
    if (identityId) {
      idx = this.preparedPool.findIndex((id) => id.id === identityId);
      if (idx === -1) return null;
    }
    const [identity] = this.preparedPool.splice(idx, 1);
    const mesh = createAntMesh(identity);
    const ant = new AntAgent(identity, mesh, startNode);
    ant.infraredMode = this.ants[0]?.infraredMode || false;

    // Context weaving: ant wakes up organically inside the colony story without knowing about Mirá
    const neighbor = this.ants[Math.floor(Math.random() * this.ants.length)];
    if (neighbor) {
      ant.addBond(neighbor, 0.34);
      neighbor.addBond(ant, 0.28);
    }

    if (this.predator.active && this.predator.phase !== 'retreat') {
      ant.perception = `Sente o alarme vibrando nas paredes: um ${this.predator.species.name} ronda lá fora.`;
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

    this.antGroup.add(mesh.root);
    this.ants.push(ant);
    this.logEvent(
      wovenByGoddess
        ? `${ant.name} (${ant.identity.casteLabel}) passou a integrar a câmara ${startNode}${contextReason ? '' : ''}.`
        : `${ant.name} (${ant.identity.casteLabel}) despertou (${this.ants.length}/40).`,
      'birth',
      { antId: ant.id }
    );
    return ant;
  }

  awakenBatch(count = 5) {
    const spots = ['C3', 'C0', 'C2', 'C1', 'C4'];
    let woken = 0;
    for (let i = 0; i < count && this.preparedPool.length > 0; i++) {
      this.awakenAnt(null, spots[i % spots.length], true);
      woken += 1;
    }
    return woken;
  }

  hatchNewAnt() {
    return this.awakenAnt(null, 'C3', true);
  }

  triggerRandomLostAnt() {
    const candidates = this.ants.filter((a) => !a.isLost && a.caste !== 'rainha');
    if (candidates.length === 0) return;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    chosen.becomeLost(this.worldState, this.logEvent);
  }

  setInfraredMode(active) {
    this.ants.forEach((a) => {
      a.infraredMode = active;
      if (!active) {
        a.mesh.chitinMat.emissive.set(a.identity.skin.primaryHex);
        a.mesh.chitinMat.emissiveIntensity = a.caste === 'rainha' ? 0.16 : 0.06;
      }
    });
  }

  update(dt, time) {
    const ctx = {
      worldState: this.worldState,
      pheromones: this.pheromones,
      predator: this.predator,
      ants: this.ants,
      logEvent: this.logEvent
    };

    for (let i = 0; i < this.ants.length; i++) {
      this.ants[i].update(dt, time, ctx);
    }

    // Eggs slowly accumulate visually when thriving, while the 38 prepared ants
    // wait strictly for the observer's instruction to Mirá before entering!
    this.eggTimer -= dt;
    if (this.eggTimer <= 0) {
      this.eggTimer = 68 + Math.random() * 28;
      if (this.worldState.foodStore > 36 && this.worldState.fungusHealth > 48 && this.broodCount < 18) {
        this.broodCount += 1;
        this.logEvent('Dona Amália botou mais um ovo no berçário por conta própria.', 'birth');
      }
    }

    this.broodMeshes.forEach((b, idx) => {
      b.mesh.visible = idx < this.broodCount;
      const lift = this.worldState.floodLevel > 0.55 && b.home.id === 'C3' ? 0.28 : 0;
      b.mesh.position.y = b.baseY + lift + Math.sin(time * 2.1 + idx) * 0.015;
    });
  }

  getAntById(id) {
    return this.ants.find((a) => a.id === id) || null;
  }

  getSummary() {
    const lostCount = this.ants.filter((a) => a.isLost).length;
    const fightingCount = this.ants.filter((a) => a.task === 'DEFEND').length;
    return {
      total: this.ants.length,
      prepared: this.preparedPool.length,
      rosterTotal: this.ants.length + this.preparedPool.length,
      brood: this.broodCount,
      lostCount,
      fightingCount
    };
  }
}
