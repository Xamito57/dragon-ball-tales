// Autonomous articulated 3D intruders (Besouro Cascudo / Aranha-de-Jardim / Lacraia)
// that periodically enter the surface foraging ground, forcing ants to sound alarm pheromones
// and soldiers to coordinate interception.

import * as THREE from 'three';
import { getSurfaceY, NODES } from './constants.js';

const SPECIES = [
  { name: 'Besouro Cascudo', fem: false, color: 0x1e2c26, accent: 0x4b7561, legs: 6, hp: 100, speed: 1.55, scale: 1.15 },
  { name: 'Aranha-de-Jardim', fem: true, color: 0x4e3927, accent: 0xa17648, legs: 8, hp: 85, speed: 2.1, scale: 1.0 },
  { name: 'Lacraia de Folha', fem: true, color: 0x7c3621, accent: 0xc97b3e, legs: 10, hp: 110, speed: 1.85, scale: 1.08 }
];

export class PredatorSystem {
  constructor(scene, logEvent) {
    this.scene = scene;
    this.logEvent = logEvent;
    this.active = false;
    this.species = null;
    this.hp = 0;
    this.maxHp = 100;
    this.pos = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.phase = 'approach'; // 'approach' | 'prowl' | 'retreat'
    this.timer = 0;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.legs = [];
    scene.add(this.group);
  }

  buildMesh(spec) {
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m?.dispose());
        else obj.material?.dispose();
      }
    });
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.legs = [];

    const bodyMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: 0.34,
      metalness: 0.25
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accent,
      roughness: 0.45,
      metalness: 0.15
    });

    const body = new THREE.Group();
    body.scale.setScalar(spec.scale);

    const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), bodyMat);
    carapace.scale.set(1.45, 0.58, 0.92);
    carapace.position.y = 0.28;
    carapace.castShadow = true;
    body.add(carapace);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), accentMat);
    head.position.set(0.55, 0.22, 0);
    body.add(head);

    // Pincers
    const pGeo = new THREE.ConeGeometry(0.06, 0.28, 5);
    const pL = new THREE.Mesh(pGeo, accentMat);
    pL.position.set(0.76, 0.18, 0.13);
    pL.rotation.set(0, -0.3, -Math.PI / 2);
    const pR = pL.clone();
    pR.position.z = -0.13;
    pR.rotation.y = 0.3;
    body.add(pL, pR);

    // Articulated legs
    const legGeo = new THREE.CylinderGeometry(0.025, 0.018, 0.48, 5);
    legGeo.translate(0, -0.24, 0);
    const perSide = spec.legs / 2;
    for (const side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const leg = new THREE.Mesh(legGeo, bodyMat);
        const x = 0.32 - (i / Math.max(1, perSide - 1)) * 0.72;
        leg.position.set(x, 0.22, side * 0.34);
        leg.rotation.x = side * 0.95;
        body.add(leg);
        this.legs.push({ mesh: leg, side, idx: i });
      }
    }

    this.group.add(body);
  }

  spawn(forcedIndex = null) {
    if (this.active) return false;
    const spec = SPECIES[forcedIndex !== null ? forcedIndex % SPECIES.length : Math.floor(Math.random() * SPECIES.length)];
    this.species = spec;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.active = true;
    this.phase = 'approach';
    this.timer = 26;

    this.buildMesh(spec);
    const gate = NODES.S_PREDATOR_GATE;
    this.pos.set(gate.x + 1.2, getSurfaceY(gate.x + 1.2, gate.z), gate.z);
    const food = NODES.S_FOOD_FRUIT;
    this.target.set(food.x - 1.0, getSurfaceY(food.x - 1.0, food.z), food.z);
    this.group.visible = true;
    this.group.position.copy(this.pos);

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

  update(dt, time) {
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
      this.group.position.copy(this.pos);
      this.group.rotation.y = Math.atan2(-dz, dx);
    } else if (this.phase === 'approach') {
      this.phase = 'prowl';
      // Prowl between food and crossroad
      const next = NODES.S_CROSSROAD;
      this.target.set(next.x + 2.5, next.y, next.z + 0.5);
    } else if (this.phase === 'prowl') {
      const alt = Math.random() < 0.5 ? NODES.S_FOOD_FRUIT : NODES.S_FOOD_SEEDS;
      this.target.set(alt.x + (Math.random() - 0.5) * 2.5, alt.y, alt.z + (Math.random() - 0.5) * 2.2);
    } else if (this.phase === 'retreat') {
      this.active = false;
      this.group.visible = false;
    }

    // Leg scuttle animation
    this.legs.forEach((l) => {
      l.mesh.rotation.z = Math.sin(time * 16 + l.idx * 1.4 + (l.side > 0 ? 0 : Math.PI)) * 0.35;
    });
  }

  syncFromServer(data, dt, time) {
    if (!data || !data.active) {
      this.active = false;
      this.species = null;
      this.group.visible = false;
      return;
    }
    const spec = SPECIES[(Number(data.speciesIdx) || 0) % SPECIES.length];
    if (!this.active || !this.species || this.species.name !== spec.name) {
      this.buildMesh(spec);
      this.pos.set(data.pos.x, data.pos.y, data.pos.z);
    }
    this.active = true;
    this.species = spec;
    this.hp = Number(data.hp) || spec.hp;
    this.maxHp = Number(data.maxHp) || spec.hp;
    this.phase = data.phase || 'prowl';
    this.group.visible = true;

    const k = Math.min(1, Math.max(0, dt * 8));
    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    this.pos.x += (data.pos.x - this.pos.x) * k;
    this.pos.z += (data.pos.z - this.pos.z) * k;
    this.pos.y = getSurfaceY(this.pos.x, this.pos.z);
    this.group.position.copy(this.pos);
    const dx = this.pos.x - prevX;
    const dz = this.pos.z - prevZ;
    if (Math.hypot(dx, dz) > 0.002) {
      this.group.rotation.y = Math.atan2(-dz, dx);
    }
    this.legs.forEach((l) => {
      l.mesh.rotation.z = Math.sin(time * 16 + l.idx * 1.4 + (l.side > 0 ? 0 : Math.PI)) * 0.35;
    });
  }
}
