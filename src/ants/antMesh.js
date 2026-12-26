// Articulated 3D ant geometry with unique painted chitin texture, biologist marker dot,
// opening mandibles, twitching elbowed antennae, caste silhouettes, nectar glow gaster,
// carried load prop (food/clay/egg/fungus/waste), and 6 animated 2-segment legs (tripod gait).

import * as THREE from 'three';
import { createAntSkinTexture } from '../world/textures.js';

// Shared low-poly smooth geometries for performance
const headGeo = new THREE.SphereGeometry(0.115, 12, 10);
const eyeGeo = new THREE.SphereGeometry(0.028, 7, 6);
const thoraxGeo = new THREE.CapsuleGeometry(0.072, 0.15, 6, 10);
const nodeGeo = new THREE.SphereGeometry(0.044, 7, 6);
const gasterGeo = new THREE.SphereGeometry(0.155, 14, 12);
const mandGeo = new THREE.ConeGeometry(0.026, 0.11, 5);
const legUpperGeo = new THREE.CylinderGeometry(0.011, 0.014, 0.17, 5);
legUpperGeo.translate(0, -0.085, 0);
const legLowerGeo = new THREE.CylinderGeometry(0.008, 0.01, 0.19, 5);
legLowerGeo.translate(0, -0.095, 0);
const antSegGeo = new THREE.CylinderGeometry(0.007, 0.009, 0.14, 4);
antSegGeo.translate(0, 0.07, 0);
const dotGeo = new THREE.SphereGeometry(0.032, 7, 6);
const loadGeo = new THREE.DodecahedronGeometry(0.075, 0);

const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0b0909, roughness: 0.12, metalness: 0.35 });

export function createAntMesh(identity) {
  const { skin, caste } = identity;
  const root = new THREE.Group();
  root.userData.antId = identity.id;

  const tex = createAntSkinTexture(skin);
  const chitinMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: skin.roughness,
    metalness: 0.18,
    emissive: new THREE.Color(skin.primaryHex),
    emissiveIntensity: caste === 'rainha' ? 0.16 : 0.06
  });

  const legMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.secondaryHex).lerp(new THREE.Color(skin.primaryHex), 0.35),
    roughness: 0.45,
    metalness: 0.1
  });

  // Inner body pivot oriented facing +X so movement yaw is clean
  const body = new THREE.Group();
  body.scale.setScalar(skin.scale);
  root.add(body);

  // Subtle thorax spine/volume
  const thorax = new THREE.Mesh(thoraxGeo, chitinMat);
  thorax.rotation.z = Math.PI / 2;
  thorax.position.set(0, 0.14, 0);
  thorax.scale.set(0.95, 1.0, 0.92);
  thorax.castShadow = true;
  body.add(thorax);

  // Biologist paint dot on dorsal thorax (spot individual named ants easily!)
  const dotMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.markerColor),
    roughness: 0.35,
    emissive: new THREE.Color(skin.markerColor),
    emissiveIntensity: 0.18
  });
  const markerDot = new THREE.Mesh(dotGeo, dotMat);
  markerDot.position.set(0.02, 0.215, 0);
  markerDot.scale.set(1.05, 0.45, 0.88);
  body.add(markerDot);

  // Invisible larger hit sphere for effortless mouse picking / clicking
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 0.18, 0);
  hitMesh.userData.antId = identity.id;
  body.add(hitMesh);

  // Petiole waist node
  const petiole = new THREE.Mesh(nodeGeo, legMat);
  petiole.position.set(-0.14, 0.13, 0);
  body.add(petiole);

  // Gaster / Abdomen (with subtle warm amber glow when carrying nectar/well-fed!)
  const gasterMat = chitinMat.clone();
  const gaster = new THREE.Mesh(gasterGeo, gasterMat);
  gaster.position.set(-0.31, 0.16, 0);
  gaster.scale.set(1.22 * skin.abdomenScale, 0.88 * skin.abdomenScale, 0.88 * skin.abdomenScale);
  gaster.castShadow = true;
  body.add(gaster);

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0.16, 0.16, 0);
  headPivot.scale.setScalar(skin.headScale);
  body.add(headPivot);

  const head = new THREE.Mesh(headGeo, chitinMat);
  head.scale.set(1.12, 0.88, 0.94);
  head.castShadow = true;
  headPivot.add(head);

  // Compound eyes
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(0.055, 0.022, 0.088);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.088;
  headPivot.add(eyeL, eyeR);

  // Mandibles (articulated pincers)
  const mandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.stripeHex).lerp(new THREE.Color('#28140e'), 0.45),
    roughness: 0.35
  });
  const mandL = new THREE.Mesh(mandGeo, mandMat);
  mandL.position.set(0.125, -0.032, 0.042);
  mandL.rotation.set(0.12, -0.35, -Math.PI / 2);
  mandL.scale.setScalar(skin.mandibleScale);

  const mandR = new THREE.Mesh(mandGeo, mandMat);
  mandR.position.set(0.125, -0.032, -0.042);
  mandR.rotation.set(-0.12, 0.35, -Math.PI / 2);
  mandR.scale.setScalar(skin.mandibleScale);
  headPivot.add(mandL, mandR);

  // Elbowed Antennae
  const antL = new THREE.Group();
  antL.position.set(0.09, 0.04, 0.045);
  const scapeL = new THREE.Mesh(antSegGeo, legMat);
  scapeL.rotation.set(0.35, 0, -1.05);
  const funicL = new THREE.Mesh(antSegGeo, legMat);
  funicL.position.set(0.11, 0.06, 0.04);
  funicL.rotation.set(0.12, 0, -1.85 * skin.antennaCurl * 0.72);
  antL.add(scapeL, funicL);

  const antR = new THREE.Group();
  antR.position.set(0.09, 0.04, -0.045);
  const scapeR = new THREE.Mesh(antSegGeo, legMat);
  scapeR.rotation.set(-0.35, 0, -1.05);
  const funicR = new THREE.Mesh(antSegGeo, legMat);
  funicR.position.set(0.11, 0.06, -0.04);
  funicR.rotation.set(-0.12, 0, -1.85 * skin.antennaCurl * 0.72);
  antR.add(scapeR, funicR);
  headPivot.add(antL, antR);

  // Carried load prop right in front of mandibles
  const loadMat = new THREE.MeshStandardMaterial({ color: 0xf4bd3b, roughness: 0.6 });
  const loadMesh = new THREE.Mesh(loadGeo, loadMat);
  loadMesh.position.set(0.19, -0.01, 0);
  loadMesh.visible = false;
  headPivot.add(loadMesh);

  // 6 Articulated Legs (3 pairs: front, mid, rear)
  const legs = [];
  const xOffsets = [0.075, -0.01, -0.095];
  const spreadZ = [0.062, 0.07, 0.062];
  for (let side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const hip = new THREE.Group();
      hip.position.set(xOffsets[i], 0.115, side * spreadZ[i]);
      const baseAngleZ = i === 0 ? 0.48 : i === 1 ? 0.0 : -0.48;
      const baseAngleX = side * 0.85;
      hip.rotation.set(baseAngleX, 0, baseAngleZ);

      const upper = new THREE.Mesh(legUpperGeo, legMat);
      const knee = new THREE.Group();
      knee.position.set(0, -0.16, 0);
      knee.rotation.x = side * -0.58;
      const lower = new THREE.Mesh(legLowerGeo, legMat);
      knee.add(lower);
      upper.add(knee);
      hip.add(upper);
      body.add(hip);

      // Alternating tripod gait phase!
      const tripod = (i + (side > 0 ? 0 : 1)) % 2;
      legs.push({ hip, knee, baseAngleZ, baseAngleX, side, tripod, idx: i });
    }
  }

  // Subtle selection ring (only shown when player clicks/follows this ant)
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.45, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf4c76b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.02;
  ringMesh.visible = false;
  root.add(ringMesh);

  // Subtle lost/alarm status halo dot above head (diegetic, clean, no emoji!)
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xe05144, visible: false });
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), beaconMat);
  beacon.position.set(0, 0.62 * skin.scale, 0);
  root.add(beacon);

  const loadColors = {
    food: 0xf2b949,
    seed: 0xd1b379,
    honeydew: 0xffd97d,
    clay: 0xa44b30,
    waste: 0x4b4232,
    fungus: 0xe6dcc2,
    egg: 0xfbf4e4,
    water: 0x6ec3d9
  };

  function animate(dt, time, speed, state) {
    // Tripod gait frequency scaled to movement velocity
    const isMoving = speed > 0.08;
    const freq = isMoving ? 10.5 + speed * 4.2 : 2.1;
    const amp = isMoving ? (state.hp < 50 ? 0.28 : 0.42) : 0.03;
    const limpBias = state.hp < 50 ? Math.sin(time * 7 + skin.seed) * 0.14 : 0;

    for (let i = 0; i < legs.length; i++) {
      const lg = legs[i];
      const phase = time * freq + (lg.tripod ? Math.PI : 0) + (lg.idx * 0.35);
      const swing = Math.sin(phase) * amp;
      const lift = Math.max(0, Math.cos(phase)) * (isMoving ? 0.24 : 0.0);
      lg.hip.rotation.z = lg.baseAngleZ + swing;
      lg.hip.rotation.x = lg.baseAngleX + lg.side * (lift - (lg.idx === 1 ? limpBias : 0));
      lg.knee.rotation.x = lg.side * (-0.58 - lift * 0.6);
    }

    // Antenna sampling twitch (faster when lost or alarmed!)
    const twitchRate = state.isLost || state.task === 'DEFEND' ? 14 : 4.5;
    const twitchAmp = state.isLost ? 0.45 : 0.18;
    antL.rotation.y = Math.sin(time * twitchRate + skin.seed) * twitchAmp;
    antR.rotation.y = -Math.sin(time * twitchRate * 1.15 + skin.seed + 1.1) * twitchAmp;
    antL.rotation.z = Math.cos(time * twitchRate * 0.8 + skin.seed) * 0.14;
    antR.rotation.z = Math.cos(time * twitchRate * 0.9 + skin.seed + 0.5) * 0.14;

    // Mandible opening during digging/carrying/fighting/trophallaxis
    const jawOpen = state.task === 'DEFEND' || state.task === 'EXCAVATE' || state.task === 'CLEAR_BLOCK'
      ? 0.32 + Math.abs(Math.sin(time * 12)) * 0.35
      : state.carrying ? 0.18 : 0.04;
    mandL.rotation.y = -0.35 - jawOpen;
    mandR.rotation.y = 0.35 + jawOpen;

    // Head subtle nod & breathing gaster pulse
    headPivot.rotation.z = state.isLost ? Math.sin(time * 6) * 0.18 : Math.sin(time * 2.4 + skin.seed) * 0.04;
    body.position.y = Math.sin(time * (isMoving ? 18 : 2.5) + skin.seed) * (isMoving ? 0.016 : 0.008);

    // Carried item
    if (state.carrying) {
      loadMesh.visible = true;
      loadMat.color.setHex(loadColors[state.carrying] || 0xf2b949);
      loadMesh.scale.setScalar(state.carrying === 'egg' ? 0.85 : state.carrying === 'clay' ? 1.1 : 1.0);
    } else {
      loadMesh.visible = false;
    }

    // Subtle gaster sheen/warmth when well-fed with nectar or during trophallaxis
    if (state.task === 'TROPHALLAXIS') {
      gasterMat.emissive.setHex(0xf2a93b);
      gasterMat.emissiveIntensity = 0.42 + Math.sin(time * 10) * 0.2;
    } else if (state.hunger < 25) {
      gasterMat.emissive.set(skin.primaryHex);
      gasterMat.emissiveIntensity = 0.16;
    } else {
      gasterMat.emissive.set(skin.primaryHex);
      gasterMat.emissiveIntensity = caste === 'rainha' ? 0.18 : 0.06;
    }

    // Diegetic beacon for LOST / ALARM / SELECTED
    if (state.isLost) {
      beaconMat.visible = true;
      beaconMat.color.setHex(0x52b6d9);
      beacon.position.y = 0.62 * skin.scale + Math.sin(time * 5) * 0.08;
      beacon.rotation.y += dt * 3;
    } else if (state.task === 'DEFEND') {
      beaconMat.visible = true;
      beaconMat.color.setHex(0xe0483a);
      beacon.position.y = 0.62 * skin.scale + Math.sin(time * 9) * 0.05;
      beacon.rotation.y += dt * 6;
    } else {
      beaconMat.visible = false;
    }

    // Infrared lens boost so ants glow thermally!
    if (state.infraredMode) {
      chitinMat.emissive.setHex(caste === 'rainha' ? 0xffe47a : state.task === 'DEFEND' ? 0xff4b3a : 0xff9a3d);
      chitinMat.emissiveIntensity = 0.72 + (100 - state.fatigue) * 0.002;
    }
  }

  return {
    root,
    body,
    ringMesh,
    chitinMat,
    gasterMat,
    animate,
    dispose: () => {
      tex.dispose();
      chitinMat.dispose();
      gasterMat.dispose();
      legMat.dispose();
      dotMat.dispose();
      mandMat.dispose();
      loadMat.dispose();
    }
  };
}
