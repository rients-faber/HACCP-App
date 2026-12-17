import { S } from '../db.js';
import * as M from '../model.js';
import { h, today, addDays, fld, inp, sel, badge, callout, fmtDate, fmtDT, fmtTemp, printNode, downloadBlob, toCsv, dayKey } from '../util.js';

const F = { from: null, to: null, cart: '', eq: '', job: '', ex: false };
const inRange = at => { const d = dayKey(at); return d >= F.from && d <= F.to; };
const stLabel = { ok: 'In orde', nok: 'Niet in orde', skip: 'Overgeslagen' };

function data() {
  const ex = r => F.ex || !r.ex;
  const temps = S.records.filter(r => r.type === 'temp' && ex(r) && inRange(r.at) && (!F.cart || r.cart === F.cart) && (!F.eq || r.equipmentId === F.eq) && (!F.job || r.jobId === F.job));
  const taken = S.records.filter(r => r.type === 'taak' && ex(r) && inRange(r.at) && (!F.cart || (r.carts || []).includes(F.cart)) && (!F.eq || (S.tasks.find(t => t.id === r.taskId)?.equipmentId === F.eq)) && (!F.job || r.jobId === F.job));
  const devs = S.deviations.filter(d => ex(d) && inRange(d.at) && (!F.eq || d.equipmentId === F.eq) && (!F.job || d.jobId === F.job));
  const jobs = S.jobs.filter(j => ex(j) && !j.cancelled && inRange(j.date + 'T12:00') && (!F.cart || (j.carts || []).includes(F.cart)) && (!F.job || j.id === F.job));
  return { temps, taken, devs, jobs };
}
const tbl = (head, rows) => h('div', { class: 'tbl-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(x => h('th', {}, x)))), h('tbody', {}, rows.length ? rows.map(r => h('tr', { class: r._cls || '' }, r.cells.map(c => h('td', {}, c)))) : [h('tr', {}, h('td', { colspan: head.length, class: 'muted' }, 'Geen gegevens in deze periode.'))])));

export function render() {
  if (!F.from) { F.from = addDays(today(), -30); F.to = today(); }
  const out = h('div'); const page = h('div', { class: 'page' });
  const from = inp({ type: 'date', value: F.from }), to = inp({ type: 'date', value: F.to });
  const cart = sel([['', 'Alle karren'], ['koffie', 'Koffiekar'], ['ijs', 'IJskar'], ['hotdog', 'Hotdogkar'], ['thuis', 'Thuis']], F.cart);
  const eq = sel([['', 'Alle apparaten'], ...S.equipment.map(e => [e.id, e.name])], F.eq);
  const job = sel([['', 'Alle klussen'], ...S.jobs.slice().sort((a, b) => b.date.localeCompare(a.date)).map(j => [j.id, `${fmtDate(j.date)} ${j.name}`])], F.job);
  const ex = h('input', { type: 'checkbox', checked: F.ex });
  const apply = () => { F.from = from.value || F.from; F.to = to.value || F.to; F.cart = cart.value; F.eq = eq.value; F.job = job.value; F.ex = ex.checked; draw(); };
  [from, to, cart, eq, job, ex].forEach(x => x.onchange = apply);
  const quick = (l, d) => h('button', { class: 'btn small', onclick: () => { from.value = addDays(today(), -d); to.value = today(); apply(); } }, l);
  const draw = () => out.replaceChildren(report());
  page.append(h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Overzicht'), h('p', { class: 'muted' }, 'Inspectieoverzicht om te tonen, printen of als pdf op te slaan')),
    h('div', { class: 'head-btns' }, h('button', { class: 'btn primary', onclick: () => printNode(out) }, '🖨️ Print / pdf'))),
    h('section', { class: 'card noprint' }, h('h2', {}, 'Filter'), h('div', { class: 'two' }, fld('Van', from), fld('Tot en met', to)), h('div', { class: 'row-btns' }, quick('7 dagen', 7), quick('30 dagen', 30), quick('90 dagen', 90), quick('1 jaar', 365)),
      h('div', { class: 'two' }, fld('Kar', cart), fld('Apparaat', eq)), fld('Klus', job), h('label', { class: 'inline-cb' }, ex, ' Voorbeeldgegevens meenemen'),
      h('details', {}, h('summary', {}, 'Exporteren als CSV (Excel)'), h('div', { class: 'row-btns' }, [['temperaturen', 'Temperaturen'], ['schoonmaak', 'Schoonmaak en controles'], ['afwijkingen', 'Afwijkingen'], ['producten', 'Producten en allergenen'], ['voorraad', 'Voorraad en leveranciers']].map(([k, l]) => h('button', { class: 'btn small', onclick: () => exportCsv(k) }, '⬇ ' + l))))));
  page.append(out); draw(); return page;
}

function report() {
  const { temps, taken, devs, jobs } = data(); const s = S.settings; const pl = s.plan;
  const root = h('div', { class: 'report' });
  root.append(h('h1', { class: 'print-title' }, 'Inspectieoverzicht HACCP-registraties'), h('p', { class: 'small' }, `Periode ${fmtDate(F.from)} t/m ${fmtDate(F.to)} · opgesteld ${fmtDT(new Date().toISOString())}`, F.ex ? ' · inclusief voorbeeldgegevens' : ''));
  const miss = M.attentionItems().filter(a => ['plan', 'plan2', 'milk', 'milk2', 'hotdog', 'thermo', 'allerg'].includes(a.id));
  root.append(miss.length ? callout('warn', h('b', {}, 'Ontbrekende of onvolledige informatie: '), h('ul', { class: 'plain' }, miss.map(m => h('li', {}, m.text)))) : callout('ok', 'Alle basisgegevens (plan, melkwerkwijze, thermometers) zijn ingevuld.'));
  root.append(sec('Bedrijfsgegevens', h('p', {}, h('b', {}, s.company || '(bedrijfsnaam niet ingevuld)'), ' · verantwoordelijke: ', s.owner || '(niet ingevuld)')),
    sec('Hygiënecode / voedselveiligheidsplan', pl.name ? h('div', {}, h('p', {}, h('b', {}, pl.name), ` (${pl.type === 'hygienecode' ? 'hygiënecode' : 'eigen plan'})`), h('p', { class: 'small' }, `Versie: ${pl.version || '–'} · datum: ${pl.date ? fmtDate(pl.date) : '–'} · verantwoordelijk: ${pl.responsible || '–'} · document: ${pl.docRef || (pl.fileIds?.length ? pl.fileIds.length + ' bestand(en) in de app' : '–')}`), pl.instructions ? h('p', { class: 'pre small' }, 'Eigen werkinstructies: ' + pl.instructions) : null) : h('p', { class: 'bad-txt' }, 'Niet ingesteld.'),
      s.carts.koffie ? h('p', { class: 'small' }, 'Geopende melk: ' + ({ koel: 'gekoeld bewaard', etiket: 'ongekoeld volgens etiket', anders: 'anders: ' + s.milk.text }[s.milk.method] || 'niet ingevuld') + (s.milk.text && s.milk.method !== 'anders' ? ' – ' + s.milk.text : '')) : null));
  root.append(sec('Apparatuur en locaties', tbl(['Naam', 'Hoort bij', 'Locatie', 'Status', 'Grens'], S.equipment.filter(e => F.ex || !e.ex).map(e => ({ cells: [e.name, M.cartName(e.cart), e.location || '–', ['vriezer', 'koeling'].includes(e.kind) ? M.EQ_STATUS[e.status] : '', e.temp?.enabled ? M.limitText(M.limitsFor(e)) : '–'] })))));
  // Uitgevoerd / gemist
  const jrows = jobs.sort((a, b) => a.date.localeCompare(b.date)).map(j => { const ctx = { jobId: j.id }; let ok = 0, nok = 0, skip = 0, none = 0;
    for (const m of ['voor', 'tijdens', 'na', 'omschakel']) for (const t of M.jobTasks(j, m)) { const r = M.taskRecord(t.id, ctx); if (!r) none++; else if (r.status === 'ok') ok++; else if (r.status === 'nok') nok++; else skip++; }
    for (const e of M.jobTempEquipment(j)) { const has = M.recs().some(r => r.type === 'temp' && r.equipmentId === e.id && r.jobId === j.id); has ? ok++ : none++; }
    return { _cls: none || skip || nok ? 'rowwarn' : '', cells: [fmtDate(j.date), j.name + (j.ex ? ' (voorbeeld)' : ''), (j.carts || []).map(M.cartName).join(', '), ok, nok, skip, none, j.closedAt ? 'Afgerond' : 'Niet afgerond'] }; });
  root.append(sec('Uitgevoerde en gemiste controles per klus', tbl(['Datum', 'Klus', 'Onderdelen', 'In orde', 'Niet in orde', 'Overgeslagen', 'Niet uitgevoerd', 'Status'], jrows), h('p', { class: 'small muted' }, '“Niet uitgevoerd” = geen registratie. Dit wordt nooit als in orde geteld.')));
  const perOverdue = S.tasks.filter(t => t.moment === 'periodiek').map(t => ({ t, st: M.periodicStatus(t) })).filter(x => x.st.state === 'todo');
  const fixedEq = S.equipment.filter(e => e.temp?.freqDays > 0).map(e => ({ e, st: M.tempStatus(e) })).filter(x => x.st.state === 'todo');
  if (perOverdue.length || fixedEq.length) root.append(sec('Nu openstaande vaste controles', h('ul', { class: 'plain' }, [...perOverdue.map(x => h('li', {}, M.taskTitle(x.t) + ' – ' + x.st.label)), ...fixedEq.map(x => h('li', {}, 'Temperatuur ' + x.e.name + ' – ' + x.st.label))])));
  root.append(sec(`Temperatuurregistraties (${temps.length})`, tbl(['Datum/tijd', 'Apparaat', 'Product', 'Temp.', 'Wat gemeten', 'Grens', 'Uitkomst', 'Door', 'Thermometer', 'Notitie'], temps.sort((a, b) => a.at.localeCompare(b.at)).map(r => ({ _cls: r.status !== 'ok' ? 'rowbad' : '', cells: [fmtDT(r.at), r.equipmentName, r.productName || '', fmtTemp(r.value), M.whatLabel(r.what) + (r.whatNote ? ' (' + r.whatNote + ')' : ''), M.limitText({ max: r.limitMax, min: r.limitMin }), (r.status === 'ok' ? 'In orde' : 'AFWIJKING') + (r.voided ? ' (vervallen)' : '') + (r.revisions?.length ? ` (gecorrigeerd: was ${r.revisions[0].before?.value != null ? fmtTemp(r.revisions[0].before.value) : '?'})` : ''), r.by, r.method || '', r.note || ''] })))));
  root.append(sec(`Schoonmaak- en controleregistraties (${taken.length})`, tbl(['Datum/tijd', 'Taak', 'Uitkomst', 'Methode / middel', 'Door', 'Opmerking'], taken.sort((a, b) => a.at.localeCompare(b.at)).map(r => ({ _cls: r.status !== 'ok' ? 'rowbad' : '', cells: [fmtDT(r.at), r.title + (r.jobId ? ' [' + (S.jobs.find(j => j.id === r.jobId)?.name || 'klus') + ']' : ''), stLabel[r.status] + (r.voided ? ' (vervallen)' : '') + (r.revisions?.length ? ' (gecorrigeerd)' : ''), [r.taskType === 'desinfecteren' ? 'desinfecteren' : r.taskType === 'beide' ? 'reinigen + desinfecteren' : '', r.method, r.product && 'middel: ' + r.product, r.rinse ? 'nagespoeld' : ''].filter(Boolean).join(', '), r.by, [r.reason, r.note].filter(Boolean).join(' – ')] })))));
  root.append(sec(`Afwijkingen (${devs.length}; ${devs.filter(d => d.status === 'open').length} open)`, tbl(['Datum/tijd', 'Soort', 'Wat', 'Producten', 'Duur', 'Oorzaak', 'Maatregel', 'Status'], devs.sort((a, b) => a.at.localeCompare(b.at)).map(d => ({ _cls: d.status === 'open' ? 'rowbad' : '', cells: [fmtDT(d.at), d.type, d.what, { apart: 'apart gehouden', weg: 'weggegooid', anders: 'anders behandeld', geen: 'geen betrokken' }[d.handling] || 'niet beoordeeld', d.durationUnknown ? 'onbekend' : d.durationMin != null ? d.durationMin + ' min' : '', d.cause, d.action, d.status === 'open' ? 'OPEN' : 'Afgesloten ' + fmtDate(d.closedAt) + (d.closedNote ? ': ' + d.closedNote : '')] })))));
  root.append(sec('Producten en allergenen', tbl(['Product', 'Bevat', 'Onbekend', 'Bron', 'Gecontroleerd'], S.products.filter(p => F.ex || !p.ex).map(p => { const a = M.allergenSummary(p); return { cells: [p.name + (p.composite ? ' (samengesteld)' : ''), a.ja.map(M.allergenLabel).join(', ') || '–', a.onb.length === 14 ? 'alle 14' : a.onb.map(M.allergenLabel).join(', ') || '–', p.source || '–', p.checkedOn ? fmtDate(p.checkedOn) : 'nee'] }; }))));
  root.append(sec('Leveranciers en voorraad (herleidbaarheid)', tbl(['Leverancier', 'Product', 'Ontvangen', 'Lot', 'Datum', 'Geopend', 'In voorraad'], S.stock.filter(x => F.ex || !x.ex).sort((a, b) => (b.receivedAt || '').localeCompare(a.receivedAt || '')).map(x => ({ cells: [M.supplierName(x.supplierId) || '–', x.name || M.productName(x.productId), fmtDate(x.receivedAt), x.lot || '–', x.date ? x.dateType + ' ' + fmtDate(x.date) : '–', x.openedAt ? fmtDate(x.openedAt) : '–', x.inStock === false ? 'nee' : 'ja'] })))));
  root.append(h('p', { class: 'small muted' }, 'Dit overzicht is een eigen registratie en geeft geen garantie van wettelijke naleving. De gekozen hygiënecode en productvoorschriften zijn bepalend.'));
  return root;
}
const sec = (t, ...k) => h('section', { class: 'card rep-sec' }, h('h2', {}, t), ...k);

function exportCsv(kind) {
  const { temps, taken, devs } = data(); let head, rows;
  if (kind === 'temperaturen') { head = ['Datum', 'Tijd', 'Apparaat', 'Locatie', 'Product', 'Temperatuur °C', 'Wat gemeten', 'Toelichting', 'Grens max', 'Grens min', 'Uitkomst', 'Door', 'Thermometer', 'Notitie', 'Vervallen', 'Gecorrigeerd', 'Voorbeeld']; rows = temps.map(r => [fmtDate(r.at), new Date(r.at).toTimeString().slice(0, 5), r.equipmentName, r.location, r.productName, String(r.value).replace('.', ','), M.whatLabel(r.what), r.whatNote, r.limitMax ?? '', r.limitMin ?? '', r.status === 'ok' ? 'In orde' : 'Afwijking', r.by, r.method, r.note, r.voided ? 'ja' : '', r.revisions?.length ? 'ja' : '', r.ex ? 'ja' : '']); }
  if (kind === 'schoonmaak') { head = ['Datum', 'Tijd', 'Taak', 'Soort', 'Klus', 'Uitkomst', 'Methode', 'Middel', 'Nagespoeld', 'Door', 'Reden/opmerking', 'Vervallen', 'Gecorrigeerd', 'Voorbeeld']; rows = taken.map(r => [fmtDate(r.at), new Date(r.at).toTimeString().slice(0, 5), r.title, r.taskType, S.jobs.find(j => j.id === r.jobId)?.name || '', stLabel[r.status], r.method, r.product, r.rinse ? 'ja' : '', r.by, [r.reason, r.note].filter(Boolean).join(' – '), r.voided ? 'ja' : '', r.revisions?.length ? 'ja' : '', r.ex ? 'ja' : '']); }
  if (kind === 'afwijkingen') { head = ['Datum', 'Tijd', 'Soort', 'Wat', 'Apparaat', 'Duur (min)', 'Duur onbekend', 'Oorzaak', 'Maatregel', 'Producten', 'Toelichting producten', 'Vervolgactie', 'Door', 'Status', 'Afgesloten op', 'Afsluitnotitie']; rows = devs.map(d => [fmtDate(d.at), new Date(d.at).toTimeString().slice(0, 5), d.type, d.what, d.equipmentName, d.durationMin ?? '', d.durationUnknown ? 'ja' : '', d.cause, d.action, d.handling, d.handlingNote, d.followUp, d.by, d.status, d.closedAt ? fmtDate(d.closedAt) : '', d.closedNote || '']); }
  if (kind === 'producten') { head = ['Product', 'Merk', 'Leverancier', 'Bron', 'Gecontroleerd', 'Samengesteld', ...M.ALLERGENS.map(a => a[1])]; rows = S.products.filter(p => F.ex || !p.ex).map(p => { const e = M.effAllergens(p); return [p.name, p.brand, M.supplierName(p.supplierId), p.source, p.checkedOn, p.composite ? 'ja' : '', ...M.ALLERGENS.map(([k]) => ({ ja: 'AANWEZIG' + (e[k].detail.length ? ' (' + e[k].detail.join('/') + ')' : ''), nee: 'niet aanwezig (gecontroleerde bron)', onbekend: 'ONBEKEND' }[e[k].s]))]; }); }
  if (kind === 'voorraad') { head = ['Product', 'Merk', 'Leverancier', 'Ontvangen', 'Soort datum', 'Houdbaar tot', 'Bewaarinstructie', 'Geopend', 'Dagen na openen', 'Lot', 'In voorraad']; rows = S.stock.filter(x => F.ex || !x.ex).map(x => [x.name || M.productName(x.productId), x.brand, M.supplierName(x.supplierId), x.receivedAt, x.dateType, x.date, x.storageInstr, x.openedAt, x.afterOpenDays, x.lot, x.inStock === false ? 'nee' : 'ja']); }
  downloadBlob(new Blob([toCsv(head, rows)], { type: 'text/csv;charset=utf-8' }), `HACCP-${kind}-${F.from}_${F.to}.csv`);
}
