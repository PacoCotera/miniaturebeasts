/* The Call lifts the fog. Tap, click, Enter or Space on the button, or the C key (the game's own Call key). */
(function () {
  var root = document.documentElement;
  var btn = document.getElementById('call');
  function lift() {
    if (!root.classList.contains('asleep')) return;
    var focused = document.activeElement === btn;
    root.classList.remove('asleep');
    root.classList.add('awake');
    btn.disabled = true;
    if (focused) document.getElementById('play').focus({ preventScroll: true });
  }
  btn.addEventListener('click', lift);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) lift();
  });
})();
