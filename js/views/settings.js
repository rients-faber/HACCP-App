import { S, save, resetAll, allFiles } from '../db.js';
import * as M from '../model.js';
import { h, fld, inp, sel, badge, callout, toast, confirmDlg, openSheet, fmtDate, fmtDT, daysBetween, toggle } from '../util.js';
import { refresh, photoPicker } from '../ui.js';
import { downloadBackup, shareBackup, parseBackup, summarize, restore } from '../backup.js';
import { removeExamples } from '../seed.js';

let lastHash = '';
const card = (id, title, ...kids) => h('section', { class: 'card', id: 's-' + id }, h('h2', {}, title), ...kids);
const saveBtn = fn => h('button', { class: 'btn primary', onclick: async () => { await fn(); await save('settings', S.settings); toast('Opgeslagen', 'ok'); refresh(); } }, 'Opslaan');
const list = s => s.split(/[,\n]/).map(x => x.trim()).filter(Boolean);

export function render(parts) {
  const s = S.settings; const page = h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Instellingen'), h('p', { class: 'muted' }, 'Alles is later te wijzigen'))));
  // Bedrijf
  const company = inp({ value: s.company }), owner = inp({ value: s.owner }), persons = inp({ value: (s.persons || []).join(', '), placeholder: 'Andere medewerkers, gescheiden met komma' }), thermo = inp({ value: (s.thermometers || []).join(', '), placeholder: 'Bijv. Thermometer 1, Insteekthermometer rood' });
  page.append(card('bedrijf', 'Bedrijf en mensen', fld('Bedrijfsnaam', company), fld('Jouw naam (verantwoordelijke)', owner), fld('Andere medewerkers', persons), fld('Thermometers (naam of nummer)', thermo, 'Zorg dat je thermometer geschikt is en regelmatig wordt gecontroleerd volgens je plan.'),
    saveBtn(() => { s.company = company.value.trim(); s.owner = owner.value.trim(); s.persons = list(persons.value); s.thermometers = list(thermo.value); if (!s.lastPerson) s.lastPerson = s.owner; })));
  s.owns = s.owns || { koffie: true, ijs: true, hotdog: true };
  page.append(card('karren', 'Karren', h('p', { class: 'small muted' }, '“In gebruik” bepaalt welke periodieke schoonmaak nu getoond wordt (bijv. ijs in de zomer, hotdogs in de winter).'),
    M.CARTS.map(c => h('div', { class: 'plan-row' }, h('div', { class: 'plan-main' }, h('b', {}, c.icon + ' ' + c.name)), toggle('Heb ik', s.owns[c.id], async v => { s.owns[c.id] = v; await save('settings', s); refresh(); }), toggle('In gebruik', s.carts[c.id], async v => { s.carts[c.id] = v; await save('settings', s); refresh(); })))));
  // Plan
  const pl = s.plan; const type = sel([['', '— nog niet gekozen —'], ['hygienecode', 'Goedgekeurde hygiënecode'], ['eigen', 'Eigen voedselveiligheidsplan']], pl.type);
  const pname = inp({ value: pl.name, placeholder: 'Naam van de hygiënecode of het plan' }), pver = inp({ value: pl.version }), pdate = inp({ type: 'date', value: pl.date }), presp = inp({ value: pl.responsible || s.owner }), pdoc = inp({ value: pl.docRef, placeholder: 'Link of verwijzing (bijv. “map in kast”, of web-adres)' });
  const pins = h('textarea', { rows: 5, placeholder: 'Eigen werkinstructies (in je eigen woorden). Kopieer geen auteursrechtelijk beschermde tekst uit een code.' }, pl.instructions); const ph = { ids: [...(pl.fileIds || [])] };
  page.append(card('plan', 'Hygiënecode of voedselveiligheidsplan', !pl.name ? callout('warn', 'Je gebruikt nog geen hygiënecode of plan. Kies een passende, door de NVWA goedgekeurde hygiënecode voor jouw branche of schrijf een eigen voedselveiligheidsplan – en pas dat daadwerkelijk toe. Zie ', h('a', { href: '#/bronnen' }, 'Regels en bronnen'), '.') : null,
    fld('Soort', type), fld('Naam', pname), h('div', { class: 'two' }, fld('Versie', pver), fld('Datum', pdate)), fld('Verantwoordelijke', presp), fld('Document of verwijzing', pdoc), fld('Eigen werkinstructies', pins), fld('Eigen documenten (pdf of foto)', photoPicker(ph, { label: 'Document toevoegen', accept: 'application/pdf,image/*', docs: true })),
    saveBtn(() => { s.plan = { type: type.value, name: pname.value.trim(), version: pver.value.trim(), date: pdate.value, responsible: presp.value.trim(), docRef: pdoc.value.trim(), instructions: pins.value.trim(), fileIds: ph.ids }; })));
  // Melk
  const milk = sel([['', '— nog niet ingevuld —'], ['koel', 'Gekoeld bewaren (koelkast of koelbox met temperatuurcontrole)'], ['etiket', 'Ongekoeld, alleen als het etiket dat toestaat'], ['anders', 'Anders']], s.milk.method); const mt = h('textarea', { rows: 2, placeholder: 'Toelichting: hoe bewaar je geopende melk en chocolademelk tijdens een klus?' }, s.milk.text);
  page.append(card('melk', 'Geopende melk en chocolademelk', callout('info', 'Ongeopende houdbare producten bewaar je volgens het etiket. Voor geopende producten geldt het bewaarvoorschrift op de verpakking. De app gaat er niet van uit dat geopende melk ongekoeld veilig blijft.'), fld('Hoe bewaar je geopende producten tijdens een klus?', milk), fld('Toelichting', mt),
    saveBtn(async () => {
      s.milk = { method: milk.value, text: mt.value.trim() };
      if (milk.value === 'koel' && !S.equipment.some(e => e.id === 'eq_koelbox_melk')) await (await import('../db.js')).save('equipment', { id: 'eq_koelbox_melk', name: 'Koeling / koelbox geopende melk', cart: 'koffie', kind: 'koeling', status: 'actief', location: '', note: '', temp: { ...M.TEMP_NONE, enabled: true, kind: 'ruimte', max: s.defaults.chilledMax, onJob: true } });
    })));
  // Hotdog
  const hd = s.hotdog; const f = k => h('textarea', { rows: 2, value: hd[k] }, hd[k]);
  const o = f('opwarmen'), w = f('warmhouden'), a = f('afbakken'), b = inp({ value: hd.bron });
  page.append(card('hotdog', 'Hotdogs: productvoorschrift', callout('info', 'De app gaat niet uit van een vaste kerntemperatuur of bereidingstijd. Leg vast wat het productvoorschrift en jouw hygiënecode zeggen. De temperatuur van het water of de stand van het apparaat is niet automatisch de kerntemperatuur van de worst.'),
    fld('Opwarmen volgens productvoorschrift en mijn plan', o), fld('Warmhouden van producten die klaar zijn om te serveren', w), fld('Kort afbakken op de rollenmachine', a), fld('Bron (etiket / code / hoofdstuk)', b), saveBtn(() => { s.hotdog = { opwarmen: o.value.trim(), warmhouden: w.value.trim(), afbakken: a.value.trim(), bron: b.value.trim() }; })));
  const d = s.defaults; const dF = inp({ value: d.freezerMax, inputmode: 'decimal' }), dC = inp({ value: d.chilledMax, inputmode: 'decimal' }), dH = inp({ value: d.hotMin, inputmode: 'decimal' });
  page.append(card('start', 'Startwaarden temperatuur', callout('info', 'Algemene uitgangspunten. Volg altijd het etiket en je gekozen hygiënecode of plan. Een wijziging hier geldt voor nieuwe apparaten; bestaande apparaten pas je aan bij Apparatuur.'),
    fld('Diepvries: maximaal (°C)', dF), fld('Gekoeld bederfelijk: maximaal (°C)', dC, 'Als geen strenger productvoorschrift geldt.'), fld('Warmhouden voldoende verhitte producten: minimaal (°C)', dH),
    saveBtn(() => { const n = x => Number(String(x.value).replace(',', '.')); s.defaults = { freezerMax: n(dF), chilledMax: n(dC), hotMin: n(dH) }; })));
  const sign = h('textarea', { rows: 2 }, s.sign);
  page.append(card('bordje', 'Allergenenbordje', fld('Tekst', sign), h('div', { class: 'row-btns' }, saveBtn(() => { s.sign = sign.value.trim() || M.DEFAULT_SIGN; }), h('a', { class: 'btn', href: '#/producten/allergenen' }, 'Afdrukken'))));
  page.append(backupCard(), installCard(), dataCard());
  page.append(h('p', { class: 'small muted' }, h('a', { href: '#/bronnen' }, 'Regels en bronnen'), ' · HACCP-logboek versie 1.0 · eigen hulpmiddel, geen wettelijke goedkeuring'));
  const id = parts[0];
  if (id && location.hash !== lastHash) { lastHash = location.hash; setTimeout(() => document.getElementById('s-' + id)?.scrollIntoView({ block: 'start' }), 80); }
  return page;
}

function backupCard() {
  const s = S.settings; const bd = s.lastBackupAt ? daysBetween(s.lastBackupAt, new Date()) : null;
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (f) restoreFlow(f); } });
  return card('backup', 'Back-up en herstel',
    callout(bd == null || bd >= s.backupDays ? 'warn' : 'ok', bd == null ? 'Er is nog geen back-up gemaakt.' : `Laatste back-up: ${fmtDT(s.lastBackupAt)} (${bd} dagen geleden).`),
    callout('info', h('b', {}, 'Je gegevens staan alleen op dit apparaat. '), 'iPhone en MacBook synchroniseren niet automatisch. Wil je ze delen? Maak hier een back-up en zet hem op het andere apparaat terug (zie hieronder). Een back-up bevat ook foto’s en documenten.'),
    h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: async () => { try { const n = await downloadBackup(); toast(`Back-up gemaakt (${(n / 1048576).toFixed(1)} MB). Check je Downloads.`, 'ok'); refresh(); } catch (e) { toast('Back-up mislukt: ' + e.message, 'bad'); } } }, '⬇ Back-up downloaden'),
      navigator.canShare ? h('button', { class: 'btn', onclick: async () => { try { if (!(await shareBackup())) toast('Delen wordt hier niet ondersteund; gebruik downloaden.', 'bad'); else refresh(); } catch (e) { if (e.name !== 'AbortError') toast('Delen mislukt: ' + e.message, 'bad'); } } }, '📤 Delen (AirDrop / Bestanden)') : null,
      h('button', { class: 'btn', onclick: () => file.click() }, '⬆ Back-up terugzetten…')), file,
    fld('Herinner mij elke … dagen aan een back-up', (() => { const i = inp({ type: 'number', min: 1, value: s.backupDays }); i.onchange = async () => { s.backupDays = Math.max(1, parseInt(i.value) || 14); await save('settings', s); }; return i; })()),
    h('details', {}, h('summary', {}, 'Gegevens overzetten tussen iPhone en MacBook'), h('ol', {}, h('li', {}, 'Op het ene apparaat: ', h('b', {}, 'Back-up downloaden'), ' (iPhone: kies “Delen” en stuur via AirDrop naar je MacBook, of bewaar in Bestanden/iCloud Drive).'), h('li', {}, 'Op het andere apparaat: ', h('b', {}, 'Back-up terugzetten…'), ' en kies het bestand.'), h('li', {}, 'Kies “Samenvoegen” om alleen nieuwe gegevens toe te voegen, of “Vervangen” om alles te overschrijven. De app laat eerst zien wat er gebeurt.'), h('li', {}, 'Let op: werk je op beide apparaten tegelijk, dan moet je zelf samenvoegen; er is geen automatische synchronisatie.'))));
}
async function restoreFlow(f) {
  let obj; try { obj = await parseBackup(f); } catch (e) { toast(e.message, 'bad'); return; }
  const sm = summarize(obj);
  openSheet('Back-up terugzetten', close => {
    const mode = { v: 'voeg_toe' }; const ack = h('input', { type: 'checkbox' }); const err = h('div', { class: 'err' });
    const mk = (v, t, d) => { const r = h('input', { type: 'radio', name: 'rm', checked: mode.v === v, onchange: () => { mode.v = v; ackW.hidden = v !== 'vervang'; } }); return h('label', { class: 'radio' }, r, h('span', {}, h('b', {}, t), h('small', {}, d))); };
    const ackW = h('label', { class: 'inline-cb', hidden: true }, ack, ' Ik begrijp dat alle huidige gegevens op dit apparaat worden vervangen.');
    return h('div', { class: 'form' }, h('p', {}, `Back-up van ${fmtDT(sm.createdAt)} bevat:`), h('ul', { class: 'plain' }, sm.counts.map(([l, n]) => h('li', {}, `${l}: ${n}`))),
      callout('warn', 'Er wordt niets gewijzigd voordat je hieronder bevestigt.'),
      mk('voeg_toe', 'Samenvoegen (aanbevolen)', 'Voegt alleen gegevens toe die hier nog niet bestaan. Bestaande gegevens blijven ongewijzigd.'), mk('vervang', 'Alles vervangen', 'Wist ALLE huidige gegevens op dit apparaat en zet de back-up ervoor in de plaats.'), ackW,
      h('button', { class: 'btn', onclick: () => downloadBackup().then(() => toast('Back-up van huidige gegevens gemaakt'))}, '⬇ Eerst back-up van huidige gegevens'), err,
      h('button', { class: 'btn primary big', onclick: async () => {
        if (mode.v === 'vervang' && !ack.checked) { err.textContent = 'Vink aan dat je begrijpt dat alles wordt vervangen.'; return; }
        try { const r = await restore(obj, mode.v); close(); toast(mode.v === 'vervang' ? 'Back-up teruggezet (alles vervangen)' : `Samengevoegd: ${r.added} toegevoegd, ${r.kept} bestonden al`, 'ok'); location.hash = '#/vandaag'; refresh(); }
        catch (e) { err.textContent = 'Terugzetten mislukt: ' + e.message; }
      } }, 'Terugzetten'));
  });
}

function installCard() {
  const sw = 'serviceWorker' in navigator; const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return card('install', 'Installeren, offline en herinneringen',
    h('p', {}, 'Status: ', badge(standalone ? 'Geïnstalleerd als app' : 'In de browser', standalone ? 'ok' : 'muted'), ' ', badge(sw && secure ? 'Offline-gebruik mogelijk' : 'Offline niet beschikbaar op dit adres (HTTPS nodig)', sw && secure ? 'ok' : 'warn'), ' ', badge(navigator.onLine ? 'Online' : 'Offline', navigator.onLine ? 'muted' : 'warn')),
    h('details', {}, h('summary', {}, 'Op het beginscherm van je iPhone zetten'), h('ol', {}, h('li', {}, 'Open de app-link in ', h('b', {}, 'Safari'), ' (niet in een andere app).'), h('li', {}, 'Tik op het deel-icoon (vierkantje met pijl).'), h('li', {}, 'Kies ', h('b', {}, 'Zet op beginscherm'), ' en tik op Voeg toe.'), h('li', {}, 'Open de app voortaan via het icoon. Open hem één keer met internet, dan werkt hij daarna ook zonder.'))),
    h('details', {}, h('summary', {}, 'MacBook'), h('p', {}, 'Safari: Bestand › Voeg toe aan Dock. Chrome: installeer-icoon in de adresbalk. Of gebruik de app gewoon in een tabblad.')),
    callout('info', h('b', {}, 'Waarom HTTPS? '), 'Offline gebruik en installeren werken alleen via een beveiligd adres (https://) of op localhost. Zie de uitleg in de README voor hosting (bijv. GitHub Pages of Netlify). Gegevens horen bij één adres: gebruik steeds hetzelfde adres.'),
    callout('warn', h('b', {}, 'Herinneringen: '), 'De app kan geen betrouwbare meldingen op de achtergrond sturen (zeker niet op iPhone zonder server). Herinneringen en openstaande punten zie je alleen als je de app opent (Vandaag › Aandacht nodig). Zet zo nodig een eigen alarm op je telefoon.'),
    h('p', { class: 'small muted' }, 'Safari kan lokale gegevens van websites na lange tijd zonder gebruik wissen; een app op het beginscherm is daar beter tegen beschermd. Maak daarom regelmatig een back-up.'));
}

function dataCard() {
  const hasEx = S.records.some(r => r.ex) || S.products.some(p => p.ex) || S.jobs.some(j => j.ex);
  return card('gegevens', 'Gegevens',
    hasEx ? h('div', {}, callout('info', 'Voorbeeldgegevens aanwezig (gemarkeerd als VOORBEELD).'), h('button', { class: 'btn', onclick: async () => { if (await confirmDlg('Alle voorbeeldgegevens verwijderen? Je eigen gegevens blijven staan.', { ok: 'Verwijderen' })) { await removeExamples(); refresh(); toast('Voorbeeldgegevens verwijderd'); } } }, 'Voorbeeldgegevens verwijderen')) : h('p', { class: 'muted' }, 'Geen voorbeeldgegevens aanwezig.'),
    h('div', { class: 'row-btns' }, h('button', { class: 'btn danger', onclick: async () => {
      if (!(await confirmDlg('ALLE gegevens op dit apparaat worden gewist (registraties, producten, instellingen, foto’s). Maak eerst een back-up! Dit kan niet ongedaan worden gemaakt.', { ok: 'Alles wissen', danger: true, title: 'Alles wissen?' }))) return;
      if (!(await confirmDlg('Echt alles wissen en opnieuw beginnen?', { ok: 'Ja, wis alles', danger: true }))) return;
      await resetAll(); await save('settings', M.defaultSettings()); location.hash = '#/setup'; refresh();
    } }, 'Alles wissen en opnieuw beginnen')));
}
