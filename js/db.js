// Tiny promise wrapper around IndexedDB. Everything lives on the device.
const DB_NAME = 'lifeledger';
const VERSION = 1;
export const DATA_STORES = ['items', 'documents', 'loans', 'repairs', 'schedules', 'scheduleLogs', 'activity'];
export const ALL_STORES = [...DATA_STORES, 'meta'];

let dbPromise;
function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('This browser cannot store data offline.'));
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of ALL_STORES) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: s === 'meta' ? 'key' : 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Please close other LifeLedger tabs and reload.'));
  });
  return dbPromise;
}

const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

export async function readAll() {
  const db = await open();
  const t = db.transaction(ALL_STORES, 'readonly');
  const out = {};
  await Promise.all(ALL_STORES.map(async (s) => { out[s] = await wrap(t.objectStore(s).getAll()); }));
  return out;
}

/**
 * Run fn inside ONE IndexedDB transaction. If fn throws, the transaction is aborted
 * so nothing is half-written. Only await IndexedDB calls (via the api) inside fn.
 */
export async function tx(stores, mode, fn) {
  const db = await open();
  const t = db.transaction(stores, mode);
  const done = new Promise((res, rej) => {
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('Transaction aborted'));
  });
  done.catch(() => {});
  const api = {
    get: (s, k) => wrap(t.objectStore(s).get(k)),
    put: (s, v) => wrap(t.objectStore(s).put(v)),
    del: (s, k) => wrap(t.objectStore(s).delete(k)),
    all: (s) => wrap(t.objectStore(s).getAll()),
    clear: (s) => wrap(t.objectStore(s).clear()),
  };
  let result;
  try {
    result = await fn(api);
  } catch (e) {
    try { t.abort(); } catch { /* already finished */ }
    throw e;
  }
  await done;
  return result;
}
