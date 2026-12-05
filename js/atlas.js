function atlasPlate(wide) {
  const m = DATA[current].meta;
  stack.innerHTML = '';
  const z = typeof TILES !== 'undefined' && !!TILES[current];
  const s = document.createElement('section');
  s.className = (wide ? 'page' : 'flow') + ' atlas-sheet';
  s.innerHTML = `<div class="rh"><span class="l">ATLAS</span><span class="guide">${m.guide}</span><span class="r">${m.plate}</span></div>
    <${z ? 'button' : 'div'} class="atlas-open${m.baked ? ' baked' : ''}${z ? '' : ' still'}" data-key="${current}"${z ? ' type="button" aria-label="Explore the map at full size"' : ''}><img alt="${esc(m.alt || 'Political map of the world in ' + m.year)}" width="${m.w}" height="${m.h}" decoding="sync" src="${IMGS[current + '_page']}"></${z ? 'button' : 'div'}>
    <p class="cap atlas-cap"><span class="fign">${m.platecap}.</span>—${m.cap}</p>`;
  stack.appendChild(s);
  if (!z) return;
  const hint = document.createElement('p');
  hint.className = 'atlas-hint';
  hint.textContent =
    (matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click') + ' the map to explore it at full size.';
  stack.appendChild(hint);
}

const av = document.getElementById('av'),
  port = av.querySelector('.av-port'),
  world = av.querySelector('.av-world'),
  abase = av.querySelector('.av-base'),
  tileLayer = av.querySelector('.av-tiles'),
  astat = av.querySelector('.av-status');

let AT = null,
  IW = 0,
  IH = 0,
  TS = 1024;

let S = 1,
  TX = 0,
  TY = 0,
  minS = 0.05,
  maxS = 1.25,
  raf = 0;

const live = new Map();

const rect = () => port.getBoundingClientRect();

let settleT = 0;

const WK = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);

function wkFilter(on) {
  world.style.filter = '';
  port.style.filter = '';
  if (!on) return;
  const f = getComputedStyle(port)
    .filter.replace(/blur\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  world.style.filter = f && f !== 'none' ? f : 'none';
  port.style.filter = 'none';
}

function apply() {
  if (AT && AT.levels.length) world.classList.add('moving');
  clearTimeout(settleT);
  if (!(WK && AT && AT.levels.length)) settleT = setTimeout(() => world.classList.remove('moving'), 220);
  world.style.transform = `translate(${TX}px,${TY}px) scale(${S})`;
  port.style.setProperty(
    '--grain',
    (0.2 + 0.4 * Math.min(1, Math.max(0, Math.log2(S / minS) / 3))).toFixed(3)
  );
  if (!raf)
    raf = requestAnimationFrame(() => {
      raf = 0;
      updateTiles();
    });
}

function updateTiles() {
  if (!av.open || !AT.levels.length) return;
  const need = S * (window.devicePixelRatio || 1);

  const L = AT.levels.find(l => l.f >= need * 0.95) || AT.levels[AT.levels.length - 1];
  const r = rect(),
    ts = TS / L.f;
  const x0 = Math.max(0, Math.floor(-TX / S / ts) - 1),
    y0 = Math.max(0, Math.floor(-TY / S / ts) - 1);
  const x1 = Math.min(L.cols - 1, Math.floor((-TX / S + r.width / S) / ts) + 1),
    y1 = Math.min(L.rows - 1, Math.floor((-TY / S + r.height / S) / ts) + 1);
  const want = new Set();
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const k = `${L.f}_${cx}_${cy}`;
      want.add(k);
      if (live.has(k)) continue;
      const el = new Image();
      el.decoding = 'async';
      el.alt = '';
      const tw = Math.min(TS, L.w - cx * TS),
        th = Math.min(TS, L.h - cy * TS);
      el.style.cssText = `left:${cx * ts}px;top:${cy * ts}px;width:${tw / L.f}px;height:${th / L.f}px`;
      el.src = L.tiles[`${cx}_${cy}`];
      tileLayer.appendChild(el);
      live.set(k, el);
    }
  for (const [k, el] of live)
    if (!want.has(k)) {
      el.remove();
      live.delete(k);
    }
}

function clampPan() {
  const r = rect(),
    w = IW * S,
    h = IH * S;
  TX = w <= r.width ? (r.width - w) / 2 : Math.min(0, Math.max(r.width - w, TX));
  TY = h <= r.height ? (r.height - h) / 2 : Math.min(0, Math.max(r.height - h, TY));
}

function fit() {
  const r = rect();
  S = minS = Math.min(r.width / IW, r.height / IH);
  TX = (r.width - IW * S) / 2;
  TY = (r.height - IH * S) / 2;
  apply();
}

function zoomAt(f, cx, cy) {
  const ns = Math.max(minS, Math.min(maxS, S * f)),
    k = ns / S;
  TX = cx - (cx - TX) * k;
  TY = cy - (cy - TY) * k;
  S = ns;
  clampPan();
  apply();
}

function openAtlas(key) {
  key = key || current;
  if (typeof TILES === 'undefined' || !TILES[key]) return;
  const T = TILES[key],
    src = IMGS[key + '_page'] || IMGS[key];
  const show = () => {
    if (av.open) return;
    AT = T;
    IW = AT.W0;
    IH = AT.H0;
    TS = AT.size;
    av.classList.toggle('baked', !!(DATA[key] && DATA[key].meta && DATA[key].meta.baked));
    av.dataset.key = key;
    maxS = Math.min(
      AT.max || 1e9,
      (window.innerWidth < 840 ? 1 : 1.3) * (AT.levels.length ? AT.levels[AT.levels.length - 1].f : 1)
    );
    abase.style.width = IW + 'px';
    abase.style.height = IH + 'px';
    wkFilter(WK && AT.levels.length > 0);
    av.showModal();
    fit();
    astat.hidden = false;
    astat.textContent = 'Scroll or pinch to zoom, drag to move.';
    setTimeout(() => {
      astat.hidden = true;
    }, 3500);
  };

  if (abase.getAttribute('src') === src && abase.complete && abase.naturalWidth) {
    show();
    return;
  }
  abase.src = src;
  (abase.decode ? abase.decode() : Promise.resolve()).then(show, show);
}

const prePlate = {};

function prefetchPlate(k) {
  if (typeof TILES === 'undefined' || !TILES[k] || prePlate[k]) return;
  const s = IMGS[k + '_page'] || IMGS[k];
  if (!s) return;
  prePlate[k] = 1;
  setTimeout(() => {
    const im = new Image();
    im.src = s;
    prePlate[k] = im;
    if (im.decode) im.decode().catch(() => {});
  }, 600);
}

av.addEventListener('close', () => {
  for (const [k, el] of live) {
    el.remove();
  }
  live.clear();
  wkFilter(false);
  world.classList.remove('moving');
});

port.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const r = rect();
    zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  },
  { passive: false }
);

const pts = new Map();

let pinchD = 0;

port.addEventListener('pointerdown', e => {
  port.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  port.classList.add('dragging');
  if (pts.size === 2) {
    const [a, b] = [...pts.values()];
    pinchD = Math.hypot(a.x - b.x, a.y - b.y);
  }
});

port.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  const p = pts.get(e.pointerId);
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size === 1) {
    TX += e.clientX - p.x;
    TY += e.clientY - p.y;
    clampPan();
    apply();
  } else if (pts.size === 2 && pinchD) {
    const [a, b] = [...pts.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y),
      r = rect();
    zoomAt(d / pinchD, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    pinchD = d;
  }
});

const endPt = e => {
  pts.delete(e.pointerId);
  if (pts.size < 2) pinchD = 0;
  if (!pts.size) port.classList.remove('dragging');
};

port.addEventListener('pointerup', endPt);

port.addEventListener('pointercancel', endPt);

port.addEventListener('dblclick', e => {
  const r = rect();
  zoomAt(2, e.clientX - r.left, e.clientY - r.top);
});

av.querySelector('.av-bar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const r = rect();
  ({
    in: () => zoomAt(1.6, r.width / 2, r.height / 2),
    out: () => zoomAt(1 / 1.6, r.width / 2, r.height / 2),
    fit,
    close: () => av.close()
  })[b.dataset.z]();
});

av.addEventListener('keydown', e => {
  const r = rect(),
    c = [r.width / 2, r.height / 2];
  if (e.key === '+' || e.key === '=') zoomAt(1.6, ...c);
  else if (e.key === '-') zoomAt(1 / 1.6, ...c);
  else if (e.key === '0') fit();
  else if (e.key.startsWith('Arrow')) {
    const d = 80;
    if (e.key === 'ArrowLeft') TX += d;
    if (e.key === 'ArrowRight') TX -= d;
    if (e.key === 'ArrowUp') TY += d;
    if (e.key === 'ArrowDown') TY -= d;
    clampPan();
    apply();
    e.preventDefault();
  }
});

window.addEventListener('resize', () => {
  if (av.open) {
    const r = rect();
    minS = Math.min(r.width / IW, r.height / IH);
    if (S < minS) fit();
    else {
      clampPan();
      apply();
    }
  }
});

stack.addEventListener('click', e => {
  if (e.target.closest('.atlas-open')) openAtlas();
});
