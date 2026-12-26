// Per-ant personal context file archive (`arquivos` individuais).
// Every speech line, thought, and self-initiated decision is appended chronologically
// to that ant's own file (persisted in localStorage and downloadable as JSON).
// Only Mirá (the omniscient Goddess Ant) reads across every file simultaneously.

const STORAGE_PREFIX = 'formigueiro_arq_v1_';
const MAX_ENTRIES_PER_ANT = 45;

function slugify(str) {
  return String(str || 'formiga')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export class AntArchive {
  constructor() {
    this.files = new Map(); // antId -> file object
    this.saveQueue = new Set();
    this.flushTimer = 0;
  }

  ensureFile(identity) {
    if (this.files.has(identity.id)) return this.files.get(identity.id);
    const key = `${STORAGE_PREFIX}${slugify(identity.name)}`;
    let loadedEntries = [];
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.entries)) {
          const clean = [];
          for (const en of parsed.entries) {
            if (!clean.slice(-6).some((prev) => prev.kind === en.kind && prev.text === en.text)) {
              clean.push(en);
            }
          }
          loadedEntries = clean.slice(-MAX_ENTRIES_PER_ANT);
        }
      }
    } catch {
      // ignore storage errors on restricted browsers
    }

    const file = {
      id: identity.id,
      fileName: `${slugify(identity.name)}.json`,
      storageKey: key,
      name: identity.name,
      caste: identity.casteLabel,
      skin: identity.skin.familyName,
      archetype: identity.archetype,
      entries: loadedEntries
    };
    this.files.set(identity.id, file);
    return file;
  }

  append(ant, kind, text, worldState, location = '', withAnt = null) {
    if (!ant || !text) return;
    const file = this.ensureFile(ant.identity);
    // Deduplicate identical recent entries (prevents reload duplication across interleaved speech/thought)
    if (file.entries.slice(-6).some((e) => e.kind === kind && e.text === text)) return;

    file.entries.push({
      day: worldState ? worldState.day : 1,
      time: worldState ? worldState.getFormattedClock() : '15:12',
      kind, // 'fala' | 'pensamento' | 'decisao'
      text,
      location: location || ant.currentNodeId || '',
      withAnt: withAnt || undefined
    });
    if (file.entries.length > MAX_ENTRIES_PER_ANT) {
      file.entries.splice(0, file.entries.length - MAX_ENTRIES_PER_ANT);
    }
    this.saveQueue.add(file.id);
  }

  // Periodically flush dirty files to localStorage without stalling frames
  tick(dt) {
    if (this.saveQueue.size === 0) return;
    this.flushTimer += dt;
    if (this.flushTimer < 2.2) return;
    this.flushTimer = 0;
    this.saveQueue.forEach((id) => {
      const f = this.files.get(id);
      if (!f) return;
      try {
        localStorage.setItem(f.storageKey, JSON.stringify({
          name: f.name,
          caste: f.caste,
          skin: f.skin,
          archetype: f.archetype,
          entries: f.entries
        }));
      } catch {
        // ignore quota limits
      }
    });
    this.saveQueue.clear();
  }

  getFile(antId) {
    return this.files.get(antId) || null;
  }

  getAllFiles() {
    return Array.from(this.files.values());
  }

  findByName(query) {
    const q = String(query || '').toLowerCase();
    for (const f of this.files.values()) {
      if (q.includes(f.name.toLowerCase())) return f;
    }
    return null;
  }

  exportFile(antId) {
    const file = this.files.get(antId);
    if (!file) return;
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportAll() {
    const all = this.getAllFiles();
    const blob = new Blob([JSON.stringify({ total: all.length, files: all }, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arquivos-formigueiro.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
