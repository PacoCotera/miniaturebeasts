/* The book reader. Plain script, no library: a page is one picture; a wide screen shows two side by side, a phone shows one.
   The list of pages is read from pages.json. The page is kept in the address (#p32) and in localStorage. */
(function () {
  'use strict';
  var KEY = 'mb-book-page';
  var reader = document.getElementById('reader');
  var slots = { left: document.getElementById('slot-left'), right: document.getElementById('slot-right') };
  var spread = document.getElementById('spread');
  var stage = document.getElementById('stage');
  var now = document.getElementById('now');
  var jumpForm = document.getElementById('jump');
  var jumpInput = document.getElementById('to');
  var prevButton = document.getElementById('prev');
  var nextButton = document.getElementById('next');
  var wide = window.matchMedia('(min-width: 900px)');
  var book = { pages: 256, folder: 'pages/', width: 900, height: 1125, have: [], alt: {} };
  var page = 1;

  function clamp(number) { return Math.min(book.pages, Math.max(1, number)); }
  function isWide() { return wide.matches; }
  function url(number) { return book.folder + 'p' + String(number).padStart(3, '0') + '.webp'; }
  function has(number) { return !book.have.length || book.have.indexOf(number) >= 0; }

  /* The pages on screen for a page: wide screens show the cover alone on the right, then 2-3, 4-5 ..., the last page alone on the left. */
  function view(number) {
    if (!isWide()) return [number];
    if (number === 1) return [null, 1];
    var left = number % 2 === 0 ? number : number - 1;
    return left >= book.pages ? [book.pages, null] : [left, left + 1];
  }
  function firstOf(pages) { return pages[0] === null ? pages[1] : pages[0]; }
  function lastOf(pages) { return pages.length < 2 || pages[1] === null ? pages[0] : pages[1]; }

  function fill(slot, number) {
    slot.textContent = '';
    slot.classList.toggle('empty', number === null);
    if (number === null) return;
    var image = new Image();
    image.width = book.width;
    image.height = book.height;
    image.alt = book.alt[number] || 'Page ' + number + ' of the book';
    image.decoding = 'async';
    if (!has(number)) { image.alt = 'Page ' + number + ' is not on the site yet'; slot.appendChild(image); return; }
    image.classList.add('loading');
    image.onload = function () { image.classList.remove('loading'); };
    image.src = url(number);
    slot.appendChild(image);
  }

  /* One spread ahead and one behind are fetched before they are asked for. */
  function warm(number) {
    if (number < 1 || number > book.pages || !has(number)) return;
    new Image().src = url(number);
  }
  function warmAround(pages) {
    var after = view(clamp(lastOf(pages) + 1));
    var before = view(clamp(firstOf(pages) - 1));
    after.concat(before).forEach(function (number) { if (number !== null) warm(number); });
  }

  function show(number, fromAddress) {
    page = clamp(number);
    var pages = view(page);
    page = pages[0] === null ? pages[1] : (pages.indexOf(page) >= 0 ? page : pages[0]);
    spread.classList.toggle('one', !isWide());
    if (isWide()) { fill(slots.left, pages[0]); fill(slots.right, pages[1]); } else { fill(slots.left, pages[0]); fill(slots.right, null); }
    slots.right.classList.toggle('hide', !isWide());
    var first = firstOf(pages);
    var last = lastOf(pages);
    now.textContent = (first === last ? 'Page ' + first : 'Pages ' + first + '–' + last) + ' of ' + book.pages;
    jumpInput.value = page;
    prevButton.disabled = first <= 1;
    nextButton.disabled = last >= book.pages;
    try { localStorage.setItem(KEY, String(page)); } catch (error) { /* private mode: the address still has the page */ }
    if (!fromAddress) history.replaceState(null, '', '#p' + page);
    warmAround(pages);
  }

  function turn(direction) {
    var pages = view(page);
    show(direction > 0 ? lastOf(pages) + 1 : firstOf(pages) - 1);
  }

  function pageFromAddress() {
    var found = /^#p(\d+)$/.exec(location.hash);
    return found ? clamp(parseInt(found[1], 10)) : 0;
  }
  function pageFromMemory() {
    try { return clamp(parseInt(localStorage.getItem(KEY), 10) || 1); } catch (error) { return 1; }
  }

  function keys(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
    if (typing) return;
    var handled = true;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') turn(1);
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') turn(-1);
    else if (event.key === 'Home') show(1);
    else if (event.key === 'End') show(book.pages);
    else handled = false;
    if (handled) event.preventDefault();
  }

  /* A swipe turns; a pinch does not (the browser zooms, and a page that is zoomed is panned, not turned). */
  function swipe() {
    var start = null;
    stage.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse') return;
      start = { x: event.clientX, y: event.clientY };
    });
    stage.addEventListener('pointercancel', function () { start = null; });
    stage.addEventListener('pointerup', function (event) {
      if (!start) return;
      var dx = event.clientX - start.x;
      var dy = event.clientY - start.y;
      start = null;
      var zoomed = window.visualViewport && window.visualViewport.scale > 1.05;
      if (zoomed || Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      turn(dx < 0 ? 1 : -1);
    });
  }

  function listen() {
    document.addEventListener('keydown', keys);
    prevButton.addEventListener('click', function () { turn(-1); });
    nextButton.addEventListener('click', function () { turn(1); });
    document.getElementById('edge-prev').addEventListener('click', function () { turn(-1); });
    document.getElementById('edge-next').addEventListener('click', function () { turn(1); });
    jumpForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var number = parseInt(jumpInput.value, 10);
      if (number) { show(number); jumpInput.blur(); }
    });
    window.addEventListener('hashchange', function () { var number = pageFromAddress(); if (number && number !== page) show(number, true); });
    var onChange = function () { show(page); };
    if (wide.addEventListener) wide.addEventListener('change', onChange); else wide.addListener(onChange);
    swipe();
  }

  function start() {
    var fromAddress = pageFromAddress();
    jumpInput.max = book.pages;
    listen();
    show(fromAddress || pageFromMemory(), true);
    if (fromAddress) reader.scrollIntoView();
  }

  fetch(reader.dataset.pages).then(function (reply) { return reply.json(); }).then(function (list) { book = list; }).catch(function () { /* the defaults hold */ })
    .then(start);
})();
