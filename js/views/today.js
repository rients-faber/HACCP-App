import { S, save } from '../db.js';
import * as M from '../model.js';
import { h, uid, today, weekday, fmtDT, fmtDate, fmtTime, toast } from '../util.js';
import { measureSheet, taskRow, tempRow, deviationSheet, refresh } from '../ui.js';
import { jobSheet, jobChecklist, finishJob, reopenJob } from './jobs.js';

const sec = (title, ...kids) => h('section', { class: 'card' }, h('h2', {}, title), ...kids);
const dm = k => k.slice(8) + '-' + k.slice(5, 7);

// Eén tik: klus voor vandaag starten met de standaardlijst
async function quickStart(cart) {
  const t = today(); const last = S.jobs.filter(j => !j.ex).sort((a, b) => b.date.localeCompare(a.date))[0];
  const job = { id: uid(), name: `${cart.name} ${dm(t)}`, location: last?.location || '', date: t, start: '', end: '', notes: '', carts: [cart.id], switch: null, createdAt: new Date().toISOString() };
  await save('jobs', job); refresh(); toast(`${cart.name} gestart – vink af wat klaar is`, 'ok');
}

export function render() {
  const t = today(), now = new Date(), s = S.settings;
  const root = h('div', { class: 'page' });
  root.append(h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Vandaag'), h('p', { class: 'muted cap' }, weekday(t) + (s.company ? ' · ' + s.company : '')))));
  if (S.records.some(r => r.ex) || S.jobs.some(j => j.ex) || S.products.some(p => p.ex)) root.append(h('div', { class: 'callout info' }, h('b', {}, 'Voorbeeldgegevens aanwezig. '), 'Deze tellen niet mee. ', h('a', { href: '#/instellingen/gegevens' }, 'Verwijderen kan bij Instellingen.')));

  // Klussen vandaag: de lijst staat direct hier
  const jobs = S.jobs.filter(j => j.date === t && !j.cancelled).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  const starters = M.CARTS.filter(c => (s.owns ? s.owns[c.id] : true) && s.carts[c.id] && !jobs.some(j => !j.ex && (j.carts || []).includes(c.id)));
  if (starters.length || !jobs.length) root.append(h('div', { class: 'quick' }, h('div', { class: 'small muted' }, 'Vandaag aan het werk? Eén tik:'),
    h('div', { class: 'quick-btns' }, starters.map(c => h('button', { class: 'btn primary big-tap', onclick: () => quickStart(c) }, `${c.icon} ${c.name} starten`)), h('button', { class: 'btn big-tap', onclick: () => jobSheet() }, '＋ Andere klus'))));
  for (const j of jobs) {
    const p = M.jobProgress(j);
    if (j.closedAt) { // afgeronde klus: ingeklapt, blijft bewaard
      root.append(h('section', { class: 'card job done' }, h('div', { class: 'job-head' }, h('div', {}, h('h2', {}, '✓ ' + j.name, j.ex ? h('span', { class: 'badge warn' }, 'VOORBEELD') : null), h('div', { class: 'small muted' }, `Afgerond om ${fmtTime(j.closedAt)} · ${p.ok} van ${p.total} in orde · bewaard`)), h('div', { class: 'head-btns' }, h('a', { class: 'btn small', href: '#/klussen/' + j.id }, 'Bekijken'), h('button', { class: 'btn small', onclick: () => reopenJob(j) }, 'Heropenen')))));
      continue;
    }
    root.append(h('section', { class: 'card job' }, h('div', { class: 'job-head' }, h('div', {}, h('h2', {}, j.name, j.ex ? h('span', { class: 'badge warn' }, 'VOORBEELD') : null), h('div', { class: 'small muted' }, `${p.ok} van ${p.total} in orde`)), h('a', { class: 'btn small', href: '#/klussen/' + j.id }, 'Details ›')), jobChecklist(j),
      h('button', { class: 'btn primary big', onclick: () => finishJob(j) }, '✓ Klus afronden')));
  }

  // Aandachtspunten, compact
  const att = M.attentionItems(); const item = a => h('a', { class: 'attn-item compact ' + a.kind, href: a.go }, h('b', {}, a.text), h('span', {}, '›'));
  const hot = att.filter(a => a.kind !== 'info'), low = att.filter(a => a.kind === 'info');
  if (att.length) root.append(h('section', { class: 'card attn' }, h('h2', {}, 'Aandacht nodig'), ...hot.map(item), low.length ? h('details', {}, h('summary', {}, `Nog ${low.length} aandachtspunt(en)`), ...low.map(item)) : null));

  // Vaste controles (los van een klus)
  const temps = S.equipment.filter(e => e.temp?.enabled && !e.ex).map(e => ({ e, st: M.tempStatus(e, now) }));
  const jobTempIds = new Set(jobs.filter(j => !j.ex).flatMap(j => M.jobTempEquipment(j).map(e => e.id)));
  const todoT = temps.filter(x => (x.st.state === 'todo' || x.st.state === 'afwijking') && !jobTempIds.has(x.e.id));
  const naT = temps.filter(x => x.st.state === 'na');
  const per = S.tasks.filter(x => x.moment === 'periodiek').map(x => ({ x, st: M.periodicStatus(x, now) }));
  const ptAll = per.filter(p => p.st.state === 'todo'), pt = ptAll.filter(p => p.st.last), pnever = ptAll.filter(p => !p.st.last), pok = per.filter(p => p.st.state === 'ok'), pna = per.filter(p => p.st.state === 'na');
  const sw = lastOpenSwitch();
  root.append(sec('Vaste controles', todoT.length || pt.length ? [todoT.map(({ e }) => tempRow(e)), pt.map(({ x, st }) => taskRow(x, null, {}, { status: st }))] : h('p', { class: 'muted' }, pnever.length ? 'Niets dringends vandaag.' : 'Alles is bij. 🎉'),
    pnever.length ? h('details', {}, h('summary', {}, `Nog nooit uitgevoerd (${pnever.length})`), pnever.map(({ x, st }) => taskRow(x, null, {}, { status: st }))) : null,
    sw ? h('a', { class: 'attn-item compact warn', href: '#/schoonmaak' }, h('b', {}, 'Omschakelschoonmaak nog niet afgerond: ' + sw.label), h('span', {}, '›')) : null,
    pok.length ? h('details', {}, h('summary', {}, `Klaar (${pok.length})`), pok.map(({ x, st }) => taskRow(x, st.last, {}))) : null,
    (naT.length || pna.length) ? h('details', {}, h('summary', {}, `Niet van toepassing (${naT.length + pna.length})`), naT.map(({ e, st }) => h('div', { class: 'line' }, h('span', {}, e.name), h('span', { class: 'small muted' }, st.label))), pna.map(({ x, st }) => h('div', { class: 'line' }, h('span', {}, M.taskTitle(x)), h('span', { class: 'small muted' }, st.label)))) : null));

  const od = M.openDeviations().filter(d => !d.ex);
  if (od.length) root.append(sec('Openstaande afwijkingen', od.map(d => h('a', { class: 'attn-item compact bad', href: '#', onclick: e => { e.preventDefault(); deviationSheet(d.id); } }, h('span', { class: 'grow' }, h('b', {}, d.type), h('span', { class: 'small' }, ` ${fmtDT(d.at)} · ${d.what}`)), h('span', {}, '›')))));
  const next = S.jobs.filter(j => j.date > t && !j.cancelled).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')))[0];
  if (next) root.append(h('p', { class: 'small muted' }, 'Eerstvolgende klus: ', h('a', { href: '#/klussen/' + next.id }, `${next.name} – ${fmtDate(next.date)}${next.start ? ' ' + next.start : ''}`)));
  root.append(h('div', { class: 'row-btns' }, h('button', { class: 'btn small', onclick: () => jobSheet() }, '＋ Andere klus'), h('button', { class: 'btn small', onclick: () => measureSheet() }, '🌡️ Andere meting'), h('button', { class: 'btn small', onclick: () => deviationSheet() }, '⚠️ Afwijking melden')));
  root.append(h('p', { class: 'small muted foot' }, 'Een controle die je niet aanvinkt telt nooit als “in orde”. Deze app geeft geen wettelijke goedkeuring; volg je hygiënecode of voedselveiligheidsplan.'));
  return root;
}

function lastOpenSwitch() {
  const sw = S.records.filter(r => r.type === 'switch' && !r.ex && !r.voided).sort((a, b) => b.at.localeCompare(a.at))[0];
  if (!sw) return null;
  const tasks = S.tasks.filter(t => t.enabled && t.moment === 'omschakel');
  const open = tasks.filter(t => { const r = M.taskRecord(t.id, { switchId: sw.id }); return !r || r.status !== 'ok'; });
  return open.length ? { label: `${sw.from === 'ijs' ? 'IJs → hotdogs' : 'Hotdogs → ijs'}, ${open.length} van ${tasks.length} open` } : null;
}
