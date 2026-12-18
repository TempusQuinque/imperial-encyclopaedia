/* The atlas plates and the map viewer.

   A tiled plate (TILES, in data/images.js: the atlas plates and the plates of the articles) opens in a viewer that
   fills the screen. The viewer is drawn by OpenSeadragon (js/vendor/openseadragon.min.js), fetched when a plate first
   comes into view. The plates keep their own pyramids: each level is a grid of square tiles at a fraction f of the
   full size. Every other figure opens in the lightbox (render.js). */

/* Plates whose page picture has a smaller one for narrow screens (img/<plate>_page_s.webp, 1,600 px wide), with the
   width of the full one. On a wide screen the full one is always taken. */
const PAGE_SMALL = { atlas70: 4800, comms70: 4800 };

function atlasPlate(wide) {
  const m = DATA[current].meta;
  stack.innerHTML = '';
  const z = typeof TILES !== 'undefined' && !!TILES[current];
  const s = document.createElement('section');
  const big = IMGS[current + '_page'],
    set = PAGE_SMALL[current]
      ? ` srcset="${big.replace(/\.webp$/, '_s.webp')} 1600w, ${big} ${PAGE_SMALL[current]}w" sizes="(min-width: 840px) 2400px, calc(100vw - 28px)"`
      : '',
    alt = esc(m.alt || 'Political map of the world in ' + m.year);
  s.className = (wide ? 'page' : 'flow') + ' atlas-sheet';
  s.innerHTML = `<div class="rh"><span class="l">ATLAS</span><span class="guide">${m.guide}</span><span class="r">${m.plate}</span></div>
    <${z ? 'button' : 'div'} class="atlas-open${m.baked ? ' baked' : ''}${z ? '' : ' still'}" data-key="${current}"${z ? ' type="button" aria-label="Open the map"' : ''}><img alt="${alt}" width="${m.w}" height="${m.h}" decoding="async" src="${big}"${set}></${z ? 'button' : 'div'}>
    <p class="cap atlas-cap"><span class="fign">${m.platecap}.</span>—${m.cap}</p>`;
  stack.appendChild(s);
  if (!z) return;
  prefetchPlate(current);
  const go = document.createElement('p');
  go.className = 'atlas-hint';
  go.innerHTML = `<button class="dbtn atlas-go" type="button" data-key="${current}">Open the map</button><span>It can be enlarged and moved about.</span>`;
  stack.appendChild(go);
}

const av = document.getElementById('av');

/* A page kept by the browser from before this viewer still has the old dialog: give it the parts used here. */
if (!av.querySelector('.av-cap'))
  av.innerHTML =
    '<div class="av-port"></div><p class="av-cap" hidden></p><div class="av-nav" aria-hidden="true"></div>' +
    '<div class="av-status" aria-live="polite" hidden></div>' +
    '<div class="av-bar"><button type="button" data-z="out" aria-label="Zoom out">−</button>' +
    '<button type="button" data-z="in" aria-label="Zoom in">+</button>' +
    '<button type="button" data-z="fit">Whole map</button><button type="button" data-z="close">Close</button></div>';

const port = av.querySelector('.av-port'),
  avCap = av.querySelector('.av-cap'),
  avNav = av.querySelector('.av-nav'),
  astat = av.querySelector('.av-status');

let osd = null,
  osdWait = null,
  avKey = null,
  capT = 0,
  statT = 0;

/* where each map was left, for the length of the visit */
const avViews = new Map();

/* Moving the map by hand. It follows the finger and stops at its own edges; let go while it is moving, it runs on and
   slows as a thing sliding does. (The library sent it instead to a place a fixed way off, by a stiff spring, so that
   it seemed to jump there, and let it be pulled past its edges to spring back.) */
let slide = 0,
  dragNow = false,
  dragged = false;

const rest = () => {
  cancelAnimationFrame(slide);
  slide = 0;
};

/* the view is put back within the map at once; the answer says which ways it was stopped */
function hold(vp) {
  const b = vp.getConstrainedBounds(true);
  if (b.constraintApplied) vp.panTo(b.getCenter(), true);
  return b;
}

/* the view is moved by so many pixels */
function shift(vp, dx, dy) {
  vp.panBy(vp.deltaPointsFromPixels(new OpenSeadragon.Point(dx, dy), true), true);
  return hold(vp);
}

function glide(v, speed, direction) {
  const s = Math.min(speed, 4000);
  let vx = -Math.cos(direction) * s,
    vy = -Math.sin(direction) * s,
    t0 = 0;
  const step = t => {
    slide = 0;
    if (osd !== v || !v.viewport) return;
    const dt = t0 ? Math.min(50, Math.max(1, t - t0)) : 16;
    t0 = t;
    const b = shift(v.viewport, (vx * dt) / 1000, (vy * dt) / 1000),
      k = Math.exp(-dt / 325);
    vx = b.xConstrained ? 0 : vx * k;
    vy = b.yConstrained ? 0 : vy * k;
    if (Math.hypot(vx, vy) > 10) slide = requestAnimationFrame(step);
    else v.viewport.applyConstraints();
  };
  rest();
  slide = requestAnimationFrame(step);
}

function loadViewer() {
  if (window.OpenSeadragon) return Promise.resolve();
  if (!osdWait)
    osdWait = new Promise((done, fail) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/openseadragon.min.js';
      s.onload = () => {
        tuneViewer();
        done();
      };
      s.onerror = () => {
        osdWait = null;
        s.remove();
        fail(new Error('The map viewer could not be loaded.'));
      };
      document.head.appendChild(s);
    });
  return osdWait;
}

/* One change to the library, made once it has arrived: tiles are drawn straight from their pictures.

   Left alone, the library copies every tile into a canvas of its own: four megabytes apiece for tiles of this size,
   in memory that a telephone cannot take back, a new one for every tile that comes into view and the old ones left
   for the browser to clear away when it will. A walk about THE WORLD on a telephone held some ninety megabytes of
   them at a time, and Safari on the iPhone did not survive it. A picture is kept by the browser itself, which lets
   go of what is not being shown; the viewer's own canvas is then the only one. */
function tuneViewer() {
  const O = window.OpenSeadragon,
    D = O.CanvasDrawer && O.CanvasDrawer.prototype;
  if (D && !D.drawsPictures) {
    const data = D.getDataToDraw,
      held = new WeakMap();
    D.drawsPictures = true;
    D.getSupportedDataFormats = () => ['image'];
    D.getDataToDraw = function (tile) {
      const d = data.call(this, tile);
      if (!d || d.canvas) return d;
      let w = held.get(d);
      if (!w) held.set(d, (w = { canvas: d }));
      return w;
    };
  }
}

/* A plate's pyramid as a tile source. Level l is the full size times its f. */
function plateSource(T) {
  const L = T.levels,
    top = L[L.length - 1];
  return {
    width: top.w,
    height: top.h,
    tileSize: T.size,
    tileOverlap: 0,
    minLevel: 0,
    maxLevel: L.length - 1,
    getLevelScale: l => L[l].f / top.f,
    getTileUrl: (l, x, y) => L[l].tiles[x + '_' + y]
  };
}

const coarse = () => matchMedia('(pointer:coarse)').matches;

/* The strip at the foot of the screen that the buttons stand in. The whole picture is fitted above it, and any part
   of the picture can be brought clear of it. On a low screen held sideways the buttons go to the corner instead. */
const barStrip = () => (matchMedia('(max-height: 480px) and (orientation: landscape)').matches ? 0 : 68);

function avState() {
  if (!osd || !osd.viewport) return;
  const vp = osd.viewport,
    home = vp.getHomeZoom(),
    z = vp.getZoom(false);
  av.classList.toggle('roam', z > home * 1.04);
  port.style.setProperty('--grain', (0.2 + 0.4 * Math.min(1, Math.max(0, Math.log2(z / home) / 3))).toFixed(3));
}

function avHint(text, ms) {
  clearTimeout(statT);
  astat.textContent = text;
  astat.hidden = false;
  statT = setTimeout(() => {
    astat.hidden = true;
  }, ms);
}

/* o: {key, kind: 'atlas' | 'plate', source, w, h, cap, max} */
function showViewer(o) {
  if (av.open) return;
  avKey = o.key;
  av.dataset.key = o.key;
  av.dataset.kind = o.kind;
  av.classList.remove('roam', 'held');
  avCap.innerHTML = o.cap || '';
  avCap.hidden = !o.cap;
  avNav.style.aspectRatio = o.w + ' / ' + o.h;
  avNav.classList.toggle('tall', o.h > o.w);
  const failed = 'The map could not be loaded.';
  av.showModal();
  avHint('Loading the map…', 20000);
  history.pushState({ mapView: o.key }, '');

  loadViewer().then(
    () => {
      if (!av.open || avKey !== o.key) return;
      const touch = coarse(),
        strip = { now: barStrip() },
        still = matchMedia('(prefers-reduced-motion: reduce)').matches,
        navBox = document.createElement('div');
      /* the viewer wraps the element it is given and takes it away again when it is destroyed, so it gets one of its own */
      navBox.className = 'av-navbox';
      avNav.textContent = '';
      avNav.appendChild(navBox);
      osd = OpenSeadragon({
        element: port,
        tileSources: o.source,
        drawer: 'canvas',
        showNavigationControl: false,
        showNavigator: true,
        navigatorElement: navBox,
        navigatorAutoFade: false,
        navigatorBackground: 'transparent',
        navigatorBorderColor: 'transparent',
        navigatorDisplayRegionColor: '#8f1d14',
        navigatorOpacity: 1,
        visibilityRatio: 1,
        viewportMargins: { bottom: strip.now },
        constrainDuringPan: false,
        minZoomImageRatio: 1,
        maxZoomPixelRatio: o.max || 1.5,
        zoomPerScroll: 1.3,
        zoomPerClick: 2,
        animationTime: still ? 0 : 0.7,
        springStiffness: 9,
        immediateRender: touch,
        /* A level is drawn once it would be reduced to no less than half: the picture is never enlarged from a
           coarser level while a finer one exists. A decoded tile is four megabytes, so few are held. */
        minPixelRatio: 0.5,
        maxImageCacheCount: touch ? 14 : 60,
        imageLoaderLimit: touch ? 3 : 6,
        maxTilesPerFrame: touch ? 2 : 3,
        placeholderFillStyle: '#e9e1cc',
        preserveImageSizeOnResize: true,
        showRotationControl: false,
        /* the wheel is answered below (onWheel): the library takes every movement of it as one whole step.
           flickEnabled makes the map follow the pointer at once; what happens on letting go is settled below. */
        gestureSettingsMouse: { scrollToZoom: false, clickToZoom: false, dblClickToZoom: true, flickEnabled: true },
        gestureSettingsTouch: { dblClickToZoom: true, dblClickDragToZoom: true, pinchRotate: false, flickEnabled: true },
        gestureSettingsPen: { clickToZoom: false, dblClickToZoom: true, flickEnabled: true }
      });
      const v = osd;
      v.addHandler('canvas-drag', () => {
        rest();
        dragNow = true;
      });
      v.addHandler('canvas-pinch', () => {
        rest();
        dragNow = false;
      });
      /* the library moves the map straight after 'canvas-drag'; this comes straight after that */
      v.addHandler('pan', () => {
        if (!dragNow || osd !== v) return;
        dragNow = false;
        dragged = true;
        hold(v.viewport);
      });
      v.addHandler('canvas-drag-end', e => {
        const go = dragged && !still && e.speed >= 120;
        dragNow = dragged = false;
        e.preventDefaultAction = true;
        if (!v.viewport) return;
        if (go) glide(v, e.speed, e.direction);
        else v.viewport.applyConstraints();
      });
      const room = () => {
        const r = port.getBoundingClientRect();
        return { w: r.width, h: Math.max(1, r.height - strip.now) };
      };
      v.addHandler('open', () => {
        if (osd !== v) return;
        const vp = v.viewport,
          saved = avViews.get(o.key),
          r = room(),
          fit = Math.min(r.w / o.w, r.h / o.h),
          cover = Math.max(r.w / o.w, r.h / o.h),
          lean = o.w / o.h / (r.w / r.h);
        if (saved) vp.fitBounds(saved, true);
        /* Where the whole picture would be a small strip on the screen, as a wide map is on an upright telephone, it
           opens filling the screen the other way; the whole of it is one touch away. */
        else if (Math.min(o.w, o.h) * fit < 480 && (lean > 2.2 || lean < 1 / 2.2))
          vp.zoomTo(vp.imageToViewportZoom(Math.min(cover, o.max || 1.5)), null, true);
        else vp.goHome(true);
        vp.applyConstraints(true);
        avState();
        av.classList.add('held');
        clearTimeout(capT);
        capT = setTimeout(() => av.classList.remove('held'), 4500);
        avHint(touch ? 'Pinch to zoom, drag to move.' : 'Scroll to zoom, drag to move.', 3500);
        if (v.canvas) v.canvas.focus({ preventScroll: true });
      });
      v.addHandler('resize', () => {
        if (osd !== v || !v.viewport) return;
        if (barStrip() !== strip.now) {
          strip.now = barStrip();
          v.viewport.setMargins({ left: 0, top: 0, right: 0, bottom: strip.now });
        }
        v.viewport.applyConstraints();
        avState();
      });
      v.addHandler('open-failed', () => avHint(failed, 8000));
      v.addHandler('zoom', avState);
      v.addHandler('animation-finish', avState);
      v.addHandler('canvas-key', e => {
        const k = e.originalEvent && e.originalEvent.key;
        rest();
        if (k === 'r' || k === 'R' || k === 'f' || k === 'F') e.preventDefaultAction = true;
      });
    },
    () => avHint(failed, 8000)
  );
}

function shutViewer() {
  rest();
  dragNow = dragged = false;
  clearTimeout(capT);
  clearTimeout(statT);
  if (osd) {
    try {
      const vp = osd.viewport;
      if (vp && avKey) {
        if (vp.getZoom(true) > vp.getHomeZoom() * 1.04) avViews.set(avKey, vp.getBounds(true));
        else avViews.delete(avKey);
      }
      osd.destroy();
    } catch (e) {}
    osd = null;
  }
  port.textContent = '';
  avNav.textContent = '';
  avKey = null;
}

av.addEventListener('close', () => {
  shutViewer();
  if (history.state && history.state.mapView) history.back();
});

window.addEventListener('popstate', () => {
  if (av.open) av.close();
});

/* a tiled plate */
function openAtlas(key) {
  key = key || current;
  if (typeof TILES === 'undefined' || !TILES[key] || !TILES[key].levels.length) return;
  const T = TILES[key],
    m = DATA[key] && DATA[key].meta,
    atlas = !!(m && m.kind === 'atlas');
  let cap = '';
  if (atlas) cap = `<span class="fign">${m.platecap}.</span>—${m.cap}`;
  else {
    const f = stack.querySelector(`figure[data-img="${key}"] figcaption`);
    if (f) cap = f.innerHTML;
  }
  showViewer({ key, kind: atlas ? 'atlas' : 'plate', source: plateSource(T), w: T.W0, h: T.H0, cap, max: T.max });
}

/* Before a plate is opened: the viewer and the coarsest tiles are fetched once the plate is near the screen. */
const prePlate = {};

function warmPlate(k) {
  loadViewer().catch(() => {});
  const T = typeof TILES !== 'undefined' && TILES[k];
  if (!T || !T.levels.length || prePlate[k] !== 1) return;
  prePlate[k] = Object.values(T.levels[0].tiles).map(u => {
    const im = new Image();
    im.decoding = 'async';
    im.src = u;
    return im;
  });
}

const plateSeen =
  typeof IntersectionObserver === 'undefined'
    ? null
    : new IntersectionObserver(
        es => {
          for (const e of es)
            if (e.isIntersecting) {
              plateSeen.unobserve(e.target);
              warmPlate(e.target.dataset.img || e.target.dataset.key);
            }
        },
        { rootMargin: '300px' }
      );

function prefetchPlate(k) {
  if (typeof TILES === 'undefined' || !TILES[k] || prePlate[k]) return;
  prePlate[k] = 1;
  setTimeout(() => {
    const fs = stack.querySelectorAll(`figure[data-img="${k}"],.atlas-open[data-key="${k}"]`);
    /* On a page the plate of an article takes its size from its picture, so the picture is not left to be fetched late. */
    if (window.innerWidth >= 840)
      for (const f of fs) {
        const i = f.matches('figure') && f.querySelector('img');
        if (i) i.loading = 'eager';
      }
    if (plateSeen) for (const f of fs) plateSeen.observe(f);
    else warmPlate(k);
  }, 600);
}

av.querySelector('.av-bar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.z === 'close') {
    av.close();
    return;
  }
  if (!osd || !osd.viewport) return;
  const vp = osd.viewport;
  rest();
  if (b.dataset.z === 'in') vp.zoomBy(1.7);
  else if (b.dataset.z === 'out') vp.zoomBy(1 / 1.7);
  else vp.goHome();
  vp.applyConstraints();
});

stack.addEventListener('click', e => {
  const o = e.target.closest('.atlas-open, .atlas-go');
  if (o) openAtlas(o.dataset.key);
});

/* The wheel and the trackpad. Turned up or down, the map is enlarged or reduced by as much as the wheel is turned,
   towards the pointer. Moved sideways, the map moves sideways with it. (The library took every movement as one whole
   step in or out, by whatever trace of up or down there was in it, so that a sideways sweep made the map jump from
   place to place.) A pinch on a trackpad arrives as small steps of the wheel with ctrl held. */
function onWheel(e) {
  if (!osd || !osd.viewport) return;
  e.preventDefault();
  rest();
  const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 600 : 1,
    dx = e.deltaX * unit,
    dy = e.deltaY * unit,
    vp = osd.viewport;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (!e.ctrlKey) shift(vp, dx, 0);
    return;
  }
  if (!dy) return;
  const r = port.getBoundingClientRect(),
    f = Math.exp(-Math.max(-240, Math.min(240, dy)) * (e.ctrlKey ? 0.01 : 0.0026));
  vp.zoomBy(f, vp.pointFromPixel(new OpenSeadragon.Point(e.clientX - r.left, e.clientY - r.top), true));
  vp.applyConstraints();
}
port.addEventListener('wheel', onWheel, { passive: false, capture: true });
port.addEventListener('pointerdown', rest, true);
/* over the locating map the wheel does nothing */
avNav.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    e.stopPropagation();
  },
  { passive: false, capture: true }
);
