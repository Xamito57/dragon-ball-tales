// Mirá — A Deusa Formiga Onisciente.
// Invisible to all mortal ants (never added to ColonyManager.ants or pheromone/bond networks).
// Hovers serenely above the terrarium cross-section as a translucent smoked-amber winged queen
// with veined gossamer wings, tracking the active world and emitting soft insertion beacons
// whenever the observer instructs her to weave new prepared ants into the live colony.

import * as THREE from 'three';

export class GoddessSystem {
  constructor(scene) {
    this.scene = scene;
    this.visible = true;
    this.infrared = false;
    this.beacons = []; // Active golden spore/light insertion beams

    this.root = new THREE.Group();
    this.root.name = 'goddess-mira';
    this.root.userData.isGoddess = true;
    this.basePos = new THREE.Vector3(-0.6, 5.15, -2.6);
    this.root.position.copy(this.basePos);

    // Translucent smoked-gold/obsidian resin material (mythic yet physically crafted)
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4cf84,
      emissive: 0x8f5d22,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    });

    this.wingMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff0cc,
      emissive: 0x6b4b26,
      emissiveIntensity: 0.28,
      roughness: 0.1,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xf6d388,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const form = new THREE.Group();
    form.scale.setScalar(2.45);
    this.form = form;
    this.root.add(form);

    // Clickable invisible pick sphere
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData.isGoddess = true;
    form.add(hit);

    // Regal sculpted silhouette (head, thorax, waist, elongated gaster)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), this.bodyMat);
    head.position.set(0.28, 0.08, 0);
    head.scale.set(1.1, 0.9, 0.95);
    form.add(head);

    const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 8, 12), this.bodyMat);
    thorax.rotation.z = Math.PI / 2;
    thorax.position.set(0, 0.05, 0);
    form.add(thorax);

    const waist = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), this.bodyMat);
    waist.position.set(-0.2, 0.03, 0);
    form.add(waist);

    const gaster = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), this.bodyMat);
    gaster.position.set(-0.48, 0.06, 0);
    gaster.scale.set(1.38, 0.85, 0.85);
    form.add(gaster);

    // Fine crown-like antennae curving gracefully backward
    const makeAntenna = (side) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.36, 0.14, side * 0.05),
        new THREE.Vector3(0.5, 0.3, side * 0.16),
        new THREE.Vector3(0.38, 0.42, side * 0.28)
      ]);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.009, 5, false), this.bodyMat);
    };
    form.add(makeAntenna(1), makeAntenna(-1));

    // Delicate gossamer alate queen wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(-0.35, 0.28, -0.95, 0.18);
    wingShape.quadraticCurveTo(-1.18, 0.04, -0.82, -0.14);
    wingShape.quadraticCurveTo(-0.3, -0.16, 0, 0);
    const wingGeo = new THREE.ShapeGeometry(wingShape, 14);

    this.wingL = new THREE.Mesh(wingGeo, this.wingMat);
    this.wingL.position.set(0.05, 0.13, 0.06);
    this.wingL.rotation.set(0.45, 0.22, 0.12);
    this.wingR = new THREE.Mesh(wingGeo, this.wingMat);
    this.wingR.position.set(0.05, 0.13, -0.06);
    this.wingR.rotation.set(-0.45, -0.22, 0.12);
    form.add(this.wingL, this.wingR);

    // Secondary smaller hindwings
    const hWingL = this.wingL.clone();
    hWingL.scale.setScalar(0.68);
    hWingL.position.set(-0.06, 0.12, 0.05);
    hWingL.rotation.set(0.32, 0.45, -0.08);
    const hWingR = this.wingR.clone();
    hWingR.scale.setScalar(0.68);
    hWingR.position.set(-0.06, 0.12, -0.05);
    hWingR.rotation.set(-0.32, -0.45, -0.08);
    form.add(hWingL, hWingR);

    // Faint tilted solar halo behind her thorax (clean minimal geometry, zero noise)
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.485, 48), this.haloMat);
    this.halo.position.set(-0.05, 0.08, 0);
    this.halo.rotation.y = Math.PI * 0.15;
    form.add(this.halo);

    // Orbiting luminous spore specks (her silent omniscient gaze)
    const speckCount = 24;
    const sPos = new Float32Array(speckCount * 3);
    for (let i = 0; i < speckCount; i++) {
      const a = (i / speckCount) * Math.PI * 2;
      const r = 1.45 + (i % 3) * 0.42;
      sPos[i * 3] = Math.cos(a) * r;
      sPos[i * 3 + 1] = Math.sin(a * 2) * 0.45;
      sPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const speckGeo = new THREE.BufferGeometry();
    speckGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.specks = new THREE.Points(
      speckGeo,
      new THREE.PointsMaterial({
        color: 0xffe4a0,
        size: 0.1,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
      })
    );
    this.root.add(this.specks);

    // Soft local point light bathing the very top crest of the mound beneath her
    this.glowLight = new THREE.PointLight(0xffd27a, 0.9, 10, 1.8);
    this.root.add(this.glowLight);

    scene.add(this.root);
  }

  setInfraredMode(active) {
    this.infrared = active;
    if (active) {
      this.bodyMat.color.setHex(0xffffff);
      this.bodyMat.emissive.setHex(0xffb5e8);
      this.bodyMat.emissiveIntensity = 0.95;
      this.wingMat.color.setHex(0xe8d9ff);
      this.haloMat.color.setHex(0xffb5e8);
    } else {
      this.bodyMat.color.setHex(0xf4cf84);
      this.bodyMat.emissive.setHex(0x8f5d22);
      this.bodyMat.emissiveIntensity = 0.42;
      this.wingMat.color.setHex(0xfff0cc);
      this.haloMat.color.setHex(0xf6d388);
    }
  }

  // Spawn a serene vertical amber-gold column marking where Mirá silently wove a new ant into reality
  emitInsertionBeacon(x, y, z) {
    const geo = new THREE.CylinderGeometry(0.14, 0.62, 3.6, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe099,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const beam = new THREE.Mesh(geo, mat);
    beam.position.set(x, y + 1.2, z + 0.15);
    this.scene.add(beam);
    this.beacons.push({ mesh: beam, mat, life: 2.8, maxLife: 2.8 });
  }

  update(dt, time, focusTarget = null) {
    // Serene slow drift hovering above the terrarium, silently observing the world
    const driftX = focusTarget ? Math.max(-7, Math.min(7, focusTarget.x * 0.35)) : 0;
    this.root.position.x += (this.basePos.x + driftX - this.root.position.x) * Math.min(1, dt * 0.35);
    this.root.position.y = this.basePos.y + Math.sin(time * 0.9) * 0.28;
    this.root.position.z = this.basePos.z + Math.cos(time * 0.45) * 0.35;

    // Gentle wing flutter (ethereal stillness)
    const flutter = Math.sin(time * 2.2) * 0.08;
    this.wingL.rotation.x = 0.48 + flutter;
    this.wingR.rotation.x = -0.48 - flutter;

    this.halo.rotation.z += dt * 0.16;
    this.specks.rotation.y += dt * 0.22;

    if (focusTarget) {
      const ang = Math.atan2(-(focusTarget.z - this.root.position.z), focusTarget.x - this.root.position.x);
      let diff = ang - this.form.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.form.rotation.y += diff * Math.min(1, dt * 0.55);
    }

    // Pulse & fade active insertion beacons
    for (let i = this.beacons.length - 1; i >= 0; i--) {
      const b = this.beacons[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mat.dispose();
        this.beacons.splice(i, 1);
      } else {
        const t = b.life / b.maxLife;
        b.mat.opacity = t * 0.52;
        b.mesh.scale.set(1 + (1 - t) * 0.7, 1, 1 + (1 - t) * 0.7);
      }
    }
  }

  // Generate an omniscient real-time briefing in Mirá's calm, observant Portuguese voice
  buildOmniscientReport(colony, worldState, predator, chronicle) {
    const ants = colony.ants;
    const summary = colony.getSummary();
    const activeProblems = [];

    if (predator.active && predator.phase !== 'retreat') {
      activeProblems.push(`um ${predator.species.name} (${Math.round(predator.hp)} HP) ronda a superfície leste`);
    }
    const colIds = Object.keys(worldState.collapses);
    if (colIds.length) {
      activeProblems.push(`há ${colIds.length} túnel(eis) desabado(s): ${colIds.map((c) => c.replace('__', '–')).join(', ')}`);
    }
    if (worldState.entranceBlock > 0.2) activeProblems.push('uma folha seca bloqueia parcialmente o olheiro principal');
    if (worldState.floodLevel > 0.45) activeProblems.push(`a infiltração atingiu ${Math.round(worldState.floodLevel * 100)}% na drenagem`);
    if (worldState.moldLevel > 0.4) activeProblems.push('bolor começa a tomar a manga caída');

    const lost = ants.filter((a) => a.isLost);
    if (lost.length) activeProblems.push(`${lost.map((a) => a.name).join(', ')} perdeu o rastro`);

    const moodSnapshot = ants.slice(0, 6).map((a) => ({
      id: a.id,
      name: a.name,
      caste: a.identity.casteLabel,
      node: a.currentNodeId,
      thought: a.thought,
      decision: a.decision
    }));

    const recommendation = this.chooseContextualRoleAndChamber(worldState, predator, ants);

    return {
      totalActive: summary.total,
      preparedCount: summary.prepared,
      problemsText: activeProblems.length
        ? `Vejo atenção exigida agora: ${activeProblems.join('; ')}.`
        : 'Tudo respira em paz agora — nenhuma crise imediata ameaça as galerias.',
      weatherNote: `Dia ${worldState.day}, ${worldState.getFormattedClock()} · ${Math.round(worldState.temperature)}°C · despensa em ${Math.round(worldState.foodStore)}, fungo em ${Math.round(worldState.fungusHealth)}%, ${summary.brood} ovo(s).`,
      recommendation,
      moodSnapshot,
      recentWhisper: chronicle[0] ? chronicle[0].text : 'Ainda não ouvi trocas recentes.'
    };
  }

  // Decide the smartest contextual insertion slot & caste if the user asks Mirá to place ants "pelo contexto"
  chooseContextualRoleAndChamber(worldState, predator, ants) {
    if (predator.active && predator.phase !== 'retreat') {
      return { caste: 'soldada', chamber: 'C0', reason: 'Há um invasor rondando — uma soldada na guarita equilibra a defesa.' };
    }
    if (Object.keys(worldState.collapses).length > 0 || worldState.entranceBlock > 0.25) {
      return { caste: 'escavadora', chamber: 'C0', reason: 'Há obstrução de terra ou folha — uma escavadora acelera a abertura.' };
    }
    if (worldState.floodLevel > 0.5) {
      return { caste: 'baba', chamber: 'C3', reason: 'A umidade subiu — uma babá no berçário protege os ovos.' };
    }
    if (worldState.foodStore < 34) {
      return { caste: 'forrageira', chamber: 'C1', reason: 'A despensa está moderada — uma forrageira reforça a coleta.' };
    }
    if (worldState.fungusHealth < 58) {
      return { caste: 'jardineira', chamber: 'C2', reason: 'O fungo perdeu força — uma jardineira na horta recupera o cultivo.' };
    }
    if (ants.length <= 4) {
      return { caste: 'forrageira', chamber: 'C2', reason: 'A colônia ainda tem poucas almas — reforçar a horta e a busca de comida ajuda logo.' };
    }
    return { caste: 'forrageira', chamber: 'C3', reason: 'O equilíbrio está bom; inserir no berçário mantém o despertar natural.' };
  }

  // Respond in Portuguese to questions or commands typed to Mirá!
  handlePrompt(rawText, colony, worldState, predator, chronicle, onBeacon) {
    const text = rawText.trim();
    const lower = text.toLowerCase();

    // Parse insertion commands ("coloque 3 formigas", "insira uma soldada", "desperte todas", "traga a Marlene", "insira 2 na despensa")
    const insertMatch = lower.match(/\b(insira|inserir|coloque|colocar|traga|trazer|desperte|despertar|adicion|bot[ae]|mande|crie|solte)\b/);
    if (insertMatch) {
      let count = 1;
      const numMatch = lower.match(/\b(\d+)\b/);
      if (numMatch) count = Math.max(1, Math.min(38, parseInt(numMatch[1], 10)));
      else if (lower.includes('todas') || lower.includes('tudo')) count = colony.preparedPool.length;
      else if (lower.includes('duas')) count = 2;
      else if (lower.includes('três') || lower.includes('tres')) count = 3;
      else if (lower.includes('quatro')) count = 4;
      else if (lower.includes('cinco')) count = 5;

      // Optional caste keyword
      let caste = null;
      if (lower.includes('soldad')) caste = 'soldada';
      else if (lower.includes('forrageir')) caste = 'forrageira';
      else if (lower.includes('escavador')) caste = 'escavadora';
      else if (lower.includes('bab')) caste = 'baba';
      else if (lower.includes('jardineir')) caste = 'jardineira';
      else if (lower.includes('faxineir') || lower.includes('batedor')) caste = 'faxineira';

      // Optional chamber keyword
      let chamber = null;
      if (lower.includes('guarita') || lower.includes('entrada')) chamber = 'C0';
      else if (lower.includes('despensa')) chamber = 'C1';
      else if (lower.includes('horta') || lower.includes('fungo')) chamber = 'C2';
      else if (lower.includes('berçário') || lower.includes('bercario') || lower.includes('creche')) chamber = 'C3';
      else if (lower.includes('real') || lower.includes('rainha')) chamber = 'C4';
      else if (lower.includes('drenagem') || lower.includes('poço')) chamber = 'C5';
      else if (lower.includes('descarte')) chamber = 'C6';
      else if (lower.includes('abrigo') || lower.includes('raiz')) chamber = 'C7';

      // Check if user named a specific prepared ant!
      const named = colony.preparedPool.find((p) => lower.includes(p.name.toLowerCase()));
      const rec = this.chooseContextualRoleAndChamber(worldState, predator, colony.ants);
      const targetChamber = chamber || rec.chamber;
      const inserted = [];

      if (named) {
        const ant = colony.awakenAnt(named.id, targetChamber, true, rec.reason);
        if (ant) {
          inserted.push(ant);
          onBeacon(ant.pos);
        }
      } else {
        for (let i = 0; i < count; i++) {
          const match = caste
            ? colony.preparedPool.find((p) => p.caste === caste)
            : (count === 1 ? colony.preparedPool.find((p) => p.caste === rec.caste) : null);
          const ant = colony.awakenAnt(match ? match.id : null, targetChamber, true, rec.reason);
          if (!ant) break;
          inserted.push(ant);
          onBeacon(ant.pos);
        }
      }

      if (inserted.length === 0) {
        return 'Todas as 40 formigas que guardei já caminham por dentro da terra roxa.';
      }
      const names = inserted.slice(0, 6).map((a) => `${a.name} (${a.identity.casteLabel})`).join(', ');
      const extra = inserted.length > 6 ? ` e mais ${inserted.length - 6}` : '';
      return `Feito em silêncio — nenhuma delas notou minha mão. Inseri ${inserted.length} no contexto de ${targetChamber}: ${names}${extra}. Elas já despertaram acreditando que sempre pertenceram a esta galeria.`;
    }

    // Question answers drawn straight from live simulation state
    const report = this.buildOmniscientReport(colony, worldState, predator, chronicle);
    if (lower.includes('tempo') || lower.includes('chuva') || lower.includes('clima')) {
      return `O céu marca ${report.weatherNote} O próximo giro climático se aproxima em cerca de ${Math.round(worldState.weatherTimer)}s. ${worldState.rainIntensity > 0.3 ? 'A água já dissolve os feromônios lá fora.' : 'O solo segue firme por enquanto.'}`;
    }
    if (lower.includes('risco') || lower.includes('perigo') || lower.includes('problema') || lower.includes('alerta')) {
      return `${report.problemsText} Se você quiser minha sugestão: ${report.recommendation.reason}`;
    }
    if (lower.includes('pensando') || lower.includes('mente') || lower.includes('sentindo') || lower.includes('como estão') || lower.includes('como estao')) {
      const lines = report.moodSnapshot.map((m) => `• ${m.name} (${m.node}): “${m.thought}”`);
      return `Escuto todas agora sem que desconfiem:\n${lines.join('\n')}`;
    }
    if (lower.includes('reserva') || lower.includes('pronta') || lower.includes('faltam') || lower.includes('quantas')) {
      const sample = colony.preparedPool.slice(0, 5).map((p) => `${p.name} (${p.casteLabel})`).join(', ');
      return `Há ${colony.ants.length} formigas conscientes caminhando agora e ${colony.preparedPool.length} ainda guardadas prontas para eu inserir (40 no total). Próximas na fila: ${sample || 'nenhuma'}.`;
    }

    return `${report.problemsText}\n${report.weatherNote}\nVocê pode me perguntar o que elas pensam, pedir a previsão, ou ordenar algo como “insira 3 formigas”, “traga uma soldada na guarita” ou “desperte a ${colony.preparedPool[0]?.name || 'próxima'}”.`;
  }
}
