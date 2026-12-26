// Minimal editorial HUD, GPU-transformed mini speech/thought bubbles,
// Mirá omniscient Oráculo | Arquivos tabs (reading per-ant personal JSON context files),
// and Impeccable + Stitch mobile-first bottom navigation dock + bottom sheets.

import { CHAMBERS, NODES, formatNodeLabel } from '../world/constants.js';
import { TASK_LABELS } from '../ants/brain.js';

const ICONS = {
  cam: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  thermal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/><circle cx="12" cy="12" r="3"/></svg>`,
  colony: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19a6 6 0 0 1 12 0M14 19a5 5 0 0 1 7-4"/></svg>`,
  world: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
  tag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/></svg>`,
  rain: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/><path d="M8 19l-1 3M12 19l-1 3M16 19l-1 3"/></svg>`,
  rock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 19l4-10 5-4 6 5 2 9H4z"/></svg>`,
  leaf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/></svg>`,
  bug: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="8" y="6" width="8" height="14" rx="4"/><path d="M6 13H2M22 13h-4M7 9L3 7M17 9l4-2M7 17l-4 2M17 17l4 2"/></svg>`,
  compass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 2-4 4-4"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
  dl: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`
};

const CARRY_LABELS = {
  food: 'manga',
  seed: 'semente',
  honeydew: 'melado',
  clay: 'barro',
  debris: 'entulho',
  waste: 'resíduo',
  egg: 'ovo',
  water: 'água'
};

function buildAntPortraitSVG(identity) {
  const { skin } = identity;
  let pat = `<rect x="29" y="32" width="4" height="20" rx="2" fill="${skin.stripeHex}" opacity="0.86"/>`;
  if (skin.pattern === 'bands') {
    pat = `<rect x="20" y="35" width="22" height="3" fill="${skin.stripeHex}" opacity="0.85"/><rect x="19" y="43" width="24" height="3" fill="${skin.stripeHex}" opacity="0.82"/>`;
  } else if (skin.pattern === 'chevron') {
    pat = `<path d="M20 39 L31 33 L42 39M19 47 L31 41 L43 47" stroke="${skin.stripeHex}" stroke-width="2.4" fill="none"/>`;
  } else if (skin.pattern === 'speckle') {
    pat = `<circle cx="26" cy="39" r="2" fill="${skin.stripeHex}"/><circle cx="35" cy="38" r="1.8" fill="${skin.stripeHex}"/><circle cx="31" cy="46" r="2.4" fill="${skin.stripeHex}"/>`;
  } else if (skin.pattern === 'saddle') {
    pat = `<ellipse cx="31" cy="42" rx="9" ry="5" fill="${skin.stripeHex}" opacity="0.8"/>`;
  }

  return `<svg class="ant-portrait" viewBox="0 0 62 62" aria-label="${identity.name}">
    <defs><clipPath id="gc_${identity.id}"><ellipse cx="31" cy="43" rx="10.5" ry="11.5"/></clipPath></defs>
    <g stroke="${skin.secondaryHex}" stroke-width="2" stroke-linecap="round" fill="none">
      <path d="M25 22 L12 16 L8 12M37 22 L50 16 L54 12M24 27 L10 29 L6 34M38 27 L52 29 L56 34M24 33 L11 43 L8 50M38 33 L51 43 L54 50"/>
    </g>
    <g stroke="${skin.highlightHex}" stroke-width="1.4" stroke-linecap="round" fill="none">
      <path d="M27 12 L21 5 L15 6M35 12 L41 5 L47 6"/>
    </g>
    <ellipse cx="31" cy="43" rx="10.5" ry="11.5" fill="${skin.primaryHex}" stroke="${skin.secondaryHex}" stroke-width="1.4"/>
    <g clip-path="url(#gc_${identity.id})">${pat}</g>
    <circle cx="31" cy="31" r="2.6" fill="${skin.secondaryHex}"/>
    <ellipse cx="31" cy="24" rx="6" ry="7.2" fill="${skin.primaryHex}" stroke="${skin.highlightHex}" stroke-width="0.9"/>
    <circle cx="31" cy="24" r="2.8" fill="${skin.markerColor}" stroke="#140e0b" stroke-width="0.8"/>
    <ellipse cx="31" cy="14" rx="${(6.2 * Math.min(1.22, skin.headScale)).toFixed(1)}" ry="5.5" fill="${skin.primaryHex}" stroke="${skin.highlightHex}" stroke-width="0.9"/>
    <circle cx="26.5" cy="13.5" r="1.3" fill="#0d0908"/><circle cx="35.5" cy="13.5" r="1.3" fill="#0d0908"/>
    <path d="M28 9 L26 6M34 9 L36 6" stroke="${skin.stripeHex}" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function createHUD(root, callbacks) {
  root.innerHTML = `
    <header class="masthead">
      <h1 class="masthead-title">Formigueiro</h1>
      <div id="masthead-pulse" class="masthead-pulse"></div>
    </header>

    <!-- Desktop top-right controls (strictly natural 1× simulation) -->
    <div class="control-rail desktop-only">
      <nav class="tool-row" aria-label="Câmera e lentes">
        <button class="tool-btn is-active" data-cam="close">${ICONS.cam}<span>Perto</span></button>
        <button class="tool-btn" data-cam="overview">${ICONS.cam}<span>Geral</span></button>
        <button class="tool-btn" data-cam="surface">${ICONS.cam}<span>Topo</span></button>
        <button class="tool-btn" data-cam="royal">${ICONS.cam}<span>Rainha</span></button>
        <span class="tool-divider"></span>
        <button class="tool-btn is-active" data-lens="natural">${ICONS.eye}<span>Natural</span></button>
        <button class="tool-btn is-phero" data-lens="pheromone">${ICONS.compass}<span>Trilhas</span></button>
        <button class="tool-btn is-ir" data-lens="infrared">${ICONS.thermal}<span>IV</span></button>
      </nav>
      <div class="tool-row">
        <button class="tool-btn" id="btn-labels">${ICONS.tag}<span>Rótulos</span></button>
        <button class="tool-btn" id="btn-roster">${ICONS.colony}<span>Colônia</span></button>
        <button class="tool-btn" id="btn-world">${ICONS.world}<span>Mundo</span></button>
        <span class="tool-divider"></span>
        <button class="tool-btn is-goddess" id="btn-goddess">${ICONS.thermal}<span>Mirá</span></button>
      </div>
    </div>

    <!-- Mobile Thumb-Zone Bottom Dock (Impeccable + Stitch < 768px) -->
    <nav class="mobile-dock" aria-label="Navegação móvel">
      <button class="dock-btn" id="dock-cam">${ICONS.cam}<span>Câmera</span></button>
      <button class="dock-btn" id="dock-lens">${ICONS.eye}<span>Lente</span></button>
      <button class="dock-btn" id="dock-roster">${ICONS.colony}<span>Colônia</span></button>
      <button class="dock-btn" id="dock-world">${ICONS.world}<span>Mundo</span></button>
      <button class="dock-btn is-goddess" id="dock-goddess">${ICONS.thermal}<span>Mirá</span></button>
    </nav>

    <!-- Camera Quick Sheet (mobile) -->
    <aside id="cam-sheet" class="sheet is-hidden" aria-label="Câmera e rótulos">
      <div class="sheet-handle"></div>
      <div class="drawer-header">
        <h2 class="drawer-title">Câmera</h2>
        <button class="icon-close" data-close-all>${ICONS.close}</button>
      </div>
      <div class="chip-grid">
        <button class="event-btn" data-cam="close">${ICONS.cam}<span>Perto</span></button>
        <button class="event-btn" data-cam="overview">${ICONS.cam}<span>Geral</span></button>
        <button class="event-btn" data-cam="surface">${ICONS.cam}<span>Topo</span></button>
        <button class="event-btn" data-cam="royal">${ICONS.cam}<span>Rainha</span></button>
        <button class="event-btn" id="btn-labels-mob">${ICONS.tag}<span>Rótulos</span></button>
      </div>
      <div class="drawer-header" style="border-top:1px solid var(--hairline);margin-top:8px;">
        <h2 class="drawer-title">Lente</h2>
      </div>
      <div class="chip-grid three">
        <button class="event-btn" data-lens="natural"><span>Natural</span></button>
        <button class="event-btn" data-lens="pheromone"><span>Trilhas</span></button>
        <button class="event-btn" data-lens="infrared"><span>IV</span></button>
      </div>
    </aside>

    <!-- World Events Sheet / Popover -->
    <aside id="world-popover" class="sheet world-popover is-hidden" aria-label="Mundo">
      <div class="sheet-handle"></div>
      <div class="drawer-header">
        <h2 class="drawer-title">Mundo <span class="popover-sub" id="world-temp">26°C</span></h2>
        <button class="icon-close" data-close-all>${ICONS.close}</button>
      </div>
      <div class="world-stats">
        <div class="ws-item"><span>Despensa</span><strong id="ws-food">48</strong></div>
        <div class="ws-item"><span>Fungo</span><strong id="ws-fungus">76%</strong></div>
        <div class="ws-item"><span>Ovos</span><strong id="ws-brood">3</strong></div>
        <div class="ws-item"><span>Água</span><strong id="ws-flood">10%</strong></div>
      </div>
      <div class="world-terrain-line" id="ws-terrain">Solo intacto</div>
      <div class="event-actions">
        <button class="event-btn" data-ev="rain">${ICONS.rain}<span>Chuva</span></button>
        <button class="event-btn" data-ev="collapse">${ICONS.rock}<span>Desabamento</span></button>
        <button class="event-btn" data-ev="leaf">${ICONS.leaf}<span>Folha no olheiro</span></button>
        <button class="event-btn" data-ev="food">${ICONS.food}<span>Manga fresca</span></button>
        <button class="event-btn" data-ev="predator">${ICONS.bug}<span>Invasor</span></button>
        <button class="event-btn" data-ev="lost">${ICONS.compass}<span>Sem trilha</span></button>
      </div>
    </aside>

    <!-- Compact Chronicle -->
    <section class="chronicle" aria-label="Diário">
      <div id="chronicle-list" class="chronicle-list"></div>
      <div class="hint-line">Arraste · Role · Clique</div>
    </section>

    <!-- Mirá (Omniscient Goddess Ant + Per-Ant Context File Browser!) -->
    <aside id="goddess-panel" class="sheet goddess-panel is-hidden" aria-label="Mirá">
      <div class="sheet-handle"></div>
      <div class="drawer-header">
        <div>
          <h2 class="drawer-title goddess-title">Mirá</h2>
          <div class="goddess-sub">Onisciente · oculta às formigas</div>
        </div>
        <button class="icon-close" data-close-all>${ICONS.close}</button>
      </div>
      <div class="roster-filters">
        <button class="filter-btn is-active" data-gtab="oracle">Oráculo</button>
        <button class="filter-btn" data-gtab="files">Arquivos (<span id="g-files-count">0</span>)</button>
        <button class="filter-btn" id="btn-export-all" style="margin-left:auto;color:var(--amber);">${ICONS.dl} JSON</button>
      </div>

      <div id="g-oracle-view" class="g-view">
        <div id="goddess-briefing" class="goddess-briefing"></div>
        <div class="goddess-insert-bar">
          <div class="g-select-row">
            <select id="g-caste" aria-label="Casta">
              <option value="">Casta auto</option>
              <option value="forrageira">Forrageira</option>
              <option value="escavadora">Escavadora</option>
              <option value="soldada">Soldada</option>
              <option value="baba">Babá</option>
              <option value="jardineira">Jardineira</option>
              <option value="faxineira">Batedora</option>
            </select>
            <select id="g-chamber" aria-label="Câmara">
              <option value="">Câmara auto</option>
              <option value="C0">Guarita</option>
              <option value="C1">Despensa</option>
              <option value="C2">Horta</option>
              <option value="C3">Berçário</option>
              <option value="C4">Real</option>
              <option value="C7">Abrigo</option>
            </select>
          </div>
          <div class="g-qty-row">
            <button class="wake-chip" data-g-insert="1">+1</button>
            <button class="wake-chip" data-g-insert="3">+3</button>
            <button class="wake-chip" data-g-insert="5">+5</button>
            <button class="wake-chip" data-g-insert="10">+10</button>
          </div>
        </div>
        <div id="goddess-log" class="goddess-log"></div>
        <div class="goddess-quick">
          <button class="q-chip" data-g-q="Como estão?">Mentes</button>
          <button class="q-chip" data-g-q="Riscos?">Riscos</button>
          <button class="q-chip" data-g-q="Clima?">Clima</button>
          <button class="q-chip" data-g-q="Reserva?">Reserva (<span id="g-prep">38</span>)</button>
        </div>
        <form id="goddess-form" class="goddess-form">
          <input id="goddess-input" type="text" placeholder="Ex: insira 2 soldadas" autocomplete="off" />
          <button type="submit" class="g-send">Ir</button>
        </form>
      </div>

      <div id="g-files-view" class="g-view is-hidden">
        <div class="g-file-picker">
          <select id="g-file-select" aria-label="Escolher arquivo"></select>
          <button class="wake-chip" id="btn-export-one">${ICONS.dl} .json</button>
        </div>
        <div id="g-file-entries" class="goddess-log"></div>
      </div>
    </aside>

    <!-- Colony Roster (40 total: Active + Prepared) -->
    <aside id="roster-drawer" class="sheet roster-drawer is-hidden" aria-label="Colônia">
      <div class="sheet-handle"></div>
      <div class="drawer-header">
        <h2 class="drawer-title">Colônia <span class="popover-sub" id="roster-count">2/40</span></h2>
        <button class="icon-close" data-close-all>${ICONS.close}</button>
      </div>
      <div class="roster-filters">
        <button class="filter-btn is-active" data-tab="active">Ativas (<span id="tab-active-count">2</span>)</button>
        <button class="filter-btn" data-tab="prepared">Prontas (<span id="tab-prep-count">38</span>)</button>
        <button class="filter-btn" id="btn-wake-one" style="margin-left:auto;color:var(--amber);">+1</button>
      </div>
      <div id="roster-list" class="roster-list"></div>
    </aside>

    <!-- Selected Ant Compact Field Card -->
    <aside id="ant-inspector" class="sheet inspector is-hidden" aria-label="Formiga"></aside>
    <div id="hover-tag" class="hover-tag is-hidden"></div>
    <div id="world-labels-layer"></div>
    <div id="whispers-layer"></div>
  `;

  const elPulse = root.querySelector('#masthead-pulse');
  const elChronicle = root.querySelector('#chronicle-list');
  const elCamSheet = root.querySelector('#cam-sheet');
  const elWorldPop = root.querySelector('#world-popover');
  const elRosterDrawer = root.querySelector('#roster-drawer');
  const elRosterList = root.querySelector('#roster-list');
  const elRosterCount = root.querySelector('#roster-count');
  const elTabActive = root.querySelector('#tab-active-count');
  const elTabPrep = root.querySelector('#tab-prep-count');
  const elInspector = root.querySelector('#ant-inspector');
  const elHoverTag = root.querySelector('#hover-tag');
  const elLabelsLayer = root.querySelector('#world-labels-layer');
  const elWhispersLayer = root.querySelector('#whispers-layer');
  const elGoddessPanel = root.querySelector('#goddess-panel');
  const elGOracle = root.querySelector('#g-oracle-view');
  const elGFiles = root.querySelector('#g-files-view');
  const elGFilesCount = root.querySelector('#g-files-count');
  const elGFileSelect = root.querySelector('#g-file-select');
  const elGFileEntries = root.querySelector('#g-file-entries');
  const elGoddessBriefing = root.querySelector('#goddess-briefing');
  const elGoddessLog = root.querySelector('#goddess-log');
  const elGoddessPrep = root.querySelector('#g-prep');
  const elGoddessCaste = root.querySelector('#g-caste');
  const elGoddessChamber = root.querySelector('#g-chamber');
  const elGoddessForm = root.querySelector('#goddess-form');
  const elGoddessInput = root.querySelector('#goddess-input');

  let openSheet = null; // null | 'cam' | 'world' | 'roster' | 'goddess'
  let showLabels = false;
  let activeTab = 'active';
  let goddessTab = 'oracle';
  let lastArchiveRef = null;
  let selectedFileId = null;
  let lastInspectedSignature = '';
  let currentLens = 'natural';
  const lensOrder = ['natural', 'pheromone', 'infrared'];
  const bubbleNodes = new Map(); // id -> { el, lastHtml }
  const goddessMessages = [
    { role: 'mira', text: 'Vejo tudo e leio o arquivo de cada formiga. Diga o que quer saber ou inserir.' }
  ];

  const labelTargets = [
    ...CHAMBERS.map((c) => ({ id: c.id, text: c.shortLabel, x: c.x, y: c.y + 0.35, z: c.z + 0.7 })),
    ...['S_MOUND_LIP', 'S_EAST_LIP', 'S_WEST_LIP', 'S_FOOD_FRUIT', 'S_APHIDS', 'S_DEW_POOL', 'S_MIDDEN'].map((id) => {
      const n = NODES[id];
      return { id, text: n.label, x: n.x, y: n.y + 0.85, z: n.z };
    })
  ];
  const labelEls = labelTargets.map((lt) => {
    const div = document.createElement('div');
    div.className = 'world-label is-hidden';
    div.textContent = lt.text;
    elLabelsLayer.appendChild(div);
    return { ...lt, el: div };
  });

  function setSheet(name, forceCloseOnly = false) {
    const next = forceCloseOnly ? null : (openSheet === name ? null : name);
    openSheet = next;
    elCamSheet.classList.toggle('is-hidden', openSheet !== 'cam');
    elWorldPop.classList.toggle('is-hidden', openSheet !== 'world');
    elRosterDrawer.classList.toggle('is-hidden', openSheet !== 'roster');
    elGoddessPanel.classList.toggle('is-hidden', openSheet !== 'goddess');

    ['#btn-roster', '#dock-roster'].forEach((s) => root.querySelector(s)?.classList.toggle('is-active', openSheet === 'roster'));
    ['#btn-world', '#dock-world'].forEach((s) => root.querySelector(s)?.classList.toggle('is-active', openSheet === 'world'));
    ['#btn-goddess', '#dock-goddess'].forEach((s) => root.querySelector(s)?.classList.toggle('is-active', openSheet === 'goddess'));
    root.querySelector('#dock-cam')?.classList.toggle('is-active', openSheet === 'cam');

    if (openSheet && window.innerWidth < 768 && !elInspector.classList.contains('is-hidden')) {
      callbacks.onSelectAnt(null, false);
    }
    elInspector.classList.toggle('shifted-left', openSheet === 'roster' || openSheet === 'goddess');
    if (openSheet === 'goddess') renderGoddessMessages();
    if (openSheet) callbacks.onRequestRefresh();
  }

  root.querySelectorAll('[data-close-all]').forEach((b) => b.addEventListener('click', () => setSheet(null)));
  root.querySelector('#btn-roster').addEventListener('click', () => setSheet('roster'));
  root.querySelector('#btn-world').addEventListener('click', () => setSheet('world'));
  root.querySelector('#btn-goddess').addEventListener('click', () => setSheet('goddess'));
  root.querySelector('#dock-cam').addEventListener('click', () => setSheet('cam'));
  root.querySelector('#dock-roster').addEventListener('click', () => setSheet('roster'));
  root.querySelector('#dock-world').addEventListener('click', () => setSheet('world'));
  root.querySelector('#dock-goddess').addEventListener('click', () => setSheet('goddess'));

  root.querySelector('#dock-lens').addEventListener('click', () => {
    currentLens = lensOrder[(lensOrder.indexOf(currentLens) + 1) % lensOrder.length];
    root.querySelectorAll('[data-lens]').forEach((b) => b.classList.toggle('is-active', b.dataset.lens === currentLens));
    callbacks.onLens(currentLens);
  });

  root.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('is-active', b.dataset.cam === btn.dataset.cam));
      callbacks.onCameraPreset(btn.dataset.cam);
      if (openSheet === 'cam') setSheet(null);
    });
  });

  root.querySelectorAll('[data-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentLens = btn.dataset.lens;
      root.querySelectorAll('[data-lens]').forEach((b) => b.classList.toggle('is-active', b.dataset.lens === currentLens));
      callbacks.onLens(currentLens);
      if (openSheet === 'cam') setSheet(null);
    });
  });

  const toggleLabels = () => {
    showLabels = !showLabels;
    root.querySelector('#btn-labels')?.classList.toggle('is-active', showLabels);
    root.querySelector('#btn-labels-mob')?.classList.toggle('is-active', showLabels);
    if (!showLabels) labelEls.forEach((l) => l.el.classList.add('is-hidden'));
  };
  root.querySelector('#btn-labels').addEventListener('click', toggleLabels);
  root.querySelector('#btn-labels-mob').addEventListener('click', toggleLabels);

  root.querySelectorAll('[data-ev]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onWorldEvent(btn.dataset.ev));
  });

  root.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      root.querySelectorAll('[data-tab]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      callbacks.onRequestRefresh();
    });
  });

  root.querySelectorAll('[data-gtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      goddessTab = btn.dataset.gtab;
      root.querySelectorAll('[data-gtab]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      elGOracle.classList.toggle('is-hidden', goddessTab !== 'oracle');
      elGFiles.classList.toggle('is-hidden', goddessTab !== 'files');
      if (goddessTab === 'files' && lastArchiveRef) renderArchiveView(lastArchiveRef);
    });
  });

  root.querySelector('#btn-wake-one').addEventListener('click', () => callbacks.onAwakenAnt(null));
  root.querySelector('#btn-export-all').addEventListener('click', () => callbacks.onExportAllFiles());
  root.querySelector('#btn-export-one').addEventListener('click', () => {
    if (selectedFileId) callbacks.onExportAntFile(selectedFileId);
  });
  elGFileSelect.addEventListener('change', (e) => {
    selectedFileId = e.target.value;
    if (callbacks.onSelectArchive) callbacks.onSelectArchive(selectedFileId);
    if (lastArchiveRef) renderArchiveEntries(lastArchiveRef);
  });

  function renderGoddessMessages() {
    elGoddessLog.innerHTML = goddessMessages
      .slice(-8)
      .map((m) => `<div class="g-msg g-${m.role}">${String(m.text || '').replace(/\n/g, '<br/>')}</div>`)
      .join('');
    elGoddessLog.scrollTop = elGoddessLog.scrollHeight;
  }

  async function askMira(text) {
    const clean = text.trim();
    if (!clean) return;
    goddessMessages.push({ role: 'user', text: clean });
    renderGoddessMessages();
    try {
      const reply = await Promise.resolve(callbacks.onAskGoddess(clean));
      if (reply) goddessMessages.push({ role: 'mira', text: reply });
    } catch (err) {
      goddessMessages.push({ role: 'mira', text: err?.message || 'Não foi possível concluir agora.' });
    }
    renderGoddessMessages();
  }

  elGoddessForm.addEventListener('submit', (e) => {
    e.preventDefault();
    askMira(elGoddessInput.value);
    elGoddessInput.value = '';
  });

  root.querySelectorAll('[data-g-q]').forEach((btn) => {
    btn.addEventListener('click', () => askMira(btn.dataset.gQ));
  });

  root.querySelectorAll('[data-g-insert]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const qty = Number(btn.dataset.gInsert);
      try {
        const reply = await Promise.resolve(callbacks.onGoddessInsert(qty, elGoddessCaste.value || null, elGoddessChamber.value || null));
        if (reply) goddessMessages.push({ role: 'mira', text: reply });
      } catch (err) {
        goddessMessages.push({ role: 'mira', text: err?.message || 'Entre com Google para inserir formigas.' });
      }
      renderGoddessMessages();
    });
  });

  const KIND_LABELS = { fala: 'FALA', pensamento: 'PENSAMENTO', decisao: 'DECISÃO' };
  function renderArchiveEntries(archive) {
    const file = selectedFileId ? archive.getFile(selectedFileId) : null;
    if (!file || !file.entries || file.entries.length === 0) {
      elGFileEntries.innerHTML = `<div class="g-msg g-mira">Sem registros ainda.</div>`;
      return;
    }
    elGFileEntries.innerHTML = file.entries
      .slice(-24)
      .reverse()
      .map(
        (en) => `<div class="g-entry">
          <span class="g-entry-head">${en.time} · <strong>${KIND_LABELS[en.kind] || String(en.kind).toUpperCase()}</strong> · ${formatNodeLabel(en.location)}</span>
          <span>${en.text}</span>
        </div>`
      )
      .join('');
  }

  function renderArchiveView(archive) {
    const files = archive.getAllFiles().sort((a, b) => (b.entries?.length || 0) - (a.entries?.length || 0));
    if (!selectedFileId && files.length) selectedFileId = files[0].id;
    const prevVal = elGFileSelect.value;
    elGFileSelect.innerHTML = files
      .map((f) => `<option value="${f.id}">${f.name} (${f.count ?? f.entries?.length ?? 0})</option>`)
      .join('');
    elGFileSelect.value = selectedFileId || prevVal;
    renderArchiveEntries(archive);
  }

  function renderPulse(worldState, summary, predator, liveInfo = null) {
    const alerts = worldState.getActiveAlerts();
    if (predator.active && predator.phase !== 'retreat') alerts.unshift({ text: predator.species.name });
    if (summary.lostCount > 0) alerts.push({ text: `${summary.lostCount} sem trilha` });
    const alertHtml = alerts.length
      ? `<span class="pulse-alert-wrap"><span class="pulse-sep pulse-alert-sep">·</span><span class="pulse-alert">${alerts[0].text}</span></span>`
      : '';
    const liveHtml = liveInfo?.live
      ? `<span class="live-badge"><span class="live-dot"></span>Ao vivo${liveInfo.viewers > 1 ? ` (${liveInfo.viewers} vendo)` : ''}</span><span class="pulse-sep">·</span>`
      : '';

    elPulse.innerHTML = `<span class="pulse-stats">${liveHtml}<span>D${worldState.day} ${worldState.getFormattedClock()}</span><span class="pulse-sep">·</span><span>${worldState.getWeatherLabel()}</span><span class="pulse-sep">·</span><span>${summary.total}/${summary.rosterTotal}</span></span>${alertHtml}`;

    root.querySelector('#world-temp').textContent = `${Math.round(worldState.temperature)}°C`;
    root.querySelector('#ws-food').textContent = Math.round(worldState.foodStore);
    root.querySelector('#ws-fungus').textContent = `${Math.round(worldState.fungusHealth)}%`;
    root.querySelector('#ws-brood').textContent = summary.brood;
    root.querySelector('#ws-flood').textContent = `${Math.round(worldState.floodLevel * 100)}%`;
    const elTerrain = root.querySelector('#ws-terrain');
    if (elTerrain && worldState.getTerrainSummary) {
      elTerrain.textContent = `Terreno: ${worldState.getTerrainSummary(true)}`;
    }
  }

  function renderChronicle(events) {
    const slice = events.slice(0, 2);
    elChronicle.innerHTML = slice
      .map((ev, idx) => `<button class="chronicle-item tone-${ev.tone}" data-ev-idx="${idx}"><time class="chronicle-time">${ev.time}</time><span>${ev.text}</span></button>`)
      .join('');
    elChronicle.querySelectorAll('[data-ev-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ev = slice[Number(btn.dataset.evIdx)];
        if (ev?.meta?.antId) callbacks.onSelectAnt(ev.meta.antId, true);
        else if (ev?.tone === 'alarm') callbacks.onCameraPreset('foraging');
      });
    });
  }

  let lastRosterSig = '';
  function renderRoster(ants, preparedPool, selectedId) {
    elRosterCount.textContent = `${ants.length}/${ants.length + preparedPool.length}`;
    elTabActive.textContent = ants.length;
    elTabPrep.textContent = preparedPool.length;
    if (openSheet !== 'roster') {
      lastRosterSig = '';
      return;
    }

    if (activeTab === 'active') {
      const sig = `active|${selectedId}|${ants.map((a) => `${a.id}:${a.getBubble().text}`).join(',')}`;
      if (sig === lastRosterSig) return;
      lastRosterSig = sig;
      elRosterList.innerHTML = ants
        .map((a) => {
          const sk = a.identity.skin;
          const b = a.getBubble();
          return `<button class="roster-row ${a.id === selectedId ? 'is-selected' : ''}" data-ant-id="${a.id}">
            <span class="swatch-dot" style="background:radial-gradient(circle at 30% 30%, ${sk.highlightHex}, ${sk.primaryHex} 60%, ${sk.secondaryHex});">
              <span class="swatch-marker" style="background:${sk.markerColor}"></span>
            </span>
            <span class="roster-meta">
              <span class="roster-name-line"><span class="roster-name">${a.name}</span><span class="roster-caste">${a.identity.casteLabel}</span></span>
              <span class="roster-thought">${b.text}</span>
            </span>
          </button>`;
        })
        .join('');
      elRosterList.querySelectorAll('[data-ant-id]').forEach((btn) => {
        btn.addEventListener('click', () => callbacks.onSelectAnt(btn.dataset.antId, true));
      });
    } else {
      const sig = `prep|${preparedPool.map((id) => id.id).join(',')}`;
      if (sig === lastRosterSig) return;
      lastRosterSig = sig;
      elRosterList.innerHTML = preparedPool.length === 0
        ? `<div class="empty-note">40/40 ativas.</div>`
        : preparedPool
            .map((id) => {
              const sk = id.skin;
              return `<div class="roster-row" style="cursor:default;">
                <span class="swatch-dot" style="opacity:0.85;background:radial-gradient(circle at 30% 30%, ${sk.highlightHex}, ${sk.primaryHex} 60%, ${sk.secondaryHex});">
                  <span class="swatch-marker" style="background:${sk.markerColor}"></span>
                </span>
                <span class="roster-meta">
                  <span class="roster-name-line"><span class="roster-name">${id.name}</span><span class="roster-caste">${id.casteLabel}</span></span>
                  <span class="roster-thought">${id.archetype}</span>
                </span>
                <button class="wake-chip" data-wake-id="${id.id}">Inserir</button>
              </div>`;
            })
            .join('');
      elRosterList.querySelectorAll('[data-wake-id]').forEach((btn) => {
        btn.addEventListener('click', () => callbacks.onAwakenAnt(btn.dataset.wakeId));
      });
    }
  }

  function renderInspector(ant, isFollowing) {
    if (!ant) {
      elInspector.classList.add('is-hidden');
      lastInspectedSignature = '';
      return;
    }
    elInspector.classList.remove('is-hidden');
    elInspector.classList.toggle('shifted-left', openSheet === 'roster' || openSheet === 'goddess');

    const b = ant.getBubble();
    const fome = ant.getHungerPct();
    const sede = Math.round(ant.thirst || 0);
    const esforco = Math.round(ant.effort || 0);
    const paceLabel = ant.getPaceLabel();
    const sig = `${ant.id}|${isFollowing}|${b.text}|${ant.task}|${ant.carrying}|${fome}|${sede}|${esforco}|${paceLabel}|${Math.round(ant.fatigue)}|${Math.round(ant.hp)}|${Math.round(ant.stress)}|${openSheet}`;
    if (sig === lastInspectedSignature) return;
    lastInspectedSignature = sig;

    const p = ant.identity.personality;
    const bonds = ant.getTopBonds(3);
    const carryText = ant.carrying ? ` · ${CARRY_LABELS[ant.carrying] || ant.carrying}` : '';
    const meter = (label, val, color) => `<div class="meter-row"><span>${label}</span><strong>${Math.round(val)}%</strong><div class="meter-track"><div class="meter-fill" style="width:${Math.round(val)}%;background:${color};"></div></div></div>`;

    elInspector.innerHTML = `
      <div class="sheet-handle"></div>
      <div class="insp-top">
        ${buildAntPortraitSVG(ant.identity)}
        <div class="insp-ident">
          <div class="insp-name">${ant.name}</div>
          <div class="insp-role">${ant.identity.casteLabel} · ${paceLabel}</div>
          <div class="insp-archetype">${TASK_LABELS[ant.task] || ant.task}${carryText}</div>
        </div>
        <button class="icon-close" id="close-inspector">${ICONS.close}</button>
      </div>
      <div class="insp-actions" style="margin-top:8px;">
        <span class="mini-quote">${b.kind === 'speech' ? '“' + b.text + '”' : b.text}</span>
        <div style="display:flex;gap:6px;">
          <button class="follow-btn" id="btn-dl-ant" title="Baixar arquivo JSON">${ICONS.dl}</button>
          <button class="follow-btn ${isFollowing ? 'is-active' : ''}" id="btn-follow-ant">${isFollowing ? 'Seguindo' : 'Seguir'}</button>
        </div>
      </div>
      <div class="insp-section-title">Físico</div>
      <div class="stat-grid two-col">
        ${meter('Fome', fome, fome > 65 ? 'var(--alarm)' : 'var(--amber)')}
        ${meter('Sede', sede, sede > 65 ? 'var(--alarm)' : 'var(--water)')}
        ${meter('Força', ant.strength, '#d67d47')}
        ${meter('Esforço', esforco, esforco > 70 ? 'var(--alarm)' : '#e5ac44')}
        ${meter('Cansaço', ant.fatigue, ant.fatigue > 72 ? 'var(--alarm)' : 'var(--clay)')}
        ${meter('Saúde', ant.hp, 'var(--moss)')}
        ${meter('Estresse', ant.stress, ant.stress > 60 ? 'var(--alarm)' : '#8d9cb5')}
        ${meter('Resistência', Math.min(100, Math.round((ant.endurance || 1) * 80)), '#9ab57c')}
      </div>
      <div class="insp-section-title">Personalidade</div>
      <div class="stat-grid two-col">
        ${meter('Coragem', p.coragem * 100, '#d9764a')}
        ${meter('Diligência', p.diligencia * 100, '#e5ac44')}
        ${meter('Social', p.sociabilidade * 100, '#78aa68')}
        ${meter('Curiosidade', p.curiosidade * 100, '#5a9eb5')}
        ${meter('Teimosia', p.teimosia * 100, '#b57b65')}
      </div>
      ${bonds.length ? `<div class="insp-section-title">Laços</div><div class="bond-list">${bonds.map((x) => `<button class="bond-btn" data-jump-ant="${x.id}">${x.name} ${Math.round(x.score * 100)}%</button>`).join('')}</div>` : ''}
    `;

    elInspector.querySelector('#close-inspector').addEventListener('click', () => callbacks.onSelectAnt(null, false));
    elInspector.querySelector('#btn-follow-ant').addEventListener('click', () => callbacks.onToggleFollow());
    elInspector.querySelector('#btn-dl-ant').addEventListener('click', () => callbacks.onExportAntFile(ant.id));
    elInspector.querySelectorAll('[data-jump-ant]').forEach((btn) => {
      btn.addEventListener('click', () => callbacks.onSelectAnt(btn.dataset.jumpAnt, true));
    });
  }

  function updateHoverTag(ant, x, y) {
    if (!ant) {
      elHoverTag.classList.add('is-hidden');
      return;
    }
    elHoverTag.classList.remove('is-hidden');
    elHoverTag.style.transform = `translate3d(${Math.round(x + 14)}px, ${Math.round(y - 16)}px, 0)`;
    elHoverTag.innerHTML = `${ant.name}<span>${ant.identity.casteLabel}</span>`;
  }

  // GPU-only translate3d positioning + HTML caching + tiny speech vs thought bubbles!
  function updateProjectedLabels(camera, width, height, projectFn, ants, selectedId) {
    const isMob = width < 768;
    const inspOpen = !isMob && !elInspector.classList.contains('is-hidden');
    const drawerOpen = !isMob && (openSheet === 'roster' || openSheet === 'goddess');
    const rightBlocked = inspOpen || drawerOpen;
    let rightEdge = drawerOpen ? width - 380 : width - 24;
    let panelTop = 100;
    if (inspOpen) {
      const rect = elInspector.getBoundingClientRect();
      if (rect.width > 0) {
        rightEdge = Math.min(rightEdge, rect.left - 10);
        if (!drawerOpen) panelTop = rect.top - 10;
      }
    }
    const hasAlert = Boolean(elPulse.querySelector('.pulse-alert'));
    const topSafe = isMob ? (hasAlert ? 124 : 98) : 108;
    const botSafe = isMob ? 104 : 120;

    const inHudZone = (x, y) => {
      if (x < 40 || x > width - 40 || y < topSafe || y > height - botSafe) return true;
      if (!isMob && x < 340 && y < 110) return true;
      if (!isMob && x > width - 540 && y < 105) return true;
      if (rightBlocked && x > rightEdge && y > panelTop) return true;
      return false;
    };

    const placed = [];
    if (showLabels) {
      labelEls.forEach((item) => {
        const res = projectFn(item.x, item.y, item.z, camera, width, height);
        const hit = placed.some((pl) => Math.abs(pl.x - res.x) < 88 && Math.abs(pl.y - res.y) < 24);
        if (!res.visible || inHudZone(res.x, res.y) || hit) {
          item.el.classList.add('is-hidden');
        } else {
          item.el.classList.remove('is-hidden');
          item.el.style.transform = `translate3d(${Math.round(res.x)}px, ${Math.round(res.y)}px, 0) translate(-50%, -50%)`;
          placed.push({ x: res.x, y: res.y });
        }
      });
    }

    const activeSet = new Set();
    const maxB = isMob ? 2 : selectedId ? 3 : 4;
    const candidates = ants.filter((a) => a.id === selectedId || a.task === 'DEFEND' || a.isLost || (ants.length <= 8 && a.whisperTimer > 0) || a.socialCooldown > 18);
    candidates.sort((a, b) => (a.id === selectedId ? -1 : b.id === selectedId ? 1 : b.whisperTimer - a.whisperTimer));

    let shown = 0;
    for (const ant of candidates) {
      if (shown >= maxB) break;
      // Anchor bubble strictly right onto the ant's body — never pushed away by terrain, labels, or clamps!
      const res = projectFn(ant.pos.x, ant.pos.y + 0.34 * ant.identity.skin.scale, ant.pos.z, camera, width, height);
      if (!res.visible || res.x < 10 || res.x > width - 10 || res.y < 14 || res.y > height - 12) continue;
      if (rightBlocked && res.x + 56 > rightEdge && res.y > panelTop) continue;

      const bub = ant.getBubble();
      const html = `<span class="w-dot" style="background:${ant.identity.skin.markerColor}"></span>${bub.text}`;
      activeSet.add(ant.id);
      shown += 1;

      let node = bubbleNodes.get(ant.id);
      if (!node) {
        const el = document.createElement('button');
        el.className = 'mini-bubble';
        el.addEventListener('click', () => callbacks.onSelectAnt(ant.id, false));
        elWhispersLayer.appendChild(el);
        node = { el, lastHtml: '', lastKind: '' };
        bubbleNodes.set(ant.id, node);
      }
      if (node.lastKind !== bub.kind) {
        node.el.className = `mini-bubble is-${bub.kind}`;
        node.lastKind = bub.kind;
      }
      if (node.lastHtml !== html) {
        node.el.innerHTML = html;
        node.lastHtml = html;
      }
      node.el.classList.remove('is-hidden');
      node.el.style.zIndex = String(16 - shown);
      node.el.style.transform = `translate3d(${Math.round(res.x)}px, ${Math.round(res.y - 6)}px, 0) translate(-50%, -100%)`;
    }

    bubbleNodes.forEach((n, id) => {
      if (!activeSet.has(id)) n.el.classList.add('is-hidden');
    });
  }

  function renderGoddessReport(report, archive = null) {
    lastArchiveRef = archive;
    elGoddessPrep.textContent = report.preparedCount;
    elGFilesCount.textContent = report.totalEntries;
    if (openSheet !== 'goddess') return;
    elGoddessBriefing.innerHTML = `<div>${report.problemsText}</div><div class="g-meta">${report.weatherNote}</div><div class="g-rec">${report.recommendation.reason}</div>`;
    if (goddessTab === 'files' && archive) renderArchiveView(archive);
  }

  return {
    renderPulse,
    renderChronicle,
    renderRoster,
    renderInspector,
    renderGoddessReport,
    openGoddess: () => setSheet('goddess'),
    closeSheet: () => setSheet(null, true),
    updateHoverTag,
    updateProjectedLabels
  };
}
