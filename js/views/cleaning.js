import { S, save, remove } from '../db.js';
import * as M from '../model.js';
import { h, uid, fld, inp, sel, badge, callout, openSheet, confirmDlg, toast, fmtDT, fmtDate, toggle, fromLocalInput, toLocalInput } from '../util.js';
import { refresh, taskRow, bulkOk, detailSheet, statusBadge } from '../ui.js';

export function render(parts) {
  const tab = parts[0] || 'todo';
  const tabs = [['todo', 'Te doen'], ['plan', 'Plan'], ['historie', 'Geschiedenis']];
  const page = h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Schoonmaak'), h('p', { class: 'muted' }, 'Schoonmaak en controles, aanpasbaar aan jouw plan'))),
    h('div', { class: 'tabs' }, tabs.map(([id, l]) => h('a', { href: '#/schoonmaak/' + id, class: tab === id ? 'on' : '' }, l))));
  page.append(tab === 'plan' ? plan() : tab === 'historie' ? history() : todo());
  return page;
}

function todo() {
  const box = h('div', {}); const now = new Date();
  const per = S.tasks.filter(t => t.moment === 'periodiek').map(t => ({ t, st: M.periodicStatus(t, now) }));
  const td = per.filter(p => p.st.state === 'todo'), ok = per.filter(p => p.st.state === 'ok'), na = per.filter(p => p.st.state === 'na');
  box.append(h('section', { class: 'card' }, h('h2', {}, 'Periodieke schoonmaak'), td.length ? td.map(({ t, st }) => taskRow(t, null, {}, { status: st })) : h('p', { class: 'muted' }, 'Alles is bij. 🎉'),
    h('p', { class: 'small muted' }, 'Na een klus: schoonmaak staat in de klus zelf onder “Na afloop”.'),
    ok.length ? h('details', {}, h('summary', {}, `In orde (${ok.length})`), ok.map(({ t, st }) => h('div', { class: 'line' }, h('span', {}, M.taskTitle(t)), h('span', { class: 'small' }, `${fmtDT(st.last.at)} · volgende ${fmtDate(st.next)}`)))) : null,
    na.length ? h('details', {}, h('summary', {}, `Niet van toepassing (${na.length})`), na.map(({ t, st }) => h('div', { class: 'line' }, h('span', {}, M.taskTitle(t)), h('span', { class: 'small muted' }, st.label)))) : null));
  // Omschakeling
  const switches = S.records.filter(r => r.type === 'switch' && !r.voided).sort((a, b) => b.at.localeCompare(a.at));
  const sw = box.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Omschakelen multifunctionele kar'),
    callout('warn', 'Bij het wisselen tussen ijs en hotdogs maak je de kar en gedeelde materialen grondig schoon. Leg hier vast dat dat is gebeurd. (Voor een klus waarin je beide gebruikt: doe dit in de klus zelf.)'),
    h('button', { class: 'btn primary', onclick: () => switchSheet() }, '🔁 Omschakeling starten')));
  for (const s of switches.slice(0, 2)) {
    const ctx = { switchId: s.id, ex: s.ex }; const tasks = S.tasks.filter(t => t.enabled && t.moment === 'omschakel');
    const open = tasks.filter(t => !M.taskRecord(t.id, ctx));
    sw.append(h('div', { class: 'card inner' }, h('b', {}, `${s.from === 'ijs' ? 'IJs → hotdogs' : 'Hotdogs → ijs'} · ${fmtDT(s.at)}`), s.how ? h('p', { class: 'small' }, s.how) : null, s.ex ? badge('VOORBEELD', 'warn') : null,
      tasks.map(t => taskRow(t, M.taskRecord(t.id, ctx), ctx)), open.length > 1 ? h('button', { class: 'btn small', onclick: () => bulkOk(open, ctx) }, `✓ Alle ${open.length} in orde`) : null));
  }
  return box;
}
function switchSheet() {
  openSheet('Omschakeling vastleggen', close => {
    const dir = sel([['ijs', 'IJs → hotdogs (winter)'], ['hotdog', 'Hotdogs → ijs (zomer)']], 'ijs');
    const at = inp({ type: 'datetime-local', value: toLocalInput() }), how = h('textarea', { rows: 3, placeholder: 'Hoe schakel je om? Wat maak je schoon?' });
    return h('div', { class: 'form' }, fld('Richting', dir), fld('Datum en tijd', at), fld('Hoe?', how),
      h('button', { class: 'btn primary big', onclick: async () => { await save('records', M.newRecord({ type: 'switch', from: dir.value, to: dir.value === 'ijs' ? 'hotdog' : 'ijs', at: fromLocalInput(at.value), how: how.value.trim(), by: S.settings.lastPerson || '' })); close(); refresh(); } }, 'Opslaan en schoonmaak afvinken'));
  });
}

function plan() {
  const box = h('div', {});
  box.append(h('button', { class: 'btn primary', onclick: () => taskSheet() }, '+ Taak toevoegen'));
  for (const m of ['voor', 'tijdens', 'na', 'omschakel', 'periodiek']) {
    const list = S.tasks.filter(t => t.moment === m); if (!list.length) continue;
    box.append(h('section', { class: 'card' }, h('h2', {}, M.MOMENTS[m]), list.map(t => h('div', { class: 'plan-row' + (t.enabled ? '' : ' off') },
      h('div', { class: 'plan-main', onclick: () => taskSheet(t) }, h('div', { class: 'trow-title' }, M.taskTitle(t)), h('div', { class: 'small muted' }, [t.carts.map(M.cartName).join(', '), m === 'periodiek' ? `elke ${t.freqDays} dagen` : 'elke klus', t.kind === 'schoonmaak' ? { reinigen: 'reinigen', desinfecteren: 'desinfecteren', beide: 'reinigen + desinfecteren' }[t.type] || '' : 'controle', t.method].filter(Boolean).join(' · '))),
      toggle('Aan', t.enabled, async v => { t.enabled = v; await save('tasks', t); refresh(); })))));
  }
  return box;
}
export function taskSheet(task) {
  openSheet(task ? 'Taak aanpassen' : 'Taak toevoegen', close => {
    const t = task || { title: '', kind: 'schoonmaak', moment: 'na', carts: ['koffie'], type: 'reinigen', method: '', product: '', rinse: false, freqDays: 7, equipmentId: '', enabled: true };
    const title = inp({ value: t.title }), kind = sel([['schoonmaak', 'Schoonmaak'], ['controle', 'Controle']], t.kind), moment = sel(Object.entries(M.MOMENTS), t.moment);
    const carts = new Set(t.carts); const cb = h('div', { class: 'chips-sel' }, [['koffie', 'Koffiekar'], ['ijs', 'IJskar'], ['hotdog', 'Hotdogkar'], ['thuis', 'Thuis'], ['algemeen', 'Algemeen']].map(([id, l]) => { const b = h('button', { type: 'button', class: 'chip sel' + (carts.has(id) ? ' on' : ''), onclick: () => { carts.has(id) ? carts.delete(id) : carts.add(id); b.classList.toggle('on'); } }, l); return b; }));
    const freq = inp({ type: 'number', min: 1, value: t.freqDays || 7, inputmode: 'numeric' });
    const type = sel([['reinigen', 'Reinigen'], ['desinfecteren', 'Desinfecteren'], ['beide', 'Reinigen en desinfecteren']], t.type === 'controle' ? 'reinigen' : t.type);
    const method = inp({ value: t.method, placeholder: 'Schoonmaakmethode' }), prod = inp({ value: t.product, placeholder: 'Middel (indien relevant)' }); const rinse = h('input', { type: 'checkbox', checked: !!t.rinse });
    const eq = sel([['', '— geen —'], ...S.equipment.map(e => [e.id, e.name])], t.equipmentId);
    const freqF = fld('Hoe vaak (dagen)', freq, 'Gebruik fabrikantvoorschriften en je hygiënecode als uitgangspunt.'); const cleanBox = h('div', {}, fld('Reinigen of desinfecteren?', type, 'Desinfectie is niet automatisch nodig voor elke taak.'), fld('Methode', method), fld('Middel', prod), h('label', { class: 'inline-cb' }, rinse, ' Naspoelen nodig volgens het middel'));
    const sync = () => { freqF.hidden = moment.value !== 'periodiek'; cleanBox.hidden = kind.value !== 'schoonmaak'; }; moment.onchange = kind.onchange = sync; sync();
    const err = h('div', { class: 'err' });
    const btns = [h('button', { class: 'btn primary big', onclick: async () => {
      if (!title.value.trim()) { err.textContent = 'Geef de taak een naam.'; return; }
      if (!carts.size) { err.textContent = 'Kies bij welke kar of locatie de taak hoort.'; return; }
      await save('tasks', { ...t, id: t.id || uid(), title: title.value.trim(), kind: kind.value, moment: moment.value, carts: [...carts], freqDays: moment.value === 'periodiek' ? Math.max(1, parseInt(freq.value) || 7) : 0, type: kind.value === 'controle' ? 'controle' : type.value, method: method.value.trim(), product: prod.value.trim(), rinse: rinse.checked, equipmentId: eq.value, enabled: t.enabled !== false });
      close(); refresh();
    } }, 'Opslaan')];
    if (task) btns.push(h('button', { class: 'btn danger', onclick: async () => { if (await confirmDlg('Taak verwijderen? Eerder vastgelegde registraties blijven bewaard. Je kunt de taak ook uitzetten.', { ok: 'Verwijderen', danger: true })) { await remove('tasks', task.id); close(); refresh(); } } }, 'Verwijderen'));
    return h('div', {}, h('div', { class: 'form' }, fld('Omschrijving', title), fld('Soort', kind), fld('Wanneer', moment), fld('Bij welke onderdelen?', cb), freqF, cleanBox, fld('Gekoppeld apparaat (optioneel)', eq), err), h('div', { class: 'row-btns sticky' }, btns));
  });
}

function history() {
  const list = S.records.filter(r => r.type === 'taak').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 150);
  return h('section', { class: 'card' }, h('h2', {}, 'Laatste registraties'), list.length ? list.map(r => {
    const task = S.tasks.find(t => t.id === r.taskId) || { id: r.taskId, title: r.title, kind: r.kind, type: r.taskType, moment: r.moment, carts: r.carts || [], method: r.method };
    return h('div', { class: 'hist' + (r.voided ? ' void' : '') }, h('div', {}, h('b', {}, r.title), r.ex ? badge('VOORBEELD', 'warn') : null), h('div', { class: 'small' }, statusBadge(r), ` ${fmtDT(r.at)} · ${r.by || '?'}`, r.jobId ? ' · ' + (S.jobs.find(j => j.id === r.jobId)?.name || 'klus') : '', r.reason ? ' · ' + r.reason : '', r.note ? ' · ' + r.note : '', r.revisions?.length ? ` · ${r.revisions.length}× gecorrigeerd` : ''),
      h('button', { class: 'btn small ghost', onclick: () => detailSheet(task, { jobId: r.jobId, switchId: r.switchId }, r.status, r) }, 'Corrigeren'));
  }) : h('p', { class: 'muted' }, 'Nog niets geregistreerd.'));
}
