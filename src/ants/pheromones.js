// Edge-based colony pheromone field (food, home, alarm, repair) with rain washout
// and live 3D glowing trail particle rendering for Natural, Pheromone, and Infrared lenses.

import * as THREE from 'three';
import { EDGES, NODES, evalTunnelFloorPose, getSurfaceY } from '../world/constants.js';

function createSoftDotTexture() {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.38, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.72, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export class PheromoneField {
  constructor(scene) {
    this.scene = scene;
    this.values = new Map();
    EDGES.forEach((e) => {
      this.values.set(e.id, { food: 0.08, home: 0.14, alarm: 0, repair: 0 });
    });

    this.mode = 'natural'; // 'natural' | 'pheromone' | 'infrared'

    // Pre-allocate points seated smoothly along the exact walkable tunnel floor & surface routes
    const samplesPerEdge = 8;
    this.samples = [];
    for (const edge of EDGES) {
      for (let i = 1; i < samplesPerEdge; i++) {
        const t = i / samplesPerEdge;
        let x, y, z;
        if (edge.tunnel) {
          const p = evalTunnelFloorPose(edge, t);
          x = p.x;
          y = p.y + (edge.surfaceEntry ? 0.0 : 0.08);
          z = p.z + 0.04;
        } else {
          const na = NODES[edge.a];
          const nb = NODES[edge.b];
          x = na.x + (nb.x - na.x) * t;
          z = na.z + (nb.z - na.z) * t;
          y = getSurfaceY(x, z) + 0.07;
        }
        this.samples.push({ edgeId: edge.id, x, y, z, jitter: (Math.random() - 0.5) * 0.1 });
      }
    }

    const n = this.samples.length;
    this.positions = new Float32Array(n * 3);
    this.colors = new Float32Array(n * 3);
    this.samples.forEach((s, i) => {
      this.positions[i * 3] = s.x + s.jitter;
      this.positions[i * 3 + 1] = s.y;
      this.positions[i * 3 + 2] = s.z;
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.dotTex = createSoftDotTexture();
    this.mat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.dotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.14,
      alphaTest: 0.02,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.points = new THREE.Points(geo, this.mat);
    scene.add(this.points);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'pheromone') {
      this.mat.size = 0.52;
      this.mat.opacity = 0.82;
    } else if (mode === 'infrared') {
      this.mat.size = 0.44;
      this.mat.opacity = 0.68;
    } else {
      this.mat.size = 0.22;
      this.mat.opacity = 0.14;
    }
  }

  deposit(edgeId, type, amount) {
    const rec = this.values.get(edgeId);
    if (!rec) return;
    rec[type] = Math.min(1.0, rec[type] + amount);
  }

  get(edgeId, type) {
    const rec = this.values.get(edgeId);
    return rec ? rec[type] : 0;
  }

  washOut(factor = 0.5) {
    this.values.forEach((rec) => {
      rec.food *= 1 - factor;
      rec.home *= 1 - factor * 0.65;
    });
  }

  update(dt, worldState) {
    // Rain washes away surface/trail pheromones aggressively (causes lost ants!)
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
      if (colSev > 0.12) {
        rec.repair = Math.min(1, rec.repair + dt * 0.35);
      } else {
        rec.repair = Math.max(0, rec.repair - dt * repairDecay);
      }
    });

    // Throttle GPU vertex-color upload to ~6 Hz (massive mobile perf win!)
    this.uploadAccum = (this.uploadAccum || 0) + dt;
    if (this.uploadAccum < 0.16 && this.initializedColors) return;
    this.uploadAccum = 0;
    this.initializedColors = true;

    const colAttr = this.points.geometry.attributes.color;
    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      const rec = this.values.get(s.edgeId);
      let r = 0, g = 0, b = 0;

      if (rec.alarm > 0.08) {
        r += rec.alarm * 1.0;
        g += rec.alarm * 0.22;
        b += rec.alarm * 0.15;
      }
      if (rec.repair > 0.08) {
        r += rec.repair * 0.92;
        g += rec.repair * 0.45;
        b += rec.repair * 0.15;
      }
      if (rec.food > 0.06) {
        r += rec.food * 0.92;
        g += rec.food * 0.72;
        b += rec.food * 0.22;
      }
      if (this.mode !== 'natural' && rec.home > 0.08) {
        r += rec.home * 0.22;
        g += rec.home * 0.65;
        b += rec.home * 0.82;
      }

      colAttr.setXYZ(i, Math.min(1, r), Math.min(1, g), Math.min(1, b));
    }
    colAttr.needsUpdate = true;
  }

  syncFromServer(data, dt = 0.03) {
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
    this.uploadAccum = (this.uploadAccum || 0) + dt;
    if (this.uploadAccum < 0.16 && this.initializedColors) return;
    this.uploadAccum = 0;
    this.initializedColors = true;

    const colAttr = this.points.geometry.attributes.color;
    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      const rec = this.values.get(s.edgeId);
      let r = 0, g = 0, b = 0;
      if (rec.alarm > 0.08) { r += rec.alarm; g += rec.alarm * 0.22; b += rec.alarm * 0.15; }
      if (rec.repair > 0.08) { r += rec.repair * 0.92; g += rec.repair * 0.45; b += rec.repair * 0.15; }
      if (rec.food > 0.06) { r += rec.food * 0.92; g += rec.food * 0.72; b += rec.food * 0.22; }
      if (this.mode !== 'natural' && rec.home > 0.08) { r += rec.home * 0.22; g += rec.home * 0.65; b += rec.home * 0.82; }
      colAttr.setXYZ(i, Math.min(1, r), Math.min(1, g), Math.min(1, b));
    }
    colAttr.needsUpdate = true;
  }
}
