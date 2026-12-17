import { S, save, remove } from '../db.js';
import * as M from '../model.js';
import { newProduct } from '../seed.js';
import { h, uid, today, fld, inp, sel, badge, callout, openSheet, confirmDlg, toast, fmtDate, parseNum, printNode, dayKey } from '../util.js';
import { refresh, photoPicker, gallery } from '../ui.js';

export function render(parts) {
  const tab = parts[0] || 'producten';
  const tabs = [['producten', 'Producten'], ['voorraad', 'Voorraad'], ['leveranciers', 'Leveranciers'], ['allergenen', 'Allergenenoverzicht']];
  const page = h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Producten en allergenen'), h('p', { class: 'muted' }, 'Gebaseerd op etiket of leveranciersinformatie – nooit op de productnaam alleen'))),
    h('div', { class: 'tabs' }, tabs.map(([id, l]) => h('a', { href: '#/producten/' + id, class: tab === id ? 'on' : '' }, l))));
  page.append({ producten: products, voorraad: stock, leveranciers: suppliers, allergenen: allergenSheetView }[tab]());
  return page;
}

function allergenChips(p) {
  const { ja, onb } = M.allergenSummary(p);
  return h('div', {}, ja.length ? h('div', {}, h('span', { class: 'small' }, 'Bevat: '), ja.map(k => badge(M.allergenLabel(k), 'bad'))) : null,
    onb.length ? h('div', {}, h('span', { class: 'small' }, onb.length === 14 ? '' : 'Onbekend: '), onb.length === 14 ? badge('Allergenen: alles nog onbekend', 'warn') : onb.map(k => badge(M.allergenLabel(k) + ' ?', 'warn'))) : null,
    !ja.length && !onb.length ? badge('Geen allergenen volgens gecontroleerde bron', 'ok') : null);
}
function products() {
  const box = h('div'); const q = inp({ type: 'search', placeholder: 'Zoek product…' });
  const list = h('div'); const draw = () => {
    const rows = S.products.filter(p => (p.name + p.brand + p.category).toLowerCase().includes(q.value.toLowerCase())).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    list.replaceChildren(...(rows.length ? rows.map(p => h('div', { class: 'prod', onclick: () => productSheet(p) }, h('div', { class: 'prod-h' }, h('b', {}, p.name || '(zonder naam)'), p.ex ? badge('VOORBEELD', 'warn') : null, p.composite ? badge('samengesteld', 'muted') : null, p.forSale === false ? badge('niet te koop', 'muted') : null), h('div', { class: 'small muted' }, [p.category, p.brand, M.supplierName(p.supplierId)].filter(Boolean).join(' · ')), allergenChips(p),
      p.checkedOn ? h('div', { class: 'small muted' }, `Gecontroleerd ${fmtDate(p.checkedOn)}${p.source ? ' · bron: ' + p.source : ''}`) : h('div', { class: 'small muted' }, 'Nog niet gecontroleerd'))) : [h('p', { class: 'muted' }, 'Geen producten.')]));
  };
  q.oninput = draw; draw();
  box.append(h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: () => productSheet() }, '+ Product toevoegen')), q, list); return box;
}
export function productSheet(prod) {
  openSheet(prod ? 'Product' : 'Nieuw product', close => {
    const p = prod || newProduct();
    const name = inp({ value: p.name, placeholder: 'Productnaam' }), brand = inp({ value: p.brand, placeholder: 'Merk' });
    const cat = sel(M.PRODUCT_CATS, p.category), sup = sel([['', '—'], ...S.suppliers.map(s => [s.id, s.name])], p.supplierId);
    const source = inp({ value: p.source, placeholder: 'Bron: etiket, leveranciersfiche, …' }), checked = inp({ type: 'date', value: p.checkedOn });
    const cross = h('textarea', { rows: 2, placeholder: 'Bijv. “kan sporen van noten bevatten”' }, p.crossNote);
    const forSale = h('input', { type: 'checkbox', checked: p.forSale !== false }), comp = h('input', { type: 'checkbox', checked: !!p.composite });
    const ph = { ids: [...(p.photoIds || [])] };
    const al = JSON.parse(JSON.stringify(p.allergens));
    const grid = h('div', { class: 'alg-grid' });
    const drawAl = () => grid.replaceChildren(...M.ALLERGENS.map(([k, l]) => {
      const a = al[k]; const set = s => { a.s = s; drawAl(); };
      const types = k === 'gluten' ? M.GLUTEN_TYPES : k === 'noten' ? M.NUT_TYPES : null;
      return h('div', { class: 'alg ' + a.s }, h('div', { class: 'alg-n' }, l),
        h('div', { class: 'seg3' }, [['ja', 'Aanwezig'], ['nee', 'Niet aanwezig'], ['onbekend', 'Onbekend']].map(([s, t]) => h('button', { type: 'button', class: 'seg-b ' + s + (a.s === s ? ' on' : ''), onclick: () => set(s) }, t))),
        a.s === 'ja' && types ? h('div', { class: 'chips-sel' }, types.map(t => { const b = h('button', { type: 'button', class: 'chip sel' + (a.detail.includes(t) ? ' on' : ''), onclick: () => { a.detail = a.detail.includes(t) ? a.detail.filter(x => x !== t) : [...a.detail, t]; b.classList.toggle('on'); } }, t); return b; })) : null);
    }));
    drawAl();
    const compBox = h('div', { class: 'chips-sel' }); const cs = new Set(p.components || []);
    const drawComp = () => { compBox.replaceChildren(...S.products.filter(x => x.id !== p.id && (!x.composite)).map(x => { const b = h('button', { type: 'button', class: 'chip sel' + (cs.has(x.id) ? ' on' : ''), onclick: () => { cs.has(x.id) ? cs.delete(x.id) : cs.add(x.id); b.classList.toggle('on'); } }, x.name); return b; })); };
    drawComp();
    const compWrap = h('div', {}, callout('info', 'Kies de ingrediënten (bijv. worst, broodje, saus). De allergenen worden samengevoegd; zodra één ingrediënt onbekend is, blijft dat zichtbaar als onbekend.'), compBox);
    const allBtns = h('div', { class: 'row-btns' }, h('button', { type: 'button', class: 'btn small', onclick: () => { for (const k in al) al[k] = { s: 'onbekend', detail: [] }; drawAl(); } }, 'Alles onbekend'),
      h('button', { type: 'button', class: 'btn small', onclick: () => { if (!source.value.trim() || !checked.value) { toast('Vul eerst bron en controledatum in', 'bad'); return; } for (const k in al) if (al[k].s === 'onbekend') al[k] = { s: 'nee', detail: [] }; drawAl(); } }, 'Overige onbekende → niet aanwezig (bron nodig)'));
    const tmax = inp({ value: p.tempMax ?? '', inputmode: 'decimal', placeholder: 'max °C' }), tmin = inp({ value: p.tempMin ?? '', inputmode: 'decimal', placeholder: 'min °C' });
    const aod = inp({ type: 'number', min: 0, value: p.afterOpenDays ?? '', placeholder: 'dagen' }), aon = inp({ value: p.afterOpenNote || '', placeholder: 'Bewaren na openen, volgens etiket (bijv. koel, 3 dagen)' });
    const storage = sel([['', '— kies —'], ['ongekoeld', 'Ongekoeld (volgens etiket)'], ['gekoeld', 'Gekoeld'], ['diepvries', 'Diepvries'], ['anders', 'Anders']], p.storage || '');
    const cw = () => { compWrap.hidden = !comp.checked; };
    comp.onchange = cw; cw();
    const err = h('div', { class: 'err' });
    const body = h('div', { class: 'form' }, p.ex ? callout('warn', 'Dit is voorbeeldgegevens en niet bedoeld voor klanten.') : null, fld('Productnaam', name), h('div', { class: 'two' }, fld('Merk', brand), fld('Soort', cat)), fld('Leverancier', sup),
      h('label', { class: 'inline-cb' }, forSale, ' Wordt aan klanten verkocht (komt op het allergenenoverzicht)'),
      h('label', { class: 'inline-cb' }, comp, ' Samengesteld product (bestaat uit andere producten)'), compWrap,
      h('h3', {}, 'Allergenen (14 categorieën)'), callout('info', '“Onbekend” betekent niet “niet aanwezig”. Een “niet aanwezig” telt pas mee met een bron én controledatum.'), allBtns, grid,
      fld('Bron van de informatie', source), fld('Datum gecontroleerd', checked), fld('Kruisbesmetting / sporen', cross), fld('Foto van etiket of productinformatie', photoPicker(ph)),
      h('h3', {}, 'Bewaren'), fld('Bewaring (volgens etiket)', storage), h('div', { class: 'two' }, fld('Strengere grens max °C', tmax), fld('min °C', tmin)),
      fld('Houdbaar na openen (dagen, volgens etiket en jouw plan)', aod, 'Wordt niet voor je bedacht: vul zelf in.'), fld('Bewaren na openen', aon), err);
    const btns = [h('button', { class: 'btn primary big', onclick: async () => {
      if (!name.value.trim()) { err.textContent = 'Vul een productnaam in.'; return; }
      const nee = Object.values(al).some(a => a.s === 'nee');
      if (nee && (!source.value.trim() || !checked.value)) { err.textContent = 'Voor “niet aanwezig” zijn een bron en controledatum nodig. Vul die in of zet de allergenen op “onbekend”.'; return; }
      await save('products', { ...p, id: p.id || uid(), name: name.value.trim(), brand: brand.value.trim(), category: cat.value, supplierId: sup.value, source: source.value.trim(), checkedOn: checked.value, crossNote: cross.value.trim(), forSale: forSale.checked, composite: comp.checked, components: comp.checked ? [...cs] : [], allergens: al, photoIds: ph.ids,
        tempMax: parseNum(tmax.value), tempMin: parseNum(tmin.value), afterOpenDays: aod.value === '' ? null : Number(aod.value), afterOpenNote: aon.value.trim(), storage: storage.value });
      close(); refresh();
    } }, 'Opslaan')];
    if (prod) btns.push(h('button', { class: 'btn danger', onclick: async () => { if (await confirmDlg(`“${prod.name}” verwijderen? Voorraadregels en eerdere registraties blijven bewaard.`, { ok: 'Verwijderen', danger: true })) { await remove('products', prod.id); close(); refresh(); } } }, 'Verwijderen'));
    return h('div', {}, body, h('div', { class: 'row-btns sticky' }, btns));
  }, { wide: true });
}

// ---------- Voorraad ----------
function stock() {
  const q = inp({ type: 'search', placeholder: 'Zoek op product, leverancier of lotnummer…' }); const showAll = h('input', { type: 'checkbox' });
  const list = h('div'); const draw = () => {
    const t = q.value.toLowerCase();
    const rows = S.stock.filter(s => (showAll.checked || s.inStock !== false) && (`${s.name || M.productName(s.productId)} ${s.brand} ${M.supplierName(s.supplierId)} ${s.lot}`).toLowerCase().includes(t)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    list.replaceChildren(...(rows.length ? rows.map(s => { const st = M.stockState(s); return h('div', { class: 'prod ' + (st.some(x => x.kind === 'bad') ? 'bad' : st.length ? 'warnrow' : ''), onclick: () => stockSheet(s) },
      h('b', {}, s.name || M.productName(s.productId)), s.ex ? badge('VOORBEELD', 'warn') : null, s.inStock === false ? badge('niet meer in voorraad', 'muted') : null,
      h('div', { class: 'small muted' }, [s.brand, M.supplierName(s.supplierId) && 'lev. ' + M.supplierName(s.supplierId), s.lot && 'lot ' + s.lot, s.receivedAt && 'ontvangen ' + fmtDate(s.receivedAt)].filter(Boolean).join(' · ')),
      h('div', { class: 'small' }, s.date ? `${s.dateType} ${fmtDate(s.date)}` : 'Geen datum ingevuld', s.openedAt ? ` · geopend ${fmtDate(s.openedAt)}` : ''), st.map(x => badge(x.text, x.kind))); }) : [h('p', { class: 'muted' }, 'Geen voorraadregels.')]));
  }; q.oninput = draw; showAll.onchange = draw; draw();
  return h('div', {}, callout('info', h('b', {}, 'THT en TGT: '), 'THT (“ten minste houdbaar tot”) gaat over kwaliteit. TGT (“te gebruiken tot”) gaat over veiligheid: na die datum niet meer gebruiken of verkopen.'),
    h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: () => stockSheet() }, '+ Voorraad toevoegen')), q, h('label', { class: 'inline-cb' }, showAll, ' Ook niet meer in voorraad (voor herleiding)'), list);
}
function stockSheet(st) {
  openSheet(st ? 'Voorraadregel' : 'Voorraad toevoegen', close => {
    const s = st || { productId: '', name: '', brand: '', supplierId: '', receivedAt: today(), dateType: 'THT', date: '', storageInstr: '', openedAt: '', afterOpenDays: '', lot: '', photoIds: [], inStock: true, notes: '' };
    const prod = sel([['', '— kies product —'], ...S.products.map(p => [p.id, p.name])], s.productId);
    const name = inp({ value: s.name, placeholder: 'Of typ een naam' }), brand = inp({ value: s.brand }), sup = sel([['', '—'], ...S.suppliers.map(x => [x.id, x.name])], s.supplierId);
    prod.onchange = () => { const p = S.products.find(x => x.id === prod.value); if (!p) return; brand.value = brand.value || p.brand; if (!sup.value) sup.value = p.supplierId || ''; if (p.afterOpenDays != null && !aod.value) aod.value = p.afterOpenDays; if (!stor.value) stor.value = p.afterOpenNote ? '' : ({ ongekoeld: 'Ongekoeld volgens etiket', gekoeld: 'Gekoeld', diepvries: 'Diepvries (-18 °C)' }[p.storage] || ''); };
    const rec = inp({ type: 'date', value: s.receivedAt }), dt = sel([['THT', 'THT (kwaliteit)'], ['TGT', 'TGT (veiligheid)'], ['geen', 'Geen datum']], s.dateType), date = inp({ type: 'date', value: s.date });
    const stor = inp({ value: s.storageInstr, placeholder: 'Bewaarinstructie volgens etiket' }), op = inp({ type: 'date', value: s.openedAt }), aod = inp({ type: 'number', min: 0, value: s.afterOpenDays ?? '', placeholder: 'dagen na openen (etiket)' });
    const lot = inp({ value: s.lot, placeholder: 'Lot- of batchnummer' }); const inS = h('input', { type: 'checkbox', checked: s.inStock !== false }); const notes = h('textarea', { rows: 2 }, s.notes);
    const ph = { ids: [...(s.photoIds || [])] }; const err = h('div', { class: 'err' });
    const body = h('div', { class: 'form' }, fld('Product', prod), fld('Naam (als geen product gekozen)', name), h('div', { class: 'two' }, fld('Merk', brand), fld('Leverancier', sup)), h('div', { class: 'two' }, fld('Datum ontvangst', rec), fld('Soort datum', dt)), fld('Houdbaar tot', date),
      fld('Bewaarinstructie (etiket)', stor), h('div', { class: 'two' }, fld('Geopend op', op), fld('Houdbaar na openen (dagen)', aod)), fld('Lot / batch', lot), fld('Foto van verpakking of bon', photoPicker(ph)), h('label', { class: 'inline-cb' }, inS, ' Nog in voorraad'), fld('Notities', notes), err);
    const btns = [h('button', { class: 'btn primary big', onclick: async () => {
      if (!prod.value && !name.value.trim()) { err.textContent = 'Kies een product of vul een naam in.'; return; }
      if (dt.value !== 'geen' && !date.value) { err.textContent = 'Vul de houdbaarheidsdatum in, of kies “Geen datum”.'; return; }
      await save('stock', { ...s, id: s.id || uid(), productId: prod.value, name: name.value.trim(), brand: brand.value.trim(), supplierId: sup.value, receivedAt: rec.value, dateType: dt.value, date: dt.value === 'geen' ? '' : date.value, storageInstr: stor.value.trim(), openedAt: op.value, afterOpenDays: aod.value === '' ? '' : Number(aod.value), lot: lot.value.trim(), photoIds: ph.ids, inStock: inS.checked, notes: notes.value.trim() });
      close(); refresh();
    } }, 'Opslaan')];
    if (st && !st.openedAt) btns.push(h('button', { class: 'btn', onclick: () => { op.value = today(); toast('Geopend vandaag ingevuld; sla op'); } }, 'Vandaag geopend'));
    if (st) btns.push(h('button', { class: 'btn danger', onclick: async () => { if (await confirmDlg('Deze voorraadregel verwijderen? Tip: zet hem liever op “niet meer in voorraad”, dan blijft hij vindbaar bij een terugroepactie.', { ok: 'Verwijderen', danger: true })) { await remove('stock', st.id); close(); refresh(); } } }, 'Verwijderen'));
    return h('div', {}, body, h('div', { class: 'row-btns sticky' }, btns));
  }, { wide: true });
}

// ---------- Leveranciers ----------
function suppliers() {
  return h('div', {}, callout('info', 'Bij een terugroepactie of voedselveiligheidsprobleem: hier zie je per leverancier welke producten, loten en ontvangstdata je hebt.'), h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: () => supplierSheet() }, '+ Leverancier')),
    S.suppliers.length ? S.suppliers.map(s => { const lines = S.stock.filter(x => x.supplierId === s.id).sort((a, b) => (b.receivedAt || '').localeCompare(a.receivedAt || ''));
      return h('section', { class: 'card' }, h('div', { class: 'eq-head' }, h('div', {}, h('b', {}, s.name), h('div', { class: 'small muted' }, [s.contact, s.phone, s.email].filter(Boolean).join(' · '))), h('button', { class: 'btn small', onclick: () => supplierSheet(s) }, 'Wijzig')),
        S.products.filter(p => p.supplierId === s.id).length ? h('div', { class: 'small' }, 'Producten: ' + S.products.filter(p => p.supplierId === s.id).map(p => p.name).join(', ')) : null,
        lines.length ? h('details', {}, h('summary', {}, `Aankopen / loten (${lines.length})`), lines.map(l => h('div', { class: 'line' }, h('span', {}, l.name || M.productName(l.productId)), h('span', { class: 'small' }, `${fmtDate(l.receivedAt)}${l.lot ? ' · lot ' + l.lot : ''}${l.date ? ' · ' + l.dateType + ' ' + fmtDate(l.date) : ''}`)))) : h('p', { class: 'small muted' }, 'Geen voorraadregels.'));
    }) : h('p', { class: 'muted' }, 'Nog geen leveranciers.'));
}
function supplierSheet(sp) {
  openSheet(sp ? 'Leverancier' : 'Nieuwe leverancier', close => {
    const s = sp || { name: '', contact: '', phone: '', email: '', notes: '' };
    const f = Object.fromEntries(['name', 'contact', 'phone', 'email'].map(k => [k, inp({ value: s[k] })])); const notes = h('textarea', { rows: 2 }, s.notes); const err = h('div', { class: 'err' });
    const btns = [h('button', { class: 'btn primary big', onclick: async () => { if (!f.name.value.trim()) { err.textContent = 'Vul een naam in.'; return; } await save('suppliers', { ...s, id: s.id || uid(), name: f.name.value.trim(), contact: f.contact.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), notes: notes.value.trim() }); close(); refresh(); } }, 'Opslaan')];
    if (sp) btns.push(h('button', { class: 'btn danger', onclick: async () => { if (await confirmDlg('Leverancier verwijderen? Producten en voorraad blijven bestaan.', { ok: 'Verwijderen', danger: true })) { await remove('suppliers', sp.id); close(); refresh(); } } }, 'Verwijderen'));
    return h('div', { class: 'form' }, fld('Naam', f.name), fld('Contactpersoon', f.contact), fld('Telefoon', f.phone), fld('E-mail', f.email), fld('Notities', notes), err, h('div', { class: 'row-btns' }, btns));
  });
}

// ---------- Allergenenoverzicht voor klanten ----------
function allergenSheetView() {
  const items = S.products.filter(p => !p.ex && p.forSale !== false).sort((a, b) => a.name.localeCompare(b.name));
  const sheet = h('div', { class: 'cust' },
    h('h2', { class: 'sign' }, S.settings.sign), h('p', { class: 'small' }, S.settings.company ? S.settings.company + ' · ' : '', 'Overzicht per ' + fmtDate(dayKey())),
    items.length ? items.map(p => { const { ja, onb } = M.allergenSummary(p); return h('div', { class: 'cust-row' }, h('b', {}, p.name + (p.brand ? ' (' + p.brand + ')' : '')),
      h('div', {}, ja.length ? h('span', {}, h('b', {}, 'Bevat: '), ja.map(k => M.allergenLabel(k) + (M.effAllergens(p)[k].detail.length ? ' (' + M.effAllergens(p)[k].detail.join(', ') + ')' : '')).join(', ')) : h('span', {}, 'Bevat geen van de 14 allergenen volgens gecontroleerde bron' + (onb.length ? ', behalve onbekend:' : ''))),
      onb.length ? h('div', { class: 'unk' }, onb.length === 14 ? 'Allergeneninformatie nog niet bekend – vraag het ons.' : 'Nog niet bekend (vraag het ons): ' + onb.map(M.allergenLabel).join(', ')) : null,
      p.crossNote ? h('div', { class: 'small' }, 'Let op: ' + p.crossNote) : null); }) : h('p', { class: 'muted' }, 'Nog geen producten voor de verkoop.'));
  return h('div', {}, callout('warn', h('b', {}, 'Allergeneninformatie moet vóór de aankoop beschikbaar zijn. '), 'Informeer je mondeling? Hang dan ook een duidelijk zichtbaar bordje bij de kar, en zorg dat de informatie beschikbaar is voor medewerkers en controleurs.'),
    h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: () => printNode(sheet) }, '🖨️ Overzicht afdrukken / pdf'), h('button', { class: 'btn', onclick: () => printNode(h('div', { class: 'big-sign' }, h('h1', {}, S.settings.sign), S.settings.company ? h('p', {}, S.settings.company) : null)) }, '🪧 Bordje afdrukken'), h('a', { class: 'btn', href: '#/instellingen/bordje' }, 'Tekst bordje aanpassen')),
    h('section', { class: 'card' }, sheet));
}
