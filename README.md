# HACCP-logboek

Installeerbare webapp (PWA) voor een mobiele koffie-, ijs- en hotdogverkoop. Nederlands, zonder account, zonder server: alle gegevens staan lokaal op je apparaat (IndexedDB). Geen build-stap nodig.

> De app helpt je registreren. Hij maakt je **niet** HACCP-gecertificeerd of wettelijk goedgekeurd. Kies zelf een passende, goedgekeurde hygiënecode of maak een eigen voedselveiligheidsplan en pas dat toe.

## Starten op je MacBook
Dubbelklik op `start-mac.command` (of: `python3 -m http.server 8080` in deze map) en open <http://localhost:8080>. Gebruik steeds **hetzelfde adres**: gegevens horen bij één adres én één browser.
(Eerste keer: macOS kan vragen of je het bestand mag openen; rechtermuisklik › Open.)

## Op je iPhone gebruiken
Een iPhone kan een app alleen installeren en offline gebruiken via een **https://**-adres. Je moet de map dus één keer op internet zetten. Eenvoudigste opties (gratis):
1. **Netlify Drop** (app.netlify.com/drop): sleep deze map erin, je krijgt een https-adres.
2. **GitHub Pages**: zet de map in een repository › Settings › Pages. (Houd er rekening mee dat de code dan publiek kan zijn; er staan géén persoonlijke gegevens in, die blijven op je telefoon.)

Daarna in **Safari** het adres openen › deel-icoon › **Zet op beginscherm**. Open de app één keer met internet; daarna werkt hij ook zonder.

## Gegevens tussen iPhone en MacBook
Niet automatisch. Instellingen › Back-up en herstel: maak een back-up (inclusief foto's), deel hem via AirDrop/Bestanden en zet hem op het andere apparaat terug. Bij terugzetten kies je **Samenvoegen** (alleen nieuwe gegevens) of **Vervangen** (wist huidige gegevens, vraagt bevestiging).

## Offline
Na het eerste bezoek werkt alles zonder internet (afvinken, metingen, producten, overzicht, back-up). Alleen de externe links bij "Regels en bronnen" vragen internet.

## Herinneringen
Er zijn **geen** achtergrondmeldingen (op iPhone niet betrouwbaar zonder server). Wat open staat zie je zodra je de app opent (Vandaag › Aandacht nodig, incl. back-uptermijn).

## Tests
`python3 -m http.server 8080` en dan `node tests/e2e.cjs` (vereist Playwright) doorloopt de belangrijkste stromen in een echte browser, inclusief offline.

## Structuur
`js/model.js` (regels, sjablonen) · `js/db.js` (opslag) · `js/ui.js` (meten, afwijkingen, taakregels) · `js/views/*` (schermen) · `js/backup.js` · `sw.js` (offline).
