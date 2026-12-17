import { S } from '../db.js';
import * as M from '../model.js';
import { h, badge, callout, fmtDT, fmtTemp, openSheet, fld, inp, sel, toast, fromLocalInput, toLocalInput, parseNum, tempInput } from '../util.js';
import { measureSheet, refresh } from '../ui.js';
import { save } from '../db.js';

export function render(parts) {
  const page = h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Temperatuur'), h('p', { class: 'muted' }, 'Meten en terugkijken')), h('div', { class: 'head-btns' }, h('button', { class: 'btn primary', onclick: () => measureSheet() }, '🌡️ Meten'), h('a', { class: 'btn', href: '#/afwijkingen' }, '⚠️ Afwijkingen'))),
    callout('info', h('b', {}, 'Let op: '), 'Een ruimtetemperatuur is niet hetzelfde als een producttemperatuur, en watertemperatuur is niet de kerntemperatuur van een worst. Grenzen zijn startwaarden: het etiket en je hygiënecode gaan voor.'));
  const eqs = S.equipment.filter(e => e.temp?.enabled);
  page.append(h('section', { class: 'card' }, h('h2', {}, 'Meetpunten'), eqs.length ? eqs.map(e => {
    const st = M.tempStatus(e);
    return h('div', { class: 'trow ' + ({ ok: 'ok', todo: 'todo', afwijking: 'bad', na: 'na' }[st.state] || '') },
      h('div', { class: 'trow-main' }, h('div', { class: 'trow-title' }, e.name), h('div', { class: 'small muted' }, `${M.cartName(e.cart)} · grens ${M.limitText(M.limitsFor(e))}`),
        h('div', { class: 'small' }, badge({ ok: 'In orde', todo: 'Te doen', afwijking: 'Afwijking openstaand', na: 'Niet van toepassing' }[st.state], { ok: 'ok', todo: 'warn', afwijking: 'bad', na: 'muted' }[st.state]), ' ', st.label && st.state !== 'ok' ? st.label : '', st.last ? ` · laatst ${fmtTemp(st.last.value)} (${fmtDT(st.last.at)})` : '')),
      st.state !== 'na' ? h('div', { class: 'trow-btns' }, h('button', { class: 'btn small primary', onclick: () => measureSheet({ equipmentId: e.id }) }, 'Meten')) : null);
  }) : h('p', { class: 'muted' }, 'Geen meetpunten. Zet temperatuurcontrole aan bij Apparatuur.')));
  // Historie
  const eqF = sel([['', 'Alle apparaten'], ...S.equipment.map(e => [e.id, e.name])], '');
  const list = h('div'); const draw = () => {
    const rows = S.records.filter(r => r.type === 'temp' && (!eqF.value || r.equipmentId === eqF.value)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    list.replaceChildren(...(rows.length ? rows.map(r => h('div', { class: 'hist' + (r.voided ? ' void' : '') }, h('div', {}, h('b', {}, `${fmtTemp(r.value)} `), badge(r.status === 'ok' ? 'in orde' : 'afwijking', r.status === 'ok' ? 'ok' : 'bad'), r.ex ? badge('VOORBEELD', 'warn') : null, r.voided ? badge('vervallen', 'muted') : null), h('div', { class: 'small' }, `${r.equipmentName} · ${fmtDT(r.at)} · ${M.whatLabel(r.what)}${r.whatNote ? ' (' + r.whatNote + ')' : ''} · ${r.by}${r.method ? ' · ' + r.method : ''}`, r.productName ? ' · ' + r.productName : '', r.note ? ' · ' + r.note : '', r.revisions?.length ? ' · gecorrigeerd' : ''),
      h('button', { class: 'btn small ghost', onclick: () => correctSheet(r) }, 'Corrigeren'))) : [h('p', { class: 'muted' }, 'Nog geen metingen.')]));
  };
  eqF.onchange = draw; draw();
  page.append(h('section', { class: 'card' }, h('h2', {}, 'Eerdere metingen'), eqF, list));
  return page;
}
// Foutieve meting corrigeren: oorspronkelijke waarde blijft bewaard
function correctSheet(r) {
  openSheet('Meting corrigeren', close => {
    const t = tempInput(String(r.value).replace('.', ',')), reason = inp({ placeholder: 'Waarom corrigeer je? (verplicht)' }), err = h('div', { class: 'err' });
    const who = inp({ value: S.settings.lastPerson || '' });
    return h('div', { class: 'form' }, callout('info', 'De oorspronkelijke meting blijft bewaard in de geschiedenis van deze registratie.'), fld('Juiste temperatuur', t), fld('Reden', reason), fld('Door', who), err,
      h('button', { class: 'btn primary big', onclick: async () => {
        const v = parseNum(t.input.value); if (v == null) { err.textContent = 'Vul een temperatuur in.'; return; } if (!reason.value.trim()) { err.textContent = 'Geef een reden.'; return; }
        const eq = S.equipment.find(e => e.id === r.equipmentId); const l = { max: r.limitMax, min: r.limitMin };
        await M.correctRecord(r, { value: v, status: M.evalTemp(v, l) }, reason.value.trim(), who.value); close(); refresh(); toast('Gecorrigeerd');
      } }, 'Opslaan'),
      h('button', { class: 'btn danger', onclick: async () => { if (!reason.value.trim()) { err.textContent = 'Geef eerst een reden voor het laten vervallen.'; return; } r.revisions = [...(r.revisions || []), { at: new Date().toISOString(), reason: 'Vervallen: ' + reason.value.trim(), by: who.value, before: { voided: false } }]; r.voided = true; await save('records', r); close(); refresh(); } }, 'Registratie laten vervallen'));
  });
}
