// X-COMIX Arcade · Feed the Volcano.
// The player's own wallet signs every feed. This page never asks for, stores, or sends a key or seed phrase.
// It never auto-connects and never auto-signs. Coins are burned from the player's own token account.
// They are not transferred to the arcade, to Dkorn, or to anyone else.

import { SOLSCAN } from "./config.js";
import {
  parseAmount, formatRaw, formatSol, buildBurnIxs, compile, simulate, networkFee,
  fetchHolding, fetchSol, fetchFed, fetchRecentBurns, topFeeders,
  assertMainnet, sendSigned, waitFor,
} from "./burn.js";
import { connect as walletConnect, disconnect as walletDisconnect, signAndSend, getProvider } from "./wallet.js";

const $ = (id) => document.getElementById(id);
const PRESETS = [1, 10, 100, 1000];
const PRESET_NAME = { 1: "A pebble", 10: "A snack", 100: "A bucket", 1000: "A crate" };
const BLURB = "Out past the buzzing fence at Sub-Station 13, in the 3 AM Valley, a blown transformer stack learned to glow like a little volcano. That's Dkorn's volcano — home turf of the antlered ape-moose who keeps the night shift quiet. After the Circuit 13 blowout at 12:49, leftover grid-static settled into arcade coins. They rattle. They fizz. They would wake Kernel if you left them on the truck. So Dkorn feeds them to the stack. One toss, one swallow, one soft burp of blue spark. The coins are gone for good. The baby sleeps. The grid can wait.";
const LINES = [
  "Gone forever. Kernel didn’t even stir.",
  "The stack burped a blue spark and went back to sleep.",
  "That’s one less rattle in the truck.",
  "The grid can wait. The baby cannot.",
  "Antlers up. Quiet Mode holds.",
];
const LINE_KEY = "xcomix-volcano-line";

const state = {
  screen: "boot", // boot | offline | blocked | home | play | confirm | sending | success
  address: null,
  holding: null,
  sol: 0n,
  amountText: "1",
  fed: null,
  supply: null,
  fedError: "",
  burns: null,
  burnsNote: "",
  feeders: [],
  quote: null,
  again: "",
  sig: null,
  note: "", // pending | confirmed | failed
  msg: "",
  busy: false,
  line: LINES[0],
};

let quoteGen = 0;
let waitGen = 0;
let lastScreen = "";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));
const short = (a) => (a ? a.slice(0, 4) + "…" + a.slice(-4) : "");
const coin = (raw) => formatRaw(raw) + " $DKORN";

function burnSentence(raw) {
  return `This burns ${formatRaw(raw)} $DKORN forever. It can't be undone.`;
}

function whenLabel(sec) {
  if (!sec) return "";
  const delta = Math.max(0, Math.floor(Date.now() / 1000) - sec);
  if (delta < 60) return "just now";
  if (delta < 3600) return Math.floor(delta / 60) + "m ago";
  if (delta < 86400) return Math.floor(delta / 3600) + "h ago";
  const d = new Date(sec * 1000);
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function explain(err, logs) {
  const blob = JSON.stringify(err || "") + " " + (logs || []).join(" ");
  if (/insufficient lamports/i.test(blob)) return "This wallet needs a little SOL for the network fee. Nothing was fed.";
  if (/insufficient funds/i.test(blob)) return "Not enough $DKORN on hand for that feed. Nothing was fed.";
  if (/AccountNotFound|could not find account|Invalid account data/i.test(blob)) return "This wallet has no $DKORN coin account yet. Nothing was fed.";
  return "The test run didn't pass, so nothing was sent. Please try again in a minute.";
}

function friendly(text) {
  const err = new Error(text);
  err.friendly = text;
  return err;
}

function stageClass() {
  if (state.screen === "success" && state.note !== "failed") return "stage erupt";
  if (state.screen === "sending" || state.screen === "confirm") return "stage feeding";
  return "stage";
}

function stage() {
  return `<section class="${stageClass()}" aria-label="Dkorn at the Quiet Stack">
    <img class="scene" src="assets/volcano_hero_1600x900.webp" alt="Dkorn, the antlered ape-moose in a hard hat, beside the glowing Quiet Stack" width="1600" height="900">
    <span class="toss" role="img" aria-label="A coin tosses into the stack"></span>
  </section>`;
}

function counter() {
  const num = state.fed == null ? "…" : formatRaw(state.fed);
  const still = state.supply == null ? "" : `Still out there: ${formatRaw(state.supply)} $DKORN.`;
  return `<section class="card counter" aria-live="polite">
    <p class="countlabel">Total fed to the volcano</p>
    <p class="count"><b id="fedNum">${esc(num)}</b></p>
    <p class="countsub" id="fedSub">One billion coins were made. This is how many the volcano has kept.</p>
    ${still ? `<p class="hint center" id="fedStill">${esc(still)}</p>` : `<p class="hint center" id="fedStill"></p>`}
    ${state.fedError ? `<p class="hint center warnline" id="fedErr">${esc(state.fedError)}</p>` : `<p class="hint center warnline" id="fedErr"></p>`}
  </section>`;
}

function say() {
  return `<div class="say"><img src="../arcade/dkorn-art/dkorn_face.jpg" alt="Dkorn, the antlered ape-moose" width="44" height="44"><p>${esc(state.line)}</p></div>`;
}

function msgBox() {
  return state.msg ? `<div class="err" role="alert">${esc(state.msg)}</div>` : "";
}

function lineIndex() {
  try {
    const n = Number(localStorage.getItem(LINE_KEY) || "0");
    if (Number.isFinite(n)) return ((n % LINES.length) + LINES.length) % LINES.length;
  } catch { /* private mode */ }
  return 0;
}
function advanceLine() {
  const next = (lineIndex() + 1) % LINES.length;
  try { localStorage.setItem(LINE_KEY, String(next)); } catch { /* private mode */ }
  state.line = LINES[next];
}
function loreBlock() {
  return `<aside class="lore" id="lore">
    <p class="blurb" id="loreText">${esc(BLURB)}</p>
  </aside>`;
}

function feedList() {
  if (state.burns == null) {
    return `<section class="card"><h2>Recent feeds</h2><p class="hint">Looking for feeds…</p></section>`;
  }
  let note = "";
  if (state.burnsNote === "busy") note = "Recent feeds are hiding in the smoke. Try again in a minute. The total above still comes straight from the network.";
  else if (state.burnsNote === "partial") note = "The smoke got thick, so this list may be short. The total above is the live one.";
  const quiet = state.fed === 0n && !state.burns.length;
  const unknown = !quiet && (state.burnsNote === "busy" || state.burnsNote === "partial");
  const rows = state.burns.length
    ? `<ol class="feeds">${state.burns.slice(0, 8).map((b) => `<li>
        <a href="${SOLSCAN}account/${esc(b.owner)}" target="_blank" rel="noopener">${esc(short(b.owner))}</a>
        <b>fed ${esc(formatRaw(b.raw))}</b>
        <span>${esc(whenLabel(b.when))}</span>
        <a href="${SOLSCAN}tx/${esc(b.signature)}" target="_blank" rel="noopener">receipt</a>
      </li>`).join("")}</ol>`
    : (unknown ? "" : `<p>No feeds yet. The crater is quiet.</p>`);
  const board = state.feeders.length
    ? `<h3>Loudest rumbles</h3><ol class="board">${state.feeders.map((f) => `<li class="${f.owner === state.address ? "you" : ""}"><a href="${SOLSCAN}account/${esc(f.owner)}" target="_blank" rel="noopener">${esc(short(f.owner))}</a><b>${esc(formatRaw(f.raw))}</b></li>`).join("")}</ol><p class="hint">A fun list from the burns above.</p>`
    : (unknown ? "" : `<p class="hint">No rumbles yet.</p>`);
  const showNote = note && !quiet;
  return `<section class="card"><h2>Recent feeds</h2><p class="hint">Latest we could read.</p>${rows}${showNote ? `<p class="hint">${esc(note)}</p>` : ""}${board}</section>`;
}

function how() {
  return `<section class="card how"><h2>How a feed works</h2><ol class="steps">
    <li><b>Connect the wallet you already use.</b> This page never asks for a seed phrase or a key, and it never holds your coins.</li>
    <li><b>Pick an amount you already have.</b> A pebble, a snack, a bucket, a crate, or your own number.</li>
    <li><b>Read the warning.</b> A test run happens before your wallet asks you to sign.</li>
    <li><b>You sign. The coins are burned</b> from your own coin account. They leave your wallet and they leave the supply. Nobody receives them. Not the arcade, not Dkorn, not anyone.</li>
    <li><b>Solana charges a small network fee in SOL.</b> The game takes no cut.</li>
  </ol>
  <p class="hint">This is a game in the arcade. It is not a reason to buy or sell $DKORN.</p>
  <details class="details"><summary>Details</summary>
    <p class="hint">The coins are $DKORN on Solana. Feeding burns them from your own wallet. This page never holds them, and your wallet is the only signer.</p>
  </details></section>`;
}

function foot() {
  return `<p class="footcopy">X-COMIX Arcade · Fan game · Free to play<br>Dkorn™ · © 2026 Petecastic Productions LLC · Fan arcade fun, not financial advice</p>`;
}

function connectButton() {
  const hasWallet = !!getProvider();
  const here = location.href.split("#")[0];
  const deep = "https://phantom.app/ul/browse/" + encodeURIComponent(here) + "?ref=" + encodeURIComponent("https://petecastic.github.io/xcomix-memory/");
  if (hasWallet) return `<button class="btn" data-act="connect">Connect my wallet</button>`;
  return `<a class="btn" href="${esc(deep)}">Connect my wallet</a><p class="hint center">On a phone, this opens the game in your coin app so you can play.</p>`;
}

function viewHome() {
  return `${stage()}${counter()}
  <section class="card hero">
    ${say()}
    <h2 class="center">Feed the volcano</h2>
    <p class="center">Toss $DKORN into the Quiet Stack. What goes in is gone for good.</p>
    <ul class="bullets"><li>You pick the amount.</li><li>You sign it in your own wallet.</li><li>The coins are burned. They are not sent here.</li></ul>
    ${msgBox()}
    ${connectButton()}
    <p class="hint center">You see the warning before anything is signed.</p>
  </section>
  ${loreBlock()}${feedList()}${how()}${foot()}`;
}

function amountHint(parsed) {
  if (!state.holding) return "Reading your coins…";
  if (state.holding.raw === 0n) return "No $DKORN on hand in this wallet yet.";
  if (!state.amountText.trim()) return "Type an amount, or tap one above.";
  if (!parsed.ok && parsed.error === "decimals") return "Use up to 6 decimal places.";
  if (!parsed.ok) return "Use a number, like 1 or 2.5.";
  if (parsed.raw > state.holding.raw) return "That's more than you have on hand.";
  return `Ready to feed ${formatRaw(parsed.raw)} $DKORN.`;
}

function amountReady(parsed) {
  return !!(state.holding && parsed.ok && parsed.raw <= state.holding.raw && parsed.raw > 0n);
}
const BIG_RAW = 10_000n * 1_000_000n;
function isBigFeed(raw) {
  const hold = state.holding?.raw || 0n;
  if (!raw || raw <= 0n) return false;
  return raw > BIG_RAW || (hold > 0n && raw * 100n > hold * 25n);
}

function viewPlay() {
  const parsed = parseAmount(state.amountText);
  const ready = amountReady(parsed);
  const pills = PRESETS.map((n) => {
    const raw = BigInt(n) * 1_000_000n;
    const on = parsed.ok && parsed.raw === raw;
    const disabled = !state.holding || raw > state.holding.raw;
    return `<button class="pill ${on ? "on" : ""}" type="button" data-act="set" data-n="${n}" ${disabled ? "disabled" : ""}><b>${n.toLocaleString("en-US")}</b><small>${PRESET_NAME[n]}</small></button>`;
  }).join("");
  const solHint = state.sol === 0n ? `<p class="hint center">You'll need a little SOL for the network fee when you feed.</p>` : "";
  return `${stage()}${counter()}
  <section class="card">
    <div class="who">
      <a href="${SOLSCAN}account/${esc(state.address)}" target="_blank" rel="noopener">${esc(short(state.address))}</a>
      <button class="textlink inline" type="button" data-act="disconnect">Sign out</button>
    </div>
    ${say()}
    <p class="bal">On hand: <b>${state.holding ? esc(coin(state.holding.raw)) : "…"}</b></p>
    ${msgBox()}
    <div class="quick">${pills}</div>
    <label class="amtlabel" for="amt">Or type an amount</label>
    <input id="amt" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" value="${esc(state.amountText)}" aria-describedby="amtHint">
    <p class="hint center" id="amtHint">${esc(amountHint(parsed))}</p>
    ${solHint}
    <button class="btn" id="feedBtn" type="button" data-act="review" ${ready ? "" : "disabled"}>Feed the volcano</button>
  </section>
  ${loreBlock()}${feedList()}${foot()}`;
}

function viewConfirm() {
  const raw = state.quote?.raw ?? parseAmount(state.amountText).raw;
  const sentence = raw ? burnSentence(raw) : "Pick an amount first.";
  let status = `<p class="center">Checking that this feed can go through…</p>`;
  if (state.quote?.error) status = `<div class="err" role="alert">${esc(state.quote.error)}</div>`;
  else if (state.quote?.sim) {
    status = `<table class="cost"><caption>Before you sign</caption><tbody>
      <tr><td>Fed to the volcano</td><td>${esc(coin(state.quote.raw))}</td></tr>
      <tr><td>From your coin account</td><td>${esc(short(state.quote.account))}</td></tr>
      <tr><td>Solana network fee <span class="quiet">The game takes no cut</span></td><td>${esc(formatSol(state.quote.fee))} SOL</td></tr>
    </tbody></table>
    <p class="ok">Test run passed. Nothing has moved yet.</p>`;
  }
  const big = !!(state.quote?.raw && isBigFeed(state.quote.raw));
  const again = parseAmount(state.again || "");
  const againOk = !big || (again.ok && again.raw === state.quote.raw);
  const canSend = !!(state.quote?.sim) && !state.busy && againOk;
  const extra = big ? `<label class="amtlabel" for="againAmt">This is a big feed. Type ${esc(formatRaw(state.quote.raw))} again.</label>
    <input id="againAmt" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(state.again || "")}" aria-describedby="againHint">
    <p class="hint center" id="againHint">${againOk ? "Amount matches." : "The numbers have to match before this can continue."}</p>` : "";
  return `${stage()}${counter()}
  <section class="card confirm">
    <h2>Feed the volcano?</h2>
    <p class="warn" role="alert">${esc(sentence)}</p>
    ${status}
    ${extra}
    <p class="hint">Your wallet keeps the coins until you approve. Closing the prompt feeds nothing. Nobody else receives the coins.</p>
    <button class="btn" type="button" data-act="send" ${canSend ? "" : "disabled"}>${state.busy ? "Check your wallet…" : "Feed it"}</button>
    <button class="textlink" type="button" data-act="back" ${state.busy ? "disabled" : ""}>Not now</button>
  </section>${foot()}`;
}

function viewSending() {
  return `${stage()}${counter()}
  <section class="card"><h2 class="center">Check your wallet</h2>
    <p class="center">Approve the feed there, or close it to feed nothing.</p>
    <p class="center hint">This burns ${esc(formatRaw(parseAmount(state.amountText).raw || 0n))} $DKORN forever. It can't be undone.</p>
  </section>${foot()}`;
}

function viewSuccess() {
  const raw = state.quote?.raw || 0n;
  let title = "The Quiet Stack took it";
  let body = `<b>${esc(formatRaw(raw))} $DKORN</b> is gone for good.`;
  if (state.note === "pending") {
    title = "The wallet signed it";
    body = `The mountain is still swallowing <b>${esc(formatRaw(raw))} $DKORN</b>. The receipt below updates when the network writes it down.`;
  } else if (state.note === "failed") {
    title = "The mountain spit it back";
    body = `The network sent this one back. Nothing stayed in the crater.`;
  }
  const link = state.sig
    ? `<p class="center"><a class="receipt" href="${SOLSCAN}tx/${esc(state.sig)}" target="_blank" rel="noopener">See it on Solscan</a></p>`
    : "";
  return `<section class="fedshot">
    <img src="assets/volcano_fed_panel_1080.png" alt="Dkorn cheers on the Quiet Stack. The volcano is fed." width="1080" height="1080">
  </section>
  <div class="burst">
    <img src="assets/fed_burst_blank_transparent.png" alt="">
    <p>${esc(state.line)}</p>
  </div>
  ${counter()}
  <section class="card hero pop">
    <h2 class="center">${title}</h2>
    <p class="center">${body}</p>
    ${link}
    <button class="btn" type="button" data-act="again">Feed the volcano again</button>
    <a class="textlink" href="../">Back to the arcade</a>
  </section>
  ${feedList()}${foot()}`;
}

function viewOffline() {
  return `${stage()}
  <section class="card"><h2>The trail is busy</h2>
    <p>This game couldn't reach Solana mainnet just now. Nothing was fed. Try again in a minute.</p>
    ${msgBox()}
    <button class="btn" type="button" data-act="retry">Try again</button>
  </section>${foot()}`;
}

function viewBlocked() {
  return `${stage()}
  <section class="card"><h2>Mainnet only</h2>
    <p>Feed the Volcano only runs on Solana mainnet. This connection is a different network, so the feed stays closed. Nothing was signed.</p>
  </section>${foot()}`;
}

function render() {
  const app = $("app");
  if (!app) return;
  const changed = lastScreen !== state.screen;
  lastScreen = state.screen;
  const view = {
    boot: () => `${stage()}<section class="card"><p class="center">Warming the crater…</p></section>`,
    offline: viewOffline,
    blocked: viewBlocked,
    home: viewHome,
    play: viewPlay,
    confirm: viewConfirm,
    sending: viewSending,
    success: viewSuccess,
  }[state.screen] || viewHome;
  app.innerHTML = view();
  if (changed) window.scrollTo(0, 0);
}

function paintFed() {
  const num = $("fedNum");
  if (!num) return false;
  num.textContent = state.fed == null ? "…" : formatRaw(state.fed);
  const still = $("fedStill");
  if (still) still.textContent = state.supply == null ? "" : `Still out there: ${formatRaw(state.supply)} $DKORN.`;
  const err = $("fedErr");
  if (err) err.textContent = state.fedError || "";
  return true;
}

async function refreshFed() {
  try {
    const fed = await fetchFed();
    state.fed = fed.fed;
    state.supply = fed.supply;
    state.fedError = "";
  } catch {
    if (state.fed == null) state.fedError = "The trail up the mountain is busy. The total will show when it clears.";
  }
  if (!paintFed()) render();
}

async function refreshBurns() {
  try {
    const res = await fetchRecentBurns();
    state.burns = res.burns;
    state.burnsNote = res.note;
    state.feeders = topFeeders(res.burns);
    try {
      sessionStorage.setItem("xcomix-volcano-burns", JSON.stringify({
        at: Date.now(),
        note: res.note,
        burns: res.burns.map((b) => ({ ...b, raw: b.raw.toString() })),
      }));
    } catch { /* private mode */ }
  } catch {
    if (state.burns == null) {
      state.burns = [];
      state.burnsNote = "busy";
      state.feeders = [];
    }
  }
}

function loadBurnCache() {
  try {
    const cached = JSON.parse(sessionStorage.getItem("xcomix-volcano-burns") || "null");
    if (!cached || Date.now() - cached.at > 60_000) return false;
    state.burns = (cached.burns || []).map((b) => ({ ...b, raw: BigInt(b.raw) }));
    state.burnsNote = cached.note || "ok";
    state.feeders = topFeeders(state.burns);
    return true;
  } catch {
    return false;
  }
}

async function refreshMine() {
  const [holding, sol] = await Promise.all([fetchHolding(state.address), fetchSol(state.address)]);
  state.holding = holding;
  state.sol = sol;
}

async function boot() {
  try {
    await assertMainnet();
  } catch (e) {
    state.screen = e?.code === "WRONG_CLUSTER" ? "blocked" : "offline";
    state.msg = e?.code === "WRONG_CLUSTER" ? "" : "Couldn't reach Solana just now.";
    render();
    return;
  }
  state.line = LINES[lineIndex()];
  state.screen = "home";
  render();
  refreshFed();
  if (!loadBurnCache()) refreshBurns().then(() => { if (state.screen === "home" || state.screen === "play") render(); }).catch(() => {});
  loadLore();
}

async function loadLore() {
  try {
    const r = await fetch("assets/lore.txt", { cache: "no-cache" });
    if (!r.ok) return;
    const text = (await r.text()).split("\n").map((line) => line.replace(/\bPROPOSED\b:?\s*/gi, "")).filter((line) => line.trim() && !line.trim().startsWith("#")).join(" ").trim();
    const el = $("loreText");
    if (el && text) el.textContent = text;
  } catch { /* the blurb already in the page stays */ }
}

async function connect() {
  state.msg = "";
  try {
    state.address = await walletConnect();
    state.screen = "play";
    state.busy = true;
    state.holding = null;
    render();
    await refreshMine();
  } catch (e) {
    state.address = null;
    state.screen = "home";
    state.msg = e?.code === "NO_PROVIDER" ? "Open this page in your coin app to play." : "Sign-in was cancelled.";
  }
  state.busy = false;
  render();
}

async function quoteFor() {
  const gen = ++quoteGen;
  state.quote = null;
  state.busy = true;
  try {
    await assertMainnet();
    const holding = await fetchHolding(state.address);
    const sol = await fetchSol(state.address);
    if (gen !== quoteGen || state.screen !== "confirm") return;
    state.holding = holding;
    state.sol = sol;
    const parsed = parseAmount(state.amountText);
    if (!parsed.ok) throw friendly(parsed.error === "decimals" ? "Use up to 6 decimal places." : "Pick an amount of $DKORN to feed.");
    if (parsed.raw > holding.raw) throw friendly("That's more than you have on hand.");
    const { tx } = await compile(state.address, buildBurnIxs(state.address, holding.address, parsed.raw));
    const sim = await simulate(tx);
    if (gen !== quoteGen || state.screen !== "confirm") return;
    if (!sim || sim.err) throw friendly(explain(sim?.err, sim?.logs));
    const fee = await networkFee(tx);
    if (sol < BigInt(fee)) throw friendly("This wallet needs a little SOL for the network fee. Nothing was fed.");
    state.quote = { fee, sim: true, raw: parsed.raw, account: holding.address };
  } catch (e) {
    if (gen !== quoteGen || state.screen !== "confirm") return;
    if (e?.code === "WRONG_CLUSTER") {
      state.screen = "blocked";
    } else {
      state.quote = { error: e.friendly || "Couldn't reach the network to test this feed. Nothing was sent." };
    }
  }
  state.busy = false;
  render();
}

async function send() {
  if (state.busy || !state.quote?.sim || state.screen !== "confirm") return;
  const gen = ++quoteGen;
  state.busy = true;
  state.msg = "";
  state.screen = "sending";
  render();
  try {
    await assertMainnet();
    const holding = await fetchHolding(state.address);
    state.holding = holding;
    const parsed = parseAmount(state.amountText);
    if (!parsed.ok || parsed.raw !== state.quote.raw) throw friendly("The amount changed. Start the feed again.");
    if (parsed.raw > holding.raw) throw friendly("That's more than you have on hand.");
    if (isBigFeed(parsed.raw)) {
      const again = parseAmount(state.again || "");
      if (!again.ok || again.raw !== parsed.raw) throw friendly("Type that amount again before this big feed. Nothing was fed.");
    }
    const { tx } = await compile(state.address, buildBurnIxs(state.address, holding.address, parsed.raw));
    const sim = await simulate(tx);
    if (!sim || sim.err) throw friendly(explain(sim?.err, sim?.logs));
    let asked = false;
    try {
      asked = true;
      const sig = await signAndSend(tx, { sendRaw: (signed) => sendSigned(signed) });
      state.sig = sig;
      state.note = "pending";
      state.screen = "success";
      state.busy = false;
      render();
      const mine = ++waitGen;
      const res = await waitFor(sig);
      if (mine !== waitGen) return;
      if (res.ok) advanceLine();
      if (state.sig !== sig) return;
      state.note = res.ok ? "confirmed" : (res.err === "TIMEOUT" ? "pending" : "failed");
      refreshFed();
      refreshBurns().then(() => { if (state.screen === "success") render(); }).catch(() => {});
    } catch (e) {
      if (e?.code === "WRONG_CLUSTER") {
        state.screen = "blocked";
      } else if (!asked || e?.code === "CANCELLED") {
        state.msg = e?.code === "CANCELLED"
          ? "You cancelled in your wallet. Nothing was fed."
          : (e.friendly || "That didn't go through, and nothing was fed.");
        state.screen = "play";
        state.quote = null;
        state.sig = null;
      } else {
        state.msg = "We couldn't confirm it. Check your wallet or Solscan.";
        state.screen = "play";
        state.quote = null;
        state.sig = null;
        refreshMine().catch(() => {});
        refreshFed();
      }
    }
  } catch (e) {
    if (e?.code === "WRONG_CLUSTER") state.screen = "blocked";
    else {
      state.msg = e.friendly || "That didn't go through, and nothing was fed.";
      state.screen = "play";
      state.quote = null;
      state.sig = null;
    }
  }
  state.busy = false;
  render();
}

function onClick(ev) {
  const b = ev.target.closest("[data-act]");
  if (!b || b.disabled) return;
  const act = b.getAttribute("data-act");
  if (act === "connect") connect();
  if (act === "disconnect") {
    quoteGen++;
    waitGen++;
    walletDisconnect();
    state.address = null;
    state.holding = null;
    state.screen = "home";
    state.msg = "";
    state.quote = null;
    render();
  }
  if (act === "retry") { state.screen = "boot"; state.msg = ""; render(); boot(); }
  if (act === "set") {
    state.amountText = b.getAttribute("data-n");
    state.msg = "";
    const input = $("amt");
    if (input) input.value = state.amountText;
    syncAmount();
  }
  if (act === "review") {
    const parsed = parseAmount(state.amountText);
    if (!amountReady(parsed)) { state.msg = amountHint(parsed); render(); return; }
    state.msg = "";
    state.again = "";
    state.screen = "confirm";
    state.quote = null;
    state.busy = true;
    render();
    quoteFor();
  }
  if (act === "send") send();
  if (act === "back" || act === "again") {
    quoteGen++;
    state.screen = state.address ? "play" : "home";
    state.quote = null;
    state.msg = "";
    state.sig = null;
    state.note = "";
    state.busy = false;
    render();
  }
}

function syncAmount() {
  const input = $("amt");
  if (input && document.activeElement === input) state.amountText = input.value;
  const parsed = parseAmount(state.amountText);
  const hint = $("amtHint");
  const btn = $("feedBtn");
  if (hint) hint.textContent = amountHint(parsed);
  if (btn) btn.disabled = !amountReady(parsed);
  document.querySelectorAll(".pill").forEach((el) => {
    const n = BigInt(el.getAttribute("data-n")) * 1_000_000n;
    el.classList.toggle("on", parsed.ok && parsed.raw === n);
  });
}

function onInput(ev) {
  if (ev.target.id === "againAmt") {
    state.again = ev.target.value;
    const again = parseAmount(state.again);
    const ok = !!(state.quote?.raw && again.ok && again.raw === state.quote.raw);
    const hint = $("againHint");
    const btn = document.querySelector("[data-act='send']");
    if (hint) hint.textContent = ok ? "Amount matches." : "The numbers have to match before this can continue.";
    if (btn) btn.disabled = !state.quote?.sim || state.busy || !ok;
    return;
  }
  if (ev.target.id !== "amt") return;
  state.amountText = ev.target.value;
  state.msg = "";
  syncAmount();
}

$("app")?.addEventListener("click", onClick);
$("app")?.addEventListener("input", onInput);
$("app")?.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target.id === "amt") {
    ev.preventDefault();
    $("feedBtn")?.click();
  }
});

let lastFedAt = 0;
function refreshFedIfDue(minGap) {
  if (state.screen === "boot" || state.screen === "blocked") return;
  const now = Date.now();
  if (now - lastFedAt < minGap) return;
  lastFedAt = now;
  refreshFed();
}
setInterval(() => refreshFedIfDue(0), 120_000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshFedIfDue(60_000);
});

boot();
