import { S, save, remove } from '../db.js';
import * as M from '../model.js';
import { h, uid, fld, inp, sel, badge, callout, openSheet, confirmDlg, toast, fmtDT, fmtTemp, parseNum, toggle } from '../util.js';
import { refresh, measureSheet, equipmentStatusBadge } from '../ui.js';

export function render() {
  const groups = ['koffie', 'ijs', 'hotdog', 'thuis', 'algemeen'];
  const page = h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Apparatuur'), h('p', { class: 'muted' }, 'Karren, vriezers en hulpmiddelen. Zet hier de status van een vriezer.')), h('button', { class: 'btn primary', onclick: () => eqSheet() }, '+ Toevoegen')));
  for (const g of groups) {
    const list = S.equipment.filter(e => e.cart === g); if (!list.length) continue;
    page.append(h('section', { class: 'card' }, h('h2', {}, M.cartName(g)), list.map(eqCard)));
  }
  if (!S.equipment.length) page.append(h('p', { class: 'muted' }, 'Nog geen apparatuur. Voeg iets toe.'));
  return page;
}
function eqCard(e) {
  const st = M.tempStatus(e);
  const freeze = e.kind === 'vriezer' || e.kind === 'koeling';
  return h('div', { class: 'eq' },
    h('div', { class: 'eq-head' }, h('div', {}, h('b', {}, e.name), e.ex ? badge('VOORBEELD', 'warn') : null, e.location ? h('div', { class: 'small muted' }, '📍 ' + e.location) : null),
      h('div', {}, freeze ? equipmentStatusBadge(e) : null)),
    e.temp?.enabled ? h('div', { class: 'small' }, `Grens: ${M.limitText(M.limitsFor(e))} · ${M.whatLabel(e.temp.kind)} · `, e.temp.freqDays ? `elke ${e.temp.freqDays} dag(en)` : '', e.temp.onJob ? (e.temp.freqDays ? ' + ' : '') + 'tijdens klus' : '',
      st.state === 'na' ? h('div', {}, badge(st.label, 'muted')) : st.last ? h('div', {}, `Laatste meting: ${fmtTemp(st.last.value)} (${fmtDT(st.last.at)}) `, badge(st.last.status === 'ok' ? 'in orde' : 'afwijking', st.last.status === 'ok' ? 'ok' : 'bad')) : h('div', {}, 'Nog niet gemeten')) : null,
    e.note ? h('p', { class: 'small muted' }, e.note) : null,
    freeze ? h('div', { class: 'seg' }, Object.entries(M.EQ_STATUS).map(([k, l]) => h('button', { class: 'seg-b' + (e.status === k ? ' on' : ''), onclick: () => setStatus(e, k) }, l))) : null,
    h('div', { class: 'row-btns' }, e.temp?.enabled && e.status !== 'leeg_uit' && e.status !== 'buiten_gebruik' ? h('button', { class: 'btn small primary', onclick: () => measureSheet({ equipmentId: e.id }) }, '🌡️ Meten') : null,
      h('button', { class: 'btn small', onclick: () => eqSheet(e) }, 'Instellingen'),
      e.statusLog?.length ? h('button', { class: 'btn small ghost', onclick: () => logSheet(e) }, 'Statusgeschiedenis') : null));
}
async function setStatus(e, k) {
  if (e.status === k) return;
  if (k === 'leeg_uit' && !(await confirmDlg(`Is “${e.name}” echt leeg en uitgeschakeld? Er worden dan geen temperatuurcontroles meer gevraagd.`, { ok: 'Ja, leeg en uit' }))) return;
  if (k === 'actief' && e.status === 'leeg_uit') {
    if (!(await confirmDlg(`Neem je “${e.name}” weer in gebruik? Meet de temperatuur nadat hij is gekoeld/bevroren tot de juiste temperatuur, vóórdat je er producten in doet of ze verkoopt.`, { ok: 'Weer in gebruik' }))) return;
    e.restartedAt = new Date().toISOString();
  }
  if (k === 'buiten_gebruik' && !(await confirmDlg(`“${e.name}” tijdelijk buiten gebruik zetten? Zitten er nog producten in, bewaar die dan ergens anders volgens je plan.`, { ok: 'Buiten gebruik' }))) return;
  e.statusLog = [...(e.statusLog || []), { at: new Date().toISOString(), from: e.status, to: k, by: S.settings.lastPerson || '' }];
  e.status = k; await save('equipment', e); refresh(); toast('Status aangepast');
}
function logSheet(e) { openSheet('Statusgeschiedenis', () => h('div', {}, [...e.statusLog].reverse().map(l => h('div', { class: 'line' }, h('span', {}, fmtDT(l.at)), h('span', {}, `${M.EQ_STATUS[l.from]} → ${M.EQ_STATUS[l.to]}`))))); }

export function eqSheet(eq) {
  openSheet(eq ? 'Apparaat aanpassen' : 'Apparaat toevoegen', close => {
    const e = eq || { name: '', cart: 'thuis', kind: 'vriezer', status: 'actief', location: '', note: '', temp: null };
    const T = e.temp || { ...M.TEMP_NONE, kind: 'ruimte' };
    const name = inp({ value: e.name, placeholder: 'Naam' }), loc = inp({ value: e.location, placeholder: 'Locatie (bijv. garage)' });
    const cart = sel([['koffie', 'Koffiekar'], ['ijs', 'IJskar'], ['hotdog', 'Hotdogkar'], ['thuis', 'Thuis'], ['algemeen', 'Algemeen']], e.cart);
    const kind = sel(M.EQ_KINDS, e.kind); const note = h('textarea', { rows: 2 }, e.note);
    const en = h('input', { type: 'checkbox', checked: !!T.enabled }); const what = sel(M.MEASURE_WHAT, T.kind);
    const d = S.settings.defaults;
    const max = inp({ value: T.max ?? '', inputmode: 'decimal', placeholder: 'max °C' }), min = inp({ value: T.min ?? '', inputmode: 'decimal', placeholder: 'min °C' });
    const preset = sel([['', 'Startwaarde kiezen…'], ['frz', `Diepvries: max ${d.freezerMax} °C`], ['chl', `Gekoeld: max ${d.chilledMax} °C`], ['hot', `Warmhouden: min ${d.hotMin} °C`]], '');
    preset.onchange = () => { if (preset.value === 'frz') { max.value = d.freezerMax; min.value = ''; what.value = 'ruimte'; } if (preset.value === 'chl') { max.value = d.chilledMax; min.value = ''; what.value = 'ruimte'; } if (preset.value === 'hot') { min.value = d.hotMin; max.value = ''; what.value = 'kern'; } };
    const freq = inp({ type: 'number', min: 0, value: T.freqDays || 0, inputmode: 'numeric' }), onJob = h('input', { type: 'checkbox', checked: !!T.onJob }), jint = inp({ type: 'number', min: 0, value: T.jobIntervalMin || 0, inputmode: 'numeric' });
    const tempBox = h('div', { class: 'card inner' }, h('h3', {}, 'Temperatuurcontrole'),
      callout('info', 'Dit zijn startwaarden. Volg het etiket en je gekozen hygiënecode of voedselveiligheidsplan; stem frequenties daarop af. Het zijn geen wettelijke verplichtingen.'),
      fld('Snelle keuze', preset), fld('Wat meet je hier?', what), h('div', { class: 'two' }, fld('Maximum °C', max), fld('Minimum °C', min)),
      fld('Vaste controle: elke … dagen (0 = geen vaste controle)', freq, 'Voor vriezers thuis: ook als je die dag geen klus hebt.'),
      h('label', { class: 'inline-cb' }, onJob, ' Meten tijdens een klus met deze kar'), fld('Tijdens klus opnieuw meten na … minuten (0 = één keer)', jint));
    const enL = h('label', { class: 'inline-cb big-cb' }, en, ' Temperatuurcontrole aan voor dit apparaat');
    const sync = () => tempBox.hidden = !en.checked; en.onchange = sync; sync();
    const err = h('div', { class: 'err' });
    const body = h('div', { class: 'form' }, fld('Naam', name), fld('Hoort bij', cart), fld('Soort', kind), fld('Locatie', loc), enL, tempBox, fld('Notitie', note), err);
    const btns = [h('button', { class: 'btn primary big', onclick: async () => {
      if (!name.value.trim()) { err.textContent = 'Geef het apparaat een naam.'; return; }
      const mx = parseNum(max.value), mn = parseNum(min.value);
      if (en.checked && mx == null && mn == null) { err.textContent = 'Vul minstens een maximum of minimum in, of zet de temperatuurcontrole uit.'; return; }
      if (mx != null && mn != null && mn > mx) { err.textContent = 'Het minimum ligt boven het maximum.'; return; }
      const obj = { ...e, id: e.id || uid(), name: name.value.trim(), cart: cart.value, kind: kind.value, location: loc.value.trim(), note: note.value.trim(), status: e.status || 'actief',
        temp: en.checked || e.temp ? { enabled: en.checked, kind: what.value, max: mx, min: mn, freqDays: Math.max(0, parseInt(freq.value) || 0), onJob: onJob.checked, jobIntervalMin: Math.max(0, parseInt(jint.value) || 0) } : null };
      const isNew = !eq; await save('equipment', obj);
      if (isNew && obj.kind === 'vriezer') {
        for (const t of ['Binnenkant {apparaat} reinigen', 'Deksel of deur en rubbers van {apparaat} reinigen']) await save('tasks', { id: uid(), title: t, kind: 'schoonmaak', moment: 'periodiek', carts: [obj.cart], type: 'reinigen', method: '', product: '', rinse: false, freqDays: 90, equipmentId: obj.id, enabled: true, note: '' });
        toast('Apparaat toegevoegd, met standaard schoonmaaktaken (elke 90 dagen, aanpasbaar)');
      }
      close(); refresh();
    } }, 'Opslaan')];
    if (eq) btns.push(h('button', { class: 'btn danger', onclick: async () => {
      if (!(await confirmDlg(`“${eq.name}” verwijderen? Eerdere metingen en registraties blijven bewaard. Wil je het apparaat alleen tijdelijk niet gebruiken, zet de status dan op “leeg en uitgeschakeld”.`, { ok: 'Verwijderen', danger: true }))) return;
      await remove('equipment', eq.id); for (const t of S.tasks.filter(t => t.equipmentId === eq.id)) { t.enabled = false; await save('tasks', t); } close(); refresh();
    } }, 'Verwijderen'));
    return h('div', {}, body, h('div', { class: 'row-btns sticky' }, btns));
  });
}
