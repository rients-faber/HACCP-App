// Vaste gegevens, sjablonen en rekenregels (geen schermcode).
import { S, save } from './db.js';
import { uid, today, dayKey, daysBetween, addDays } from './util.js';

export const CARTS = [
  { id: 'koffie', name: 'Koffiekar', icon: '☕' },
  { id: 'ijs', name: 'IJskar', icon: '🍦' },
  { id: 'hotdog', name: 'Hotdogkar', icon: '🌭' },
];
export const CART_NAMES = { koffie: 'Koffiekar', ijs: 'IJskar', hotdog: 'Hotdogkar', thuis: 'Thuis', algemeen: 'Algemeen' };
export const cartName = id => CART_NAMES[id] || id;
export const EQ_KINDS = [['vriezer', 'Vriezer'], ['koeling', 'Koeling / koelbox'], ['gamel', 'Gamel / warmhouden'], ['rollen', 'Hotdogmachine (rollen)'], ['machine', 'Machine'], ['kar', 'Kar'], ['hulpmiddel', 'Hulpmiddel'], ['overig', 'Overig']];
export const EQ_STATUS = { actief: 'In gebruik met producten', leeg_uit: 'Leeg en uitgeschakeld', buiten_gebruik: 'Tijdelijk buiten gebruik' };
export const MEASURE_WHAT = [['product', 'Temperatuur van het product'], ['kern', 'Kerntemperatuur van het product'], ['ruimte', 'Temperatuur van de ruimte (vriezer/koeling)'], ['water', 'Watertemperatuur'], ['anders', 'Anders (met toelichting)']];
export const whatLabel = k => (MEASURE_WHAT.find(m => m[0] === k) || [0, k])[1];

export const ALLERGENS = [
  ['gluten', 'Gluten', 'glutenbevattende granen'], ['schaaldieren', 'Schaaldieren'], ['eieren', 'Eieren'], ['vis', 'Vis'], ['pinda', "Pinda's"],
  ['soja', 'Soja'], ['melk', 'Melk (incl. lactose)'], ['noten', 'Noten'], ['selderij', 'Selderij'], ['mosterd', 'Mosterd'],
  ['sesam', 'Sesamzaad'], ['sulfiet', 'Sulfiet (>10 mg/kg)'], ['lupine', 'Lupine'], ['weekdieren', 'Weekdieren'],
];
export const GLUTEN_TYPES = ['tarwe', 'rogge', 'gerst', 'haver', 'spelt', 'kamut'];
export const NUT_TYPES = ['amandel', 'hazelnoot', 'walnoot', 'cashew', 'pecannoot', 'paranoot', 'pistache', 'macadamia', 'queenslandnoot'];
export const PRODUCT_CATS = ['Koffie', 'Melk', 'Chocolademelk', 'Steekijs', 'Wafels', 'Broodjes', 'Hotdogs', 'Sauzen', 'Toppings', 'Overig'];
export const DEV_TYPES = ['Vriezer te warm', 'Product te warm of onvoldoende warmgehouden', 'Storing aan een apparaat', 'Verpakking beschadigd', 'Houdbaarheid verstreken', 'Schoonmaak niet uitgevoerd', 'Ongedierte of vervuiling gezien', 'Onbekende allergeneninformatie', 'Ander probleem'];

export const DEFAULT_SIGN = 'Heeft u een voedselallergie of intolerantie? Vraag ons naar de allergenen in onze producten.';
export const SAFETY_TEXT = 'Geen garantie dat dit product veilig is. Is de veiligheid onduidelijk: houd het product apart, verkoop het niet en volg je voedselveiligheidsplan (of vraag advies aan de NVWA / je brancheorganisatie).';

export function defaultSettings() {
  return {
    id: 'main', setupDone: false, company: '', owner: '', persons: [], thermometers: [], lastPerson: '', lastThermo: '',
    carts: { koffie: true, ijs: false, hotdog: true },
    plan: { type: '', name: '', version: '', date: '', responsible: '', docRef: '', instructions: '', fileIds: [] },
    milk: { method: '', text: '' },
    hotdog: { opwarmen: '', warmhouden: '', afbakken: '', bron: '' },
    defaults: { freezerMax: -18, chilledMax: 7, hotMin: 60 },
    sign: DEFAULT_SIGN, backupDays: 14, lastBackupAt: null, sourcesChecked: '', expirySoonDays: 3, createdAt: new Date().toISOString(),
  };
}

// ---------- Sjablonen voor apparatuur en taken ----------
export const TEMP_NONE = { enabled: false, kind: 'ruimte', max: null, min: null, freqDays: 0, onJob: false, jobIntervalMin: 0 };
export function eqTemplates(a) {
  const d = (a.defaults || defaultSettings().defaults);
  const t = (o) => ({ ...TEMP_NONE, enabled: true, ...o });
  const list = [];
  const eq = (id, name, cart, kind, extra = {}) => list.push({ id, name, cart, kind, status: 'actief', location: '', temp: null, note: '', ...extra });
  if (a.koffie) {
    eq('eq_kar_koffie', 'Koffiekar', 'koffie', 'kar'); eq('eq_koffiemachine', 'Koffiemachine (met stoompijpje/melkschuim)', 'koffie', 'machine');
    eq('eq_molen1', 'Koffiemolen 1', 'koffie', 'machine'); eq('eq_molen2', 'Koffiemolen 2', 'koffie', 'machine');
    eq('eq_melkkannen', 'Melkkannetjes en kleine hulpmiddelen', 'koffie', 'hulpmiddel');
    if (a.milk === 'koel') eq('eq_koelbox_melk', 'Koeling / koelbox geopende melk', 'koffie', 'koeling', { temp: t({ kind: 'ruimte', max: d.chilledMax, onJob: true }) });
  }
  if (a.ijs || a.hotdog) eq('eq_kar_multi', 'Multifunctionele kar (ijs/hotdogs)', a.ijs ? 'ijs' : 'hotdog', 'kar');
  if (a.ijs) {
    eq('eq_vriezer_kar', 'Vriezer in de ijskar', 'ijs', 'vriezer', { status: a.vrKar || 'actief', temp: t({ kind: 'ruimte', max: d.freezerMax, onJob: true }) });
    eq('eq_ijsbuis', 'IJsbuizen', 'ijs', 'hulpmiddel'); eq('eq_ijsschep', 'Steekijsschepje', 'ijs', 'hulpmiddel');
  }
  if (a.ijs || a.thuisVriezers) {
    eq('eq_vriezer_thuis1', 'Vriezer thuis 1', 'thuis', 'vriezer', { status: a.vr1 || 'actief', location: a.loc1 || '', temp: t({ kind: 'ruimte', max: d.freezerMax, freqDays: a.freqThuis ?? 7 }) });
    eq('eq_vriezer_thuis2', 'Vriezer thuis 2', 'thuis', 'vriezer', { status: a.vr2 || 'actief', location: a.loc2 || '', temp: t({ kind: 'ruimte', max: d.freezerMax, freqDays: a.freqThuis ?? 7 }) });
  }
  if (a.hotdog) {
    eq('eq_gamel', 'Gamel met pan (hotdogs warmhouden)', 'hotdog', 'gamel', { temp: t({ kind: 'kern', min: d.hotMin, onJob: true, jobIntervalMin: 120 }) });
    eq('eq_rollen', 'Hotdogmachine met verwarmde rollen', 'hotdog', 'rollen', { temp: { ...TEMP_NONE, kind: 'kern', min: d.hotMin, onJob: false }, note: 'Alleen meten als dit in jouw plan staat (korte afbaktijd). Zet dan "Temperatuurcontrole" aan.' });
    eq('eq_tang', 'Tang en andere hulpmiddelen', 'hotdog', 'hulpmiddel');
  }
  return list;
}

const ALLC = ['koffie', 'ijs', 'hotdog'];
export function taskTemplates(a = {}) {
  const T = [];
  let n = 0;
  const t = (title, kind, moment, carts, extra = {}) => T.push({ id: 'tk_' + (extra.key || ++n), title, kind, moment, carts, type: kind === 'controle' ? 'controle' : 'reinigen', method: '', product: '', rinse: false, freqDays: 0, equipmentId: '', enabled: true, note: '', ...extra });
  // Vooraf
  t('Kar en werkbladen zijn schoon', 'controle', 'voor', ALLC);
  t('Binnenkant van de gebruikte kar is schoon', 'controle', 'voor', ALLC);
  t('Apparaten en hulpmiddelen zijn schoon (koffiemachine, molens, melkkannetjes)', 'controle', 'voor', ['koffie']);
  t('IJsbuis en steekijsschepje zijn schoon', 'controle', 'voor', ['ijs']);
  t('Gamel, pan, tang en hotdogmachine zijn schoon', 'controle', 'voor', ['hotdog']);
  t('Producten zijn beschermd tegen vuil en besmetting', 'controle', 'voor', ALLC);
  t('Voorzieningen om handen te wassen aanwezig (schoon water)', 'controle', 'voor', ALLC);
  t('Zeep en papieren handdoekjes aanwezig', 'controle', 'voor', ALLC);
  t('Thermometer beschikbaar en geschikt', 'controle', 'voor', ALLC);
  t('Allergeneninformatie en bordje bij de kar beschikbaar', 'controle', 'voor', ALLC);
  t('Koel- of vriesvoorzieningen aanwezig en in orde', 'controle', 'voor', ['koffie', 'ijs']);
  t('Vervoer van gekoelde of ingevroren producten geregeld', 'controle', 'voor', ['koffie', 'ijs']);
  t('Productinstructies beschikbaar', 'controle', 'voor', ALLC);
  // Tijdens
  t('Werkblad en materialen schoonhouden', 'controle', 'tijdens', ALLC);
  t('Handhygiëne: handen wassen waar nodig', 'controle', 'tijdens', ALLC);
  t('Geopende melk en chocolademelk bewaard volgens het etiket', 'controle', 'tijdens', ['koffie']);
  t('Hotdogs bereid en warmgehouden volgens mijn plan', 'controle', 'tijdens', ['hotdog']);
  // Na afloop
  t('Werkbladen reinigen', 'schoonmaak', 'na', ALLC);
  t('Gebruikte hulpmiddelen reinigen (melkkannetjes e.d.)', 'schoonmaak', 'na', ['koffie']);
  t('Koffiemachine en melkschuimvoorziening reinigen (werkinstructie en fabrikant)', 'schoonmaak', 'na', ['koffie']);
  t('Na iedere ijsklus: ijsbuis en steekijsschepje in de afwasmachine reinigen', 'schoonmaak', 'na', ['ijs'], { method: 'In de afwasmachine', key: 'ijs_afwas' });
  t('Gamel, pan, deksel, tang en hotdogmachine met rollen reinigen', 'schoonmaak', 'na', ['hotdog']);
  t('Binnenkant van de gebruikte kar controleren en zo nodig reinigen', 'schoonmaak', 'na', ALLC);
  t('Overgebleven producten beoordelen en bewaren volgens voorschrift en plan', 'controle', 'na', ALLC);
  // Omschakelen
  t('Omschakelschoonmaak: binnenkant van de multifunctionele kar grondig reinigen', 'schoonmaak', 'omschakel', ['ijs', 'hotdog'], { key: 'om1' });
  t('Omschakelschoonmaak: werkblad en gedeelde materialen grondig reinigen', 'schoonmaak', 'omschakel', ['ijs', 'hotdog'], { key: 'om2' });
  t('Omschakelschoonmaak: resten van het vorige product weg (ijs/hotdogs/sauzen)', 'controle', 'omschakel', ['ijs', 'hotdog'], { key: 'om3' });
  // Periodiek
  const fr = a.freqSchoon ?? 7;
  t('Koffiemolen 1 reinigen', 'schoonmaak', 'periodiek', ['koffie'], { freqDays: fr, equipmentId: 'eq_molen1' });
  t('Koffiemolen 2 reinigen', 'schoonmaak', 'periodiek', ['koffie'], { freqDays: fr, equipmentId: 'eq_molen2' });
  t('Opbergruimte voor bekers reinigen', 'schoonmaak', 'periodiek', ['koffie'], { freqDays: 14 });
  t('Water- en afvalvoorzieningen reinigen', 'schoonmaak', 'periodiek', ['koffie'], { freqDays: 7 });
  t('Binnenkant vriezer in de ijskar reinigen', 'schoonmaak', 'periodiek', ['ijs'], { freqDays: 30, equipmentId: 'eq_vriezer_kar' });
  t('Deksel, handgrepen en rubbers van de vriezer in de kar reinigen', 'schoonmaak', 'periodiek', ['ijs'], { freqDays: 30, equipmentId: 'eq_vriezer_kar' });
  t('Overige ijsmaterialen reinigen', 'schoonmaak', 'periodiek', ['ijs'], { freqDays: 30 });
  const ft = a.freqThuisSchoon ?? 90;
  for (const [i, id] of [[1, 'eq_vriezer_thuis1'], [2, 'eq_vriezer_thuis2']]) {
    t(`Binnenkant {apparaat} reinigen`, 'schoonmaak', 'periodiek', ['thuis'], { freqDays: ft, equipmentId: id });
    t(`Deksel of deur en rubbers van {apparaat} reinigen`, 'schoonmaak', 'periodiek', ['thuis'], { freqDays: ft, equipmentId: id });
  }
  t('Omgeving van de vriezers thuis reinigen', 'schoonmaak', 'periodiek', ['thuis'], { freqDays: 30 });
  return T;
}
export const MOMENTS = { voor: 'Vooraf', tijdens: 'Tijdens', na: 'Na afloop', omschakel: 'Omschakelen ijs ⇄ hotdogs', periodiek: 'Periodiek' };
export function taskTitle(t) {
  const eq = t.equipmentId && S.equipment.find(e => e.id === t.equipmentId);
  return t.title.replace('{apparaat}', eq ? eq.name : 'vriezer');
}

// ---------- Hulpjes ----------
export const cartActive = c => c === 'thuis' || c === 'algemeen' ? true : !!S.settings.carts[c];
export const taskActive = t => t.enabled && (t.carts.some(c => cartActive(c)) || t.carts.length === 0);
export const real = arr => arr.filter(r => !r.ex);
export const recs = () => S.records.filter(r => !r.voided);
export const realRecs = () => real(recs());
export const eqName = id => (S.equipment.find(e => e.id === id) || {}).name || '(verwijderd apparaat)';
export const productName = id => (S.products.find(p => p.id === id) || {}).name || '(verwijderd product)';
export const supplierName = id => (S.suppliers.find(p => p.id === id) || {}).name || '';
export const personList = () => { const s = S.settings; return [...new Set([s.owner, ...(s.persons || [])].filter(Boolean))]; };
export const jobsOn = day => S.jobs.filter(j => j.date === day && !j.cancelled);
export const jobCarts = j => j.carts || [];
export const isRealJob = j => !j.ex;
export const lastOf = (list, key = 'at') => list.reduce((a, b) => (!a || b[key] > a[key] ? b : a), null);
export const openDeviations = () => S.deviations.filter(d => d.status === 'open');

// Taken die voor een klus gelden
export function jobTasks(job, moment) {
  return S.tasks.filter(t => t.enabled && t.moment === moment && t.carts.some(c => (job.carts || []).includes(c)) &&
    (moment !== 'omschakel' || ((job.carts || []).includes('ijs') && (job.carts || []).includes('hotdog'))));
}
export function taskRecord(taskId, ctx) {
  // laatste registratie van een taak in een context (klus / omschakeling) of zonder context
  const m = recs().filter(r => r.type === 'taak' && r.taskId === taskId && (ctx.jobId ? r.jobId === ctx.jobId : ctx.switchId ? r.switchId === ctx.switchId : true));
  return lastOf(m);
}
export function jobProgress(job) {
  const moments = ['voor', 'tijdens', 'na', 'omschakel'];
  let total = 0, ok = 0, open = 0;
  for (const m of moments) for (const t of jobTasks(job, m)) { total++; const r = taskRecord(t.id, { jobId: job.id }); if (r && r.status === 'ok') ok++; else if (!r) open++; }
  const temps = jobTempEquipment(job);
  for (const e of temps) { total++; if (tempStatus(e).state === 'ok') ok++; else if (tempStatus(e).state === 'todo' || tempStatus(e).state === 'afwijking') open++; }
  return { total, ok, open };
}
export function jobTempEquipment(job) {
  return S.equipment.filter(e => e.temp?.enabled && e.temp.onJob && (job.carts || []).includes(e.cart) && e.status === 'actief');
}

// ---------- Temperatuur ----------
export function limitsFor(eq, product) {
  let max = eq?.temp?.max ?? null, min = eq?.temp?.min ?? null;
  if (product) {
    if (product.tempMax != null) max = max == null ? product.tempMax : Math.min(max, product.tempMax);
    if (product.tempMin != null) min = min == null ? product.tempMin : Math.max(min, product.tempMin);
  }
  return { max, min };
}
export const evalTemp = (v, { max, min }) => (max != null && v > max) || (min != null && v < min) ? 'afwijking' : 'ok';
export function limitText(l) { const f = n => String(n).replace('.', ','); return [l.max != null ? `max ${f(l.max)} °C` : '', l.min != null ? `min ${f(l.min)} °C` : ''].filter(Boolean).join(', ') || 'geen grens ingesteld'; }
export const tempRecs = (eqId) => recs().filter(r => r.type === 'temp' && (!eqId || r.equipmentId === eqId));

export function tempStatus(eq, now = new Date()) {
  const T = eq.temp;
  if (!T?.enabled) return { state: 'none' };
  if (eq.status === 'leeg_uit') return { state: 'na', label: 'Niet van toepassing: leeg en uitgeschakeld' };
  if (eq.status === 'buiten_gebruik') return { state: 'na', label: 'Niet van toepassing: tijdelijk buiten gebruik' };
  const mine = real(tempRecs(eq.id));
  const last = lastOf(mine);
  const openDev = S.deviations.find(d => d.status === 'open' && d.equipmentId === eq.id && !d.ex);
  if (openDev) return { state: 'afwijking', last, label: 'Afwijking openstaand', dev: openDev };
  const reasons = [];
  if (eq.restartedAt && (!last || last.at < eq.restartedAt)) reasons.push('Meten na weer in gebruik nemen');
  if (T.freqDays > 0) {
    if (!last) reasons.push('Nog nooit gemeten');
    else if (daysBetween(last.at, now) >= T.freqDays) reasons.push(daysBetween(last.at, now) === 0 ? 'Meten' : `Laatst gemeten ${daysBetween(last.at, now)} dagen geleden`);
  }
  if (T.onJob) {
    for (const j of jobsOn(dayKey(now)).filter(j => !j.ex && !j.closedAt && (j.carts || []).includes(eq.cart))) {
      const inJob = lastOf(mine.filter(r => r.jobId === j.id));
      if (!inJob) reasons.push(`Meten tijdens klus “${j.name}”`);
      else if (T.jobIntervalMin > 0 && (now - new Date(inJob.at)) / 60000 >= T.jobIntervalMin) reasons.push(`Opnieuw meten tijdens “${j.name}” (laatste meting ${Math.round((now - new Date(inJob.at)) / 60000)} min geleden)`);
    }
  }
  if (reasons.length) return { state: 'todo', last, label: reasons[0], reasons };
  return { state: 'ok', last, label: last ? 'In orde' : 'Geen meting nodig' };
}
export function tempMissingFor(eq, now = new Date()) { return tempStatus(eq, now); }

// ---------- Periodieke taken ----------
export function periodicStatus(t, now = new Date()) {
  const eq = t.equipmentId && S.equipment.find(e => e.id === t.equipmentId);
  if (!t.enabled) return { state: 'na', label: 'Uitgeschakeld' };
  if (t.carts.length && !t.carts.some(cartActive)) return { state: 'na', label: 'Niet van toepassing: kar nu niet in gebruik' };
  const mine = real(recs().filter(r => r.type === 'taak' && r.taskId === t.id));
  const last = lastOf(mine);
  const lastOk = lastOf(mine.filter(r => r.status === 'ok'));
  if (lastOk && daysBetween(lastOk.at, now) < t.freqDays && !(last && last.status === 'nok' && last.at > lastOk.at)) {
    return { state: 'ok', last: lastOk, label: 'In orde', next: addDays(dayKey(lastOk.at), t.freqDays) };
  }
  let label = lastOk ? `Laatst ${daysBetween(lastOk.at, now)} dagen geleden (elke ${t.freqDays} dagen)` : 'Nog niet uitgevoerd';
  if (last && last.status === 'skip' && (!lastOk || last.at > lastOk.at)) label = 'Overgeslagen op ' + dayKey(last.at).split('-').reverse().join('-') + ' – nog te doen';
  if (last && last.status === 'nok' && (!lastOk || last.at > lastOk.at)) label = 'Niet in orde bevonden – opnieuw doen';
  return { state: 'todo', last, label };
}

// ---------- Allergenen ----------
export const emptyAllergens = () => Object.fromEntries(ALLERGENS.map(a => [a[0], { s: 'onbekend', detail: [] }]));
// Een "niet aanwezig" telt alleen met een bron én controledatum. Anders blijft het onbekend.
export function ownAllergen(p, k) {
  const a = p.allergens?.[k] || { s: 'onbekend', detail: [] };
  if (a.s === 'nee' && !(p.source && p.checkedOn)) return { s: 'onbekend', detail: [], note: 'bron of datum ontbreekt' };
  return a;
}
export function effAllergens(p, seen = new Set()) {
  const out = {}; seen = new Set(seen); seen.add(p.id);
  const parts = (p.components || []).map(id => S.products.find(x => x.id === id)).filter(x => x && !seen.has(x.id));
  const missingParts = (p.components || []).filter(id => !S.products.find(x => x.id === id)).length;
  const sub = parts.map(c => ({ c, eff: effAllergens(c, seen) }));
  for (const [k] of ALLERGENS) {
    const own = p.composite ? { s: 'nee', detail: [] } : ownAllergen(p, k);
    let s = own.s; const from = []; let detail = [...(own.detail || [])];
    if (p.composite) {
      const mine = p.allergens?.[k];
      if (mine?.s === 'ja') { s = 'ja'; detail = [...(mine.detail || [])]; from.push(p.name); }
    }
    for (const { c, eff } of sub) {
      const e = eff[k];
      if (e.s === 'ja') { s = 'ja'; from.push(c.name); detail.push(...(e.detail || [])); }
      else if (e.s === 'onbekend' && s !== 'ja') { s = 'onbekend'; from.push(c.name + ' (onbekend)'); }
    }
    if (p.composite && (missingParts || !parts.length) && s !== 'ja') s = 'onbekend';
    if (p.composite && !p.source && !p.checkedOn && s === 'nee') s = 'nee';
    out[k] = { s, detail: [...new Set(detail)], from };
  }
  return out;
}
export const allergenLabel = k => (ALLERGENS.find(a => a[0] === k) || [0, k])[1];
export function allergenSummary(p) {
  const e = effAllergens(p);
  const ja = [], onb = [], nee = [];
  for (const [k] of ALLERGENS) (e[k].s === 'ja' ? ja : e[k].s === 'onbekend' ? onb : nee).push(k);
  return { e, ja, onb, nee };
}

// ---------- Voorraad ----------
export function stockState(s, now = new Date()) {
  const t = today(); const out = [];
  if (s.dateType && s.dateType !== 'geen' && s.date) {
    const d = daysBetween(t, s.date);
    if (d < 0) out.push({ kind: s.dateType === 'TGT' ? 'bad' : 'warn', text: s.dateType === 'TGT' ? `TGT verstreken (${-d} d) – NIET gebruiken of verkopen` : `THT verstreken (${-d} d) – kwaliteit, beoordeel volgens plan` });
    else if (d <= (S.settings.expirySoonDays ?? 3)) out.push({ kind: 'warn', text: `${s.dateType} over ${d} d` });
  }
  if (s.openedAt && s.afterOpenDays > 0) {
    const end = addDays(dayKey(s.openedAt), Number(s.afterOpenDays)); const d = daysBetween(t, end);
    if (d < 0) out.push({ kind: 'bad', text: `Na openen verlopen op ${end.split('-').reverse().join('-')}` });
    else if (d <= (S.settings.expirySoonDays ?? 3)) out.push({ kind: 'warn', text: `Na openen houdbaar t/m ${end.split('-').reverse().join('-')}` });
  }
  if (s.openedAt && !(s.afterOpenDays > 0)) out.push({ kind: 'warn', text: 'Geopend, houdbaarheid na openen niet ingevuld' });
  return out;
}
export const activeStock = () => S.stock.filter(s => s.inStock !== false);

// ---------- Aandachtspunten ----------
export function attentionItems() {
  const s = S.settings, items = [];
  if (!s.plan.type || !s.plan.name) items.push({ id: 'plan', kind: 'warn', text: 'Nog geen hygiënecode of voedselveiligheidsplan ingesteld', hint: 'Kies een passende, goedgekeurde hygiënecode of maak een eigen plan en pas dat toe.', go: '#/instellingen/plan' });
  else if (!s.plan.version || !s.plan.responsible) items.push({ id: 'plan2', kind: 'info', text: 'Hygiënecode/plan is onvolledig vastgelegd (versie of verantwoordelijke ontbreekt)', go: '#/instellingen/plan' });
  if (s.carts.koffie && !s.milk.method) items.push({ id: 'milk', kind: 'warn', text: 'Werkwijze voor geopende melk en chocolademelk is nog niet ingevuld', hint: 'Hoe bewaar je geopende producten tijdens een klus? Volg het etiket.', go: '#/instellingen/melk' });
  if (s.carts.koffie && s.milk.method === 'koel' && !S.equipment.some(e => e.temp?.enabled && e.kind === 'koeling' && e.status === 'actief')) items.push({ id: 'milk2', kind: 'warn', text: 'Geopende melk gekoeld bewaard, maar er is geen koeling met temperatuurcontrole ingesteld', go: '#/apparatuur' });
  if (s.carts.hotdog && !(s.hotdog.opwarmen && s.hotdog.warmhouden)) items.push({ id: 'hotdog', kind: 'info', text: 'Productvoorschrift voor opwarmen/warmhouden van hotdogs nog niet vastgelegd', go: '#/instellingen/hotdog' });
  if (!(s.thermometers || []).length) items.push({ id: 'thermo', kind: 'info', text: 'Nog geen thermometer vastgelegd (naam of nummer)', go: '#/instellingen/thermo' });
  const unk = S.products.filter(p => !p.ex && p.forSale !== false && allergenSummary(p).onb.length);
  if (unk.length) items.push({ id: 'allerg', kind: 'info', text: `${unk.length} product(en) met onbekende allergeneninformatie`, hint: 'Onbekend is niet hetzelfde als “geen allergenen”.', go: '#/producten' });
  const exp = activeStock().filter(x => !x.ex && stockState(x).length);
  if (exp.length) items.push({ id: 'stock', kind: exp.some(x => stockState(x).some(z => z.kind === 'bad')) ? 'bad' : 'warn', text: `${exp.length} voorraadregel(s) bijna of over datum`, go: '#/producten/voorraad' });
  const od = openDeviations().filter(d => !d.ex);
  if (od.length) items.push({ id: 'dev', kind: 'bad', text: `${od.length} afwijking(en) openstaand`, go: '#/afwijkingen' });
  const bd = s.lastBackupAt ? daysBetween(s.lastBackupAt, new Date()) : null;
  const hasData = S.records.length || S.products.length;
  if (hasData && (bd == null || bd >= s.backupDays)) items.push({ id: 'backup', kind: 'info', text: bd == null ? 'Er is nog nooit een back-up gemaakt' : `Laatste back-up is ${bd} dagen geleden`, go: '#/instellingen/backup' });
  return items;
}
export function jobSwitchMissing(job) {
  const c = job.carts || [];
  return c.includes('ijs') && c.includes('hotdog') && !(job.switch && job.switch.how && job.switch.at);
}
export function newRecord(o) { return { id: uid(), at: new Date().toISOString(), createdAt: new Date().toISOString(), revisions: [], ...o }; }
export async function correctRecord(r, changes, reason, by) {
  const before = {}; for (const k of Object.keys(changes)) before[k] = r[k];
  r.revisions = [...(r.revisions || []), { at: new Date().toISOString(), reason, by: by || '', before }];
  Object.assign(r, changes);
  await save(r.type === 'dev' ? 'deviations' : 'records', r);
}
