import { S } from '../db.js';
import * as M from '../model.js';
import { h, today, weekday, fmtDT, fmtDate, fmtTemp, badge, tempInput, parseNum, plural } from '../util.js';
import { measureSheet, taskRow, quickOk, statusBadge } from '../ui.js';
import { jobSheet } from './jobs.js';
import { deviationSheet } from '../ui.js';

const sec = (title, ...kids) => h('section', { class: 'card' }, h('h2', {}, title), ...kids);

export function render() {
  const t = today(), now = new Date();
  const s = S.settings;
  const root = h('div', { class: 'page' });
  root.append(h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Vandaag'), h('p', { class: 'muted cap' }, weekday(t) + (s.company ? ' · ' + s.company : ''))),
    h('div', { class: 'head-btns' }, h('button', { class: 'btn primary', onclick: () => jobSheet() }, '+ Nieuwe klus'), h('button', { class: 'btn', onclick: () => measureSheet() }, '🌡️ Meten'))));
  if (S.records.some(r => r.ex) || S.jobs.some(j => j.ex) || S.products.some(p => p.ex)) root.append(h('div', { class: 'callout info' }, h('b', {}, 'Voorbeeldgegevens aanwezig. '), 'Deze tellen niet mee als echte controles. ', h('a', { href: '#/instellingen/gegevens' }, 'Verwijderen kan bij Instellingen.')));

  // Aandachtspunten
  const att = M.attentionItems();
  if (att.length) root.append(h('section', { class: 'card attn' }, h('h2', {}, 'Aandacht nodig'), ...att.map(a => h('a', { class: 'attn-item ' + a.kind, href: a.go }, h('div', {}, h('b', {}, a.text), a.hint ? h('div', { class: 'small' }, a.hint) : null), h('span', {}, '›')))));

  // Klussen vandaag
  const jobs = S.jobs.filter(j => j.date === t && !j.cancelled).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  const next = S.jobs.filter(j => j.date > t && !j.cancelled).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')))[0];
  root.append(sec('Klussen vandaag',
    jobs.length ? jobs.map(j => jobCard(j)) : h('p', { class: 'muted' }, 'Geen klus vandaag gepland.'),
    next ? h('p', { class: 'small muted' }, 'Eerstvolgende klus: ', h('a', { href: '#/klussen/' + next.id }, `${next.name} – ${fmtDate(next.date)}${next.start ? ' ' + next.start : ''}`)) : null));

  // Temperatuur
  const temps = S.equipment.filter(e => e.temp?.enabled && !e.ex).map(e => ({ e, st: M.tempStatus(e, now) }));
  const todo = temps.filter(x => x.st.state === 'todo' || x.st.state === 'afwijking');
  const okT = temps.filter(x => x.st.state === 'ok'), naT = temps.filter(x => x.st.state === 'na');
  root.append(sec('Temperatuur meten',
    todo.length ? todo.map(({ e, st }) => quickTemp(e, st)) : h('p', { class: 'muted' }, temps.length ? 'Niets meer te meten op dit moment.' : 'Geen apparaten met temperatuurcontrole.'),
    okT.length ? h('details', {}, h('summary', {}, `In orde (${okT.length})`), okT.map(({ e, st }) => h('div', { class: 'line' }, h('span', {}, e.name), h('span', { class: 'small' }, st.last ? `${fmtTemp(st.last.value)} · ${fmtDT(st.last.at)}` : '')))) : null,
    naT.length ? h('details', {}, h('summary', {}, `Niet van toepassing (${naT.length})`), naT.map(({ e, st }) => h('div', { class: 'line' }, h('span', {}, e.name), h('span', { class: 'small muted' }, st.label)))) : null));

  // Schoonmaak / periodieke taken
  const per = S.tasks.filter(x => x.moment === 'periodiek').map(x => ({ x, st: M.periodicStatus(x, now) }));
  const pt = per.filter(p => p.st.state === 'todo');
  const sw = lastOpenSwitch();
  root.append(sec('Schoonmaak en controles',
    pt.length ? pt.map(({ x, st }) => taskRow(x, null, {}, { status: st })) : h('p', { class: 'muted' }, 'Geen periodieke schoonmaak te doen.'),
    sw ? h('a', { class: 'attn-item warn', href: '#/schoonmaak' }, h('div', {}, h('b', {}, 'Omschakelschoonmaak nog niet afgerond'), h('div', { class: 'small' }, sw.label)), h('span', {}, '›')) : null,
    per.filter(p => p.st.state === 'ok').length ? h('details', {}, h('summary', {}, `In orde (${per.filter(p => p.st.state === 'ok').length})`), per.filter(p => p.st.state === 'ok').map(({ x, st }) => h('div', { class: 'line' }, h('span', {}, M.taskTitle(x)), h('span', { class: 'small' }, `${fmtDT(st.last.at)} · volgende ${fmtDate(st.next)}`)))) : null,
    per.filter(p => p.st.state === 'na').length ? h('details', {}, h('summary', {}, `Niet van toepassing (${per.filter(p => p.st.state === 'na').length})`), per.filter(p => p.st.state === 'na').map(({ x, st }) => h('div', { class: 'line' }, h('span', {}, M.taskTitle(x)), h('span', { class: 'small muted' }, st.label)))) : null));

  // Afwijkingen
  const od = M.openDeviations().filter(d => !d.ex);
  root.append(sec('Openstaande afwijkingen', od.length ? od.map(d => h('a', { class: 'attn-item bad', href: '#', onclick: e => { e.preventDefault(); deviationSheet(d.id); } }, h('div', {}, h('b', {}, d.type), h('div', { class: 'small' }, `${fmtDT(d.at)} · ${d.what}`)), h('span', {}, '›'))) : h('p', { class: 'muted' }, 'Geen openstaande afwijkingen.'),
    h('button', { class: 'btn small', onclick: () => deviationSheet() }, '+ Afwijking melden')));

  // Voorraad
  const st = M.activeStock().filter(x => !x.ex && M.stockState(x).length);
  if (st.length) root.append(sec('Voorraad: aandacht', st.map(x => h('a', { class: 'attn-item ' + (M.stockState(x).some(z => z.kind === 'bad') ? 'bad' : 'warn'), href: '#/producten/voorraad' }, h('div', {}, h('b', {}, x.name || M.productName(x.productId)), h('div', { class: 'small' }, M.stockState(x).map(z => z.text).join(' · '))), h('span', {}, '›')))));
  root.append(h('p', { class: 'small muted foot' }, 'Een controle die niet is uitgevoerd telt nooit als “in orde”. Deze app geeft geen wettelijke goedkeuring; volg je hygiënecode of voedselveiligheidsplan.'));
  return root;
}

function lastOpenSwitch() {
  const sw = S.records.filter(r => r.type === 'switch' && !r.ex && !r.voided).sort((a, b) => b.at.localeCompare(a.at))[0];
  if (!sw) return null;
  const tasks = S.tasks.filter(t => t.enabled && t.moment === 'omschakel');
  const open = tasks.filter(t => { const r = M.taskRecord(t.id, { switchId: sw.id }); return !r || r.status !== 'ok'; });
  return open.length ? { label: `${sw.from === 'ijs' ? 'IJs → hotdogs' : 'Hotdogs → ijs'}: ${open.length} van ${tasks.length} punten open` } : null;
}

function jobCard(j) {
  const p = M.jobProgress(j);
  return h('a', { class: 'jobcard', href: '#/klussen/' + j.id },
    h('div', {}, h('b', {}, j.name), h('div', { class: 'small' }, `${j.start || ''}${j.end ? '–' + j.end : ''} · ${j.location || ''}`), h('div', {}, (j.carts || []).map(c => badge(M.cartName(c), 'muted')), j.ex ? badge('VOORBEELD', 'warn') : null, j.closedAt ? badge('Afgerond', 'ok') : null)),
    h('div', { class: 'prog' }, h('div', { class: 'prog-n' }, `${p.ok}/${p.total}`), h('div', { class: 'small' }, 'afgevinkt')));
}

// Snelle temperatuurinvoer op het dagoverzicht
function quickTemp(e, st) {
  const ti = tempInput('');
  const lim = M.limitsFor(e); const msg = h('div', { class: 'small' });
  const go = h('button', { class: 'btn primary', onclick: () => { const v = parseNum(ti.input.value); if (v == null) { msg.textContent = 'Vul een temperatuur in.'; return; } measureSheet({ equipmentId: e.id }); /* opent venster; waarde voorinvullen */ setTimeout(() => { const i = document.querySelector('.sheet .temp-in'); if (i) { i.value = ti.input.value; i.dispatchEvent(new Event('input')); } }, 30); } }, 'Verder ›');
  return h('div', { class: 'trow ' + (st.state === 'afwijking' ? 'bad' : 'todo') },
    h('div', { class: 'trow-main' }, h('div', { class: 'trow-title' }, e.name), h('div', { class: 'small muted' }, `Grens: ${M.limitText(lim)} · ${M.whatLabel(e.temp.kind)}`), h('div', { class: 'small' }, st.state === 'afwijking' ? badge('Afwijking openstaand', 'bad') : badge('Te doen', 'warn'), ' ' + (st.label || '')), msg),
    h('div', { class: 'trow-btns quick' }, ti, go));
}
