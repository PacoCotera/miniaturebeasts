/* Draws the credits list from credits.json. */
(function () {
  var box = document.getElementById('c-list');
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  fetch('credits.json').then(function (r) { return r.json(); }).then(function (d) {
    d.kinds.forEach(function (k) {
      var list = d.entries.filter(function (e) { return e.kind === k.key; });
      if (!list.length) return;
      var sec = el('section', 'c-sec'), head = el('h2', '', k.head);
      sec.appendChild(head);
      if (k.note) sec.appendChild(el('p', 'c-note', k.note));
      var ul = el('ul', 'c-list');
      list.forEach(function (e) {
        var li = el('li'), a = el('a', 'c-what', e.what);
        a.href = e.url; li.appendChild(a);
        li.appendChild(el('span', 'c-by', ' by ' + e.by));
        if (e.licence) {
          var l = el('a', 'c-lic', e.licence.name); l.href = e.licence.url;
          li.appendChild(document.createTextNode(' · ')); li.appendChild(l);
        }
        li.appendChild(el('p', 'c-where', e.where));
        ul.appendChild(li);
      });
      sec.appendChild(ul); box.appendChild(sec);
    });
  }).catch(function () { box.appendChild(el('p', 'c-none', 'The list did not load. It is the file credits.json.')); });
})();
