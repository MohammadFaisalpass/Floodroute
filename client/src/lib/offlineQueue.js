import { submitReport } from './api.js';

const DB_NAME = 'floodroute-offline';
const STORE = 'report-drafts';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'idempotencyKey' });
        store.createIndex('status', 'status', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function enqueueReportDraft({ fields, photo = null, idempotencyKey = crypto.randomUUID() }) {
  const db = await openDb();
  const draft = { idempotencyKey, fields, photo, status: 'pending', createdAt: new Date().toISOString(), lastError: null, reportId: null };
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(draft);
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
  db.close();
  return draft;
}

export async function listReportDrafts() {
  const db = await openDb();
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

async function updateDraft(key, patch) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.get(key);
    request.onsuccess = () => { if (request.result) store.put({ ...request.result, ...patch }); };
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function syncQueuedReports(accessToken) {
  if (!navigator.onLine || !accessToken) return { synced: 0, pending: 0, failed: 0 };
  let synced = 0;
  const drafts = await listReportDrafts();
  for (const draft of drafts.filter((item) => item.status === 'pending')) {
    try {
      const { status, body } = await submitReport({ accessToken, fields: draft.fields, photo: draft.photo, idempotencyKey: draft.idempotencyKey });
      if (status === 200 || status === 201) {
        await updateDraft(draft.idempotencyKey, { status: 'synced', reportId: body.report?.id ?? null, lastError: null, syncedAt: new Date().toISOString() });
        synced += 1;
      } else if (status === 409) {
        await updateDraft(draft.idempotencyKey, { status: 'failed', lastError: 'Possible duplicate report. Review and submit manually.' });
      } else if (status === 401 || status === 429 || status >= 500) {
        if (status !== 401) await updateDraft(draft.idempotencyKey, { lastError: body.message || 'Temporary server error.' });
        break;
      } else {
        await updateDraft(draft.idempotencyKey, { status: 'failed', lastError: body.message || `Submission failed (${status}).` });
      }
    } catch (error) {
      await updateDraft(draft.idempotencyKey, { lastError: error.message || 'Network unavailable.' });
      break;
    }
  }
  const remaining = await listReportDrafts();
  return { synced, pending: remaining.filter((x) => x.status === 'pending').length, failed: remaining.filter((x) => x.status === 'failed').length };
}