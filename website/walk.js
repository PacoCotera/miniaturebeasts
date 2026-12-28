/* The walk and the page's day (site-front-5). Below the first screen the page is one walk: four paintings, one after another, the fog drifting between them,
   and the light turning to evening as you go. Everything scroll-driven here sets transform or opacity only, and steps down on its own if frames drop.
   Motion turned off: nothing here runs and the paintings simply stack (bands.css). */
(function () {
  var doc = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var walk = document.getElementById('b3');
  if (!walk) return;
  var lands = [].slice.call(walk.querySelectorAll('.land'));
  var imgs = lands.map(function (l) { return l.querySelector('img'); });
  var vids = lands.map(function (l) { var v = l.querySelector('.frame video'); return v ? { v: v, src: l.querySelector('.frame').dataset.clip } : null; });
  var names = lands.map(function (l) { return l.querySelector('figcaption'); });
  var frames_ = lands.map(function (l) { return l.querySelector('.frame'); });
  var fogA = walk.querySelector('.fog-a'), fogB = walk.querySelector('.fog-b');
  var tint = walk.querySelector('.tint'), head = walk.querySelector('.walk-h'), more = walk.querySelector('.asleep-more');
  var sky = document.querySelector('.sky'), late = document.getElementById('late'), station = document.getElementById('b6');
  var night = doc.dataset.time === 'night';

  function load(i) {
    var im = imgs[i];
    if (im.getAttribute('src')) return;
    im.srcset = im.dataset.landset; im.src = im.dataset.land;
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* the page's day: for a visitor in the day, the walk turns it to evening; at night it is dark from the start */
  var dark = night;
  function day(p) {
    if (sky) sky.style.opacity = night ? 1 : p;
    var d = night || p > 0.5;
    if (d !== dark) { dark = d; doc.classList.toggle('dusk', d); }
    if (late) late.classList.toggle('on', d && station.getBoundingClientRect().top < innerHeight * 0.7);
  }

  if (still) { if (late) late.classList.add('on'); [0, 1, 2, 3].forEach(load); return; }

  var top = 0, vh = 1, span = 1, frames = 4.6;
  function measure() {
    vh = innerHeight;
    top = walk.getBoundingClientRect().top + scrollY;
    span = Math.max(1, walk.offsetHeight - vh);
  }

  var lastOp = [], lastLab = [], playing = [];
  function paint() {
    var t = clamp((scrollY - top) / span, 0, 1), f = t * frames;
    var s = (scrollY - top) / vh;
    if (s > -1.5) load(0);
    for (var i = 1; i < 4; i++) if (f > i - 1.2 && s > -1.5) load(i);
    for (i = 0; i < 4; i++) {
      var op = i === 0 ? 1 : clamp((f - (i - 0.25)) / 0.5, 0, 1);
      if (i < 3 && f > i + 1.3) op = 0;   /* the next painting is whole by i + 1.25 */
      if (op !== lastOp[i]) { lands[i].style.opacity = op; lastOp[i] = op; }
      /* a land's name and its Companion frame belong to it alone: the old one is gone before the next comes in, never both at once */
      var lab = clamp(Math.min(i === 0 ? 1 : (f - i) / 0.2, i < 3 ? 1 - (f - (i + 0.5)) / 0.2 : 1 - (f - 3.4) / 0.6), 0, 1);   /* Tallwood's goes with the fog after it, not before */
      if (lab !== lastLab[i]) { names[i].style.opacity = lab; if (frames_[i]) frames_[i].style.opacity = lab; lastLab[i] = lab; }
      if (!lite) imgs[i].style.transform = 'scale(' + (1 + 0.07 * clamp((f - (i - 0.3)) / 1.9, 0, 1)).toFixed(4) + ')';
      var pv = vids[i];
      if (pv) {
        var on = lab > 0.3 && s > -1 && f < frames;
        if (on && !playing[i]) { if (!pv.v.getAttribute('src')) pv.v.src = pv.src; pv.v.play().catch(function () {}); playing[i] = true; }
        else if (!on && playing[i]) { pv.v.pause(); playing[i] = false; }
      }
    }
    var fog = 0;
    if (f >= 3.4) fog = clamp((f - 3.4) / 0.6, 0, 1);
    else if (f > 0.55) fog = clamp(1 - (Math.abs(f - Math.round(f)) - 0.1) / 0.3, 0, 1);
    fogA.style.opacity = fog; fogB.style.opacity = fog * 0.9;
    head.style.opacity = clamp(1 - (f - 0.35) / 0.25, 0, 1);
    more.style.opacity = clamp((f - 4.0) / 0.4, 0, 1);
    var p = clamp(f / 3.5, 0, 1);
    tint.style.opacity = night ? 0.42 : 0.55 * p;
    day(p);
  }

  /* steps down on its own: if frames keep dropping while you scroll, the painting drift and the fog's own drift stop */
  var lite = false, slow = 0, lastT = 0, queued = false;
  function frame(now) {
    queued = false;
    if (!lite && lastT && now - lastT < 120) {
      if (now - lastT > 30) { if (++slow > 14) { lite = true; doc.classList.add('lite'); imgs.forEach(function (im) { im.style.transform = ''; }); } }
      else if (slow > 0) slow--;
    }
    lastT = now;
    paint();
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', function () { measure(); ask(); });
  addEventListener('load', function () { measure(); ask(); });
  measure(); paint();
})();
