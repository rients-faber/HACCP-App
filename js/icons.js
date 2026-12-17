// Eigen lijn-iconen (SVG, kleuren vanzelf mee met de tekst). Emoticons in de code worden hiermee automatisch vervangen (zie util.js › h).
const P = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  snow: '<path d="M12 2v20M4.3 7l15.4 10M19.7 7L4.3 17M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  clean: '<path d="M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
  thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 12h7M8.5 16h5"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  warning: '<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18v.5"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM6.5 17a2.5 2.5 0 0 0 0 5H20v-5"/>',
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zM17 10h2a2 2 0 0 1 0 4h-2M7 3v3M11 3v3M15 3v3"/>',
  icecream: '<path d="M7 11a5 5 0 0 1 10 0H7zM7 11l5 11 5-11"/><path d="M10 15l2 4"/>',
  hotdog: '<rect x="2" y="8" width="20" height="9" rx="4.5"/><path d="M6 12.5h12" stroke-width="4"/>',
  swap: '<path d="M7 8h12l-3-3M17 16H5l3 3"/>',
  file: '<path d="M6 3h8l5 5v13H6V3zM14 3v5h5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  edit: '<path d="M4 20l1-5L16 4l4 4L9 19l-5 1z"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  print: '<path d="M7 9V3h10v6M7 17H5v-7h14v7h-2M7 14h10v7H7z"/>',
  sign: '<rect x="4" y="3" width="16" height="11" rx="1"/><path d="M12 14v7M8 21h8"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
};
// Emoticon -> icoonnaam
export const EMOJI = { '🏠': 'home', '📅': 'calendar', '🧊': 'snow', '🧽': 'clean', '🌡': 'thermo', '🏷': 'tag', '📋': 'clipboard', '⚙': 'settings', '☰': 'menu', '⚠': 'warning', '📚': 'book',
  '☕': 'coffee', '🍦': 'icecream', '🌭': 'hotdog', '⇄': 'swap', '🔁': 'swap', '📄': 'file', '✕': 'close', '📷': 'camera', '✎': 'edit', '🎉': 'done', '📍': 'pin', '🖨': 'print', '🪧': 'sign', '📤': 'share', '⬆': 'upload', '⬇': 'download' };
export const EMOJI_RE = new RegExp('(' + Object.keys(EMOJI).join('|') + ')\\ufe0f?', 'g');
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'svg-ico'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = P[name] || '';
  return s;
}
