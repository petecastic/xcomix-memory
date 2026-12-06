/* Collector store. Catalog comes from cards/data/catalog.json.
   Story lines come from the living shelf and the binder bios.
   Marketplace buttons open the card's page. This store does not invent a listing. */
(function () {
  "use strict";
  var catalog = null;
  var stories = { byMint: {}, bios: {}, loaded: {} };
  var chain = "all";
  var setId = "all";
  var character = "all";
  var coins = false;
  var q = "";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function chainLabel(c) {
    return { solana: "Solana", base: "Base", doge: "Doge" }[c] || c;
  }
  function setOf(id) {
    var list = (catalog && catalog.collections) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id, label: id, name: id };
  }
  function characterOf(it) {
    var story = stories.byMint[it.asset];
    if (story && story.character) return story.character;
    var name = String(it.name || "");
    var cut = name.replace(/^(?:#[0-9A-Za-z-]+|BE-[0-9]+|D-[0-9]+|[A-Z][0-9]-[0-9]+)\s*[·.]?\s*/, "");
    return (cut || name).trim();
  }
  function blurbOf(it) {
    var story = stories.byMint[it.asset];
    if (story && story.blurb) return story.blurb;
    var who = characterOf(it).toLowerCase();
    if (stories.bios[who]) return stories.bios[who];
    var set = setOf(it.collection);
    return "A minted card from " + (set.name || set.label || "the arcade") + ".";
  }
  function artOf(it) {
    var story = stories.byMint[it.asset];
    if (story && story.art) return story.art;
    return "../cards/" + it.thumb;
  }
  function loadedOf(it) {
    return stories.loaded[it.id] || null;
  }
  function cards() {
    return (catalog.items || []).filter(function (it) { return it.kind !== "support" || $("support").checked; });
  }
  function matches(it) {
    if (it.kind === "support" && !$("support").checked) return false;
    if (chain !== "all" && it.chain !== chain) return false;
    if (setId !== "all" && it.collection !== setId) return false;
    if (character !== "all" && characterOf(it) !== character) return false;
    if (coins && !loadedOf(it)) return false;
    if (!q) return true;
    var blob = (it.name + " " + (it.num || "") + " " + characterOf(it) + " " + it.chain + " " + (setOf(it.collection).label || "")).toLowerCase();
    return blob.indexOf(q) >= 0;
  }
  function fillSets() {
    var sel = $("set");
    var cur = setId;
    var html = '<option value="all">All sets</option>';
    (catalog.collections || []).forEach(function (c) {
      if (chain !== "all" && c.chain !== chain) return;
      html += '<option value="' + esc(c.id) + '">' + esc(c.label) + "</option>";
    });
    sel.innerHTML = html;
    if ([].some.call(sel.options, function (o) { return o.value === cur; })) sel.value = cur;
    else { setId = "all"; sel.value = "all"; }
  }
  function fillCharacters(list) {
    var sel = $("who");
    var names = {};
    list.forEach(function (it) {
      if (chain !== "all" && it.chain !== chain) return;
      if (setId !== "all" && it.collection !== setId) return;
      names[characterOf(it)] = true;
    });
    var keys = Object.keys(names).sort(function (a, b) { return a.localeCompare(b); });
    var html = '<option value="all">All characters</option>';
    keys.forEach(function (name) { html += '<option value="' + esc(name) + '">' + esc(name) + "</option>"; });
    sel.innerHTML = html;
    if (names[character]) sel.value = character;
    else { character = "all"; sel.value = "all"; }
  }
  function markets(it) {
    if (it.chain === "solana") {
      return [
        ["View on Magic Eden", "https://magiceden.io/item-details/" + it.asset],
        ["View on Tensor", "https://www.tensor.trade/item/" + it.asset]
      ];
    }
    if (it.chain === "base") {
      var bits = String(it.asset).split("/");
      return [["View on OpenSea", "https://opensea.io/item/base/" + bits[0] + "/" + bits[1]]];
    }
    return [
      ["View on Doggy Market", "https://doggy.market/inscription/" + it.asset],
      ["Open the inscription", it.explorer]
    ];
  }
  function render() {
    var list = cards().filter(matches);
    $("count").textContent = list.length + " cards";
    var grid = $("grid");
    if (!list.length) {
      grid.innerHTML = coins
        ? '<p class="empty">No card in this catalog is marked with coins inside. The card drips are grouped on the <a href="../locks/">Locks board</a>.</p>'
        : '<p class="empty">Nothing on this shelf matches. Try another set, or clear the search.</p>';
      return;
    }
    grid.innerHTML = list.map(function (it) {
      var set = setOf(it.collection);
      var coin = loadedOf(it);
      return '<button class="scard" type="button" data-id="' + esc(it.id) + '">' +
        '<img src="' + esc(artOf(it)) + '" alt="' + esc(it.name) + '" width="360" height="450" loading="lazy">' +
        '<span class="meta"><span class="badge ' + esc(it.chain) + '">' + esc(chainLabel(it.chain)) + "</span>" +
        (coin ? '<span class="badge coins">Coins inside</span>' : "") +
        "<b>" + esc(it.name) + "</b><small>" + esc(set.label || "") + "</small></span></button>";
    }).join("");
  }
  function when(sec) {
    try {
      return new Date(Number(sec) * 1000).toLocaleString("en-US", {
        timeZone: "America/New_York",
        month: "long", day: "numeric", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZoneName: "short"
      });
    } catch (e) { return ""; }
  }
  function openCard(id) {
    var it = null;
    (catalog.items || []).some(function (row) { if (row.id === id) { it = row; return true; } return false; });
    if (!it) return;
    var set = setOf(it.collection);
    var coin = loadedOf(it);
    var idLabel = it.chain === "doge" ? "Inscription" : "Mint";
    var buttons = markets(it).map(function (pair) {
      return '<a class="vipb" href="' + esc(pair[1]) + '" target="_blank" rel="noopener">' + esc(pair[0]) + "</a>";
    }).join("");
    var coinBlock = "";
    if (coin && coin.escrow) {
      coinBlock = '<p class="facts"><b>Coins inside.</b> ' + esc(coin.amount || "") + ' DKORN' +
        (coin.unlock ? ". The door opens " + esc(when(coin.unlock)) + "." : ".") +
        ' <a href="https://lock.jup.ag/escrow/' + esc(coin.escrow) + '" target="_blank" rel="noopener">Jupiter Lock proof</a></p>';
    }
    $("sheetTitle").textContent = it.name;
    $("sheetBody").innerHTML =
      '<img src="' + esc(artOf(it)) + '" alt="' + esc(it.name) + '">' +
      '<div class="sheet-copy"><h2>' + esc(it.name) + "</h2>" +
      '<p class="blurb">' + esc(blurbOf(it)) + "</p>" +
      '<div class="facts"><div><b>Set.</b> ' + esc(set.name || set.label) + "</div>" +
      "<div><b>Chain.</b> " + esc(chainLabel(it.chain)) + "</div>" +
      "<div><b>" + idLabel + ".</b> <code>" + esc(it.asset) + '</code> · <a href="' + esc(it.explorer) + '" target="_blank" rel="noopener">Explorer</a></div></div>' +
      coinBlock +
      '<p class="status">Not listed yet</p>' +
      '<div class="actions">' + buttons + "</div>" +
      "<p class=\"facts\">Fiction. Not financial advice.</p></div>";
    $("sheet").hidden = false;
    $("closeSheet").focus();
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  function closeSheet() {
    $("sheet").hidden = true;
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }
  function boot() {
    fillSets();
    fillCharacters(cards());
    render();
    var hash = (location.hash || "").replace(/^#/, "");
    if (hash) openCard(hash);
  }

  $("chains").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-chain]");
    if (!b) return;
    chain = b.dataset.chain;
    setId = "all";
    character = "all";
    [].forEach.call($("chains").children, function (x) { x.classList.toggle("on", x === b); });
    fillSets();
    fillCharacters(cards());
    render();
  });
  $("set").addEventListener("change", function () {
    setId = $("set").value;
    character = "all";
    fillCharacters(cards());
    render();
  });
  $("who").addEventListener("change", function () { character = $("who").value; render(); });
  $("q").addEventListener("input", function () { q = ($("q").value || "").trim().toLowerCase(); render(); });
  $("coins").addEventListener("change", function () { coins = $("coins").checked; render(); });
  $("support").addEventListener("change", function () { fillCharacters(cards()); render(); });
  $("grid").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-id]");
    if (b) openCard(b.dataset.id);
  });
  $("closeSheet").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("sheet").hidden) closeSheet(); });
  $("tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-tab]");
    if (!b) return;
    var tab = b.dataset.tab;
    [].forEach.call($("tabs").children, function (x) {
      var on = x === b;
      x.classList.toggle("on", on);
      x.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("panel-cards").hidden = tab !== "cards";
    $("panel-merch").hidden = tab !== "merch";
  });

  Promise.all([
    fetch("../cards/data/catalog.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("catalog"); return r.json(); }),
    fetch("stories.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
  ]).then(function (pair) {
    catalog = pair[0];
    stories.byMint = pair[1].byMint || {};
    stories.bios = pair[1].bios || {};
    stories.loaded = pair[1].loaded || {};
    boot();
  }).catch(function () {
    $("count").textContent = "The catalog did not load.";
  });
})();
