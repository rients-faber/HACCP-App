import { S, save } from '../db.js';
import * as M from '../model.js';
import { h, fld, inp, sel, callout, toggle, toast, today } from '../util.js';
import { applySetup } from '../seed.js';
import { refresh } from '../ui.js';

const PRODUCT_CHOICES = ['Koffie', 'Houdbare melk', 'Houdbare chocolademelk', 'Steekijs', 'Wafels', 'Broodjes', 'Hotdogs', 'Sauzen', 'Toppings'];
const A = { step: 0, company: '', owner: '', owns: { koffie: true, ijs: true, hotdog: true }, carts: { koffie: true, ijs: false, hotdog: true }, vrKar: 'actief', vr1: 'actief', vr2: 'leeg_uit', loc1: '', loc2: '', milk: '', milkText: '',
  products: [...PRODUCT_CHOICES], suppliers: '', planType: '', planName: '', planVersion: '', planDate: '', planResp: '', planDoc: '', freqThuis: 7, freqSchoon: 7, freqThuisSchoon: 90, example: false };
const STEPS = ['Welkom', 'Bedrijf', 'Karren en vriezers', 'Geopende melk', 'Producten', 'Hygiënecode', 'Frequenties', 'Klaar'];

export function render() {
  if (S.settings.setupDone) { location.replace('#/vandaag'); return h('div'); }
  const body = h('div', { class: 'setup-card' });
  const draw = () => { body.replaceChildren(step()); window.scrollTo(0, 0); };
  const next = () => { A.step++; draw(); }, back = () => { A.step--; draw(); };
  const nav = (nextLabel = 'Volgende ›', onNext) => h('div', { class: 'row-btns sticky' }, A.step > 0 ? h('button', { class: 'btn', onclick: back }, '‹ Terug') : null, h('button', { class: 'btn primary big', onclick: () => { if (onNext && onNext() === false) return; next(); } }, nextLabel));
  function step() {
    const st = A.step;
    const prog = h('div', { class: 'progbar' }, h('div', { style: `width:${(st + 1) / STEPS.length * 100}%` }), h('span', {}, `Stap ${st + 1} van ${STEPS.length}: ${STEPS[st]}`));
    if (st === 0) return h('div', {}, prog, h('h1', {}, 'Welkom bij je HACCP-logboek'), h('p', {}, 'In een paar minuten richt je de app in. Alles is later te wijzigen.'),
      callout('warn', h('b', {}, 'Belangrijk: '), 'deze app helpt je registreren, maar maakt je niet automatisch HACCP-gecertificeerd of wettelijk goedgekeurd. Je moet zelf een passende, goedgekeurde hygiënecode kiezen of een eigen voedselveiligheidsplan maken én toepassen. Je kunt dat straks invullen; tot die tijd blijft het als aandachtspunt staan.'),
      callout('info', 'Je gegevens blijven op dit apparaat (geen account nodig). iPhone en MacBook delen niets automatisch; je zet gegevens over met een back-up.'),
      h('div', { class: 'row-btns' }, h('button', { class: 'btn primary big', onclick: next }, 'Beginnen ›')));
    if (st === 1) { const c = inp({ value: A.company, placeholder: 'Naam van je bedrijf' }), o = inp({ value: A.owner, placeholder: 'Jouw naam' }); return h('div', {}, prog, h('div', { class: 'form' }, fld('Naam van je bedrijf', c), fld('Jouw naam', o, 'Wordt standaard ingevuld bij registraties.')), nav('Volgende ›', () => { A.company = c.value.trim(); A.owner = o.value.trim(); if (!A.owner) { toast('Vul je naam in', 'bad'); return false; } })); }
    if (st === 2) {
      const vs = (k, l, loc) => h('div', { class: 'card inner' }, h('b', {}, l), (() => { const s = sel(Object.entries(M.EQ_STATUS), A[k]); s.onchange = () => A[k] = s.value; return fld('Status', s); })(), loc ? (() => { const i = inp({ value: A['loc' + k.slice(2)], placeholder: 'Waar staat hij? (bijv. garage)' }); i.oninput = () => A['loc' + k.slice(2)] = i.value; return fld('Locatie', i); })() : null);
      return h('div', {}, prog, h('h2', {}, 'Welke karren heb je?'), M.CARTS.map(c => h('div', { class: 'plan-row' }, h('div', { class: 'plan-main' }, h('b', {}, c.icon + ' ' + c.name)), toggle('Heb ik', A.owns[c.id], v => A.owns[c.id] = v), toggle('Nu in gebruik', A.carts[c.id], v => A.carts[c.id] = v))),
        h('p', { class: 'small muted' }, 'De ijskar en hotdogkar zijn dezelfde multifunctionele kar, in een ander seizoen.'),
        h('h2', {}, 'Vriezers'), h('p', { class: 'small muted' }, 'Een lege, uitgeschakelde vriezer krijgt geen temperatuurcontrole. Een vriezer met producten blijft gecontroleerd, ook zonder klus. Namen en aantal pas je later aan.'),
        vs('vrKar', 'Vriezer in de ijskar'), vs('vr1', 'Vriezer thuis 1', true), vs('vr2', 'Vriezer thuis 2', true), nav());
    }
    if (st === 3) { const m = sel([['', 'Weet ik nog niet'], ['koel', 'Gekoeld (koelkast of koelbox met temperatuurcontrole)'], ['etiket', 'Ongekoeld, alleen als het etiket dat toestaat'], ['anders', 'Anders']], A.milk); const t = h('textarea', { rows: 2, placeholder: 'Toelichting (optioneel)' }, A.milkText);
      return h('div', {}, prog, h('h2', {}, 'Hoe bewaar je geopende melk en chocolademelk tijdens een klus?'), callout('info', 'Ongeopende houdbare melk bewaar je volgens het etiket. Voor geopende producten geldt het bewaarvoorschrift op de verpakking. De app neemt niet aan dat geopende melk ongekoeld veilig blijft.'), h('div', { class: 'form' }, fld('Werkwijze', m), fld('Toelichting', t)), A.owns.koffie ? null : h('p', { class: 'muted' }, 'Je hebt geen koffiekar aangevinkt; je kunt dit overslaan.'), nav('Volgende ›', () => { A.milk = m.value; A.milkText = t.value; })); }
    if (st === 4) { const chosen = new Set(A.products); const sp = h('textarea', { rows: 2, placeholder: 'Leveranciers, gescheiden met komma of nieuwe regel' }, A.suppliers);
      return h('div', {}, prog, h('h2', {}, 'Producten'), h('p', { class: 'small muted' }, 'Je legt alleen de namen aan; allergenen staan op “onbekend” tot je ze invult vanaf het etiket.'), h('div', { class: 'chips-sel' }, PRODUCT_CHOICES.map(p => { const b = h('button', { type: 'button', class: 'chip sel' + (chosen.has(p) ? ' on' : ''), onclick: () => { chosen.has(p) ? chosen.delete(p) : chosen.add(p); b.classList.toggle('on'); } }, p); return b; })), h('div', { class: 'form' }, fld('Leveranciers', sp)), nav('Volgende ›', () => { A.products = [...chosen]; A.suppliers = sp.value; })); }
    if (st === 5) { const t = sel([['', 'Nog niet gekozen'], ['hygienecode', 'Ik gebruik een goedgekeurde hygiënecode'], ['eigen', 'Ik gebruik een eigen voedselveiligheidsplan']], A.planType); const n = inp({ value: A.planName, placeholder: 'Naam van de code of het plan' }), v = inp({ value: A.planVersion }), d = inp({ type: 'date', value: A.planDate }), r = inp({ value: A.planResp || A.owner }), doc = inp({ value: A.planDoc, placeholder: 'Link of verwijzing' });
      return h('div', {}, prog, h('h2', {}, 'Hygiënecode of voedselveiligheidsplan'), callout('warn', 'Je gebruikt nog geen formele hygiënecode? Dan moet je een passende goedgekeurde code kiezen of een eigen plan maken en toepassen. Zoek bij de NVWA naar “hygiënecodes per branche”. Je kunt dit nu overslaan; het blijft dan als openstaand punt zichtbaar. (Eigen documenten voeg je later toe bij Instellingen.)'), h('div', { class: 'form' }, fld('Wat gebruik je?', t), fld('Naam', n), h('div', { class: 'two' }, fld('Versie', v), fld('Datum', d)), fld('Verantwoordelijke', r), fld('Document of verwijzing', doc)),
        nav('Volgende ›', () => { A.planType = t.value; A.planName = n.value.trim(); A.planVersion = v.value.trim(); A.planDate = d.value; A.planResp = r.value.trim(); A.planDoc = doc.value.trim(); })); }
    if (st === 6) { const a = inp({ type: 'number', min: 0, value: A.freqThuis }), b = inp({ type: 'number', min: 1, value: A.freqSchoon }), c = inp({ type: 'number', min: 1, value: A.freqThuisSchoon });
      return h('div', {}, prog, h('h2', {}, 'Controle- en schoonmaakfrequenties'), callout('warn', 'Dit zijn startwaarden, géén wettelijke verplichting. Stem ze af op je hygiënecode en werkwijze. Je past alles later aan.'), h('div', { class: 'form' }, fld('Thuisvriezers met producten meten: elke … dagen', a), fld('Koffiemolens e.d. reinigen: elke … dagen', b), fld('Thuisvriezers schoonmaken: elke … dagen', c)),
        nav('Volgende ›', () => { A.freqThuis = Math.max(0, parseInt(a.value) || 0); A.freqSchoon = Math.max(1, parseInt(b.value) || 7); A.freqThuisSchoon = Math.max(1, parseInt(c.value) || 90); })); }
    const ex = [['nee', 'Leeg beginnen (aanbevolen voor dagelijks gebruik)'], ['ja', 'Met voorbeeldgegevens (om de app uit te proberen)']];
    return h('div', {}, prog, h('h2', {}, 'Bijna klaar'), h('p', {}, 'Wil je voorbeeldgegevens? Die zijn duidelijk gemarkeerd en tellen niet mee als echte controles. Je kunt ze later verwijderen.'),
      ex.map(([v, l]) => h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'ex', checked: (v === 'ja') === A.example, onchange: () => A.example = v === 'ja' }), h('span', {}, h('b', {}, l)))),
      h('div', { class: 'row-btns sticky' }, h('button', { class: 'btn', onclick: back }, '‹ Terug'), h('button', { class: 'btn primary big', onclick: async (e) => { e.target.disabled = true; await finish(); } }, 'App inrichten ✓')));
  }
  draw();
  return h('div', { class: 'page narrow' }, body);
}
async function finish() {
  const lines = A.suppliers.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
  await applySetup({ company: A.company, owner: A.owner, owns: A.owns, carts: A.carts, vrKar: A.vrKar, vr1: A.vr1, vr2: A.vr2, loc1: A.loc1, loc2: A.loc2, milk: A.milk, milkText: A.milkText, products: A.products, suppliers: lines,
    plan: { type: A.planType, name: A.planName, version: A.planVersion, date: A.planDate, responsible: A.planResp, docRef: A.planDoc, instructions: '', fileIds: [] }, freqThuis: A.freqThuis, freqSchoon: A.freqSchoon, freqThuisSchoon: A.freqThuisSchoon, example: A.example });
  toast('Klaar! Je kunt alles later wijzigen.', 'ok'); location.hash = '#/vandaag';
}
