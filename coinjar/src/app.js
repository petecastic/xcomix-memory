import {
  DAILY_CAP, JAR_CAP, RENT_SOL_ABOUT, TOWN_FILL, LOOKS, DISCLOSURE, STORAGE_KEY, MINT,
} from "./config.js";
import { checkName, shortCode, NAME_FAIL_COPY } from "./names.js";
import { connect as walletConnect, currentAddress, signAndSend, getProvider } from "./wallet.js";
import {
  fetchCoinJarEscrows, fetchTokenBalance, fetchEscrowsByAddress, aggregatePlayers, dayIndex, nowSec,
  secondsUntilUtcReset, fmtCountdown, unitsToCoins, claimableUnits, remainingUnits,
  buildDropPlan, buildClaimPlan, compileAndPartialSign, sendSigned,
  isCoinJarEscrow,
} from "./lock.js";

const $ = (id) => document.getElementById(id);
const views = {};
let state = {
  view: "welcome",
  address: null,
  name: null,
  players: [],
  me: null,
  coins: 0n,
  dropAmt: 1,
  lastError: "",
  lastUpdated: 0,
  stale: false,
  boardTab: "streak",
  loading: false,
  pendingSticker: null,
  celebrate: null,
  lookJustUnlocked: null,
};

function store() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}
function saveStore(next) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}
function slot() {
  const s = store();
  const id = state.address || "_guest";
  if (!s[id]) s[id] = {};
  return { all: s, me: s[id], id };
}
function saveMe(patch) {
  const { all, me, id } = slot();
  all[id] = { ...me, ...patch };
  saveStore(all);
}

function namesMap() {
  const s = store();
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (k.startsWith("_")) continue;
    if (v && v.name) out[k] = v.name;
  }
  // cached public names
  for (const [k, v] of Object.entries(s._names || {})) if (v) out[k] = v;
  return out;
}

const REPORT_MAIL = "petecastic@mail.grokbot.com";
const REPORT_SUBJECT = "Coin Jar name report";

function displayName(p) {
  if (p?.name) return p.name;
  if (p?.address && p.address === state.address && state.name) return state.name;
  return shortCode(p?.address || "");
}

function reportMailto(p) {
  const code = shortCode(p?.address || "");
  const chosen = (p?.name || (p?.address && p.address === state.address && state.name) || "").trim();
  const body = "Short code: " + code + "\nName: " + (chosen || "(none)");
  return "mailto:" + REPORT_MAIL
    + "?subject=" + encodeURIComponent(REPORT_SUBJECT)
    + "&body=" + encodeURIComponent(body);
}

function reportLink(p) {
  return '<a class="report" href="' + escapeAttr(reportMailto(p)) + '">Report this name</a>';
}

function today() { return dayIndex(nowSec()); }

function loadSeedPlayers(seed, live) {
  if (live && live.length) return live;
  return (seed && seed.escrows) || [];
}

async function loadSeed() {
  try {
    const r = await fetch(new URL("./jars-seed.json", import.meta.url));
    if (!r.ok) return null;
    return r.json();
  } catch { return null; }
}

async function refresh({ quiet = false } = {}) {
  if (!quiet) state.loading = true;
  if (!quiet) render();
  try {
    const seed = await loadSeed();
    const { all, me } = slot();
    const known = [
      ...((seed && seed.escrows) || []).map((e) => e.address),
      ...((me && me.knownEscrows) || []),
      ...(((all._cache && all._cache.escrows) || []).map((e) => e.address || e)),
    ];
    let escrows;
    try {
      escrows = await fetchCoinJarEscrows();
      state.stale = false;
      state.lastUpdated = Date.now();
    } catch {
      escrows = null;
    }
    if (!escrows || !escrows.length) {
      try {
        const fromKnown = await fetchEscrowsByAddress(known);
        if (fromKnown.length) {
          escrows = fromKnown;
          state.stale = false;
          state.lastUpdated = Date.now();
        }
      } catch { /* fall through */ }
    }
    if (!escrows || !escrows.length) {
      const cached = store()._cache;
      if (cached?.escrows) {
        escrows = cached.escrows;
        state.stale = true;
        state.lastUpdated = cached.at || 0;
      } else {
        escrows = loadSeedPlayers(seed, []);
        state.stale = true;
        state.lastUpdated = seed?.updated ? Date.parse(seed.updated) : 0;
      }
    } else {
      all._cache = { at: state.lastUpdated, escrows };
      saveStore(all);
    }
    const players = aggregatePlayers(escrows, { names: namesMap() });
    state.players = players;
    if (state.address) {
      state.me = players.find((p) => p.address === state.address) || null;
      try { state.coins = await fetchTokenBalance(state.address); }
      catch { /* keep last */ }
      const { me } = slot();
      if (me.name && !state.name) state.name = me.name;
      if (state.me && state.name) state.me.name = state.name;
    }
  } catch (e) {
    state.lastError = "reach";
  } finally {
    state.loading = false;
    render();
  }
}

function town() {
  const total = state.players.reduce((n, p) => n + p.depositedCoins, 0);
  const fills = Math.floor(total / TOWN_FILL);
  const into = total % TOWN_FILL;
  const unlocked = Math.min(LOOKS.length, 1 + fills);
  const nowPlaying = LOOKS[Math.max(0, unlocked - 1)];
  const next = LOOKS[unlocked] || null;
  return { total, fills, into, unlocked, nowPlaying, next, remain: next ? TOWN_FILL - into : 0 };
}

function roomLeft() {
  const inJar = state.me ? state.me.inJar : 0;
  return Math.max(0, JAR_CAP - inJar);
}

function walletCoins() {
  return unitsToCoins(state.coins);
}

function maxDrop() {
  if (state.me?.droppedToday) return 0;
  return Math.max(0, Math.min(DAILY_CAP, roomLeft(), walletCoins()));
}

function canTakeOut() {
  const me = state.me;
  if (!me || me.inJar <= 0 || me.claimableCoins < 1) return false;
  const { me: saved } = slot();
  if (saved.lastWithdrawDay === today()) return false;
  return true;
}

function alreadyTookToday() {
  return slot().me.lastWithdrawDay === today();
}

function liveStreak() {
  return state.me ? state.me.streak : 0;
}

function tierFor(days) {
  if (days >= 100) return "Golden Snout";
  if (days >= 30) return "Vault Hog";
  if (days >= 7) return "Coin Keeper";
  if (days >= 1) return "Penny Pig";
  return null;
}

function bestBadge(best) {
  if (best >= 100) return "Best 100+";
  if (best >= 30) return "Best 30+";
  if (best >= 7) return "Best 7+";
  if (best >= 1) return "Best " + best;
  return null;
}

function stickersFromMe() {
  const me = state.me;
  const out = [];
  if (!me) return out;
  if (me.depositedCoins >= 1 || (me.escrows && me.escrows.length)) out.push("First Drop");
  if (me.best >= 2) out.push("Back to Back");
  if (me.best >= 7) out.push("7-Day Streak");
  if (me.best >= 30) out.push("30-Day Streak");
  if (me.best >= 100) out.push("100-Day Streak");
  if (me.inJar >= JAR_CAP) out.push("Full Jar");
  if (me.claimed || slot().me.tookOnce) out.push("Steady Hand");
  return out;
}

function show(view) {
  state.view = view;
  state.lastError = "";
  window.scrollTo(0, 0);
  render();
}

function footerFor(view) {
  if (view === "confirm" || view === "confirm-take" || view === "what") {
    return "Coin Jar is opt-in. No rewards.";
  }
  return "Coin Jar is opt-in. Badges only, no rewards.";
}

function nav(active) {
  const items = [
    ["my", "My jar"],
    ["town", "Town jar"],
    ["board", "Board"],
    ["what", "?"],
  ];
  return `<nav class="bnav" aria-label="Coin Jar">
    ${items.map(([id, label]) =>
      `<button type="button" data-go="${id}" class="${active === id ? "on" : ""}"${id === "what" ? ' aria-label="What is this?"' : ""}>${label}</button>`
    ).join("")}
  </nav>`;
}

function linkWhat() {
  return `<button type="button" class="textlink" data-go="what">What is this?</button>`;
}

function btn(label, opts = {}) {
  const { kind = "primary", go, act, disabled, attrs = "" } = opts;
  const d = disabled ? " disabled" : "";
  const data = go ? ` data-go="${go}"` : act ? ` data-act="${act}"` : "";
  return `<button type="button" class="btn ${kind}"${data}${d} ${attrs}>${label}</button>`;
}

function errBox() {
  if (state.lastError === "reach") {
    return `<p class="err" role="alert">Couldn’t reach the jar just now. Try again in a moment.</p>`;
  }
  if (state.lastError === "start-fail") {
    return `<p class="err" role="alert">Couldn't start your jar just now. Try again.</p>`;
  }
  if (state.lastError === "start-cancel") {
    return `<p class="note" role="status">Nothing started.</p>`;
  }
  if (state.lastError === "moved-cancel") {
    return `<p class="note" role="status">Nothing moved.</p>`;
  }
  if (state.lastError === "drop-fail") {
    return `<p class="err" role="alert">That drop didn’t work. Nothing moved. Your jar didn’t change.</p>`;
  }
  if (state.lastError === "take-fail") {
    return `<p class="err" role="alert">That take-out didn’t work. Nothing moved. Your jar didn’t change.</p>`;
  }
  if (state.lastError === "name") {
    return `<p class="err" role="alert">${NAME_FAIL_COPY}</p>`;
  }
  return "";
}

function staleNote() {
  if (!state.stale) return "";
  const ago = state.lastUpdated ? "Last updated a few minutes ago." : "Last updated a few minutes ago.";
  return `<p class="note">${ago}</p>`;
}

function header(kicker, title) {
  return `<header class="head">
    <a class="back" href="../">← Arcade</a>
    <div class="kicker">${kicker}</div>
    <h1>${title}</h1>
  </header>`;
}

function viewWelcome() {
  return `${header("X-COMIX Arcade", "Coin Jar")}
    <p class="lead">A piggy bank for your coins.</p>
    <p>Drop in 1 to 10 coins a day. Keep your streak going. The town jar adds up everyone's jars. When it fills, a new look unlocks for everyone. Badges are for fun. No rewards.</p>
    ${errBox()}
    ${btn("Start my jar", { act: "start" })}
    <p class="links">
      <button type="button" class="textlink" data-go="town">Peek at the town jar</button>
      ${linkWhat()}
    </p>
    <p class="footcopy">${footerFor("welcome")}</p>`;
}

function viewHow() {
  return `${header("X-COMIX Arcade", "How your jar works")}
    <ul class="rules">
      <li>You choose to start a jar. You can stop anytime.</li>
      <li>One drop a day, of 1 to 10 coins, in one go.</li>
      <li>A new day starts at midnight UTC.</li>
      <li>You can take out 1 coin a day.</li>
      <li>A jar holds up to 100 coins. The boards count up to that cap.</li>
      <li>The town jar adds up everyone's jars. No coins move into a shared pot.</li>
      <li>When that meter fills, a new look unlocks for everyone. Streaks and looks are for fun. No rewards.</li>
    </ul>
    ${btn("Got it", { act: "gotit" })}
    <p class="links">${linkWhat()}</p>
    <p class="footcopy">${footerFor("how")}</p>`;
}

function viewReady() {
  return `${header("X-COMIX Arcade", "Ready when you are")}
    <p>Your jar starts empty. Nothing moves until you drop coins, and we’ll show you exactly what that means before it happens.</p>
    ${btn("Name my jar", { go: "name" })}
    ${btn("Not now", { kind: "secondary", go: "my" })}
    <p class="footcopy">${footerFor("ready")}</p>`;
}

function nameForm({ change = false } = {}) {
  const current = state._nameDraft ?? (change ? (state.name || "") : "");
  const n = current.length;
  return `<div class="nameform">
    <label class="sr" for="jarName">Jar name</label>
    <input id="jarName" type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Night Shift" value="${escapeAttr(current)}">
    <div class="counter" id="nameCount">${n} / 16</div>
    <p class="hint">3 to 16 letters. No slurs, no hate, no real people's names, no brand names, no web addresses, and no tickers.</p>
    ${errBox()}
    ${btn("Save name", { act: change ? "rename-save" : "name-save" })}
    ${change
      ? btn("Not now", { kind: "secondary", go: "my" })
      : `<p class="links"><button type="button" class="textlink" data-act="name-skip">Skip for now</button></p>`}
  </div>`;
}

function viewName() {
  return `${header("Coin Jar", "Name your jar")}
    <p class="lead">3 to 16 letters. This is what the board will show.</p>
    ${nameForm({ change: false })}
    <p class="footcopy">${footerFor("name")}</p>`;
}

function viewRename() {
  return `${header("Coin Jar", "Name your jar")}
    <p class="lead">3 to 16 letters. This is what the board will show.</p>
    ${nameForm({ change: true })}
    <p class="footcopy">${footerFor("name")}</p>`;
}

function jarSvg(fill, lookName) {
  const t = Math.max(0, Math.min(1, fill / JAR_CAP));
  const y = 286 - Math.round(t * 200);
  const lid = lookName === "Night Glow" ? "#7ad0ff" : lookName === "Spark Rim" ? "#ffe566" : lookName === "Full House" ? "#c9f36a" : "#ffd21f";
  return `<svg viewBox="0 0 300 320" class="bigjar" role="img" aria-hidden="true">
    <defs>
      <linearGradient id="coinG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff38a"/><stop offset=".5" stop-color="#ffcc00"/><stop offset="1" stop-color="#e08a00"/></linearGradient>
      <linearGradient id="glassG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bfe9ff" stop-opacity=".55"/><stop offset=".25" stop-color="#ffffff" stop-opacity=".15"/><stop offset=".8" stop-color="#bfe9ff" stop-opacity=".1"/><stop offset="1" stop-color="#7fd8ff" stop-opacity=".5"/></linearGradient>
      <clipPath id="glassClip"><path d="M70 76 H230 Q246 76 246 96 V266 Q246 290 222 290 H78 Q54 290 54 266 V96 Q54 76 70 76 Z"/></clipPath>
    </defs>
    <g clip-path="url(#glassClip)">
      <rect x="40" y="${y}" width="220" height="${296 - y}" fill="url(#coinG)"/>
    </g>
    <path d="M70 76 H230 Q246 76 246 96 V266 Q246 290 222 290 H78 Q54 290 54 266 V96 Q54 76 70 76 Z" fill="url(#glassG)" stroke="#9fe3ff" stroke-width="4"/>
    <path d="M74 100 Q70 180 78 262" stroke="#fff" stroke-opacity=".7" stroke-width="7" fill="none" stroke-linecap="round"/>
    <rect x="62" y="46" width="176" height="34" rx="12" fill="${lid}" stroke="#a37a00" stroke-width="3"/>
    <rect x="62" y="46" width="176" height="12" rx="6" fill="#fff" opacity=".35"/>
    <rect x="128" y="54" width="44" height="8" rx="4" fill="#1b1b1b"/>
  </svg>`;
}

function viewMy() {
  const me = state.me;
  const inJar = me ? me.inJar : 0;
  const t = town();
  const look = t.nowPlaying?.name || "Clear Glass";
  const name = state.name || (state.address ? shortCode(state.address) : "My jar");
  const streak = liveStreak();
  const tier = tierFor(streak);
  const best = me ? bestBadge(me.best) : null;
  const dropped = me?.droppedToday;
  const full = inJar >= JAR_CAP;
  const noCoins = walletCoins() < 1;
  const left = secondsUntilUtcReset();
  const clockLabel = dropped ? "Next drop in" : "This day ends in";
  let sub = "Keep going. The jar glows when it’s full.";
  if (inJar === 0) sub = "Your jar is ready. Nothing in it yet.";
  if (full) sub = "Full jar. It glows!";
  if (dropped && !full) sub = "Come back after the reset to keep your streak.";
  if (streak === 0 && me && me.lastDepositDay >= 0 && me.lastDepositDay < today() - 1) {
    /* streak broke */
  }
  const streakChip = (streak === 0 && me && me.lastDepositDay >= 0 && me.lastDepositDay < today() - 1)
    ? "Streak reset · start a new one today"
    : (streak ? `${streak}-day streak` + (tier ? ` · ${tier}` : "") : (inJar || me ? "" : ""));

  let dropLabel = "Drop coins";
  let dropOff = false;
  if (dropped) { dropLabel = "You already dropped today."; dropOff = true; }
  else if (full) { dropLabel = "The jar is full. Take out 1 to make room."; dropOff = true; }

  let takeLabel = "Take out 1";
  let takeOff = false;
  if (inJar === 0) { takeLabel = "Nothing to take out yet."; takeOff = true; }
  else if (alreadyTookToday()) { takeLabel = "You already took one out today."; takeOff = true; }
  else if (!canTakeOut()) { takeLabel = "Nothing to take out yet."; takeOff = true; }

  const nameLink = state.name
    ? `<button type="button" class="textlink" data-go="rename">Change my jar name</button>`
    : `<button type="button" class="textlink" data-go="name">Name your jar</button>`;

  return `${header("Coin Jar", "My jar")}
    <div class="jarname">${escapeHtml(name)}</div>
    <div class="lookname">${escapeHtml(look)}</div>
    <p class="links">${nameLink}</p>
    <div class="stage">${jarSvg(inJar, look)}
      <div class="readout"><div class="count">${inJar} / ${JAR_CAP}</div><p class="subline">${sub}</p></div>
    </div>
    <div class="chips">
      ${streakChip ? `<span class="chip">${escapeHtml(streakChip)}</span>` : ""}
      ${best ? `<span class="chip">${escapeHtml(best)}</span>` : ""}
    </div>
    <div class="clock" id="clock">
      <div class="cd-label">${clockLabel} <b id="cd">${fmtCountdown(left)}</b></div>
      <div class="cd-sub">The day resets at midnight UTC.</div>
    </div>
    ${errBox()}
    ${btn(dropLabel, { act: "go-drop", disabled: dropOff })}
    ${btn(takeLabel, { kind: "secondary", act: "go-take", disabled: takeOff })}
    <article class="teaser">
      <h2>Adds up everyone’s jars</h2>
      <p>Town jar · ${t.into.toLocaleString("en-US")} / ${TOWN_FILL.toLocaleString("en-US")}${t.next ? ` · ${escapeHtml(t.next.name)} is next.` : ""}</p>
      ${btn("See the town jar", { kind: "secondary", go: "town" })}
    </article>
    ${staleNote()}
    <p class="footcopy">${footerFor("my")}</p>
    ${nav("my")}`;
}

function viewDrop() {
  if (state.me?.droppedToday) {
    return `${header("Coin Jar", "Drop coins")}
      <p>You already dropped today. Come back after the reset.</p>
      ${btn("Back to my jar", { go: "my" })}
      ${nav("my")}`;
  }
  if (roomLeft() <= 0) {
    return `${header("Coin Jar", "Drop coins")}
      <p>Your jar is full. Take out 1 to make room.</p>
      ${btn("Back to my jar", { go: "my" })}
      ${nav("my")}`;
  }
  if (walletCoins() < 1) {
    return `${header("Coin Jar", "Drop coins")}
      <p>You don’t have coins to drop right now.</p>
      <p class="links">${linkWhat()}</p>
      ${btn("Back to my jar", { go: "my" })}
      ${nav("my")}`;
  }
  const max = maxDrop();
  if (state.dropAmt > max) state.dropAmt = Math.max(1, max);
  if (state.dropAmt < 1) state.dropAmt = 1;
  const amt = state.dropAmt;
  const room = roomLeft();
  const helper = room < DAILY_CAP
    ? `Room for ${room} more, so that’s the most today.`
    : `${amt} of ${DAILY_CAP} today`;
  return `${header("Coin Jar", "Drop coins")}
    <p class="lead">Pick 1 to 10, in one go. One drop a day.</p>
    <div class="stepper">
      <button type="button" class="btn icon" data-act="dec" ${amt <= 1 ? "disabled" : ""} aria-label="Fewer">−</button>
      <div class="amt" aria-live="polite">${amt}</div>
      <button type="button" class="btn icon" data-act="inc" ${amt >= max ? "disabled" : ""} aria-label="More">+</button>
    </div>
    <p class="hint">${helper}</p>
    <p class="hint">Your jar has room for ${room} more.</p>
    ${btn("Continue", { act: "to-confirm" })}
    ${btn("Back", { kind: "secondary", go: "my" })}
    ${nav("my")}`;
}

function viewConfirm() {
  const n = state.dropAmt;
  const title = n === 1 ? "Drop 1 coin?" : `Drop ${n} coins?`;
  const primary = n === 1 ? "Drop 1 coin" : `Drop ${n} coins`;
  const first = !state.me || !state.me.escrows || state.me.escrows.length === 0;
  return `${header("Coin Jar", title)}
    <div class="disclosure">
      ${DISCLOSURE.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
      ${first ? "<p>This also opens your public jar.</p>" : ""}
      <p>A refundable network deposit of about ${RENT_SOL_ABOUT} SOL is held for the jar accounts, plus a small network fee.</p>
    </div>
    <p class="links">${linkWhat()}</p>
    ${errBox()}
    ${btn(primary, { act: "send-drop" })}
    ${btn("Not now", { kind: "secondary", go: "my" })}
    <p class="footcopy">${footerFor("confirm")}</p>`;
}

function viewDone() {
  const c = state.celebrate || {};
  const n = c.amount || state.dropAmt;
  const inJar = c.inJar ?? (state.me ? state.me.inJar : 0);
  const streak = c.streak ?? liveStreak();
  const tier = tierFor(streak);
  const t = town();
  return `${header("Coin Jar", "Clink!")}
    <p><b>${n} coin${n === 1 ? "" : "s"} are in your jar.</b></p>
    <p>Your jar is ${inJar} / ${JAR_CAP}.</p>
    ${streak ? `<p>That’s ${streak} day${streak === 1 ? "" : "s"} in a row.${tier ? " " + escapeHtml(tier) + "!" : ""}</p>` : ""}
    ${c.sticker ? `<p class="sticker">New sticker: ${escapeHtml(c.sticker)}</p>` : ""}
    <p>The town meter moved to ${t.into.toLocaleString("en-US")} / ${TOWN_FILL.toLocaleString("en-US")}. It adds up everyone’s jars.</p>
    ${btn("Back to my jar", { go: "my" })}
    ${btn("See the town jar", { kind: "secondary", go: "town" })}
    <p class="links">${linkWhat()}</p>
    <p class="footcopy">${footerFor("done")}</p>`;
}

function viewTake() {
  if (alreadyTookToday()) {
    return `${header("Coin Jar", "Take out 1")}
      <p>You already took one out today. Come back after the reset.</p>
      ${btn("Back to my jar", { go: "my" })}
      ${nav("my")}`;
  }
  if (!state.me || state.me.inJar <= 0 || state.me.claimableCoins < 1) {
    return `${header("Coin Jar", "Take out 1")}
      <p>Nothing to take out yet.</p>
      ${btn("Back to my jar", { go: "my" })}
      ${nav("my")}`;
  }
  return `${header("Coin Jar", "Take out 1")}
    <p>You can take out 1 coin today. It comes out of your jar and back to you.</p>
    ${btn("Continue", { go: "confirm-take" })}
    ${btn("Back", { kind: "secondary", go: "my" })}
    ${nav("my")}`;
}

function viewConfirmTake() {
  return `${header("Coin Jar", "Take out 1 coin?")}
    <div class="disclosure">
      <p>This moves 1 $DKORN token from the public on-chain jar back to your wallet.</p>
      <p>No rewards.</p>
      <p>A small network fee may apply.</p>
    </div>
    <p class="links">${linkWhat()}</p>
    ${errBox()}
    ${btn("Take out 1 coin", { act: "send-take" })}
    ${btn("Not now", { kind: "secondary", go: "my" })}
    <p class="footcopy">${footerFor("confirm-take")}</p>`;
}

function viewDoneTake() {
  const inJar = state.celebrate?.inJar ?? (state.me ? state.me.inJar : 0);
  return `${header("Coin Jar", "Got it")}
    <p>1 coin is back with you.</p>
    <p>Your jar is ${inJar} / ${JAR_CAP}.</p>
    ${state.celebrate?.sticker ? `<p class="sticker">New sticker: ${escapeHtml(state.celebrate.sticker)}</p>` : ""}
    ${btn("Back to my jar", { go: "my" })}
    <p class="footcopy">${footerFor("done")}</p>`;
}

function viewTown() {
  const t = town();
  if (state.lookJustUnlocked) {
    const look = state.lookJustUnlocked;
    state.lookJustUnlocked = null;
    return `${header("Coin Jar", "The town jar is full!")}
      <p>${escapeHtml(look)} is unlocked for everyone. The town meter is ready for a new fill. No rewards.</p>
      ${btn("See my jar", { go: state.address ? "my" : "welcome" })}
      <p class="footcopy">${footerFor("town")}</p>`;
  }
  const rows = LOOKS.map((look, i) => {
    let st = "Locked";
    if (i < t.unlocked) st = i === 0 ? "Done" : "Unlocked";
    if (i === t.unlocked) st = "Next";
    if (i === 0 && t.unlocked >= 1) st = "Done";
    return `<tr><th scope="row">${escapeHtml(look.name)}</th><td>${st}</td></tr>`;
  }).join("");
  return `${header("Coin Jar", "Town jar")}
    <p class="lead">Adds up everyone’s jars. No coins move here.</p>
    <div class="meter" role="img" aria-label="Town jar ${t.into} of ${TOWN_FILL}">
      <div class="meter-fill" style="width:${t.into ? Math.max(2, (t.into / TOWN_FILL) * 100) : 0}%"></div>
    </div>
    <div class="count">${t.into.toLocaleString("en-US")} / ${TOWN_FILL.toLocaleString("en-US")}</div>
    <p class="subline">When this meter fills, a new look unlocks for everyone. No rewards.</p>
    <table class="looks"><caption>Looks (cosmetic only)</caption>
      <tbody>${rows}</tbody>
    </table>
    <p><b>Now playing:</b> ${escapeHtml(t.nowPlaying.name)}</p>
    ${t.next ? `<p><b>Next:</b> ${escapeHtml(t.next.name)} · ${t.remain.toLocaleString("en-US")} coins to go</p>` : ""}
    ${staleNote()}
    ${btn("Back to my jar", { go: state.address ? "my" : "welcome" })}
    <p class="links">${linkWhat()}</p>
    <p class="footcopy">${footerFor("town")}</p>
    ${nav("town")}`;
}

function viewBoard() {
  const tab = state.boardTab;
  const list = state.players.slice().sort((a, b) => {
    if (tab === "jar") return b.inJar - a.inJar || b.streak - a.streak || b.best - a.best;
    return b.streak - a.streak || b.inJar - a.inJar || b.best - a.best;
  });
  const top = list.slice(0, 3);
  const topHead = tab === "jar" ? "Most in jar" : "Longest streak";
  const head = tab === "jar"
    ? `<tr><th>#</th><th>Jar</th><th>In jar</th><th>Streak</th><th>Best</th></tr>`
    : `<tr><th>#</th><th>Jar</th><th>Streak</th><th>In jar</th><th>Best</th></tr>`;
  const rows = list.length ? list.map((p, i) => {
    const you = state.address && p.address === state.address;
    const name = escapeHtml(displayName(p));
    const jar = `<div class="jarcell"><span>${name}${you ? ' <span class="you">You</span>' : ""}</span> ${reportLink(p)}</div>`;
    const cells = tab === "jar"
      ? `<td>${jar}</td><td>${p.inJar}</td><td>${p.streak}</td><td>${p.best}</td>`
      : `<td>${jar}</td><td>${p.streak}</td><td>${p.inJar}</td><td>${p.best}</td>`;
    return `<tr class="${you ? "yourow" : ""}"><td>${i + 1}</td>${cells}</tr>`;
  }).join("") : `<tr><td colspan="5">No jars on the board yet.</td></tr>`;
  const medals = top.map((p, i) => {
    const extra = tab === "jar"
      ? `${p.inJar} in jar · ${p.streak}-day streak`
      : `${p.streak}-day streak · ${p.inJar} in jar`;
    return `<li><span class="rank">${i + 1}.</span> ${escapeHtml(displayName(p))} · ${extra} ${reportLink(p)}</li>`;
  }).join("");
  return `${header("Coin Jar", "The board")}
    <div class="tabs" role="tablist" aria-label="Board sort">
      <button type="button" role="tab" class="${tab === "streak" ? "on" : ""}" data-act="tab-streak" aria-selected="${tab === "streak"}">Longest streak</button>
      <button type="button" role="tab" class="${tab === "jar" ? "on" : ""}" data-act="tab-jar" aria-selected="${tab === "jar"}">Most in jar</button>
    </div>
    <section class="top3">
      <h2>Top 3 · $DKORN</h2>
      ${top.length ? `<ul class="medals">${medals}</ul>` : `<p>No jars on the board yet.</p>`}
    </section>
    <div class="tablewrap"><table class="board">
      <thead>${head}</thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p class="hint">Counts only. A jar counts up to 100 coins. Streaks are UTC days in a row with a drop. Badges only, no rewards.</p>
    ${staleNote()}
    <section class="guests">
      <h2>Guest spots · parody only</h2>
      <article>
        <h3>$TUFD · parody spot · not a real board</h3>
        <p>“The Duster Herd left a wooden nickel on the windowsill.”</p>
      </article>
      <article>
        <h3>$DOGED · parody spot · not a real board</h3>
        <p>“A visiting pup drew a streak in crayon and ran off.”</p>
      </article>
    </section>
    <p class="footcopy">${footerFor("board")}</p>
    ${nav("board")}`;
}

function viewWhat() {
  return `${header("Coin Jar", "What is this?")}
    <div class="explainer">
      <p>The Coin Jar is an opt-in piggy bank game in the X-COMIX Arcade.</p>
      <p>When you drop coins, real $DKORN tokens move from your wallet into a public on-chain jar. Deposits are visible to everyone. You can take out 1 coin per day. No rewards.</p>
      <p>A free Jupiter Lock holds each personal jar on the chain. The game page asks for one drop a day of 1 to 10 coins, and one take-out of 1 coin a day. A jar holds up to 100 coins. Arcade scores and the boards count only up to those caps, even if something outside the game sends more.</p>
      <p>The town jar is only a meter. It adds up everyone’s personal jars. No coins move into a shared pot. When the meter fills, a new look unlocks for everyone. Looks, streaks, stickers, and jar names are for fun. No rewards.</p>
      <p>You can pick a jar name for the board, 3 to 16 letters. Names can’t be slurs or hate, can’t copy a real person or a brand, and can’t be a web address or a ticker. You can change your name or report one.</p>
      <p>The house rules stay the same every day, no matter what is going on outside the game.</p>
      <p>We never ask for a key or a seed phrase. A small network fee may apply when coins move. Each drop opens a new public jar lock and holds a refundable network deposit of about ${RENT_SOL_ABOUT} SOL until that lock is later closed. If you skip some take-outs, more than 1 coin may be ready on the chain. This page still asks for 1 coin per day. Nobody can cancel a Coin Jar lock or change who can take coins out of it.</p>
      <p>$TUFD and $DOGED appear on the board only as parody spots. They are not playable jars.</p>
      <p>This is a game. It is not a way to make money, and it is not a reason to buy or sell $DKORN.</p>
    </div>
    ${btn("Back", { act: "back" })}
    <p class="footcopy">${footerFor("what")}</p>`;
}

const VIEWS = {
  welcome: viewWelcome,
  how: viewHow,
  ready: viewReady,
  name: viewName,
  rename: viewRename,
  my: viewMy,
  drop: viewDrop,
  confirm: viewConfirm,
  done: viewDone,
  take: viewTake,
  "confirm-take": viewConfirmTake,
  "done-take": viewDoneTake,
  town: viewTown,
  board: viewBoard,
  what: viewWhat,
};

let lastView = "welcome";
function render() {
  const root = $("app");
  if (!root) return;
  const fn = VIEWS[state.view] || viewWelcome;
  if (state.loading && (state.view === "my" || state.view === "town" || state.view === "board")) {
    // still render, with a quiet status
  }
  root.innerHTML = fn();
  root.dataset.view = state.view;
  document.title = "Coin Jar · X-COMIX Arcade";
  if (state.view === "name" || state.view === "rename") bindNameInput();
  tickClock();
}

function bindNameInput() {
  const input = $("jarName");
  if (!input) return;
  const count = $("nameCount");
  input.addEventListener("input", () => {
    state._nameDraft = input.value;
    if (count) count.textContent = `${input.value.length} / 16`;
  });
  input.focus();
}

function tickClock() {
  const el = $("cd");
  if (!el) return;
  el.textContent = fmtCountdown(secondsUntilUtcReset());
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

async function startJar() {
  try {
    const addr = await walletConnect();
    state.address = addr;
    const { me } = slot();
    state.name = me.name || null;
    const seen = me.onboarded;
    await refresh({ quiet: true });
    if (!seen) show("how");
    else if (!state.name) show("my");
    else show("my");
  } catch (e) {
    const cancelled = e?.code === 4001 || e?.code === "CANCELLED" || /reject|cancel|denied/i.test(String(e?.message || e));
    state.lastError = cancelled ? "start-cancel" : "start-fail";
    render();
  }
}

function gotIt() {
  saveMe({ onboarded: true });
  show("ready");
}

function saveName(fromChange) {
  const input = $("jarName");
  const raw = input ? input.value : state._nameDraft || "";
  const r = checkName(raw);
  if (!r.ok) {
    state.lastError = "name";
    render();
    return;
  }
  state.name = r.name;
  state._nameDraft = r.name;
  saveMe({ name: r.name });
  const { all } = slot();
  all._names = { ...(all._names || {}), [state.address]: r.name };
  saveStore(all);
  if (state.me) state.me.name = r.name;
  show("my");
}

function skipName() {
  state.name = null;
  show("my");
}

function newStickerAfterDrop(before, after) {
  const names = [
    [!before && after, "First Drop"],
    [after && after.best >= 2 && (!before || before.best < 2), "Back to Back"],
    [after && after.best >= 7 && (!before || before.best < 7), "7-Day Streak"],
    [after && after.best >= 30 && (!before || before.best < 30), "30-Day Streak"],
    [after && after.best >= 100 && (!before || before.best < 100), "100-Day Streak"],
    [after && after.inJar >= JAR_CAP && (!before || before.inJar < JAR_CAP), "Full Jar"],
  ];
  for (const [yes, name] of names) if (yes) return name;
  return null;
}

async function sendDrop() {
  if (!state.address) { show("welcome"); return; }
  const amt = state.dropAmt;
  if (amt < 1 || amt > maxDrop()) {
    state.lastError = "drop-fail";
    render();
    return;
  }
  const before = state.me ? { ...state.me } : null;
  const beforeTown = town();
  let plan;
  try {
    plan = buildDropPlan({ owner: state.address, amountCoins: amt, name: state.name });
    const { tx, lastValidBlockHeight } = await compileAndPartialSign({
      payer: state.address,
      ixs: plan.ixs,
      extraSigners: [plan.base],
    });
    // Discard the ephemeral base immediately after it has co-signed.
    plan.base = null;
    const sig = await signAndSend(tx, { sendRaw: (signed) => sendSigned(signed) });
    if (!sig) throw new Error("NO_SIG");
    if (plan?.escrow) {
      const { me } = slot();
      const list = [...new Set([...(me.knownEscrows || []), String(plan.escrow)])];
      saveMe({ knownEscrows: list });
    }
    await refresh({ quiet: true });
    const after = state.me;
    const sticker = newStickerAfterDrop(before, after);
    state.celebrate = {
      amount: amt,
      inJar: after ? after.inJar : (before ? before.inJar + amt : amt),
      streak: after ? after.streak : 1,
      sticker,
    };
    const afterTown = town();
    if (afterTown.fills > beforeTown.fills && afterTown.nowPlaying) {
      state.lookJustUnlocked = afterTown.nowPlaying.name;
    }
    void lastValidBlockHeight;
    show("done");
  } catch (e) {
    const cancelled = e?.code === 4001 || e?.code === "CANCELLED" || /reject|cancel|denied/i.test(String(e?.message || e));
    state.lastError = cancelled ? "moved-cancel" : "drop-fail";
    if (plan) plan.base = null;
    render();
  }
}

async function sendTake() {
  if (!state.address || !canTakeOut()) {
    state.lastError = "take-fail";
    render();
    return;
  }
  const escrow = (state.me.escrows || [])
    .filter((e) => isCoinJarEscrow(e) && claimableUnits(e) >= 1_000_000 && remainingUnits(e) >= 1_000_000)
    .sort((a, b) => a.vestingStartTime - b.vestingStartTime)[0];
  if (!escrow) {
    state.lastError = "take-fail";
    render();
    return;
  }
  const tookOnceAlready = !!slot().me.tookOnce;
  const beforeIn = state.me.inJar;
  try {
    const plan = buildClaimPlan({ owner: state.address, escrow, maxCoins: 1 });
    const { tx } = await compileAndPartialSign({ payer: state.address, ixs: plan.ixs });
    const sig = await signAndSend(tx, { sendRaw: (signed) => sendSigned(signed) });
    if (!sig) throw new Error("NO_SIG");
    saveMe({ lastWithdrawDay: today(), tookOnce: true });
    await refresh({ quiet: true });
    state.celebrate = {
      inJar: state.me ? state.me.inJar : Math.max(0, beforeIn - 1),
      sticker: tookOnceAlready ? null : "Steady Hand",
    };
    show("done-take");
  } catch (e) {
    const cancelled = e?.code === 4001 || e?.code === "CANCELLED" || /reject|cancel|denied/i.test(String(e?.message || e));
    state.lastError = cancelled ? "moved-cancel" : "take-fail";
    render();
  }
}

function go(id) {
  const map = {
    welcome: "welcome",
    how: "how",
    my: state.address ? "my" : "welcome",
    town: "town",
    board: "board",
    what: "what",
    name: state.address ? "name" : "welcome",
    rename: state.address ? "rename" : "welcome",
    drop: "drop",
    confirm: "confirm",
    take: "take",
    "confirm-take": "confirm-take",
  };
  if (id === "back") {
    if (state.address) show("my");
    else show("welcome");
    return;
  }
  const next = map[id];
  if (next) {
    lastView = state.view;
    show(next);
  }
}

function onClick(ev) {
  const b = ev.target.closest("[data-go], [data-act]");
  if (!b) return;
  const goTo = b.getAttribute("data-go");
  const act = b.getAttribute("data-act");
  if (goTo) go(goTo);
  if (act === "start") startJar();
  if (act === "gotit") gotIt();
  if (act === "name-save") saveName(false);
  if (act === "rename-save") saveName(true);
  if (act === "name-skip") skipName();
  if (act === "go-drop") show("drop");
  if (act === "go-take") show("take");
  if (act === "inc") { state.dropAmt = Math.min(maxDrop(), state.dropAmt + 1); render(); }
  if (act === "dec") { state.dropAmt = Math.max(1, state.dropAmt - 1); render(); }
  if (act === "to-confirm") show("confirm");
  if (act === "send-drop") sendDrop();
  if (act === "send-take") sendTake();
  if (act === "tab-streak") { state.boardTab = "streak"; render(); }
  if (act === "tab-jar") { state.boardTab = "jar"; render(); }
  if (act === "back") go("back");
}

function boot() {
  $("app")?.addEventListener("click", onClick);
  setInterval(tickClock, 1000);
  // Peek data for town/board without connecting. Never auto-connect, never auto-sign.
  refresh({ quiet: true });
  const hash = (location.hash || "").replace("#", "");
  if (hash === "what" || hash === "town" || hash === "board") show(hash);
  else render();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

// Keep a mention of the mint so config is clearly used (no buy link is built from it).
void MINT;
