/* The crate, the page's second touch (the Call is the first). One tap or key per step; nothing runs on a timer.
   Words: Editorial's (front-page.md, "The crate"); the game's own where it has one (station/ui/specs/station/crate.json strings). */
(function () {
  var root = document.getElementById('crate');
  if (!root) return;
  var btn = document.getElementById('c-btn'), say = document.getElementById('c-say'), sr = document.getElementById('c-sr');
  var stage = root.querySelector('.cscene');
  var steps = [
    { say: 'This one came home sealed, so you will have to break the seal.', btn: 'Break the seal' },
    { say: '', btn: 'Lift out the Loika pod', sr: 'Open from above.' },
    { say: '', btn: 'Lift out the supplies', sr: 'A pod' },
    { say: '', btn: 'Lift out a find', sr: 'Supplies: Energy 6, Data 3, Essence 2' },
    { say: '', btn: 'What you learned', sr: 'A find' },
    { say: '', btn: 'The receipt', sr: 'What you learned' },
    { say: 'That was the walk, and the pod opens at the Station.', btn: '', sr: 'Receipt: a pod, supplies, a find.' }
  ];
  var n = 0;
  function show(i) {
    n = i;
    var s = steps[i];
    root.dataset.step = i;
    say.textContent = s.say;
    sr.textContent = s.sr || '';
    btn.hidden = !s.btn;
    btn.textContent = s.btn;
  }
  function next() {
    if (n >= steps.length - 1) return;
    var hadFocus = document.activeElement === btn;
    show(n + 1);
    if (hadFocus && btn.hidden) { say.tabIndex = -1; say.focus({ preventScroll: true }); }
  }
  btn.addEventListener('click', next);
  stage.addEventListener('click', next);
  show(0);
})();
