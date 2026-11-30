/* World card counter. Reads cards/data/counter.json (refreshed by cards/scripts/count_cards.py).
   A count of story cards only: no prices, no values. Falls back to the text already in the page. */
(function () {
  var els = document.querySelectorAll('[data-world-count]');
  if (!els.length || !window.fetch) return;
  var src = els[0].getAttribute('data-src') || 'cards/data/counter.json';
  fetch(src, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || typeof d.total !== 'number') return;
    var n = d.total.toLocaleString('en-US');
    var c = d.by_chain || {};
    var parts = [];
    if (c.solana) parts.push(c.solana.toLocaleString('en-US') + ' on Solana');
    if (c.base) parts.push(c.base.toLocaleString('en-US') + ' on Base');
    if (c.doge) parts.push(c.doge.toLocaleString('en-US') + ' on Doge');
    for (var i = 0; i < els.length; i++) {
      var b = els[i].querySelector('b'); if (b) b.textContent = 'Card #' + n + ' of the X-Comix World';
      var s = els[i].querySelector('small'); if (s && parts.length) s.textContent = parts.join(' · ') + '. Every card is a page of the story, kept in our own collection.';
    }
  }).catch(function () {});
})();
