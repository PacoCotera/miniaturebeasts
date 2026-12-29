/* Bands 2 to 9: the loops play while in view, and a mibi plate answers a hover, a still finger or a key.
   Loops are silent and inline. With motion turned off nothing plays: the first frame stays. */
(function () {
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* nothing below the first screen is fetched until it is near the screen */
  function fill(el) {
    if (el.dataset.srcset) el.srcset = el.dataset.srcset;
    if (el.dataset.src) el.src = el.dataset.src;
    if (el.dataset.poster) el.poster = el.dataset.poster;
  }
  var pics = document.querySelectorAll('.bands [data-src], .bands [data-poster]');
  if ('IntersectionObserver' in window) {
    var pio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { fill(e.target); pio.unobserve(e.target); } });
    }, { rootMargin: '300px 0px' });
    pics.forEach(function (el) { pio.observe(el); });
  } else pics.forEach(fill);

  /* every loop: the file is fetched when it nears the screen, plays while in view, pauses when it leaves */
  function setup(box) {
    var v = box.querySelector('video');
    var list = box.dataset.playlist.split(' ');
    var i = 0;
    if (list.length > 1) v.addEventListener('ended', function () { i = (i + 1) % list.length; v.src = list[i]; v.play().catch(function () {}); });
    return {
      on: function () { if (!v.getAttribute('src')) v.src = list[0]; v.play().catch(function () {}); },
      off: function () { v.pause(); }
    };
  }
  if (!still && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var l = e.target._loop; if (e.isIntersecting) l.on(); else l.off(); });
    }, { rootMargin: '150px 0px', threshold: 0.2 });
    /* the clips wait for the first scroll, touch or key (or a few quiet seconds), so the first screen weighs what it did */
    var armed = false;
    function arm() {
      if (armed) return; armed = true;
      ['scroll', 'touchstart', 'keydown', 'wheel'].forEach(function (n) { removeEventListener(n, arm); });
      document.querySelectorAll('.loop[data-playlist]').forEach(function (b) { b._loop = setup(b); io.observe(b); });
    }
    ['scroll', 'touchstart', 'keydown', 'wheel'].forEach(function (n) { addEventListener(n, arm, { passive: true, once: false }); });
    setTimeout(arm, 6000);
    /* the Game and Devices pages show the live game on the first screen: nothing waits */
    if (document.querySelector('[data-arm-now]')) arm();
  }

  /* the mibi plates: each kind with a clip (all but the Loika) plays its own, laid over the plate that is being watched; the clip is fetched only when its plate is asked to play */
  var plates = document.querySelectorAll('.plate.watchable');
  if (still || !plates.length) return;
  var clip = document.createElement('video');
  clip.muted = true; clip.loop = true; clip.playsInline = true; clip.preload = 'none';
  clip.setAttribute('aria-hidden', 'true'); clip.className = 'pv';
  var active = null;
  function watch(p) {
    if (active === p) return;
    stop();
    active = p;
    p.appendChild(clip);
    if (clip.getAttribute('src') !== p.dataset.clip) clip.src = p.dataset.clip;
    clip.currentTime = 0;
    clip.play().then(function () { if (active === p) p.classList.add('watching'); }).catch(function () {});
  }
  function stop() {
    if (!active) return;
    active.classList.remove('watching');
    clip.pause();
    active = null;
  }
  plates.forEach(function (p) {
    p.addEventListener('mouseenter', function () { watch(p); });
    p.addEventListener('mouseleave', stop);
    p.addEventListener('focus', function () { if (p.matches(':focus-visible')) watch(p); });
    p.addEventListener('blur', stop);
    p.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    /* a finger kept still: a moment's rest starts it; any movement (a scroll) or lifting stops it. Nothing is blocked. */
    var t = 0, x = 0, y = 0;
    p.addEventListener('touchstart', function (e) {
      var c = e.touches[0]; x = c.clientX; y = c.clientY;
      clearTimeout(t); t = setTimeout(function () { watch(p); }, 350);
    }, { passive: true });
    p.addEventListener('touchmove', function (e) {
      var c = e.touches[0];
      if (Math.abs(c.clientX - x) + Math.abs(c.clientY - y) > 8) { clearTimeout(t); stop(); }
    }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (n) {
      p.addEventListener(n, function () { clearTimeout(t); stop(); }, { passive: true });
    });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
})();
