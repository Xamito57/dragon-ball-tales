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
  // Shallow funnel crater right at the main entrance mouth (-6.2, 4.35)
  const cdx = x - (-6.2);
  const cdz = z - 4.35;
  const crater = Math.exp(-(cdx * cdx * 0.9 + cdz * cdz * 1.15)) * 0.72;
  y += mound - crater;

  // Secondary east ventilation turret near (+4.4, +4.35)
  const edx = x - 4.4;
  const edz = z - 4.35;
  y += Math.exp(-(edx * edx * 0.45 + edz * edz * 0.55)) * 0.92;
  y -= Math.exp(-(edx * edx * 2.1 + edz * edz * 2.4)) * 0.38;

  // West hygiene shaft lip near (-11.6, +4.32)
  const wdx = x - (-11.6);
  const wdz = z - 4.32;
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

// Surface ecological landmarks — entrance portals align EXACTLY above cutaway shafts!
const SURFACE_POIS = [
  { id: 'S_MOUND_LIP', x: -6.2, z: 4.35, kind: 'surface', role: 'entrance', label: 'Olheiro' },
  { id: 'S_EAST_LIP', x: 4.4, z: 4.35, kind: 'surface', role: 'entrance', label: 'Respiro' },
  { id: 'S_WEST_LIP', x: -11.6, z: 4.32, kind: 'surface', role: 'entrance', label: 'Saída Oeste' },
  { id: 'S_MIDDEN', x: -13.4, z: -1.8, kind: 'surface', role: 'midden', label: 'Lixão' },
  { id: 'S_CROSSROAD', x: -1.3, z: 1.5, kind: 'surface', role: 'path' },
  { id: 'S_DEW_POOL', x: 0.9, z: -2.2, kind: 'surface', role: 'water', label: 'Poça' },
  { id: 'S_FOOD_FRUIT', x: 8.6, z: 0.9, kind: 'surface', role: 'food', label: 'Manga' },
  { id: 'S_FOOD_SEEDS', x: 11.4, z: -2.8, kind: 'surface', role: 'seeds', label: 'Sementes' },
  { id: 'S_APHIDS', x: 5.9, z: -4.4, kind: 'surface', role: 'aphids', label: 'Pulgões' },
  { id: 'S_PATROL_N', x: -2.4, z: -5.4, kind: 'surface', role: 'patrol' },
  { id: 'S_TERRACOTTA', x: 10.6, z: -5.8, kind: 'surface', role: 'shelter', label: 'Vaso' },
  { id: 'S_PREDATOR_GATE', x: 13.8, z: -4.1, kind: 'surface', role: 'perimeter' }
];

// Graph nodes dictionary
export const NODES = {};
for (const c of CHAMBERS) {
  NODES[c.id] = { ...c, walkY: c.y + c.floorOffset };
}
for (const j of JUNCTIONS) {
  NODES[j.id] = { ...j, walkY: j.y - j.r * 0.62 };
}
for (const s of SURFACE_POIS) {
  const sy = getSurfaceY(s.x, s.z);
  NODES[s.id] = { ...s, y: sy, walkY: sy + 0.03 };
}

// Connected edges (both visual tunnels underground and walkable routes on surface).
export const EDGES = [
  // Entrances / vertical shafts (exact vertical alignment with S_*_LIP!)
  { a: 'S_MOUND_LIP', b: 'J12', tunnel: true, r: 0.5, bend: [0.02, 0.0], surfaceEntry: true },
  { a: 'J12', b: 'C0', tunnel: true, r: 0.48, bend: [0.16, -0.05], collapsible: true },
  { a: 'S_EAST_LIP', b: 'J11', tunnel: true, r: 0.44, bend: [0.0, 0.0], surfaceEntry: true },
  { a: 'J11', b: 'C1', tunnel: true, r: 0.44, bend: [-0.22, -0.06], collapsible: true },
  { a: 'S_WEST_LIP', b: 'J13', tunnel: true, r: 0.42, bend: [0.0, 0.0], surfaceEntry: true },
  { a: 'J13', b: 'J08', tunnel: true, r: 0.42, bend: [-0.1, -0.08], collapsible: true },

  // Underground gallery loops
  { a: 'C0', b: 'J01', tunnel: true, r: 0.46, bend: [0.1, 0.28], collapsible: true },
  { a: 'J01', b: 'C1', tunnel: true, r: 0.46, bend: [0.1, -0.2], collapsible: true },
  { a: 'C0', b: 'J02', tunnel: true, r: 0.46, bend: [-0.36, 0.14] },
  { a: 'J02', b: 'C3', tunnel: true, r: 0.46, bend: [-0.16, -0.2], collapsible: true },
  { a: 'C0', b: 'J03', tunnel: true, r: 0.44, bend: [0.3, -0.18] },
  { a: 'J03', b: 'C2', tunnel: true, r: 0.45, bend: [0.16, 0.18], collapsible: true },
  { a: 'C1', b: 'J04', tunnel: true, r: 0.44, bend: [0.1, 0.24], collapsible: true },
  { a: 'J04', b: 'C2', tunnel: true, r: 0.45, bend: [-0.08, -0.28] },
  { a: 'C3', b: 'J05', tunnel: true, r: 0.44, bend: [0.4, -0.18] },
  { a: 'J05', b: 'C4', tunnel: true, r: 0.44, bend: [0.18, -0.3], collapsible: true },
  { a: 'C2', b: 'J10', tunnel: true, r: 0.42, bend: [0.18, 0.08] },
  { a: 'J10', b: 'C4', tunnel: true, r: 0.42, bend: [-0.22, 0.16], collapsible: true },
  { a: 'C4', b: 'J06', tunnel: true, r: 0.44, bend: [0.1, 0.3] },
  { a: 'J06', b: 'C5', tunnel: true, r: 0.44, bend: [0.22, -0.24], floodProne: true },
  { a: 'J04', b: 'J06', tunnel: true, r: 0.41, bend: [0.5, 0.1], floodProne: true },
  { a: 'C1', b: 'J07', tunnel: true, r: 0.43, bend: [0.18, 0.22] },
  { a: 'J07', b: 'C6', tunnel: true, r: 0.43, bend: [0.05, 0.2], collapsible: true },
  { a: 'J07', b: 'C5', tunnel: true, r: 0.43, bend: [0.28, 0.1], floodProne: true },
  { a: 'J08', b: 'C3', tunnel: true, r: 0.43, bend: [-0.14, -0.18] },
  { a: 'J08', b: 'J09', tunnel: true, r: 0.41, bend: [-0.58, -0.14] },
  { a: 'J09', b: 'C7', tunnel: true, r: 0.43, bend: [-0.08, 0.18] },
  { a: 'J09', b: 'J05', tunnel: true, r: 0.41, bend: [0.05, 0.25] },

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

// Evaluate smooth curve point along a tunnel centerline in XY cutaway coordinates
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

// Single source of truth for exact walkable floor Y inside a chamber at local X
export function getChamberFloorY(chamber, x) {
  const dx = Math.max(-0.92, Math.min(0.92, (x - chamber.x) / chamber.rx));
  const curve = Math.sqrt(Math.max(0.15, 1 - dx * dx));
  return chamber.y + chamber.floorOffset * curve * 0.92;
}

// Human-readable Portuguese label for any node ID (used in Mirá Arquivos and tunnel labels)
export function formatNodeLabel(id) {
  const n = NODES[id];
  if (n?.shortLabel) return n.shortLabel;
  if (n?.label) return n.label;
  const map = {
    J01: 'Corredor Leste',
    J02: 'Curva do Berçário',
    J03: 'Descida da Horta',
    J04: 'Galeria Média',
    J05: 'Alça Oeste',
    J06: 'Passagem da Drenagem',
    J07: 'Ramo Leste',
    J08: 'Galeria Oeste',
    J09: 'Abrigo Fundo',
    J10: 'Gargalo Real',
    J11: 'Poço do Respiro',
    J12: 'Poço do Olheiro',
    J13: 'Poço Oeste',
    S_CROSSROAD: 'Encruzilhada',
    S_PATROL_N: 'Patrulha Norte',
    S_PREDATOR_GATE: 'Borda Leste'
  };
  return map[id] || id || 'Formigueiro';
}

const FEM_NODES = new Set(['C0', 'C1', 'C2', 'C4', 'C5', 'J02', 'J03', 'J05', 'J06', 'J08', 'S_EAST_LIP', 'S_WEST_LIP', 'S_DEW_POOL', 'S_FOOD_FRUIT', 'S_CROSSROAD', 'S_PATROL_N', 'S_PREDATOR_GATE']);

// Natural Portuguese contraction for chamber/node prepositions (em -> no/na, de -> do/da, a -> o/a)
export function formatNodePrep(id, prep = 'em') {
  const label = formatNodeLabel(id);
  const fem = FEM_NODES.has(id);
  if (prep === 'de') return `${fem ? 'da' : 'do'} ${label}`;
  if (prep === 'a') return `${fem ? 'a' : 'o'} ${label}`;
  return `${fem ? 'na' : 'no'} ${label}`;
}

// Human-readable Portuguese label for any tunnel/edge (no raw IDs or redundant repeats)
export function formatEdgeLabel(edge) {
  if (!edge) return 'Principal';
  const overrides = {
    S_MOUND_LIP__J12: 'Poço do Olheiro',
    J12__S_MOUND_LIP: 'Poço do Olheiro',
    S_EAST_LIP__J11: 'Poço do Respiro',
    J11__S_EAST_LIP: 'Poço do Respiro',
    S_WEST_LIP__J13: 'Poço Oeste',
    J13__S_WEST_LIP: 'Poço Oeste',
    J02__C3: 'Curva do Berçário',
    C3__J02: 'Curva do Berçário',
    J03__C2: 'Descida da Horta',
    C2__J03: 'Descida da Horta',
    J10__C4: 'Gargalo Real',
    C4__J10: 'Gargalo Real',
    J06__C5: 'Passagem da Drenagem',
    C5__J06: 'Passagem da Drenagem'
  };
  if (overrides[edge.id]) return overrides[edge.id];
  return `${formatNodeLabel(edge.a)}–${formatNodeLabel(edge.b)}`;
}

// Single source of truth for walkable tunnel floor position:
// strictly continuous across every surface lip, vertical shaft, junction, and chamber floor!
export function evalTunnelFloorPose(edge, t) {
  const na = NODES[edge.a];
  const nb = NODES[edge.b];
  const c = evalTunnelCurve(edge, t);
  const dropAt = (n) => (n.kind === 'chamber' ? n.floorOffset * 0.92 : (n.walkY - n.y));
  const d0 = dropAt(na);
  const d1 = dropAt(nb);
  const y = c.y + d0 + (d1 - d0) * t;
  const z = Math.min(WORLD.frontZ - 0.58, Math.max(WORLD.frontZ - 1.4, c.z));
  return { x: c.x, y, z };
}

// Compute exact wall recess Z for any (x, y) — guarantees ants NEVER sink into the curved wall!
export function getExactCavityZ(x, y) {
  const sdf = evalCutawaySDF(x, y);
  if (sdf <= 0) return WORLD.frontZ;
  const t = Math.min(1, sdf / 0.82);
  return WORLD.frontZ - Math.sqrt(1 - (1 - t) * (1 - t)) * WORLD.cavityDepth;
}

// Precomputed tunnel polylines with bounding boxes for ~30x faster startup SDF texture baking
const TUNNEL_POLYLINES = EDGES.filter((e) => e.tunnel).map((edge) => {
  const steps = 10;
  const liftY = edge.surfaceEntry ? 0.0 : edge.r * 0.65;
  const carveR = edge.surfaceEntry ? edge.r + 0.06 : edge.r + 0.14;
  const segs = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let fp = evalTunnelFloorPose(edge, 0);
  let prevX = fp.x;
  let prevY = fp.y + liftY;
  for (let i = 1; i <= steps; i++) {
    const fn = evalTunnelFloorPose(edge, i / steps);
    const currX = fn.x;
    const currY = fn.y + liftY;
    const vx = currX - prevX;
    const vy = currY - prevY;
    const invLen2 = 1 / (vx * vx + vy * vy + 1e-6);
    segs.push({ x0: prevX, y0: prevY, vx, vy, invLen2 });
    if (prevX < minX) minX = prevX;
    if (currX < minX) minX = currX;
    if (prevX > maxX) maxX = prevX;
    if (currX > maxX) maxX = currX;
    if (prevY < minY) minY = prevY;
    if (currY < minY) minY = currY;
    if (prevY > maxY) maxY = prevY;
    if (currY > maxY) maxY = currY;
    prevX = currX;
    prevY = currY;
  }
  const pad = carveR + 1.25;
  return { carveR, segs, minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
});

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

  for (let i = 0; i < CHAMBERS.length; i++) {
    const c = CHAMBERS[i];
    const dy = y - c.y;
    const flatFloor = dy < 0 ? dy * 1.18 : dy * 0.96;
    const nx = (x - c.x) / c.rx;
    const ny = flatFloor / c.ry;
    const dist = (1.0 - Math.sqrt(nx * nx + ny * ny)) * Math.min(c.rx, c.ry);
    d = smin(d, dist + wobble, 0.55);
  }

  // Carved tunnels aligned directly above the exact walkable floor pose (guarantees clean headroom!)
  const wHalf = wobble * 0.52;
  for (let p = 0; p < TUNNEL_POLYLINES.length; p++) {
    const poly = TUNNEL_POLYLINES[p];
    if (x < poly.minX || x > poly.maxX || y < poly.minY || y > poly.maxY) continue;
    let best = -999;
    const segs = poly.segs;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const wx = x - s.x0;
      const wy = y - s.y0;
      let t = (wx * s.vx + wy * s.vy) * s.invLen2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const dist = poly.carveR - Math.hypot(wx - t * s.vx, wy - t * s.vy);
      if (dist > best) best = dist;
    }
    d = smin(d, best + wHalf, 0.34);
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
    pos: [2.6, 3.6, 44.5],
    target: [-0.6, -2.9, -1.5]
  },
  surface: {
    id: 'surface',
    label: 'Superfície',
    pos: [14.5, 18.0, 31.0],
    target: [-0.8, 0.6, -6.5]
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
