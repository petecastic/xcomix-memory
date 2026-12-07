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
  var LOCK = "LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn";
  var card = JSON.parse(document.getElementById("card-data").textContent);
  var root = document.getElementById("card");
  var sale = null;
  var xMoney = null;
  var sold = false;
  var owner = "";
  var locks = null;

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
  function u64(view, o) { return view.getBigUint64(o, true); }
  function uiAmount(raw) {
    var base = 1000000n;
    var w = (raw / base).toString();
    var f = (raw % base).toString().padStart(6, "0").replace(/0+$/, "");
    return f ? w + "." + f : w;
  }
  function bytesOf(b64) {
    var raw = atob(b64);
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  function parseLock(pubkey, b64) {
    var bytes = bytesOf(b64);
    if (bytes.length < 208) return null;
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (u64(view, 200) > 0n) return null;
    var cliff = u64(view, 144), freq = u64(view, 152);
    var cliffAmt = u64(view, 160), per = u64(view, 168), periods = u64(view, 176), claimed = u64(view, 184);
    var remain = cliffAmt + per * periods - claimed;
    if (remain < 0n) remain = 0n;
    return { escrow: pubkey, recipient: b58(bytes.subarray(8, 40)), amount: remain, cliff: Number(cliff), freq: Number(freq), periods: Number(periods) };
  }
  function readLocks() {
    if (!card.escrow) return Promise.resolve(null);
    return rpc(
      ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"],
      { jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [card.escrow, { encoding: "base64" }] }
    ).then(function (result) {
      if (!result || !result.value) return null;
      var one = parseLock(card.escrow, result.value.data[0]);
      if (!one) return null;
      return rpc(
        ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"],
        { jsonrpc: "2.0", id: 1, method: "getProgramAccounts", params: [LOCK, {
          commitment: "confirmed", encoding: "base64",
          dataSlice: { offset: 0, length: 208 },
          filters: [{ dataSize: 296 }, { memcmp: { offset: 8, bytes: one.recipient } }]
        }] }
      ).then(function (rows) {
        var list = [];
        (rows || []).forEach(function (row) {
          try {
            var hit = parseLock(row.pubkey, row.account.data[0]);
            if (hit && hit.recipient === one.recipient) list.push(hit);
          } catch (e) {}
        });
        if (!list.length) list = [one];
        var sum = 0n, next = 0, now = Math.floor(Date.now() / 1000);
        list.forEach(function (hit) {
          sum += hit.amount;
          if (hit.cliff > now && (!next || hit.cliff < next)) next = hit.cliff;
        });
        return { sum: uiAmount(sum), count: list.length, next: next, links: list.map(function (hit) { return hit.escrow; }) };
      }).catch(function () { return null; });
    }).catch(function () { return null; });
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
      return '<div class="art"><iframe id="cardFrame" title="' + esc(card.name) + '" src="' + esc(card.content) + '"></iframe><div class="wx"></div><div class="skyhud"></div></div>' +
        '<p class="paynote">If the picture stays blank, <a href="' + esc(card.explorer || card.content) + '" target="_blank" rel="noopener">open the public copy</a>.</p>';
    }
    var img = '<img id="cardArt" src="' + esc(card.image) + '" alt="' + esc(card.name) + '">';
    var back = card.back
      ? '<p><button type="button" class="buybtn alt" id="flip">See the back of the card</button></p>'
      : "";
    return '<div class="art">' + img + '<div class="wx"></div><div class="skyhud"></div></div>' + back;
  }
  function money(n) {
    var parts = String(n).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function priceLabel() {
    if (card.chain === "base") return money(sale.price_eth) + " ETH on the Base network";
    if (card.chain === "doge") return money(sale.price_doge) + " DOGE";
    return money(sale.price_sol) + " SOL";
  }
  function stepsHTML() {
    var price = priceLabel();
    if (card.chain === "base") {
      return "<ol><li>Open the " + tip("wallet") + " that should receive this card. Phantom works. So does a wallet already in your browser.</li>" +
        "<li>Pay exactly " + esc(price) + ", from that same wallet.</li>" +
        "<li>We send the card to the address that paid. That is usually within an hour.</li></ol>" +
        "<p><b>What is ETH here?</b> ETH is the coin. Base is the network. This payment is " + esc(price) + ", not a payment on the main Ethereum network. Pay from the wallet that should hold the card. Your wallet should show the name Base before you approve.</p>";
    }
    if (card.chain === "doge") {
      return "<ol><li>Open the Dogecoin " + tip("wallet") + " that should receive this card. Use a Doginals wallet such as MyDoge. This page does not ask you to type that address.</li>" +
        "<li>Send exactly " + esc(price) + " to the address below. Pay from that same wallet.</li>" +
        "<li>We send the card to the wallet that paid. That is usually within an hour.</li></ol>" +
        "<p><b>What is DOGE?</b> DOGE is the coin for this payment. The card goes to the wallet that sends the coins, so pay from the wallet that should receive the card.</p>";
    }
    return "<ol><li>Tap the button and sign in with Google or email.</li>" +
      "<li>Pay " + esc(price) + ".</li>" +
      "<li>We send the card to you, usually within an hour.</li></ol>" +
      "<p><b>What is SOL and how do I get some?</b> " + tip("SOL") + " is the coin used to pay on " + tip("Solana") + ". You can buy SOL in the Phantom app with a debit card. Keep a little extra SOL for the network fee. That fee is usually a few cents.</p>";
  }
  function termsHTML() {
    var price = priceLabel();
    return "<p>The price is " + price + ". It does not change on this page.</p>" +
      "<p>After your payment shows up, we send the card to the wallet that paid. That is usually within an hour.</p>" +
      "<p>If this card is already sold, or anything goes wrong, the full payment is sent back to the wallet that paid.</p>" +
      '<p>What you can do with the card is in the <a href="../../license/">Card Holder License</a>.</p>' +
      "<p>Sold by Petecastic Productions LLC.</p>" +
      "<p>This is a collectible. It is not an investment.</p>";
  }
  function addressKind() {
    if (card.chain === "base") return "a Base or Ethereum wallet address";
    if (card.chain === "doge") return "a Dogecoin address";
    return "a Solana wallet address";
  }
  function xMoneyHTML() {
    if (!xMoney || !xMoney.url) return "";
    var usd = sale && sale.x_money_usd != null ? sale.x_money_usd : xMoney.usd;
    if (usd == null) return "";
    var dollars = "$" + money(usd);
    return '<section class="plainbox" id="xmoney"><h2>Pay with X Money</h2>' +
      "<p>You can pay " + esc(dollars) + " in US dollars with X Money. X Money prices are set in dollars.</p>" +
      "<ol><li>On X, send " + esc(dollars) + " to " + esc(xMoney.handle) + ".</li>" +
      "<li>In the payment note, write this card's name and " + esc(addressKind()) + ". That address is where the card should go.</li>" +
      "<li>After the payment settles, we send the card by hand to that address.</li></ol>" +
      '<a class="buybtn" href="' + esc(xMoney.url) + '" target="_blank" rel="noopener">Pay with X Money</a>' +
      "<p>This opens " + esc(xMoney.handle) + " on X. This page does not take the payment.</p></section>";
  }
  function walletHTML() {
    var keys = "<p>This site never holds your keys. Petecastic Productions LLC does not sell crypto.</p>";
    if (card.chain === "doge") {
      return '<section class="plainbox" id="newwallet"><h2>New to crypto? Make a wallet</h2>' +
        "<p>The easy way to pay for this card is X Money, above. You still need a Dogecoin address so we know where to send it.</p>" +
        "<p>Phantom does not hold Dogecoin. A phone wallet that does is Trust Wallet. It can hold DOGE, and you can buy DOGE with a card inside the app. That card purchase is run by Trust Wallet's partners, not by us.</p>" +
        "<ol><li>Install Trust Wallet.</li>" +
        "<li>Create a wallet and write down the recovery phrase somewhere private. Never share that phrase. We will never ask for it.</li>" +
        "<li>Copy your Dogecoin (DOGE) receive address. Put that address in the X Money note.</li></ol>" +
        keys +
        '<a class="buybtn" href="https://trustwallet.com/download" target="_blank" rel="noopener">Get Trust Wallet</a>' +
        '<p><a href="https://dogecoin.com/wallets/" target="_blank" rel="noopener">More wallets</a>, including Dogecoin Core, are on the official Dogecoin list.</p></section>';
    }
    return '<section class="plainbox" id="newwallet"><h2>New to crypto? Make a wallet</h2>' +
      "<p>A wallet is a free app that can hold this card. Phantom is a good start. It works for Solana and for Base.</p>" +
      "<p>Inside the Phantom app you can buy crypto with a card. That part is run by Phantom's partners, not by us.</p>" +
      "<ol><li>Install the Phantom app.</li>" +
      "<li>Create a wallet in the app.</li>" +
      "<li>Copy your address. You can paste it in the X Money note, or use it to pay on this page.</li></ol>" +
      keys +
      '<a class="buybtn" href="https://phantom.com/download" target="_blank" rel="noopener">Get Phantom</a></section>';
  }
  function payHTML() {
    if (!sale || sale.status !== "for_sale" || sold) return "";
    if (card.chain === "doge") {
      return '<div id="pay">' +
        '<p class="paynote">Send <b>' + esc(priceLabel()) + '</b> to this address. Pay from the wallet that should get the card.</p>' +
        '<p class="facts"><code id="dogeAddr"></code></p>' +
        '<div class="qrwrap"><canvas id="dogeQR" width="240" height="240"></canvas></div>' +
        '<p id="paystatus" class="paystatus"></p></div>';
    }
    if (card.chain === "base") {
      return '<div id="pay">' +
        '<button type="button" class="buybtn" id="payBase">Get this card for ' + esc(priceLabel()) + '</button>' +
        '<p class="paynote">This is ' + esc(priceLabel()) + '. It is not a payment on the main Ethereum network. The card goes to the address that pays.</p>' +
        '<p id="paystatus" class="paystatus"></p></div>';
    }
    return '<div id="pay">' +
      '<button type="button" class="buybtn" id="payGoogle">Get this card for ' + esc(priceLabel()) + '</button>' +
      '<button type="button" class="buybtn alt" id="payApple">Sign in with Apple</button>' +
      '<button type="button" class="buybtn alt" id="payInjected">I already have the Phantom app</button>' +
      '<p class="paynote">Or scan this with the Phantom app. It pays ' + esc(priceLabel()) + '.</p>' +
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
  function backpackHTML() {
    var b = sale && sale.backpack;
    if (!b) return "";
    var coming = function (st) { return st && st !== "live" ? ' <span class="comingtag">Coming</span>' : ""; };
    var relics = (b.relics || []).map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("");
    var art = b.dynamic_art_page ? '<p><a class="gold" href="../' + esc(b.dynamic_art_page) + '">See the backpack picture (preview)</a></p>' : "";
    return '<section class="plainbox backpack" id="backpack"><h2>' + esc(b.label || "Base backpack card") + '</h2>' +
      "<p>The Solana cards are coin vaults. This is the first Base card built as a backpack: the card has its own wallet on Base, and what sits in that wallet goes with the card when the card changes hands.</p>" +
      "<h3>Tower Relics" + coming(b.relics_status) + "</h3>" +
      "<p>Four small 1-of-1 items planned for the Tower's wallet:</p><ul>" + relics + "</ul>" +
      "<h3>DKORN drip" + coming(b.drip_status) + "</h3>" +
      "<p>Planned: " + esc(money(b.drip_total_dkorn)) + " DKORN in an uncancelable drip lock that pays into the card's wallet, " + esc(b.drip_per_quarter) + " DKORN per quarter. First unlock planned for " + esc(b.drip_first_unlock) + ".</p>" +
      "<h3>Picture that changes" + (b.dynamic_art_status === "live" ? "" : ' <span class="comingtag">Preview</span>') + "</h3>" +
      "<p>A backpack picture of the Tower that shows which relics the card's wallet holds and how much DKORN has unlocked.</p>" + art +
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
      var coin = (locks && locks.count) ? { amount: locks.sum, escrows: locks.links } : card.coins;
      if (coin && coin.amount) {
        bits += "<h3>Coins inside</h3>";
        bits += "<p>" + esc(coin.amount) + " DKORN." + (card.first_door ? " First door " + esc(card.first_door) + "." : "") + "</p>";
        (coin.escrows || []).forEach(function (id) {
          bits += '<p><a href="https://lock.jup.ag/escrow/' + esc(id) + '" target="_blank" rel="noopener">Lock proof</a> · <a href="https://solscan.io/account/' + esc(id) + '" target="_blank" rel="noopener">Record</a></p>';
        });
      }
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
        '<div class="payrow"><section class="plainbox"><h2>Pay with crypto</h2>' + payHTML() + "</section>" +
        xMoneyHTML() + "</div>" +
        walletHTML();
    }
    root.innerHTML =
      badge +
      "<h1 class=\"free\">" + esc(card.name) + "</h1>" +
      (card.character ? '<p class="tagline">' + esc(card.character) + "</p>" : "") +
      '<section class="plainbox what"><h2>What is this?</h2>' +
      "<p>This is a digital collectible comic card.</p>" +
      "<p>Whoever holds it owns this copy, and the proof is on a public list anyone can check.</p></section>" +
      artHTML() +
      '<p class="story">' + esc(card.story) + "</p>" +
      backpackHTML() +
      state +
      buy +
      (sale && sale.status === "for_sale" ? skyBarHTML() : "") +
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
    ownerJob.catch(function () { return ""; }),
    readLocks()
  ]).then(function (pair) {
    var list = (pair[0] && pair[0].cards) || [];
    xMoney = (pair[0] && pair[0].x_money) || null;
    sale = null;
    for (var i = 0; i < list.length; i++) if (list[i].slug === card.slug) sale = list[i];
    owner = pair[1] || "";
    locks = pair[2];
    if (owner && card.seller) sold = !sameOwner(owner, card.seller);
    if (sale && sale.status !== "for_sale") sold = false;
    draw();
  }).catch(function () { draw(); });
})();
