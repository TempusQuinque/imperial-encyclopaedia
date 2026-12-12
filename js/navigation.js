const toc = document.getElementById('toc'),
  qIn = document.getElementById('q'),
  tocBtn = document.getElementById('toc-toggle');

const npOf = k => {
  const m = DATA[k].meta,
    n = m.pp,
    pl = (DATA[k].blocks || []).filter(b => b.t === 'plate').length;
  if (m.kind || !n) return ['', ''];
  return [
    `${n} ${n === 1 ? 'p.' : 'pp.'}`,
    `${n} ${n === 1 ? 'page' : 'pages'}${pl ? ` and ${pl} ${pl === 1 ? 'plate' : 'plates'}` : ''}`
  ];
};

const npSpan = k => {
  const [s, l] = npOf(k);
  return s ? `<span class="np" aria-label="${l}">${s}</span>` : '<span class="np" aria-hidden="true"></span>';
};

const tocTitle = k => {
  const l = npOf(k)[1];
  return subline(DATA[k].meta)[1] + (l ? '; ' + l : '');
};

const tocName = k => esc(DATA[k].meta.title).replace(/\d{4}–\d{2,4}/g, d => `<span class="nw">${d}</span>`);

const tocRow = k =>
  `<li><button class="vol" type="button" data-art="${k}" aria-pressed="false" title="${tocTitle(k)}"><b>${tocName(k)}</b><span class="vp" aria-label="${subline(DATA[k].meta)[1]}">${subline(DATA[k].meta)[0].replace(/^XXIV, (?=Pl\.)/, '')}</span>${npSpan(k)}<span class="intext" hidden>mentioned in the text</span></button></li>`;

function ppSync(k) {
  const m = DATA[k].meta;
  if (m.kind) return;
  try {
    if (!document.fonts.check('13.4px "Libre Caslon Text"')) return;
  } catch (e) {
    return;
  }
  const n = stack.querySelectorAll('.page[data-folio]').length;
  if (!n || m.pp === n) return;
  m.pp = n;
  const b = toc.querySelector(`.vol[data-art="${k}"]`);
  if (!b) return;
  const o = b.querySelector('.np');
  if (o) o.outerHTML = npSpan(k);
  b.title = tocTitle(k);
}

const tocStats =
  () => `<li class="st-grp"><button class="vol st-disc" type="button" aria-expanded="false" aria-controls="st-cats"><b>Statistical Tables</b><span class="vp" aria-label="Statistical Supplement">Stat. Supp.</span><span class="np" aria-hidden="true"></span></button>
  <ul id="st-cats" class="st-cats" hidden>${STCATS.map((c, i) => `<li class="stcat" data-ci="${i}"><button class="vol stc" type="button" data-cat="${i}" aria-pressed="false"><b>${esc(c.cat)}</b><span class="intext" hidden>found in the tables</span></button><span class="yrs">${c.keys.map(k => `<button class="yr" type="button" data-art="${k}" aria-pressed="false" aria-label="${esc(DATA[k].meta.title)}">${DATA[k].meta.yr}</button>`).join('')}</span></li>`).join('')}</ul></li>`;

const tocGroup = g => {
  const ks = ORDER.filter(k => (DATA[k].meta.group || 'Other Articles') === g);
  if (!ks.length) return '';
  const plain = ks.filter(k => DATA[k].meta.kind !== 'stats');

  return `<section class="tg" data-g="${esc(g)}"><h2><button class="tg-h" type="button" aria-expanded="true">${g}<span class="tg-n">${plain.length + (plain.length < ks.length ? STCATS.length : 0)}</span></button></h2><ul>${plain.map(tocRow).join('')}${plain.length < ks.length ? tocStats() : ''}</ul></section>`;
};

toc.innerHTML =
  '<h2 class="toc-h">Contents by Subject</h2><div class="toc-cols">' +
  TOCCOLS.map(c => `<div class="toc-col">${c.map(tocGroup).join('')}</div>`).join('') +
  '</div>' +
  '<p class="toc-none" hidden>No entries found.</p>';

const stDisc = toc.querySelector('.st-disc'),
  stCats = toc.querySelector('.st-cats');

let stOpen = true;

function setSt(open) {
  if (!stDisc) return;
  stDisc.setAttribute('aria-expanded', String(open));
  stCats.hidden = !open;
}

if (stDisc)
  stDisc.addEventListener('click', () => {
    stOpen = stCats.hidden;
    setSt(stOpen);
  });

setSt(true);

const tgNarrow = window.matchMedia('(max-width:899px)');

function tgSync() {
  toc.querySelectorAll('.tg').forEach(sec => {
    const b = sec.querySelector('.tg-h'),
      open = !tgNarrow.matches || !sec.classList.contains('shut') || toc.classList.contains('searching');
    b.setAttribute('aria-expanded', String(open));
    b.tabIndex = tgNarrow.matches ? 0 : -1;
  });
}

function tgReset() {
  const g = current ? DATA[current].meta.group || 'Other Articles' : null;
  toc.querySelectorAll('.tg').forEach(sec => sec.classList.toggle('shut', sec.dataset.g !== g));
  tgSync();
}

toc.addEventListener('click', e => {
  const b = e.target.closest('.tg-h');
  if (!b || !tgNarrow.matches) return;
  b.closest('.tg').classList.toggle('shut');
  tgSync();
});

tgNarrow.addEventListener('change', tgSync);

function markToc() {
  tgReset();
  toc
    .querySelectorAll('[data-art]')
    .forEach(b => b.setAttribute('aria-pressed', String(b.dataset.art === current)));
  toc
    .querySelectorAll('[data-cat]')
    .forEach(b =>
      b.setAttribute('aria-pressed', String(!!current && STCATS[+b.dataset.cat].keys.includes(current)))
    );
  if (current && DATA[current].meta.kind === 'stats' && !qIn.value.trim()) {
    stOpen = true;
    setSt(true);
  }
}

const narrow = () => window.innerWidth < 840;

function setToc(open, remember) {
  toc.hidden = !open;
  document.body.classList.toggle('toc-open', open);
  {
    const sb = document.getElementById('shelfbox');
    if (sb && sb.firstChild) {
      shelfSel = open ? null : current ? volOf(current) : shelfSel;
      shelfPanel();
    }
  }
  tocBtn.setAttribute('aria-expanded', String(open));
  tocBtn.textContent = open ? 'Hide Content Map' : 'Content Map';
  if (remember)
    try {
      localStorage.setItem('ie-toc', open ? 'open' : 'closed');
    } catch (e) {}
}

setToc(!current, false);

tocBtn.addEventListener('click', () => {
  if (!toc.hidden) {
    home();
    return;
  }
  setToc(true, false);
  if (!toc.hidden) {
    const r = toc.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.55)
      window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 12) });
  }
});

function filter() {
  const q = fold(qIn.value.trim());
  let shown = 0;
  const hitK = k => !q || fold(DATA[k].meta.title).includes(q) || (q.length >= 3 && TXT[k].includes(q));
  toc.querySelectorAll('.tg').forEach(sec => {
    let any = false;
    sec.querySelectorAll('.vol[data-art]').forEach(b => {
      const k = b.dataset.art;
      const inTitle = fold(DATA[k].meta.title).includes(q);
      const hit = !q || inTitle || (q.length >= 3 && TXT[k].includes(q));
      b.parentElement.hidden = !hit;
      b.querySelector('.intext').hidden = !(q && hit && !inTitle);
      if (hit) {
        any = true;
        shown++;
      }
    });
    let anySt = false;
    sec.querySelectorAll('.stcat').forEach(li => {
      const c = STCATS[+li.dataset.ci];
      const inName = !q || fold(c.cat).includes(q) || 'statistical tables'.includes(q);
      let n = 0;
      li.querySelectorAll('.yr').forEach(y => {
        const h = inName || hitK(y.dataset.art);
        y.hidden = !h;
        if (h) n++;
      });
      li.hidden = !n;
      li.querySelector('.intext').hidden = !(
        q &&
        n &&
        !inName &&
        !c.keys.some(k => fold(DATA[k].meta.title).includes(q))
      );
      if (n) {
        anySt = true;
        any = true;
        shown++;
      }
    });
    const grp = sec.querySelector('.st-grp');
    if (grp) {
      grp.hidden = !anySt;
      setSt(q ? anySt : stOpen);
    }
    sec.hidden = !any;
  });
  toc.querySelector('.toc-none').hidden = shown > 0;
  toc.classList.toggle('searching', !!q);
  tgSync();
}

qIn.addEventListener('input', () => {
  if (toc.hidden) setToc(true, false);
  filter();
  highlight();
});

qIn.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const b = [...toc.querySelectorAll('.vol[data-art],.stc')].find(x => !x.closest('[hidden]'));
    if (b) b.click();
  }
});

function highlight() {
  stack.querySelectorAll('mark.hl').forEach(m => {
    m.replaceWith(document.createTextNode(m.textContent));
  });
  stack.normalize();
  const q = qIn.value.trim();
  if (q.length < 3) return;
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const w = document.createTreeWalker(stack, NodeFilter.SHOW_TEXT, {
    acceptNode: n =>
      n.parentElement.closest('.rh,.foot,script,style,button')
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT
  });
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    const t = n.textContent;
    if (!re.test(t)) continue;
    re.lastIndex = 0;
    const f = document.createDocumentFragment();
    let last = 0,
      m;
    while ((m = re.exec(t))) {
      f.append(t.slice(last, m.index));
      const mk = document.createElement('mark');
      mk.className = 'hl';
      mk.textContent = m[0];
      f.append(mk);
      last = m.index + m[0].length;
    }
    f.append(t.slice(last));
    n.replaceWith(f);
  }
}

const trail = [],
  trailBox = document.getElementById('trail'),
  backBtn = document.getElementById('back'),
  pn = document.getElementById('pn');

function go(k, how, backY) {
  if (!DATA[k]) return;
  const keepY = window.scrollY;
  if (k === current) {
    if (how !== 'toc' && how !== 'home' && how !== 'shelf') return;
    current = null;
    trail.length = 0;
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {}
    if (how !== 'shelf') setToc(how !== 'home' && !narrow(), false);
    render().then(() => window.scrollTo({ top: narrow() || how === 'home' ? 0 : keepY }));
    return;
  }
  if (how === 'ref') trail.push({ k: current, y: keepY });
  else if (how !== 'back' && how !== 'year') trail.length = 0;
  current = k;
  try {
    history.replaceState(null, '', '#' + k);
  } catch (e) {}
  if (narrow() && how === 'toc') setToc(false, false);
  render().then(() => {
    if (((how === 'shelf' || how === 'toc') && !narrow()) || how === 'year') window.scrollTo({ top: keepY });
    else if (how === 'toc' && narrow()) window.scrollTo({ top: 0 });
    else if (how === 'back' && backY != null) window.scrollTo({ top: backY });
    else {
      const el = trail.length ? trailBox : stack;
      window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 8) });
    }
  });
}

toc.addEventListener('click', e => {
  if (e.target.closest('.st-disc')) return;
  const c = e.target.closest('[data-cat]');
  if (c) {
    const all = STCATS[+c.dataset.cat].keys;
    if (all.includes(current)) go(current, 'toc');
    else {
      const vis = [...c.parentElement.querySelectorAll('.yr')].filter(y => !y.hidden).map(y => y.dataset.art);
      go(vis[vis.length - 1] || all[all.length - 1], 'toc');
    }
    return;
  }
  const b = e.target.closest('[data-art]');
  if (b) go(b.dataset.art, 'toc');
});

stack.addEventListener('click', e => {
  const b = e.target.closest('[data-year]');
  if (b) go(b.dataset.year, 'year');
});

let seek = null;

stack.addEventListener('click', e => {
  const a = e.target.closest('a.xref');
  if (!a) return;
  e.preventDefault();
  seek = a.dataset.sec ? { h: a.dataset.sec } : null;
  go(a.dataset.art, 'ref');
});

function home() {
  shelfSel = null;
  if (current) go(current, 'home');
  else {
    setToc(false, false);
    shelfPanel();
    window.scrollTo({ top: 0 });
  }
}

window.addEventListener('hashchange', () => {
  const k = location.hash.slice(1);
  if (k === (current || '')) return;
  if (!k) home();
  else if (DATA[k] && !DATA[k].meta.store) go(k, 'seq');
});

document.getElementById('home').addEventListener('click', e => {
  e.preventDefault();
  home();
  setToc(true, false);
});

backBtn.addEventListener('click', () => {
  const t = trail.pop();
  if (t) go(t.k, 'back', t.y);
});

pn.addEventListener('click', e => {
  const b = e.target.closest('button[data-go]');
  if (b) go(b.dataset.go, 'seq');
});
