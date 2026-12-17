// Back-up maken en terugzetten (inclusief foto's en documenten).
import { S, STORES, dbAll, dbPut, dbClear, allFiles, loadAll, save } from './db.js';
import { downloadBlob, dayKey } from './util.js';

const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const dataUrlToBlob = async u => (await fetch(u)).blob();

export async function makeBackup() {
  const data = {};
  for (const s of STORES) if (s !== 'files') data[s] = await dbAll(s);
  const files = [];
  for (const f of await allFiles()) files.push({ id: f.id, type: f.type, name: f.name, createdAt: f.createdAt, data: await blobToDataUrl(f.blob) });
  const obj = { app: 'haccp-logboek', formatVersion: 1, createdAt: new Date().toISOString(), data, files };
  return new Blob([JSON.stringify(obj)], { type: 'application/json' });
}
export const backupName = () => `HACCP-backup-${dayKey()}.json`;
async function markBackup() { S.settings.lastBackupAt = new Date().toISOString(); await save('settings', S.settings); }
export async function downloadBackup() { const b = await makeBackup(); downloadBlob(b, backupName()); await markBackup(); return b.size; }
export async function shareBackup() {
  const b = await makeBackup(); const f = new File([b], backupName(), { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'HACCP back-up' }); await markBackup(); return true; }
  return false;
}
export async function parseBackup(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { throw new Error('Dit bestand kan niet worden gelezen. Kies een back-upbestand van deze app (.json).'); }
  if (obj.app !== 'haccp-logboek' || !obj.data) throw new Error('Dit is geen back-up van het HACCP-logboek.');
  if (obj.formatVersion > 1) throw new Error('Deze back-up komt van een nieuwere versie van de app. Werk de app eerst bij.');
  return obj;
}
export function summarize(obj) {
  const d = obj.data; const n = k => (d[k] || []).length;
  return { createdAt: obj.createdAt, counts: [['Klussen', n('jobs')], ['Registraties (temperatuur, schoonmaak)', n('records')], ['Afwijkingen', n('deviations')], ['Producten', n('products')], ['Voorraadregels', n('stock')], ['Leveranciers', n('suppliers')], ['Apparaten', n('equipment')], ['Taken', n('tasks')], ["Foto's en documenten", (obj.files || []).length]] };
}
export async function restore(obj, mode) {
  const mergeStores = STORES.filter(s => s !== 'files');
  let added = 0, kept = 0;
  if (mode === 'vervang') {
    for (const s of STORES) await dbClear(s);
    for (const s of mergeStores) for (const row of obj.data[s] || []) await dbPut(s, row);
    for (const f of obj.files || []) await dbPut('files', { id: f.id, blob: await dataUrlToBlob(f.data), type: f.type, name: f.name, createdAt: f.createdAt, size: 0 });
  } else {
    for (const s of mergeStores) {
      const have = new Set((await dbAll(s)).map(r => r.id));
      for (const row of obj.data[s] || []) { if (s === 'settings') continue; if (have.has(row.id)) kept++; else { await dbPut(s, row); added++; } }
    }
    const haveF = new Set((await allFiles()).map(f => f.id));
    for (const f of obj.files || []) if (!haveF.has(f.id)) await dbPut('files', { id: f.id, blob: await dataUrlToBlob(f.data), type: f.type, name: f.name, createdAt: f.createdAt, size: 0 });
  }
  await loadAll();
  return { added, kept };
}
