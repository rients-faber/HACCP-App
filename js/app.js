import { openDb, loadAll, S, save } from './db.js';
import { h, $, toast } from './util.js';
import * as M from './model.js';

const ROUTES = {
  vandaag: () => import('./views/today.js'), klussen: () => import('./views/jobs.js'), apparatuur: () => import('./views/equipment.js'),
  schoonmaak: () => import('./views/cleaning.js'), temperatuur: () => import('./views/temps.js'), afwijkingen: () => import('./views/deviations.js'),
  producten: () => import('./views/products.js'), overzicht: () => import('./views/overview.js'), instellingen: () => import('./views/settings.js'),
  bronnen: () => import('./views/sources.js'), setup: () => import('./views/setup.js'),
};
const NAV = [['vandaag', 'Vandaag', '🏠'], ['klussen', 'Klussen', '📅'], ['apparatuur', 'Apparatuur', '🧊'], ['schoonmaak', 'Schoonmaak', '🧽'], ['temperatuur', 'Temperatuur', '🌡️'],
  ['producten', 'Producten en allergenen', '🏷️'], ['overzicht', 'Overzicht', '📋'], ['instellingen', 'Instellingen', '⚙️']];
const TABS = [['vandaag', 'Vandaag', '🏠'], ['klussen', 'Klussen', '📅'], ['temperatuur', 'Temperatuur', '🌡️'], ['schoonmaak', 'Schoonmaak', '🧽'], ['meer', 'Meer', '☰']];

let current = { name: '', parts: [] };
function parse() { const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); return { name: p[0] || 'vandaag', parts: p.slice(1).map(decodeURIComponent) }; }

async function render() {
  const r = parse(); current = r;
  const app = $('#app'); const y = window.scrollY;
  if (!S.settings || (!S.settings.setupDone && r.name !== 'setup')) { if (r.name !== 'setup') { location.replace('#/setup'); return; } }
  const loader = ROUTES[r.name] || ROUTES.vandaag;
  try {
    const mod = await loader();
    const node = await mod.render(r.parts);
    app.replaceChildren(node);
  } catch (e) {
    console.error(e);
    app.replaceChildren(h('div', { class: 'callout bad' }, h('b', {}, 'Er ging iets mis bij het tonen van dit scherm. '), 'Je gegevens zijn veilig. Probeer de pagina te herladen. ', h('small', {}, String(e.message || e))));
  }
  drawNav(r.name);
  document.body.dataset.route = r.name;
  window.scrollTo(0, y);
}
function drawNav(active) {
  const od = M.openDeviations().filter(d => !d.ex).length;
  $('#side').replaceChildren(h('div', { class: 'brand' }, h('img', { src: 'icons/icon-192.png', alt: '' }), h('span', {}, 'HACCP-logboek')),
    ...NAV.map(([id, label, ic]) => h('a', { href: '#/' + id, class: id === active ? 'on' : '' }, h('span', { class: 'ic' }, ic), label)),
    h('a', { href: '#/afwijkingen', class: 'sub' + (active === 'afwijkingen' ? ' on' : '') }, h('span', { class: 'ic' }, '⚠️'), 'Afwijkingen', od ? h('span', { class: 'cnt' }, od) : null),
    h('a', { href: '#/bronnen', class: 'sub' + (active === 'bronnen' ? ' on' : '') }, h('span', { class: 'ic' }, '📚'), 'Regels en bronnen'));
  const moreActive = !['vandaag', 'klussen', 'temperatuur', 'schoonmaak'].includes(active);
  $('#tabbar').replaceChildren(...TABS.map(([id, label, ic]) => h(id === 'meer' ? 'button' : 'a', id === 'meer' ? { class: moreActive ? 'on' : '', onclick: moreMenu } : { href: '#/' + id, class: id === active ? 'on' : '' }, h('span', { class: 'ic' }, ic), label, id === 'meer' && od ? h('span', { class: 'cnt' }, od) : null)));
}
async function moreMenu() {
  const { openSheet } = await import('./util.js');
  openSheet('Meer', close => h('div', { class: 'menu-list' }, ...[['apparatuur', 'Apparatuur', '🧊'], ['producten', 'Producten en allergenen', '🏷️'], ['afwijkingen', 'Afwijkingen', '⚠️'], ['overzicht', 'Overzicht (controle)', '📋'], ['instellingen', 'Instellingen', '⚙️'], ['bronnen', 'Regels en bronnen', '📚']]
    .map(([id, l, ic]) => h('a', { href: '#/' + id, class: 'menu-item', onclick: close }, h('span', { class: 'ic' }, ic), l))));
}

async function init() {
  try { await openDb(); await loadAll(); } catch (e) {
    $('#app').replaceChildren(h('div', { class: 'callout bad' }, h('b', {}, 'Opslag niet beschikbaar. '), 'Deze browser staat lokale opslag niet toe (bijvoorbeeld in een privévenster). Open de app in een gewoon venster. ', String(e.message || e)));
    return;
  }
  if (!S.settings) { await save('settings', M.defaultSettings()); }
  if (S.settings.setupDone && S.settings.tplVersion !== 2) { const { installTasks } = await import('./seed.js'); await installTasks(); }
  window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
  window.addEventListener('app:refresh', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !document.querySelector('.sheet-back')) render(); });
  setInterval(() => { if (!document.querySelector('.sheet-back') && !document.activeElement?.matches?.('input,textarea,select')) render(); }, 5 * 60 * 1000);
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
  render();
}
init();
