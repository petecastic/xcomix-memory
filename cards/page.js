/* One card page. Plain words. Live owner check. Sale buttons only when sales.json says for_sale. */
(function () {
  "use strict";
  var B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  var TIPS = {
    wallet: "A wallet is a free account that can hold your card and send a payment. You can make one by signing in. You never type a secret phrase on this page.",
    SOL: "SOL is the coin used to pay on Solana. You can buy SOL in the Phantom app. You need the price of the card, plus a small network fee that is usually a few cents.",
    "on-chain": "On-chain means the fact is written on a public list. Anyone can look it up. We cannot quietly change it.",
    Solana: "Solana is the public network that keeps the record of who holds this card.",
    ETH: "ETH is the coin used to pay on the Base network for this card. Your wallet should show the name Base before you approve.",
    Base: "Base is a public network that uses ETH. This payment happens on Base. It is not a payment on the main Ethereum network.",
    DOGE: "DOGE is the coin used on the Dogecoin network. This card is a Doginal, a collectible stored in a Dogecoin payment."
  };
  var card = JSON.parse(document.getElementById("card-data").textContent);
  var root = document.getElementById("card");
  var sale = null;
  var sold = false;
  var owner = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function short(addr) {
    addr = String(addr || "");
    if (addr.length < 10) return addr;
    return addr.slice(0, 4) + "…" + addr.slice(-4);
  }
  function b58(bytes) {
    var n = 0n, i, s = "";
    for (i = 0; i < bytes.length; i++) n = n * 256n + BigInt(bytes[i]);
    while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
    for (i = 0; i < bytes.length && bytes[i] === 0; i++) s = "1" + s;
    return s || "1";
  }
  function tip(word) {
    return '<button type="button" class="word" data-tip="' + esc(word) + '">' + esc(word) + "</button>";
  }
  function rpc(urls, body) {
    function once(i) {
      if (i >= urls.length) return Promise.reject(new Error("rpc"));
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 8000);
      return fetch(urls[i], {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal
      }).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("http");
        return r.json();
      }).then(function (j) {
        if (j.error) throw new Error("rpc");
        return j.result;
      }).catch(function () {
        clearTimeout(timer);
        return once(i + 1);
      });
    }
    return once(0);
  }
  function readSolOwner() {
    return rpc(
      ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"],
      { jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [card.asset, { encoding: "base64" }] }
    ).then(function (result) {
      var raw = atob(result.value.data[0]);
      var bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return b58(bytes.subarray(1, 33));
    });
  }
  function hexWord(n) {
    return n.toString(16).padStart(64, "0");
  }
  function readBaseOwner() {
    var data = "0x6352211e" + hexWord(card.token_id);
    return rpc(
      ["https://mainnet.base.org", "https://base-rpc.publicnode.com"],
      { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: card.contract, data: data }, "latest"] }
    ).then(function (result) {
      return "0x" + String(result).slice(-40).toLowerCase();
    });
  }
  function sameOwner(live, expected) {
    if (!live || !expected) return false;
    return String(live).toLowerCase() === String(expected).toLowerCase();
  }
  function artHTML() {
      if (card.content) {
      return '<div class="art"><iframe title="' + esc(card.name) + '" src="' + esc(card.content) + '"></iframe><div class="wx"></div><div class="skyhud"></div></div>';
    }
    var img = '<img id="cardArt" src="' + esc(card.image) + '" alt="' + esc(card.name) + '">';
    var back = card.back
      ? '<p><button type="button" class="buybtn alt" id="flip">See the back of the card</button></p>'
      : "";
    return '<div class="art">' + img + '<div class="wx"></div><div class="skyhud"></div></div>' + back;
  }
  function stepsHTML() {
    if (card.chain === "base") {
      return "<ol><li>Tap the button and sign in with Google or Apple, or use the " + tip("wallet") + " already in your browser.</li>" +
        "<li>Pay 5 " + tip("ETH") + " on the " + tip("Base") + " network.</li>" +
        "<li>We send the card to the address that paid. That is usually within an hour.</li></ol>" +
        "<p><b>What is ETH here?</b> ETH is the coin. Base is the network. This is 5 ETH on Base, not on the main Ethereum network. Your wallet should show the name Base before you approve.</p>";
    }
    if (card.chain === "doge") {
      return "<ol><li>Open the Dogecoin " + tip("wallet") + " you want the card sent to. A Doginals wallet such as MyDoge can hold this card.</li>" +
        "<li>Send exactly 5,000 " + tip("DOGE") + " to the address below. Pay from that same wallet.</li>" +
        "<li>We send the card to the wallet that paid. That is usually within an hour.</li></ol>" +
        "<p><b>What is DOGE?</b> DOGE is the coin for this payment. The card goes to the wallet that sends it, so pay from the wallet that should receive the card.</p>";
    }
    return "<ol><li>Tap the button and sign in with Google or email.</li>" +
      "<li>Pay 5 " + tip("SOL") + ".</li>" +
      "<li>We send the card to you, usually within an hour.</li></ol>" +
      "<p><b>What is SOL and how do I get some?</b> " + tip("SOL") + " is the coin used to pay on " + tip("Solana") + ". You can buy SOL in the Phantom app with a debit card. Keep a little extra SOL for the network fee. That fee is usually a few cents.</p>";
  }
  function termsHTML() {
    var price = card.chain === "base" ? "5 ETH on the Base network" : card.chain === "doge" ? "5,000 DOGE" : "5 SOL";
    return "<p>The price is " + price + ". It does not change on this page.</p>" +
      "<p>After your payment shows up, we send the card to the wallet that paid. That is usually within an hour.</p>" +
      "<p>If this card is already sold, or anything goes wrong, the full payment is sent back to the wallet that paid.</p>" +
      '<p>What you can do with the card is in the <a href="../../license/">Card Holder License</a>.</p>' +
      "<p>Sold by Petecastic Productions LLC.</p>" +
      "<p>This is a collectible. It is not an investment.</p>";
  }
  function payHTML() {
    if (!sale || sale.status !== "for_sale" || sold) return "";
    if (card.chain === "doge") {
      return '<div id="pay">' +
        '<p class="paynote">Send <b>5,000 DOGE</b> to this address. Pay from the wallet that should get the card.</p>' +
        '<p class="facts"><code id="dogeAddr"></code></p>' +
        '<div class="qrwrap"><canvas id="dogeQR" width="240" height="240"></canvas></div>' +
        '<p id="paystatus" class="paystatus"></p></div>';
    }
    if (card.chain === "base") {
      return '<div id="pay">' +
        '<button type="button" class="buybtn" id="payBase">Get this card for 5 ETH</button>' +
        '<p class="paynote">This is 5 ETH on the Base network. It is not a payment on the main Ethereum network. The card goes to the address that pays.</p>' +
        '<p id="paystatus" class="paystatus"></p></div>';
    }
    return '<div id="pay">' +
      '<button type="button" class="buybtn" id="payGoogle">Get this card for 5 SOL</button>' +
      '<button type="button" class="buybtn alt" id="payApple">Sign in with Apple</button>' +
      '<button type="button" class="buybtn alt" id="payInjected">I already have the Phantom app</button>' +
      '<p class="paynote">Or scan this with the Phantom app. It pays 5 SOL.</p>' +
      '<div class="qrwrap"><canvas id="solQR" width="240" height="240"></canvas><a id="solLink" class="gold" href="#">Open the payment link</a></div>' +
      '<p id="paystatus" class="paystatus"></p></div>';
  }
  function skyBarHTML() {
    return '<section class="skybar" id="skybar" aria-label="Creator\'s Sky">' +
      '<div class="skyread"><div class="loc">Today\'s sky on this card <em id="wxSrc">CHECKING…</em></div>' +
      '<div class="now"><b id="wxCond">Reading the sky…</b><span id="wxTemp">-- °F</span><span id="wxUpd">updated --</span></div></div>' +
      '<div class="modes" id="modes" role="tablist" aria-label="Sky preview">' +
      '<button type="button" data-m="live" class="on">Today</button>' +
      '<button type="button" data-m="rain">Rain</button>' +
      '<button type="button" data-m="snow">Snow</button>' +
      '<button type="button" data-m="storm">Storm</button>' +
      '<button type="button" data-m="day">Day</button>' +
      '<button type="button" data-m="night">Night</button>' +
      "</div>" +
      '<button type="button" class="ambbtn">🔈 Sky Ambience: OFF</button>' +
      '<p class="skynote">One shared sky for every visitor and every living card, set once a day by the creator. No location prompts, no tracking, no weather lookups from your device.</p>' +
      "</section>";
  }
  function factsHTML() {
    var bits = "<h3>On-chain details</h3>";
    bits += "<p>These facts come from the public record. They are not a reason to buy.</p>";
    if (owner) bits += "<p><b>Holder right now.</b> " + esc(short(owner)) + " <code>" + esc(owner) + "</code></p>";
    else bits += "<p><b>Holder right now.</b> Still checking the public list.</p>";
    if (card.chain === "solana") {
      bits += "<p><b>Card id.</b> <code>" + esc(card.asset) + '</code> · <a href="' + esc(card.explorer) + '" target="_blank" rel="noopener">Public record</a></p>';
      bits += "<p>Network: " + tip("Solana") + ".</p>";
    } else if (card.chain === "base") {
      bits += "<p><b>Contract.</b> <code>" + esc(card.contract) + "</code></p>";
      bits += "<p><b>Token number.</b> " + esc(card.token_id) + ' · <a href="' + esc(card.explorer) + '" target="_blank" rel="noopener">Public record</a></p>';
      bits += "<p>Network: " + tip("Base") + ". The coin is " + tip("ETH") + ".</p>";
    } else {
      bits += "<p><b>Inscription.</b> <code>" + esc(card.inscription) + '</code> · <a href="' + esc(card.explorer) + '" target="_blank" rel="noopener">Public record</a></p>';
      bits += "<p>Listed holder: <code>" + esc(card.seller) + "</code></p>";
    }
    return '<section class="facts">' + bits + "</section>";
  }
  function draw() {
    var badge = '<span class="chainbadge ' + esc(card.chain) + '">' + esc(card.badge) + "</span>";
    var state = "";
    if (sold) state = '<p class="soldtag">Sold. Owned by ' + esc(short(owner)) + "</p>";
    else if (!sale || sale.status !== "for_sale") state = '<p class="displaytag">Display only, not for sale</p>';
    var buy = "";
    if (sale && sale.status === "for_sale" && !sold) {
      buy = '<section class="plainbox" id="howto"><h2>How to get it</h2>' + stepsHTML() + "</section>" +
        '<section class="plainbox"><h2>Before you pay</h2>' + termsHTML() + "</section>" +
        payHTML();
    }
    root.innerHTML =
      badge +
      "<h1 class=\"free\">" + esc(card.name) + "</h1>" +
      '<section class="plainbox what"><h2>What is this?</h2>' +
      "<p>This is a digital collectible comic card.</p>" +
      "<p>Whoever holds it owns this copy, and the proof is on a public list anyone can check.</p></section>" +
      artHTML() +
      '<p class="story">' + esc(card.story) + "</p>" +
      state +
      buy +
      skyBarHTML() +
      '<p class="holdline">What you can do with this card: see the <a href="../../license/">Card Holder License</a>.</p>' +
      factsHTML() +
      '<p class="lead"><a class="gold" href="../">Back to the card shelf</a> · <a class="gold" href="../faq/">Questions</a></p>';
    wire();
    if (window.XCOMIX_SKY) window.XCOMIX_SKY.apply();
  }
  function wire() {
    root.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (!b) return;
      var old = root.querySelector(".tipbox");
      if (old) old.remove();
      var box = document.createElement("p");
      box.className = "tipbox";
      box.textContent = TIPS[b.getAttribute("data-tip")] || "";
      b.insertAdjacentElement("afterend", box);
    });
    var flip = document.getElementById("flip");
    if (flip) {
      flip.addEventListener("click", function () {
        var img = document.getElementById("cardArt");
        var showingBack = img.getAttribute("data-side") === "back";
        img.src = showingBack ? card.image : card.back;
        img.alt = card.name + (showingBack ? "" : " back");
        img.setAttribute("data-side", showingBack ? "front" : "back");
        flip.textContent = showingBack ? "See the back of the card" : "See the front of the card";
      });
    }
    var status = document.getElementById("paystatus");
    function fail(err) {
      var msg = (err && err.message) ? err.message : "The payment did not finish.";
      if (/reject|denied|cancel/i.test(msg)) msg = "You closed the wallet. Nothing was paid.";
      if (status) status.textContent = msg;
    }
    if (window.XCOMIX_PAY && sale && sale.status === "for_sale" && !sold) {
      var merged = Object.assign({}, card, sale);
      if (card.chain === "solana") {
        var url = window.XCOMIX_PAY.solanaPayUrl(merged);
        var link = document.getElementById("solLink");
        var canvas = document.getElementById("solQR");
        if (link) link.href = url;
        if (canvas) window.XCOMIX_PAY.drawQR(canvas, url).catch(function () {});
        function social(provider) {
          window.XCOMIX_PAY.connectSocial(provider, status).then(function (sdk) {
            if (!sdk) return;
            return window.XCOMIX_PAY.paySol(merged, "sdk", status);
          }).then(function (sig) {
            if (!sig) return;
            status.innerHTML = 'Paid. <a href="https://solscan.io/tx/' + esc(sig) + '" target="_blank" rel="noopener">See the payment</a>. We send the card to that wallet, usually within an hour.';
          }).catch(fail);
        }
        var g = document.getElementById("payGoogle");
        var a = document.getElementById("payApple");
        var inj = document.getElementById("payInjected");
        if (g) g.addEventListener("click", function () { social("google"); });
        if (a) a.addEventListener("click", function () { social("apple"); });
        if (inj) inj.addEventListener("click", function () {
          window.XCOMIX_PAY.paySol(merged, "injected", status).then(function (sig) {
            status.innerHTML = 'Paid. <a href="https://solscan.io/tx/' + esc(sig) + '" target="_blank" rel="noopener">See the payment</a>. We send the card to that wallet, usually within an hour.';
          }).catch(fail);
        });
      }
      if (card.chain === "base") {
        var baseBtn = document.getElementById("payBase");
        if (baseBtn) baseBtn.addEventListener("click", function () {
          window.XCOMIX_PAY.payBase(merged, status).then(function (tx) {
            status.innerHTML = 'Paid. <a href="https://basescan.org/tx/' + esc(tx) + '" target="_blank" rel="noopener">See the payment</a>. We send the card to that address, usually within an hour.';
          }).catch(fail);
        });
      }
      if (card.chain === "doge") {
        var addr = document.getElementById("dogeAddr");
        var dq = document.getElementById("dogeQR");
        if (addr) addr.textContent = sale.recipient;
        if (dq) window.XCOMIX_PAY.drawQR(dq, window.XCOMIX_PAY.dogeUrl(merged)).catch(function () {});
      }
    }
  }

  var ownerJob = card.chain === "solana" ? readSolOwner() : card.chain === "base" ? readBaseOwner() : Promise.resolve(card.seller || "");
  Promise.all([
    fetch("../sales.json", { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return { cards: [] }; }),
    ownerJob.catch(function () { return ""; })
  ]).then(function (pair) {
    var list = (pair[0] && pair[0].cards) || [];
    sale = null;
    for (var i = 0; i < list.length; i++) if (list[i].slug === card.slug) sale = list[i];
    owner = pair[1] || "";
    if (owner && card.seller) sold = !sameOwner(owner, card.seller);
    if (sale && sale.status !== "for_sale") sold = false;
    draw();
  }).catch(function () { draw(); });
})();
