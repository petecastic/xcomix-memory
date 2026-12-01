// X-COMIX Arcade · Coin Jar (Coin Jar program). Browser only. The player's own wallet signs every move.
// Never asks for, stores, or sends a private key or seed phrase. Never auto-connects, never auto-signs.
import { DAILY_MAX, JAR_CAP, LEVELS, DAY_SEC } from "./config.js";
import {
  buildIxs, compile, simulate, exactCost, errorName, sendSigned, waitFor, fetchMyJar, fetchAllJars,
  fetchWalletCoins, fetchSolLamports, todayIndex, liveStreak,
} from "./jar.js";
import { connect as walletConnect, disconnect as walletDisconnect, signAndSend, getProvider } from "./wallet.js";
import * as legacy from "./lock.js";
import { checkName, NAME_FAIL_COPY } from "./names.js";

const $ = (id) => document.getElementById(id);
const OLD_KEY = "xcomix-coinjar-v1";
const SOLSCAN = "https://solscan.io/";

let state = {
  tab: "jar",          // jar | town | coming | how
  step: null,          // null | pick | confirm | sending | done
  action: null,        // open | drop | take | close | old-take
  amount: 1,
  address: null,
  jar: null,
  wallet: { exists: false, coins: 0 },
  sol: 0,
  oldMine: [],
  town: null,
  quote: null,
  sig: null,
  msg: "",
  busy: false,
  editingName: false,
  nameMsg: "",
  longLocks: null,     // null = loading | { ok, list }
};

// ---------- names ----------
// Official jars get a fixed name + badge. Everyone else: a friendly auto name from the address,
// or a nickname they set (stored only in this browser for now; a shared list comes later).
const OFFICIAL = { "631dUrPhrXGXJJ38BQGubuCuj5s18HnpxssH8c1D8Q8C": "xcomix" };
const NAMES_KEY = "xcomix-coinjar-v2-names";
function localNames() { try { return JSON.parse(localStorage.getItem(NAMES_KEY) || "{}"); } catch { return {}; } }
function autoName(addr) { return "Jar " + String(addr || "").slice(0, 4).toLowerCase(); }
function nameFor(addr) {
  if (OFFICIAL[addr]) return { name: OFFICIAL[addr], official: true };
  const n = localNames()[addr];
  if (n && checkName(n).ok) return { name: n, official: false, nick: true };
  return { name: autoName(addr), official: false };
}
function ownerTag(addr, { you = false } = {}) {
  const n = nameFor(addr);
  return `<span class="owner"><span class="oname">${esc(n.name)}${n.official ? ' <span class="official" title="Official X-COMIX jar">✓ Official</span>' : ""}${you ? ' <em>you</em>' : ""}</span><code class="oaddr">${esc(short(addr))}</code></span>`;
}
function nameEditor() {
  if (!state.address || OFFICIAL[state.address]) return "";
  if (!state.editingName) return `<button class="textlink" data-act="name-edit">${nameFor(state.address).nick ? "Change nickname" : "Set a nickname"}</button>`;
  return `<div class="nameform"><label for="nick">Jar nickname</label>
    <input id="nick" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(autoName(state.address))}" value="${esc(localNames()[state.address] || "")}">
    <p class="hint">3 to 16 letters, numbers, spaces or dashes. Pick a nickname, not your real name. Saved on this device for now.</p>
    ${state.nameMsg ? `<div class="err" role="alert">${esc(state.nameMsg)}</div>` : ""}
    <div class="row"><button class="btn small" data-act="name-save">Save</button><button class="btn ghost small" data-act="name-cancel">Cancel</button></div>
    ${localNames()[state.address] ? `<button class="textlink" data-act="name-clear">Use my auto name</button>` : ""}</div>`;
}
function saveNick(clear = false) {
  const all = localNames();
  if (clear) delete all[state.address];
  else {
    const v = (document.getElementById("nick")?.value || "").trim();
    const r = checkName(v);
    if (!r.ok) { state.nameMsg = r.reason === "length" ? "Use 3 to 16 characters." : NAME_FAIL_COPY; render(); return; }
    all[state.address] = r.name;
  }
  try { localStorage.setItem(NAMES_KEY, JSON.stringify(all)); } catch {}
  state.editingName = false; state.nameMsg = ""; render();
}

// ---------- helpers ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const short = (a) => (a ? a.slice(0, 4) + "…" + a.slice(-4) : "");
const sol = (lamports) => (lamports / 1e9).toFixed(9);
function secondsUntilUtcReset(nowMs = Date.now()) {
  const s = Math.floor(nowMs / 1000);
  return DAY_SEC - (s % DAY_SEC);
}
function fmtLeft(sec) {
  if (sec <= 0) return "Ready now";
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return `${m}m`;
  return `${x}s`;
}
function localReadyAt(nowMs = Date.now()) {
  const d = new Date(nowMs);
  d.setUTCHours(24, 0, 0, 0);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const sameDay = d.toLocaleDateString() === new Date(nowMs).toLocaleDateString();
  if (sameDay) return time;
  return time + " " + d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}
function localReset() { return localReadyAt(); }
function lockRow(kind, locked) {
  const label = kind === "drop" ? "Next drop" : "Next take-out";
  if (!locked) {
    return `<div class="lock ready" data-lock="${kind}"><span class="lline">${label}: <b>Ready now</b></span></div>`;
  }
  const left = secondsUntilUtcReset();
  return `<div class="lock wait" data-lock="${kind}"><span class="lline">${label} in <b id="cd-${kind}">${fmtLeft(left)}</b></span><span class="sub">Ready at ${esc(localReadyAt())}</span></div>`;
}
function clockBox(j, today) {
  return `<div class="clock" role="status">${lockRow("drop", j.lastDepositDay === today)}${lockRow("take", j.lastWithdrawDay === today)}</div>`;
}
function fmtDkorn(units) {
  return (Number(units) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 6 });
}
function fmtEtDate(unix) {
  return new Date(unix * 1000).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short", day: "numeric", year: "numeric",
  });
}
function fmtYearsDays(unix, nowMs = Date.now()) {
  const sec = unix - Math.floor(nowMs / 1000);
  if (sec <= 0) return "Unlocked";
  const days = Math.floor(sec / 86400);
  const years = Math.floor(days / 365);
  const rem = days % 365;
  const dpart = (n) => (n === 1 ? "1 day" : n.toLocaleString("en-US") + " days");
  if (years <= 0) return dpart(days) + " left";
  const ypart = years === 1 ? "1 year" : years + " years";
  return rem === 0 ? ypart + " left" : `${ypart}, ${dpart(rem)} left`;
}
function longLockRow(e, i) {
  const years = legacy.lockYears(e);
  const final = legacy.finalUnlockTime(e);
  const next = legacy.nextUnlockTime(e);
  const amount = fmtDkorn(legacy.remainingUnits(e));
  const title = `${years}-year lock`;
  const proof = `https://lock.jup.ag/escrow/${e.address}`;
  const scan = `${SOLSCAN}account/${e.address}`;
  let schedule = "";
  if (e.numberOfPeriod > 0 && e.amountPerPeriod > 0) {
    const per = fmtDkorn(e.amountPerPeriod);
    schedule = `${per} DKORN each year`;
    if (next && next < final) schedule += `. Next unlock ${fmtEtDate(next)}`;
    schedule += ".";
  }
  const unlocked = final - Math.floor(Date.now() / 1000) <= 0;
  return `<div class="lock ${unlocked ? "ready" : "wait"}" data-lock="long-${i}">
    <span class="lline">${esc(title)}</span>
    <span class="sub">Unlocks ${esc(fmtEtDate(final))}</span>
    <span class="left"><b id="cd-long-${i}">${esc(fmtYearsDays(final))}</b></span>
    <span class="qty">${esc(amount)} DKORN${schedule ? " · " + esc(schedule) : ""}</span>
    <span class="qty"><a class="proof" href="${esc(proof)}" target="_blank" rel="noopener">Proof</a> <a class="proof" href="${esc(scan)}" target="_blank" rel="noopener">Solscan</a></span>
  </div>`;
}
function longLocksBox() {
  const box = state.longLocks;
  let body;
  if (!box) body = `<div class="lock"><span class="lline">Reading the long locks from the chain…</span></div>`;
  else if (!box.ok) body = `<div class="lock"><span class="lline">Couldn't read the long locks right now.</span></div>`;
  else if (!box.list.length) body = `<div class="lock"><span class="lline">No long locks found on the chain.</span></div>`;
  else body = box.list.map(longLockRow).join("");
  return `<section class="card longlocks" id="long-locks">
    <h2>Long locks</h2>
    <p class="hint">Coins locked for years, read live from the chain. These are not the daily jar drops.</p>
    <div class="clock" role="status">${body}</div>
  </section>`;
}
async function refreshLongLocks() {
  try {
    const list = await legacy.fetchLongLocks();
    state.longLocks = { ok: true, list };
  } catch {
    state.longLocks = { ok: false, list: [] };
  }
}
function levelFor(streak) {
  let l = LEVELS[0];
  for (const x of LEVELS) if (streak >= x.days) l = x;
  return l;
}
function oldKnownEscrows() {
  try {
    const s = JSON.parse(localStorage.getItem(OLD_KEY) || "{}");
    return Object.values(s).flatMap((v) => (v && v.knownEscrows) || []);
  } catch { return []; }
}

// ---------- jar art (SVG; matches the approved Coin Jar promo art: glass jar, slotted lid, glossy coins) ----------
const LOOK = {
  glass:  { glass: "#9fdcff", rim: "#8fd3ff", lidTop: "#fffbe6", lid: "#ffd21f", lidEdge: "#b8860b", glow: false },
  copper: { glass: "#ffc9a3", rim: "#f0a46c", lidTop: "#ffe8d6", lid: "#d9773a", lidEdge: "#8a3f12", glow: false },
  neon:   { glass: "#d2c4ff", rim: "#ff5ad9", lidTop: "#e8fbff", lid: "#38c8ff", lidEdge: "#0b6aa3", glow: true },
  kastle: { glass: "#dfe5ee", rim: "#aab4c4", lidTop: "#f1f4f8", lid: "#6c778c", lidEdge: "#343b4a", glow: false },
};
const SLOTS = (() => {
  const out = [];
  for (let r = 0; r < 8; r++) {
    const y = 300 - r * 25;
    const xs = r % 2 === 0 ? [90, 120, 150, 180, 210] : [105, 135, 165, 195];
    const order = r % 2 === 0 ? [2, 1, 3, 0, 4] : [1, 2, 0, 3];
    for (const i of order) out.push([xs[i], y]);
  }
  return out;
})();
export function jarSvg(coins, lookId = "glass", { size = "big", label = "", drop = false } = {}) {
  const L = LOOK[lookId] || LOOK.glass;
  const n = coins <= 0 ? 0 : Math.max(1, Math.round((Math.min(coins, JAR_CAP) / JAR_CAP) * SLOTS.length));
  const id = "j" + Math.random().toString(36).slice(2, 7);
  const coin = (x, y, k) => `<g class="c" style="--i:${k}"><circle cx="${x}" cy="${y}" r="14" fill="url(#${id}c)" stroke="#c98a00" stroke-width="2"/><ellipse cx="${x - 5}" cy="${y - 6}" rx="5" ry="3.5" fill="#fff" opacity=".7"/></g>`;
  const coinsSvg = SLOTS.slice(0, n).map(([x, y], k) => coin(x, y, k)).join("");
  const kastle = lookId === "kastle"
    ? `<g fill="${L.lid}" stroke="${L.lidEdge}" stroke-width="2.5"><rect x="58" y="40" width="26" height="22" rx="3"/><rect x="137" y="40" width="26" height="22" rx="3"/><rect x="216" y="40" width="26" height="22" rx="3"/></g>` : "";
  const glow = L.glow ? `filter="url(#${id}n)"` : "";
  return `<svg viewBox="0 0 300 340" class="${size === "big" ? "bigjar" : "minijar"}" role="img" aria-label="${esc(label || `Jar with ${coins} of ${JAR_CAP} coins`)}">
  <defs>
    <radialGradient id="${id}c" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6b0"/><stop offset=".55" stop-color="#ffd21f"/><stop offset="1" stop-color="#e9a400"/></radialGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.glass}" stop-opacity=".28"/><stop offset="1" stop-color="${L.glass}" stop-opacity=".55"/></linearGradient>
    <filter id="${id}n" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="${id}k"><rect x="66" y="104" width="168" height="216" rx="30"/></clipPath>
  </defs>
  <ellipse cx="150" cy="330" rx="100" ry="8" fill="#000" opacity=".22"/>
  ${drop ? `<g class="dropcoin"><circle cx="150" cy="22" r="14" fill="url(#${id}c)" stroke="#c98a00" stroke-width="2"/><ellipse cx="145" cy="16" rx="5" ry="3.5" fill="#fff" opacity=".7"/></g>` : ""}
  <rect x="62" y="100" width="176" height="224" rx="34" fill="url(#${id}g)"/>
  <g clip-path="url(#${id}k)">${coinsSvg}</g>
  <rect x="62" y="100" width="176" height="224" rx="34" fill="none" stroke="${L.rim}" stroke-width="6" ${glow}/>
  <path d="M86 150 Q90 126 100 122 Q110 126 112 150" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="6" stroke-linecap="round"/>
  ${kastle}
  <rect x="48" y="58" width="204" height="46" rx="14" fill="${L.lid}" stroke="${L.lidEdge}" stroke-width="3"/>
  <rect x="48" y="58" width="204" height="24" rx="12" fill="${L.lidTop}"/>
  <rect x="124" y="66" width="52" height="12" rx="6" fill="#151a22"/>
</svg>`;
}

// ---------- data ----------
async function refreshMine() {
  if (!state.address) return;
  const [jar, wallet, lamports] = await Promise.all([
    fetchMyJar(state.address).catch(() => state.jar),
    fetchWalletCoins(state.address).catch(() => state.wallet),
    fetchSolLamports(state.address).catch(() => state.sol),
  ]);
  state.jar = jar; state.wallet = wallet; state.sol = lamports;
  state.oldMine = await loadOld(state.address).catch(() => []);
}

async function loadSeed() {
  try { const r = await fetch(new URL("./jars-seed.json", import.meta.url)); return r.ok ? r.json() : null; } catch { return null; }
}

let oldCache = null;
async function oldEscrows() {
  if (oldCache) return oldCache;
  const seed = await loadSeed();
  let list = [];
  try { list = await legacy.fetchCoinJarEscrows(); } catch {}
  const known = [...((seed && seed.escrows) || []).map((e) => e.address), ...oldKnownEscrows()];
  const have = new Set(list.map((e) => e.address));
  const missing = known.filter((a) => !have.has(a));
  if (missing.length) { try { list = list.concat(await legacy.fetchEscrowsByAddress(missing)); } catch {} }
  oldCache = list;
  return list;
}
async function loadOld(addr) {
  const list = await oldEscrows();
  return list.filter((e) => e.recipient === addr && legacy.remainingUnits(e) > 0);
}

async function refreshTown() {
  const today = todayIndex();
  let jars = [];
  let live = true;
  const seed = await loadSeed();
  try { jars = await fetchAllJars({ seedJars: (seed && seed.jars) || [], extraOwners: state.address ? [state.address] : [] }); } catch { live = false; if (state.jar) jars = [state.jar]; }
  let oldPlayers = [];
  try { oldPlayers = legacy.aggregatePlayers(await oldEscrows()); } catch {}
  const by = new Map();
  for (const j of jars) {
    const s = liveStreak(j, today);
    by.set(j.owner, { owner: j.owner, streak: s, best: j.bestStreak, dropped: j.lastDepositDay === today, look: levelFor(s).id, newJar: true });
  }
  for (const p of oldPlayers) {
    const cur = by.get(p.address);
    if (cur) { cur.streak = Math.max(cur.streak, p.streak); cur.best = Math.max(cur.best, p.best); cur.dropped ||= p.droppedToday; cur.oldJar = true; }
    else by.set(p.address, { owner: p.address, streak: p.streak, best: p.best, dropped: p.droppedToday, look: levelFor(p.streak).id, oldJar: true });
  }
  const players = [...by.values()];
  state.town = {
    live,
    newJars: jars.length,
    oldJars: oldPlayers.length,
    players: players.length,
    droppedToday: players.filter((p) => p.dropped).length,
    board: players.sort((a, b) => b.streak - a.streak || b.best - a.best).slice(0, 12),
  };
}

// ---------- views ----------
function nav() {
  const t = (id, label) => `<button data-tab="${id}" class="${state.tab === id ? "on" : ""}" aria-current="${state.tab === id ? "page" : "false"}">${label}</button>`;
  return `<nav class="bnav" aria-label="Coin Jar">${t("jar", "My Jar")}${t("town", "Town")}${t("coming", "What's Coming")}${t("how", "How")}</nav>`;
}
function head(sub) {
  return `<header class="head"><a class="back" href="../">← Arcade</a><div class="kicker">X-COMIX Arcade</div><h1>Coin Jar</h1>${sub ? `<p class="tag">${sub}</p>` : ""}</header>`;
}
function msgBox() { return state.msg ? `<div class="err" role="alert">${esc(state.msg)}</div>` : ""; }

function viewJar() {
  const today = todayIndex();
  if (!state.address) {
    const hasWallet = !!getProvider();
    const here = location.href.split("#")[0];
    const deep = "https://phantom.app/ul/browse/" + encodeURIComponent(here) + "?ref=" + encodeURIComponent("https://petecastic.github.io/xcomix-memory/");
    return `${head("A piggy bank for your $DKORN coins.")}
    <section class="card hero">${jarSvg(42, "glass", { label: "A Coin Jar", drop: true })}
      <div class="say"><img src="../arcade/dkorn-art/dkorn_face.jpg" alt="Dkorn" width="44" height="44"><p>“One drop a day keeps the streak alive.”</p></div>
      <ul class="bullets"><li>Drop <b>1 to 10</b> coins a day.</li><li>Keep a <b>daily streak</b> and watch your jar change.</li><li>Take <b>1 coin</b> back out a day.</li></ul>
      ${msgBox()}
      ${hasWallet ? `<button class="btn" data-act="connect">Start my jar</button>`
        : `<a class="btn" href="${esc(deep)}">Start my jar</a><p class="hint center">On a phone, this opens the game in your coin app so you can play.</p>`}
      <p class="hint center">You see every move before it happens.</p>
    </section>
    ${oldNote()}
    ${longLocksBox()}`;
  }
  const j = state.jar;
  if (!j) {
    return `${head()}
    <section class="card hero"><div class="ownerbar">${ownerTag(state.address)}</div>${nameEditor()}${jarSvg(0, "glass", { label: "Your empty jar" })}
      <h2 class="center">Open your jar</h2>
      <p class="center">Pick how many coins go in first. Your jar opens with your first drop.</p>
      <p class="center hint">Coins on hand: <b>${state.wallet.coins.toLocaleString()}</b></p>
      ${msgBox()}
      <button class="btn" data-act="start-open" ${state.wallet.coins < 1 ? "disabled" : ""}>Open my jar</button>
      ${state.wallet.coins < 1 ? `<p class="hint center">No coins on hand to drop yet.</p>` : ""}
      <button class="textlink" data-act="disconnect">Sign out</button>
    </section>${longLocksBox()}${oldBlock()}`;
  }
  const streak = liveStreak(j, today);
  const lvl = levelFor(streak);
  const dropped = j.lastDepositDay === today;
  const took = j.lastWithdrawDay === today;
  const room = JAR_CAP - j.coins;
  const canDrop = !dropped && room >= 1 && state.wallet.coins >= 1;
  const canTake = !took && j.coins >= 1;
  const canClose = j.coins === 0 && !dropped && !took;
  return `${head()}
  <section class="card hero">
    <div class="ownerbar">${ownerTag(state.address)}</div>
    ${nameEditor()}
    ${jarSvg(j.coins, lvl.id, { label: `Your ${lvl.name} jar with ${j.coins} of ${JAR_CAP} coins`, drop: !dropped })}
    <div class="count"><b>${j.coins}</b><span> / ${JAR_CAP} coins</span></div>
    <div class="chips"><span class="chip">🔥 ${streak}-day streak</span><span class="chip">Best ${j.bestStreak}</span><span class="chip">${esc(lvl.name)} jar</span></div>
    ${clockBox(j, today)}
    ${msgBox()}
    <button class="btn" data-act="start-drop" ${canDrop ? "" : "disabled"}>${dropped ? "Dropped today ✓" : room < 1 ? "Jar is full" : "Drop coins"}</button>
    <button class="btn secondary" data-act="start-take" ${canTake ? "" : "disabled"}>${took ? "Took a coin today ✓" : "Take out 1 coin"}</button>
    ${j.coins === 0 ? `<button class="btn ghost" data-act="start-close" ${canClose ? "" : "disabled"}>Close my jar</button>` : ""}
    <p class="hint center">Coins on hand: ${state.wallet.coins.toLocaleString()}</p>
    ${detailsBox()}
    <button class="textlink" data-act="disconnect">Sign out</button>
  </section>
  ${longLocksBox()}
  <section class="card levels"><h2>Your jar grows with your streak</h2>
    <div class="lvlrow">${LEVELS.map((l) => `<div class="lvl ${l.id === lvl.id ? "on" : ""}">${jarSvg(Math.min(100, 20 + l.days), l.id, { size: "mini", label: l.name + " jar" })}<span>${esc(l.name)}</span><small>${l.days ? l.days + "-day streak" : "Start"}</small></div>`).join("")}</div>
    <p class="hint">Preview of the coming jar levels. Miss a day and the streak cools off; your coins stay put.</p>
  </section>${oldBlock()}`;
}

function detailsBox() {
  if (!state.address) return "";
  const jar = state.jar ? state.jar.address : null;
  return `<details class="details"><summary>Details</summary>
    <p class="hint">Signed in as <code>${esc(short(state.address))}</code>${jar ? ` · Jar <a href="${SOLSCAN}account/${esc(jar)}" target="_blank" rel="noopener"><code>${esc(short(jar))}</code></a>` : ""}</p>
    <p class="hint">Coins are $DKORN on Solana. Every move is shown with its exact cost before it happens.</p></details>`;
}

function oldNote() {
  return `<p class="oldnote">Played before today? Older jars keep working and can be claimed later. <a href="#how">How old jars work</a></p>`;
}
function oldBlock() {
  if (!state.oldMine.length) return "";
  const remaining = state.oldMine.reduce((n, e) => n + legacy.remainingUnits(e), 0) / 1e6;
  const ready = state.oldMine.some((e) => legacy.claimableUnits(e) >= 1_000_000);
  return `<section class="card old"><h2>Your older jar</h2>
    <p>Your first-version jar still holds <b>${Math.floor(remaining)}</b> coin${remaining === 1 ? "" : "s"}. It keeps working, and you can take coins back out from it any time one is ready.</p>
    <button class="btn secondary" data-act="start-old" ${ready ? "" : "disabled"}>${ready ? "Take 1 coin from my older jar" : "Nothing ready to take yet"}</button>
    <p class="hint">New drops go into your new jar above.</p></section>`;
}

function viewPick() {
  const j = state.jar;
  const room = j ? JAR_CAP - j.coins : JAR_CAP;
  const max = Math.max(1, Math.min(DAILY_MAX, room, state.wallet.coins));
  state.amount = Math.min(Math.max(1, state.amount), max);
  return `${head()}
  <section class="card">
    <h2 class="center">${state.action === "open" ? "Your first drop" : "Today's drop"}</h2>
    <div class="stepper"><button class="btn icon" data-act="dec" aria-label="One less">−</button><div class="amt" aria-live="polite">${state.amount}</div><button class="btn icon" data-act="inc" aria-label="One more">+</button></div>
    <div class="quick">${[1, 5, 10].filter((n) => n <= max).map((n) => `<button class="pill ${state.amount === n ? "on" : ""}" data-act="set" data-n="${n}">${n}</button>`).join("")}</div>
    <p class="center hint">1 to ${max} today · Room in jar: ${room}</p>
    <button class="btn" data-act="review">Review</button>
    <button class="textlink" data-act="cancel">Back</button>
  </section>`;
}

function confirmFacts() {
  return `<ul class="facts">
    <li>Your $DKORN coins move from your wallet into <b>your own jar on Solana</b>. The jar is public, so anyone can see it.</li>
    <li>A jar holds <b>up to ${JAR_CAP} coins</b>. You can drop 1 to ${DAILY_MAX} coins once per UTC day.</li>
    <li>You can take out <b>1 coin per UTC day</b>, so a full jar takes <b>${JAR_CAP} days</b> to empty.</li>
    <li><b>No emergency exit.</b> There is no button that empties a jar faster.</li>
    <li><b>No admin and no game fees.</b> The only cost is Solana's network fee${state.action === "open" ? " plus the refundable jar deposit" : ""}. The game program can be updated by X-COMIX, which is how jar levels will be added.</li>
    <li>This is a game. No rewards, and nothing here is a reason to buy or sell $DKORN.</li></ul>`;
}

function goLabel() {
  return { open: `Open my jar + drop ${state.amount}`, drop: `Drop ${state.amount}`, take: "Take out 1", close: "Close my jar", "old-take": "Take out 1" }[state.action] || "OK";
}
function viewConfirm() {
  const q = state.quote;
  const titles = { open: `Open your jar and drop ${state.amount}`, drop: `Drop ${state.amount} coin${state.amount === 1 ? "" : "s"}`, take: "Take out 1 coin", close: "Close your jar", "old-take": "Take 1 coin from your older jar" };
  let cost = `<p class="center">Checking the exact cost…</p>`;
  if (q && q.error) cost = `<div class="err" role="alert">${esc(q.error)}</div>`;
  else if (q) {
    const rows = [];
    if (q.rent) rows.push(`<tr><td>Jar deposit (refundable when you close an empty jar)</td><td>${sol(q.rent)}</td></tr>`);
    if (q.ataRent) rows.push(`<tr><td>Coin account in your wallet (opened once)</td><td>${sol(q.ataRent)}</td></tr>`);
    rows.push(`<tr><td>Solana network fee</td><td>${sol(q.fee)}</td></tr>`);
    cost = `<table class="cost"><caption>Exact cost</caption><tbody>${rows.join("")}<tr class="total"><td>Total SOL</td><td>${sol(q.total)}</td></tr></tbody></table>
      ${state.action === "close" ? `<p class="hint">Closing returns the jar deposit to your wallet. You can open a new jar later.</p>` : ""}
      ${q.sim ? `<p class="ok">✓ Test run passed. Nothing has moved yet.</p>` : ""}`;
  }
  const facts = state.action === "open" || state.action === "drop" ? confirmFacts()
    : state.action === "take" ? `<ul class="facts"><li>1 coin goes from your jar back to your wallet. You can do this once per UTC day.</li></ul>`
    : state.action === "close" ? `<ul class="facts"><li>Your empty jar closes and its deposit comes back to your wallet. Your streak starts over if you open a new jar.</li></ul>`
    : `<ul class="facts"><li>1 coin comes back from your older jar to your wallet.</li></ul>`;
  return `${head()}
  <section class="card confirm"><h2>${esc(titles[state.action])}</h2>${cost}<h3>Before you OK this</h3>${facts}
    <button class="btn" data-act="send" ${q && !q.error && !state.busy ? "" : "disabled"}>${state.busy ? "Check your coin app…" : esc(goLabel())}</button>
    <button class="textlink" data-act="cancel">Not now</button></section>`;
}

function viewDone() {
  const j = state.jar;
  const lines = {
    open: `Your jar is open with <b>${state.amount}</b> coin${state.amount === 1 ? "" : "s"} inside. Day 1 of your streak!`,
    drop: `<b>${state.amount}</b> in. Streak: <b>${j ? liveStreak(j) : 1}</b> day${j && liveStreak(j) === 1 ? "" : "s"}.`,
    take: `1 coin is back on hand.`,
    close: `Your jar is closed and its deposit is back with you.`,
    "old-take": `1 coin from your older jar is back on hand.`,
  };
  return `${head()}
  <section class="card hero pop">${jarSvg(j ? j.coins : 0, levelFor(j ? liveStreak(j) : 0).id)}
    <h2 class="center">${state.action === "close" ? "All set" : "Nice!"}</h2><p class="center">${lines[state.action] || "Done."}</p>
    ${state.sig ? `<p class="center"><a href="${SOLSCAN}tx/${esc(state.sig)}" target="_blank" rel="noopener">See it on Solscan</a></p>` : ""}
    ${state.action === "drop" || state.action === "open" ? `<p class="center hint">Come back after midnight UTC (${esc(localReset())} your time) for your next drop.</p>` : ""}
    <button class="btn" data-act="cancel">Back to my jar</button></section>`;
}

function viewTown() {
  const t = state.town;
  if (!t) return `${head("Who's playing")}<section class="card"><p class="center">Counting jars…</p></section>`;
  const looks = (id) => (LEVELS.find((l) => l.id === id) || LEVELS[0]).name;
  return `${head("Who's playing")}
  <section class="card stats">
    <div class="stat"><b>${t.players}</b><span>players with a jar</span></div>
    <div class="stat"><b>${t.droppedToday}</b><span>dropped today</span></div>
  </section>
  <p class="hint center">Counts both new jars and older jars. ${t.live ? "" : "Live count is busy right now; showing what we could read."}</p>
  <section class="card"><h2>Streak board</h2>
    ${t.board.length ? `<ol class="board">${t.board.map((p) => `<li class="${p.owner === state.address ? "you" : ""}">${jarSvg(40, p.look, { size: "mini", label: looks(p.look) + " jar" })}<span class="who">${ownerTag(p.owner, { you: p.owner === state.address })}</span><span class="st">🔥 ${p.streak}</span></li>`).join("")}</ol>`
      : `<p>No streaks yet. Be the first!</p>`}
    <p class="hint">Streaks and jar looks only. Never how many coins anyone has.</p></section>`;
}

function viewComing() {
  return `${head("What's coming")}
  <section class="card plan"><p class="lead">Here's where the Coin Jar is headed. Everything below is <b>coming soon</b>, and we'll build it in steps. No dates yet.</p>
  <ol class="roadmap">
    <li><span class="badge">Coming soon</span><h3>🔥 Daily streaks</h3><div class="say small"><img src="../arcade/art/bear_face.jpg" alt="Bear" width="36" height="36"><p>“Bear cheers every drop.”</p></div><p>Drop on back-to-back days to build your streak. Bear or Dkorn reacts to every drop. Miss a day and the streak cools off, but your coins stay put.</p></li>
    <li><span class="badge">Coming soon</span><h3>🫙 Jar levels</h3><p>Your jar grows with your streak: <b>Glass → Copper → Neon → Kastle Vault</b>. Same coins, better jar.</p></li>
    <li><span class="badge">Coming soon</span><h3>📰 A daily comic panel</h3><p>Each day you drop unlocks that day's panel of a running X-COMIX strip. Come back tomorrow to see what happens next.</p></li>
    <li><span class="badge">Coming soon</span><h3>🏪 The Jar Shelf at the Neon Corner Deli</h3><p>A public shelf of everyone's jars showing streaks and jar looks. Never how many coins are inside.</p></li>
    <li><span class="badge">Coming soon</span><h3>📚 The group comic</h3><p>When enough jars get a drop in a week, a group comic unlocks for everybody. It counts <b>how many people drop, not how much</b>. It starts weekly and moves to monthly as the town grows.</p>
      <div class="tiers"><div><b>Tier 1</b><span>Small crowd goal</span></div><div><b>Tier 2</b><span>Bigger goal, bigger comic</span></div><div><b>Tier 3</b><span>Town-wide special</span></div></div>
      <p class="hint">Goals scale up as more players join, and we'll run them in seasons.</p></li>
    <li><span class="badge">Coming soon</span><h3>🃏 The card swap counter</h3><p>Trade X-COMIX cards with other players, card for card, right here in the arcade. $DKORN coins work like arcade tokens at the counter. You always see exactly which card you give and which card you get.</p><p class="hint">No mystery packs: every swap shows both cards up front.</p></li>
    <li><span class="badge">Coming soon</span><h3>🎭 Crowd-panel cameos</h3><p>Jars that helped unlock a group comic can show up in the crowd panel, drawn as your jar art. Never your face.</p></li>
  </ol>
  <p class="hint">All of this is free to play. No rewards, and nothing here is a reason to buy or sell $DKORN.</p></section>`;
}

function viewHow() {
  return `${head("How it works")}
  <section class="card how"><ol class="steps">
    <li><b>Start your jar.</b> Tap Start my jar and pick 1 to ${DAILY_MAX} coins. Your jar opens with your first drop.</li>
    <li><b>Drop once a day.</b> One drop per day, 1 to ${DAILY_MAX} coins. The day flips at midnight UTC (${esc(localReset())} your time).</li>
    <li><b>Take out 1 a day.</b> Any day, you can take 1 coin back out.</li>
    <li><b>Fill it up.</b> A jar holds up to ${JAR_CAP} coins.</li>
    <li><b>Close it when it's empty</b> to get the jar deposit back.</li></ol>
    <p>Every move shows its exact cost and the full rules on the confirm screen first.</p></section>
  <section class="card" id="old"><h2>Older jars</h2><p>Jars made before 30 Nov 2026 used an earlier version. They keep working: sign in the same way and an "older jar" card shows up on My Jar so you can take coins back out when they're ready. They count on the Town board too. New drops go into the new jar.</p></section>
  <section class="card"><h2>Safety</h2><p>This page never asks for a seed phrase or private key. Every move shows its exact cost first, and nothing happens until you OK it. If something looks off, just cancel.</p>
  <details class="details"><summary>Details</summary><p class="hint">Coins are $DKORN on Solana. Game program: <code>4wDq…yJrc</code> <a href="${SOLSCAN}account/4wDqS3v2vKQQS1sa9m4MkRFfMbLEjo6oeRstSGtXyJrc" target="_blank" rel="noopener">view on Solscan</a></p></details></section>`;
}

function render() {
  const app = $("app");
  if (!app) return;
  let html;
  if (state.tab === "jar" && state.step === "pick") html = viewPick();
  else if (state.tab === "jar" && (state.step === "confirm" || state.step === "sending")) html = viewConfirm();
  else if (state.tab === "jar" && state.step === "done") html = viewDone();
  else if (state.tab === "town") html = viewTown();
  else if (state.tab === "coming") html = viewComing();
  else if (state.tab === "how") html = viewHow();
  else html = viewJar();
  app.innerHTML = html + `<p class="footcopy">X-COMIX Arcade · Fan game · Free to play</p>` + nav();
}

// ---------- actions ----------
const FRIENDLY = {
  AlreadyDepositedToday: "You already dropped today. Come back after midnight UTC.",
  AlreadyWithdrewToday: "You already took a coin out today. Try again after midnight UTC.",
  JarCapReached: `That would go over ${JAR_CAP} coins. Try a smaller drop.`,
  JarEmpty: "Your jar is empty.",
  JarNotEmpty: "Your jar needs to be empty before it can close.",
  CloseTooSoon: "Your jar had a drop or take-out today. You can close it after midnight UTC.",
  DropOutOfRange: `Drops are 1 to ${DAILY_MAX} coins.`,
};
function explain(err, logs) {
  const name = errorName(err);
  if (name && FRIENDLY[name]) return FRIENDLY[name];
  const l = (logs || []).join(" ");
  if (/insufficient lamports|InsufficientFunds|0x1\b/.test(l) || JSON.stringify(err).includes("InsufficientFunds")) return "Not enough SOL in this wallet to cover the cost.";
  if (/AccountNotInitialized|insufficient funds/i.test(l)) return "Not enough $DKORN coins in this wallet for that drop.";
  return "The test run didn't pass, so nothing was sent. Please try again in a minute.";
}

async function quoteFor() {
  state.quote = null; state.msg = ""; render();
  try {
    let tx, cost, sim;
    if (state.action === "old-take") {
      const e = state.oldMine.filter((x) => legacy.claimableUnits(x) >= 1_000_000).sort((a, b) => a.vestingStartTime - b.vestingStartTime)[0];
      if (!e) throw Object.assign(new Error(), { friendly: "Nothing is ready to take from your older jar yet." });
      const plan = legacy.buildClaimPlan({ owner: state.address, escrow: e, maxCoins: 1 });
      ({ tx } = await legacy.compileAndPartialSign({ payer: state.address, ixs: plan.ixs }));
      sim = await simulate(tx);
      cost = await exactCost("old-take", tx);
      cost.fee = Math.max(cost.fee, 5000);
    } else {
      ({ tx } = await compile(state.address, buildIxs(state.action, state.address, state.amount)));
      sim = await simulate(tx);
      cost = await exactCost(state.action, tx);
    }
    if (!sim || sim.err) throw Object.assign(new Error(), { friendly: explain(sim?.err, sim?.logs) });
    if (state.action === "close") cost.total = cost.fee; // deposit comes back, not paid
    if (state.sol < cost.total) throw Object.assign(new Error(), { friendly: "Not enough SOL in this wallet to cover the cost." });
    state.quote = { ...cost, sim: true };
  } catch (e) {
    if (!e.friendly) console.warn("quote failed", e);
    state.quote = { error: e.friendly || "Couldn't reach the network to check the cost. Please try again." };
  }
  render();
}

async function send() {
  if (state.busy) return;
  state.busy = true; state.msg = ""; render();
  try {
    let tx;
    // Rebuild fresh right before signing so the blockhash is current.
    if (state.action === "old-take") {
      const e = state.oldMine.filter((x) => legacy.claimableUnits(x) >= 1_000_000).sort((a, b) => a.vestingStartTime - b.vestingStartTime)[0];
      ({ tx } = await legacy.compileAndPartialSign({ payer: state.address, ixs: legacy.buildClaimPlan({ owner: state.address, escrow: e, maxCoins: 1 }).ixs }));
    } else {
      ({ tx } = await compile(state.address, buildIxs(state.action, state.address, state.amount)));
    }
    const sig = await signAndSend(tx, { sendRaw: (signed) => sendSigned(signed) });
    state.sig = sig;
    await waitFor(sig);
    oldCache = null;
    await refreshMine();
    state.step = "done";
  } catch (e) {
    state.msg = e?.code === "CANCELLED" ? "Cancelled. Nothing moved." : "That didn't go through, and nothing moved. Please try again.";
    state.step = null;
  }
  state.busy = false;
  render();
  refreshTown().then(render).catch(() => {});
}

async function connect() {
  state.msg = "";
  try {
    state.address = await walletConnect();
    state.busy = true; render();
    await refreshMine();
  } catch (e) {
    state.msg = e?.code === "NO_PROVIDER" ? "Open this page in your coin app to play." : "Sign-in was cancelled.";
  }
  state.busy = false;
  render();
}

function onClick(ev) {
  const b = ev.target.closest("[data-act],[data-tab]");
  if (!b) return;
  const tab = b.getAttribute("data-tab");
  if (tab) { state.tab = tab; state.step = null; state.msg = ""; history.replaceState(null, "", tab === "jar" ? location.pathname : "#" + tab); render(); window.scrollTo(0, 0); if (tab === "town") refreshTown().then(render); return; }
  const act = b.getAttribute("data-act");
  if (act === "connect") connect();
  if (act === "name-edit") { state.editingName = true; state.nameMsg = ""; render(); document.getElementById("nick")?.focus(); }
  if (act === "name-cancel") { state.editingName = false; state.nameMsg = ""; render(); }
  if (act === "name-save") saveNick(false);
  if (act === "name-clear") saveNick(true);
  if (act === "disconnect") { walletDisconnect(); Object.assign(state, { address: null, jar: null, oldMine: [], step: null }); render(); }
  if (act === "start-open") { state.action = "open"; state.step = "pick"; state.amount = Math.min(10, state.wallet.coins); render(); }
  if (act === "start-drop") { state.action = "drop"; state.step = "pick"; render(); }
  if (act === "start-take") { state.action = "take"; state.step = "confirm"; render(); quoteFor(); }
  if (act === "start-close") { state.action = "close"; state.step = "confirm"; render(); quoteFor(); }
  if (act === "start-old") { state.action = "old-take"; state.step = "confirm"; render(); quoteFor(); }
  if (act === "inc") { state.amount += 1; render(); }
  if (act === "dec") { state.amount -= 1; render(); }
  if (act === "set") { state.amount = Number(b.getAttribute("data-n")); render(); }
  if (act === "review") { state.step = "confirm"; render(); quoteFor(); }
  if (act === "send") send();
  if (act === "cancel") { state.step = null; state.quote = null; state.msg = ""; render(); window.scrollTo(0, 0); }
}

function boot() {
  $("app")?.addEventListener("click", onClick);
  let tickDay = todayIndex();
  setInterval(() => {
    const left = secondsUntilUtcReset();
    const text = fmtLeft(left);
    for (const kind of ["drop", "take"]) {
      const el = $("cd-" + kind);
      if (el) el.textContent = text;
    }
    const locks = state.longLocks && state.longLocks.ok && state.longLocks.list || [];
    locks.forEach((e, i) => {
      const el = $("cd-long-" + i);
      if (el) el.textContent = fmtYearsDays(legacy.finalUnlockTime(e));
    });
    const d = todayIndex();
    if (d !== tickDay) { tickDay = d; render(); }
  }, 1000);
  const h = (location.hash || "").replace("#", "");
  if (["town", "coming", "how"].includes(h)) state.tab = h;
  if (h === "what" || h === "plan") state.tab = "coming";
  if (h === "board") state.tab = "town";
  if (h === "locks") state.tab = "jar";
  render();
  refreshTown().then(() => { if (state.tab === "town") render(); }).catch(() => {});
  refreshLongLocks().then(() => { render(); if ((location.hash || "").replace("#", "") === "locks") $("long-locks")?.scrollIntoView({ block: "start" }); }).catch(() => {});
  window.addEventListener("hashchange", () => {
    const x = (location.hash || "").replace("#", "");
    const t = x === "what" || x === "plan" ? "coming" : x === "board" ? "town" : x === "locks" ? "jar" : ["town", "coming", "how"].includes(x) ? x : "jar";
    if (t !== state.tab) { state.tab = t; state.step = null; render(); window.scrollTo(0, 0); if (t === "town") refreshTown().then(render); }
    if (x === "locks") $("long-locks")?.scrollIntoView({ block: "start" });
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
