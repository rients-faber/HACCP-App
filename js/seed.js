// Eerste inrichting en voorbeeldgegevens.
import { S, save, remove, STORES, dbClear, loadAll } from './db.js';
import * as M from './model.js';
import { uid, dayKey, addDays } from './util.js';

export async function applySetup(a) {
  const s = M.defaultSettings();
  s.company = a.company || ''; s.owner = a.owner || ''; s.persons = []; s.owns = a.owns; s.carts = a.carts;
  s.plan = { ...s.plan, ...(a.plan || {}) }; s.milk = { method: a.milk || '', text: a.milkText || '' };
  s.lastBackupAt = null; s.setupDone = true; s.setupExample = !!a.example;
  s.lastPerson = a.owner || '';
  for (const st of STORES) if (st !== 'files') await dbClear(st);
  await loadAll();
  await save('settings', s);
  const tpl = { koffie: a.owns.koffie, ijs: a.owns.ijs, hotdog: a.owns.hotdog, thuisVriezers: a.thuisVriezers !== false, milk: a.milk, defaults: s.defaults,
    vrKar: a.vrKar, vr1: a.vr1, vr2: a.vr2, loc1: a.loc1, loc2: a.loc2, freqThuis: a.freqThuis, freqSchoon: a.freqSchoon, freqThuisSchoon: a.freqThuisSchoon };
  for (const e of M.eqTemplates(tpl)) await save('equipment', e);
  await installTasks({ freqSchoon: a.freqSchoon, freqThuisSchoon: a.freqThuisSchoon });
  const cats = { 'Koffie': 'Koffie', 'Houdbare melk': 'Melk', 'Houdbare chocolademelk': 'Chocolademelk', 'Steekijs': 'Steekijs', 'Wafels': 'Wafels', 'Broodjes': 'Broodjes', 'Hotdogs': 'Hotdogs', 'Sauzen': 'Sauzen', 'Toppings': 'Toppings' };
  for (const n of a.suppliers || []) await save('suppliers', { id: uid(), name: n, contact: '', phone: '', email: '', notes: '' });
  for (const n of a.products || []) await save('products', newProduct({ name: n, category: cats[n] || 'Overig' }));
  if (a.example) await addExamples();
}
export const TPL_VERSION = 2;
// Zet de standaardtaken neer (eigen toegevoegde taken blijven staan; eerdere registraties bewaren hun eigen kopie van de tekst).
export async function installTasks(opts = {}) {
  const s = S.settings; const owns = s.owns || { koffie: true, ijs: true, hotdog: true };
  for (const t of S.tasks.filter(t => t.id.startsWith('tk_'))) await remove('tasks', t.id);
  for (const t of M.taskTemplates(opts)) {
    if (t.equipmentId && !S.equipment.find(e => e.id === t.equipmentId)) continue;
    if (!t.carts.some(c => c === 'thuis' || c === 'algemeen' || owns[c])) continue;
    await save('tasks', t);
  }
  s.tplVersion = TPL_VERSION; await save('settings', s);
}
export function newProduct(o = {}) {
  return { id: uid(), name: '', brand: '', supplierId: '', category: 'Overig', allergens: M.emptyAllergens(), source: '', checkedOn: '', photoIds: [], crossNote: '', composite: false, components: [], forSale: true,
    tempMax: null, tempMin: null, storage: '', afterOpenDays: null, afterOpenNote: '', ex: false, ...o };
}
export async function addExamples() {
  const A = M.emptyAllergens();
  const mk = (n, cat, extra = {}) => save('products', newProduct({ name: n, category: cat, ex: true, ...extra }));
  const broodje = { ...A, gluten: { s: 'ja', detail: ['tarwe'] }, melk: { s: 'nee', detail: [] } };
  const saus = { ...A, mosterd: { s: 'ja', detail: [] }, eieren: { s: 'onbekend', detail: [] } };
  const b = await mk('VOORBEELD Broodje', 'Broodjes', { allergens: broodje, source: 'voorbeeld', checkedOn: dayKey() });
  const s = await mk('VOORBEELD Saus', 'Sauzen', { allergens: saus, source: 'voorbeeld', checkedOn: dayKey() });
  const w = await mk('VOORBEELD Hotdogworst (allergenen onbekend)', 'Hotdogs');
  await mk('VOORBEELD Hotdog met broodje en saus', 'Hotdogs', { composite: true, components: [w.id, b.id, s.id] });
  const y = addDays(dayKey(), -1), at = h => `${y}T${h}:00`;
  const job = { id: uid(), name: 'VOORBEELD Weekmarkt', location: 'Marktplein', date: y, start: '09:00', end: '16:00', notes: '', carts: ['koffie'], ex: true, closedAt: new Date(at('16:30')).toISOString(), createdAt: new Date().toISOString() };
  await save('jobs', job);
  const rec = (o) => M.newRecord({ ex: true, at: new Date(at('09:30')).toISOString(), by: 'Voorbeeld', ...o });
  const t1 = S.tasks.find(t => t.moment === 'voor' && t.carts.includes('koffie'));
  if (t1) await save('records', rec({ type: 'taak', taskId: t1.id, title: M.taskTitle(t1), kind: t1.kind, moment: 'voor', status: 'ok', jobId: job.id, carts: t1.carts }));
  const eq = S.equipment.find(e => e.temp?.enabled);
  if (eq) await save('records', rec({ type: 'temp', equipmentId: eq.id, equipmentName: eq.name, cart: eq.cart, value: eq.temp.max != null ? eq.temp.max - 3 : 60, what: eq.temp.kind, method: 'Voorbeeld', status: 'ok', limitMax: eq.temp.max, limitMin: eq.temp.min, context: 'vast', jobId: '' }));
}
export async function removeExamples() {
  for (const st of ['equipment', 'tasks', 'jobs', 'records', 'deviations', 'products', 'stock', 'suppliers']) for (const r of S[st].filter(x => x.ex)) await remove(st, r.id);
  S.settings.setupExample = false; await save('settings', S.settings);
}
