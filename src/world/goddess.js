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

    // Lightweight glowing resin material
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf4cf84,
      emissive: 0x8f5d22,
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.2,
      transparent: true,
      opacity: 0.68,
      depthWrite: false
    });

    this.wingMat = new THREE.MeshBasicMaterial({
      color: 0xfff0cc,
      transparent: true,
      opacity: 0.24,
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

  // Generate a concise omniscient real-time briefing in Mirá's voice
  buildOmniscientReport(colony, worldState, predator, chronicle, archive = null) {
    const ants = colony.ants;
    const summary = colony.getSummary();
    const activeProblems = [];

    if (predator.active && predator.phase !== 'retreat') {
      activeProblems.push(`${predator.species.name} (${Math.round(predator.hp)} HP)`);
    }
    const colIds = Object.keys(worldState.collapses);
    if (colIds.length) activeProblems.push(`${colIds.length} túnel(eis) caído(s)`);
    if (worldState.entranceBlock > 0.2) activeProblems.push('folha no olheiro');
    if (worldState.floodLevel > 0.45) activeProblems.push(`infiltração ${Math.round(worldState.floodLevel * 100)}%`);
    if (worldState.moldLevel > 0.4) activeProblems.push('bolor na manga');

    const lost = ants.filter((a) => a.isLost);
    if (lost.length) activeProblems.push(`${lost.map((a) => a.name).join(', ')} sem trilha`);

    const moodSnapshot = ants.slice(0, 8).map((a) => ({
      id: a.id,
      name: a.name,
      caste: a.identity.casteLabel,
      node: a.currentNodeId,
      thought: a.getBubble().text,
      fullThought: a.thought,
      decision: a.decision
    }));

    const recommendation = this.chooseContextualRoleAndChamber(worldState, predator, ants);
    const totalEntries = archive
      ? archive.getAllFiles().reduce((s, f) => s + f.entries.length, 0)
      : 0;

    return {
      totalActive: summary.total,
      preparedCount: summary.prepared,
      totalEntries,
      problemsText: activeProblems.length
        ? `Alertas: ${activeProblems.join(' · ')}.`
        : 'Galerias calmas.',
      weatherNote: `D${worldState.day} ${worldState.getFormattedClock()} · ${Math.round(worldState.temperature)}°C · Despensa ${Math.round(worldState.foodStore)} · Fungo ${Math.round(worldState.fungusHealth)}%`,
      recommendation,
      moodSnapshot,
      recentWhisper: chronicle[0] ? chronicle[0].text : ''
    };
  }

  // Decide the smartest contextual insertion slot & caste if the user asks Mirá to place ants "pelo contexto"
  chooseContextualRoleAndChamber(worldState, predator, ants) {
    if (predator.active && predator.phase !== 'retreat') {
      return { caste: 'soldada', chamber: 'C0', reason: 'Soldada na guarita contra o invasor.' };
    }
    if (Object.keys(worldState.collapses).length > 0 || worldState.entranceBlock > 0.25) {
      return { caste: 'escavadora', chamber: 'C0', reason: 'Escavadora na guarita para liberar passagem.' };
    }
    if (worldState.floodLevel > 0.5) {
      return { caste: 'baba', chamber: 'C3', reason: 'Babá no berçário para proteger ovos.' };
    }
    if (worldState.foodStore < 34) {
      return { caste: 'forrageira', chamber: 'C1', reason: 'Forrageira na despensa.' };
    }
    if (worldState.fungusHealth < 58) {
      return { caste: 'jardineira', chamber: 'C2', reason: 'Jardineira na horta.' };
    }
    if (ants.length <= 4) {
      return { caste: 'forrageira', chamber: 'C2', reason: 'Reforçar coleta e horta.' };
    }
    return { caste: 'forrageira', chamber: 'C3', reason: 'Despertar no berçário.' };
  }

  // Respond concisely to questions, archive lookups, or insertion commands in Portuguese
  handlePrompt(rawText, colony, worldState, predator, chronicle, onBeacon, archive = null) {
    const text = rawText.trim();
    const lower = text.toLowerCase();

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

      if (inserted.length === 0) return 'Todas as 40 já estão ativas.';
      const names = inserted.slice(0, 6).map((a) => a.name).join(', ');
      const extra = inserted.length > 6 ? ` +${inserted.length - 6}` : '';
      return `Inseridas em ${targetChamber}: ${names}${extra}.`;
    }

    // Check if the observer is asking about a specific ant's archive file!
    if (archive) {
      const file = archive.findByName(lower);
      if (file || lower.includes('arquivo') || lower.includes('falou') || lower.includes('registro')) {
        const target = file || archive.getFile(colony.ants[0]?.id);
        if (target && target.entries.length > 0) {
          const recent = target.entries.slice(-5).map((e) => `${e.time} [${e.kind}] ${e.text}`);
          return `${target.fileName} (${target.entries.length} reg.):\n${recent.join('\n')}`;
        }
        return 'Arquivo vazio ainda.';
      }
    }

    const report = this.buildOmniscientReport(colony, worldState, predator, chronicle, archive);
    if (lower.includes('tempo') || lower.includes('chuva') || lower.includes('clima')) {
      return `${worldState.getWeatherLabel()} · ${Math.round(worldState.temperature)}°C · giro em ~${Math.round(worldState.weatherTimer)}s.`;
    }
    if (lower.includes('risco') || lower.includes('perigo') || lower.includes('problema') || lower.includes('alerta')) {
      return `${report.problemsText} ${report.recommendation.reason}`;
    }
    if (lower.includes('pensando') || lower.includes('mente') || lower.includes('como estão') || lower.includes('como estao')) {
      const lines = report.moodSnapshot.map((m) => `• ${m.name}: “${m.thought}”`);
      return lines.join('\n');
    }
    if (lower.includes('reserva') || lower.includes('pronta') || lower.includes('quantas')) {
      const sample = colony.preparedPool.slice(0, 5).map((p) => p.name).join(', ');
      return `${colony.ants.length} ativas · ${colony.preparedPool.length} na reserva. Fila: ${sample || 'vazia'}.`;
    }

    return `${report.problemsText} ${report.totalEntries} registros nos arquivos. Ex: “insira 2 soldadas” ou “arquivo da ${colony.ants[0]?.name || 'Dona Amália'}”.`;
  }
}
