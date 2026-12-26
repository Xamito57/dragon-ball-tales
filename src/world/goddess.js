// Mirá — A Deusa Formiga Onisciente.
// Completely invisible both to all mortal ants and inside the 3D terrarium:
// pure omniscient observer accessible via the Mirá HUD panel, reading every ant's
// personal archive file and silently inserting prepared ants only when requested.

import { NODES } from './constants.js';

export class GoddessSystem {
  constructor() {
    this.visible = false;
    this.infrared = false;
  }

  setInfraredMode(active) {
    this.infrared = active;
  }

  emitInsertionBeacon() {}

  update() {}

  // Generate a concise omniscient real-time briefing in Mirá's voice
  buildOmniscientReport(colony, worldState, predator, chronicle, archive = null) {
    const ants = colony.ants;
    const summary = colony.getSummary();
    const activeProblems = [];

    if (predator.active && predator.phase !== 'retreat') {
      activeProblems.push(`${predator.species.name} (${Math.round(predator.hp)} vida)`);
    }
    const colIds = Object.keys(worldState.collapses);
    if (colIds.length) activeProblems.push(colIds.length === 1 ? '1 túnel caído' : `${colIds.length} túneis caídos`);
    if (worldState.entranceBlock > 0.2) activeProblems.push('folha no olheiro');
    if (worldState.floodLevel > 0.45) activeProblems.push(`infiltração ${Math.round(worldState.floodLevel * 100)}%`);
    if (worldState.moldLevel > 0.4) activeProblems.push('bolor na manga');
    const dirty = worldState.getDirtyChambers ? worldState.getDirtyChambers() : [];
    if (dirty.length) activeProblems.push(dirty.length === 1 ? '1 câmara c/ entulho' : `${dirty.length} câmaras c/ entulho`);

    const lost = ants.filter((a) => a.isLost);
    if (lost.length) activeProblems.push(`${lost.map((a) => a.name).join(', ')} sem trilha`);

    const moodSnapshot = ants.slice(0, 8).map((a) => ({
      id: a.id,
      name: a.name,
      caste: a.identity.casteLabel,
      node: a.currentNodeId,
      thought: a.getBubble().text,
      fullThought: a.thought,
      decision: a.decision
    }));

    const recommendation = this.chooseContextualRoleAndChamber(worldState, predator, ants);
    const totalEntries = archive
      ? archive.getAllFiles().reduce((s, f) => s + f.entries.length, 0)
      : 0;
    const terrainRaw = worldState.getTerrainSummary ? worldState.getTerrainSummary(false) : '';
    const terrainNote = terrainRaw ? ` · ${terrainRaw}` : '';

    return {
      totalActive: summary.total,
      preparedCount: summary.prepared,
      totalEntries,
      problemsText: activeProblems.length
        ? `Alertas: ${activeProblems.join(' · ')}.`
        : 'Galerias calmas.',
      weatherNote: `D${worldState.day} ${worldState.getFormattedClock()} · ${Math.round(worldState.temperature)}°C · Despensa ${Math.round(worldState.foodStore)} · Fungo ${Math.round(worldState.fungusHealth)}%${terrainNote}`,
      recommendation,
      moodSnapshot,
      recentWhisper: chronicle[0] ? chronicle[0].text : ''
    };
  }

  // Decide the smartest contextual insertion slot & caste if the user asks Mirá to place ants "pelo contexto"
  chooseContextualRoleAndChamber(worldState, predator, ants) {
    if (predator.active && predator.phase !== 'retreat') {
      return { caste: 'soldada', chamber: 'C0', reason: 'Soldada na guarita contra o invasor.' };
    }
    const hasDebris = worldState.getDirtyChambers && worldState.getDirtyChambers().length > 0;
    if (Object.keys(worldState.collapses).length > 0 || worldState.entranceBlock > 0.25 || hasDebris) {
      return { caste: 'escavadora', chamber: 'C0', reason: 'Escavadora na guarita para liberar e limpar o terreno.' };
    }
    if (worldState.floodLevel > 0.5) {
      return { caste: 'baba', chamber: 'C3', reason: 'Babá no berçário para proteger ovos.' };
    }
    if (worldState.foodStore < 34) {
      return { caste: 'forrageira', chamber: 'C1', reason: 'Forrageira na despensa.' };
    }
    if (worldState.fungusHealth < 58) {
      return { caste: 'jardineira', chamber: 'C2', reason: 'Jardineira na horta.' };
    }
    if (ants.length <= 4) {
      return { caste: 'forrageira', chamber: 'C2', reason: 'Reforçar coleta e horta.' };
    }
    return { caste: 'forrageira', chamber: 'C3', reason: 'Despertar no berçário.' };
  }

  // Respond concisely to questions, archive lookups, or insertion commands in Portuguese
  handlePrompt(rawText, colony, worldState, predator, chronicle, onBeacon, archive = null) {
    const text = rawText.trim();
    const lower = text.toLowerCase();

    const insertMatch = lower.match(/\b(insira|inserir|coloque|colocar|traga|trazer|desperte|despertar|adicion|bot[ae]|mande|crie|solte)\b/);
    if (insertMatch) {
      let count = 1;
      const numMatch = lower.match(/\b(\d+)\b/);
      if (numMatch) count = Math.max(1, Math.min(38, parseInt(numMatch[1], 10)));
      else if (lower.includes('todas') || lower.includes('tudo')) count = colony.preparedPool.length;
      else if (lower.includes('duas')) count = 2;
      else if (lower.includes('três') || lower.includes('tres')) count = 3;
      else if (lower.includes('quatro')) count = 4;
      else if (lower.includes('cinco')) count = 5;

      let caste = null;
      if (lower.includes('soldad')) caste = 'soldada';
      else if (lower.includes('forrageir')) caste = 'forrageira';
      else if (lower.includes('escavador')) caste = 'escavadora';
      else if (lower.includes('bab')) caste = 'baba';
      else if (lower.includes('jardineir')) caste = 'jardineira';
      else if (lower.includes('faxineir') || lower.includes('batedor')) caste = 'faxineira';

      let chamber = null;
      if (lower.includes('guarita') || lower.includes('entrada')) chamber = 'C0';
      else if (lower.includes('despensa')) chamber = 'C1';
      else if (lower.includes('horta') || lower.includes('fungo')) chamber = 'C2';
      else if (lower.includes('berçário') || lower.includes('bercario') || lower.includes('creche')) chamber = 'C3';
      else if (lower.includes('real') || lower.includes('rainha')) chamber = 'C4';
      else if (lower.includes('drenagem') || lower.includes('poço')) chamber = 'C5';
      else if (lower.includes('descarte')) chamber = 'C6';
      else if (lower.includes('abrigo') || lower.includes('raiz')) chamber = 'C7';

      const named = colony.preparedPool.find((p) => lower.includes(p.name.toLowerCase()));
      const rec = this.chooseContextualRoleAndChamber(worldState, predator, colony.ants);
      const targetChamber = chamber || rec.chamber;
      const inserted = [];

      if (named) {
        const ant = colony.awakenAnt(named.id, targetChamber, true, rec.reason);
        if (ant) {
          inserted.push(ant);
          onBeacon(ant.pos);
        }
      } else {
        for (let i = 0; i < count; i++) {
          const match = caste
            ? colony.preparedPool.find((p) => p.caste === caste)
            : (count === 1 ? colony.preparedPool.find((p) => p.caste === rec.caste) : null);
          const ant = colony.awakenAnt(match ? match.id : null, targetChamber, true, rec.reason);
          if (!ant) break;
          inserted.push(ant);
          onBeacon(ant.pos);
        }
      }

      if (inserted.length === 0) return 'Todas as 40 já estão ativas.';
      const names = inserted.slice(0, 6).map((a) => a.name).join(', ');
      const extra = inserted.length > 6 ? ` +${inserted.length - 6}` : '';
      const chLabel = NODES[targetChamber]?.shortLabel || targetChamber;
      return `Inseridas em ${chLabel}: ${names}${extra}.`;
    }

    // Check if the observer is asking about a specific ant's archive file!
    if (archive) {
      const file = archive.findByName(lower);
      if (file || lower.includes('arquivo') || lower.includes('falou') || lower.includes('registro')) {
        const target = file || archive.getFile(colony.ants[0]?.id);
        if (target && target.entries.length > 0) {
          const recent = target.entries.slice(-5).map((e) => `${e.time} [${e.kind}] ${e.text}`);
          return `${target.fileName} (${target.entries.length} reg.):\n${recent.join('\n')}`;
        }
        return 'Arquivo vazio ainda.';
      }
    }

    const report = this.buildOmniscientReport(colony, worldState, predator, chronicle, archive);
    const terrainText = worldState.getTerrainSummary ? worldState.getTerrainSummary(true) : 'Solo intacto';
    if (lower.includes('terreno') || lower.includes('monte') || lower.includes('solo') || lower.includes('trilha') || lower.includes('entulho') || lower.includes('barro') || lower.includes('dique')) {
      return `Terreno: ${terrainText}.`;
    }
    if (lower.includes('tempo') || lower.includes('chuva') || lower.includes('clima')) {
      return `${worldState.getWeatherLabel()} · ${Math.round(worldState.temperature)}°C · giro em ~${Math.round(worldState.weatherTimer)}s · ${terrainText}.`;
    }
    if (lower.includes('risco') || lower.includes('perigo') || lower.includes('problema') || lower.includes('alerta')) {
      return `${report.problemsText} ${report.recommendation.reason}`;
    }
    if (lower.includes('pensando') || lower.includes('mente') || lower.includes('como estão') || lower.includes('como estao')) {
      const lines = report.moodSnapshot.map((m) => `• ${m.name}: “${m.thought}”`);
      return lines.join('\n');
    }
    if (lower.includes('reserva') || lower.includes('pronta') || lower.includes('quantas')) {
      const sample = colony.preparedPool.slice(0, 5).map((p) => p.name).join(', ');
      return `${colony.ants.length} ativas · ${colony.preparedPool.length} na reserva. Fila: ${sample || 'vazia'}.`;
    }

    return `${report.problemsText} Terreno: ${terrainText}. ${report.totalEntries} registros nos arquivos. Ex: “insira 2 soldadas” ou “arquivo da ${colony.ants[0]?.name || 'Dona Amália'}”.`;
  }
}
