function build(b) {
  let el;
  switch (b.t) {
    case 'p':
      el = document.createElement('p');
      el.innerHTML = b.html;
      if (b.cls) el.className = b.cls;
      if (b.tnote) el.classList.add('tnote');
      linkRefs(el);
      break;
    case 'h':
      el = document.createElement('h2');
      el.className = 'sec';
      el.innerHTML = b.html;
      break;
    case 'fig':
    case 'plate':
    case 'wfig':
      el = document.createElement('figure');
      el.className =
        'fig' +
        (b.t === 'wfig' ? ' wide' : '') +
        (b.t === 'plate' ? ' plate' : '') +
        (b.line ? ' line' : '') +
        (b.round ? ' round' : '') +
        (b.nozoom ? ' nozoom' : '');
      el.innerHTML = `<button class="zoom" type="button" aria-label="Enlarge figure ${b.n}"><span class="ht"><img alt="${esc(b.alt)}" width="${b.w}" height="${b.h}" loading="lazy" decoding="async" src="${IMGS[b.pimg || b.img]}"></span></button><figcaption class="cap">${b.cap}</figcaption>`;
      if (b.t === 'plate') {
        el.dataset.img = b.img;
        prefetchPlate(b.img);
      }
      break;
    case 'table':
      el = document.createElement('div');
      el.className =
        'tbl' + (b.cols > 3 ? ' wide' : '') + (b.tight ? ' tight' : '') + (b.spaced ? ' spaced' : '');
      el.innerHTML = (b.cap ? `<div class="tcap">${b.cap}</div>` : '') + b.html;
      break;
    case 'ol':
      el = document.createElement('ol');
      el.className = 'prov';
      el.start = b.start || 1;
      el.innerHTML = b.items.map(i => `<li>${i}</li>`).join('');
      linkRefs(el);
      break;
  }
  el.dataset.t = b.t;
  return el;
}

function textNodes(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const a = [];
  while (w.nextNode()) a.push(w.currentNode);
  return a;
}

function wordStarts(N) {
  const a = [];
  let sp = true;
  N.forEach((t, ni) => {
    const x = t.textContent;
    for (let i = 0; i < x.length; i++) {
      const w = /\s/.test(x[i]);
      if (!w && sp) a.push([ni, i]);
      sp = w;
    }
  });
  return a;
}

function countWords(el) {
  return wordStarts(textNodes(el)).length;
}

function head(el, k) {
  const c = el.cloneNode(true),
    N = textNodes(c),
    W = wordStarts(N);
  if (k < W.length) {
    const [ni, off] = W[k];
    N[ni].textContent = N[ni].textContent.slice(0, off).replace(/\s+$/, '');
    for (let j = ni + 1; j < N.length; j++) N[j].textContent = '';
    for (let j = ni - 1; j >= 0 && !N[j + 1].textContent; j--)
      N[j].textContent = N[j].textContent.replace(/\s+$/, '');
  }
  return c;
}

function tail(el, k) {
  const c = el.cloneNode(true),
    N = textNodes(c),
    W = wordStarts(N);
  if (k < W.length) {
    const [ni, off] = W[k];
    for (let j = 0; j < ni; j++) N[j].textContent = '';
    N[ni].textContent = N[ni].textContent.slice(off);
  } else N.forEach(t => (t.textContent = ''));
  c.classList.add('cont');
  c.classList.remove('lead', 'first');
  return c;
}

function used(c) {
  const l = c.lastElementChild;
  if (!l) return 0;
  const cs = getComputedStyle(l);
  return l.offsetTop + l.offsetHeight + parseFloat(cs.marginBottom || 0);
}

const LH = 18;

function layout(art) {
  paginate(art, null);
  const pages = [...stack.querySelectorAll('.page[data-folio]')];
  const last = pages[pages.length - 1];
  if (!last) return;
  const cs = last.querySelectorAll('.col');
  const full = cs[0].clientHeight;
  const total = used(cs[0]) + used(cs[1]);
  if (total > 2 * full - 4 * LH) return;
  const lastFolio = +last.dataset.folio;

  let h = Math.max(6 * LH, Math.ceil(total / 2 / LH) * LH + LH);
  for (let i = 0; i < 14 && h < full; i++) {
    paginate(art, { folio: lastFolio, h });
    const pg = [...stack.querySelectorAll('.page[data-folio]')];
    const l2 = pg[pg.length - 1];
    const c2 = l2.querySelectorAll('.col');
    if (
      +l2.dataset.folio === lastFolio &&
      c2[0].scrollHeight <= c2[0].clientHeight + 0.5 &&
      c2[1].scrollHeight <= c2[1].clientHeight + 0.5
    )
      return;
    h += LH * 2;
  }
  paginate(art, null);
}

function paginate(art, balance, longFolio) {
  const { meta, blocks } = DATA[art];
  stack.innerHTML = '';
  let folio = meta.start,
    page = null,
    cols = null,
    ci = 0,
    first = true,
    plateNo = 0;
  const deferred = [],
    plates = [],
    wides = [];

  function makePage() {
    const p = document.createElement('section');
    const verso = folio % 2 === 0;
    p.className = 'page prose ' + (verso ? 'verso' : 'recto');
    p.setAttribute('aria-label', `Page ${folio}`);
    p.dataset.folio = folio;
    const guide = `<span class="guide">${meta.guide}</span>`;
    p.innerHTML = `<div class="rh">${verso ? `<span class="l folio">${folio}</span>${guide}<span class="r"></span>` : `<span class="l"></span>${guide}<span class="r folio">${folio}</span>`}</div>
      <div class="cols"><div class="col"></div><div class="col"></div></div>
      <div class="foot">${sigFor(folio, meta.vol ? 'VOL. ' + meta.vol : '')}</div>`;
    if (folio === longFolio) p.classList.add('long');
    if (balance && folio === balance.folio) {
      const cc = p.querySelector('.cols');
      cc.style.flex = '0 0 auto';
      cc.style.height = balance.h + 'px';
    }
    first = false;
    folio++;
    return p;
  }
  function makePlate(b) {
    plateNo++;
    const p = document.createElement('section');
    p.className = 'page plate';
    p.setAttribute('aria-label', `Plate ${ROMAN[plateNo] || plateNo}`);
    p.innerHTML = `<div class="rh"><span class="l"></span><span class="guide">${meta.guide}</span><span class="r">PLATE ${ROMAN[plateNo] || plateNo}</span></div><div class="plate-body"></div><div class="foot"></div>`;
    p.querySelector('.plate-body').appendChild(build(b));
    const row = document.createElement('div');
    row.className = 'plate-row';
    row.appendChild(p);
    return row;
  }
  const col = () => cols[ci];
  const fits = c => c.scrollHeight <= c.clientHeight + 0.5;
  const underWide = c => !!c.closest('.page').querySelector(':scope>.wide,:scope>.wtbl');
  function newPage() {
    if (folio % 2 === 0) while (plates.length) stack.appendChild(makePlate(plates.shift()));
    page = makePage();
    stack.appendChild(page);
    if (wides.length) {
      const x = wides.shift();
      let w;
      if (x.tb) {
        w = document.createElement('div');
        w.className = 'wtbl';
        w.appendChild(build(x.tb));
        if (x.note) w.appendChild(build(x.note));
      } else w = build(x);
      page.insertBefore(w, page.querySelector('.cols'));
    }
    cols = page.querySelectorAll('.col');
    ci = 0;
    placeDeferred();
  }
  function nextCol() {
    if (ci === 0) {
      ci = 1;
      placeDeferred();
    } else newPage();
  }
  function placeDeferred() {
    while (deferred.length) {
      const el = deferred[0],
        nx = deferred[1],
        pair = el.dataset.t === 'table' && nx && nx.classList.contains('tnote'),
        n = pair ? 2 : 1;
      const c = col();
      c.appendChild(el);
      if (pair) c.appendChild(nx);
      if (el.dataset.t === 'table') autoSpace(el);
      if (fits(c) || (c.children.length === n && !underWide(c))) {
        deferred.splice(0, n);
      } else {
        c.removeChild(el);
        if (pair) c.removeChild(nx);
        break;
      }
    }
  }
  function placePara(el) {
    const c = col();
    c.appendChild(el);
    if (fits(c)) return;
    c.removeChild(el);
    const total = countWords(el);
    let lo = 0,
      hi = total;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const part = head(el, mid);
      c.appendChild(part);
      const ok = fits(c);
      c.removeChild(part);
      if (ok) lo = mid;
      else hi = mid - 1;
    }
    if (lo > 0 && total - lo < 4) {
      const pm = head(el, lo);
      c.appendChild(pm);
      const H = pm.offsetHeight;
      c.removeChild(pm);
      let a = 0,
        b = lo;
      while (a < b) {
        const m = Math.ceil((a + b) / 2);
        const pt = head(el, m);
        c.appendChild(pt);
        const ok = pt.offsetHeight <= H - LH + 1;
        c.removeChild(pt);
        if (ok) a = m;
        else b = m - 1;
      }
      lo = a;
    }
    if (lo > 0) {
      const part = head(el, lo);
      part.classList.add('split');
      c.appendChild(part);
      if (part.offsetHeight < 2 * LH - 1 || total - lo < 4) {
        c.removeChild(part);
        lo = 0;
      }
    }
    if (lo === 0) {
      const empty = c.children.length === 0;
      let h = c.lastElementChild;
      if (!(h && h.tagName === 'H2' && c.children.length > 1)) h = null;
      if (h) c.removeChild(h);
      nextCol();
      if (h) col().appendChild(h);
      if (empty) {
        col().appendChild(el);
        return;
      }
      placePara(el);
      return;
    }
    const rest = tail(el, lo);
    nextCol();
    placePara(rest);
  }
  function placeList(el) {
    const c = col();
    c.appendChild(el);
    if (fits(c)) return;
    const items = [...el.children];
    el.innerHTML = '';
    let start = el.start,
      i = 0;
    for (; i < items.length; i++) {
      el.appendChild(items[i]);
      if (!fits(c)) {
        el.removeChild(items[i]);
        break;
      }
    }
    if (el.children.length === 0) c.removeChild(el);
    if (i < items.length) {
      const rest = document.createElement('ol');
      rest.className = 'prov';
      rest.start = start + i;
      items.slice(i).forEach(x => rest.appendChild(x));
      nextCol();
      placeList(rest);
    }
  }
  function placeBlock(el) {
    const c = col();
    c.appendChild(el);
    if (fits(c)) return;
    c.removeChild(el);
    const wasEmpty = c.children.length === 0;
    if (wasEmpty) {
      c.appendChild(el);
      return;
    }
    nextCol();
    col().appendChild(el);
  }

  function autoSpace(el) {
    if (el.dataset.as) return;
    el.dataset.as = '1';
    if (!el.classList.contains('tbl') || el.classList.contains('spaced')) return;
    const lh = parseFloat(getComputedStyle(el.querySelector('table') || el).lineHeight) || 13.4;
    for (const tr of el.querySelectorAll('tbody tr')) {
      const td = tr.firstElementChild;
      if (!td) continue;
      const cs = getComputedStyle(td);
      if (
        tr.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) >
        1.5 * lh
      ) {
        el.classList.add('spaced');
        return;
      }
    }
  }

  newPage();
  for (const b of blocks) {
    if (b.t === 'plate') {
      plates.push(b);
      continue;
    }
    if (b.t === 'wfig') {
      wides.push(b);
      continue;
    }
    if (b.t === 'table' && b.span) {
      wides.push({ tb: b, note: null });
      continue;
    }
    if (
      b.t === 'p' &&
      b.tnote &&
      wides.length &&
      wides[wides.length - 1].tb &&
      !wides[wides.length - 1].note
    ) {
      wides[wides.length - 1].note = b;
      continue;
    }
    if (b.brk === 'page' && (ci === 1 || col().children.length)) newPage();
    const el = build(b);
    if (b.t === 'fig' || b.t === 'table') {
      if (deferred.length) {
        deferred.push(el);
        continue;
      }
      const c = col();
      c.appendChild(el);
      if (b.t === 'table') autoSpace(el);
      if (!fits(c)) {
        c.removeChild(el);
        if (c.children.length === 0 && !underWide(c)) {
          c.appendChild(el);
        } else deferred.push(el);
      }
      continue;
    }
    if (b.t === 'h') {
      const c = col();
      c.appendChild(el);
      if (!fits(c) || c.clientHeight - used(c) < 3 * LH) {
        c.removeChild(el);
        nextCol();
        col().appendChild(el);
      }
      continue;
    }
    if (b.t === 'p') {
      if (b.tnote && deferred.length && deferred[deferred.length - 1].dataset.t === 'table') {
        deferred.push(el);
        continue;
      }
      if (b.tnote) {
        const c = col(),
          t = c.lastElementChild;
        if (t && t.dataset.t === 'table' && c.children.length > 1) {
          c.appendChild(el);
          if (fits(c)) continue;
          c.removeChild(el);
          c.removeChild(t);
          deferred.push(t, el);
          continue;
        }
      }
      placePara(el);
      continue;
    }
    if (b.t === 'ol') {
      placeList(el);
      continue;
    }
    placeBlock(el);
  }
  while (deferred.length) {
    nextCol();
  }
  while (wides.length) {
    newPage();
  }
  while (plates.length) stack.appendChild(makePlate(plates.shift()));
}

function flow(art) {
  const { meta, blocks } = DATA[art];
  stack.innerHTML = '';
  const f = document.createElement('article');
  f.className = 'flow';
  f.innerHTML = `<div class="rh"><span class="guide">${meta.guide}</span></div>`;
  for (const b of blocks) f.appendChild(build(b));
  stack.appendChild(f);
}
