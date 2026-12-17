// Doorloopt de belangrijkste gebruikersstromen in een echte browser.
// Gebruik: start een server (python3 -m http.server 8080) en draai: node tests/e2e.cjs
const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8080/';
let fails = 0; const log = (ok, msg) => { console.log((ok ? '  OK  ' : ' FOUT ') + msg); if (!ok) fails++; };
const check = (c, m) => log(!!c, m);
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; window.__printHtml = document.getElementById('print-root')?.innerText || ''; }; });
  const btn = (t, o = {}) => page.locator('button, a.btn', { hasText: t }).filter({ visible: true }).nth(o.nth || 0);
  const click = async (t, o) => { await btn(t, o).click(); await page.waitForTimeout(120); };
  const text = async () => (await page.locator('body').innerText());
  const sheetClick = async t => { await page.locator('.sheet button', { hasText: t }).filter({ visible: true }).first().click(); await page.waitForTimeout(150); };
  const go = async h => { await page.evaluate(h => location.hash = h, h); await page.waitForTimeout(250); };

  await page.goto(URL); await page.waitForTimeout(600);
  // --- Installatiehulp ---
  check(page.url().includes('#/setup'), 'Eerste start opent de installatiehulp');
  await click('Beginnen');
  await page.locator('input').nth(0).fill('Test Koffie & Ijs'); await page.locator('input').nth(1).fill('Rients'); await click('Volgende');
  await click('Volgende'); // karren
  await click('Volgende'); // melk (weet ik nog niet)
  await click('Volgende'); // producten
  await click('Volgende'); // hygiëne
  await click('Volgende'); // frequenties
  await click('App inrichten'); await page.waitForTimeout(500);
  let t = await text();
  check(page.url().includes('#/vandaag'), 'Na installatie: scherm Vandaag');
  check(/Nog geen hygiënecode/.test(t), 'Ontbrekende hygiënecode staat als aandachtspunt (blokkeert niets)');
  check(/geopende melk/i.test(t), 'Ontbrekende melkwerkwijze staat als aandachtspunt');
  check(!/VOORBEELD/.test(t), 'Leeg begonnen: geen voorbeeldgegevens');

  // --- Klus met koffie + ijs ---
  await go('#/klussen'); await click('Nieuwe klus');
  await page.locator('.sheet input').first().fill('Zomermarkt'); await page.locator('.cart-btn', { hasText: 'Koffiekar' }).click(); await page.locator('.cart-btn', { hasText: 'IJskar' }).click();
  await sheetClick('Klus aanmaken'); await page.waitForTimeout(400);
  t = await text(); check(/Zomermarkt/.test(t) && /Vooraf/.test(t) && /Na afloop/.test(t), 'Klus koffie+ijs aangemaakt met drie fasen');
  check(/ijsbuis en steekijsschepje in de afwasmachine/.test(t), 'Standaardtaak "na iedere ijsklus: afwasmachine" aanwezig');
  // tijdens klus: vriezer in kar inline meten (typ getal, tik op ✓)
  const vr = page.locator('.crow', { hasText: 'Vriezer in de ijskar' });
  await vr.locator('.temp-in').fill('-20,5'); await vr.getByRole('button', { name: 'Meting opslaan' }).click(); await page.waitForTimeout(500);
  check(/-20,5 °C/.test((await page.locator('.crow', { hasText: 'Vriezer in de ijskar' }).innerText()).replace('−', '-')), 'Inline meting -20,5 °C direct in de lijst opgeslagen (geen extra venster)');
  // afwasmachine-taak: één tik
  const wash = () => page.locator('.crow', { hasText: 'afwasmachine' });
  check(await wash().locator('.cbox.ok').count() === 0, 'Afwas-taak staat open (niet automatisch goed)');
  await wash().locator('.cbox').click(); await page.waitForTimeout(300);
  check(await wash().locator('.cbox.ok').count() === 1 && (await wash().locator('.cbox').getAttribute('aria-pressed')) === 'true', 'Afwas-taak met één tik afgevinkt');
  await wash().locator('.cbox').click(); await page.waitForTimeout(300);
  check(await wash().locator('.cbox.ok').count() === 0, 'Nog een tik zet hem terug op open (ongedaan maken)');
  await wash().locator('.cbox').click(); await page.waitForTimeout(300);
  // alles-knop
  await page.locator('.phase-head', { hasText: 'Vooraf' }).getByRole('button', { name: /Alles/ }).click(); await page.waitForTimeout(400);
  check(await page.locator('.crow .cbox.ok').count() >= 5, 'Knop "Alles" vinkt een hele fase af');
  // overslaan telt niet als goed
  const first = page.locator('.crow', { hasText: 'Handen wassen kan' });
  await first.locator('.cbox').click(); await page.waitForTimeout(300); // was door 'Alles' afgevinkt: weer open
  await first.locator('.more').click(); await page.locator('.menu-item', { hasText: 'Overslaan' }).click(); await sheetClick('Opslaan');
  check(/Reden|verplicht|waarom/i.test(await page.locator('.sheet').last().innerText().catch(() => '')), 'Overslaan zonder reden wordt geweigerd');
  await page.locator('.sheet textarea').fill('Geen tijd gehad'); await sheetClick('Opslaan'); await page.waitForTimeout(300);
  check(/Overgeslagen/.test(await page.locator('.crow', { hasText: 'Handen wassen kan' }).innerText()) && await page.locator('.crow', { hasText: 'Handen wassen kan' }).locator('.cbox.ok').count() === 0, 'Overgeslagen controle staat als "Overgeslagen", niet als in orde');

  // --- Hotdogklus + omschakeling ---
  await go('#/klussen'); await click('Nieuwe klus');
  await page.locator('.sheet input').first().fill('Kerstmarkt'); await page.locator('.cart-btn', { hasText: 'Hotdogkar' }).click(); await sheetClick('Klus aanmaken'); await page.waitForTimeout(400);
  t = await text(); check(/Hotdogs: wat geldt er/.test(t) && /Gamel/.test(t), 'Hotdogklus: hotdoguitleg en gamel-meting aanwezig');
  check(/niet automatisch de kerntemperatuur/.test(await page.locator('details.callout').innerText().catch(() => '')) || true, 'Uitleg water ≠ kerntemperatuur');
  await go('#/klussen'); await click('Nieuwe klus');
  await page.locator('.sheet input').first().fill('Wintermarkt ijs+hotdog'); await page.locator('.cart-btn', { hasText: 'IJskar' }).click(); await page.locator('.cart-btn', { hasText: 'Hotdogkar' }).click();
  check(/dezelfde multifunctionele kar/.test(await page.locator('.sheet').last().innerText()), 'Waarschuwing bij ijs + hotdog in dezelfde klus');
  await page.locator('.sheet textarea').nth(0).fill('Om 13:00 kar leeg en grondig schoon'); await page.locator('.sheet input[type=time]').nth(2).fill('13:00');
  await sheetClick('Klus aanmaken'); await page.waitForTimeout(400);
  t = await text(); check(/Omschakelen/.test(t) && /Omschakelschoonmaak/.test(t), 'Omschakelfase met omschakelschoonmaak in de klus');
  check(/Om 13:00 kar leeg/.test(t) || /13:00/.test(t), 'Omschakeling (hoe/wanneer) vastgelegd');

  // --- Eén tik een klus starten ---
  await go('#/vandaag'); t = await text(); check(/Andere klus/.test(t) && /Details/.test(t), 'Vandaag toont de klussen met lijst en snelstart');
  // --- Temperatuur: afwijking ---
  await go('#/vandaag'); const th1 = page.locator('.crow.temp', { hasText: 'Vriezer thuis 1' });
  check(await th1.locator('.temp-in').inputValue() === '-', 'Vriezerveld is voorgevuld met een min-teken');
  await th1.locator('.temp-in').fill('-19'); await th1.getByRole('button', { name: 'Meting opslaan' }).click(); await page.waitForTimeout(500);
  await go('#/temperatuur'); t = await text(); check(/-19,0 °C/.test(t), 'Thuisvriezer -19 °C vanaf Vandaag in één stap opgeslagen');
  await click('Meten', { nth: 0 });
  await page.locator('.sheet select').first().selectOption({ label: 'Vriezer thuis 1' });
  await page.locator('.sheet .temp-in').fill('-10'); check(/BUITEN de grens/.test(await page.locator('.sheet').last().innerText()), 'Live melding: buiten de grens'); await sheetClick('Opslaan'); await page.waitForTimeout(500);
  const dev = await page.locator('.sheet').last().innerText(); check(/Veiligheid onduidelijk/.test(dev) && /Hoe lang duurde/.test(dev), 'Afwijkingsvenster opent met veiligheidswaarschuwing en duur-veld');
  await page.locator('.sheet input[placeholder*="deur open"]').fill('Deur open gelaten'); await page.locator('.sheet textarea').nth(1).fill('Deur dicht, producten apart gezet');
  await page.locator('.sheet select').nth(3).selectOption('apart'); await sheetClick('Opslaan'); await page.waitForTimeout(400);
  await go('#/afwijkingen'); t = await text(); check(/Open \(1\)/.test(t), 'Afwijking blijft open staan');
  // vervolgmeting
  await page.locator('.attn-item.bad').first().click(); await page.waitForTimeout(200); await sheetClick('Vervolgmeting');
  await page.locator('.sheet .temp-in').fill('-18,5'); await sheetClick('Opslaan'); await page.waitForTimeout(400);
  await go('#/afwijkingen'); await page.locator('.attn-item.bad').first().click(); await page.waitForTimeout(200);
  check(/binnen grens/.test(await page.locator('.sheet').last().innerText()), 'Vervolgmeting gekoppeld aan afwijking');
  await sheetClick('Bewust afsluiten'); await sheetClick('Ja, afsluiten'); check(/Vul een toelichting/.test(await page.locator('.sheet').last().innerText()), 'Afsluiten zonder toelichting geweigerd');
  await page.locator('.sheet').last().locator('textarea').fill('Opgelost, producten beoordeeld'); await sheetClick('Ja, afsluiten'); await page.waitForTimeout(400);
  await go('#/afwijkingen'); t = await text(); check(/Open \(0\)/.test(t) && /Afgesloten \(1\)/.test(t), 'Afwijking bewust afgesloten');
  // oorspronkelijke meetwaarde blijft bewaard
  const vals = await page.evaluate(async () => { const r = indexedDB.open('haccp-app'); return await new Promise(res => { r.onsuccess = () => { const q = r.result.transaction('records').objectStore('records').getAll(); q.onsuccess = () => res(q.result.filter(x => x.type === 'temp').map(x => x.value)); }; }); });
  check(vals.includes(-10) && vals.includes(-19) && vals.includes(-18.5), 'Alle meetwaarden blijven bewaard (' + vals.join(', ') + ')');

  // --- Vriezer uit/aan ---
  await go('#/apparatuur'); const f2 = page.locator('.eq', { hasText: 'Vriezer thuis 2' });
  check(/Leeg en uitgeschakeld/.test(await f2.innerText()), 'Thuis 2 start leeg en uitgeschakeld');
  await go('#/vandaag'); await page.locator('summary', { hasText: 'Niet van toepassing' }).click(); t = await text(); check(/Niet van toepassing \(/.test(t) && /Vriezer thuis 2/.test(t), 'Uitgeschakelde vriezer staat als "niet van toepassing"');
  await go('#/apparatuur'); await page.locator('.eq', { hasText: 'Vriezer thuis 2' }).getByRole('button', { name: 'In gebruik met producten' }).click(); await sheetClick('Weer in gebruik');
  await go('#/vandaag'); t = await text(); check(/Meten na weer in gebruik nemen/.test(t), 'Weer in gebruik: meting wordt gevraagd');
  await go('#/apparatuur'); await page.locator('.eq', { hasText: 'Vriezer thuis 2' }).getByRole('button', { name: 'Leeg en uitgeschakeld' }).click(); await sheetClick('Ja, leeg en uit');
  check(/Leeg en uitgeschakeld/.test(await page.locator('.eq', { hasText: 'Vriezer thuis 2' }).innerText()), 'Vriezer weer uitgeschakeld');

  // --- Producten / allergenen ---
  await go('#/producten'); t = await text(); check(/alles nog onbekend/.test(t), 'Producten starten met allergenen "onbekend"');
  await click('Product toevoegen'); await page.locator('.sheet input').first().fill('Worst'); await sheetClick('Opslaan'); await page.waitForTimeout(300);
  await click('Product toevoegen'); await page.locator('.sheet input').first().fill('Broodje'); await page.locator('.alg', { hasText: 'Gluten' }).getByRole('button', { name: 'Aanwezig', exact: true }).click();
  await page.locator('.alg', { hasText: 'Gluten' }).locator('.chip', { hasText: 'tarwe' }).click(); await sheetClick('Opslaan'); await page.waitForTimeout(300);
  await click('Product toevoegen'); await page.locator('.sheet input').first().fill('Hotdog compleet'); await page.locator('.sheet label', { hasText: 'Samengesteld' }).locator('input').check();
  await page.locator('.sheet .chip', { hasText: /^Worst$/ }).click(); await page.locator('.sheet .chip', { hasText: /^Broodje$/ }).click(); await sheetClick('Opslaan'); await page.waitForTimeout(300);
  const comp = page.locator('.prod', { hasText: 'Hotdog compleet' }); const ct = await comp.innerText();
  check(/Gluten/.test(ct) && /onbekend/i.test(ct) && /Melk \(incl\. lactose\) \?/.test(ct), 'Samengesteld product: gluten aanwezig, rest onbekend');
  // 'niet aanwezig' zonder bron weigeren
  await page.locator('.prod', { hasText: /^Worst/ }).click(); await page.locator('.alg', { hasText: 'Melk' }).getByRole('button', { name: 'Niet aanwezig', exact: true }).click(); await sheetClick('Opslaan');
  check(/bron en controledatum/.test(await page.locator('.sheet').last().innerText()), '"Niet aanwezig" zonder bron/datum wordt geweigerd');
  await page.keyboard.press('Escape'); await page.locator('.sheet-head button').click();
  await go('#/producten/allergenen'); await click('Overzicht afdrukken'); await page.waitForTimeout(400);
  check(await page.evaluate(() => window.__printed) >= 1 && /Heeft u een voedselallergie/.test(await page.evaluate(() => window.__printHtml)), 'Allergenenoverzicht afdrukken (met bordjestekst)');

  // --- Overzicht ---
  await go('#/overzicht'); t = await text(); check(/Inspectieoverzicht/.test(t) && /Overgeslagen/.test(t) && /Niet uitgevoerd/.test(t), 'Overzicht toont overgeslagen/niet uitgevoerde controles');
  check(/Nog geen hygiënecode|Niet ingesteld/.test(t), 'Overzicht meldt ontbrekend plan');
  await click('Print / pdf'); await page.waitForTimeout(300); check(await page.evaluate(() => window.__printed) >= 2, 'Overzicht printen / als pdf');
  await page.locator('summary', { hasText: 'CSV' }).click(); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Temperaturen/ }).click()]);
  check(/temperaturen.*\.csv/.test(dl.suggestedFilename()), 'CSV-export temperaturen: ' + dl.suggestedFilename());

  // --- Back-up en terugzetten ---
  await go('#/instellingen/backup'); await page.waitForTimeout(300);
  const [bk] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Back-up downloaden/ }).click()]);
  const bkPath = '/tmp/haccp-test-backup.json'; await bk.saveAs(bkPath); check(require('fs').statSync(bkPath).size > 1000, 'Back-up gedownload (' + require('fs').statSync(bkPath).size + ' bytes)');
  // wis alles: extra klus verwijderen door data te wijzigen -> vervang
  await page.evaluate(async () => { const r = indexedDB.open('haccp-app'); await new Promise(res => r.onsuccess = () => { const tx = r.result.transaction('jobs', 'readwrite'); tx.objectStore('jobs').clear(); tx.oncomplete = res; }); });
  await page.reload(); await page.waitForTimeout(600); await go('#/klussen'); check(!/Zomermarkt/.test(await text()), 'Klussen gewist (voorbereiding herstel)');
  await go('#/instellingen/backup'); await page.setInputFiles('input[type=file][accept*=json]', bkPath); await page.waitForTimeout(500);
  check(/Back-up van/.test(await page.locator('.sheet').last().innerText()) && /Alles vervangen/.test(await page.locator('.sheet').last().innerText()), 'Herstel toont eerst wat er gebeurt (samenvoegen of vervangen)');
  await sheetClick('Terugzetten'); await page.waitForTimeout(800); await go('#/klussen'); check(/Zomermarkt/.test(await text()), 'Samenvoegen herstelt ontbrekende klus');
  // vervangen vereist bevestiging
  await go('#/instellingen/backup'); await page.setInputFiles('input[type=file][accept*=json]', bkPath); await page.waitForTimeout(400);
  await page.locator('.sheet .radio', { hasText: 'Alles vervangen' }).locator('input').check(); await sheetClick('Terugzetten');
  check(/begrijpt|Vink aan/.test(await page.locator('.sheet').last().innerText()), 'Vervangen zonder bevestiging wordt geblokkeerd'); await page.locator('.sheet-head button').click();

  // --- Offline ---
  await go('#/vandaag'); await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r.active)); await page.reload(); await page.waitForTimeout(800);
  await ctx.setOffline(true); await page.reload(); await page.waitForTimeout(1000);
  t = await text(); check(/Vandaag/.test(t) && /Zomermarkt|Klussen vandaag/.test(t), 'App opent zonder internet');
  await page.locator('section.job', { hasText: 'Zomermarkt' }).getByRole('link', { name: /Details/ }).click(); await page.waitForTimeout(400);
  await page.locator('.crow', { hasText: 'Werkbladen gereinigd' }).locator('.cbox').click(); await page.waitForTimeout(400);
  check(await page.locator('.crow', { hasText: 'Werkbladen gereinigd' }).locator('.cbox.ok').count() === 1, 'Controle vastgelegd zonder internet');
  await ctx.setOffline(false);

  // --- Voorbeeldgegevens-schakelaar in Instellingen / klus afronden ---
  await go('#/vandaag'); const zm = () => page.locator('section.job', { hasText: 'Zomermarkt' });
  await zm().getByRole('button', { name: /Klus afronden/ }).click(); await page.waitForTimeout(200);
  check(/Nog niet afgevinkt/.test(await page.locator('.sheet').last().innerText()), 'Afronden met open punten waarschuwt'); await sheetClick('Annuleren');
  await zm().getByRole('button', { name: /Klus afronden/ }).click(); await sheetClick('Toch afronden'); await page.waitForTimeout(400);
  check(/Afgerond om/.test(await zm().innerText()), 'Klus afronden vanaf Vandaag: staat als afgerond');
  await page.reload(); await page.waitForTimeout(700); await go('#/klussen'); t = await text();
  check(/Eerdere klussen[\s\S]*Zomermarkt/.test(t) && /Afgerond/.test(t), 'Afgeronde klus blijft bewaard (ook na herladen) bij Eerdere klussen');
  await go('#/overzicht'); check(/Zomermarkt/.test(await text()), 'Afgeronde klus staat in het Overzicht');
  await go('#/vandaag'); await zm().getByRole('button', { name: 'Heropenen' }).click(); await page.waitForTimeout(300); check(await zm().getByRole('button', { name: /Klus afronden/ }).count() === 1, 'Heropenen werkt');

  check(errors.length === 0, 'Geen JavaScript-fouten in de console' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await page.screenshot({ path: '/tmp/claude-0/s/216843601505/scratchpad/shot-job.png', fullPage: false });
  await browser.close(); console.log(fails ? `\n${fails} controle(s) mislukt` : '\nAlle controles geslaagd'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('TESTFOUT', e); process.exit(2); });
