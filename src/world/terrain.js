// Volumetric SDF-carved cutaway terrarium block, stratified Brazilian soil walls,
// roots, mossy boulders, terracotta shard, optical glass front pane, and live ecological props.

import * as THREE from 'three';
import {
  WORLD,
  CHAMBERS,
  NODES,
  EDGES,
  getSurfaceY,
  getChamberFloorY,
  getExactCavityZ,
  evalCutawaySDF,
  evalTunnelFloorPose
} from './constants.js';
import {
  createCutawayTextures,
  createSurfaceTexture,
  createGlassOverlayTexture,
  createSideSoilTexture,
  createFungusTexture,
  fbm2
} from './textures.js';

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

export function buildTerrariumWorld(scene, isMobile = false) {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'terrarium-world';
  scene.add(worldGroup);

  const rand = mulberry32(1337);
  const { colorTex, bumpTex, minY, maxY } = createCutawayTextures(isMobile ? 384 : 640, isMobile ? 210 : 350);
  const surfaceTex = createSurfaceTexture(isMobile ? 256 : 384);
  const sideTex = createSideSoilTexture();
  const glassTex = createGlassOverlayTexture();
  const fungusTex = createFungusTexture();

  // --- 1. Sculpted Volumetric SDF Cutaway Front Wall (adaptive density for fast mobile boot) ---
  const segX = isMobile ? 56 : 84;
  const segY = isMobile ? 34 : 50;
  const cutGeo = new THREE.PlaneGeometry(WORLD.maxX - WORLD.minX, maxY - minY, segX, segY);
  const cutPos = cutGeo.attributes.position;
  const cutUv = cutGeo.attributes.uv;

  for (let i = 0; i < cutPos.count; i++) {
    const lx = cutPos.getX(i);
    const ly = cutPos.getY(i);
    const wx = lx + (WORLD.minX + WORLD.maxX) * 0.5;
    let wy = ly + (minY + maxY) * 0.5;
    const surfY = getSurfaceY(wx, WORLD.frontZ);

    // Snap top vertices cleanly along the surface profile (seamless join!)
    if (wy > surfY) {
      wy = surfY;
    }

    const sdf = evalCutawaySDF(wx, wy);
    // Smooth concave recess behind frontZ wherever SDF > 0
    let wz = WORLD.frontZ;
    if (sdf > 0) {
      const t = Math.min(1, sdf / 0.85);
      // Rounded dome-wall profile so shadows read volumetrically
      const carve = Math.sqrt(1 - (1 - t) * (1 - t));
      wz -= carve * WORLD.cavityDepth;
      // Add subtle hand-dug clay bumps inside chambers
      wz += (fbm2(wx * 2.1, wy * 2.1, 2) - 0.5) * 0.16;
    } else {
      // Micro tactile grit on sliced clay cross-section
      wz += (fbm2(wx * 3.8, wy * 3.8, 2) - 0.5) * 0.045;
    }

    cutPos.setXYZ(i, wx, wy, wz);
    // Re-project UV to match snapped Y so strata & AO align pixel-for-pixel
    cutUv.setXY(i, (wx - WORLD.minX) / (WORLD.maxX - WORLD.minX), (wy - minY) / (maxY - minY));
  }
  cutGeo.computeVertexNormals();

  const cutawayMat = new THREE.MeshStandardMaterial({
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: 0.12,
    roughness: 0.92,
    metalness: 0.0
  });
  const cutawayMesh = new THREE.Mesh(cutGeo, cutawayMat);
  cutawayMesh.receiveShadow = true;
  cutawayMesh.castShadow = false;
  worldGroup.add(cutawayMesh);

  // --- 2. Asymmetric Top Surface Terrain ---
  const tSegX = isMobile ? 36 : 56;
  const tSegZ = isMobile ? 20 : 32;
  const surfWidth = WORLD.maxX - WORLD.minX;
  const surfDepth = WORLD.frontZ - WORLD.minZ;
  const surfGeo = new THREE.PlaneGeometry(surfWidth, surfDepth, tSegX, tSegZ);
  surfGeo.rotateX(-Math.PI / 2);
  const sPos = surfGeo.attributes.position;
  const sColors = new Float32Array(sPos.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < sPos.count; i++) {
    const wx = sPos.getX(i);
    const wz = sPos.getZ(i) + (WORLD.frontZ + WORLD.minZ) * 0.5;
    const wy = getSurfaceY(wx, wz);
    sPos.setXYZ(i, wx, wy, wz);

    // Biome tinting across the yard slope
    const moundDist = Math.hypot((wx + 6.2) * 0.7, wz - 2.6);
    const poolDist = Math.hypot((wx - 0.9) * 0.85, wz + 2.2);
    const middenDist = Math.hypot(wx + 13.4, wz + 1.8);
    const trailDist = Math.abs(wz - (1.4 - (wx + 1.5) * 0.14));

    if (moundDist < 3.4) {
      tmpColor.setRGB(1.06, 0.79, 0.64); // Freshly excavated warm red-clay pellets
    } else if (poolDist < 2.2) {
      tmpColor.setRGB(0.62, 0.56, 0.5); // Wet compacted basin earth
    } else if (middenDist < 2.6) {
      tmpColor.setRGB(0.56, 0.48, 0.42); // Darker compost midden soil
    } else if (trailDist < 1.2 && wx > -7 && wx < 9) {
      tmpColor.setRGB(0.96, 0.76, 0.63); // Worn packed foraging trail
    } else {
      const grassPatch = fbm2(wx * 0.42 + 2.3, wz * 0.42 - 1.1, 2);
      if (grassPatch > 0.57 && wx > -11 && wz < 2.5) {
        tmpColor.setRGB(0.68, 0.84, 0.58); // Soft mossy turf
      } else {
        tmpColor.setRGB(0.92, 0.82, 0.74);
      }
    }
    sColors[i * 3] = tmpColor.r;
    sColors[i * 3 + 1] = tmpColor.g;
    sColors[i * 3 + 2] = tmpColor.b;
  }
  surfGeo.setAttribute('color', new THREE.BufferAttribute(sColors, 3));
  surfGeo.computeVertexNormals();

  const surfaceMat = new THREE.MeshStandardMaterial({
    map: surfaceTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0
  });
  const surfaceMesh = new THREE.Mesh(surfGeo, surfaceMat);
  surfaceMesh.receiveShadow = true;
  surfaceMesh.castShadow = false;
  worldGroup.add(surfaceMesh);

  // --- 3. Thick Earth Side/Back/Bottom Walls & Lab Terrarium Frame ---
  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  const makeWall = (xConst, isLeft) => {
    const g = new THREE.PlaneGeometry(surfDepth, maxY - WORLD.bottomY, tSegZ, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const uz = p.getX(i); // along Z
      const uy = p.getY(i); // along Y
      const wz = uz + (WORLD.frontZ + WORLD.minZ) * 0.5;
      const topY = getSurfaceY(xConst, wz);
      let wy = uy + (WORLD.bottomY + maxY) * 0.5;
      if (wy > topY) wy = topY;
      p.setXYZ(i, xConst, wy, isLeft ? wz : wz);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, sideMat);
    m.receiveShadow = true;
    worldGroup.add(m);
  };
  makeWall(WORLD.minX, true);
  makeWall(WORLD.maxX, false);

  // Back wall
  const backGeo = new THREE.PlaneGeometry(surfWidth, maxY - WORLD.bottomY, tSegX, 14);
  const bp = backGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const wx = bp.getX(i);
    const topY = getSurfaceY(wx, WORLD.minZ);
    let wy = bp.getY(i) + (WORLD.bottomY + maxY) * 0.5;
    if (wy > topY) wy = topY;
    bp.setXYZ(i, wx, wy, WORLD.minZ);
  }
  backGeo.computeVertexNormals();
  const backWall = new THREE.Mesh(backGeo, sideMat);
  backWall.receiveShadow = true;
  worldGroup.add(backWall);

  // Bottom slab (dark smoked slate plinth under bedrock)
  const baseGeo = new THREE.BoxGeometry(surfWidth + 0.6, 0.85, surfDepth + 0.9);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x201916,
    roughness: 0.56,
    metalness: 0.35
  });
  const baseSlab = new THREE.Mesh(baseGeo, frameMat);
  baseSlab.position.set(0, WORLD.bottomY - 0.42, (WORLD.frontZ + WORLD.minZ) * 0.5 + 0.14);
  baseSlab.receiveShadow = true;
  worldGroup.add(baseSlab);

  // Slim smoked-bronze / steel glass trim edges (material thickness & joints!)
  const leftTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 13.6, 0.36),
    frameMat
  );
  leftTrim.position.set(WORLD.minX - 0.08, WORLD.bottomY + 6.75, WORLD.glassZ - 0.08);
  worldGroup.add(leftTrim);

  const rightTrim = leftTrim.clone();
  rightTrim.position.set(WORLD.maxX + 0.08, WORLD.bottomY + 6.0, WORLD.glassZ - 0.08);
  worldGroup.add(rightTrim);

  // --- 4. Lightweight Optical Glass Front Pane ---
  const glassGeo = new THREE.PlaneGeometry(surfWidth + 0.02, maxY - WORLD.bottomY - 1.15);
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7f5,
    map: glassTex,
    transparent: true,
    opacity: 0.12,
    depthWrite: false
  });
  const glassPane = new THREE.Mesh(glassGeo, glassMat);
  glassPane.position.set(0, WORLD.bottomY + (maxY - WORLD.bottomY - 1.15) * 0.5, WORLD.glassZ);
  worldGroup.add(glassPane);

  // Thin glowing glass edge bevel lines (top lip)
  const glassLipMat = new THREE.MeshBasicMaterial({
    color: 0xcfe2dc,
    transparent: true,
    opacity: 0.36
  });
  const leftGlassEdge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 13.4, 0.06), glassLipMat);
  leftGlassEdge.position.set(WORLD.minX + 0.02, WORLD.bottomY + 6.7, WORLD.glassZ);
  worldGroup.add(leftGlassEdge);

  const rightGlassEdge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 12.1, 0.06), glassLipMat);
  rightGlassEdge.position.set(WORLD.maxX - 0.02, WORLD.bottomY + 6.05, WORLD.glassZ);
  worldGroup.add(rightGlassEdge);

  // --- 5. Surface Landmarks (Root Stump, Mossy Boulder, Broken Terracotta Pot, Mound Pellets) ---
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.94, metalness: 0.01 });
  const rootMat = new THREE.MeshStandardMaterial({ color: 0x5c402c, roughness: 0.9, metalness: 0.02 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x766c63, roughness: 0.88, metalness: 0.06 });
  const mossRockMat = new THREE.MeshStandardMaterial({ color: 0x566948, roughness: 0.95, metalness: 0.0 });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb95c38,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  // Gnarled stump behind/beside main mound (-9.6, sY, 0.2)
  const stumpGroup = new THREE.Group();
  const sx = -9.6;
  const sz = 0.2;
  const sy = getSurfaceY(sx, sz);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.05, 2.2, 11), barkMat);
  trunk.position.set(sx, sy + 0.75, sz);
  trunk.rotation.set(0.08, 0.4, 0.14);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  stumpGroup.add(trunk);

  // Twisted cutaway roots plunging through solid clay pillars (never hanging across open chambers!)
  const rootPaths = [
    [
      new THREE.Vector3(-9.4, sy + 0.15, 0.6),
      new THREE.Vector3(-8.8, -0.5, 4.92),
      new THREE.Vector3(-8.4, -2.5, 5.12),
      new THREE.Vector3(-7.4, -3.7, 5.1),
      new THREE.Vector3(-5.9, -4.4, 5.08)
    ],
    [
      new THREE.Vector3(-9.8, sy + 0.1, 0.8),
      new THREE.Vector3(-12.0, -0.8, 5.08),
      new THREE.Vector3(-13.3, -3.4, 5.14),
      new THREE.Vector3(-13.9, -6.4, 5.12),
      new THREE.Vector3(-14.2, -8.5, 5.06)
    ],
    [
      new THREE.Vector3(-9.1, sy + 0.1, 0.8),
      new THREE.Vector3(-8.1, -0.4, 5.08),
      new THREE.Vector3(-7.6, -1.3, 5.1),
      new THREE.Vector3(-8.2, -2.2, 5.02)
    ],
    [
      new THREE.Vector3(-0.9, getSurfaceY(-0.9, 4.5), 4.8),
      new THREE.Vector3(-1.3, -1.4, 5.12),
      new THREE.Vector3(-1.9, -3.1, 5.12),
      new THREE.Vector3(-1.9, -3.95, 5.1)
    ],
    [
      new THREE.Vector3(6.8, getSurfaceY(6.8, 4.2), 4.6),
      new THREE.Vector3(7.2, -1.8, 5.12),
      new THREE.Vector3(7.1, -3.8, 5.14),
      new THREE.Vector3(6.6, -5.6, 5.06)
    ]
  ];
  rootPaths.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const radius = idx === 0 ? 0.16 : idx < 3 ? 0.11 : 0.068;
    const segs = 26;
    const radial = 7;
    const geo = new THREE.TubeGeometry(curve, segs, radius, radial, false);
    const pos = geo.attributes.position;
    const center = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const taper = 1.0 - t * 0.84;
      curve.getPointAt(t, center);
      for (let j = 0; j <= radial; j++) {
        const vIdx = i * (radial + 1) + j;
        pos.setXYZ(
          vIdx,
          center.x + (pos.getX(vIdx) - center.x) * taper,
          center.y + (pos.getY(vIdx) - center.y) * taper,
          center.z + (pos.getZ(vIdx) - center.z) * taper
        );
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rootMat);
    m.castShadow = true;
    m.receiveShadow = true;
    stumpGroup.add(m);
  });
  worldGroup.add(stumpGroup);

  // Mossy shading boulders (one explicitly perched above the cool Horta de Fungos!)
  const addBoulder = (bx, bz, scale, mossy = false) => {
    const g = new THREE.DodecahedronGeometry(scale, 1);
    const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const vx = gp.getX(i);
      const vy = gp.getY(i);
      const vz = gp.getZ(i);
      const wobble = 0.84 + fbm2(vx * 2 + bx, vz * 2 + bz, 2) * 0.34;
      gp.setXYZ(i, vx * wobble * 1.15, vy * wobble * 0.68, vz * wobble);
    }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mossy ? mossRockMat : rockMat);
    mesh.position.set(bx, getSurfaceY(bx, bz) + scale * 0.25, bz);
    mesh.rotation.y = rand() * Math.PI * 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
  };
  addBoulder(-2.6, -1.1, 1.35, true);
  addBoulder(-4.1, -1.7, 0.72, false);
  addBoulder(-12.2, -3.9, 1.1, true);
  addBoulder(3.8, -5.8, 0.95, false);

  // Broken terracotta pot lip (authentic Brazilian quintal shade shelter!)
  const potGeo = new THREE.CylinderGeometry(1.55, 1.18, 2.2, 20, 1, true, 0, Math.PI * 1.18);
  const potMesh = new THREE.Mesh(potGeo, terracottaMat);
  const potX = 10.6;
  const potZ = -5.7;
  potMesh.position.set(potX, getSurfaceY(potX, potZ) + 0.52, potZ);
  potMesh.rotation.set(0.75, -0.58, 0.62);
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  worldGroup.add(potMesh);

  // Embedded clay shard & river pebbles scattered in cutaway cross-section & mound
  const pelletMat = new THREE.MeshStandardMaterial({ color: 0x6b3826, roughness: 0.96 });
  const quartzMat = new THREE.MeshStandardMaterial({ color: 0xcfc2ae, roughness: 0.72, metalness: 0.05 });
  const pelletGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const pelletInst = new THREE.InstancedMesh(pelletGeo, pelletMat, 140);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 140; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = i < 95 ? 0.55 + rand() * 2.5 : 0.4 + rand() * 1.2;
    const cx = i < 95 ? -6.2 : 4.4;
    const cz = i < 95 ? 2.8 : 3.5;
    const px = cx + Math.cos(angle) * dist;
    const pz = Math.min(WORLD.frontZ - 0.12, cz + Math.sin(angle) * dist * 0.72);
    const py = getSurfaceY(px, pz) + 0.04;
    dummy.position.set(px, py, pz);
    dummy.scale.set(0.6 + rand() * 1.1, 0.5 + rand() * 0.8, 0.6 + rand() * 1.1);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.updateMatrix();
    pelletInst.setMatrixAt(i, dummy.matrix);
  }
  pelletInst.castShadow = true;
  pelletInst.receiveShadow = true;
  worldGroup.add(pelletInst);

  // Cutaway visible pebbles protruding subtly from Horizon B & C
  const pebInst = new THREE.InstancedMesh(pelletGeo, quartzMat, 48);
  for (let i = 0; i < 48; i++) {
    const px = WORLD.minX + 0.8 + rand() * (WORLD.maxX - WORLD.minX - 1.6);
    const py = WORLD.bottomY + 0.5 + rand() * 6.5;
    if (evalCutawaySDF(px, py) > -0.15) {
      dummy.position.set(0, -40, 0);
    } else {
      dummy.position.set(px, py, WORLD.frontZ + 0.006);
      dummy.scale.set(0.42 + rand() * 0.56, 0.34 + rand() * 0.44, 0.32 + rand() * 0.28);
      dummy.rotation.set(0, 0, rand() * Math.PI);
    }
    dummy.updateMatrix();
    pebInst.setMatrixAt(i, dummy.matrix);
  }
  worldGroup.add(pebInst);

  // Mound mouth dark recessed aperture rings + sculpted clay portal collars aligned flush to local slope!
  const darkHoleMat = new THREE.MeshBasicMaterial({ color: 0x140b07 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x783924, roughness: 0.94 });
  const entranceQuats = {};
  const entranceCollars = {};
  ['S_MOUND_LIP', 'S_EAST_LIP', 'S_WEST_LIP'].forEach((id, idx) => {
    const n = NODES[id];
    const r = idx === 0 ? 0.56 : 0.42;
    const dYdx = (getSurfaceY(n.x + 0.35, n.z) - getSurfaceY(n.x - 0.35, n.z)) / 0.7;
    const dYdz = (getSurfaceY(n.x, n.z + 0.35) - getSurfaceY(n.x, n.z - 0.35)) / 0.7;
    const normal = new THREE.Vector3(-dYdx, 1, -dYdz).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    entranceQuats[id] = quat;

    const portal = new THREE.Group();
    portal.position.set(n.x, n.y + 0.06, n.z);
    portal.quaternion.copy(quat);

    const hole = new THREE.Mesh(new THREE.CircleGeometry(r, 16), darkHoleMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.012;
    portal.add(hole);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(r, 0.125, 8, 18), collarMat.clone());
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.025;
    portal.add(collar);
    entranceCollars[id] = collar;
    worldGroup.add(portal);
  });

  // Coherent walkable clay floor shelves carved seamlessly inside chambers & every tunnel!
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0xaa6f48, roughness: 0.94, side: THREE.DoubleSide });
  const shaftTrackMat = new THREE.MeshStandardMaterial({ color: 0x875133, roughness: 0.95, side: THREE.DoubleSide });
  const ledgeRimMat = new THREE.MeshStandardMaterial({ color: 0x6f3e24, roughness: 0.96, side: THREE.DoubleSide });

  // Exact world-space clay shelf builder with solid downward front lip (zero floating paper strips!)
  const makeShelf = (pts, halfWidth, mat, skirtDepth = 0.13) => {
    const verts = [];
    const indices = [];
    const sVerts = [];
    const sIdx = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      verts.push(p.x, p.y, p.z - halfWidth, p.x, p.y, p.z + halfWidth);
      if (skirtDepth > 0) {
        sVerts.push(p.x, p.y, p.z + halfWidth, p.x, p.y - skirtDepth, p.z + halfWidth);
      }
      if (i < pts.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        if (skirtDepth > 0) sIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const grp = new THREE.Group();
    const top = new THREE.Mesh(g, mat);
    top.receiveShadow = true;
    grp.add(top);
    if (skirtDepth > 0) {
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(sVerts, 3));
      sg.setIndex(sIdx);
      sg.computeVertexNormals();
      const skirt = new THREE.Mesh(sg, ledgeRimMat);
      skirt.receiveShadow = true;
      grp.add(skirt);
    }
    return grp;
  };

  // Build curved chamber floor shelves matching getChamberFloorY exactly (trimmed inside arched clay wall)
  for (const ch of CHAMBERS) {
    const pts = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const frac = -0.78 + (i / steps) * 1.56;
      const fx = ch.x + frac * ch.rx;
      const fy = getChamberFloorY(ch, fx);
      pts.push({ x: fx, y: fy, z: ch.z - 0.04 });
    }
    worldGroup.add(makeShelf(pts, 0.48, shelfMat, 0.16));
  }

  const findChamber = (px, py, pad = 0.72) => CHAMBERS.find((ch) => {
    const nx = (px - ch.x) / (ch.rx * pad);
    const ny = (py - ch.y) / (ch.ry * pad);
    return nx * nx + ny * ny < 1.0;
  }) || null;

  const insideChamber = (px, py, pad = 0.72) => Boolean(findChamber(px, py, pad));

  const chuteMat = new THREE.MeshStandardMaterial({ color: 0x5d341f, roughness: 0.96, side: THREE.DoubleSide });
  const addDoorConnector = (pt, ch) => {
    if (!ch) return;
    const minX = ch.x - ch.rx * 0.74;
    const maxX = ch.x + ch.rx * 0.74;
    const fx = Math.max(minX, Math.min(maxX, pt.x));
    const fy = getChamberFloorY(ch, fx) + 0.004;
    const dist = Math.hypot(pt.x - fx, pt.y - fy);
    if (dist < 0.06) return;

    if (pt.y > ch.y + ch.ry * 0.14) {
      // Roof/high-wall entry: smoothly flared vertical clay chute hugging the recessed wall cleanly down to the floor!
      const steps = 8;
      const verts = [];
      const idx = [];
      for (let s = 0; s <= steps; s++) {
        const u = -0.1 + (s / steps) * 1.12;
        const clampU = Math.max(0, Math.min(1, u));
        const hw = 0.23 - clampU * 0.055;
        const cx = pt.x + (fx - pt.x) * u;
        const cy = pt.y + (fy - pt.y) * u;
        const cz = Math.min(pt.z - 0.04, getExactCavityZ(cx, cy) + 0.12);
        const zBack = cz + (ch.z - 0.08 - cz) * clampU;
        verts.push(cx - hw, cy, zBack, cx + hw, cy, zBack);
        if (s < steps) {
          const a = s * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const chute = new THREE.Mesh(g, chuteMat);
      chute.receiveShadow = true;
      worldGroup.add(chute);

      // Subtle clay corner cap sealing diagonal shelf-to-chute seam even in tight Rainha zoom
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), shelfMat);
      cap.position.set(pt.x, pt.y - 0.02, pt.z - 0.03);
      cap.scale.set(1.15, 0.85, 0.82);
      worldGroup.add(cap);
    } else {
      // Low/side entry: short flush clay ramp meeting chamber floor shelf smoothly (zero gap, zero V-flap!)
      const rampPts = [
        { x: pt.x, y: pt.y, z: pt.z },
        { x: fx, y: fy, z: ch.z - 0.04 }
      ];
      worldGroup.add(makeShelf(rampPts, 0.22, shelfMat, 0.08));
    }
  };

  const clipBoundary = (a, b, aInside, pad) => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 6; k++) {
      const m = (lo + hi) * 0.5;
      const mx = a.x + (b.x - a.x) * m;
      const my = a.y + (b.y - a.y) * m;
      const mIn = insideChamber(mx, my, pad);
      if (mIn === aInside) lo = m;
      else hi = m;
    }
    const t = aInside ? hi : lo;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t
    };
  };

  const surfacePathMats = new Map();
  for (const edge of EDGES) {
    if (edge.tunnel) {
      const pad = 0.74;
      const fullPts = [];
      for (let i = 0; i <= 20; i++) {
        const p = evalTunnelFloorPose(edge, i / 20);
        fullPts.push({ x: p.x, y: p.y + 0.004, z: p.z - 0.04 });
      }
      // Split into contiguous outside-chamber runs snapped directly to chamber rim + doorway connector!
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          worldGroup.add(
            makeShelf(run, edge.surfaceEntry ? 0.16 : 0.24, edge.surfaceEntry ? shaftTrackMat : shelfMat, edge.surfaceEntry ? 0 : 0.1)
          );
        }
        run = [];
      };
      for (let i = 0; i < fullPts.length; i++) {
        const curr = fullPts[i];
        const currCh = findChamber(curr.x, curr.y, pad);
        if (i > 0) {
          const prev = fullPts[i - 1];
          const prevCh = findChamber(prev.x, prev.y, pad);
          if (prevCh && !currCh) {
            const bPt = clipBoundary(prev, curr, true, pad);
            addDoorConnector(bPt, prevCh);
            run.push(bPt);
            run.push(curr);
            continue;
          }
          if (!prevCh && currCh) {
            const bPt = clipBoundary(prev, curr, false, pad);
            addDoorConnector(bPt, currCh);
            run.push(bPt);
            flush();
            continue;
          }
        }
        if (currCh) flush();
        else run.push(curr);
      }
      flush();
    } else {
      const na = NODES[edge.a];
      const nb = NODES[edge.b];
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const x = na.x + (nb.x - na.x) * t;
        const z = na.z + (nb.z - na.z) * t;
        pts.push({ x, y: getSurfaceY(x, z) + 0.024, z });
      }
      const pMat = shaftTrackMat.clone();
      const shelf = makeShelf(pts, 0.2, pMat, 0);
      worldGroup.add(shelf);
      surfacePathMats.set(edge.id, { mat: pMat, mesh: shelf });
    }
  }

  // --- 6. Dynamic Interactive Ecological Props ---

  // 6a. Ripe fallen mango/pitanga wedge at S_FOOD_FRUIT (depletable & moldable!)
  const fruitGroup = new THREE.Group();
  const fruitNode = NODES.S_FOOD_FRUIT;
  fruitGroup.position.set(fruitNode.x, fruitNode.y + 0.24, fruitNode.z);
  const fruitSkinMat = new THREE.MeshStandardMaterial({ color: 0xe6842e, roughness: 0.45, metalness: 0.02 });
  const fruitFleshMat = new THREE.MeshStandardMaterial({ color: 0xf4bd3b, roughness: 0.55 });
  const moldMat = new THREE.MeshStandardMaterial({ color: 0x5c7c58, roughness: 0.96, visible: false });

  const fruitMain = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), fruitSkinMat);
  fruitMain.scale.set(1.35, 0.58, 0.96);
  fruitMain.castShadow = true;
  fruitMain.receiveShadow = true;
  fruitGroup.add(fruitMain);

  const biteSlice = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.22, 12), fruitFleshMat);
  biteSlice.position.set(-0.35, 0.24, 0.28);
  biteSlice.rotation.set(0.32, 0.2, 0.4);
  fruitGroup.add(biteSlice);

  const moldCluster = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + rand() * 0.14, 0), moldMat);
    tuft.position.set((rand() - 0.5) * 1.1, 0.36 + rand() * 0.12, (rand() - 0.5) * 0.7);
    moldCluster.add(tuft);
  }
  fruitGroup.add(moldCluster);
  worldGroup.add(fruitGroup);

  // 6b. Wild seed cluster at S_FOOD_SEEDS
  const seedNode = NODES.S_FOOD_SEEDS;
  const seedGroup = new THREE.Group();
  seedGroup.position.set(seedNode.x, seedNode.y + 0.05, seedNode.z);
  const seedMat = new THREE.MeshStandardMaterial({ color: 0xcfb074, roughness: 0.78 });
  const seedMeshes = [];
  for (let i = 0; i < 20; i++) {
    const sm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), seedMat);
    sm.scale.set(1.5, 0.72, 0.9);
    const a = rand() * Math.PI * 2;
    const d = rand() * 1.1;
    sm.position.set(Math.cos(a) * d, 0.04, Math.sin(a) * d);
    sm.rotation.y = rand() * Math.PI;
    sm.castShadow = true;
    seedGroup.add(sm);
    seedMeshes.push(sm);
  }
  worldGroup.add(seedGroup);

  // 6c. Living sprout with tiny honeydew aphids at S_APHIDS
  const aphidNode = NODES.S_APHIDS;
  const aphidGroup = new THREE.Group();
  aphidGroup.position.set(aphidNode.x, aphidNode.y, aphidNode.z);
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, 0.85, 0.08),
    new THREE.Vector3(-0.08, 1.75, 0.22),
    new THREE.Vector3(0.28, 2.35, 0.14)
  ]);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f7c3c, roughness: 0.72 });
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 14, 0.06, 6, false), stemMat);
  stem.castShadow = true;
  aphidGroup.add(stem);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.45, 0.22, 0.9, 0);
  leafShape.quadraticCurveTo(0.45, -0.25, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c9142, roughness: 0.65, side: THREE.DoubleSide });
  [0.35, 0.58, 0.82].forEach((t, idx) => {
    const pt = stemCurve.getPoint(t);
    const lf = new THREE.Mesh(leafGeo, leafMat);
    lf.position.copy(pt);
    lf.rotation.set(0.35 + idx * 0.1, idx * 2.1, 0.2);
    lf.scale.setScalar(0.95 - idx * 0.12);
    aphidGroup.add(lf);
  });
  const aphidMat = new THREE.MeshStandardMaterial({ color: 0xb7d96c, roughness: 0.35 });
  const honeydewMat = new THREE.MeshStandardMaterial({
    color: 0xffd268,
    emissive: 0x6b450a,
    roughness: 0.15
  });
  const aphidDrops = [];
  for (let i = 0; i < 6; i++) {
    const pt = stemCurve.getPoint(0.25 + i * 0.12);
    const ap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), aphidMat);
    ap.position.set(pt.x + (i % 2 ? 0.09 : -0.09), pt.y, pt.z + 0.06);
    aphidGroup.add(ap);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), honeydewMat);
    drop.position.set(ap.position.x, ap.position.y + 0.09, ap.position.z);
    aphidGroup.add(drop);
    aphidDrops.push(drop);
  }
  worldGroup.add(aphidGroup);

  // 6d. Spongy Fungus Garden recessed gracefully inside C2
  const fungusChamber = CHAMBERS.find((c) => c.id === 'C2');
  const fungusGroup = new THREE.Group();
  fungusGroup.position.set(fungusChamber.x, fungusChamber.y - 0.62, fungusChamber.z - 0.56);
  const fungusMat = new THREE.MeshStandardMaterial({
    map: fungusTex,
    color: 0xe6dcc2,
    emissive: 0x241e12,
    roughness: 0.92
  });
  const fungusLobes = [];
  for (let i = 0; i < 7; i++) {
    const l = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46 + rand() * 0.24, 1), fungusMat);
    l.position.set((i - 3) * 0.55 + (rand() - 0.5) * 0.18, 0.22 + (i % 2) * 0.16, (rand() - 0.5) * 0.24);
    l.scale.set(1.15, 0.72 + rand() * 0.3, 0.78);
    fungusGroup.add(l);
    fungusLobes.push(l);
  }
  worldGroup.add(fungusGroup);

  // 6e. Pantry food mound inside C1
  const pantryChamber = CHAMBERS.find((c) => c.id === 'C1');
  const pantryGroup = new THREE.Group();
  pantryGroup.position.set(pantryChamber.x, pantryChamber.y - 0.64, pantryChamber.z - 0.34);
  const pantryChunks = [];
  for (let i = 0; i < 18; i++) {
    const isSeed = i % 2 === 0;
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16 + rand() * 0.08, 0),
      isSeed ? seedMat : fruitFleshMat
    );
    m.position.set((rand() - 0.5) * 2.8, rand() * 0.35, (rand() - 0.5) * 0.4);
    pantryGroup.add(m);
    pantryChunks.push(m);
  }
  worldGroup.add(pantryGroup);

  // 6f. Midden waste pile at S_MIDDEN
  const middenNode = NODES.S_MIDDEN;
  const middenGroup = new THREE.Group();
  middenGroup.position.set(middenNode.x, middenNode.y + 0.04, middenNode.z);
  const wasteMat = new THREE.MeshStandardMaterial({ color: 0x453b2c, roughness: 0.96 });
  const wasteMeshes = [];
  for (let i = 0; i < 16; i++) {
    const wm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15 + rand() * 0.11, 0), wasteMat);
    const a = rand() * Math.PI * 2;
    const d = rand() * 1.1;
    wm.position.set(Math.cos(a) * d, rand() * 0.16, Math.sin(a) * d);
    wm.visible = i < 4;
    middenGroup.add(wm);
    wasteMeshes.push(wm);
  }
  worldGroup.add(middenGroup);

  // Subtle lived-in micro-props in C4 (Câmara Real), C6 (Descarte), and C7 (Abrigo)
  const royalCh = CHAMBERS.find((c) => c.id === 'C4');
  const royalStoneMat = new THREE.MeshStandardMaterial({ color: 0xc89a6f, roughness: 0.78 });
  for (let i = 0; i < 6; i++) {
    const rx = royalCh.x + (i - 2.5) * 0.52 + (rand() - 0.5) * 0.14;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + rand() * 0.08, 0), royalStoneMat);
    st.position.set(rx, getChamberFloorY(royalCh, rx) + 0.03, royalCh.z - 0.34 - (rand() * 0.14));
    st.scale.set(1.4, 0.45, 0.9);
    worldGroup.add(st);
  }

  const wasteCh = CHAMBERS.find((c) => c.id === 'C6');
  for (let i = 0; i < 5; i++) {
    const wx = wasteCh.x + (rand() - 0.5) * 1.4;
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + rand() * 0.06, 0), wasteMat);
    cr.position.set(wx, getChamberFloorY(wasteCh, wx) + 0.04, wasteCh.z - 0.28);
    worldGroup.add(cr);
  }

  const refugeCh = CHAMBERS.find((c) => c.id === 'C7');
  const mossBedMat = new THREE.MeshStandardMaterial({ color: 0x5c6848, roughness: 0.96 });
  for (let i = 0; i < 4; i++) {
    const mx = refugeCh.x + (i - 1.5) * 0.56;
    const mb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + rand() * 0.08, 0), mossBedMat);
    mb.position.set(mx, getChamberFloorY(refugeCh, mx) + 0.03, refugeCh.z - 0.32);
    mb.scale.set(1.3, 0.36, 0.85);
    worldGroup.add(mb);
  }

  // 6g. Rising floodwater sculpted strictly inside Poço de Drenagem (C5) bowl & Surface Dew Puddle
  const sumpChamber = CHAMBERS.find((c) => c.id === 'C5');
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x35798e,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide
  });
  // Curved elliptical slice matching lower basin of C5 so water NEVER leaks below floor or into clay!
  const sumpShape = new THREE.Shape();
  const sRx = sumpChamber.rx * 0.76;
  const sRy = 0.72;
  sumpShape.moveTo(-sRx, 0);
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI + (i / 18) * Math.PI; // bottom arc only
    sumpShape.lineTo(Math.cos(a) * sRx, Math.sin(a) * sRy);
  }
  sumpShape.closePath();
  const sumpGeo = new THREE.ExtrudeGeometry(sumpShape, { depth: 0.92, bevelEnabled: false });
  sumpGeo.translate(0, 0, -0.46);
  const sumpWaterMat = waterMat.clone();
  const sumpWater = new THREE.Mesh(sumpGeo, sumpWaterMat);
  sumpWater.position.set(sumpChamber.x, sumpChamber.y - 0.1, sumpChamber.z - 0.08);
  worldGroup.add(sumpWater);

  const poolNode = NODES.S_DEW_POOL;
  const puddleGeo = new THREE.CircleGeometry(1.75, 20);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleMesh = new THREE.Mesh(puddleGeo, waterMat);
  puddleMesh.position.set(poolNode.x, poolNode.y + 0.08, poolNode.z);
  puddleMesh.scale.set(1.2, 1, 0.86);
  worldGroup.add(puddleMesh);

  // 6h. Tunnel Collapse Full-Section Earth Seals (solid packed core + clods swallowing walkway!)
  const rubbleMap = new Map();
  const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x4b2416, roughness: 0.98 });
  const rubbleRimMat = new THREE.MeshStandardMaterial({ color: 0xb85c38, roughness: 0.94 });
  function ensureRubbleVisual(edgeId, severity) {
    let group = rubbleMap.get(edgeId);
    if (severity <= 0.01) {
      if (group) {
        worldGroup.remove(group);
        rubbleMap.delete(edgeId);
      }
      return;
    }
    if (!group) {
      const edge = EDGES.find((e) => e.id === edgeId);
      if (!edge) return;
      const liftY = edge.surfaceEntry ? 0.0 : edge.r * 0.56;
      const p0 = evalTunnelFloorPose(edge, 0.44);
      const mid = evalTunnelFloorPose(edge, 0.5);
      const p1 = evalTunnelFloorPose(edge, 0.56);
      const tx = p1.x - p0.x;
      const ty = p1.y - p0.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const angle = Math.atan2(ty, tx);

      group = new THREE.Group();
      group.position.set(mid.x, mid.y + liftY, mid.z - 0.08);
      group.rotation.z = angle;

      // Rounded clay plug tucked neatly inside the tunnel throat (never juts in front of the glass)
      const core = new THREE.Mesh(
        new THREE.DodecahedronGeometry(edge.r + 0.24, 0),
        rubbleMat
      );
      core.scale.set(1.15, 0.96, 0.85);
      group.add(core);

      for (let i = 0; i < 10; i++) {
        const span = ((i / 9) - 0.5) * (edge.r + 0.14) * 1.9;
        const along = Math.sin(i * 2.3) * 0.34;
        const clod = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.07, 0),
          i % 3 === 0 ? rubbleRimMat : rubbleMat
        );
        clod.position.set(along, span, 0.08 + Math.cos(i * 2.1) * 0.12);
        group.add(clod);
      }
      rubbleMap.set(edgeId, group);
      worldGroup.add(group);
    }
    const sc = 0.28 + Math.min(1, severity) * 0.72;
    group.scale.set(sc, sc, 1);
    group.children.forEach((c, idx) => {
      c.visible = idx === 0 || (idx - 1) / (group.children.length - 1) < severity;
    });
  }

  // 6i. Fallen Dry Leaf Obstacle — arched 3D golden-ochre leaf clearly sealing S_MOUND_LIP!
  const leafObsMat = new THREE.MeshStandardMaterial({
    color: 0xd9a14a,
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  const leafVeinMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1d, roughness: 0.85 });
  const entranceObstacle = new THREE.Group();
  const obsShape = new THREE.Shape();
  obsShape.moveTo(-0.85, 0);
  obsShape.quadraticCurveTo(-0.1, 0.62, 0.92, 0.06);
  obsShape.quadraticCurveTo(0.1, -0.58, -0.85, 0);
  const obsGeo = new THREE.ShapeGeometry(obsShape, 12);
  obsGeo.rotateX(-Math.PI / 2);
  // Subtle dome arch so leaf sits cleanly above the black hole rim
  const op = obsGeo.attributes.position;
  for (let i = 0; i < op.count; i++) {
    const ox = op.getX(i);
    const oz = op.getZ(i);
    op.setY(i, Math.max(0, 0.14 - (ox * ox * 0.09 + oz * oz * 0.22)));
  }
  obsGeo.computeVertexNormals();
  const leafBlade = new THREE.Mesh(obsGeo, leafObsMat);
  leafBlade.castShadow = true;
  entranceObstacle.add(leafBlade);
  const leafStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 1.85, 5), leafVeinMat);
  leafStem.rotation.z = Math.PI / 2;
  leafStem.position.set(0.02, 0.11, 0);
  entranceObstacle.add(leafStem);
  entranceObstacle.visible = false;
  worldGroup.add(entranceObstacle);

  // 6i-2. Discarded dry leaves pushed aside on the mound slope (never vanish into thin air!)
  const discardedLeafMeshes = [];
  const olhLip = NODES.S_MOUND_LIP;
  for (let i = 0; i < 5; i++) {
    const dl = entranceObstacle.clone();
    const dx = olhLip.x - 1.95 - (i % 3) * 0.52 - rand() * 0.25;
    const dz = olhLip.z - 0.55 - Math.floor(i / 3) * 0.85 - rand() * 0.2;
    dl.position.set(dx, getSurfaceY(dx, dz) + 0.08, dz);
    dl.rotation.set(0.18 + (rand() - 0.5) * 0.2, 0.4 + i * 0.85, (rand() - 0.5) * 0.16);
    dl.scale.setScalar(0.76 + rand() * 0.16);
    dl.visible = false;
    worldGroup.add(dl);
    discardedLeafMeshes.push(dl);
  }

  // 6i-3. Real excavated clay piles accumulating around each entrance as ants clear collapses & debris
  const freshClayMat = new THREE.MeshStandardMaterial({ color: 0xe07846, roughness: 0.9 });
  const moundDeposits = {};
  ['S_MOUND_LIP', 'S_EAST_LIP', 'S_WEST_LIP'].forEach((id) => {
    const n = NODES[id];
    const baseR = id === 'S_MOUND_LIP' ? 0.82 : 0.62;
    const list = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + rand() * 0.35;
      const rad = baseR + Math.floor(i / 8) * 0.36 + rand() * 0.22;
      const px = n.x + Math.cos(ang) * rad;
      const pz = Math.min(WORLD.frontZ - 0.14, n.z + Math.sin(ang) * rad * 0.65);
      const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.135 + rand() * 0.05, 0), freshClayMat);
      clod.position.set(px, getSurfaceY(px, pz) + 0.07, pz);
      clod.scale.set(1.25, 0.72 + rand() * 0.35, 1.1);
      clod.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      clod.castShadow = true;
      clod.visible = false;
      worldGroup.add(clod);
      list.push(clod);
    }
    moundDeposits[id] = list;
  });

  // 6i-4. Interior loose landslide debris clods resting on each chamber floor until ants sweep them away
  const chamberDebrisMap = new Map();
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x6e311d, roughness: 0.97 });
  for (const ch of CHAMBERS) {
    const clods = [];
    for (let i = 0; i < 6; i++) {
      const fx = ch.x + ((i / 5) - 0.5) * ch.rx * 1.18 + (rand() - 0.5) * 0.18;
      const fy = getChamberFloorY(ch, fx) + 0.06;
      const cMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + (i % 2) * 0.04, 0), debrisMat);
      cMesh.position.set(fx, fy, ch.z - 0.08 + (rand() - 0.5) * 0.2);
      cMesh.scale.set(1.25, 0.72, 1.0);
      cMesh.visible = false;
      worldGroup.add(cMesh);
      clods.push(cMesh);
    }
    chamberDebrisMap.set(ch.id, clods);
  }

  // 6i-5. Freshly-packed clay repair patches marking cleared tunnels (tangent-aligned to slope)
  const repairedPatchMat = new THREE.MeshStandardMaterial({ color: 0xbf7d52, roughness: 0.9, side: THREE.DoubleSide });
  const repairedPatches = new Map();
  for (const edge of EDGES) {
    if (!edge.collapsible) continue;
    const p = evalTunnelFloorPose(edge, 0.5);
    const p0 = evalTunnelFloorPose(edge, 0.44);
    const p1 = evalTunnelFloorPose(edge, 0.56);
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.32, 10), repairedPatchMat);
    const tangent = new THREE.Vector3(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z).normalize();
    const normal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    if (normal.y < 0) normal.negate();
    patch.position.set(p.x, p.y + 0.028, p.z - 0.03);
    patch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    patch.visible = false;
    worldGroup.add(patch);
    repairedPatches.set(edge.id, patch);
  }

  // 6j. Two wide, soft subterranean chamber fill lights (4x faster than 8 point lights!)
  const chamberLights = [];
  const lightSpecs = [
    { x: -4.8, y: -5.4, color: 0xffd19d, intensity: 3.4, dist: 19.5 },
    { x: 4.8, y: -4.8, color: 0xf4dca8, intensity: 2.6, dist: 16.5 }
  ];
  lightSpecs.forEach((spec) => {
    const pl = new THREE.PointLight(spec.color, spec.intensity, spec.dist, 1.35);
    pl.position.set(spec.x, spec.y, WORLD.frontZ + 1.85);
    scene.add(pl);
    chamberLights.push(pl);
  });

  const cBaseTrail = new THREE.Color(0x875133);
  const cWornTrail = new THREE.Color(0xc98b5b);
  const cClearWater = new THREE.Color(0x35798e);
  const cMuddyWater = new THREE.Color(0x6c5838);
  const cOldCollar = new THREE.Color(0x783924);
  const cFreshCollar = new THREE.Color(0xe07846);

  // Update visual props based on live simulation state
  function updateEcology(state, time) {
    // Fruit depletion & mold
    const foodRatio = Math.max(0, Math.min(1, state.worldFood / 100));
    const fScale = 0.25 + foodRatio * 0.75;
    fruitMain.scale.set(1.35 * fScale, 0.58 * fScale, 0.96 * fScale);
    biteSlice.visible = foodRatio > 0.18;
    biteSlice.scale.setScalar(fScale);
    moldMat.visible = state.moldLevel > 0.22;
    moldCluster.scale.setScalar(0.5 + state.moldLevel * 0.95);

    // Seed pile depletion
    const activeSeeds = Math.ceil((state.worldSeeds / 100) * seedMeshes.length);
    seedMeshes.forEach((sm, idx) => {
      sm.visible = idx < activeSeeds;
    });

    // Aphid honeydew sheen pulse
    aphidDrops.forEach((d, idx) => {
      const s = 0.65 + state.honeydewLevel * 0.65 + Math.sin(time * 2.2 + idx) * 0.12;
      d.scale.setScalar(s);
    });
    aphidGroup.rotation.z = Math.sin(time * 1.4 + state.wind * 2.0) * (0.04 + state.wind * 0.08);

    // Fungus garden vitality & breathing
    const fungRatio = Math.max(0.28, Math.min(1.25, state.fungusHealth / 78));
    fungusLobes.forEach((l, idx) => {
      const pulse = 1 + Math.sin(time * 1.1 + idx) * 0.03;
      l.scale.set(1.15 * fungRatio * pulse, (0.72 + (idx % 2) * 0.18) * fungRatio * pulse, 0.85 * fungRatio);
    });
    fungusMat.color.setHex(state.fungusHealth > 45 ? 0xe6dcc2 : 0x9b8c72);

    // Pantry chunks
    const activeChunks = Math.ceil((Math.min(120, state.foodStore) / 120) * pantryChunks.length);
    pantryChunks.forEach((m, idx) => {
      m.visible = idx < activeChunks;
    });

    // Midden pile growth
    const activeWaste = Math.min(wasteMeshes.length, 3 + Math.floor(state.middenCount));
    wasteMeshes.forEach((w, idx) => {
      w.visible = idx < activeWaste;
    });

    // Sump flood level strictly scaled within the curved basin bowl of C5 (muddied by C5 silt!)
    const flood = Math.max(0, Math.min(1, state.floodLevel));
    sumpWater.visible = flood > 0.04;
    sumpWater.scale.set(1, Math.max(0.08, flood), 1);
    sumpWater.position.y = sumpChamber.y - 0.1 - (1 - flood) * sRy;
    const c5Silt = Math.max(0, Math.min(1, state.chamberDebris?.C5 || 0));
    sumpWaterMat.color.copy(cClearWater).lerp(cMuddyWater, c5Silt);

    const pScale = 0.35 + Math.max(0, Math.min(1, state.puddleLevel)) * 0.88;
    puddleMesh.scale.set(1.2 * pScale, 1, 0.86 * pScale);
    puddleMesh.visible = state.puddleLevel > 0.05;

    // Entrance obstacle (tilted with mound normal & hovering cleanly over the dark Olheiro rim)
    const obs = state.entranceBlock;
    entranceObstacle.visible = obs > 0.02;
    if (entranceObstacle.visible) {
      const lip = NODES.S_MOUND_LIP;
      const slide = (1 - obs) * 1.95;
      const lx = lip.x - slide;
      const ly = getSurfaceY(lx, lip.z) + 0.22;
      entranceObstacle.position.set(lx, ly, lip.z);
      if (entranceQuats.S_MOUND_LIP) {
        entranceObstacle.quaternion.copy(entranceQuats.S_MOUND_LIP);
      }
      entranceObstacle.rotateY(0.28 + slide * 0.45);
    }

    // Living terrain mutations: discarded leaves, excavated clay mounds, raised levee collars
    const disc = state.discardedLeaves || 0;
    discardedLeafMeshes.forEach((dl, idx) => {
      dl.visible = idx < disc;
    });

    if (state.excavatedPiles) {
      ['S_MOUND_LIP', 'S_EAST_LIP', 'S_WEST_LIP'].forEach((id) => {
        const count = state.excavatedPiles[id] || 0;
        const list = moundDeposits[id];
        if (list) list.forEach((clod, idx) => { clod.visible = idx < count; });
        const collar = entranceCollars[id];
        if (collar) {
          const boost = Math.min(0.42, count * 0.035);
          collar.scale.set(1 + boost * 0.35, 1 + boost * 0.35, 1 + boost * 1.8);
          collar.material.color.copy(cOldCollar).lerp(cFreshCollar, Math.min(1, count / 10));
        }
      });
    }

    // Interior chamber debris clods resting on floor until cleared
    if (state.chamberDebris) {
      chamberDebrisMap.forEach((clods, chId) => {
        const sev = state.chamberDebris[chId] || 0;
        clods.forEach((cMesh, idx) => {
          cMesh.visible = sev > 0.05 && idx / clods.length < sev;
        });
      });
    }

    // Worn packed-earth surface footpaths brightening with ant traffic
    if (state.pathWear) {
      surfacePathMats.forEach(({ mat }, edgeId) => {
        const wear = state.pathWear[edgeId] || 0;
        mat.color.copy(cBaseTrail).lerp(cWornTrail, wear);
      });
    }

    // Repaired tunnel floor patches & active collapses
    for (const edge of EDGES) {
      if (edge.collapsible) {
        const sev = state.collapses[edge.id] || 0;
        ensureRubbleVisual(edge.id, sev);
        const rp = repairedPatches.get(edge.id);
        if (rp) rp.visible = sev <= 0.05 && Boolean(state.repairedEdges && state.repairedEdges[edge.id]);
      }
    }
  }

  return {
    worldGroup,
    cutawayMat,
    surfaceMat,
    glassPane,
    chamberLights,
    updateEcology
  };
}
