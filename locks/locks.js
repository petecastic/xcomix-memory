/* Locks board. Reads locks/snapshot.json first. A public RPC may refresh the
   totals; if it does not answer, the saved reading stays on screen. */
(function () {
  "use strict";
  var MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk";
  var PROGRAM = "LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn";
  var CREATOR = "631dUrPhrXGXJJ38BQGubuCuj5s18HnpxssH8c1D8Q8C";
  var SAGA = "ubsQ1M34RdLFwDgydiRRTctpvYKeYCF76weWk7QfUVa";
  var B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  var snap = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function whole(amount) {
    var s = String(amount == null ? "0" : amount).split(".")[0];
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function exact(amount) {
    var parts = String(amount == null ? "0" : amount).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (!parts[1] || /^0+$/.test(parts[1])) return parts[0];
    return parts[0] + "." + parts[1].replace(/0+$/, "");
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
  function pad(n) { return String(n).padStart(2, "0"); }
  function unit(n, label) {
    return '<div class="unit"><b>' + esc(n) + '</b><span>' + esc(label) + "</span></div>";
  }
  function nextOpen(v, nowSec) {
    var cliff = Number(v.cliff || 0);
    if (!cliff) return null;
    var freq = Number(v.freq || 0);
    var periods = Number(v.periods || 0);
    if (periods > 0 && freq > 1) {
      var last = cliff + periods * freq;
      if (nowSec >= last) return { open: true, at: last, final: last };
      if (nowSec < cliff) return { open: false, at: cliff, final: last };
      var step = Math.floor((nowSec - cliff) / freq) + 1;
      var t = cliff + step * freq;
      if (t > last) t = last;
      return { open: false, at: t, final: last };
    }
    if (nowSec >= cliff) return { open: true, at: cliff, final: cliff };
    return { open: false, at: cliff, final: cliff };
  }
  function parts(at) {
    var target = at * 1000;
    var now = Date.now();
    if (target <= now) return { open: true };
    var guess = Math.max(0, Math.floor((target - now) / (365.2425 * 86400000)) - 1);
    var years = 0;
    var cursor = now;
    if (guess > 0) {
      var jumped = new Date(now);
      jumped.setUTCFullYear(jumped.getUTCFullYear() + guess);
      if (jumped.getTime() <= target) { cursor = jumped.getTime(); years = guess; }
    }
    while (years < 3000) {
      var next = new Date(cursor);
      next.setUTCFullYear(next.getUTCFullYear() + 1);
      if (next.getTime() > target) break;
      cursor = next.getTime();
      years++;
    }
    var rest = target - cursor;
    var days = Math.floor(rest / 86400000); rest -= days * 86400000;
    var hours = Math.floor(rest / 3600000); rest -= hours * 3600000;
    var minutes = Math.floor(rest / 60000);
    var seconds = Math.floor((rest - minutes * 60000) / 1000);
    return { open: false, years: years, days: days, hours: hours, minutes: minutes, seconds: seconds };
  }
  function clockHTML(p) {
    if (!p || p.open) return '<p class="open">This door is open.</p>';
    var bits = "";
    if (p.years > 0) {
      bits += unit(p.years.toLocaleString("en-US"), p.years === 1 ? "year" : "years");
      bits += unit(p.days.toLocaleString("en-US"), p.days === 1 ? "day" : "days");
      bits += '<p class="tick">' + p.hours + " hrs " + p.minutes + " min</p>";
    } else {
      bits += unit(p.days.toLocaleString("en-US"), p.days === 1 ? "day" : "days");
      bits += unit(pad(p.hours), "hrs");
      bits += unit(pad(p.minutes), "min");
      bits += unit(pad(p.seconds), "sec");
    }
    var label = (p.years ? p.years + " years, " : "") + p.days + " days";
    return '<div class="clock" aria-label="' + esc(label) + '">' + bits + "</div>";
  }
  function proof(escrow, label) {
    if (!escrow) return "";
    return '<p class="proof"><a href="https://lock.jup.ag/escrow/' + esc(escrow) + '" target="_blank" rel="noopener">' + esc(label || "Jupiter Lock proof") + '</a><a href="https://solscan.io/account/' + esc(escrow) + '" target="_blank" rel="noopener">Solscan</a></p>';
  }
  function door(v) {
    var open = nextOpen(v, Math.floor(Date.now() / 1000));
    var clock = open ? '<div class="clockhost" data-cliff="' + esc(v.cliff || 0) + '" data-freq="' + esc(v.freq || 0) + '" data-periods="' + esc(v.periods || 0) + '"></div>' : "";
    var line = "";
    if (open && !open.open) {
      line = '<p class="when">Next door ' + esc(when(open.at)) + "</p>";
      if (open.final && open.final !== open.at) line += '<p class="when">Last door ' + esc(when(open.final)) + "</p>";
    }
    var extra = v.clock ? '<p class="proof"><a href="../vault-clock/">2126 cabinet clock</a></p>' : "";
    return '<article class="door"><h3>' + esc(v.title) + "</h3><p class=\"amt\">" + esc(exact(v.amount)) + " DKORN</p>" + clock + line + (v.note ? '<p class="note">' + esc(v.note) + "</p>" : "") + proof(v.escrow) + extra + "</article>";
  }
  function groupCard(g) {
    var open = (g.cliff ? nextOpen(g, Math.floor(Date.now() / 1000)) : null);
    var clock = g.cliff ? '<div class="clockhost" data-cliff="' + esc(g.cliff) + '" data-freq="' + esc(g.freq || 0) + '" data-periods="' + esc(g.periods || 0) + '"></div>' : "";
    var line = "";
    if (open && !open.open) line = '<p class="when">Next door ' + esc(when(open.at)) + "</p>";
    var buckets = "";
    if (g.buckets && g.buckets.length) {
      buckets = '<ul class="buckets">' + g.buckets.map(function (b) {
        return "<li><span>" + esc(b.count) + " locks · " + esc(b.note || "grouped") + "</span><span>" + esc(exact(b.amount)) + " DKORN</span></li>";
      }).join("") + "</ul>";
    }
    var links = (g.links || []).map(function (l) { return proof(l.escrow, l.label); }).join("");
    var count = g.count ? '<p class="note">' + esc(g.count) + " locks</p>" : "";
    return '<article class="groupcard"><h3>' + esc(g.title) + "</h3><p class=\"amt\">" + esc(exact(g.amount)) + " DKORN</p>" + count + clock + line + '<p class="note">' + esc(g.blurb || "") + "</p>" + buckets + links + "</article>";
  }
  function paintClocks() {
    document.querySelectorAll(".clockhost").forEach(function (el) {
      var open = nextOpen({
        cliff: el.getAttribute("data-cliff"),
        freq: el.getAttribute("data-freq"),
        periods: el.getAttribute("data-periods")
      }, Math.floor(Date.now() / 1000));
      el.innerHTML = clockHTML(open ? parts(open.at) : null);
      if (open && open.open) el.innerHTML = clockHTML({ open: true });
    });
  }
  function paintTotals() {
    var t = snap.totals;
    $("totalNum").textContent = whole(t.amount);
    $("totalPct").textContent = t.percent + "% of the 1,000,000,000 supply";
    $("totalExact").textContent = "Exact count " + exact(t.amount) + " DKORN · " + t.escrows + " locks";
    $("creatorNum").textContent = String(t.creator.count);
    $("creatorAmt").textContent = exact(t.creator.amount) + " DKORN · " + t.creator.percent + "%";
    $("otherNum").textContent = String(t.other.count);
    $("otherAmt").textContent = exact(t.other.amount) + " DKORN · " + t.other.percent + "%";
    var src = $("source");
    if (src) src.textContent = snap.source === "chain" ? "Live from the chain." : "Saved reading · " + snap.readLabel;
  }
  function render() {
    paintTotals();
    var html = "";
    (snap.groups || []).forEach(function (g) {
      if (g.id === "tiny") {
        html += '<section class="band"><h2>' + esc(g.title) + '</h2><p class="blurb">' + esc(g.blurb) + "</p></section>";
        return;
      }
      html += '<section class="band"><h2>' + esc(g.title) + '</h2><p class="blurb">' + esc(g.blurb) + '</p><div class="doors">';
      (g.vaults || []).forEach(function (v) { html += door(v); });
      html += "</div></section>";
    });
    html += '<section class="band"><h2>The other ' + esc(snap.totals.other.count) + ' locks</h2><p class="blurb">Card drips, the arcade reserve, and the Desk Jar premiere. Grouped, so the board stays readable.</p><div class="doors">';
    (snap.otherGroups || []).forEach(function (g) { html += groupCard(g); });
    html += "</div></section>";
    $("board").innerHTML = html;
    paintClocks();
  }

  function b58(bytes) {
    var n = 0n, i, s = "";
    for (i = 0; i < bytes.length; i++) n = n * 256n + BigInt(bytes[i]);
    while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
    for (i = 0; i < bytes.length && bytes[i] === 0; i++) s = "1" + s;
    return s || "1";
  }
  function u64(view, o) { return view.getBigUint64(o, true); }
  function ui(raw) {
    var base = 1000000n;
    var w = (raw / base).toString();
    var f = (raw % base).toString().padStart(6, "0").replace(/0+$/, "");
    return f ? w + "." + f : w;
  }
  function rpc(method, params) {
    var body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params });
    var urls = ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"];
    function once(i) {
      if (i >= urls.length) return Promise.reject(new Error("rpc"));
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 8000);
      return fetch(urls[i], {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: body,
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
  function refresh() {
    return rpc("getProgramAccounts", [PROGRAM, {
      commitment: "confirmed",
      encoding: "base64",
      dataSlice: { offset: 0, length: 208 },
      filters: [{ dataSize: 296 }, { memcmp: { offset: 40, bytes: MINT } }]
    }]).then(function (rows) {
      if (!rows || !rows.length) throw new Error("empty");
      var found = [];
      var saga = false;
      rows.forEach(function (row) {
        try {
          var raw = Uint8Array.from(atob(row.account.data[0]), function (c) { return c.charCodeAt(0); });
          if (raw.length < 208) return;
          var view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
          var mint = b58(raw.subarray(40, 72));
          if (mint !== MINT) return;
          var cancelled = u64(view, 200);
          if (cancelled > 0n) return;
          var cliff = u64(view, 144), freq = u64(view, 152), cliffAmt = u64(view, 160);
          var per = u64(view, 168), periods = u64(view, 176), claimed = u64(view, 184);
          var remain = cliffAmt + per * periods - claimed;
          if (remain < 0n) remain = 0n;
          var escrow = row.pubkey;
          if (escrow === SAGA && cliff === 1825466403n && remain === 26000000000000n) saga = true;
          found.push({
            escrow: escrow,
            recipient: b58(raw.subarray(8, 40)),
            amount: ui(remain),
            cliff: Number(cliff),
            freq: Number(freq),
            periods: Number(periods)
          });
        } catch (e) { /* skip a row the decoder does not recognize */ }
      });
      if (!saga || found.length < 200) throw new Error("partial");
      var by = {};
      found.forEach(function (r) { by[r.escrow] = r; });
      var creatorN = 0, otherN = 0;
      var creatorRaw = 0n, otherRaw = 0n;
      found.forEach(function (r) {
        var raw = 0n;
        var bits = String(r.amount).split(".");
        raw = BigInt(bits[0]) * 1000000n + BigInt((bits[1] || "").padEnd(6, "0").slice(0, 6));
        if (r.recipient === CREATOR) { creatorN++; creatorRaw += raw; }
        else { otherN++; otherRaw += raw; }
      });
      function fromRaw(raw) { return ui(raw); }
      snap.totals = {
        escrows: creatorN + otherN,
        amount: fromRaw(creatorRaw + otherRaw),
        percent: snap.totals.percent,
        creator: { count: creatorN, amount: fromRaw(creatorRaw), percent: snap.totals.creator.percent },
        other: { count: otherN, amount: fromRaw(otherRaw), percent: snap.totals.other.percent }
      };
      snap.totals.percent = percent(snap.totals.amount);
      snap.totals.creator.percent = percent(snap.totals.creator.amount);
      snap.totals.other.percent = percent(snap.totals.other.amount);
      (snap.groups || []).forEach(function (g) {
        (g.vaults || []).forEach(function (v) {
          var hit = by[v.escrow];
          if (!hit) return;
          v.amount = hit.amount;
          v.cliff = hit.cliff;
          v.periods = hit.periods;
          v.freq = hit.periods ? hit.freq : 0;
        });
      });
      snap.source = "chain";
      render();
    }).catch(function () { /* The saved reading stays on screen. */ });
  }
  function percent(amount) {
    var bits = String(amount).split(".");
    var raw = BigInt(bits[0]) * 1000000n + BigInt((bits[1] || "").padEnd(6, "0").slice(0, 6));
    var supply = 1000000000000000n;
    var hundredths = (raw * 10000n + supply / 2n) / supply;
    var w = hundredths / 100n;
    var f = (hundredths % 100n).toString().padStart(2, "0");
    return w.toString() + "." + f;
  }

  fetch("snapshot.json", { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("snap");
    return r.json();
  }).then(function (data) {
    snap = data;
    render();
    setInterval(paintClocks, 1000);
    refresh();
  }).catch(function () {
    var src = $("source");
    if (src) src.textContent = "Showing the numbers printed on this page. The saved file did not load.";
  });
})();
