(function () {
  var last = 0;
  function f() {
    var d = window.devicePixelRatio || 1;
    if (d === last) return;
    last = d;
    var p = Math.max(3, Math.round(2.6 * d));
    document.documentElement.style.setProperty('--htp', p / d + 'px');
  }
  f();
  window.addEventListener('resize', f);
})();

render();
