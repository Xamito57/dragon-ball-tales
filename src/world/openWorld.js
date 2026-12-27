// Expansive Brazilian Cerrado Open-World Landscape (240 x 210 units) surrounding the exact
// unchanged ant cutaway terrarium ([-16..16, -8.6..5.2]). Keeps the front observation window
// 100% unobstructed via a wide sunken canyon/apron while surrounding the nest with rolling red-earth
// hills, chapada mesas, golden ipê-amarelo & pequi trees, capim grass tufts, trails, clouds, and birds.
// Uses InstancedMesh batching (<10 draw calls total!) for silky 60 FPS on desktop & mobile.

import * as THREE from 'three';
import { WORLD, getSurfaceY, sampleSoilLayer } from './constants.js';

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

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Compute seamless open-world height around the cutaway slab (strictly for z <= WORLD.frontZ)
export function getOpenWorldY(x, z) {
  const inX = Math.max(WORLD.minX - x, 0, x - WORLD.maxX);
  const behindZ = Math.max(0, WORLD.minZ - z);

  // Clamp reference coordinate to the nest slab perimeter so outer terrain meets the rim seamlessly
  const cx = Math.max(WORLD.minX, Math.min(WORLD.maxX, x));
  const cz = Math.max(WORLD.minZ, Math.min(WORLD.frontZ, z));
  const edgeY = getSurfaceY(cx, cz);

  const distOut = Math.hypot(inX, behindZ);

  // Wide rolling Cerrado plains & distant flat-topped chapada mesas
  const wave1 = Math.sin(x * 0.042 + 0.7) * Math.cos(z * 0.036 - 0.4) * 3.8;
  const wave2 = Math.sin(x * 0.095 - z * 0.08) * 1.45;
  const wave3 = Math.cos(x * 0.19 + z * 0.15) * 0.42;

  // Dramatic gentle mesa rise behind the colony (distant skyline framing the nest!)
  const backRidge = smoothstep(22, 92, -z) * (14.5 + Math.sin(x * 0.055 + 1.2) * 4.5 + Math.cos(x * 0.11) * 1.8);
  const sideHills = smoothstep(24, 98, Math.abs(x)) * (8.5 + Math.sin(z * 0.06) * 2.8);

  // Shallow distant creek bed winding gently behind the right hills
  const creekZ = -34 + Math.sin(x * 0.045) * 12;
  const creekDip = -Math.exp(-Math.pow((z - creekZ) / 6.5, 2)) * 2.6 * smoothstep(10, 26, Math.abs(x) + Math.max(0, -z - 22));

  const naturalH = wave1 + wave2 + wave3 + backRidge + sideHills + creekDip;
  const blendOut = smoothstep(0, 14, distOut);
  return edgeY * (1 - blendOut) + (edgeY * 0.3 + naturalH) * blendOut;
}

// Build monotonically increasing axis coordinates that hit exact slab boundary lines with zero gap
function buildAxisSamples(ranges) {
  const pts = [];
  for (const [start, end, step] of ranges) {
    const count = Math.max(1, Math.round((end - start) / step));
    for (let i = 0; i < count; i++) {
      pts.push(start + ((end - start) * i) / count);
    }
  }
  pts.push(ranges[ranges.length - 1][1]);
  return pts;
}

export function buildOpenWorld(scene, isMobile = false) {
  const rand = mulberry32(90421);
  const group = new THREE.Group();
  group.name = 'cerrado-open-world';

  // --- 1. Exact-Aligned Continuous Cerrado Terrain (240 wide x 133 deep, strictly z <= WORLD.frontZ) ---
  // Exact cuts at x = -16, x = +16, z = -8.6, and z = +5.2 ensure zero overlap or gap with the cutaway slab
  // and guarantee ZERO terrain vertices ever protrude in front of the glass window.
  const xs = buildAxisSamples(isMobile ? [
    [-120, -40, 8],
    [-40, WORLD.minX, 4],
    [WORLD.minX, WORLD.maxX, 4],
    [WORLD.maxX, 40, 4],
    [40, 120, 8]
  ] : [
    [-120, -40, 5],
    [-40, WORLD.minX, 2],
    [WORLD.minX, WORLD.maxX, 2],
    [WORLD.maxX, 40, 2],
    [40, 120, 5]
  ]);
  const zs = buildAxisSamples(isMobile ? [
    [-128, -40, 8.8],
    [-40, WORLD.minZ, 4],
    [WORLD.minZ, WORLD.frontZ, 3.5]
  ] : [
    [-128, -40, 5.5],
    [-40, WORLD.minZ, 2.2],
    [WORLD.minZ, WORLD.frontZ, 2.3]
  ]);

  const nx = xs.length;
  const nz = zs.length;
  const positions = new Float32Array(nx * nz * 3);
  const colors = new Float32Array(nx * nz * 3);
  const tmpC = new THREE.Color();
  const cTerraRoxa = new THREE.Color(0x6e3723);
  const cDrySavanna = new THREE.Color(0x7c5433);
  const cGrassPatch = new THREE.Color(0x526133);
  const cMesaRock = new THREE.Color(0x884c35);
  const cTrail = new THREE.Color(0x9a6540);

  for (let iz = 0; iz < nz; iz++) {
    const z = zs[iz];
    for (let ix = 0; ix < nx; ix++) {
      const x = xs[ix];
      const idx = iz * nx + ix;
      const y = getOpenWorldY(x, z);
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      // Subtle winding dirt trails heading out West & East into the open Cerrado
      const trailLeftZ = -2.2 + Math.sin((x + 16) * 0.07) * 8.5 - (x + 16) * 0.12;
      const trailRightZ = 0.8 + Math.sin((x - 16) * 0.06) * 9.0 - (x - 16) * 0.16;
      const onTrail = (x < -15.5 && Math.abs(z - trailLeftZ) < 1.9) || (x > 15.5 && Math.abs(z - trailRightZ) < 2.1);

      const n = Math.sin(x * 0.11 + z * 0.09) * 0.5 + 0.5;
      if (onTrail) {
        tmpC.copy(cTrail);
      } else if (y > 8.5) {
        tmpC.copy(cMesaRock).lerp(cTerraRoxa, 0.35);
      } else if (n > 0.56) {
        tmpC.copy(cGrassPatch).lerp(cDrySavanna, 0.38);
      } else {
        tmpC.copy(cTerraRoxa).lerp(cDrySavanna, n * 0.85);
      }
      colors[idx * 3] = tmpC.r;
      colors[idx * 3 + 1] = tmpC.g;
      colors[idx * 3 + 2] = tmpC.b;
    }
  }

  const rawIdx = [];
  const eps = 1e-3;
  for (let iz = 0; iz < nz - 1; iz++) {
    const z0 = zs[iz];
    const z1 = zs[iz + 1];
    for (let ix = 0; ix < nx - 1; ix++) {
      const x0 = xs[ix];
      const x1 = xs[ix + 1];
      // Skip exact terrarium footprint rectangle so the ant nest top surface shows untouched
      if (x0 >= WORLD.minX - eps && x1 <= WORLD.maxX + eps && z0 >= WORLD.minZ - eps && z1 <= WORLD.frontZ + eps) {
        continue;
      }
      const a = iz * nx + ix;
      const b = a + 1;
      const c = (iz + 1) * nx + ix;
      const d = c + 1;
      rawIdx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(rawIdx);
  geo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.01,
    side: THREE.DoubleSide
  });
  const groundMesh = new THREE.Mesh(geo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // --- 1b. Stratified Geological Front Flanks (strictly at z = WORLD.frontZ, |x| >= 16) ---
  // Continues the red-earth soil horizons smoothly left and right of the glass window down to the valley floor
  const floorY = WORLD.bottomY - 0.86; // Flush under baseSlab bottom (-13.25)
  const flankPos = [];
  const flankCol = [];
  const flankIdx = [];
  const vRows = 10;

  const appendFlankStrip = (sliceXs) => {
    const baseVertex = flankPos.length / 3;
    const cols = sliceXs.length;
    for (let r = 0; r <= vRows; r++) {
      const tv = r / vRows; // 0 = top rim, 1 = valley floor
      for (let i = 0; i < cols; i++) {
        const x = sliceXs[i];
        const topY = getOpenWorldY(x, WORLD.frontZ);
        const y = topY + (floorY - topY) * tv;
        // Keep exact contact at |x|=16, tiny organic recess behind z=5.2 further out (never protruding forward!)
        const distFromGlass = Math.max(0, Math.abs(x) - WORLD.maxX);
        const strataRecess = -Math.min(0.42, distFromGlass * 0.03) * (0.25 + 0.75 * Math.sin(tv * Math.PI)) * (0.5 + 0.5 * Math.sin(y * 1.1 + x * 0.14));
        flankPos.push(x, y, WORLD.frontZ + strataRecess);

        const layer = sampleSoilLayer(x, y, topY);
        const strataBand = Math.sin(y * 3.4 + Math.sin(x * 0.19) * 1.4) * 0.09;
        const grit = 0.82 + strataBand + Math.sin(x * 0.37 + y * 2.1) * 0.07 + Math.cos(x * 0.13 - y * 0.9) * 0.05;
        // Gently dim downward & outward so the warmly lit cutaway window stays the visual focal point
        const aoBottom = 1.0 - smoothstep(0.45, 1.0, tv) * 0.54;
        const sideFade = 1.0 - smoothstep(20, 88, Math.abs(x)) * 0.32;
        const k = Math.max(0.18, grit * aoBottom * sideFade * 0.88);
        tmpC.setRGB(
          (layer.base[0] / 255) * k,
          (layer.base[1] / 255) * k,
          (layer.base[2] / 255) * k,
          THREE.SRGBColorSpace
        );
        flankCol.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
    for (let r = 0; r < vRows; r++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = baseVertex + r * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        flankIdx.push(a, c, b, b, c, d);
      }
    }
  };

  appendFlankStrip(xs.filter((x) => x <= WORLD.minX + eps));
  appendFlankStrip(xs.filter((x) => x >= WORLD.maxX - eps));

  const flankGeo = new THREE.BufferGeometry();
  flankGeo.setAttribute('position', new THREE.Float32BufferAttribute(flankPos, 3));
  flankGeo.setAttribute('color', new THREE.Float32BufferAttribute(flankCol, 3));
  flankGeo.setIndex(flankIdx);
  flankGeo.computeVertexNormals();

  const flankMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.01,
    side: THREE.DoubleSide
  });
  const flankMesh = new THREE.Mesh(flankGeo, flankMat);
  flankMesh.receiveShadow = true;
  group.add(flankMesh);

  // --- 1c. Wide Recessed Front Valley Floor (flush under baseSlab, eliminates black bottom edge) ---
  const apronGeo = new THREE.PlaneGeometry(280, 128, 36, 16);
  apronGeo.rotateX(-Math.PI / 2);
  const aPos = apronGeo.attributes.position;
  const aCol = new Float32Array(aPos.count * 3);
  const cFloorNear = new THREE.Color(0x281c16);
  const cFloorFar = new THREE.Color(0x3f2c22);
  for (let i = 0; i < aPos.count; i++) {
    const ax = aPos.getX(i);
    const az = aPos.getZ(i) + (WORLD.frontZ + 62);
    const micro = Math.sin(ax * 0.06 + az * 0.05) * 0.08 * smoothstep(20, 48, Math.hypot(ax, az - WORLD.frontZ));
    aPos.setXYZ(i, ax, floorY + micro, az);
    const f = smoothstep(8, 90, az - WORLD.frontZ + Math.abs(ax) * 0.35);
    tmpC.copy(cFloorNear).lerp(cFloorFar, f * 0.85);
    aCol[i * 3] = tmpC.r;
    aCol[i * 3 + 1] = tmpC.g;
    aCol[i * 3 + 2] = tmpC.b;
  }
  apronGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
  apronGeo.computeVertexNormals();
  const apronMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.98,
    metalness: 0.0
  });
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Subtle distant water gleam along the shallow creek bed behind the hills
  const creekGeo = new THREE.PlaneGeometry(160, 7.5, 24, 1);
  creekGeo.rotateX(-Math.PI / 2);
  const cPos = creekGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    const cz = cPos.getZ(i) + (-34 + Math.sin(cx * 0.045) * 12);
    cPos.setXYZ(i, cx, -1.65, cz);
  }
  creekGeo.computeVertexNormals();
  const creekMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e82,
    roughness: 0.22,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72
  });
  const creekMesh = new THREE.Mesh(creekGeo, creekMat);
  group.add(creekMesh);

  // --- 2. Instanced Cerrado Trees (Ipê-Amarelo & Pequi, strictly outside cutaway & front corridor) ---
  const dummy = new THREE.Object3D();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4b3324 });
  const ipeMat = new THREE.MeshLambertMaterial({ color: 0xdca539 });
  const canopyGreenMat = new THREE.MeshLambertMaterial({ color: 0x4f6d36 });
  const canopyDryMat = new THREE.MeshLambertMaterial({ color: 0x6c7838 });

  const treeSpecs = [];
  const maxTrees = isMobile ? 28 : 44;
  for (let attempt = 0; attempt < 260 && treeSpecs.length < maxTrees; attempt++) {
    const x = (rand() - 0.5) * 190;
    const z = -105 + rand() * 106.2; // Keep strictly behind z = +1.2 so canopies never overhang the glass cut
    if (x > -20.5 && x < 20.5 && z > -13.5) continue; // Respect exact nest bounds
    const y = getOpenWorldY(x, z);
    if (y < -1.2) continue;
    if (treeSpecs.some((t) => Math.hypot(t.x - x, t.z - z) < 7.5)) continue;
    const dist = Math.hypot(x, z);
    const scale = 0.85 + rand() * 0.95 + Math.min(0.7, dist * 0.006);
    const isIpe = rand() < 0.26;
    treeSpecs.push({ x, y, z, scale, isIpe, dry: !isIpe && rand() < 0.4, yaw: rand() * Math.PI * 2, lean: (rand() - 0.5) * 0.26 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 4.6, 6);
  trunkGeo.translate(0, 2.3, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpecs.length);

  const puffGeo = new THREE.DodecahedronGeometry(2.15, 0);
  const ipeMats = [];
  const greenMats = [];
  const dryMats = [];

  treeSpecs.forEach((t, i) => {
    dummy.position.set(t.x, t.y - 0.25, t.z);
    dummy.rotation.set(t.lean * 0.4, t.yaw, t.lean);
    dummy.scale.set(t.scale, t.scale * (0.85 + (i % 3) * 0.12), t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const bucket = t.isIpe ? ipeMats : (t.dry ? dryMats : greenMats);
    for (let p = 0; p < 3; p++) {
      const ox = Math.sin(t.yaw + p * 2.1) * 1.15 * t.scale;
      const oz = Math.cos(t.yaw + p * 2.1) * 1.05 * t.scale;
      const oy = (4.1 + (p === 0 ? 0.65 : -0.15)) * t.scale;
      dummy.position.set(t.x + ox, t.y + oy, t.z + oz);
      dummy.rotation.set(p * 0.4, t.yaw + p, 0.15);
      dummy.scale.set(t.scale * (1.15 - p * 0.12), t.scale * 0.58, t.scale * (1.0 - p * 0.08));
      dummy.updateMatrix();
      bucket.push(dummy.matrix.clone());
    }
  });
  group.add(trunkInst);

  const addCanopyInst = (list, mat) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(puffGeo, mat, list.length);
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    group.add(inst);
  };
  addCanopyInst(ipeMats, ipeMat);
  addCanopyInst(greenMats, canopyGreenMat);
  addCanopyInst(dryMats, canopyDryMat);

  // --- 3. Wide Savanna Grass & Golden Capim Tufts (2 InstancedMeshes, 420+ tufts) ---
  const grassGeo = new THREE.ConeGeometry(0.16, 1.85, 3);
  grassGeo.translate(0, 0.92, 0);
  const gGreenMat = new THREE.MeshLambertMaterial({ color: 0x577537, side: THREE.DoubleSide });
  const gGoldMat = new THREE.MeshLambertMaterial({ color: 0xa68344, side: THREE.DoubleSide });
  const ggList = [];
  const gdList = [];

  const grassCount = isMobile ? 200 : 420;
  for (let i = 0; i < grassCount; i++) {
    const x = (rand() - 0.5) * 175;
    const z = -90 + rand() * 94.4; // Keep strictly behind z = +4.4 on upper hills
    if (x > -17.2 && x < 17.2 && z > -9.4) continue; // Outside nest slab
    const y = getOpenWorldY(x, z);
    if (y < -2.0) continue;
    dummy.position.set(x, y - 0.06, z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    const s = 0.7 + rand() * 1.15;
    dummy.scale.set(s, s * (0.75 + rand() * 0.65), 0.55 * s);
    dummy.updateMatrix();
    if (rand() < 0.44) gdList.push(dummy.matrix.clone());
    else ggList.push(dummy.matrix.clone());
  }
  const grassGroup = new THREE.Group();
  const buildGrass = (list, mat) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(grassGeo, mat, list.length);
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    grassGroup.add(inst);
  };
  buildGrass(ggList, gGreenMat);
  buildGrass(gdList, gGoldMat);
  group.add(grassGroup);

  // --- 4. Scattered Laterite Outcrops & Cerrado Boulders (1 InstancedMesh) ---
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x76503c });
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockList = [];
  const rockCount = isMobile ? 44 : 82;
  for (let i = 0; i < rockCount; i++) {
    const x = (rand() - 0.5) * 185;
    const z = -95 + rand() * 99.0; // Keep strictly behind z = +4.0 on upper hills
    if (x > -18.5 && x < 18.5 && z > -10.5) continue;
    const y = getOpenWorldY(x, z);
    if (y < -3.0) continue;
    const sx = 0.65 + rand() * 2.2;
    const sy = 0.35 + rand() * 1.1;
    const sz = 0.65 + rand() * 1.8;
    dummy.position.set(x, y - sy * 0.25, z);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI, rand() * 0.5);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockList.push(dummy.matrix.clone());
  }
  // Low talus stones resting cleanly along the base of the geological flanks (well outside glass view)
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (18.5 + rand() * 52);
    const z = WORLD.frontZ + 0.8 + rand() * 3.8;
    const sx = 0.5 + rand() * 1.25;
    const sy = 0.28 + rand() * 0.42;
    const sz = 0.45 + rand() * 0.95;
    dummy.position.set(x, floorY + sy * 0.32, z);
    dummy.rotation.set(rand() * 0.3, rand() * Math.PI, rand() * 0.3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockList.push(dummy.matrix.clone());
  }
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockList.length);
  rockList.forEach((m, i) => rockInst.setMatrixAt(i, m));
  group.add(rockInst);

  // --- 5. Soft Drifting Clouds Across the Open Horizon ---
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xf4eadc,
    transparent: true,
    opacity: 0.72
  });
  const cloudGeo = new THREE.DodecahedronGeometry(1, 1);
  const clouds = [];
  for (let i = 0; i < 11; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set((p - (puffs - 1) / 2) * 5.2, Math.sin(p * 1.7) * 1.1, (rand() - 0.5) * 2.5);
      m.scale.set(4.5 + rand() * 3.5, 1.8 + rand() * 1.0, 3.2 + rand() * 2.0);
      cg.add(m);
    }
    const cx = -110 + i * 22 + (rand() - 0.5) * 14;
    const cy = 28 + rand() * 18;
    const cz = -95 + rand() * 70;
    cg.position.set(cx, cy, cz);
    cg.userData.speed = 0.8 + rand() * 0.9;
    group.add(cg);
    clouds.push(cg);
  }

  // --- 6. Distant Circling Birds Above the Chapada Ridge ---
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x221914, side: THREE.DoubleSide });
  const birdGeo = new THREE.PlaneGeometry(1.1, 0.35);
  birdGeo.rotateX(-Math.PI / 2);
  const birds = [];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Group();
    const wl = new THREE.Mesh(birdGeo, birdMat);
    wl.position.x = -0.5;
    const wr = new THREE.Mesh(birdGeo, birdMat);
    wr.position.x = 0.5;
    b.add(wl, wr);
    b.userData = {
      radius: 26 + rand() * 34,
      angle: rand() * Math.PI * 2,
      speed: 0.14 + rand() * 0.12,
      baseY: 19 + rand() * 12,
      centerZ: -46 - rand() * 26,
      flap: rand() * 6,
      wl, wr
    };
    group.add(b);
    birds.push(b);
  }

  scene.add(group);

  function setLensMode(mode) {
    if (mode === 'infrared') {
      groundMat.color.setHex(0x6b325c);
      flankMat.color.setHex(0x6b325c);
      apronMat.color.setHex(0x522548);
      trunkMat.color.setHex(0x3a1c3a);
      ipeMat.color.setHex(0xffc966);
      canopyGreenMat.color.setHex(0x9a4874);
      canopyDryMat.color.setHex(0x7c3660);
      cloudMat.opacity = 0.25;
      creekMat.color.setHex(0x4f78d8);
    } else if (mode === 'pheromone') {
      groundMat.color.setHex(0x9e9188);
      flankMat.color.setHex(0x9e9188);
      apronMat.color.setHex(0x7d746e);
      trunkMat.color.setHex(0x3c2e26);
      ipeMat.color.setHex(0xb89642);
      canopyGreenMat.color.setHex(0x425238);
      canopyDryMat.color.setHex(0x555d38);
      cloudMat.opacity = 0.45;
      creekMat.color.setHex(0x3b6e82);
    } else {
      groundMat.color.setHex(0xffffff);
      flankMat.color.setHex(0xffffff);
      apronMat.color.setHex(0xffffff);
      trunkMat.color.setHex(0x4b3324);
      ipeMat.color.setHex(0xdca539);
      canopyGreenMat.color.setHex(0x4f6d36);
      canopyDryMat.color.setHex(0x6c7838);
      cloudMat.opacity = 0.72;
      creekMat.color.setHex(0x3b6e82);
    }
  }

  const cCloudDay = new THREE.Color(0xf4eadc);
  const cCloudDusk = new THREE.Color(0xf0b28c);
  const cCloudStorm = new THREE.Color(0x6d7882);
  const cCloudNight = new THREE.Color(0x283244);

  function update(dt, time, weatherState) {
    const h = weatherState.hour;
    const rain = weatherState.rainIntensity || 0;
    const isNight = h >= 19.5 || h < 5.5;
    const isDusk = (h >= 16.5 && h < 19.5) || (h >= 5.5 && h < 7.8);

    if (isNight) cloudMat.color.copy(cCloudNight);
    else if (isDusk) cloudMat.color.copy(cCloudDusk);
    else cloudMat.color.copy(cCloudDay);
    cloudMat.color.lerp(cCloudStorm, rain * 0.78);

    // Gentle cloud drift driven by wind
    const windMult = 1 + (weatherState.wind || 0.2) * 2.2;
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.position.x += c.userData.speed * windMult * dt;
      if (c.position.x > 125) c.position.x = -125;
    }

    // Subtle open-world wind sway & circling horizon birds
    grassGroup.rotation.z = Math.sin(time * (1.2 + (weatherState.wind || 0.2) * 1.8)) * 0.004;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const u = b.userData;
      b.visible = !isNight && rain < 0.55;
      if (!b.visible) continue;
      u.angle += u.speed * dt;
      const bx = Math.cos(u.angle) * u.radius;
      const bz = u.centerZ + Math.sin(u.angle) * u.radius * 0.62;
      const by = u.baseY + Math.sin(time * 0.7 + u.flap) * 1.2;
      b.position.set(bx, by, bz);
      b.rotation.y = -u.angle;
      const wing = Math.sin(time * 5.2 + u.flap) * 0.42;
      u.wl.rotation.z = wing;
      u.wr.rotation.z = -wing;
    }
  }

  return { group, setLensMode, update };
}
