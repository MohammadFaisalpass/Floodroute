const DB = 'floodroute-public-cache';
const STORE = 'recent-report-snapshots';

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveRecentReports(key, payload) {
  if (!('indexedDB' in window)) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ key, payload, savedAt: new Date().toISOString() });
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  if (rows.length > 10) {
    const old = rows.sort((a, b) => a.savedAt.localeCompare(b.savedAt)).slice(0, rows.length - 10);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      for (const row of old) tx.objectStore(STORE).delete(row.key);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
  }
  db.close();
}

export async function readRecentReports(key) {
  if (!('indexedDB' in window)) return null;
  const db = await openDb();
  const row = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  if (!row) return null;
  return {
    ...row.payload,
    stale: true,
    cached_at: row.savedAt,
    data_warning: 'OFFLINE: these are cached community reports from an earlier sync, not live conditions. Route planning is unavailable offline.',
  };
}
