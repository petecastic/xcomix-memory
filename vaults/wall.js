/* Vault Wall. Read-only. No wallet, no signature, no keys.
   Live Jupiter Lock accounts when a public RPC allows it. vaults.json if it does not. */
(function () {
  "use strict";
  var MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk";
  var PROGRAM = "LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn";
  var FIXED = 1000000000000000n;
  var DISC = [244, 119, 183, 4, 73, 116, 135, 195];
  var RPCS = ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"];
  var B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function b58enc(bytes) {
    var n = 0n, i, s = "";
    for (i = 0; i < bytes.length; i++) n = n * 256n + BigInt(bytes[i]);
    while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
    for (i = 0; i < bytes.length && bytes[i] === 0; i++) s = "1" + s;
    return s || "1";
  }
  function same(a, b, aOff) {
    for (var i = 0; i < b.length; i++) if (a[aOff + i] !== b[i]) return false;
    return true;
  }
  function u64(view, o) { return view.getBigUint64(o, true); }
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }

  function formatCoins(raw) {
    var base = 1000000n, neg = raw < 0n, a = neg ? -raw : raw;
    var whole = (a / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var frac = (a % base).toString().padStart(6, "0").replace(/0+$/, "");
    return (neg ? "-" : "") + whole + (frac ? "." + frac : "");
  }
  function formatWhen(sec) {
    try {
      return new Date(Number(sec) * 1000).toLocaleDateString("en-US", {
        timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric"
      });
    } catch (e) { return ""; }
  }
  function addYears(ms, y) {
    var d = new Date(ms);
    d.setUTCFullYear(d.getUTCFullYear() + y);
    return d.getTime();
  }
  function split(unlockSec, nowMs) {
    var unlockMs = Number(unlockSec) * 1000;
    if (!isFinite(unlockMs) || unlockMs <= nowMs) return { open: true, years: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    var y = 0;
    while (y < 2000 && addYears(nowMs, y + 1) <= unlockMs) y++;
    var rest = Math.floor((unlockMs - addYears(nowMs, y)) / 1000);
    var days = Math.floor(rest / 86400); rest -= days * 86400;
    var hours = Math.floor(rest / 3600); rest -= hours * 3600;
    var minutes = Math.floor(rest / 60);
    return { open: false, years: y, days: days, hours: hours, minutes: minutes, seconds: rest - minutes * 60 };
  }
  function clockHTML(p) {
    if (p.open) return '<p class="open">The door is open.</p>';
    var bits = "";
    if (p.years > 0) bits += '<div class="unit"><b>' + p.years.toLocaleString("en-US") + '</b><span>' + (p.years === 1 ? "year" : "years") + "</span></div>";
    if (p.days > 0 || p.years === 0) bits += '<div class="unit"><b>' + p.days.toLocaleString("en-US") + '</b><span>' + (p.days === 1 ? "day" : "days") + "</span></div>";
    if (p.years === 0) {
      bits += '<div class="unit sm"><b>' + String(p.hours).padStart(2, "0") + '</b><span>hrs</span></div>';
      bits += '<div class="unit sm"><b>' + String(p.minutes).padStart(2, "0") + '</b><span>min</span></div>';
    } else {
      bits += '<p class="tick">' + p.hours + " hrs " + p.minutes + " min</p>";
    }
    return '<div class="clock" aria-label="' + (p.years ? p.years + " years, " : "") + p.days + ' days">' + bits + "</div>";
  }

  function decode(raw, address) {
    if (!raw || raw.length < 208) return null;
    if (!same(raw, DISC, 0)) return null;
    var view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    var mint = b58enc(raw.subarray(40, 72));
    if (mint !== MINT) return null;
    var recipient = raw.subarray(8, 40), creator = raw.subarray(72, 104);
    var cliff = u64(view, 144), freq = u64(view, 152), cliffAmt = u64(view, 160);
    var per = u64(view, 168), periods = u64(view, 176), claimed = u64(view, 184);
    var cancelled = u64(view, 200);
    if (cancelled > 0n) return null;
    var self = same(recipient, creator, 0);
    var drip = per === 1000000n && periods >= 1n && periods <= 10n;
    var lump = periods === 1n && per >= 1000000n && per <= 10000000n && per % 1000000n === 0n;
    if (self && freq === 86400n && cliffAmt === 0n && (drip || lump)) return null;
    var total = cliffAmt + per * periods;
    var remain = total > claimed ? total - claimed : 0n;
    var final = periods > 0n ? cliff + freq * periods : cliff;
    return { address: address, remain: remain, per: per, periods: periods, cliff: cliff, freq: freq, final: final };
  }
  function nextOpen(e, now) {
    var n = BigInt(now);
    if (n >= e.final) return e.final;
    if (n < e.cliff || e.periods === 0n || e.freq === 0n) return e.cliff < e.final ? e.cliff : e.final;
    var step = (n - e.cliff) / e.freq + 1n;
    var t = e.cliff + step * e.freq;
    return t < e.final ? t : e.final;
  }

  function rpc(method, params, ms) {
    var body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params });
    var i = 0;
    function once() {
      if (i >= RPCS.length) return Promise.reject(new Error("rpc"));
      var url = RPCS[i++];
      var ctrl = new AbortController();
      var t = setTimeout(function () { ctrl.abort(); }, ms || 8000);
      return fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body, signal: ctrl.signal })
        .then(function (r) {
          clearTimeout(t);
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (j) {
          if (j.error) throw new Error(j.error.message || "rpc");
          return j.result;
        })
        .catch(function () { clearTimeout(t); return once(); });
    }
    return once();
  }

  function fromChainRows(rows) {
    var out = [];
    (rows || []).forEach(function (row) {
      var raw = row && row.data && row.data[0] ? b64(row.data[0]) : null;
      var e = decode(raw, row.address);
      if (e) out.push(e);
    });
    return out;
  }

  function readKnown(addresses) {
    return rpc("getMultipleAccounts", [addresses, { encoding: "base64", commitment: "confirmed" }], 10000)
      .then(function (res) {
        var values = (res && res.value) || [];
        return fromChainRows(values.map(function (v, i) {
          return { address: addresses[i], data: v && v.data };
        }));
      });
  }
  function readAll() {
    return rpc("getProgramAccounts", [PROGRAM, {
      commitment: "confirmed",
      encoding: "base64",
      dataSlice: { offset: 0, length: 208 },
      filters: [{ dataSize: 296 }, { memcmp: { offset: 40, bytes: MINT } }]
    }], 8000).then(function (rows) {
      return fromChainRows((rows || []).map(function (row) {
        return { address: row.pubkey, data: row.account && row.account.data };
      }));
    });
  }
  function readFed() {
    return rpc("getAccountInfo", [MINT, { encoding: "jsonParsed", commitment: "confirmed" }], 8000)
      .then(function (res) {
        var info = res && res.value && res.value.data && res.value.data.parsed && res.value.data.parsed.info;
        if (!info || info.supply == null) throw new Error("supply");
        var supply = BigInt(info.supply);
        return FIXED - supply;
      });
  }

  var state = { rows: [], live: false, fed: null };

  function paintFed() {
    var el = $("fedNum");
    if (!el) return;
    el.textContent = state.fed == null ? "…" : formatCoins(state.fed);
  }
  function paintClocks() {
    var now = Date.now();
    document.querySelectorAll("[data-unlock]").forEach(function (el) {
      el.innerHTML = clockHTML(split(el.getAttribute("data-unlock"), now));
    });
  }
  function render() {
    var wall = $("wall");
    if (!wall) return;
    var rows = state.rows.slice().sort(function (a, b) { return Number(a.target - b.target); });
    if (!rows.length) {
      wall.innerHTML = '<p class="empty">No doors on the wall yet.</p>';
      return;
    }
    wall.innerHTML = rows.map(function (r) {
      var last = r.final && r.target !== r.final
        ? '<p class="when">Last door ' + esc(formatWhen(r.final)) + "</p>" : "";
      return '<article class="tile">' +
        '<h2>' + esc(r.title) + "</h2>" +
        '<p class="amt">' + esc(r.amount) + " $DKORN</p>" +
        '<div data-unlock="' + esc(String(r.target)) + '"></div>' +
        '<p class="when">Opens ' + esc(formatWhen(r.target)) + "</p>" +
        last +
        (r.note ? '<p class="note">' + esc(r.note) + "</p>" : "") +
        '<a class="go" href="https://lock.jup.ag/escrow/' + esc(r.escrow) + '" target="_blank" rel="noopener">Open on Jupiter Lock</a>' +
        "</article>";
    }).join("");
    paintClocks();
    var n = $("count");
    if (n) n.textContent = rows.length + (rows.length === 1 ? " door" : " doors");
  }

  function formatSaved(amount) {
    var parts = String(amount || "0").split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function rowsFromSaved(list) {
    return (list || []).map(function (v) {
      var target = v.next || v.unlock;
      return {
        escrow: v.escrow, title: v.title || "Vault", amount: formatSaved(v.amount),
        target: BigInt(target), final: BigInt(v.unlock || target), note: v.note || ""
      };
    });
  }
  function rowsFromChain(saved, found) {
    var titles = {};
    (saved || []).forEach(function (v) { titles[v.escrow] = v; });
    var seen = {};
    return found.map(function (e) {
      seen[e.address] = true;
      var known = titles[e.address] || {};
      var now = Math.floor(Date.now() / 1000);
      var target = nextOpen(e, now);
      var note = known.note || "";
      if (!note && e.periods > 0n && e.per > 0n && e.freq >= 31536000n) note = formatCoins(e.per) + " opens once a year.";
      var title = known.title;
      if (!title) {
        var span = e.final > e.cliff ? e.final - e.cliff : 0n;
        var years = Math.max(1, Math.round(Number(span) / 31557600));
        title = "Vault · " + years + "-year lock";
      }
      return { escrow: e.address, title: title, amount: formatCoins(e.remain), target: target, final: e.final, note: note };
    }).concat((saved || []).filter(function (v) { return !seen[v.escrow]; }).map(function (v) {
      return rowsFromSaved([v])[0];
    }));
  }

  function boot() {
    var saved = [];
    fetch("vaults.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (doc) {
        saved = (doc && doc.vaults) || [];
        state.rows = rowsFromSaved(saved);
        render();
        var addrs = saved.map(function (v) { return v.escrow; }).filter(Boolean);
        return Promise.allSettled([readAll(), addrs.length ? readKnown(addrs) : Promise.reject(), readFed()]);
      })
      .then(function (settled) {
        if (!settled) return;
        var all = settled[0].status === "fulfilled" ? settled[0].value : null;
        var known = settled[1].status === "fulfilled" ? settled[1].value : null;
        var found = known && known.length ? known : null;
        if (!found && all && all.length) {
          found = all.filter(function (e) { return e.remain >= 100000n * 1000000n; });
        }
        if (found && found.length) {
          state.rows = rowsFromChain(saved, found);
          state.live = true;
          var tag = $("source");
          if (tag) tag.textContent = "Live from the chain.";
        } else {
          var tag2 = $("source");
          if (tag2) tag2.textContent = "The chain is busy, so these are the saved doors.";
        }
        if (settled[2].status === "fulfilled") state.fed = settled[2].value;
        else state.fed = null;
        paintFed();
        var err = $("fedErr");
        if (err) err.hidden = state.fed != null;
        render();
      })
      .catch(function () {
        var tag = $("source");
        if (tag) tag.textContent = "The chain is busy, so these are the saved doors.";
      });
    setInterval(paintClocks, 1000);
    setInterval(function () {
      readFed().then(function (n) { state.fed = n; paintFed(); var err = $("fedErr"); if (err) err.hidden = true; }).catch(function () {});
    }, 45000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
