import { S, save, remove } from '../db.js';
import * as M from '../model.js';
import { h, uid, today, fld, inp, sel, badge, callout, openSheet, confirmDlg, toast, fmtDate, fmtDT, fmtTime, weekday, toLocalInput, fromLocalInput } from '../util.js';
import { taskRow, tempRow, bulkOk, refresh, measureSheet, deviationSheet } from '../ui.js';

const owned = () => M.CARTS.filter(c => S.settings.owns ? S.settings.owns[c.id] : true);

export function render(parts) {
  if (parts[0]) return detail(parts[0]);
  const t = today();
  const all = S.jobs.slice().sort((a, b) => (b.date + (b.start || '')).localeCompare(a.date + (a.start || '')));
  const up = all.filter(j => j.date >= t && !j.closedAt).reverse(), past = all.filter(j => !(j.date >= t && !j.closedAt));
  const row = j => h('a', { class: 'jobcard', href: '#/klussen/' + j.id }, h('div', {}, h('b', {}, j.name), h('div', { class: 'small' }, `${weekday(j.date)} ${j.start || ''}${j.end ? '–' + j.end : ''}`, j.location ? ' · ' + j.location : ''),
    h('div', {}, (j.carts || []).map(c => badge(M.cartName(c), 'muted')), j.ex ? badge('VOORBEELD', 'warn') : null, j.closedAt ? badge('Afgerond', 'ok') : j.cancelled ? badge('Geannuleerd', 'muted') : null)), h('span', {}, '›'));
  return h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Klussen'), h('p', { class: 'muted' }, 'Markten, evenementen en andere verkoopdagen')), h('button', { class: 'btn primary', onclick: () => jobSheet() }, '+ Nieuwe klus')),
    h('section', { class: 'card' }, h('h2', {}, 'Gepland'), up.length ? up.map(row) : h('p', { class: 'muted' }, 'Geen geplande klussen.')),
    h('section', { class: 'card' }, h('h2', {}, 'Eerdere klussen'), past.length ? past.slice(0, 30).map(row) : h('p', { class: 'muted' }, 'Nog geen eerdere klussen.')));
}

export function jobSheet(job) {
  openSheet(job ? 'Klus aanpassen' : 'Nieuwe klus', close => {
    const j = job || { name: '', location: '', date: today(), start: '', end: '', notes: '', carts: [], switch: null };
    const name = inp({ value: j.name, placeholder: 'Bijv. Kerstmarkt' }), loc = inp({ value: j.location, placeholder: 'Locatie' });
    const date = inp({ type: 'date', value: j.date }), start = inp({ type: 'time', value: j.start }), end = inp({ type: 'time', value: j.end });
    const notes = h('textarea', { rows: 2 }, j.notes);
    const carts = new Set(j.carts || []); const warn = h('div'); const swBox = h('div');
    const sw = j.switch || { from: 'ijs', to: 'hotdog', at: '', how: '' };
    const swDir = sel([['ijs', 'IJs → hotdogs'], ['hotdog', 'Hotdogs → ijs']], sw.from), swAt = inp({ type: 'time', value: sw.at }), swHow = h('textarea', { rows: 2, placeholder: 'Hoe en wanneer schakel je om? Wat maak je schoon? (bijv. om 13:00 kar leeg, grondig schoon, daarna hotdogs)' }, sw.how);
    const upd = () => {
      const both = carts.has('ijs') && carts.has('hotdog');
      warn.replaceChildren(both ? callout('warn', h('b', {}, 'Let op: '), 'IJskar en hotdogkar gebruiken dezelfde multifunctionele kar. Schakel alleen om na een grondige schoonmaak; dit gaat niet automatisch zonder schoonmaak.') : '');
      swBox.replaceChildren(both ? h('div', { class: 'card inner' }, h('h3', {}, 'Omschakeling vastleggen'), fld('Richting', swDir), fld('Tijdstip omschakeling', swAt), fld('Hoe verloopt de omschakeling?', swHow)) : '');
    };
    const cartBtns = h('div', { class: 'cart-pick' }, owned().map(c => { const b = h('button', { type: 'button', class: 'cart-btn' + (carts.has(c.id) ? ' on' : ''), onclick: () => { carts.has(c.id) ? carts.delete(c.id) : carts.add(c.id); b.classList.toggle('on'); upd(); } }, h('span', { class: 'ic' }, c.icon), c.name); return b; }));
    upd(); const err = h('div', { class: 'err' });
    return h('div', { class: 'form' }, fld('Naam', name), fld('Locatie', loc), fld('Datum', date), h('div', { class: 'two' }, fld('Begintijd', start), fld('Eindtijd', end)),
      h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Wat gebruik je?'), cartBtns), warn, swBox, fld('Notities', notes), err,
      h('div', { class: 'row-btns sticky' }, h('button', { class: 'btn primary big', onclick: async () => {
        if (!name.value.trim()) { err.textContent = 'Geef de klus een naam.'; return; }
        if (!date.value) { err.textContent = 'Kies een datum.'; return; }
        if (!carts.size) { err.textContent = 'Kies minstens één onderdeel (koffie, ijs of hotdogs).'; return; }
        if (start.value && end.value && end.value < start.value) { err.textContent = 'De eindtijd ligt vóór de begintijd.'; return; }
        const both = carts.has('ijs') && carts.has('hotdog');
        const obj = { ...j, id: j.id || uid(), name: name.value.trim(), location: loc.value.trim(), date: date.value, start: start.value, end: end.value, notes: notes.value.trim(), carts: [...carts], switch: both ? { from: swDir.value, to: swDir.value === 'ijs' ? 'hotdog' : 'ijs', at: swAt.value, how: swHow.value.trim() } : null, createdAt: j.createdAt || new Date().toISOString() };
        await save('jobs', obj); close(); refresh(); if (!job) location.hash = '#/klussen/' + obj.id;
      } }, job ? 'Opslaan' : 'Klus aanmaken')));
  });
}

function detail(id) {
  const j = S.jobs.find(x => x.id === id);
  if (!j) return h('div', { class: 'page' }, h('p', {}, 'Klus niet gevonden. '), h('a', { href: '#/klussen' }, '‹ Terug'));
  const ctx = { jobId: j.id, ex: j.ex };
  const p = M.jobProgress(j);
  const page = h('div', { class: 'page' },
    h('a', { href: '#/klussen', class: 'back' }, '‹ Klussen'),
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, j.name), h('p', { class: 'muted' }, `${weekday(j.date)} ${j.start || ''}${j.end ? '–' + j.end : ''}${j.location ? ' · ' + j.location : ''}`), h('div', {}, (j.carts || []).map(c => badge(M.cartName(c), 'muted')), j.ex ? badge('VOORBEELD', 'warn') : null, j.closedAt ? badge('Afgerond ' + fmtDT(j.closedAt), 'ok') : null)),
      h('div', { class: 'head-btns' }, h('button', { class: 'btn small', onclick: () => jobSheet(j) }, 'Wijzig'), h('button', { class: 'btn small', onclick: () => deviationSheet(null, { jobId: j.id }) }, '⚠️ Afwijking'))),
    j.notes ? h('p', { class: 'pre' }, j.notes) : null,
    h('div', { class: 'progbar' }, h('div', { style: `width:${p.total ? Math.round(p.ok / p.total * 100) : 0}%` }), h('span', {}, `${p.ok} van ${p.total} in orde`)));
  const c = j.carts || [];
  if (c.includes('ijs') && c.includes('hotdog')) {
    page.append(callout(M.jobSwitchMissing(j) ? 'bad' : 'warn', h('b', {}, 'Omschakeling ijs ⇄ hotdogs. '), j.switch && j.switch.how ? `${j.switch.from === 'ijs' ? 'IJs → hotdogs' : 'Hotdogs → ijs'} om ${j.switch.at || '?'}: ${j.switch.how}` : 'Nog niet vastgelegd hoe en wanneer je omschakelt. ', h('button', { class: 'btn small', onclick: () => jobSheet(j) }, 'Vastleggen')));
  }
  if (c.includes('hotdog')) page.append(hotdogInfo());
  if (c.includes('koffie') && !S.settings.milk.method) page.append(callout('warn', h('b', {}, 'Geopende melk: '), 'je hebt nog niet ingevuld hoe je geopende melk bewaart. ', h('a', { href: '#/instellingen/melk' }, 'Invullen')));
  if (c.includes('koffie') && S.settings.milk.method === 'etiket') page.append(callout('info', 'Geopende melk/chocolademelk bewaar je ongekoeld volgens het etiket. Controleer dat het etiket dat toestaat; anders moet het gekoeld.'));
  page.append(jobChecklist(j));
  // Meetresultaten in deze klus
  const mt = M.recs().filter(r => r.type === 'temp' && r.jobId === j.id).sort((a, b) => a.at.localeCompare(b.at));
  if (mt.length) page.append(h('section', { class: 'card' }, h('h2', {}, 'Metingen in deze klus'), mt.map(r => h('div', { class: 'line' }, h('span', {}, `${fmtTime(r.at)} ${r.equipmentName}`), h('span', {}, `${M.fmtTemp ? '' : ''}${String(r.value).replace('.', ',')} °C `, badge(r.status === 'ok' ? 'in orde' : 'afwijking', r.status === 'ok' ? 'ok' : 'bad'))))));
  // Afronden
  const left = openItems(j); const od = S.deviations.filter(d => d.jobId === j.id && d.status === 'open');
  page.append(h('section', { class: 'card' },
    j.closedAt ? h('div', {}, h('p', {}, 'Deze klus is afgerond en bewaard. Je vindt hem terug bij Klussen › Eerdere klussen en in het Overzicht.'), h('button', { class: 'btn small', onclick: () => reopenJob(j) }, 'Heropenen')) :
      h('div', {}, left.length ? callout('warn', h('b', {}, `${left.length} punt(en) nog niet afgevinkt. `), 'Bij afronden blijven ze als “niet uitgevoerd” staan; ze tellen nooit als in orde.') : null,
        od.length ? callout('bad', `${od.length} afwijking(en) bij deze klus staan nog open.`) : null,
        h('button', { class: 'btn primary big', onclick: () => finishJob(j) }, '✓ Klus afronden')),
    h('div', { class: 'row-btns' }, h('button', { class: 'btn small danger', onclick: async () => { if (await confirmDlg('Deze klus verwijderen? Gemaakte registraties blijven bewaard (zonder klus). Liever annuleren?', { ok: 'Verwijderen', danger: true })) { await remove('jobs', j.id); location.hash = '#/klussen'; } } }, 'Verwijderen'), !j.closedAt ? h('button', { class: 'btn small', onclick: async () => { j.cancelled = !j.cancelled; await save('jobs', j); refresh(); } }, j.cancelled ? 'Annulering ongedaan maken' : 'Klus annuleren') : null)));
  return page;
}

// Punten van een klus die nog niet zijn afgevinkt (voor de waarschuwing bij afronden)
export function openItems(j) {
  const ctx = { jobId: j.id }; const left = [];
  for (const m of phasesOf(j).map(x => x[0])) for (const t of M.jobTasks(j, m)) { if (!M.taskRecord(t.id, ctx)) left.push(M.taskTitle(t)); }
  for (const e of M.jobTempEquipment(j)) if (!M.recs().some(r => r.type === 'temp' && r.equipmentId === e.id && r.jobId === j.id)) left.push('Temperatuur: ' + e.name);
  return left;
}
// Klus afronden: alles blijft bewaard; niet-afgevinkte punten blijven "niet uitgevoerd"
export async function finishJob(j) {
  const left = openItems(j); const od = S.deviations.filter(d => d.jobId === j.id && d.status === 'open');
  const msg = (left.length ? 'Nog niet afgevinkt:\n• ' + left.slice(0, 8).join('\n• ') + (left.length > 8 ? `\n… en ${left.length - 8} meer` : '') + '\nDeze blijven als “niet uitgevoerd” staan.\n\n' : '') + (od.length ? `${od.length} afwijking(en) bij deze klus staan nog open en blijven open tot je ze afsluit.\n\n` : '') + 'De klus en alle registraties worden bewaard.';
  if (!(await confirmDlg(msg, { ok: left.length ? 'Toch afronden' : 'Ja, afronden', title: 'Klus afronden?' }))) return;
  j.closedAt = new Date().toISOString(); await save('jobs', j); refresh(); toast('Klus afgerond en bewaard', 'ok');
}
export async function reopenJob(j) { delete j.closedAt; await save('jobs', j); refresh(); }
const phasesOf = j => { const c = j.carts || []; const ph = [['voor', 'Vooraf'], ['tijdens', 'Tijdens'], ['na', 'Na afloop']]; if (c.includes('ijs') && c.includes('hotdog')) ph.splice(2, 0, ['omschakel', 'Omschakelen']); return ph; };
// De checklist van een klus: één lijst, één tik per regel. Wordt ook op het scherm Vandaag getoond.
export function jobChecklist(j) {
  const ctx = { jobId: j.id, ex: j.ex }; const box = h('div', { class: 'checklist' });
  for (const [m, label] of phasesOf(j)) {
    const tasks = M.jobTasks(j, m); const temps = m === 'tijdens' ? M.jobTempEquipment(j) : [];
    if (!tasks.length && !temps.length) continue;
    const openAll = tasks.filter(t => !M.taskRecord(t.id, ctx));
    box.append(h('div', { class: 'phase-head' }, h('h3', {}, label), openAll.length > 1 ? h('button', { class: 'btn small', onclick: () => bulkOk(openAll, ctx) }, `✓ Alles (${openAll.length})`) : null));
    for (const e of temps) box.append(tempRow(e, { jobId: j.id, context: 'klus' }));
    for (const t of tasks) box.append(taskRow(t, M.taskRecord(t.id, ctx), ctx));
  }
  box.append(h('div', { class: 'row-btns' }, h('button', { class: 'btn small', onclick: () => measureSheet({ jobId: j.id, context: 'klus' }) }, '🌡️ Andere meting'), h('button', { class: 'btn small', onclick: () => deviationSheet(null, { jobId: j.id }) }, '⚠️ Afwijking melden')));
  return box;
}

function hotdogInfo() {
  const hd = S.settings.hotdog;
  return h('details', { class: 'callout info' }, h('summary', {}, '🌭 Hotdogs: wat geldt er? (aanraden: lees dit even)'),
    h('p', {}, 'De watertemperatuur of de stand van de apparatuur is niet automatisch de kerntemperatuur van de worst.'),
    h('ul', { class: 'plain' }, h('li', {}, h('b', {}, 'Opwarmen: '), hd.opwarmen || h('i', {}, 'nog niet vastgelegd (Instellingen › Hotdogs)')), h('li', {}, h('b', {}, 'Warmhouden (klaar om te serveren): '), hd.warmhouden || h('i', {}, 'nog niet vastgelegd')), h('li', {}, h('b', {}, 'Kort afbakken op de rollen: '), hd.afbakken || h('i', {}, 'nog niet vastgelegd'))),
    h('p', { class: 'small' }, 'Volg het productvoorschrift en je hygiënecode. De startgrens van 60 °C voor warmhouden is een algemeen uitgangspunt, geen vervanging daarvan.'));
}
