import { S, save } from '../db.js';
import { h, callout, fld, inp, fmtDate, today } from '../util.js';
import { refresh } from '../ui.js';

const LINKS = [
  ['NVWA – Voedselveiligheidsplan of hygiënecode voor horeca en ambachtelijke bedrijven', 'https://www.nvwa.nl/onderwerpen/voedselveiligheid/voedselveilig-werken-in-horeca-ambacht-en-retail/hygienecode'],
  ['NVWA – Hygiënecodes per branche (lijst van goedgekeurde codes)', 'https://www.nvwa.nl/onderwerpen/voedselveiligheid/haccp/hygienecodes-per-branche'],
  ['NVWA – Werken volgens het HACCP-systeem', 'https://www.nvwa.nl/onderwerpen/voedselveiligheid/haccp/werken-volgens-haccp-systeem'],
  ['NVWA – Eten en drinken verkopen op markten en evenementen', 'https://www.nvwa.nl/onderwerpen/voedselveiligheid/voedselveilig-werken-in-horeca-ambacht-en-retail/markten-en-evenementen'],
  ['NVWA – Checklist veilig omgaan met eten op markten en evenementen', 'https://www.nvwa.nl/documenten/eten-drinken-roken/markten-en-evenementen/publicaties/checklist-veilig-omgaan-met-eten-op-markten-en-evenementen'],
  ['NVWA – Allergenen (zoek op nvwa.nl naar “allergenen”)', 'https://www.nvwa.nl'],
  ['EU-verordening 852/2004 – hygiëne van levensmiddelen', 'https://eur-lex.europa.eu/legal-content/NL/TXT/?uri=CELEX:32004R0852'],
  ['EU-verordening 178/2002 – algemene voedselwetgeving, o.a. traceerbaarheid en terugroepen', 'https://eur-lex.europa.eu/legal-content/NL/TXT/?uri=CELEX:32002R0178'],
  ['EU-verordening 1169/2011 – informatie aan consumenten, allergenen', 'https://eur-lex.europa.eu/legal-content/NL/TXT/?uri=CELEX:32011R1169'],
  ['EU-verordening 37/2005 – temperatuurbewaking diepgevroren levensmiddelen (vervoer en opslag)', 'https://eur-lex.europa.eu/legal-content/NL/TXT/?uri=CELEX:32005R0037'],
  ['Overheid.nl – Warenwetbesluit hygiëne van levensmiddelen', 'https://wetten.overheid.nl'],
];
export function render() {
  const d = inp({ type: 'date', value: S.settings.sourcesChecked || '' });
  return h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Regels en bronnen'), h('p', { class: 'muted' }, 'Officiële informatie om zelf te controleren'))),
    callout('warn', h('b', {}, 'Gebruik van deze app geeft geen garantie van wettelijke naleving. '), 'De hygiënecode of het voedselveiligheidsplan dat jij kiest, en de productvoorschriften en etiketten, bepalen je concrete werkwijze. Deze app is een hulpmiddel om dat bij te houden.'),
    h('section', { class: 'card' }, h('h2', {}, 'Controle van de bronnen'),
      h('p', {}, h('b', {}, 'Status: '), S.settings.sourcesChecked ? `Door jou als gecontroleerd gemarkeerd op ${fmtDate(S.settings.sourcesChecked)}.` : 'Nog niet door jou gecontroleerd.'),
      h('p', { class: 'small' }, 'Bij het bouwen van deze app zijn de NVWA-pagina’s hieronder via een zoekopdracht gevonden op 17-12-2026. De app heeft de actuele inhoud van de pagina’s en de wetteksten niet zelf kunnen nalezen. De EU-verwijzingen zijn uit eigen kennis opgenomen en niet online geverifieerd. Controleer dus zelf of ze nog actueel zijn.'),
      fld('Ik heb de bronnen zelf gecontroleerd op', d), h('button', { class: 'btn small', onclick: async () => { S.settings.sourcesChecked = d.value || today(); await save('settings', S.settings); refresh(); } }, 'Bewaar controledatum')),
    h('section', { class: 'card' }, h('h2', {}, 'Links'), h('ul', { class: 'links' }, LINKS.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t))))),
    h('section', { class: 'card' }, h('h2', {}, 'Waar let je op (jouw eigen controlelijst)'), h('p', { class: 'small muted' }, 'Deze onderwerpen zitten in de app; controleer ze zelf tegen je gekozen hygiënecode:'),
      h('ul', { class: 'plain' }, ['Voedselveiligheidsplan of passende hygiënecode', 'Hygiënisch werken bij mobiele verkoop', 'Handen wassen en schoon water', 'Temperatuurcontrole en registratie', 'Allergeneninformatie (vóór de aankoop beschikbaar)', 'Traceerbaarheid van producten (leverancier, lot, ontvangstdatum)', 'Schoonmaak en voorkomen van kruisbesmetting', 'Bewaring en vervoer van producten', 'Situaties waarin producten niet veilig zijn of teruggeroepen moeten worden'].map(t => h('li', {}, '☐ ' + t)))),
    h('section', { class: 'card' }, h('h2', {}, 'Wat de app NIET doet'), h('ul', { class: 'plain' }, ['Hij maakt je niet HACCP-gecertificeerd of wettelijk goedgekeurd.', 'Hij bevat geen tekst uit hygiënecodes (auteursrecht); voeg je eigen documenten toe bij Instellingen.', 'Hij bedenkt geen kerntemperaturen, bereidingstijden of houdbaarheid na openen voor je.'].map(t => h('li', {}, t)))));
}
