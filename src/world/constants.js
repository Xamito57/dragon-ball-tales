// Terrarium block bounds and single source of truth for topology,
// soil horizons, chambers, surface points of interest, and tunnel edges.

export const WORLD = {
  minX: -16,
  maxX: 16,
  minZ: -8.6,
  frontZ: 5.2,      // Cutaway soil front plane
  glassZ: 5.42,     // Optical glass front pane
  bottomY: -12.4,   // Bedrock base
  cavityDepth: 2.35 // Max recessed Z depth behind frontZ inside chambers
};

// Organic asymmetric surface elevation (Brazilian cerrado/quintal slope).
// Left shoulder rises into the main mound around a root stump; right side
// slopes gently down to the foraging ground and broken terracotta shelter.
export function getSurfaceY(x, z) {
  // Subtle broad slope (higher left, gentler right)
  let y = 0.48 - x * 0.032 + Math.sin(x * 0.24 + 0.6) * 0.26 + Math.cos(z * 0.32 - 0.3) * 0.2;

  // Main anthill mound (Olheiro Principal) near (-6.2, +2.7)
  const mdx = x - (-6.2);
  const mdz = z - 2.6;
  const md2 = mdx * mdx * 0.095 + mdz * mdz * 0.14;
  const mound = Math.exp(-md2) * 2.55;
  // Shallow funnel crater right at the main entrance mouth (-6.2, 3.6)
  const cdx = x - (-6.2);
  const cdz = z - 3.6;
  const crater = Math.exp(-(cdx * cdx * 0.9 + cdz * cdz * 1.15)) * 0.72;
  y += mound - crater;

  // Secondary east ventilation turret near (+4.4, +3.6)
  const edx = x - 4.4;
  const edz = z - 3.6;
  y += Math.exp(-(edx * edx * 0.45 + edz * edz * 0.55)) * 0.92;
  y -= Math.exp(-(edx * edx * 2.1 + edz * edz * 2.4)) * 0.38;

  // West hygiene shaft lip near (-11.6, +3.3)
  const wdx = x - (-11.6);
  const wdz = z - 3.3;
  y += Math.exp(-(wdx * wdx * 0.55 + wdz * wdz * 0.6)) * 0.65;
  y -= Math.exp(-(wdx * wdx * 2.4 + wdz * wdz * 2.4)) * 0.3;

  // Shallow pebble dew hollow / rain puddle basin at (+0.9, -2.2)
  const pdx = x - 0.9;
  const pdz = z - (-2.2);
  y -= Math.exp(-(pdx * pdx * 0.18 + pdz * pdz * 0.25)) * 0.62;

  // Far back ridge rising subtly behind the foraging ground
  const backRidge = Math.max(0, (-z - 3.5) / 5.2);
  y += backRidge * backRidge * 1.25;

  // Midden depression on far left (-13.4, -1.8)
  const ldx = x - (-13.4);
  const ldz = z - (-1.8);
  y -= Math.exp(-(ldx * ldx * 0.24 + ldz * ldz * 0.24)) * 0.35;

  // Slight organic micro-undulation
  y += Math.sin(x * 1.15 + z * 0.85) * 0.055 + Math.cos(x * 0.6 - z * 1.4) * 0.04;

  return y;
}

export function isCutawayNode(node) {
  return node.kind === 'chamber' || node.kind === 'junction' || node.kind === 'shaft';
}

// Underground chambers sculpted cleanly into the front cross-section slice
export const CHAMBERS = [
  {
    id: 'C0',
    label: 'Vestíbulo e Guarita',
    shortLabel: 'Guarita',
    desc: 'Entrada vigiada por soldadas. Selada com terra durante chuvas e ataques.',
    x: -5.6, y: -1.9, z: 4.35, rx: 2.25, ry: 1.05,
    kind: 'chamber', floorOffset: -0.68, role: 'guard'
  },
  {
    id: 'C1',
    label: 'Despensa de Grãos e Néctar',
    shortLabel: 'Despensa',
    desc: 'Setor alto e ventilado onde as forrageiras estocam comida longe da umidade.',
    x: 3.1, y: -2.85, z: 4.35, rx: 2.75, ry: 1.18,
    kind: 'chamber', floorOffset: -0.78, role: 'food'
  },
  {
    id: 'C2',
    label: 'Horta de Fungos',
    shortLabel: 'Horta',
    desc: 'Câmara úmida sob a sombra da pedra; jardineiras cultivam o fungo que alimenta a colônia.',
    x: -1.9, y: -5.45, z: 4.32, rx: 3.05, ry: 1.38,
    kind: 'chamber', floorOffset: -0.92, role: 'fungus'
  },
  {
    id: 'C3',
    label: 'Berçário e Creche',
    shortLabel: 'Berçário',
    desc: 'Protegido pelas raízes fundas. Babás aquecem e evacuam ovos e larvas se alagar.',
    x: -8.9, y: -5.65, z: 4.35, rx: 2.75, ry: 1.28,
    kind: 'chamber', floorOffset: -0.84, role: 'nursery'
  },
  {
    id: 'C4',
    label: 'Câmara Real',
    shortLabel: 'Câmara Real',
    desc: 'Abóbada mais profunda, protegida por corredor-gargalo. Morada de Dona Amália.',
    x: -3.5, y: -9.55, z: 4.3, rx: 3.35, ry: 1.48,
    kind: 'chamber', floorOffset: -1.0, role: 'royal'
  },
  {
    id: 'C5',
    label: 'Poço de Drenagem',
    shortLabel: 'Drenagem',
    desc: 'Recolhe infiltração das chuvas fortes para poupar o berçário e a despensa.',
    x: 6.9, y: -8.55, z: 4.32, rx: 2.7, ry: 1.35,
    kind: 'chamber', floorOffset: -0.92, role: 'sump'
  },
  {
    id: 'C6',
    label: 'Câmara de Descarte',
    shortLabel: 'Descarte',
    desc: 'Área lateral de triagem para resíduos, cascas e bolor antes de subir ao lixão.',
    x: 10.6, y: -4.45, z: 4.32, rx: 2.05, ry: 1.0,
    kind: 'chamber', floorOffset: -0.66, role: 'waste'
  },
  {
    id: 'C7',
    label: 'Abrigo das Raízes',
    shortLabel: 'Abrigo',
    desc: 'Refúgio oeste para descanso ou abrigo emergencial em desabamentos.',
    x: -11.4, y: -8.55, z: 4.32, rx: 2.15, ry: 1.02,
    kind: 'chamber', floorOffset: -0.66, role: 'refuge'
  }
];

// Intermediate curved junctions for organic tunnel geometry & smooth navigation
const JUNCTIONS = [
  { id: 'J01', x: -1.5, y: -2.2, z: 4.38, r: 0.44, kind: 'junction' },
  { id: 'J02', x: -6.7, y: -3.65, z: 4.38, r: 0.44, kind: 'junction' },
  { id: 'J03', x: -4.3, y: -4.35, z: 4.35, r: 0.42, kind: 'junction' },
  { id: 'J04', x: 1.9, y: -4.75, z: 4.38, r: 0.42, kind: 'junction' },
  { id: 'J05', x: -7.1, y: -8.1, z: 4.35, r: 0.42, kind: 'junction' },
  { id: 'J06', x: 1.9, y: -8.15, z: 4.35, r: 0.42, kind: 'junction' },
  { id: 'J07', x: 7.2, y: -4.95, z: 4.36, r: 0.42, kind: 'junction' },
  { id: 'J08', x: -11.6, y: -2.4, z: 4.35, r: 0.42, kind: 'junction' },
  { id: 'J09', x: -9.8, y: -8.25, z: 4.35, r: 0.4, kind: 'junction' },
  { id: 'J10', x: -1.4, y: -7.75, z: 4.35, r: 0.4, kind: 'junction' },
  { id: 'J11', x: 4.4, y: -0.75, z: 4.36, r: 0.42, kind: 'shaft' },
  { id: 'J12', x: -6.2, y: 0.25, z: 4.35, r: 0.48, kind: 'shaft' },
  { id: 'J13', x: -11.6, y: -0.35, z: 4.32, r: 0.4, kind: 'shaft' }
];

// Surface ecological landmarks (positioned intentionally by Impeccable layout thesis)
const SURFACE_POIS = [
  { id: 'S_MOUND_LIP', x: -6.2, z: 3.65, kind: 'surface', role: 'entrance', label: 'Olheiro Principal' },
  { id: 'S_EAST_LIP', x: 4.4, z: 3.65, kind: 'surface', role: 'entrance', label: 'Respiro Leste' },
  { id: 'S_WEST_LIP', x: -11.6, z: 3.35, kind: 'surface', role: 'entrance', label: 'Saída Oeste' },
  { id: 'S_MIDDEN', x: -13.4, z: -1.8, kind: 'surface', role: 'midden', label: 'Lixão da Colônia' },
  { id: 'S_CROSSROAD', x: -1.3, z: 1.5, kind: 'surface', role: 'path' },
  { id: 'S_DEW_POOL', x: 0.9, z: -2.2, kind: 'surface', role: 'water', label: 'Poça de Orvalho' },
  { id: 'S_FOOD_FRUIT', x: 8.6, z: 0.9, kind: 'surface', role: 'food', label: 'Manga Caída' },
  { id: 'S_FOOD_SEEDS', x: 11.4, z: -2.8, kind: 'surface', role: 'seeds', label: 'Sementes' },
  { id: 'S_APHIDS', x: 5.9, z: -4.4, kind: 'surface', role: 'aphids', label: 'Broto com Pulgões' },
  { id: 'S_PATROL_N', x: -2.4, z: -5.4, kind: 'surface', role: 'patrol' },
  { id: 'S_TERRACOTTA', x: 10.6, z: -5.8, kind: 'surface', role: 'shelter', label: 'Caco de Vaso' },
  { id: 'S_PREDATOR_GATE', x: 13.8, z: -4.1, kind: 'surface', role: 'perimeter' }
];

// Graph nodes dictionary
export const NODES = {};
for (const c of CHAMBERS) {
  NODES[c.id] = { ...c, walkY: c.y + c.floorOffset };
}
for (const j of JUNCTIONS) {
  NODES[j.id] = { ...j, walkY: j.y - j.r * 0.56 };
}
for (const s of SURFACE_POIS) {
  const sy = getSurfaceY(s.x, s.z);
  NODES[s.id] = { ...s, y: sy, walkY: sy + 0.03 };
}

// Connected edges (both visual tunnels underground and walkable routes on surface).
// Underground edges carry radius `r` and curve control offset `bend` for the SDF carver.
export const EDGES = [
  // Entrances / vertical shafts (cutaway transitions)
  { a: 'S_MOUND_LIP', b: 'J12', tunnel: true, r: 0.48, bend: [0.05, 0.0], surfaceEntry: true },
  { a: 'J12', b: 'C0', tunnel: true, r: 0.46, bend: [0.22, -0.05], collapsible: true },
  { a: 'S_EAST_LIP', b: 'J11', tunnel: true, r: 0.42, bend: [0.0, 0.0], surfaceEntry: true },
  { a: 'J11', b: 'C1', tunnel: true, r: 0.44, bend: [-0.28, -0.08], collapsible: true },
  { a: 'S_WEST_LIP', b: 'J13', tunnel: true, r: 0.4, bend: [0.0, 0.0], surfaceEntry: true },
  { a: 'J13', b: 'J08', tunnel: true, r: 0.4, bend: [-0.15, -0.1], collapsible: true },

  // Underground gallery loops
  { a: 'C0', b: 'J01', tunnel: true, r: 0.44, bend: [0.1, 0.35], collapsible: true },
  { a: 'J01', b: 'C1', tunnel: true, r: 0.44, bend: [0.1, -0.25], collapsible: true },
  { a: 'C0', b: 'J02', tunnel: true, r: 0.45, bend: [-0.4, 0.15] },
  { a: 'J02', b: 'C3', tunnel: true, r: 0.45, bend: [-0.18, -0.22], collapsible: true },
  { a: 'C0', b: 'J03', tunnel: true, r: 0.42, bend: [0.35, -0.2] },
  { a: 'J03', b: 'C2', tunnel: true, r: 0.44, bend: [0.18, 0.2], collapsible: true },
  { a: 'C1', b: 'J04', tunnel: true, r: 0.43, bend: [0.1, 0.28], collapsible: true },
  { a: 'J04', b: 'C2', tunnel: true, r: 0.44, bend: [-0.08, -0.32] },
  { a: 'C3', b: 'J05', tunnel: true, r: 0.42, bend: [0.45, -0.2] },
  { a: 'J05', b: 'C4', tunnel: true, r: 0.42, bend: [0.22, -0.35], collapsible: true },
  { a: 'C2', b: 'J10', tunnel: true, r: 0.4, bend: [0.22, 0.08] },
  { a: 'J10', b: 'C4', tunnel: true, r: 0.4, bend: [-0.25, 0.18], collapsible: true },
  { a: 'C4', b: 'J06', tunnel: true, r: 0.42, bend: [0.1, 0.35] },
  { a: 'J06', b: 'C5', tunnel: true, r: 0.43, bend: [0.25, -0.28], floodProne: true },
  { a: 'J04', b: 'J06', tunnel: true, r: 0.39, bend: [0.55, 0.1], floodProne: true },
  { a: 'C1', b: 'J07', tunnel: true, r: 0.42, bend: [0.2, 0.25] },
  { a: 'J07', b: 'C6', tunnel: true, r: 0.42, bend: [0.05, 0.22], collapsible: true },
  { a: 'J07', b: 'C5', tunnel: true, r: 0.42, bend: [0.32, 0.1], floodProne: true },
  { a: 'J08', b: 'C3', tunnel: true, r: 0.42, bend: [-0.15, -0.2] },
  { a: 'J08', b: 'J09', tunnel: true, r: 0.39, bend: [-0.65, -0.15] },
  { a: 'J09', b: 'C7', tunnel: true, r: 0.42, bend: [-0.08, 0.2] },
  { a: 'J09', b: 'J05', tunnel: true, r: 0.39, bend: [0.05, 0.28] },

  // Surface foraging paths
  { a: 'S_MOUND_LIP', b: 'S_CROSSROAD', tunnel: false },
  { a: 'S_MOUND_LIP', b: 'S_WEST_LIP', tunnel: false },
  { a: 'S_WEST_LIP', b: 'S_MIDDEN', tunnel: false },
  { a: 'S_CROSSROAD', b: 'S_EAST_LIP', tunnel: false },
  { a: 'S_CROSSROAD', b: 'S_DEW_POOL', tunnel: false },
  { a: 'S_CROSSROAD', b: 'S_PATROL_N', tunnel: false },
  { a: 'S_EAST_LIP', b: 'S_FOOD_FRUIT', tunnel: false },
  { a: 'S_DEW_POOL', b: 'S_APHIDS', tunnel: false },
  { a: 'S_DEW_POOL', b: 'S_FOOD_FRUIT', tunnel: false },
  { a: 'S_DEW_POOL', b: 'S_PATROL_N', tunnel: false },
  { a: 'S_FOOD_FRUIT', b: 'S_FOOD_SEEDS', tunnel: false },
  { a: 'S_FOOD_FRUIT', b: 'S_APHIDS', tunnel: false },
  { a: 'S_APHIDS', b: 'S_TERRACOTTA', tunnel: false },
  { a: 'S_FOOD_SEEDS', b: 'S_TERRACOTTA', tunnel: false },
  { a: 'S_FOOD_SEEDS', b: 'S_PREDATOR_GATE', tunnel: false },
  { a: 'S_TERRACOTTA', b: 'S_PREDATOR_GATE', tunnel: false },
  { a: 'S_PATROL_N', b: 'S_MIDDEN', tunnel: false }
];

// Give every edge a deterministic ID and build adjacency lookup
export const ADJACENCY = {};
export const EDGE_MAP = {};
Object.keys(NODES).forEach((id) => {
  ADJACENCY[id] = [];
});

EDGES.forEach((edge, idx) => {
  edge.id = `${edge.a}__${edge.b}`;
  edge.index = idx;
  EDGE_MAP[edge.id] = edge;
  EDGE_MAP[`${edge.b}__${edge.a}`] = edge;
  ADJACENCY[edge.a].push({ to: edge.b, edge });
  ADJACENCY[edge.b].push({ to: edge.a, edge });
});

// Evaluate smooth curve point along a tunnel edge in XY cutaway coordinates
export function evalTunnelCurve(edge, t) {
  const na = NODES[edge.a];
  const nb = NODES[edge.b];
  const mx = (na.x + nb.x) * 0.5 + (edge.bend ? edge.bend[0] : 0);
  const my = (na.y + nb.y) * 0.5 + (edge.bend ? edge.bend[1] : 0);
  const mz = (na.z + nb.z) * 0.5;
  const inv = 1 - t;
  return {
    x: inv * inv * na.x + 2 * inv * t * mx + t * t * nb.x,
    y: inv * inv * na.y + 2 * inv * t * my + t * t * nb.y,
    z: inv * inv * na.z + 2 * inv * t * mz + t * t * nb.z
  };
}

// Compute the exact SDF (> 0 means inside carved cavity) of all underground chambers & tunnels
export function evalCutawaySDF(x, y) {
  let d = -999;

  // Smooth union helper for organic rounded clay intersections
  const smin = (a, b, k = 0.48) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + h * h * k * 0.25;
  };

  // Organic wobble noise so no chamber or tunnel looks like a plotted vector ellipse
  const wobble =
    Math.sin(x * 1.9 + y * 1.3) * 0.085 +
    Math.cos(x * 3.1 - y * 2.7) * 0.048 +
    Math.sin(x * 5.2 + y * 4.4) * 0.022;

  for (const c of CHAMBERS) {
    // Slightly flatter floor, domed arched roof (realistic ant chamber!)
    const dy = y - c.y;
    const flatFloor = dy < 0 ? dy * 1.18 : dy * 0.96;
    const nx = (x - c.x) / c.rx;
    const ny = flatFloor / c.ry;
    const dist = (1.0 - Math.sqrt(nx * nx + ny * ny)) * Math.min(c.rx, c.ry);
    d = smin(d, dist + wobble, 0.55);
  }

  // Carved tunnels (sample quadratic Bezier segments)
  for (const edge of EDGES) {
    if (!edge.tunnel) continue;
    const steps = 10;
    let best = -999;
    let prev = evalTunnelCurve(edge, 0);
    for (let i = 1; i <= steps; i++) {
      const curr = evalTunnelCurve(edge, i / steps);
      const vx = curr.x - prev.x;
      const vy = curr.y - prev.y;
      const wx = x - prev.x;
      const wy = y - prev.y;
      const segLen2 = vx * vx + vy * vy + 1e-6;
      const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / segLen2));
      const px = prev.x + t * vx;
      const py = prev.y + t * vy;
      const dist = edge.r - Math.hypot(x - px, y - py);
      if (dist > best) best = dist;
      prev = curr;
    }
    d = smin(d, best + wobble * 0.58, 0.34);
  }

  return d;
}

// Compute the soil palette RGB for any cross-section point (x, y) — Brazilian Terra Roxa / Latossolo
export function sampleSoilLayer(x, y, surfY) {
  const depth = surfY - y;
  const wave =
    Math.sin(x * 0.31 + 0.5) * 0.38 +
    Math.cos(x * 0.72 - 1.1) * 0.16 +
    Math.sin(y * 1.4 + x * 0.25) * 0.14;
  const d = depth + wave;

  if (d < 0.72) {
    return { horizon: 0, base: [56, 39, 28], dark: [36, 24, 17] }; // Horizonte O: húmus escuro e serrapilheira
  }
  if (d < 4.1) {
    return { horizon: 1, base: [132, 62, 41], dark: [78, 35, 23] }; // Horizonte A: terra roxa / argila vermelha
  }
  if (d < 8.9) {
    return { horizon: 2, base: [150, 88, 52], dark: [86, 48, 28] }; // Horizonte B: latossolo ocre-ferruginoso
  }
  return { horizon: 3, base: [92, 76, 66], dark: [52, 44, 39] };   // Horizonte C: cascalho úmido e saprolito
}

// Camera presets tailored for immediate macro awe + complete observation
export const CAMERA_PRESETS = {
  close: {
    id: 'close',
    label: 'Close-up',
    pos: [-1.4, -2.5, 19.6],
    target: [-2.1, -4.4, 3.8]
  },
  overview: {
    id: 'overview',
    label: 'Corte Geral',
    pos: [2.2, 2.2, 34.5],
    target: [-0.8, -3.5, 1.5]
  },
  surface: {
    id: 'surface',
    label: 'Superfície',
    pos: [9.5, 11.8, 17.5],
    target: [0.2, 0.2, -0.8]
  },
  royal: {
    id: 'royal',
    label: 'Câmara Real',
    pos: [-2.8, -8.3, 14.5],
    target: [-3.5, -9.4, 3.7]
  },
  foraging: {
    id: 'foraging',
    label: 'Forrageio',
    pos: [12.4, 5.2, 11.5],
    target: [7.6, 0.1, -0.8]
  }
};
