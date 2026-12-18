(() => {
  for (const k in TILES)
    for (const L of TILES[k].levels || []) {
      const t = L.tiles;
      for (const c in t) if (t[c].charCodeAt(0) === 61) t[c] = t[t[c].slice(1)];
    }
})();

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

const stack = document.getElementById('stack');

let current = null;

try {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'stats') current = 'st-pop-1950';
  else if (h && DATA[h] && !DATA[h].meta.store) current = h;
} catch (e) {}

let mode = null,
  token = 0;

function sigFor(folio, label) {
  if (!label || !folio) return '';
  const r = (folio - 1) % 32,
    g = Math.floor((folio - 1) / 32) + 1;
  return r === 0 ? `${label}—${g}` : r === 16 ? `${label}—${g}*` : '';
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
