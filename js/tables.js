const fmt = (v, d = 0) =>
  !v
    ? '—'
    : Number(v)
        .toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d })
        .replace('.', '·');

function stHead() {
  return `<thead><tr><th>No.</th><th>State or Territory</th><th>Population<br>(thousands)</th><th>Gross Product<br>(million Inter-<br>national Units)</th><th>Product per<br>Head (Inter-<br>national Units)</th><th>Political Status</th></tr>
  <tr class="cn"><th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th><th>(5)</th><th>(6)</th></tr></thead>`;
}

function stRow(r, i) {
  const dep = r.rk === '-';
  const tr = document.createElement('tr');
  tr.className = (dep ? 'dep' : '') + ((i + 1) % 5 === 0 ? ' five' : '');
  tr.innerHTML = `<td class="rk">${dep ? '–' : r.rk}</td><td class="nm"><span>${esc(r.n)}</span></td><td class="num${r.u >= 100000 ? ' est' : ''}">${fmt((Math.round(r.p / r.u) * r.u) / 1000, r.p < 100000 ? 1 : 0)}</td><td class="num">${fmt(r.gi, r.gi > 0 && r.gi < 10 ? 1 : 0)}</td><td class="num">${fmt(r.iu)}</td><td class="stt">${esc(r.st)}</td>`;
  return tr;
}

function stTotal(T) {
  const tr = document.createElement('tr');
  tr.className = 'tot';
  tr.innerHTML = `<td class="nm tot-lab" colspan="2"><span>TOTAL, ALL STATES AND TERRITORIES</span></td><td class="num">${fmt(Math.round(T.total.p / 1e6) * 1000)}</td><td class="num">${fmt(T.total.gi)}</td><td class="num">${fmt(T.total.iu)}</td><td class="stt"></td>`;
  return tr;
}

function ctHead() {
  return `<thead><tr><th>No.</th><th>City</th><th>State or Territory</th><th>Population<br>(thousands)</th></tr>
  <tr class="cn"><th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th></tr></thead>`;
}

function ctRow(r, i) {
  const tr = document.createElement('tr');
  tr.className = (i + 1) % 5 === 0 ? 'five' : '';
  tr.innerHTML = `<td class="rk">${r.rk}</td><td class="nm"><span>${esc(r.n)}</span></td><td class="stt ct">${esc(r.st)}</td><td class="num${r.u >= 100000 ? ' est' : ''}">${fmt(r.p / 1000)}</td>`;
  return tr;
}

const CT_SUB = '(Cities are ranked by population.)';

function nvHead(T) {
  return `<thead><tr><th>No.</th><th>${T.lab || 'Navy'}</th>${T.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
  <tr class="cn">${Array.from({ length: T.cols.length + 2 }, (_, i) => `<th>(${i + 1})</th>`).join('')}</tr></thead>`;
}

function nvRow(T, r, i) {
  const tr = document.createElement('tr');
  tr.innerHTML =
    `<td class="rk">${r.rk}</td><td class="nm nv"><span>${esc(r.n)}</span></td>` +
    r.c
      .map(
        (v, k) =>
          `<td class="num nv">${fmt(v, T.decs && T.decs[k] && (v % 1 || T.decs[k] === 2) ? 1 : 0)}</td>`
      )
      .join('');
  return tr;
}

function coHead(T) {
  const pt = !!T && T.rows.some(r => r.ph);
  return `<thead><tr><th>No.</th><th>${esc((T && T.lab) || (pt ? 'Undertaking' : 'Company'))}</th><th>Country</th><th>Seat</th><th>Chief Business</th><th>${pt ? 'Million<br>International<br>Units' : '<span class="nw">' + esc((T && T.unit) || 'Sales') + ' (million</span><br>International<br>Units)'}</th></tr>
  <tr class="cn"><th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th><th>(5)</th><th>(6)</th></tr></thead>`;
}

function coRow(r, i) {
  const tr = document.createElement('tr');
  if (r.ph) {
    tr.className = 'part';
    tr.innerHTML = `<td colspan="6">${esc(r.ph)}</td>`;
    return tr;
  }
  tr.className = r.rk % 5 === 0 ? 'five' : '';
  tr.innerHTML = `<td class="rk">${r.rk}</td><td class="nm"><span>${esc(r.n)}</span></td><td class="stt ct">${esc(r.st)}</td><td class="stt ct">${esc(r.seat)}</td><td class="stt ct">${esc(r.b)}</td><td class="num">${fmt(r.c[0])}</td>`;
  return tr;
}

const tHead = T =>
  T.type === 'cities' ? ctHead() : T.type === 'co' ? coHead(T) : T.type === 'navy' ? nvHead(T) : stHead();

const tRow = (T, r, i) =>
  T.type === 'cities'
    ? ctRow(r, i)
    : T.type === 'co'
      ? coRow(r, i)
      : T.type === 'navy'
        ? nvRow(T, r, i)
        : stRow(r, i);

const tSub = T => (T.type === 'cities' ? CT_SUB : T.type === 'navy' || T.type === 'co' ? T.sub : ST_SUB);

const ST_SUB =
  '(Gross product and product per head in International Units. States are ranked by gross product; dependencies and component parts, marked –, are not ranked.)';

const tCls = T =>
  'st' + (T.type === 'cities' ? ' ct' : '') + (T.type === 'navy' && T.cols.length <= 2 ? ' narrow' : '');

const noteHTML = T =>
  esc(T.note)
    .replace(/\bsee TABLE ([IVX]+)\b/g, (x, n) => {
      const k = REF['TABLE ' + n];
      return k && k !== current ? `see <a class="xref" href="#${k}" data-art="${k}">TABLE ${n}</a>` : x;
    })
    .replace(/International Units/, x => {
      const k = REF['INTERNATIONAL UNIT'];
      return k && DATA[k] ? `<a class="xref" href="#${k}" data-art="${k}">${x}</a>` : x;
    });

function stSwitch() {
  const c = catOf(current);
  if (!c || c.keys.length < 2) return null;
  const d = document.createElement('div');
  d.className = 'st-switch';
  d.setAttribute('role', 'group');
  d.setAttribute('aria-label', c.cat + ': choose the year');
  d.innerHTML =
    `<span class="lab">${esc(c.cat)}</span>` +
    c.keys
      .map(
        k =>
          `<button type="button" class="yr" data-year="${k}" aria-pressed="${k === current}">${DATA[k].meta.yr}</button>`
      )
      .join('');
  return d;
}

function statsTables(wide) {
  const m = DATA[current].meta,
    tabs = tablesOf(current);
  stack.innerHTML = '';
  const sw = stSwitch();
  if (sw) stack.appendChild(sw);
  if (!wide) {
    const fl = document.createElement('article');
    fl.className = 'flow';
    fl.innerHTML = `<div class="rh"><span class="guide">${m.guide}</span></div>`;
    for (const T of tabs) {
      const h = document.createElement('div');
      h.innerHTML = `<p class="st-title">TABLE ${T.num}.—${T.title}</p><p class="st-sub">${tSub(T)}</p>`;
      fl.appendChild(h);
      const sc = document.createElement('div');
      sc.className = 'st-scroll';
      const tb = document.createElement('table');
      tb.className = tCls(T);
      tb.innerHTML = tHead(T) + '<tbody></tbody>';
      const body = tb.tBodies[0];
      T.rows.forEach((r, i) => body.appendChild(tRow(T, r, i)));
      body.lastElementChild.classList.add('last');
      if (T.total) body.appendChild(stTotal(T));
      sc.appendChild(tb);
      fl.appendChild(sc);
      const n = document.createElement('p');
      n.className = 'st-note';
      n.innerHTML = noteHTML(T);
      fl.appendChild(n);
    }
    stack.appendChild(fl);
    return;
  }
  let folio = m.start,
    first = true;
  function newPage(T, cont) {
    const p = document.createElement('section');
    const verso = folio % 2 === 0;
    p.className = 'page stats ' + (verso ? 'verso' : 'recto');
    p.dataset.folio = folio;
    p.setAttribute('aria-label', `Page ${folio}`);
    const g = `<span class="guide">${m.guide}</span>`;
    p.innerHTML = `<div class="rh">${verso ? `<span class="l folio">${folio}</span>${g}<span class="r"></span>` : `<span class="l"></span>${g}<span class="r folio">${folio}</span>`}</div>
      <div class="st-body">${cont ? `<p class="st-title cont">TABLE ${T.num}.—${T.type === 'cities' ? 'CITIES, ' : ''}${T.year} (continued)</p>` : `<p class="st-title">TABLE ${T.num}.—${T.title}</p><p class="st-sub">${tSub(T)}</p>`}
      <table class="${tCls(T)}">${tHead(T)}<tbody></tbody></table></div><div class="foot">${sigFor(folio, 'STAT. SUPP.')}</div>`;
    first = false;
    folio++;
    stack.appendChild(p);
    return { page: p, box: p.querySelector('.st-body'), body: p.querySelector('tbody') };
  }
  const over = b => b.scrollHeight > b.clientHeight + 0.5;
  let cur = null;
  tabs.forEach((T, ti) => {
    if (ti > 0 && cur) {
      const blk = document.createElement('div');
      blk.className = 'st-next';
      blk.innerHTML = `<p class="st-title">TABLE ${T.num}.—${T.title}</p><p class="st-sub">${tSub(T)}</p><table class="${tCls(T)}">${tHead(T)}<tbody></tbody></table>`;
      cur.box.appendChild(blk);
      const body = blk.querySelector('tbody');
      T.rows.forEach((r, i) => body.appendChild(tRow(T, r, i)));
      body.lastElementChild.classList.add('last');
      body.appendChild(T.total ? stTotal(T) : document.createElement('tr'));
      const note = document.createElement('p');
      note.className = 'st-note';
      note.innerHTML = noteHTML(T);
      blk.appendChild(note);
      if (!over(cur.box)) return;
      blk.remove();
    }
    cur = newPage(T, false);
    const parts = T.rows.some(x => x.ph);
    T.rows.forEach((r, i) => {
      const tr = tRow(T, r, i);
      if (r.np && cur.body.children.length) cur = newPage(T, true);
      cur.body.appendChild(tr);
      if (over(cur.box)) {
        cur.body.removeChild(tr);
        const mv = [];
        if (parts && !r.ph) {
          let h = cur.body.lastElementChild;
          while (h && !h.classList.contains('part')) h = h.previousElementSibling;
          if (h && h.previousElementSibling) {
            while (cur.body.lastElementChild !== h) {
              mv.unshift(cur.body.lastElementChild);
              cur.body.lastElementChild.remove();
            }
            mv.unshift(h);
            h.remove();
          }
        }
        cur = newPage(T, true);
        mv.forEach(x => cur.body.appendChild(x));
        cur.body.appendChild(tr);
      }
    });
    const lastRow = cur.body.lastElementChild;
    lastRow.classList.add('last');
    const tot = T.total ? stTotal(T) : document.createElement('tr');
    cur.body.appendChild(tot);
    const note = document.createElement('p');
    note.className = 'st-note';
    note.innerHTML = noteHTML(T);
    cur.box.appendChild(note);
    if (over(cur.box)) cur.page.classList.add('tight');
    if (over(cur.box)) cur.page.classList.add('tighter');
    if (over(cur.box)) {
      cur.page.classList.remove('tight', 'tighter');
      cur.body.removeChild(tot);
      note.remove();
      const carry = [];
      if (T.rows.some(r => r.ph)) {
        let h = cur.body.lastElementChild;
        while (h && !h.classList.contains('part')) h = h.previousElementSibling;
        if (h && h.previousElementSibling) {
          while (cur.body.lastElementChild !== h) {
            carry.unshift(cur.body.lastElementChild);
            cur.body.lastElementChild.remove();
          }
          carry.unshift(h);
          h.remove();
        }
      }
      cur = newPage(T, true);
      carry.forEach(x => cur.body.appendChild(x));
      cur.body.appendChild(tot);
      cur.box.appendChild(note);
    }
  });

  const pages = stack.querySelectorAll('.page.stats');
  if (m.start % 2 === 1 && pages.length > 1) pages[0].classList.add('solo');
}
