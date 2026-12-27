// Dynamic Cerrado sky dome, golden-hour/moonlight lighting rig, swaying surface flora,
// mushrooms, floating dust motes, rain streaks, and optical lens modes (Natural / Infravermelho).

import * as THREE from 'three';
import { WORLD, getSurfaceY } from './constants.js';
import { buildOpenWorld } from './openWorld.js';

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

export function buildEnvironment(scene, terrarium, isMobile = false) {
  const rand = mulberry32(5521);

  // --- 0. Expansive Brazilian Cerrado Open-World Landscape (nest stays exact same size!) ---
  const openWorld = buildOpenWorld(scene, isMobile);

  // --- 1. Atmospheric Sky Gradient Backdrop (vast sphere framing the open world) ---
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x4b728c) },
    uHorizonColor: { value: new THREE.Color(0xd9b38c) },
    uBottomColor: { value: new THREE.Color(0x1f1612) },
    uInfrared: { value: 0.0 }
  };
  const skyGeo = new THREE.SphereGeometry(280, 32, 20);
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
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        float ridge = 0.025 + sin(dir.x * 5.2 + dir.z * 3.1) * 0.018 + sin(dir.x * 11.4 - dir.z * 7.8) * 0.008;
        float hShifted = h - ridge * smoothstep(0.35, -0.05, abs(h));
        vec3 col = hShifted >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(hShifted * 1.4, 0.0, 1.0), 0.7))
          : mix(uHorizonColor * 0.78, uBottomColor, pow(clamp(-hShifted * 2.1, 0.0, 1.0), 0.56));
        float mist = exp(-pow(h * 7.5, 2.0)) * 0.14;
        col += uHorizonColor * mist;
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

  scene.fog = new THREE.FogExp2(0x2d221c, 0.0044);

  // --- 2. Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight(0xf6e6d0, 0x3b261d, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffdca6, 2.35);
  sunLight.position.set(18, 22, 16);
  sunLight.castShadow = !isMobile;
  if (!isMobile) {
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.left = -17;
    sunLight.shadow.camera.right = 17;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -14;
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 52;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.04;
    sunLight.shadow.radius = 2;
  }
  scene.add(sunLight);

  // Soft oblique rim light on cutaway clay & ant chitin silhouettes
  const rimLight = new THREE.DirectionalLight(0xd9e8f2, 0.55);
  rimLight.position.set(-18, 10, 20);
  scene.add(rimLight);

  // Subtle ambient floor bounce so underside of cutaway isn't crushed black
  const ambientFill = new THREE.AmbientLight(0x9a7a60, isMobile ? 0.58 : 0.42);
  scene.add(ambientFill);

  // --- 3. Swaying Grass Tufts (batched into 2 InstancedMeshes for 80x fewer draw calls!) ---
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0x5c7f3b, side: THREE.DoubleSide });
  const dryBladeMat = new THREE.MeshLambertMaterial({ color: 0xa08145, side: THREE.DoubleSide });
  const bladeGeo = new THREE.ConeGeometry(0.072, 1.35, 3);
  bladeGeo.translate(0, 0.675, 0);

  const greenMatrices = [];
  const dryMatrices = [];
  const tmpDummy = new THREE.Object3D();
  const grassCount = isMobile ? 56 : 120;
  for (let i = 0; i < grassCount; i++) {
    const x = WORLD.minX + 0.5 + rand() * (WORLD.maxX - WORLD.minX - 1.0);
    const z = WORLD.minZ + 0.4 + rand() * (WORLD.frontZ - WORLD.minZ - 1.4);
    if (Math.hypot(x + 6.2, z - 2.8) < 2.2) continue;
    if (Math.hypot(x - 0.9, z + 2.2) < 1.9) continue;
    if (Math.hypot(x - 8.6, z - 0.9) < 1.6) continue;
    if (z > 1.2 && rand() < 0.68) continue;

    const y = getSurfaceY(x, z);
    tmpDummy.position.set(x, y - 0.04, z);
    tmpDummy.scale.set(0.8 + rand() * 0.6, 0.55 + rand() * 1.15, 0.45);
    tmpDummy.rotation.set((rand() - 0.5) * 0.36, rand() * Math.PI * 2, (rand() - 0.5) * 0.42);
    tmpDummy.updateMatrix();
    if (rand() < 0.28) dryMatrices.push(tmpDummy.matrix.clone());
    else greenMatrices.push(tmpDummy.matrix.clone());
  }

  const grassGroup = new THREE.Group();
  const buildInstGrass = (mats, mat) => {
    if (!mats.length) return;
    const inst = new THREE.InstancedMesh(bladeGeo, mat, mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    grassGroup.add(inst);
  };
  buildInstGrass(greenMatrices, bladeMat);
  buildInstGrass(dryMatrices, dryBladeMat);
  scene.add(grassGroup);

  // Tiny wild mushrooms near stump & damp rocks
  const capMat = new THREE.MeshLambertMaterial({ color: 0xc97b4c });
  const stalkMat = new THREE.MeshLambertMaterial({ color: 0xe6dac4 });
  [
    [-10.4, -0.6, 0.22],
    [-10.0, -0.9, 0.16],
    [-3.1, -0.3, 0.18],
    [10.1, -4.6, 0.2]
  ].forEach(([mx, mz, sc]) => {
    const g = new THREE.Group();
    const y = getSurfaceY(mx, mz);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(sc * 0.24, sc * 0.34, sc * 1.6, 6), stalkMat);
    st.position.y = sc * 0.8;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(sc, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
    cap.position.y = sc * 1.5;
    g.add(st, cap);
    g.position.set(mx, y - 0.02, mz);
    scene.add(g);
  });

  // Scattered fallen dry twigs (1 instanced draw call)
  const twigMat = new THREE.MeshLambertMaterial({ color: 0x5d3f2b });
  const twigInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.045, 1.15, 5), twigMat, 14);
  for (let i = 0; i < 14; i++) {
    const x = WORLD.minX + 1.5 + rand() * (WORLD.maxX - WORLD.minX - 3);
    const z = WORLD.minZ + 1.0 + rand() * (WORLD.frontZ - WORLD.minZ - 2.2);
    tmpDummy.position.set(x, getSurfaceY(x, z) + 0.04, z);
    tmpDummy.scale.set(1, 0.7 + rand() * 0.8, 1);
    tmpDummy.rotation.set(Math.PI * 0.5 + (rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.2);
    tmpDummy.updateMatrix();
    twigInst.setMatrixAt(i, tmpDummy.matrix);
  }
  scene.add(twigInst);

  // --- 4. Floating Golden Dust Motes / Pollen (lighter count) ---
  const moteCount = isMobile ? 20 : 42;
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
    size: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(dustMotes);

  // --- 5. Slanted 3D Rain Streaks (lighter count) ---
  const rainCount = isMobile ? 90 : 200;
  const rainPos = new Float32Array(rainCount * 6);
  const rainVel = [];
  for (let i = 0; i < rainCount; i++) {
    const x = (rand() - 0.5) * 36;
    const y = rand() * 18;
    const z = -9 + rand() * 18;
    const len = 0.85 + rand() * 0.65;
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
    openWorld.setLensMode(mode);
    skyUniforms.uInfrared.value = mode === 'infrared' ? 1.0 : 0.0;
    terrarium.glassPane.visible = mode !== 'infrared';
    if (mode === 'infrared') {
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
    const h = weatherState.hour;
    const sunAngle = ((h - 6) / 12) * Math.PI;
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

    tmpTop.lerp(cStormTop, rain * 0.72);
    tmpHor.lerp(cStormHor, rain * 0.76);
    skyUniforms.uTopColor.value.copy(tmpTop);
    skyUniforms.uHorizonColor.value.copy(tmpHor);

    if (lensMode === 'natural') {
      scene.fog.color.copy(tmpHor).lerp(new THREE.Color(0x1e1612), 0.55);
    }

    sunLight.intensity = (0.38 + daylight * 2.1) * (1 - rain * 0.45);
    sunLight.color.setHex(h > 16 || h < 8 ? 0xffba7a : 0xffebd0);
    hemiLight.intensity = (0.55 + daylight * 0.42) * (1 - rain * 0.2);

    const nightBoost = 1 + (1 - daylight) * 0.45;
    terrarium.chamberLights.forEach((pl, i) => {
      const base = i === 0 ? 3.4 : 2.6;
      pl.intensity = base * nightBoost * (lensMode === 'infrared' ? 1.45 : 1.0);
    });

    // Update sprawling Cerrado open-world clouds, birds, and grass sway
    openWorld.update(dt, time, weatherState);

    // Subtle global group wind sway (zero per-blade loop!)
    grassGroup.rotation.z = Math.sin(time * (1.6 + weatherState.wind * 2.5)) * (0.008 + weatherState.wind * 0.02);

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

    // Rain streak physics (soft veil so surface fauna/mango/ants stay crisp!)
    rainMat.opacity = Math.min(0.44, rain * 0.5);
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
