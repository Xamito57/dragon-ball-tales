// Unique identity generator for each ant:
// Brazilian everyday names (no generic "Ant #1" or fantasy clichés),
// distinct Neotropical chitin skin DNA + biologist field dot marker,
// Big-5 personality axes that genuinely drive Utility AI weights,
// archetypes, quirks, and initial social bonds.

const NAME_POOL = [
  'Dona Cida', 'Marlene', 'Neide', 'Lúcia', 'Fátima', 'Valéria', 'Cléo', 'Tânia',
  'Graça', 'Sueli', 'Miriam', 'Edite', 'Célia', 'Rosana', 'Ilda', 'Nair',
  'Dalva', 'Beth', 'Zuleica', 'Elza', 'Iracema', 'Jurema', 'Silvia', 'Cássia',
  'Tereza', 'Socorro', 'Alzira', 'Marta', 'Rute', 'Lourdes', 'Regina', 'Sônia',
  'Vanda', 'Cleide', 'Ivone', 'Dinalva', 'Leni', 'Odete', 'Norma', 'Zilda',
  'Tião', 'Jurandir', 'Zeca', 'Bira', 'Tonho', 'Seu Jorge', 'Raimundo', 'Odair',
  'Beto', 'Darci', 'Geraldo', 'Nilton', 'Arlindo', 'Osmar', 'Vandir', 'Chicão',
  'Moacir', 'Reinaldo', 'Afonso', 'Dito', 'Cícero', 'Manoel', 'Sebastião', 'Nivaldo'
];

// Cohesive single-species palette (Brazilian mahogany-copper colony):
// all 40 ants clearly belong to the same species, distinguished by subtle shade shifts,
// individual gaster markings, and the tiny biologist thorax paint dot.
const SKIN_FAMILIES = [
  { name: 'Mogno Clássico', primary: '#632c1d', secondary: '#2f130c', highlight: '#a85a3d', stripe: '#d49a66' },
  { name: 'Cobre Novo', primary: '#753622', secondary: '#38170d', highlight: '#bf6c48', stripe: '#dfa872' },
  { name: 'Ferrugem Escura', primary: '#562619', secondary: '#28100a', highlight: '#964b33', stripe: '#c98c58' },
  { name: 'Castanho Canela', primary: '#6f3822', secondary: '#34190e', highlight: '#b86c45', stripe: '#e0b07a' },
  { name: 'Âmbar Queimado', primary: '#7c4024', secondary: '#3b1c0e', highlight: '#c97848', stripe: '#2a130b' },
  { name: 'Terra Tostada', primary: '#5b2d1f', secondary: '#2b130d', highlight: '#9c563a', stripe: '#d19868' },
  { name: 'Mogno Aveludado', primary: '#4e2318', secondary: '#240f0a', highlight: '#8a4531', stripe: '#c78a5c' },
  { name: 'Bronze Terracota', primary: '#6c3220', secondary: '#33150c', highlight: '#b06142', stripe: '#33170e' }
];

const PATTERNS = ['bands', 'chevron', 'speckle', 'saddle', 'dipped', 'stripe'];

// Tiny myrmecology biologist paint-dot colors on the thorax for instant crowd recognition
const MARKER_DOTS = [
  '#f4d35e', '#ee6c4d', '#98c1d9', '#a3d977', '#f7b2ad',
  '#f6f1e7', '#6ec4b8', '#f29e4c', '#d8a7e0', '#ff6b57'
];

const QUIRKS = [
  'Sempre cheira a mesma pedra antes de cruzar o olheiro.',
  'Carrega grãos levemente inclinados para o lado esquerdo.',
  'Gosta de dar dois toques de antena nas amigas ao passar.',
  'Para um instante no sol da tarde antes de descer.',
  'Costuma ficar alerta mais tempo perto da Câmara Real.',
  'Detesta molhar as patas quando a poça enche demais.',
  'Sempre confere o fungo antes de aceitar outra tarefa.',
  'Quando cansada, se esconde junto da raiz do berçário.',
  'Tem mania de checar duas vezes se o túnel está firme.',
  'Divide néctar até com quem acabou de encontrar.',
  'Explora cantos do caco de vaso que as outras evitam.',
  'Resmunga com as antenas quando o vento derruba folhas.',
  'Sempre dá prioridade a remover bolor antes de dormir.',
  'Fica agitada na hora que a chuva começa a pingar.',
  'Reconhece o cheiro da Dona Amália mesmo lá de cima.'
];

export const CASTE_META = {
  rainha: { label: 'Rainha', speed: 0.48, scale: 1.92, mandible: 1.0, abdomen: 1.48 },
  soldada: { label: 'Soldada', speed: 2.35, scale: 1.24, mandible: 1.48, abdomen: 1.02 },
  forrageira: { label: 'Forrageira', speed: 2.9, scale: 1.0, mandible: 1.05, abdomen: 1.06 },
  escavadora: { label: 'Escavadora', speed: 2.45, scale: 1.08, mandible: 1.28, abdomen: 0.98 },
  baba: { label: 'Babá', speed: 2.25, scale: 0.94, mandible: 0.85, abdomen: 1.12 },
  jardineira: { label: 'Jardineira', speed: 2.3, scale: 0.96, mandible: 0.95, abdomen: 1.04 },
  faxineira: { label: 'Batedora e Faxineira', speed: 2.65, scale: 0.98, mandible: 1.0, abdomen: 0.96 }
};

const usedNames = new Set();

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function synthesizeArchetype(p, caste) {
  if (caste === 'rainha') return 'Serena e Guardiã da Linhagem';
  const tags = [];
  if (p.coragem > 0.72) tags.push('Destemida');
  else if (p.coragem < 0.34) tags.push('Cautelosa');

  if (p.diligencia > 0.72) tags.push('Incansável');
  else if (p.diligencia < 0.36) tags.push('Dona do Próprio Ritmo');

  if (p.sociabilidade > 0.72) tags.push('Prestativa');
  else if (p.sociabilidade < 0.36) tags.push('Solitária');

  if (p.curiosidade > 0.72) tags.push('Curiosa');
  if (p.teimosia > 0.74) tags.push('Cabeça-dura');

  if (tags.length === 0) return 'Equilibrada e Atenta';
  if (tags.length === 1) return tags[0];
  return `${tags[0]} e ${tags[1]}`;
}

export function createAntIdentity(index, caste, forcedName = null) {
  let name = forcedName;
  if (!name) {
    const avail = NAME_POOL.filter((n) => !usedNames.has(n));
    if (avail.length > 0) {
      name = avail[Math.floor(Math.random() * avail.length)];
    } else {
      const base = NAME_POOL[index % NAME_POOL.length];
      name = `${base} ${Math.floor(index / NAME_POOL.length) + 2}`;
    }
  }
  usedNames.add(name);

  const seed = hashStr(`${name}-${index}-${caste}-${Math.random()}`);
  const r = (offset) => {
    const x = Math.sin(seed + offset * 91.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // Distinct skin DNA
  const family = caste === 'rainha'
    ? { name: 'Mogno Real', primary: '#5c2015', secondary: '#240906', highlight: '#cf7c38', stripe: '#f0b860' }
    : SKIN_FAMILIES[(index + Math.floor(r(1) * SKIN_FAMILIES.length)) % SKIN_FAMILIES.length];

  const pattern = caste === 'rainha'
    ? 'bands'
    : PATTERNS[(index * 5 + Math.floor(r(2) * PATTERNS.length)) % PATTERNS.length];

  const markerColor = caste === 'rainha'
    ? '#f7d154'
    : MARKER_DOTS[(index + Math.floor(r(3) * MARKER_DOTS.length)) % MARKER_DOTS.length];

  const meta = CASTE_META[caste] || CASTE_META.forrageira;
  const scaleJitter = caste === 'rainha' ? 1 : 0.88 + r(4) * 0.24;

  // Personality Big-5 axes (0.12 .. 0.96)
  const personality = {
    coragem: caste === 'soldada' ? 0.58 + r(5) * 0.38 : 0.16 + r(5) * 0.78,
    diligencia: 0.22 + r(6) * 0.74,
    sociabilidade: caste === 'baba' ? 0.55 + r(7) * 0.42 : 0.18 + r(7) * 0.78,
    curiosidade: caste === 'forrageira' || caste === 'faxineira' ? 0.42 + r(8) * 0.54 : 0.14 + r(8) * 0.72,
    teimosia: 0.15 + r(9) * 0.8
  };

  const skin = {
    seed,
    familyName: family.name,
    primaryHex: family.primary,
    secondaryHex: family.secondary,
    highlightHex: family.highlight,
    stripeHex: family.stripe,
    pattern,
    markerColor,
    roughness: caste === 'rainha' ? 0.22 : 0.28 + r(10) * 0.34,
    scale: meta.scale * scaleJitter,
    headScale: caste === 'soldada' ? 1.28 + r(11) * 0.14 : 0.94 + r(11) * 0.14,
    mandibleScale: meta.mandible * (0.9 + r(12) * 0.22),
    abdomenScale: meta.abdomen * (0.92 + r(13) * 0.16),
    antennaCurl: 0.85 + r(14) * 0.35
  };

  // Individual physical attributes (innate strength & endurance matching caste + genetics)
  const baseStrength = caste === 'soldada' ? 84 : caste === 'escavadora' ? 76 : caste === 'rainha' ? 68 : caste === 'forrageira' ? 62 : 52;
  const physical = {
    forca: Math.round(Math.min(98, Math.max(40, baseStrength + (r(16) - 0.5) * 22))),
    resistencia: Number((0.8 + r(17) * 0.42).toFixed(2))
  };

  return {
    id: `ant_${index}_${seed.toString(16).slice(0, 5)}`,
    name,
    caste,
    casteLabel: meta.label,
    skin,
    personality,
    physical,
    archetype: synthesizeArchetype(personality, caste),
    quirk: caste === 'rainha'
      ? 'Sente qualquer vibração nas paredes da Câmara Real antes de todas.'
      : QUIRKS[(index + Math.floor(r(15) * QUIRKS.length)) % QUIRKS.length]
  };
}
