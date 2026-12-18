function afterRender() {
  if (!current) {
    trailBox.hidden = true;
    pn.innerHTML = '';
    seek = null;
    return;
  }
  stack.querySelectorAll('a.xref').forEach(a => {
    if (!a.textContent.trim()) a.replaceWith(...a.childNodes);
  });
  trailBox.hidden = !trail.length;
  if (trail.length) backBtn.innerHTML = `‹ Back to <i>${esc(DATA[trail[trail.length - 1].k].meta.title)}</i>`;
  const i = ORDER.indexOf(current),
    p = ORDER[i - 1],
    n = ORDER[i + 1];
  pn.innerHTML =
    (p
      ? `<button class="dbtn prev" type="button" data-go="${p}"><i>Previous</i>‹ ${esc(DATA[p].meta.title)}</button>`
      : '') +
    (n
      ? `<button class="dbtn next" type="button" data-go="${n}"><i>Next</i>${esc(DATA[n].meta.title)} ›</button>`
      : '');
  highlight();
  if (seek) {
    const sk = seek;
    seek = null;
    let pg = stack.querySelector('.page[data-folio="' + sk.f + '"]');
    if (!pg && sk.h) {
      const s = sk.h.toLowerCase();
      pg =
        [...stack.querySelectorAll('h2.sec')].find(h => {
          const t = h.textContent.replace(/^[IVXLC]+\.\s*/, '').toLowerCase();
          return t === s || t.startsWith(s + ',');
        }) || null;
    }
    if (!pg && sk.q) {
      const w = document.createTreeWalker(stack, NodeFilter.SHOW_TEXT);
      while (w.nextNode())
        if (w.currentNode.textContent.includes(sk.q) && !w.currentNode.parentElement.closest('.rh')) {
          pg = w.currentNode.parentElement;
          break;
        }
    }
    if (pg)
      setTimeout(() => {
        window.scrollTo({
          top: Math.max(
            0,
            pg.getBoundingClientRect().top + window.scrollY - (pg.classList.contains('page') ? 8 : 70)
          )
        });
        if (pg.classList.contains('page')) pg.classList.add('sought');
      }, 0);
  }
}

const VOLN =
  'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV'.split(' ');

const VOLR =
  'A|Annoy;Annual|Baltic;Baltimore|Braila;Brain|Casting;Cast-iron|Cole;Coleoptera|Damascus;Damask|Edfu;Edinburgh|Extortion;Extradition|Garrick;Garrison|Gunnison;Gunpowder|Hydrocarbons;Hydrogen|Jeremy;Jerez|Liberty;Libido|Maryborough;Maryland|Musk;Musket|Ozonides;P|Planting of Trees;Plants|Raymund;Raynal|Sarreguemines;Sarsaparilla|Sorcery;Sordello|Texas;Textile|Vascular Plants;Vase|Zygote'
    .split(';')
    .map(x => x.split('|'));

const volKeys = v =>
  ORDER.filter(k => {
    const m = DATA[k].meta;
    return v === 'S'
      ? m.kind === 'stats'
      : v === 'XXIV'
        ? m.kind === 'atlas' || m.kind === 'flags'
        : !m.kind && m.vol === v;
  });

const stub = t =>
  t
    .replace(/[^A-Za-z].*$/, '')
    .slice(0, 4)
    .toUpperCase();

let shelfSel = null;

const shelfBox = document.getElementById('shelfbox');

const volOf = k => {
  const m = DATA[k].meta;
  return m.kind === 'stats' ? 'S' : m.kind === 'atlas' || m.kind === 'flags' ? 'XXIV' : m.vol;
};

function shelfPanel() {
  const box = document.getElementById('sh-panel');
  if (!box) return;
  const up = shelfSel || (!toc.hidden && current ? volOf(current) : null);
  shelfBox.querySelectorAll('.sp').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === up)));
  const v = shelfSel;
  if (!v) {
    box.innerHTML =
      '<p class="sh-hint">Take down a volume to see the articles in it. The list of articles by subject is under <i>Content Map</i>.</p>';
    return;
  }
  const ks = volKeys(v);
  let h,
    rows = '';
  if (v === 'S') {
    h = '<h2>Statistical Supplement <span>Tables for 1950 and 1970</span></h2>';
    rows = STCATS.map(
      c =>
        `<li class="sh-st"><b>${esc(c.cat)}</b><span>${c.keys.map(k => `<button type="button" data-art="${k}" aria-label="${esc(DATA[k].meta.title)}">${DATA[k].meta.yr}</button>`).join('')}</span></li>`
    ).join('');
  } else if (v === 'XXIV') {
    h = '<h2>Volume XXIV <span>Atlas</span></h2>';
    const pl = k => String(DATA[k].meta.plate || '').replace('PLATE ', '');
    const ps = ks.slice().sort((a, b) => VOLN.indexOf(pl(a)) - VOLN.indexOf(pl(b)));
    rows = ps
      .map(
        k =>
          `<li><button type="button" data-art="${k}"><b>${esc(DATA[k].meta.title)}</b><i>Plate ${pl(k)}</i></button></li>`
      )
      .join('');
  } else {
    const r = VOLR[VOLN.indexOf(v)];
    h = `<h2>Volume ${v} <span>${r[0]} to ${r[1]}</span></h2>`;
    rows = ks
      .sort((a, b) => DATA[a].meta.start - DATA[b].meta.start)
      .map(
        k =>
          `<li><button type="button" data-art="${k}"><b>${esc(DATA[k].meta.title)}</b><i>${DATA[k].meta.start}</i></button></li>`
      )
      .join('');
  }
  box.innerHTML =
    h +
    (rows
      ? `<ul class="sh-list">${rows}</ul>`
      : '<p class="sh-hint">No article of this volume is reproduced in the present selection.</p>');
  box
    .querySelectorAll('[data-art]')
    .forEach(b => b.setAttribute('aria-pressed', String(b.dataset.art === current)));
}

function shelf() {
  document.body.classList.toggle('reading', !!current);
  if (current && toc.hidden) shelfSel = volOf(current);
  if (shelfBox.firstChild) {
    shelfPanel();
    return;
  }
  const sp =
    VOLN.map((v, n) => {
      const r = VOLR[n],
        c = volKeys(v).length;
      const lab = r ? `${r[0]} to ${r[1]}` : 'Atlas';
      return `<button class="sp${c ? '' : ' empty'}" type="button" data-v="${v}" aria-pressed="false" aria-label="Volume ${v}, ${lab}${c ? '' : ', no articles here'}"><span class="sp-t" aria-hidden="true">THE<br>IMPERIAL<br>ENCYCLO-<br>PAEDIA</span><span class="sp-r" aria-hidden="true">${r ? `${stub(r[0])}<i>to</i>${stub(r[1])}` : 'ATLAS'}</span><span class="sp-n" aria-hidden="true"><small>VOL.</small>${v}</span></button>`;
    }).join('') +
    '<button class="sp supp" type="button" data-v="S" aria-pressed="false" aria-label="Statistical Supplement"><span class="sp-s" aria-hidden="true">STATISTICAL SUPPLEMENT</span><span class="sp-n" aria-hidden="true">1970</span></button>';
  shelfBox.innerHTML = `<section class="shelf" aria-label="The Imperial Encyclopaedia, fourteenth edition, in twenty-four volumes, London, 1970"><div class="sh-row">${sp}</div><div class="sh-panel" id="sh-panel"></div></section>`;
  shelfPanel();
}

shelfBox.addEventListener('click', e => {
  const s = e.target.closest('.sp');
  if (s) {
    const v = shelfSel === s.dataset.v ? null : s.dataset.v;
    if (!v) {
      home();
      return;
    }
    if (!toc.hidden) setToc(false, false);
    shelfSel = v;
    if (current && volOf(current) !== v) go(current, 'shelf');
    shelfPanel();
    const bx = document.getElementById('sh-panel');
    if (shelfSel && bx.getBoundingClientRect().bottom > window.innerHeight)
      bx.scrollIntoView({ block: 'nearest' });
    return;
  }
  const b = e.target.closest('.sh-panel [data-art]');
  if (b) go(b.dataset.art, 'shelf');
});

async function render() {
  const my = ++token;
  const want = window.innerWidth >= 840 ? 'pages' : 'flow';
  mode = want;
  try {
    await Promise.all([
      document.fonts.load('13.4px "Libre Caslon Text"'),
      document.fonts.load('italic 13.4px "Libre Caslon Text"'),
      document.fonts.load('700 13.4px "Libre Caslon Text"'),
      document.fonts.load('13.4px "Libre Caslon Text"', 'ō'),
      document.fonts.load('italic 13.4px "Libre Caslon Text"', 'ō'),
      document.fonts.load('700 13.4px "Libre Caslon Text"', 'ō')
    ]);
  } catch (e) {}
  if (my !== token) return;
  if (!current) {
    shelf();
    stack.innerHTML = '';
    markToc();
    document.title = 'The Imperial Encyclopaedia';
    afterRender();
    return;
  }
  shelf();
  if (DATA[current].meta.kind === 'flags') flagsPlate(want === 'pages');
  else if (DATA[current].meta.kind === 'stats') statsTables(want === 'pages');
  else if (DATA[current].meta.kind === 'atlas') atlasPlate(want === 'pages');
  else if (want === 'pages') {
    layout(current);
    ppSync(current);
  } else flow(current);
  markToc();
  document.title = `${DATA[current].meta.title} — The Imperial Encyclopaedia`;
  afterRender();
}

let rt = null;

window.addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    const want = window.innerWidth >= 840 ? 'pages' : 'flow';
    if (want !== mode) render();
  }, 200);
});

const lb = document.getElementById('lb');

/* Enlarged, a figure is shown at its own size. The map of Latin America is the largest of them, and is shown at half
   of that (the site's own rule; the key is the name of the figure's picture file). */
const LB_SCALE = { lam1: 0.5 };

stack.addEventListener('click', e => {
  const z = e.target.closest('.zoom');
  if (!z) return;
  const fig = z.closest('figure');
  const img = fig.querySelector('img');
  if (fig.dataset.img && typeof TILES !== 'undefined' && TILES[fig.dataset.img]) {
    openAtlas(fig.dataset.img);
    return;
  }
  lb.querySelector('img').src = img.src;
  lb.querySelector('img').alt = img.alt;
  lb.querySelector('img').classList.toggle('svgflag', img.src.startsWith('data:image/svg'));
  lb.querySelector('img').classList.toggle('nozoom', fig.classList.contains('nozoom'));
  lb.classList.toggle('plate', fig.classList.contains('plate'));
  lb.dataset.scale = LB_SCALE[(/([^\/]+)\.webp$/.exec(img.getAttribute('src') || '') || [])[1]] || 1;
  lb.querySelector('p').innerHTML = fig.querySelector('figcaption').innerHTML;
  lbOpen();
});

lb.querySelector('.lb-close').addEventListener('click', () => lb.close());

lb.addEventListener('click', e => {
  if (lbMoved) return;
  if (e.target === lb) lb.close();
});

const lbImg = lb.querySelector('img'),
  lbHint = document.createElement('p');

lbHint.className = 'lb-hint';

lbHint.hidden = true;

lb.appendChild(lbHint);

lbImg.draggable = false;

let lbDrag = null,
  lbMoved = false;

function lbZoomed() {
  return lb.classList.contains('zoomed');
}

/* the share of its own size at which the figure is shown when enlarged */
function lbScale() {
  return +lb.dataset.scale || 1;
}

function lbCanZoom() {
  const f = lbScale();
  return (
    !lbImg.classList.contains('svgflag') &&
    !lbImg.classList.contains('nozoom') &&
    lbImg.clientWidth > 0 &&
    (lbImg.naturalWidth * f > lbImg.clientWidth * 1.15 || lbImg.naturalHeight * f > lbImg.clientHeight * 1.15)
  );
}

function lbSetHint() {
  const z = lbZoomed(),
    can = z || lbCanZoom();
  lbImg.classList.toggle('zoomable', can && !z);
  lbImg.tabIndex = can ? 0 : -1;
  const tap = matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click';
  lbHint.textContent = !can
    ? ''
    : z
      ? tap + ' again to see the whole figure.'
      : tap + (lbScale() < 1 ? ' the figure to enlarge it.' : ' the figure to see it at full size.');
  lbHint.hidden = !can;
}

function lbZoom(on, cx, cy) {
  if (on) {
    const r = lbImg.getBoundingClientRect(),
      fx = (cx - r.left) / r.width,
      fy = (cy - r.top) / r.height;
    lb.classList.add('zoomed');
    lbImg.style.width = lbScale() < 1 ? Math.round(lbImg.naturalWidth * lbScale()) + 'px' : '';
    lb.scrollLeft = 0;
    lb.scrollTop = 0;
    const z = lbImg.getBoundingClientRect();
    lb.scrollLeft = z.left + fx * z.width - cx;
    lb.scrollTop = z.top + fy * z.height - cy;
  } else {
    lb.classList.remove('zoomed');
    lbImg.style.width = '';
    lb.scrollLeft = 0;
    lb.scrollTop = 0;
  }
  lbSetHint();
}

function lbOpen() {
  lb.classList.remove('zoomed', 'dragging');
  lbImg.style.width = '';
  lbHint.hidden = true;
  lb.showModal();
  (lbImg.decode ? lbImg.decode() : Promise.resolve())
    .catch(() => {})
    .then(() => requestAnimationFrame(lbSetHint));
}

lbImg.addEventListener('click', e => {
  if (lbMoved) return;
  if (!lbZoomed() && !lbCanZoom()) return;
  lbZoom(!lbZoomed(), e.clientX, e.clientY);
});

lbImg.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  if (!lbZoomed() && !lbCanZoom()) return;
  e.preventDefault();
  const r = lbImg.getBoundingClientRect();
  lbZoom(!lbZoomed(), r.left + r.width / 2, r.top + r.height / 2);
});

lb.addEventListener('pointerdown', e => {
  if (!lbZoomed() || e.target !== lbImg || e.pointerType !== 'mouse' || e.button !== 0) return;
  lbDrag = { x: e.clientX, y: e.clientY, sl: lb.scrollLeft, st: lb.scrollTop };
  lbMoved = false;
});

window.addEventListener('pointermove', e => {
  if (!lbDrag) return;
  const dx = e.clientX - lbDrag.x,
    dy = e.clientY - lbDrag.y;
  if (!lbMoved && Math.hypot(dx, dy) > 4) {
    lbMoved = true;
    lb.classList.add('dragging');
  }
  if (lbMoved) {
    lb.scrollLeft = lbDrag.sl - dx;
    lb.scrollTop = lbDrag.st - dy;
  }
});

window.addEventListener('pointerup', () => {
  if (!lbDrag) return;
  lbDrag = null;
  lb.classList.remove('dragging');
  setTimeout(() => {
    lbMoved = false;
  }, 0);
});

lb.addEventListener('close', () => {
  lb.classList.remove('zoomed', 'dragging');
  lbImg.style.width = '';
  lbDrag = null;
  lbMoved = false;
});

window.addEventListener('resize', () => {
  if (lb.open && !lbZoomed()) lbSetHint();
});

function flagsPlate(wide) {
  const D = DATA.flags,
    m = D.meta;
  stack.innerHTML = '';
  const s = document.createElement('section');
  s.className = (wide ? 'page' : 'flow') + ' atlas-sheet';
  const cells = D.items
    .map(
      (f, i) =>
        `<figure class="flag${f.n === 'Nepal' ? ' shape' : ''}"><button class="zoom" type="button" aria-label="Enlarge the flag of ${esc(f.n)}"><img alt="Flag of ${esc(f.n)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(f.svg)}"></button><figcaption>${i + 1}. ${esc(f.n)}</figcaption></figure>`
    )
    .join('');
  s.innerHTML = `<div class="rh"><span class="l">ATLAS</span><span class="guide">${m.guide}</span><span class="r">${m.plate}</span></div>
    <div class="flag-grid">${cells}</div>
    <p class="cap flag-cap"><span class="fign">Plate II.</span>—National flags of the sovereign states, 1970, in their official proportions. Dependent territories, most of which fly the flag of the state to which they belong, are not shown.</p>`;
  stack.appendChild(s);
}
