/* Shelf search. Sale cards are already first in wave-index.json. */
(function () {
  "use strict";
  var all = [];
  var q = "";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function draw() {
    var host = document.getElementById("waveGrid");
    var count = document.getElementById("waveCount");
    if (!host) return;
    var term = q.trim().toLowerCase();
    var list = all.filter(function (it) {
      if (!term) return true;
      return (it.name + " " + (it.number || "") + " " + (it.character || "")).toLowerCase().indexOf(term) >= 0;
    });
    if (count) count.textContent = list.length + " of " + all.length;
    host.innerHTML = list.map(function (it) {
      var img = it.image
        ? '<img src="' + esc(it.image) + '" alt="" width="320" height="180" loading="lazy">'
        : "";
      var note = it.for_sale ? it.note : (it.paused ? it.note : "Display only, not for sale");
      var cls = String(it.badge || "").toLowerCase();
      var label = { solana: "Solana", base: "Base", doge: "Doge" }[cls] || it.badge || "";
      return '<a class="tile" href="' + esc(it.href || it.slug) + '/"><span class="th">' + img + '</span><span class="body"><b>' + esc(it.name) + '</b><small><i class="shelfbadge ' + esc(cls) + '">' + esc(label) + "</i> " + esc(note) + "</small></span></a>";
    }).join("");
  }
  var input = document.getElementById("waveQ");
  if (input) input.addEventListener("input", function () { q = input.value || ""; draw(); });
  fetch("wave-index.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (rows) {
    all = rows || [];
    draw();
  }).catch(function () {
    var count = document.getElementById("waveCount");
    if (count) count.textContent = "The shelf list did not load.";
  });
})();
