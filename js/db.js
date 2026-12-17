// Lokale opslag in IndexedDB, met een geheugenkopie (S) zodat schermen direct kunnen tekenen.
const DB_NAME = 'haccp-app';
export const STORES = ['settings','equipment','tasks','jobs','records','deviations','products','stock','suppliers','files'];
export const S = { settings: null, equipment: [], tasks: [], jobs: [], records: [], deviations: [], products: [], stock: [], suppliers: [] };
let db;

export function openDb() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => { for (const s of STORES) if (!rq.result.objectStoreNames.contains(s)) rq.result.createObjectStore(s, { keyPath: 'id' }); };
    rq.onsuccess = () => { db = rq.result; res(db); };
    rq.onerror = () => rej(rq.error);
  });
}
const tx = (store, mode = 'readonly') => db.transaction(store, mode).objectStore(store);
const wrap = rq => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
export const dbAll = store => wrap(tx(store).getAll());
export const dbGet = (store, id) => wrap(tx(store).get(id));
export const dbPut = (store, obj) => wrap(tx(store, 'readwrite').put(obj));
export const dbDel = (store, id) => wrap(tx(store, 'readwrite').delete(id));
export const dbClear = store => wrap(tx(store, 'readwrite').clear());

export async function loadAll() {
  for (const s of STORES) {
    if (s === 'files') continue;
    const rows = await dbAll(s);
    if (s === 'settings') S.settings = rows.find(r => r.id === 'main') || null; else S[s] = rows;
  }
}
// Opslaan: schrijft naar IndexedDB en werkt de geheugenkopie bij.
export async function save(store, obj) {
  await dbPut(store, obj);
  if (store === 'settings') { S.settings = obj; return obj; }
  const i = S[store].findIndex(x => x.id === obj.id);
  if (i >= 0) S[store][i] = obj; else S[store].push(obj);
  return obj;
}
export async function remove(store, id) {
  await dbDel(store, id);
  S[store] = S[store].filter(x => x.id !== id);
}
export async function resetAll() {
  for (const s of STORES) await dbClear(s);
  await loadAll();
}

// Bestanden (foto's, documenten)
export async function saveFile(blob, name) {
  const id = 'f_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  await dbPut('files', { id, blob, type: blob.type, name: name || '', size: blob.size, createdAt: new Date().toISOString() });
  return id;
}
export const getFile = id => dbGet('files', id);
export const deleteFile = id => dbDel('files', id);
export const allFiles = () => dbAll('files');
