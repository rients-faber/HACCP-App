// Gedeelde schermonderdelen: foto's, meetvenster, afwijkingen, taakregels.
import { S, save, saveFile, getFile, deleteFile } from './db.js';
import * as M from './model.js';
import { h, uid, fld, inp, sel, badge, callout, tempInput, openSheet, confirmDlg, toast, resizeImage, fmtDT, fmtDate, fmtTemp, parseNum, toLocalInput, fromLocalInput, today } from './util.js';

export const refresh = () => window.dispatchEvent(new Event('app:refresh'));

// ----- Foto's / documenten -----
export function thumb(id) {
  const img = h('img', { class: 'thumb', alt: 'Foto' });
  getFile(id).then(f => { if (f) { img.src = URL.createObjectURL(f.blob); img.onclick = () => window.open(img.src, '_blank'); } else img.alt = 'Bestand ontbreekt'; });
  return img;
}
export function fileChip(id) {
  const a = h('a', { class: 'chip file', href: '#', target: '_blank' }, '📄 …');
  getFile(id).then(f => { if (!f) return; a.textContent = '📄 ' + (f.name || 'document'); a.href = URL.createObjectURL(f.blob); a.download = f.name || ''; });
  return a;
}
export const gallery = ids => (ids && ids.length) ? h('div', { class: 'thumbs' }, ids.map(id => thumb(id))) : null;
// Fotokiezer: houdt lijst met bestand-id's bij in `state.ids`
export function photoPicker(state, { label = 'Foto toevoegen', accept = 'image/*', docs = false } = {}) {
  state.ids = state.ids || [];
  const box = h('div', { class: 'thumbs' });
  const draw = () => {
    box.replaceChildren(...state.ids.map(id => h('div', { class: 'thumb-wrap' }, docs ? fileChip(id) : thumb(id),
      h('button', { type: 'button', class: 'x', 'aria-label': 'Verwijderen', onclick: async () => { state.ids = state.ids.filter(i => i !== id); state.removed = [...(state.removed || []), id]; draw(); } }, '✕'))));
  };
  const input = h('input', { type: 'file', accept, hidden: true, multiple: docs, onchange: async () => {
    for (const f of input.files) {
      if (f.size > 25e6) { toast('Bestand te groot (max 25 MB)', 'bad'); continue; }
      const blob = docs ? f : await resizeImage(f);
      state.ids.push(await saveFile(blob, f.name)); state.added = [...(state.added || []), state.ids.at(-1)];
    }
    input.value = ''; draw();
  } });
  draw();
  return h('div', {}, box, h('button', { type: 'button', class: 'btn small', onclick: () => input.click() }, '📷 ' + label), input);
}

// ----- Persoon / thermometer -----
export function personSelect(value) {
  const list = M.personList();
  const v = value || S.settings.lastPerson || list[0] || '';
  const i = inp({ list: 'persons-dl', value: v, placeholder: 'Naam' });
  const dl = h('datalist', { id: 'persons-dl' }, list.map(p => h('option', { value: p })));
  return { el: h('div', {}, i, dl), get value() { return i.value.trim(); } };
}
export function thermoSelect(value) {
  const list = S.settings.thermometers || [];
  const v = value ?? S.settings.lastThermo ?? list[0] ?? '';
  const i = inp({ list: 'thermo-dl', value: v, placeholder: 'bijv. Thermometer 1 / insteekthermometer' });
  const dl = h('datalist', { id: 'thermo-dl' }, list.map(p => h('option', { value: p })));
  return { el: h('div', {}, i, dl), get value() { return i.value.trim(); } };
}
async function rememberPerson(by, thermo) {
  const s = S.settings; let ch = false;
  if (by && s.lastPerson !== by) { s.lastPerson = by; ch = true; }
  if (thermo && s.lastThermo !== thermo) { s.lastThermo = thermo; ch = true; }
  if (thermo && !(s.thermometers || []).includes(thermo)) { s.thermometers = [...(s.thermometers || []), thermo]; ch = true; }
  if (by && !M.personList().includes(by)) { s.persons = [...(s.persons || []), by]; ch = true; }
  if (ch) await save('settings', s);
}

// ----- Temperatuur meten -----
export function tempNotes(eq, what) {
  const n = [];
  if (what === 'water') n.push('Watertemperatuur is niet hetzelfde als de kerntemperatuur van een worst of ander product.');
  if (what === 'ruimte') n.push('Een ruimtetemperatuur (lucht in vriezer/koeling) is niet hetzelfde als de producttemperatuur.');
  if (eq && (eq.kind === 'gamel' || eq.kind === 'rollen') && what !== 'kern') n.push('De stand of temperatuur van het apparaat zegt niet automatisch iets over de kerntemperatuur van de worst. Meet de worst zelf als je dit als controle gebruikt.');
  return n;
}
export function measureSheet({ equipmentId, jobId, deviationId, context, onSaved } = {}) {
  const eqs = S.equipment.filter(e => e.temp?.enabled || e.id === equipmentId);
  const open = () => openSheet('Temperatuur meten', close => {
    if (!eqs.length) return h('p', {}, 'Er is nog geen apparaat met temperatuurcontrole. Zet dit aan bij Apparatuur.');
    const eqSel = sel(eqs.map(e => [e.id, `${e.name}${e.status !== 'actief' ? ' (' + M.EQ_STATUS[e.status] + ')' : ''}`]), equipmentId || eqs[0].id);
    const prodSel = sel([['', '— geen specifiek product —'], ...S.products.filter(p => !p.ex || S.settings.setupExample).map(p => [p.id, p.name])], '');
    const whatSel = sel(M.MEASURE_WHAT, 'ruimte');
    const whatNote = inp({ placeholder: 'Wat heb je gemeten?' });
    const tIn = tempInput(''); const when = inp({ type: 'datetime-local', value: toLocalInput() });
    const th = thermoSelect(); const who = personSelect(); const note = h('textarea', { rows: 2, placeholder: 'Optioneel' });
    const notes = h('div'), lim = h('div', { class: 'limit-line' }), liveRes = h('div', { class: 'live' });
    const noteWrap = fld('Toelichting bij “Anders”', whatNote); noteWrap.hidden = true;
    const eqOf = () => S.equipment.find(e => e.id === eqSel.value);
    const calc = () => {
      const eq = eqOf(), pr = S.products.find(p => p.id === prodSel.value), l = M.limitsFor(eq, pr);
      lim.textContent = 'Grens: ' + M.limitText(l);
      noteWrap.hidden = whatSel.value !== 'anders';
      notes.replaceChildren(...tempNotes(eq, whatSel.value).map(t => callout('info', t)));
      const v = parseNum(tIn.input.value);
      liveRes.replaceChildren(); if (v == null) return;
      const ok = M.evalTemp(v, l) === 'ok';
      liveRes.append(h('div', { class: 'live-badge ' + (ok ? 'ok' : 'bad') }, ok ? `${fmtTemp(v)} – binnen de grens` : `${fmtTemp(v)} – BUITEN de grens`));
    };
    eqSel.onchange = () => { const e = eqOf(); if (e?.temp) whatSel.value = e.temp.kind || 'ruimte'; calc(); };
    [prodSel, whatSel].forEach(x => x.onchange = calc); tIn.input.addEventListener('input', calc);
    eqSel.onchange();
    const err = h('div', { class: 'err' });
    return h('div', { class: 'form' },
      fld('Apparaat', eqSel), eqOf()?.status !== 'actief' ? callout('warn', 'Dit apparaat staat niet “in gebruik”. Meet je toch? Dan wordt dit gewoon als meting opgeslagen.') : null,
      fld('Temperatuur', tIn), liveRes, lim,
      fld('Wat heb je gemeten?', whatSel), noteWrap, notes,
      fld('Product (optioneel – eigen strengere grens telt mee)', prodSel),
      fld('Datum en tijd', when), fld('Thermometer / meetmethode', th.el), fld('Gemeten door', who.el), fld('Notitie', note), err,
      h('button', { class: 'btn primary big', onclick: async () => {
        const v = parseNum(tIn.input.value);
        if (v == null) { err.textContent = 'Vul een temperatuur in, bijvoorbeeld -18,5.'; return; }
        if (v < -80 || v > 300) { err.textContent = 'Deze temperatuur lijkt niet te kloppen. Controleer het getal.'; return; }
        if (!who.value) { err.textContent = 'Vul in wie heeft gemeten.'; return; }
        if (whatSel.value === 'anders' && !whatNote.value.trim()) { err.textContent = 'Vul een toelichting in bij “Anders”.'; return; }
        const eq = eqOf(), pr = S.products.find(p => p.id === prodSel.value), l = M.limitsFor(eq, pr);
        const status = M.evalTemp(v, l);
        const rec = M.newRecord({
          type: 'temp', equipmentId: eq.id, equipmentName: eq.name, cart: eq.cart, location: eq.location || '', productId: pr?.id || '', productName: pr?.name || '',
          value: v, what: whatSel.value, whatNote: whatNote.value.trim(), method: th.value, by: who.value, note: note.value.trim(), at: fromLocalInput(when.value),
          jobId: jobId || '', context: context || (jobId ? 'klus' : deviationId ? 'extra' : 'vast'), limitMax: l.max, limitMin: l.min, status,
          caveat: tempNotes(eq, whatSel.value), ex: !!eq.ex, deviationId: deviationId || '',
        });
        if (!jobId && context !== 'extra' && !deviationId) {
          // Een meting binnen een lopende klus vandaag hoort bij die klus
          const j = M.jobsOn(today()).find(j => !j.closedAt && (j.carts || []).includes(eq.cart));
          if (j && eq.temp?.onJob) { rec.jobId = j.id; rec.context = 'klus'; }
        }
        await save('records', rec); await rememberPerson(who.value, th.value);
        let dev = null;
        if (deviationId) { const d = S.deviations.find(x => x.id === deviationId); d.followUpIds = [...(d.followUpIds || []), rec.id]; await save('deviations', d); }
        if (status === 'afwijking') {
          dev = S.deviations.find(d => d.status === 'open' && d.equipmentId === eq.id && !d.ex && !deviationId) || null;
          if (!dev) {
            dev = { id: uid(), type: eq.kind === 'gamel' || eq.kind === 'rollen' ? DEVT[1] : eq.kind === 'vriezer' ? DEVT[0] : 'Ander probleem', at: rec.at, what: `${eq.name}: ${fmtTemp(v)} gemeten (${M.limitText(l)})`, equipmentId: eq.id, equipmentName: eq.name, jobId: rec.jobId, productIds: pr ? [pr.id] : [], recordId: rec.id, status: 'open', durationMin: null, durationUnknown: true, cause: '', action: '', handling: '', handlingNote: '', followUp: '', followUpIds: [], by: who.value, notes: '', photoIds: [], revisions: [], createdAt: new Date().toISOString(), ex: !!eq.ex };
            await save('deviations', dev);
          }
          rec.deviationId = dev.id; await save('records', rec);
        }
        close(); refresh();
        if (status === 'ok') toast(`In orde: ${fmtTemp(v)} (${M.limitText(l)})`, 'ok');
        else { toast('Buiten de grens – leg de afwijking vast', 'bad'); deviationSheet(dev.id); }
        onSaved && onSaved(rec);
      } }, 'Opslaan'));
  });
  return open();
}
const DEVT = M.DEV_TYPES;

// ----- Afwijking invullen / bijwerken -----
export function deviationSheet(id, presets = {}) {
  const isNew = !id;
  const d0 = id ? S.deviations.find(x => x.id === id) : null;
  openSheet(isNew ? 'Afwijking melden' : 'Afwijking', close => {
    const d = d0 || { type: presets.type || DEVT[8], at: new Date().toISOString(), what: presets.what || '', equipmentId: presets.equipmentId || '', jobId: presets.jobId || '', productIds: [], durationMin: null, durationUnknown: true, cause: '', action: '', handling: '', handlingNote: '', followUp: '', followUpIds: [], by: '', notes: '', photoIds: [], status: 'open', revisions: [] };
    const type = sel(DEVT, d.type), what = h('textarea', { rows: 2, placeholder: 'Wat is er gebeurd?' }, d.what), when = inp({ type: 'datetime-local', value: toLocalInput(d.at) });
    const eq = sel([['', '—'], ...S.equipment.map(e => [e.id, e.name])], d.equipmentId);
    const job = sel([['', '—'], ...S.jobs.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40).map(j => [j.id, `${fmtDate(j.date)} ${j.name}`])], d.jobId);
    const prods = h('div', { class: 'chips-sel' });
    const chosen = new Set(d.productIds || []);
    S.products.filter(p => !p.ex).forEach(p => { const b = h('button', { type: 'button', class: 'chip sel' + (chosen.has(p.id) ? ' on' : ''), onclick: () => { chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); b.classList.toggle('on'); } }, p.name); prods.append(b); });
    const durUnk = h('input', { type: 'checkbox', checked: !!d.durationUnknown }), dur = inp({ type: 'number', min: 0, inputmode: 'numeric', value: d.durationMin ?? '', placeholder: 'minuten' });
    const cause = inp({ value: d.cause, placeholder: 'bijv. deur open gelaten, stroom uitgevallen' });
    const action = h('textarea', { rows: 2, placeholder: 'Wat heb je direct gedaan?' }, d.action);
    const handling = sel([['', '— nog niet beoordeeld —'], ['apart', 'Apart gehouden (niet verkopen)'], ['weg', 'Weggegooid'], ['anders', 'Anders behandeld'], ['geen', 'Geen producten betrokken']], d.handling);
    const hnote = inp({ value: d.handlingNote, placeholder: 'Toelichting (hoeveel, waar, wat is er mee gedaan)' });
    const fu = inp({ value: d.followUp, placeholder: 'Is een vervolgactie nodig? Welke?' });
    const by = personSelect(d.by); const notes = h('textarea', { rows: 2 }, d.notes);
    const ph = { ids: [...(d.photoIds || [])] };
    const safety = callout('bad', h('b', {}, 'Veiligheid onduidelijk? '), M.SAFETY_TEXT);
    const err = h('div', { class: 'err' });
    const fus = (d.followUpIds || []).map(i => S.records.find(r => r.id === i)).filter(Boolean);
    const body = h('div', { class: 'form' },
      d0?.status === 'afgesloten' ? callout('info', `Afgesloten op ${fmtDT(d0.closedAt)}${d0.closedNote ? ': ' + d0.closedNote : ''}`) : null,
      safety,
      fld('Soort', type), fld('Wat is er gebeurd?', what), fld('Datum en tijd', when), fld('Apparaat', eq), fld('Klus', job),
      fld('Welke producten zijn mogelijk betrokken?', prods),
      h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Hoe lang duurde de afwijking?'), h('div', { class: 'inline' }, dur, h('label', { class: 'inline-cb' }, durUnk, ' Onbekend')),
        h('span', { class: 'hint' }, 'Onbekende duur betekent: je kunt niet aantonen dat het product veilig is.')),
      fld('Oorzaak', cause), fld('Directe maatregel', action),
      fld('Wat is er met de producten gebeurd?', handling), fld('Toelichting producten', hnote), fld('Vervolgactie', fu), fld('Maatregel uitgevoerd door', by.el), fld('Notities', notes),
      fld("Foto's", photoPicker(ph)),
      d0 ? h('div', {}, h('h3', {}, 'Vervolgmetingen'), fus.length ? h('ul', { class: 'plain' }, fus.map(r => h('li', {}, `${fmtDT(r.at)} – ${fmtTemp(r.value)} `, badge(r.status === 'ok' ? 'binnen grens' : 'buiten grens', r.status === 'ok' ? 'ok' : 'bad')))) : h('p', { class: 'muted' }, 'Nog geen vervolgmeting vastgelegd.'),
        eq.value ? h('button', { class: 'btn', onclick: () => { close(); measureSheet({ equipmentId: eq.value, deviationId: d0.id, context: 'extra' }); } }, '🌡️ Vervolgmeting vastleggen') : null) : null,
      d0?.revisions?.length ? h('details', {}, h('summary', {}, `Wijzigingen (${d0.revisions.length})`), d0.revisions.map(r => h('p', { class: 'small' }, `${fmtDT(r.at)} – ${r.reason} (${r.by || '?'})`))) : null,
      err);
    const fill = () => ({ type: type.value, what: what.value.trim(), at: fromLocalInput(when.value), equipmentId: eq.value, equipmentName: eq.value ? M.eqName(eq.value) : '', jobId: job.value, productIds: [...chosen],
      durationUnknown: durUnk.checked, durationMin: durUnk.checked ? null : parseNum(dur.value), cause: cause.value.trim(), action: action.value.trim(), handling: handling.value, handlingNote: hnote.value.trim(),
      followUp: fu.value.trim(), by: by.value, notes: notes.value.trim(), photoIds: ph.ids });
    const saveBtn = h('button', { class: 'btn primary big', onclick: async () => {
      const f = fill();
      if (!f.what && !f.cause) { err.textContent = 'Beschrijf kort wat er is gebeurd.'; return; }
      let reason = '';
      if (d0 && d0.status === 'afgesloten') reason = 'Aangepast na afsluiten';
      if (d0) {
        const changed = Object.keys(f).filter(k => JSON.stringify(f[k]) !== JSON.stringify(d0[k]));
        if (changed.length) { const before = {}; changed.forEach(k => before[k] = d0[k]); d0.revisions = [...(d0.revisions || []), { at: new Date().toISOString(), reason: reason || 'Aangevuld/gewijzigd: ' + changed.join(', '), by: f.by, before }]; }
        Object.assign(d0, f); await save('deviations', d0);
      } else await save('deviations', { id: uid(), ...d, ...f, createdAt: new Date().toISOString(), ex: false });
      await rememberPerson(f.by); close(); refresh(); toast('Afwijking opgeslagen (blijft open tot je hem afsluit)');
    } }, 'Opslaan');
    const btns = [saveBtn];
    if (d0 && d0.status === 'open') btns.push(h('button', { class: 'btn', onclick: () => closeDeviation(d0, fus, close) }, 'Bewust afsluiten…'));
    if (d0 && d0.status === 'afgesloten') btns.push(h('button', { class: 'btn', onclick: async () => { d0.status = 'open'; d0.revisions.push({ at: new Date().toISOString(), reason: 'Heropend', by: '' }); await save('deviations', d0); close(); refresh(); } }, 'Heropenen'));
    return h('div', {}, body, h('div', { class: 'row-btns sticky' }, btns));
  });
}
async function closeDeviation(d, fus, parentClose) {
  const warn = [];
  if (!fus.some(r => r.status === 'ok') && d.equipmentId) warn.push('• Er is nog geen vervolgmeting binnen de grens vastgelegd.');
  if (!d.handling) warn.push('• Er is nog niet vastgelegd wat er met de producten is gebeurd.');
  if (d.durationUnknown) warn.push('• De duur van de afwijking is onbekend.');
  openSheet('Afwijking afsluiten', close => {
    const note = h('textarea', { rows: 3, placeholder: 'Waarom sluit je deze af? (verplicht)' });
    const err = h('div', { class: 'err' });
    return h('div', { class: 'form' }, warn.length ? callout('warn', h('b', {}, 'Let op:'), h('div', { class: 'pre' }, warn.join('\n'))) : null, callout('info', 'Sluit alleen af als de situatie is opgelost en producten correct zijn behandeld.'), fld('Toelichting', note), err,
      h('button', { class: 'btn primary big', onclick: async () => {
        if (!note.value.trim()) { err.textContent = 'Vul een toelichting in.'; return; }
        d.status = 'afgesloten'; d.closedAt = new Date().toISOString(); d.closedNote = note.value.trim(); await save('deviations', d); close(); parentClose(); refresh(); toast('Afwijking afgesloten');
      } }, 'Ja, afsluiten'));
  });
}

// ----- Taakregistratie -----
const STATUS = { ok: ['In orde', 'ok'], nok: ['Niet in orde', 'bad'], skip: ['Overgeslagen', 'warn'] };
export const statusBadge = r => badge(STATUS[r.status][0], STATUS[r.status][1]);
// Slaat een uitvoering van een taak op (snapshot van titel/methode).
export async function recordTask(task, status, ctx = {}, extra = {}) {
  const s = S.settings;
  const rec = M.newRecord({
    type: 'taak', taskId: task.id, title: M.taskTitle(task), kind: task.kind, taskType: task.type, moment: task.moment, carts: task.carts,
    method: task.method || '', product: task.product || '', rinse: !!task.rinse, status, jobId: ctx.jobId || '', switchId: ctx.switchId || '',
    by: extra.by || s.lastPerson || s.owner || '', note: '', reason: '', photoIds: [], ex: !!ctx.ex, ...extra,
  });
  await save('records', rec); return rec;
}
export async function quickOk(task, ctx) {
  const s = S.settings;
  if (!s.lastPerson && !s.owner) { detailSheet(task, ctx, 'ok'); return; }
  await recordTask(task, 'ok', ctx); refresh();
}
export function detailSheet(task, ctx = {}, status = 'ok', existing = null) {
  const title = { ok: 'Afvinken', nok: 'Niet in orde', skip: 'Overslaan' }[status];
  openSheet(`${title}: ${M.taskTitle(task)}`, close => {
    const r0 = existing || {};
    const by = personSelect(r0.by), when = inp({ type: 'datetime-local', value: toLocalInput(r0.at) });
    const method = inp({ value: r0.method ?? task.method ?? '', placeholder: 'Hoe schoongemaakt/gecontroleerd?' });
    const prod = inp({ value: r0.product ?? task.product ?? '', placeholder: 'Gebruikt middel (indien van toepassing)' });
    const typeSel = sel([['reinigen', 'Reinigen'], ['desinfecteren', 'Desinfecteren'], ['beide', 'Reinigen én desinfecteren'], ['controle', 'Controle']], r0.taskType || task.type);
    const rinse = h('input', { type: 'checkbox', checked: r0.rinse ?? task.rinse });
    const note = h('textarea', { rows: 2, placeholder: status === 'skip' ? 'Waarom is dit niet gedaan? (verplicht)' : status === 'nok' ? 'Wat was er niet in orde?' : 'Optioneel' }, status === 'skip' ? (r0.reason || '') : (r0.note || ''));
    const ph = { ids: [...(r0.photoIds || [])] }; const reason = inp({ placeholder: 'Reden van correctie (verplicht)' });
    const err = h('div', { class: 'err' });
    const isClean = task.kind === 'schoonmaak';
    return h('div', { class: 'form' },
      status === 'skip' ? callout('warn', 'Een overgeslagen taak telt nooit als “in orde”. Hij blijft zichtbaar als niet uitgevoerd.') : null,
      status === 'nok' ? callout('bad', 'Je legt hierna een afwijking vast. Houd betrokken producten apart tot duidelijk is dat ze veilig zijn.') : null,
      status !== 'skip' && isClean ? h('div', {}, fld('Soort schoonmaak', typeSel, 'Desinfecteren is niet automatisch nodig; volg je plan en het etiket van het middel.'), fld('Methode', method), fld('Middel', prod),
        h('label', { class: 'inline-cb' }, rinse, ' Naspoelen gedaan (nodig volgens het middel)')) : null,
      fld(status === 'skip' ? 'Reden' : 'Opmerking', note), fld('Wie', by.el), fld('Datum en tijd', when), isClean ? fld('Foto (optioneel)', photoPicker(ph)) : null,
      existing ? fld('Reden van correctie', reason, 'De oorspronkelijke invoer blijft bewaard in de geschiedenis.') : null, err,
      h('button', { class: 'btn primary big', onclick: async () => {
        if (status === 'skip' && !note.value.trim()) { err.textContent = 'Geef een reden voor het overslaan.'; return; }
        if (!by.value) { err.textContent = 'Vul in wie dit heeft gedaan.'; return; }
        if (existing && !reason.value.trim()) { err.textContent = 'Geef een reden voor de correctie.'; return; }
        const f = { by: by.value, at: fromLocalInput(when.value), method: method.value.trim(), product: prod.value.trim(), taskType: isClean ? typeSel.value : task.type, rinse: rinse.checked, photoIds: ph.ids,
          note: status === 'skip' ? '' : note.value.trim(), reason: status === 'skip' ? note.value.trim() : '' };
        if (existing) { await M.correctRecord(existing, { ...f, status }, reason.value.trim(), by.value); }
        else {
          const rec = await recordTask(task, status, ctx, f);
          if (status === 'nok') {
            const dev = { id: uid(), type: task.kind === 'schoonmaak' ? 'Schoonmaak niet uitgevoerd' : 'Ander probleem', at: rec.at, what: `${M.taskTitle(task)}: niet in orde. ${f.note}`, equipmentId: task.equipmentId || '', equipmentName: task.equipmentId ? M.eqName(task.equipmentId) : '', jobId: ctx.jobId || '', productIds: [], recordId: rec.id, status: 'open', durationMin: null, durationUnknown: true, cause: '', action: '', handling: '', handlingNote: '', followUp: '', followUpIds: [], by: by.value, notes: '', photoIds: [], revisions: [], createdAt: new Date().toISOString(), ex: !!ctx.ex };
            await save('deviations', dev); rec.deviationId = dev.id; await save('records', rec); close(); refresh(); deviationSheet(dev.id); await rememberPerson(by.value); return;
          }
        }
        await rememberPerson(by.value); close(); refresh(); toast('Opgeslagen', 'ok');
      } }, 'Opslaan'));
  });
}
// Eén taakregel met snelle knoppen
export function taskRow(task, rec, ctx, { showMoment = false, status = null } = {}) {
  const det = [task.method, task.product ? 'middel: ' + task.product : '', task.rinse ? 'naspoelen' : ''].filter(Boolean).join(' · ');
  const done = rec && rec.status;
  const cls = 'trow ' + (done ? rec.status : 'todo');
  const left = h('div', { class: 'trow-main' },
    h('div', { class: 'trow-title' }, M.taskTitle(task)),
    det ? h('div', { class: 'small muted' }, det) : null,
    status?.label && !done ? h('div', { class: 'small muted' }, status.label) : null,
    done ? h('div', { class: 'small' }, statusBadge(rec), ` ${fmtDT(rec.at)} · ${rec.by || '?'}`, rec.revisions?.length ? ' · gecorrigeerd' : '', rec.reason ? ' · ' + rec.reason : '', rec.note ? ' · ' + rec.note : '') : null);
  const btns = done
    ? h('div', { class: 'trow-btns' }, h('button', { class: 'btn small', onclick: () => detailSheet(task, ctx, rec.status, rec) }, 'Wijzig'),
        rec.status !== 'ok' ? h('button', { class: 'btn small primary', onclick: () => M.taskRecord && quickOk(task, ctx) }, '✓ Alsnog in orde') : null)
    : h('div', { class: 'trow-btns' },
        h('button', { class: 'btn ok', onclick: () => quickOk(task, ctx) }, '✓ In orde'),
        h('button', { class: 'btn small', title: 'Niet in orde', onclick: () => detailSheet(task, ctx, 'nok') }, '✗'),
        h('button', { class: 'btn small', title: 'Overslaan', onclick: () => detailSheet(task, ctx, 'skip') }, 'Sla over'),
        task.kind === 'schoonmaak' ? h('button', { class: 'btn small', title: 'Met details en foto', onclick: () => detailSheet(task, ctx, 'ok') }, '＋') : null);
  return h('div', { class: cls }, left, btns);
}
export async function bulkOk(tasks, ctx) {
  if (!tasks.length) return;
  if (!(await confirmDlg(`Je bevestigt dat je de ${tasks.length} openstaande punten hierboven daadwerkelijk hebt gecontroleerd en dat ze in orde zijn.`, { ok: 'Ja, alles in orde', title: 'Alles in orde?' }))) return;
  for (const t of tasks) await recordTask(t, 'ok', ctx);
  refresh(); toast('Alles afgevinkt', 'ok');
}
export function equipmentStatusBadge(eq) {
  return badge(M.EQ_STATUS[eq.status] || eq.status, eq.status === 'actief' ? 'ok' : 'muted');
}
