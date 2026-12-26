// Edge-based colony pheromone field (food, home, alarm, repair) with rain washout
// and live 3D glowing trail particle rendering for Natural, Pheromone, and Infrared lenses.

import * as THREE from 'three';
import { EDGES, NODES, evalTunnelCurve, getSurfaceY } from '../world/constants.js';

export class PheromoneField {
  constructor(scene) {
    this.scene = scene;
    this.values = new Map();
    EDGES.forEach((e) => {
      this.values.set(e.id, { food: 0.08, home: 0.14, alarm: 0, repair: 0 });
    });

    this.mode = 'natural'; // 'natural' | 'pheromone' | 'infrared'

    // Pre-allocate points along every edge for crisp real-time rendering
    const samplesPerEdge = 8;
    this.samples = [];
    for (const edge of EDGES) {
      for (let i = 1; i < samplesPerEdge; i++) {
        const t = i / samplesPerEdge;
        let x, y, z;
        if (edge.tunnel) {
          const p = evalTunnelCurve(edge, t);
          x = p.x;
          y = p.y - edge.r * 0.45;
          z = p.z + 0.12;
        } else {
          const na = NODES[edge.a];
          const nb = NODES[edge.b];
          x = na.x + (nb.x - na.x) * t;
          z = na.z + (nb.z - na.z) * t;
          y = getSurfaceY(x, z) + 0.09;
        }
        this.samples.push({ edgeId: edge.id, x, y, z, jitter: (Math.random() - 0.5) * 0.16 });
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

    this.mat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.points = new THREE.Points(geo, this.mat);
    scene.add(this.points);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'pheromone') {
      this.mat.size = 0.46;
      this.mat.opacity = 0.88;
    } else if (mode === 'infrared') {
      this.mat.size = 0.42;
      this.mat.opacity = 0.72;
    } else {
      this.mat.size = 0.2;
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
}
