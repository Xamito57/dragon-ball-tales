// Editorial diegetic HUD, live conscious thought whispers, 40-ant roster (active + prepared),
// ant field inspector with custom dorsal SVG portrait, optical lenses, and world event controls.

import { CHAMBERS, NODES } from '../world/constants.js';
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
  leaf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
  bug: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="8" y="6" width="8" height="14" rx="4"/><path d="M6 13H2M22 13h-4M7 9L3 7M17 9l4-2M7 17l-4 2M17 17l4 2M12 6V2"/></svg>`,
  compass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 2-4 4-4"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  egg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 22c4.4 0 7-3.6 7-8.5C19 8.2 15.6 2 12 2S5 8.2 5 13.5C5 18.4 7.6 22 12 22z"/></svg>`
};

const CARRY_LABELS = {
  food: 'Pedaço de manga',
  seed: 'Semente silvestre',
  honeydew: 'Gota de melado',
  clay: 'Torrão de barro',
  waste: 'Resíduo / bolor',
  egg: 'Ovo da colônia',
  water: 'Gota de orvalho'
};

function buildAntPortraitSVG(identity) {
  const { skin } = identity;
  let patternOverlay = '';
  if (skin.pattern === 'bands') {
    patternOverlay = `
      <rect x="20" y="34" width="22" height="3.2" fill="${skin.stripeHex}" opacity="0.85"/>
      <rect x="19" y="41" width="24" height="3.2" fill="${skin.stripeHex}" opacity="0.85"/>
      <rect x="21" y="48" width="20" height="2.8" fill="${skin.stripeHex}" opacity="0.78"/>
    `;
  } else if (skin.pattern === 'chevron') {
    patternOverlay = `
      <path d="M20 38 L31 32 L42 38" stroke="${skin.stripeHex}" stroke-width="2.5" fill="none"/>
      <path d="M19 46 L31 40 L43 46" stroke="${skin.stripeHex}" stroke-width="2.5" fill="none"/>
    `;
  } else if (skin.pattern === 'speckle') {
    patternOverlay = `
      <circle cx="26" cy="38" r="2.2" fill="${skin.stripeHex}" opacity="0.8"/>
      <circle cx="35" cy="37" r="1.8" fill="${skin.stripeHex}" opacity="0.85"/>
      <circle cx="31" cy="45" r="2.6" fill="${skin.stripeHex}" opacity="0.75"/>
      <circle cx="25" cy="48" r="1.6" fill="${skin.stripeHex}" opacity="0.8"/>
    `;
  } else if (skin.pattern === 'saddle') {
    patternOverlay = `<ellipse cx="31" cy="42" rx="9" ry="5.5" fill="${skin.stripeHex}" opacity="0.82"/>`;
  } else {
    patternOverlay = `<rect x="29" y="32" width="4" height="20" rx="2" fill="${skin.stripeHex}" opacity="0.86"/>`;
  }

  return `
    <svg class="ant-portrait" viewBox="0 0 62 62" aria-label="Retrato dorsal de ${identity.name}">
      <defs>
        <clipPath id="gClip_${identity.id}">
          <ellipse cx="31" cy="43" rx="10.5" ry="11.5"/>
        </clipPath>
      </defs>
      <g stroke="${skin.secondaryHex}" stroke-width="2" stroke-linecap="round" fill="none">
        <path d="M25 22 L12 16 L8 12"/>
        <path d="M37 22 L50 16 L54 12"/>
        <path d="M24 27 L10 29 L6 34"/>
        <path d="M38 27 L52 29 L56 34"/>
        <path d="M24 33 L11 43 L8 50"/>
        <path d="M38 33 L51 43 L54 50"/>
      </g>
      <g stroke="${skin.highlightHex}" stroke-width="1.4" stroke-linecap="round" fill="none">
        <path d="M27 12 L21 5 L15 6"/>
        <path d="M35 12 L41 5 L47 6"/>
      </g>
      <ellipse cx="31" cy="43" rx="10.5" ry="11.5" fill="${skin.primaryHex}" stroke="${skin.secondaryHex}" stroke-width="1.5"/>
      <g clip-path="url(#gClip_${identity.id})">${patternOverlay}</g>
      <circle cx="31" cy="31" r="2.8" fill="${skin.secondaryHex}"/>
      <ellipse cx="31" cy="24" rx="6" ry="7.2" fill="${skin.primaryHex}" stroke="${skin.highlightHex}" stroke-width="0.9"/>
      <circle cx="31" cy="24" r="2.8" fill="${skin.markerColor}" stroke="#140e0b" stroke-width="0.8"/>
      <ellipse cx="31" cy="14" rx="${(6.2 * Math.min(1.25, skin.headScale)).toFixed(1)}" ry="5.5" fill="${skin.primaryHex}" stroke="${skin.highlightHex}" stroke-width="0.9"/>
      <circle cx="26.5" cy="13.5" r="1.4" fill="#0d0908"/>
      <circle cx="35.5" cy="13.5" r="1.4" fill="#0d0908"/>
      <path d="M28 9 L26 6 M34 9 L36 6" stroke="${skin.stripeHex}" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `;
}

export function createHUD(root, callbacks) {
  root.innerHTML = `
    <header class="masthead">
      <h1 class="masthead-title">Formigueiro</h1>
      <div id="masthead-pulse" class="masthead-pulse"></div>
    </header>

    <div class="control-rail">
      <nav class="tool-row" aria-label="Câmera e lentes">
        <button class="tool-btn is-active" data-cam="close" title="Close-up no corte">${ICONS.cam}<span>Close-up</span></button>
        <button class="tool-btn" data-cam="overview" title="Corte geral">${ICONS.cam}<span>Geral</span></button>
        <button class="tool-btn" data-cam="surface" title="Superfície do quintal">${ICONS.cam}<span>Superfície</span></button>
        <button class="tool-btn" data-cam="royal" title="Câmara Real">${ICONS.cam}<span>Rainha</span></button>
        <span class="tool-divider"></span>
        <button class="tool-btn is-active" data-lens="natural" title="Lente natural de vidro">${ICONS.eye}<span>Natural</span></button>
        <button class="tool-btn is-phero" data-lens="pheromone" title="Revelar trilhas de feromônio">${ICONS.compass}<span>Trilhas</span></button>
        <button class="tool-btn is-ir" data-lens="infrared" title="Lente térmica infravermelha">${ICONS.thermal}<span>Infravermelho</span></button>
      </nav>

      <div class="tool-row">
        <button class="tool-btn" data-speed="0" title="Pausar">${ICONS.pause}</button>
        <button class="tool-btn is-active keep-text" data-speed="1"><span>1×</span></button>
        <button class="tool-btn keep-text" data-speed="2"><span>2×</span></button>
        <button class="tool-btn keep-text" data-speed="4"><span>4×</span></button>
        <span class="tool-divider"></span>
        <button class="tool-btn" id="btn-labels" title="Mostrar nomes das câmaras">${ICONS.tag}<span>Rótulos</span></button>
        <button class="tool-btn" id="btn-roster" title="Lista das 40 formigas">${ICONS.colony}<span>Colônia</span></button>
        <button class="tool-btn" id="btn-world" title="Eventos do ambiente">${ICONS.world}<span>Mundo</span></button>
        <span class="tool-divider"></span>
        <button class="tool-btn is-goddess" id="btn-goddess" title="Consultar Mirá, a Deusa Formiga Onisciente">${ICONS.thermal}<span>Mirá</span></button>
      </div>

      <div id="world-popover" class="world-popover is-hidden">
        <div class="popover-head">
          <span>Ambiente Autônomo</span>
          <span class="popover-sub" id="world-temp">26°C</span>
        </div>
        <div class="world-stats">
          <div class="ws-item"><span>Despensa</span><strong id="ws-food">48</strong></div>
          <div class="ws-item"><span>Horta de fungos</span><strong id="ws-fungus">76%</strong></div>
          <div class="ws-item"><span>Ovos e larvas</span><strong id="ws-brood">3</strong></div>
          <div class="ws-item"><span>Infiltração</span><strong id="ws-flood">10%</strong></div>
        </div>
        <div class="event-actions">
          <button class="event-btn" data-ev="rain">${ICONS.rain}<span>Chuva forte</span></button>
          <button class="event-btn" data-ev="collapse">${ICONS.rock}<span>Desabar um túnel</span></button>
          <button class="event-btn" data-ev="leaf">${ICONS.leaf}<span>Folha no olheiro</span></button>
          <button class="event-btn" data-ev="food">${ICONS.food}<span>Cair manga fresca</span></button>
          <button class="event-btn" data-ev="predator">${ICONS.bug}<span>Soltar invasor</span></button>
          <button class="event-btn" data-ev="lost">${ICONS.compass}<span>Formiga perdida</span></button>
        </div>
      </div>
    </div>

    <section class="chronicle" aria-label="Diário da colônia">
      <div id="chronicle-list" style="display:flex;flex-direction:column;gap:5px;"></div>
      <div class="hint-line">Arraste para girar · Clique numa formiga para ler sua mente · Clique em Mirá no alto para conversar</div>
    </section>

    <aside id="goddess-panel" class="goddess-panel is-hidden" aria-label="Oráculo de Mirá, a Deusa Formiga">
      <div class="drawer-header">
        <div>
          <h2 class="drawer-title goddess-title">Mirá</h2>
          <div class="goddess-sub">Deusa onisciente · invisível às formigas</div>
        </div>
        <button class="icon-close" id="close-goddess" title="Fechar">${ICONS.close}</button>
      </div>
      <div id="goddess-briefing" class="goddess-briefing"></div>
      <div class="goddess-insert-bar">
        <label class="goddess-label" for="g-caste">Inserir no contexto (reserva: <span id="g-prep">38</span>)</label>
        <div class="g-select-row">
          <select id="g-caste" aria-label="Casta">
            <option value="">Casta pelo contexto</option>
            <option value="forrageira">Forrageira</option>
            <option value="escavadora">Escavadora</option>
            <option value="soldada">Soldada</option>
            <option value="baba">Babá</option>
            <option value="jardineira">Jardineira</option>
            <option value="faxineira">Batedora</option>
          </select>
          <select id="g-chamber" aria-label="Câmara">
            <option value="">Câmara ideal</option>
            <option value="C0">Guarita</option>
            <option value="C1">Despensa</option>
            <option value="C2">Horta</option>
            <option value="C3">Berçário</option>
            <option value="C4">Câmara Real</option>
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
        <button class="q-chip" data-g-q="Como estão as formigas?">Mentes</button>
        <button class="q-chip" data-g-q="Qual o maior risco agora?">Riscos</button>
        <button class="q-chip" data-g-q="Previsão do tempo">Clima</button>
        <button class="q-chip" data-g-q="Quem está na reserva?">Reserva</button>
      </div>
      <form id="goddess-form" class="goddess-form">
        <input id="goddess-input" type="text" placeholder="Pergunte ou peça: ex. 'insira 3 soldadas'..." autocomplete="off" />
        <button type="submit" class="g-send">Enviar</button>
      </form>
    </aside>

    <aside id="roster-drawer" class="roster-drawer is-hidden" aria-label="Integrantes da colônia">
      <div class="drawer-header">
        <h2 class="drawer-title">Colônia (<span id="roster-count">2/40</span>)</h2>
        <button class="icon-close" id="close-roster" title="Fechar">${ICONS.close}</button>
      </div>
      <div class="roster-filters" id="roster-filters">
        <button class="filter-btn is-active" data-tab="active">Ativas (<span id="tab-active-count">2</span>)</button>
        <button class="filter-btn" data-tab="prepared">Preparadas (<span id="tab-prep-count">38</span>)</button>
        <button class="filter-btn" id="btn-wake-one" style="margin-left:auto;color:var(--amber);">+ Inserir</button>
      </div>
      <div id="roster-list" class="roster-list"></div>
    </aside>

    <aside id="ant-inspector" class="inspector is-hidden" aria-label="Ficha da formiga"></aside>
    <div id="hover-tag" class="hover-tag is-hidden"></div>
    <div id="world-labels-layer"></div>
    <div id="whispers-layer"></div>
  `;

  const elPulse = root.querySelector('#masthead-pulse');
  const elChronicle = root.querySelector('#chronicle-list');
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
  const elGoddessBriefing = root.querySelector('#goddess-briefing');
  const elGoddessLog = root.querySelector('#goddess-log');
  const elGoddessPrep = root.querySelector('#g-prep');
  const elGoddessCaste = root.querySelector('#g-caste');
  const elGoddessChamber = root.querySelector('#g-chamber');
  const elGoddessForm = root.querySelector('#goddess-form');
  const elGoddessInput = root.querySelector('#goddess-input');

  let showLabels = false;
  let rosterOpen = false;
  let worldOpen = false;
  let goddessOpen = false;
  let activeTab = 'active';
  let lastInspectedSignature = '';
  const whisperEls = new Map();
  const goddessMessages = [
    { role: 'mira', text: 'Estou acima do vidro e ouço cada antena, cada pensamento. Nenhuma das duas sabe que existo — e as outras 38 aguardam minha mão silenciosa conforme você ordenar.' }
  ];

  const labelTargets = [
    ...CHAMBERS.map((c) => ({ id: c.id, text: c.shortLabel, x: c.x, y: c.y + 0.35, z: c.z + 0.7 })),
    ...['S_MOUND_LIP', 'S_FOOD_FRUIT', 'S_APHIDS', 'S_DEW_POOL', 'S_MIDDEN'].map((id) => {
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

  root.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      callbacks.onCameraPreset(btn.dataset.cam);
    });
  });

  root.querySelectorAll('[data-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-lens]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      callbacks.onLens(btn.dataset.lens);
    });
  });

  root.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-speed]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      callbacks.onSpeed(Number(btn.dataset.speed));
    });
  });

  root.querySelector('#btn-labels').addEventListener('click', (e) => {
    showLabels = !showLabels;
    e.currentTarget.classList.toggle('is-active', showLabels);
    if (!showLabels) labelEls.forEach((l) => l.el.classList.add('is-hidden'));
  });

  root.querySelector('#btn-roster').addEventListener('click', (e) => {
    rosterOpen = !rosterOpen;
    if (rosterOpen) {
      worldOpen = false;
      goddessOpen = false;
      elWorldPop.classList.add('is-hidden');
      elGoddessPanel.classList.add('is-hidden');
      root.querySelector('#btn-world').classList.remove('is-active');
      root.querySelector('#btn-goddess').classList.remove('is-active');
    }
    e.currentTarget.classList.toggle('is-active', rosterOpen);
    elRosterDrawer.classList.toggle('is-hidden', !rosterOpen);
    elInspector.classList.toggle('shifted-left', rosterOpen || goddessOpen);
    callbacks.onRequestRefresh();
  });

  root.querySelector('#close-roster').addEventListener('click', () => {
    rosterOpen = false;
    root.querySelector('#btn-roster').classList.remove('is-active');
    elRosterDrawer.classList.add('is-hidden');
    elInspector.classList.toggle('shifted-left', goddessOpen);
  });

  root.querySelector('#btn-world').addEventListener('click', (e) => {
    worldOpen = !worldOpen;
    if (worldOpen) {
      rosterOpen = false;
      goddessOpen = false;
      elRosterDrawer.classList.add('is-hidden');
      elGoddessPanel.classList.add('is-hidden');
      root.querySelector('#btn-roster').classList.remove('is-active');
      root.querySelector('#btn-goddess').classList.remove('is-active');
      elInspector.classList.remove('shifted-left');
    }
    e.currentTarget.classList.toggle('is-active', worldOpen);
    elWorldPop.classList.toggle('is-hidden', !worldOpen);
  });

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

  root.querySelector('#btn-wake-one').addEventListener('click', () => {
    callbacks.onAwakenAnt(null);
  });

  function renderGoddessMessages() {
    elGoddessLog.innerHTML = goddessMessages
      .slice(-8)
      .map((m) => `<div class="g-msg g-${m.role}">${m.text.replace(/\n/g, '<br/>')}</div>`)
      .join('');
    elGoddessLog.scrollTop = elGoddessLog.scrollHeight;
  }

  function setGoddessOpen(open) {
    goddessOpen = open;
    if (goddessOpen) {
      rosterOpen = false;
      worldOpen = false;
      elRosterDrawer.classList.add('is-hidden');
      elWorldPop.classList.add('is-hidden');
      root.querySelector('#btn-roster').classList.remove('is-active');
      root.querySelector('#btn-world').classList.remove('is-active');
      elInspector.classList.add('shifted-left');
      renderGoddessMessages();
    } else {
      elInspector.classList.toggle('shifted-left', rosterOpen);
    }
    root.querySelector('#btn-goddess').classList.toggle('is-active', goddessOpen);
    elGoddessPanel.classList.toggle('is-hidden', !goddessOpen);
    callbacks.onRequestRefresh();
  }

  root.querySelector('#btn-goddess').addEventListener('click', () => setGoddessOpen(!goddessOpen));
  root.querySelector('#close-goddess').addEventListener('click', () => setGoddessOpen(false));

  function askMira(text) {
    const clean = text.trim();
    if (!clean) return;
    goddessMessages.push({ role: 'user', text: clean });
    const reply = callbacks.onAskGoddess(clean);
    goddessMessages.push({ role: 'mira', text: reply });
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
    btn.addEventListener('click', () => {
      const qty = Number(btn.dataset.gInsert);
      const caste = elGoddessCaste.value || null;
      const chamber = elGoddessChamber.value || null;
      const reply = callbacks.onGoddessInsert(qty, caste, chamber);
      goddessMessages.push({ role: 'mira', text: reply });
      renderGoddessMessages();
    });
  });

  function renderPulse(worldState, summary, predator) {
    const alerts = worldState.getActiveAlerts();
    if (predator.active && predator.phase !== 'retreat') {
      alerts.unshift({ type: 'alarm', text: `${predator.species.name} rondando` });
    }
    if (summary.lostCount > 0) {
      alerts.push({ type: 'lost', text: `${summary.lostCount} sem trilha` });
    }
    const alertHtml = alerts.length
      ? `<span class="pulse-sep">·</span><span class="pulse-alert">${alerts[0].text}</span>`
      : '';

    elPulse.innerHTML = `
      <span>Dia ${worldState.day}</span>
      <span class="pulse-sep">·</span>
      <span>${worldState.getFormattedClock()}</span>
      <span class="pulse-sep">·</span>
      <span>${worldState.getWeatherLabel()}</span>
      <span class="pulse-sep">·</span>
      <span>${summary.total} ativas (${summary.prepared} prontas)</span>
      ${alertHtml}
    `;

    root.querySelector('#world-temp').textContent = `${Math.round(worldState.temperature)}°C`;
    root.querySelector('#ws-food').textContent = Math.round(worldState.foodStore);
    root.querySelector('#ws-fungus').textContent = `${Math.round(worldState.fungusHealth)}%`;
    root.querySelector('#ws-brood').textContent = summary.brood;
    root.querySelector('#ws-flood').textContent = `${Math.round(worldState.floodLevel * 100)}%`;
  }

  function renderChronicle(events) {
    const slice = events.slice(0, 3);
    elChronicle.innerHTML = slice
      .map(
        (ev, idx) => `
      <button class="chronicle-item tone-${ev.tone}" data-ev-idx="${idx}" title="Clique para ver">
        <time class="chronicle-time">${ev.time}</time>
        <span>${ev.text}</span>
      </button>`
      )
      .join('');
    elChronicle.querySelectorAll('[data-ev-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ev = slice[Number(btn.dataset.evIdx)];
        if (ev?.meta?.antId) callbacks.onSelectAnt(ev.meta.antId, true);
        else if (ev?.tone === 'alarm') callbacks.onCameraPreset('foraging');
        else if (ev?.tone === 'collapse' || ev?.tone === 'block') callbacks.onCameraPreset('overview');
      });
    });
  }

  function renderRoster(ants, preparedPool, selectedId) {
    elRosterCount.textContent = `${ants.length}/${ants.length + preparedPool.length}`;
    elTabActive.textContent = ants.length;
    elTabPrep.textContent = preparedPool.length;
    if (!rosterOpen) return;

    if (activeTab === 'active') {
      elRosterList.innerHTML = ants
        .map((a) => {
          const sk = a.identity.skin;
          return `
          <button class="roster-row ${a.id === selectedId ? 'is-selected' : ''}" data-ant-id="${a.id}">
            <span class="swatch-dot" style="background:radial-gradient(circle at 30% 30%, ${sk.highlightHex}, ${sk.primaryHex} 60%, ${sk.secondaryHex});">
              <span class="swatch-marker" style="background:${sk.markerColor}"></span>
            </span>
            <span class="roster-meta">
              <span class="roster-name-line">
                <span class="roster-name">${a.name}</span>
                <span class="roster-caste">${a.isLost ? 'Sem trilha' : a.identity.casteLabel}</span>
              </span>
              <span class="roster-thought">“${a.thought}”</span>
            </span>
          </button>`;
        })
        .join('');
      elRosterList.querySelectorAll('[data-ant-id]').forEach((btn) => {
        btn.addEventListener('click', () => callbacks.onSelectAnt(btn.dataset.antId, true));
      });
    } else {
      if (preparedPool.length === 0) {
        elRosterList.innerHTML = `<div style="padding:18px 12px;color:var(--ink-soft);font-size:0.78rem;text-align:center;">Todas as 40 formigas já estão ativas no formigueiro.</div>`;
        return;
      }
      elRosterList.innerHTML = preparedPool
        .map((id) => {
          const sk = id.skin;
          return `
          <div class="roster-row" style="cursor:default;">
            <span class="swatch-dot" style="opacity:0.85;background:radial-gradient(circle at 30% 30%, ${sk.highlightHex}, ${sk.primaryHex} 60%, ${sk.secondaryHex});">
              <span class="swatch-marker" style="background:${sk.markerColor}"></span>
            </span>
            <span class="roster-meta">
              <span class="roster-name-line">
                <span class="roster-name">${id.name}</span>
                <span class="roster-caste">${id.casteLabel}</span>
              </span>
              <span class="roster-thought">${id.archetype} · ${sk.familyName}</span>
            </span>
            <button class="wake-chip" data-wake-id="${id.id}">Despertar</button>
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
    elInspector.classList.toggle('shifted-left', rosterOpen);

    // Avoid DOM thrashing on identical state so clicks never drop
    const sig = `${ant.id}|${isFollowing}|${ant.thought}|${ant.task}|${ant.carrying}|${Math.round(ant.hunger)}|${Math.round(ant.fatigue)}|${Math.round(ant.hp)}|${ant.memories.length}|${rosterOpen}`;
    if (sig === lastInspectedSignature) return;
    lastInspectedSignature = sig;

    const p = ant.identity.personality;
    const bonds = ant.getTopBonds(3);
    const taskLabel = TASK_LABELS[ant.task] || ant.task;
    const carryText = ant.carrying ? ` · Carregando ${CARRY_LABELS[ant.carrying] || ant.carrying}` : '';

    const meter = (label, val, color) => `
      <div class="meter-row">
        <span>${label}</span>
        <div class="meter-track"><div class="meter-fill" style="width:${Math.round(val)}%;background:${color};"></div></div>
        <strong>${Math.round(val)}%</strong>
      </div>
    `;

    elInspector.innerHTML = `
      <div class="insp-top">
        ${buildAntPortraitSVG(ant.identity)}
        <div class="insp-ident">
          <div class="insp-name">${ant.name}</div>
          <div class="insp-role">${ant.identity.casteLabel} · ${ant.getMoodLabel()}</div>
          <div class="insp-archetype">${ant.identity.archetype}</div>
        </div>
        <button class="icon-close" id="close-inspector" title="Fechar">${ICONS.close}</button>
      </div>

      <p class="insp-thought">“${ant.thought}”</p>

      <div class="insp-mind">
        <div><strong>Percebe:</strong> ${ant.perception}</div>
        <div><strong>Decidiu:</strong> ${ant.decision}</div>
      </div>

      <div class="insp-actions">
        <span>${taskLabel}${carryText}</span>
        <button class="follow-btn ${isFollowing ? 'is-active' : ''}" id="btn-follow-ant">
          ${isFollowing ? 'Seguindo' : 'Seguir'}
        </button>
      </div>

      <div class="insp-section-title">Estado físico</div>
      <div class="stat-grid two-col">
        ${meter('Saciedade', ant.hunger, 'var(--amber)')}
        ${meter('Cansaço', ant.fatigue, ant.fatigue > 72 ? 'var(--alarm)' : 'var(--clay)')}
        ${meter('Saúde', ant.hp, 'var(--moss)')}
        ${meter('Estresse', ant.stress, ant.stress > 60 ? 'var(--alarm)' : 'var(--water)')}
      </div>

      <div class="insp-section-title">Personalidade · ${ant.identity.skin.familyName}</div>
      <div class="stat-grid two-col">
        ${meter('Coragem', p.coragem * 100, '#d9764a')}
        ${meter('Diligência', p.diligencia * 100, '#e5ac44')}
        ${meter('Sociabilidade', p.sociabilidade * 100, '#78aa68')}
        ${meter('Curiosidade', p.curiosidade * 100, '#5a9eb5')}
        ${meter('Teimosia', p.teimosia * 100, '#b57b65')}
      </div>
      <p class="insp-quirk">${ant.identity.quirk}</p>

      ${bonds.length ? `
        <div class="insp-section-title">Laços na colônia</div>
        <div class="bond-list">
          ${bonds.map((b) => `<button class="bond-btn" data-jump-ant="${b.id}">${b.name} (${Math.round(b.score * 100)}%)</button>`).join('')}
        </div>` : ''}

      ${ant.memories.length ? `
        <div class="insp-section-title">Memória recente</div>
        <ul class="memory-list">
          ${ant.memories.slice(0, 3).map((m) => `<li><time>${m.time}</time><span>${m.text}</span></li>`).join('')}
        </ul>` : ''}
    `;

    elInspector.querySelector('#close-inspector').addEventListener('click', () => callbacks.onSelectAnt(null, false));
    elInspector.querySelector('#btn-follow-ant').addEventListener('click', () => callbacks.onToggleFollow());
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
    elHoverTag.style.left = `${x}px`;
    elHoverTag.style.top = `${y}px`;
    elHoverTag.innerHTML = `${ant.name}<span>${ant.isLost ? 'Sem trilha' : ant.identity.casteLabel}</span>`;
  }

  function updateProjectedLabels(camera, width, height, projectFn, ants, selectedId) {
    const rightBlocked = rosterOpen || goddessOpen || selectedId !== null;
    const rightEdge = rightBlocked ? width - 380 : width - 28;
    const inHudZone = (x, y, padX = 50, padY = 18) => {
      if (x < padX || x > width - padX || y < padY || y > height - padY) return true;
      if (x < 390 && y < 118) return true;                    // Masthead
      if (x > width - 580 && y < 116) return true;            // Top-right control rail
      if (x < 430 && y > height - 165) return true;           // Bottom-left chronicle
      if (rightBlocked && x > rightEdge && y > 105) return true; // Open right panel
      return false;
    };

    if (showLabels) {
      const placedLabels = [];
      labelEls.forEach((item) => {
        const res = projectFn(item.x, item.y, item.z, camera, width, height);
        const collides = placedLabels.some((pl) => Math.abs(pl.x - res.x) < 92 && Math.abs(pl.y - res.y) < 26);
        if (!res.visible || inHudZone(res.x, res.y, 48, 20) || collides) {
          item.el.classList.add('is-hidden');
        } else {
          item.el.classList.remove('is-hidden');
          item.el.style.left = `${res.x}px`;
          item.el.style.top = `${res.y}px`;
          placedLabels.push({ x: res.x, y: res.y });
        }
      });
    }

    // Subtle floating consciousness whispers with screen-space de-overlapping and HUD clearance
    const activeSet = new Set();
    const placedWhispers = [];
    const maxWhispers = selectedId ? 2 : 3;
    const candidates = ants.filter((ant) => ant.id === selectedId || (ants.length <= 6 && ant.whisperTimer > 0));
    candidates.sort((a, b) => (a.id === selectedId ? -1 : b.id === selectedId ? 1 : b.whisperTimer - a.whisperTimer));

    for (const ant of candidates) {
      if (placedWhispers.length >= maxWhispers) break;
      const res = projectFn(ant.pos.x, ant.pos.y + 0.9 * ant.identity.skin.scale, ant.pos.z, camera, width, height);
      if (!res.visible) continue;

      let wx = Math.max(145, Math.min((rightBlocked ? rightEdge - 125 : width - 145), res.x));
      let wy = Math.max(140, Math.min(height - 175, res.y));

      // Push vertically upward if another whisper occupies the same spot
      for (let attempt = 0; attempt < 4; attempt++) {
        const hit = placedWhispers.some((pw) => Math.abs(pw.x - wx) < 238 && Math.abs(pw.y - wy) < 58);
        if (!hit && !inHudZone(wx, wy, 120, 40)) break;
        wy -= 62;
      }
      if (wy < 126 || inHudZone(wx, wy, 100, 30)) continue;

      activeSet.add(ant.id);
      placedWhispers.push({ x: wx, y: wy });
      let el = whisperEls.get(ant.id);
      if (!el) {
        el = document.createElement('button');
        el.className = 'thought-whisper';
        el.addEventListener('click', () => callbacks.onSelectAnt(ant.id, false));
        elWhispersLayer.appendChild(el);
        whisperEls.set(ant.id, el);
      }
      el.classList.remove('is-hidden');
      el.style.left = `${wx}px`;
      el.style.top = `${wy}px`;
      el.innerHTML = `<span class="w-dot" style="background:${ant.identity.skin.markerColor}"></span><strong>${ant.name}</strong> ${ant.thought}`;
    }

    whisperEls.forEach((el, id) => {
      if (!activeSet.has(id)) el.classList.add('is-hidden');
    });
  }

  function renderGoddessReport(report) {
    elGoddessPrep.textContent = report.preparedCount;
    if (!goddessOpen) return;
    elGoddessBriefing.innerHTML = `
      <div>${report.problemsText}</div>
      <div class="g-meta">${report.weatherNote}</div>
      <div class="g-rec"><strong>Sugestão:</strong> ${report.recommendation.reason}</div>
    `;
  }

  return {
    renderPulse,
    renderChronicle,
    renderRoster,
    renderInspector,
    renderGoddessReport,
    openGoddess: () => setGoddessOpen(true),
    updateHoverTag,
    updateProjectedLabels
  };
}
