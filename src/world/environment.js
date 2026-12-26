// Dynamic Cerrado sky dome, golden-hour/moonlight lighting rig, swaying surface flora,
// mushrooms, floating dust motes, rain streaks, and optical lens modes (Natural / Infravermelho).

import * as THREE from 'three';
import { WORLD, getSurfaceY } from './constants.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildEnvironment(scene, terrarium) {
  const rand = mulberry32(5521);

  // --- 1. Atmospheric Sky Gradient Backdrop (large soft sphere) ---
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x4b728c) },
    uHorizonColor: { value: new THREE.Color(0xd9b38c) },
    uBottomColor: { value: new THREE.Color(0x1f1612) },
    uInfrared: { value: 0.0 }
  };
  const skyGeo = new THREE.SphereGeometry(120, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform float uInfrared;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h * 1.45, 0.0, 1.0), 0.72))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h * 2.2, 0.0, 1.0), 0.58));
        if (uInfrared > 0.5) {
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(0.06, 0.02, 0.12), vec3(0.24, 0.08, 0.22), lum);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  scene.fog = new THREE.FogExp2(0x2d221c, 0.0085);

  // --- 2. Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight(0xf6e6d0, 0x3b261d, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffdca6, 2.35);
  sunLight.position.set(18, 22, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 65;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);

  // Soft oblique rim light on cutaway clay & ant chitin silhouettes
  const rimLight = new THREE.DirectionalLight(0xd9e8f2, 0.62);
  rimLight.position.set(-18, 10, 20);
  scene.add(rimLight);

  // Subtle ambient floor bounce so underside of cutaway isn't crushed black
  const ambientFill = new THREE.AmbientLight(0x8c6d56, 0.34);
  scene.add(ambientFill);

  // --- 3. Swaying Grass Tufts, Dry Fallen Leaves & Tiny Mushrooms ---
  const grassGroup = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x5c7f3b,
    roughness: 0.78,
    side: THREE.DoubleSide
  });
  const dryBladeMat = new THREE.MeshStandardMaterial({
    color: 0xa08145,
    roughness: 0.84,
    side: THREE.DoubleSide
  });

  const blades = [];
  const bladeGeo = new THREE.ConeGeometry(0.065, 1.35, 3);
  bladeGeo.translate(0, 0.675, 0);

  for (let i = 0; i < 160; i++) {
    const x = WORLD.minX + 0.5 + rand() * (WORLD.maxX - WORLD.minX - 1.0);
    const z = WORLD.minZ + 0.4 + rand() * (WORLD.frontZ - WORLD.minZ - 1.4);
    // Keep main foraging trail, mound top, and dew pool relatively open
    if (Math.hypot(x + 6.2, z - 2.8) < 2.2) continue;
    if (Math.hypot(x - 0.9, z + 2.2) < 1.9) continue;
    if (Math.hypot(x - 8.6, z - 0.9) < 1.6) continue;
    // Concentrate lush blades toward back ridge & flanks
    if (z > 1.2 && rand() < 0.68) continue;

    const y = getSurfaceY(x, z);
    const b = new THREE.Mesh(bladeGeo, rand() < 0.28 ? dryBladeMat : bladeMat);
    const h = 0.55 + rand() * 1.15;
    b.position.set(x, y - 0.04, z);
    b.scale.set(0.8 + rand() * 0.6, h, 0.4);
    const baseRotX = (rand() - 0.5) * 0.38;
    const baseRotZ = (rand() - 0.5) * 0.44;
    b.rotation.set(baseRotX, rand() * Math.PI * 2, baseRotZ);
    grassGroup.add(b);
    blades.push({ mesh: b, baseRotX, baseRotZ, phase: rand() * Math.PI * 2 });
  }
  scene.add(grassGroup);

  // Tiny wild mushrooms near stump & damp rocks
  const capMat = new THREE.MeshStandardMaterial({ color: 0xc97b4c, roughness: 0.7 });
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.8 });
  [
    [-10.4, -0.6, 0.22],
    [-10.0, -0.9, 0.16],
    [-3.1, -0.3, 0.18],
    [10.1, -4.6, 0.2]
  ].forEach(([mx, mz, sc]) => {
    const g = new THREE.Group();
    const y = getSurfaceY(mx, mz);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(sc * 0.24, sc * 0.34, sc * 1.6, 7), stalkMat);
    st.position.y = sc * 0.8;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(sc, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
    cap.position.y = sc * 1.5;
    g.add(st, cap);
    g.position.set(mx, y - 0.02, mz);
    scene.add(g);
  });

  // Scattered fallen ipê/dry twigs on surface
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x5d3f2b, roughness: 0.92 });
  for (let i = 0; i < 18; i++) {
    const x = WORLD.minX + 1.5 + rand() * (WORLD.maxX - WORLD.minX - 3);
    const z = WORLD.minZ + 1.0 + rand() * (WORLD.frontZ - WORLD.minZ - 2.2);
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.9 + rand() * 1.4, 5), twigMat);
    tw.position.set(x, getSurfaceY(x, z) + 0.04, z);
    tw.rotation.set(Math.PI * 0.5 + (rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.2);
    tw.castShadow = true;
    scene.add(tw);
  }

  // --- 4. Floating Golden Dust Motes / Pollen ---
  const moteCount = 90;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * 32;
    motePos[i * 3 + 1] = -3 + rand() * 12;
    motePos[i * 3 + 2] = -6 + rand() * 15;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xf7e1b5,
    size: 0.09,
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(dustMotes);

  // --- 5. Slanted 3D Rain Streaks (activated autonomously during storms) ---
  const rainCount = 420;
  const rainPos = new Float32Array(rainCount * 6);
  const rainVel = [];
  for (let i = 0; i < rainCount; i++) {
    const x = (rand() - 0.5) * 36;
    const y = rand() * 18;
    const z = -9 + rand() * 18;
    const len = 0.8 + rand() * 0.65;
    rainVel.push({ x, y, z, speed: 15 + rand() * 9, len });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xbad6e6,
    transparent: true,
    opacity: 0.0
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainLines);

  // --- 6. Update loop: day-night lighting, weather, wind & optical lens ---
  let lensMode = 'natural';

  function setLensMode(mode) {
    lensMode = mode;
    skyUniforms.uInfrared.value = mode === 'infrared' ? 1.0 : 0.0;
    terrarium.glassPane.visible = mode !== 'infrared';
    if (mode === 'infrared') {
      // Honor antialgorithm rolled seed: false-color infrared scientific lens!
      terrarium.cutawayMat.color.setHex(0x6d336a);
      terrarium.surfaceMat.color.setHex(0x883b5c);
      bladeMat.color.setHex(0xf2a7c3);
      dryBladeMat.color.setHex(0xd46a88);
      scene.fog.color.setHex(0x160a1e);
    } else if (mode === 'pheromone') {
      terrarium.cutawayMat.color.setHex(0x9e8b82);
      terrarium.surfaceMat.color.setHex(0x8a7d75);
      bladeMat.color.setHex(0x3f5432);
      dryBladeMat.color.setHex(0x6b5c42);
      scene.fog.color.setHex(0x191518);
    } else {
      terrarium.cutawayMat.color.setHex(0xffffff);
      terrarium.surfaceMat.color.setHex(0xffffff);
      bladeMat.color.setHex(0x5c7f3b);
      dryBladeMat.color.setHex(0xa08145);
      scene.fog.color.setHex(0x2d221c);
    }
  }

  const cDawnTop = new THREE.Color(0x5b6b8e);
  const cDawnHor = new THREE.Color(0xf0b182);
  const cNoonTop = new THREE.Color(0x4b7ea3);
  const cNoonHor = new THREE.Color(0xd9cdb8);
  const cDuskTop = new THREE.Color(0x393b61);
  const cDuskHor = new THREE.Color(0xd97d52);
  const cNightTop = new THREE.Color(0x0c111e);
  const cNightHor = new THREE.Color(0x1c2538);
  const cStormTop = new THREE.Color(0x2e3942);
  const cStormHor = new THREE.Color(0x5c6870);

  const tmpTop = new THREE.Color();
  const tmpHor = new THREE.Color();

  function update(dt, time, weatherState) {
    // Day hour 0..24
    const h = weatherState.hour;
    const sunAngle = ((h - 6) / 12) * Math.PI; // 6h rise, 12h zenith, 18h set
    const daylight = Math.max(0, Math.sin(sunAngle));
    const rain = weatherState.rainIntensity;

    sunLight.position.set(
      Math.cos(sunAngle) * 26,
      Math.max(4, Math.sin(sunAngle) * 28),
      15
    );

    if (h >= 5 && h < 9) {
      const t = (h - 5) / 4;
      tmpTop.copy(cNightTop).lerp(cDawnTop, Math.min(1, t * 2)).lerp(cNoonTop, Math.max(0, t - 0.5) * 2);
      tmpHor.copy(cNightHor).lerp(cDawnHor, Math.min(1, t * 2)).lerp(cNoonHor, Math.max(0, t - 0.5) * 2);
    } else if (h >= 9 && h < 16) {
      tmpTop.copy(cNoonTop);
      tmpHor.copy(cNoonHor);
    } else if (h >= 16 && h < 20) {
      const t = (h - 16) / 4;
      tmpTop.copy(cNoonTop).lerp(cDuskTop, Math.min(1, t * 1.4)).lerp(cNightTop, Math.max(0, t - 0.45) * 1.8);
      tmpHor.copy(cNoonHor).lerp(cDuskHor, Math.min(1, t * 1.4)).lerp(cNightHor, Math.max(0, t - 0.45) * 1.8);
    } else {
      tmpTop.copy(cNightTop);
      tmpHor.copy(cNightHor);
    }

    // Overcast rain dampening
    tmpTop.lerp(cStormTop, rain * 0.72);
    tmpHor.lerp(cStormHor, rain * 0.76);
    skyUniforms.uTopColor.value.copy(tmpTop);
    skyUniforms.uHorizonColor.value.copy(tmpHor);

    if (lensMode === 'natural') {
      scene.fog.color.copy(tmpHor).lerp(new THREE.Color(0x1e1612), 0.55);
    }

    // Light intensity balanced so cutaway chambers stay crisp even at night
    sunLight.intensity = (0.35 + daylight * 2.15) * (1 - rain * 0.5);
    sunLight.color.setHex(h > 16 || h < 8 ? 0xffba7a : 0xffebd0);
    hemiLight.intensity = (0.52 + daylight * 0.45) * (1 - rain * 0.25);

    // Subterranean chamber warm fill subtly boosts at night so players always see the ants!
    const nightBoost = 1 + (1 - daylight) * 0.42;
    terrarium.chamberLights.forEach((pl, i) => {
      const base = i === 4 ? 3.2 : i === 2 || i === 3 || i === 1 ? 2.1 : 1.45;
      pl.intensity = base * nightBoost * (lensMode === 'infrared' ? 1.55 : 1.0);
    });

    // Grass wind sway
    const windAmp = 0.06 + weatherState.wind * 0.24;
    for (let i = 0; i < blades.length; i++) {
      const bl = blades[i];
      bl.mesh.rotation.z = bl.baseRotZ + Math.sin(time * (1.8 + weatherState.wind * 3.0) + bl.phase) * windAmp;
      bl.mesh.rotation.x = bl.baseRotX + Math.cos(time * 1.4 + bl.phase) * windAmp * 0.5;
    }

    // Dust motes drift
    dustMotes.visible = rain < 0.35 && daylight > 0.15;
    if (dustMotes.visible) {
      const mp = moteGeo.attributes.position;
      for (let i = 0; i < moteCount; i++) {
        let x = mp.getX(i) + (0.08 + weatherState.wind * 0.35) * dt;
        let y = mp.getY(i) + Math.sin(time * 0.8 + i) * 0.08 * dt;
        if (x > 16) x = -16;
        if (y > 9) y = -3;
        mp.setXYZ(i, x, y, mp.getZ(i));
      }
      mp.needsUpdate = true;
    }

    // Rain streak physics
    rainMat.opacity = Math.min(0.62, rain * 0.72);
    rainLines.visible = rain > 0.05;
    if (rainLines.visible) {
      const rp = rainGeo.attributes.position;
      const windDrift = 2.5 + weatherState.wind * 6.0;
      for (let i = 0; i < rainCount; i++) {
        const rv = rainVel[i];
        rv.y -= rv.speed * dt;
        rv.x -= windDrift * dt;
        if (rv.y < -1) {
          rv.y = 14 + Math.random() * 5;
          rv.x = (Math.random() - 0.5) * 38 + 5;
        }
        const bi = i * 2;
        rp.setXYZ(bi, rv.x, rv.y, rv.z);
        rp.setXYZ(bi + 1, rv.x + windDrift * 0.04, rv.y + rv.len, rv.z);
      }
      rp.needsUpdate = true;
    }
  }

  return {
    update,
    setLensMode,
    sunLight,
    hemiLight
  };
}
