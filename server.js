// Live 24/7 Formigueiro server (Express 5 + Server-Sent Events + Firestore Enterprise + Firebase Auth verification).
// Keeps the single shared colony alive continuously across visits and persists state, events,
// per-ant archive files, and signed-in observer interventions to Firestore via Admin SDK.

import express from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { SharedColonyEngine } from './server/simEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const adminApp = initializeApp({ projectId: firebaseConfig.projectId });
const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
db.settings({ ignoreUndefinedProperties: true, preferRest: true });
const adminAuth = getAuth(adminApp);

const STATE_REF = db.collection('colony_state').doc('main');
const EVENTS_REF = db.collection('colony_events').doc('recent');
const ARCHIVES_COL = db.collection('colony_archives');
const ACTIONS_COL = db.collection('observer_actions');

const engine = new SharedColonyEngine();
const clients = new Set();
let readyPromise = null;
let isReady = false;
let persisting = false;

async function persistToFirestore(forceAll = false) {
  if (persisting || (!isReady && !forceAll)) return;
  persisting = true;
  try {
    const writes = [];
    if (forceAll || engine.stateDirty) {
      writes.push(STATE_REF.set(engine.serializeStateDoc()));
      engine.stateDirty = false;
    }
    if (forceAll || engine.eventsDirty) {
      writes.push(EVENTS_REF.set({
        items: engine.chronicle.slice(0, 18),
        updatedAt: new Date().toISOString()
      }));
      engine.eventsDirty = false;
    }
    const dirtyFiles = forceAll ? engine.archive.getAllFiles() : engine.archive.consumeDirtyFiles();
    if (forceAll) engine.archive.dirtyIds.clear();
    for (const f of dirtyFiles) {
      writes.push(ARCHIVES_COL.doc(f.docId).set({
        id: f.id,
        fileName: f.fileName,
        name: f.name,
        caste: f.caste,
        skin: f.skin,
        archetype: f.archetype,
        entries: f.entries,
        updatedAt: new Date().toISOString()
      }));
    }
    if (writes.length > 0) await Promise.all(writes);
  } catch (err) {
    console.error('Persist error:', err?.message || err);
  } finally {
    persisting = false;
  }
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    })
  ]);
}

async function initEngine() {
  const t0 = Date.now();
  try {
    console.log('Loading colony from Firestore...');
    const [stateSnap, eventsSnap, archSnap] = await withTimeout(
      Promise.all([STATE_REF.get(), EVENTS_REF.get(), ARCHIVES_COL.get()]),
      12000,
      'Firestore load'
    );
    const stateDoc = stateSnap.exists ? stateSnap.data() : null;
    const eventsDoc = eventsSnap.exists ? eventsSnap.data() : null;
    const archDocs = archSnap.docs.map((d) => d.data());
    const hydrated = engine.hydrateFromDocs(stateDoc, eventsDoc, archDocs);
    const caught = engine.catchUpTo(Date.now());
    isReady = true;
    console.log(`Colony initialized (hydrated=${hydrated}, ants=${engine.ants.length}, catchup=${caught.toFixed(1)}s, ms=${Date.now() - t0})`);
    if (!hydrated || caught > 1) {
      persistToFirestore(!hydrated).catch(() => {});
    }
  } catch (err) {
    console.error('Firestore load failed:', err?.message || err);
    readyPromise = null;
    throw err;
  }
}

function ensureReady() {
  if (!readyPromise) readyPromise = initEngine();
  return readyPromise;
}

function broadcast(forceMeta = false) {
  if (clients.size === 0) return;
  const metaSig = engine.getMetaSig();
  let leanPayload = null;
  let fullPayload = null;

  clients.forEach((res) => {
    try {
      const needsMeta = forceMeta || res._lastMetaSig !== metaSig;
      if (needsMeta) {
        if (!fullPayload) {
          fullPayload = `data: ${JSON.stringify(engine.buildLiveSnapshot(clients.size, { includeMeta: true, includeArchives: false }))}\n\n`;
        }
        res.write(fullPayload);
        res._lastMetaSig = metaSig;
      } else {
        if (!leanPayload) {
          leanPayload = `data: ${JSON.stringify(engine.buildLiveSnapshot(clients.size, { includeMeta: false, includeArchives: false }))}\n\n`;
        }
        res.write(leanPayload);
      }
    } catch {
      clients.delete(res);
    }
  });
}

// Continuous 1x live simulation loop (runs 24/7 while active and catches up cleanly after any idle pause)
let lastLoopMs = Date.now();
let broadcastAccum = 0;
let flushAccum = 0;
setInterval(() => {
  if (!isReady) return;
  const now = Date.now();
  const dt = Math.max(0, Math.min(0.5, (now - lastLoopMs) / 1000));
  lastLoopMs = now;
  if (dt <= 0) return;
  engine.step(dt);
  engine.lastTickMs = now;
  broadcastAccum += dt;
  flushAccum += dt;
  if (broadcastAccum >= 0.25) {
    broadcastAccum = 0;
    broadcast(false);
  }
  if (flushAccum >= 8) {
    flushAccum = 0;
    persistToFirestore(false);
  }
}, 100);

// Require verified Firebase Auth ID token for mutating shared colony interventions
async function requireVerifiedUser(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Autenticação necessária para intervir na colônia compartilhada.' });
  }
  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Token ausente.' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    if (decoded.email_verified !== true || decoded.firebase?.sign_in_provider !== 'google.com') {
      return res.status(403).json({ error: 'Use uma conta Google verificada para intervir na colônia.' });
    }
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Sessão inválida ou expirada. Entre com Google novamente.' });
  }
}

const app = express();
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  if (!readyPromise) ensureReady().catch(() => {});
  res.json({
    ok: true,
    ready: isReady,
    alive: true,
    day: engine.worldState.day,
    clock: engine.worldState.getFormattedClock(),
    activeAnts: engine.ants.length,
    preparedAnts: engine.preparedPool.length,
    viewers: clients.size,
    lastTickMs: engine.lastTickMs
  });
});

app.get('/api/state', async (_req, res) => {
  try {
    await ensureReady();
    const caught = engine.catchUpTo(Date.now());
    if (caught > 2) persistToFirestore(false).catch(() => {});
    res.setHeader('Cache-Control', 'no-store');
    res.json(engine.buildLiveSnapshot(clients.size, true));
  } catch (err) {
    res.status(503).json({ error: 'Falha ao carregar estado da colônia.' });
  }
});

app.get('/api/stream', async (req, res) => {
  try {
    await ensureReady();
    const caught = engine.catchUpTo(Date.now());
    if (caught > 2) persistToFirestore(false);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    clients.add(res);
    const initial = engine.buildLiveSnapshot(clients.size, { includeMeta: true, includeArchives: true });
    res._lastMetaSig = initial.metaSig;
    res.write(`data: ${JSON.stringify(initial)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        clients.delete(res);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      clients.delete(res);
    });
  } catch {
    res.status(500).end();
  }
});

app.get('/api/archives', async (req, res) => {
  try {
    await ensureReady();
    const files = engine.archive.getAllFiles();
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', 'attachment; filename="arquivos-formigueiro.json"');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ total: files.length, files });
  } catch {
    res.status(500).json({ error: 'Falha ao ler arquivos.' });
  }
});

app.get('/api/archive/:antId', async (req, res) => {
  try {
    await ensureReady();
    const file = engine.archive.getFile(req.params.antId);
    if (!file) return res.status(404).json({ error: 'Arquivo não encontrado.' });
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json(file);
  } catch {
    return res.status(500).json({ error: 'Falha ao ler arquivo.' });
  }
});

app.post('/api/action', requireVerifiedUser, async (req, res) => {
  try {
    await ensureReady();
    engine.catchUpTo(Date.now());
    const { type, event, identityId, qty, caste, chamber } = req.body || {};
    let message = '';

    if (type === 'world_event') {
      const result = engine.applyWorldEvent(String(event || ''));
      if (!result) return res.status(400).json({ error: 'Evento inválido.' });
      message = result;
    } else if (type === 'awaken_ant') {
      const rec = engine.goddess.chooseContextualRoleAndChamber(engine.worldState, engine.predator, engine.ants);
      const ant = engine.awakenAnt(identityId ? String(identityId) : null, rec.chamber, true, rec.reason);
      if (!ant) return res.status(409).json({ error: 'Formiga não encontrada na reserva.' });
      message = `${ant.name} inserida em ${rec.chamber}.`;
    } else if (type === 'goddess_insert') {
      const out = engine.applyGoddessInsert(qty, caste, chamber);
      message = out.message;
    } else {
      return res.status(400).json({ error: 'Ação desconhecida.' });
    }

    await ACTIONS_COL.add({
      uid: req.user.uid,
      email: req.user.email || '',
      actionType: type,
      summary: message.slice(0, 240),
      createdAt: new Date().toISOString()
    });
    await persistToFirestore(false);
    broadcast(false);

    return res.json({
      ok: true,
      message,
      snapshot: engine.buildLiveSnapshot(clients.size, false)
    });
  } catch (err) {
    console.error('Action error:', err?.message || err);
    return res.status(500).json({ error: 'Erro ao aplicar intervenção.' });
  }
});

const distDir = path.join(__dirname, 'dist');
const gzipCache = new Map();
function sendStaticWithGzip(req, res, filePath, contentType, cacheControl) {
  let entry = gzipCache.get(filePath);
  if (!entry) {
    try {
      const raw = fs.readFileSync(filePath);
      const gz = zlib.gzipSync(raw, { level: 6 });
      entry = { raw, gz };
      gzipCache.set(filePath, entry);
    } catch {
      return false;
    }
  }
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vary', 'Accept-Encoding');
  if (String(req.headers['accept-encoding'] || '').includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.end(entry.gz);
  } else {
    res.end(entry.raw);
  }
  return true;
}

app.use('/assets', (req, res, next) => {
  const safeName = path.basename(req.path || '');
  if (!safeName || safeName !== (req.path || '').replace(/^\/+/, '')) return next();
  const filePath = path.join(distDir, 'assets', safeName);
  const ext = path.extname(safeName).toLowerCase();
  const mime = ext === '.js' ? 'application/javascript; charset=utf-8'
    : ext === '.css' ? 'text/css; charset=utf-8'
      : null;
  if (mime && sendStaticWithGzip(req, res, filePath, mime, 'public, max-age=31536000, immutable')) {
    return undefined;
  }
  return next();
});
app.use(express.static(distDir, { index: false, maxAge: '1h' }));
app.get('/{*splat}', (req, res) => {
  const indexPath = path.join(distDir, 'index.html');
  if (!sendStaticWithGzip(req, res, indexPath, 'text/html; charset=utf-8', 'no-store, no-cache, must-revalidate')) {
    res.sendFile(indexPath);
  }
});

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`Formigueiro server listening at http://localhost:${PORT}`);
  ensureReady().catch((err) => {
    console.error('Initial bootstrap pending:', err?.message || err);
  });
});
