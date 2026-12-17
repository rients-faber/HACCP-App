// Kleine hulpfuncties: DOM, datums, schermonderdelen.
import { EMOJI, EMOJI_RE, icon } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'selected', 'hidden', 'readOnly'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = k => {
    if (k == null || k === false) return;
    if (Array.isArray(k)) return k.forEach(add);
    if (k.nodeType) return el.append(k);
    const str = String(k); EMOJI_RE.lastIndex = 0;
    if (!EMOJI_RE.test(str)) return el.append(document.createTextNode(str));
    let last = 0; EMOJI_RE.lastIndex = 0; let m;
    while ((m = EMOJI_RE.exec(str))) { if (m.index > last) el.append(str.slice(last, m.index)); el.append(icon(EMOJI[m[1]])); last = m.index + m[0].length; }
    if (last < str.length) el.append(str.slice(last));
  };
  kids.forEach(add);
  return el;
}
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2) + Date.now().toString(36));
const p2 = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => { d = new Date(d); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const today = () => dayKey();
export const fmtDate = d => { if (!d) return '–'; const x = new Date(d.length === 10 ? d + 'T12:00' : d); return `${p2(x.getDate())}-${p2(x.getMonth() + 1)}-${x.getFullYear()}`; };
export const fmtTime = d => { if (!d) return ''; const x = new Date(d); return `${p2(x.getHours())}:${p2(x.getMinutes())}`; };
export const fmtDT = d => d ? `${fmtDate(d)} ${fmtTime(d)}` : '–';
export const toLocalInput = (d = new Date()) => { d = new Date(d); return `${dayKey(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const fromLocalInput = s => s ? new Date(s).toISOString() : new Date().toISOString();
export const addDays = (key, n) => { const d = new Date(key + 'T12:00'); d.setDate(d.getDate() + n); return dayKey(d); };
export const daysBetween = (a, b) => Math.round((new Date(dayKey(b) + 'T12:00') - new Date(dayKey(a) + 'T12:00')) / 864e5);
export const fmtTemp = v => (v == null || isNaN(v)) ? '–' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') + ' °C';
export const parseNum = s => { if (typeof s === 'number') return s; s = String(s ?? '').trim().replace(/\s/g, '').replace('−', '-').replace(',', '.'); if (s === '' || s === '-' ) return null; const n = Number(s); return isNaN(n) ? null : n; };
export const weekday = k => new Date(k + 'T12:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Toast
export function toast(msg, kind = '') {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.className = '', 3200);
}

// Onderschuif-venster (sheet)
export function openSheet(title, build, opts = {}) {
  const back = h('div', { class: 'sheet-back' });
  const body = h('div', { class: 'sheet-body' });
  const close = () => { back.remove(); document.body.classList.remove('noscroll'); };
  const sheet = h('div', { class: 'sheet' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { class: 'btn ghost small', onclick: close, 'aria-label': 'Sluiten' }, '✕')),
    body);
  back.append(sheet);
  back.addEventListener('mousedown', e => { if (e.target === back && !opts.sticky) close(); });
  document.body.append(back); document.body.classList.add('noscroll');
  body.append(build(close, body));
  return close;
}
export function confirmDlg(msg, { ok = 'Ja', cancel = 'Annuleren', danger = false, title = 'Weet je het zeker?' } = {}) {
  return new Promise(res => {
    openSheet(title, close => h('div', {},
      h('p', { class: 'pre' }, msg),
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { close(); res(true); } }, ok),
        h('button', { class: 'btn', onclick: () => { close(); res(false); } }, cancel))), { sticky: true });
  });
}

// Formulierhulp
export const fld = (label, el, hint) => h('label', { class: 'fld' }, h('span', { class: 'lbl' }, label), el, hint ? h('span', { class: 'hint' }, hint) : null);
export const inp = (attrs = {}) => h('input', { type: 'text', ...attrs });
export function sel(options, value, attrs = {}) {
  const s = h('select', attrs, options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: v === value }, l); }));
  s.value = value ?? options[0]?.[0] ?? options[0]; return s;
}
export const badge = (text, kind = '') => h('span', { class: 'badge ' + kind }, text);
export const callout = (kind, ...kids) => h('div', { class: 'callout ' + kind }, ...kids);
export function toggle(label, checked, onchange, sub) {
  const cb = h('input', { type: 'checkbox', checked: !!checked, onchange: () => onchange && onchange(cb.checked) });
  return h('label', { class: 'toggle' }, cb, h('span', { class: 'tg-box' }), h('span', { class: 'tg-txt' }, label, sub ? h('small', {}, sub) : null));
}
// Temperatuurveld met ± knop (iPhone-toetsenbord heeft geen minteken bij komma-invoer)
export function tempInput(initial) {
  const i = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'temp-in', placeholder: '0,0', value: initial ?? '' });
  const pm = h('button', { type: 'button', class: 'btn pm', 'aria-label': 'Plus of min omwisselen', onclick: () => { let v = i.value.trim(); i.value = v.startsWith('-') || v.startsWith('−') ? v.slice(1) : '-' + v; i.dispatchEvent(new Event('input')); i.focus(); } }, '+/−');
  const wrap = h('div', { class: 'temp-wrap' }, i, pm, h('span', { class: 'unit' }, '°C'));
  wrap.input = i; return wrap;
}
// Foto's / documenten
export function resizeImage(file, max = 1600) {
  return new Promise(res => {
    if (!file.type.startsWith('image/')) return res(file);
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => { URL.revokeObjectURL(url); res(b || file); }, 'image/jpeg', 0.8);
    };
    img.onerror = () => { URL.revokeObjectURL(url); res(file); };
    img.src = url;
  });
}
export function downloadBlob(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
export const csvCell = v => { const s = v == null ? '' : String(v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const toCsv = (head, rows) => '\ufeff' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n');
export function printNode(node) {
  let root = document.getElementById('print-root');
  if (!root) { root = h('div', { id: 'print-root' }); document.body.append(root); }
  root.replaceChildren(node.cloneNode(true));
  document.body.classList.add('printing');
  setTimeout(() => { window.print(); setTimeout(() => { document.body.classList.remove('printing'); root.replaceChildren(); }, 500); }, 50);
}
