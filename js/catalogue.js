const TOCCOLS = [
  ['Atlas', 'Dependencies', 'Regions', 'Science and Technology'],
  ['Sovereign States', 'Statistics'],
  ['The Reich', 'Transnational Entities', 'Treaties', 'Wars']
];

const GROUPS = TOCCOLS.flat();

const fold = t => String(t).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

const sortKey = t =>
  fold(t)
    .replace(/^the /, '')
    .replace(/[^a-z0-9]/g, '');

const year = t => {
  const m = String(t).match(/\d{4}/);
  return m ? +m[0] : 0;
};

function subline(m) {
  if (m.kind === 'atlas') {
    const r = String(m.plate || 'PLATE I').replace(/^PLATE /, '');
    return [`XXIV, Pl. ${r}`, `Volume XXIV, Plate ${r}`];
  }
  if (m.kind === 'flags') return ['XXIV, Pl. II', 'Volume XXIV, Plate II'];
  if (m.kind === 'stats') return ['Stat. Supp.', 'Statistical Supplement'];
  return [`${m.vol}, ${m.start}`, `Volume ${m.vol}, page ${m.start}`];
}

const ORDER = Object.keys(DATA)
  .filter(k => !DATA[k].meta.store)
  .sort((a, b) => {
    const A = DATA[a].meta,
      B = DATA[b].meta;
    const g = GROUPS.indexOf(A.group || 'Other Articles') - GROUPS.indexOf(B.group || 'Other Articles');
    if (g) return g;
    if (A.ord != null || B.ord != null) return (A.ord ?? 999) - (B.ord ?? 999);

    return sortKey(A.title) < sortKey(B.title) ? -1 : 1;
  });

const tablesOf = k => (DATA[k].meta.tables || []).map(i => DATA.stats.tables[i]);

const STCATS = [];

for (const k of ORDER) {
  const m = DATA[k].meta;
  if (m.kind !== 'stats') continue;
  let c = STCATS.find(x => x.cat === m.cat);
  if (!c) STCATS.push((c = { cat: m.cat, keys: [] }));
  c.keys.push(k);
}

const catOf = k => STCATS.find(c => c.keys.includes(k));

const TXT = {};

for (const k of ORDER) {
  const a = DATA[k];
  let t = a.meta.title + ' ' + (a.meta.guide || '');
  for (const b of a.blocks || [])
    t += ' ' + (b.html || '') + ' ' + (b.cap || '') + ' ' + (b.items ? b.items.join(' ') : '');
  if (a.items) t += ' ' + a.items.map(x => x.n).join(' ');
  if (a.ents) t += ' ' + a.ents.map(x => x[0]).join(' ');
  for (const T of a.tables || tablesOf(k))
    t += ' ' + T.title + ' ' + T.rows.map(r => (r.n || r.ph) + ' ' + (r.st || '')).join(' ');
  TXT[k] = fold(t.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&'));
}

const normRef = t =>
  fold(t)
    .toUpperCase()
    .replace(/[–—-]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/[\s.,;:]+$/, '')
    .trim();

const REF = { 'SS': 'ss' };

for (const k of ORDER) {
  const m = DATA[k].meta;
  for (const n of [m.title, m.guide])
    if (n) {
      REF[normRef(n)] = k;
      REF[normRef(n.replace(/,\s*\d{4}.*$/, ''))] = k;
    }
}

for (const k of ORDER) for (const T of tablesOf(k)) REF['TABLE ' + T.num] = k;

REF['STATISTICAL TABLES'] = REF['STATISTICAL SUPPLEMENT'] = 'st-pop-1970';

function linkRefs(el) {
  for (const sp of el.querySelectorAll('span.sc')) {
    const parts = sp.textContent.split(/(;\s*)/);
    let changed = false;
    const after = sp.nextSibling && sp.nextSibling.nodeType === 3 ? sp.nextSibling.textContent : '';
    const secT =
      after.trim() === ':' && sp.nextSibling.nextSibling && sp.nextSibling.nextSibling.nodeName === 'EM'
        ? sp.nextSibling.nextSibling.textContent
        : '';
    const out = parts.map((p, i) => {
      if (i % 2 === 1 || !p.trim()) return esc(p);
      const k =
        sp.dataset.to && DATA[sp.dataset.to] && normRef(p) === 'STATISTICAL TABLES'
          ? sp.dataset.to
          : REF[normRef(p)];
      if (!k || !DATA[k] || k === current) return esc(p);
      const dm = i === parts.length - 1 && after.match(/^,\s*(\d{4})/);
      if (dm && !String(DATA[k].meta.title).includes(dm[1])) return esc(p);
      changed = true;
      return `<a class="xref" href="#${k}" data-art="${k}"${i === parts.length - 1 && secT ? ` data-sec="${esc(secT)}"` : ''}>${esc(p)}</a>`;
    });
    if (changed) sp.innerHTML = out.join('');
  }
  for (const sp of el.querySelectorAll('span.qv')) {
    const k = REF[normRef(sp.dataset.ref || sp.textContent)];
    if (k && DATA[k] && k !== current)
      sp.innerHTML = `<a class="xref" href="#${k}" data-art="${k}">${sp.innerHTML}</a>`;
  }
}
