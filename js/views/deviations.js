import { S } from '../db.js';
import * as M from '../model.js';
import { h, badge, callout, fmtDT } from '../util.js';
import { deviationSheet } from '../ui.js';

export function render() {
  const list = S.deviations.slice().sort((a, b) => b.at.localeCompare(a.at));
  const open = list.filter(d => d.status === 'open'), closed = list.filter(d => d.status !== 'open');
  const row = d => h('a', { class: 'attn-item ' + (d.status === 'open' ? 'bad' : 'ok'), href: '#', onclick: e => { e.preventDefault(); deviationSheet(d.id); } },
    h('div', {}, h('b', {}, d.type), d.ex ? badge('VOORBEELD', 'warn') : null, h('div', { class: 'small' }, `${fmtDT(d.at)} · ${d.what || d.cause}`), h('div', { class: 'small' }, d.handling ? 'Producten: ' + { apart: 'apart gehouden', weg: 'weggegooid', anders: 'anders behandeld', geen: 'geen betrokken' }[d.handling] : 'Producten nog niet beoordeeld', d.status !== 'open' ? ` · afgesloten ${fmtDT(d.closedAt)}` : '')), h('span', {}, '›'));
  return h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Afwijkingen en maatregelen'), h('p', { class: 'muted' }, 'Een afwijking blijft open tot je hem bewust afsluit.')), h('button', { class: 'btn primary', onclick: () => deviationSheet() }, '+ Afwijking melden')),
    callout('bad', h('b', {}, 'Veiligheid onduidelijk? '), M.SAFETY_TEXT),
    h('section', { class: 'card' }, h('h2', {}, `Open (${open.length})`), open.length ? open.map(row) : h('p', { class: 'muted' }, 'Geen openstaande afwijkingen.')),
    h('section', { class: 'card' }, h('h2', {}, `Afgesloten (${closed.length})`), closed.length ? closed.map(row) : h('p', { class: 'muted' }, 'Nog niets afgesloten.')));
}
