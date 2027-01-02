/* Lines Down: Night Shift v1 — X-COMIX Arcade. Vanilla JS, no dependencies.
   Layers: storm map (outer) -> pole climb (middle) -> splice box (inner). See DEVLOG.md. */
(() => {
'use strict';
const CFG = window.NS_CONFIG;
const $ = s => document.querySelector(s);
const SITE = 'https://petecastic.github.io/xcomix-memory/nightshift/';
const W = 7, H = 7, T = 48, MS = 2;
const STORE = 'nightshift.v1';
const MAX_TURNS = 14;
const STORM_LIMIT = Math.ceil(W * H * 0.55);

/* ---------- date + seed ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const realToday = iso(new Date());
const qs = new URLSearchParams(location.search);
let night = realToday, practice = false;
const qd = qs.get('date');
if (qd && /^\d{4}-\d{2}-\d{2}$/.test(qd) && qd !== realToday) { night = qd; practice = true; }
const pretty = d => { const [y, m, dd] = d.split('-').map(Number); return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m - 1] + ' ' + dd + ', ' + y; };

function seedFrom(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngFor(str) { let a = seedFrom(str); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- twists ---------- */
function activeTwists(date) {
  const list = CFG.twists.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const flags = {}; let tonight = list[0], isNew = list[0] && list[0].date === date;
  for (const t of list) {
    if (t.date > date) break;
    if (t.persist !== false || t.date === date) Object.assign(flags, t.flags || {});
    if (t.persist !== false || t.date === date) { tonight = t; isNew = t.date === date; }
  }
  return { flags, tonight, isNew };
}
const clueFor = d => CFG.clues.find(c => c.date === d);

/* ---------- storage ---------- */
function load() { try { return Object.assign({ best: {}, clues: {}, plays: 0 }, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) { return { best: {}, clues: {}, plays: 0 }; } }
let store = load();
function save() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }

/* ---------- sound (muted by default) ---------- */
let muted = true; try { muted = localStorage.getItem('nightshift.sound') !== 'on'; } catch (e) {}
let actx = null;
function beep(f = 440, d = 0.08, type = 'square', v = 0.04) {
  if (muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = v;
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + d + 0.02);
  } catch (e) {}
}
function setMute(m) {
  muted = m; try { localStorage.setItem('nightshift.sound', m ? 'off' : 'on'); } catch (e) {}
  const b = $('#muteBtn'); b.textContent = m ? '🔇 Sound off' : '🔊 Sound on'; b.setAttribute('aria-pressed', String(!m));
  if (!m) beep(660, .1);
}

/* ---------- sprites (drawn in SVG, no image files) ---------- */
const DKORN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  // palmate antlers
  '<path d="M21 17 L15 15 L9 6 L12 12 L6 8 L9 14 L3 13 L8 18 L4 20 L13 21 L21 21Z" fill="#dcbb7c" stroke="#5c3f17" stroke-width="1"/>' +
  '<path d="M43 17 L49 15 L55 6 L52 12 L58 8 L55 14 L61 13 L56 18 L60 20 L51 21 L43 21Z" fill="#dcbb7c" stroke="#5c3f17" stroke-width="1"/>' +
  // ears
  '<path d="M22 23 L15 22 L21 28Z" fill="#7a5230" stroke="#3d2814" stroke-width=".8"/><path d="M42 23 L49 22 L43 28Z" fill="#7a5230" stroke="#3d2814" stroke-width=".8"/>' +
  // moose head with long drooping muzzle
  '<path d="M22 21 H42 V29 Q42 32 40 33 L41 39 Q41 44 35 44 H29 Q23 44 23 39 L24 33 Q22 32 22 29Z" fill="#7a5230" stroke="#3d2814"/>' +
  '<path d="M25 34 Q32 30 39 34 Q41 42 32 43 Q23 42 25 34Z" fill="#a0724a" stroke="#3d2814" stroke-width=".6"/>' +
  '<ellipse cx="29" cy="38" rx="1.4" ry="1" fill="#1a0f06"/><ellipse cx="35" cy="38" rx="1.4" ry="1" fill="#1a0f06"/>' +
  '<rect x="26" y="25" width="4" height="3" fill="#fff"/><rect x="28" y="25.5" width="2" height="2" fill="#111"/><rect x="34" y="25" width="4" height="3" fill="#fff"/><rect x="34" y="25.5" width="2" height="2" fill="#111"/>' +
  // yellow hard hat with antlers coming through
  '<path d="M21 20 Q32 7 43 20Z" fill="#ffd60a" stroke="#7a5f00"/><rect x="18" y="19" width="28" height="3" rx="1" fill="#ffd60a" stroke="#7a5f00" stroke-width=".8"/><rect x="30" y="11" width="4" height="8" fill="#ffe760"/>' +
  // shaggy ape body + long arms
  '<path d="M16 46 L19 43 L23 45 L27 43 L32 45 L37 43 L41 45 L45 43 L48 46 L50 59 L46 63 L18 63 L14 59Z" fill="#6b4423" stroke="#3d2814"/>' +
  '<path d="M17 47 L9 53 L7 61 L12 62 L14 55 L20 51Z" fill="#6b4423" stroke="#3d2814"/><path d="M47 47 L55 53 L57 61 L52 62 L50 55 L44 51Z" fill="#6b4423" stroke="#3d2814"/>' +
  '<path d="M9 55 l-2 2 M11 58 l-2 1 M55 55 l2 2 M53 58 l2 1" stroke="#3d2814" stroke-width=".8"/>' +
  // hi-vis vest with reflective stripes
  '<path d="M21 46 H29 V63 H19Z" fill="#c8ff1a" stroke="#5f7d00"/><path d="M35 46 H43 L45 63 H35Z" fill="#c8ff1a" stroke="#5f7d00"/>' +
  '<rect x="19.5" y="55" width="9.5" height="2.2" fill="#eceff3"/><rect x="35" y="55" width="10" height="2.2" fill="#eceff3"/><rect x="21" y="49" width="8" height="1.5" fill="#ff8a00"/><rect x="35" y="49" width="8" height="1.5" fill="#ff8a00"/>' +
  // collar + chain
  '<rect x="24" y="43" width="16" height="3.4" rx="1" fill="#2b2b2b" stroke="#000" stroke-width=".5"/><circle cx="32" cy="44.7" r="1" fill="#c9ccd2"/>' +
  '<g fill="none" stroke="#c9ccd2" stroke-width="1.2"><ellipse cx="32" cy="48" rx="1.6" ry="1.1"/><ellipse cx="32" cy="50.6" rx="1.1" ry="1.6"/><ellipse cx="32" cy="53.4" rx="1.6" ry="1.1"/><ellipse cx="32" cy="56" rx="1.1" ry="1.6"/></g>' +
  // sparking cable in left hand
  '<path d="M9 61 Q3 55 5 47 Q6 43 3 39" fill="none" stroke="#111" stroke-width="2.2"/><path d="M3 39 l-2 -3.5 l3.5 1.2 l.5 -4.5 l2 4.2 l3.6 -1.2 l-2.4 3.4 l3.2 2.2 l-4.2 .2 l-.3 3.4 l-2 -3 l-3.4 1.1z" fill="#fff36b" stroke="#ff9d00" stroke-width=".6"/>' +
  // Philly pretzel in right hand
  '<path d="M50 59 C49 54 54 53 55 57 C56 61 61 61 61 57 C61 53 56 53 55 57 C54 61 50 62 50 59Z" fill="none" stroke="#b8742a" stroke-width="2.4"/><g fill="#fff"><rect x="51" y="56" width="1" height="1"/><rect x="58" y="55" width="1" height="1"/><rect x="59" y="59" width="1" height="1"/></g>' +
  '</svg>';
function lineman(coverall, hat, x = 0, s = 1) {
  return '<g transform="translate(' + x + ' 0) scale(' + s + ')">' +
    '<path d="M22 20 Q32 9 42 20Z" fill="' + hat + '" stroke="#000"/><rect x="19" y="19" width="26" height="3" fill="' + hat + '" stroke="#000" stroke-width=".7"/><circle cx="32" cy="16" r="2" fill="#fff8a0"/>' +
    '<rect x="25" y="22" width="14" height="13" rx="3" fill="#c48d63" stroke="#000"/><rect x="28" y="26" width="2" height="2" fill="#111"/><rect x="34" y="26" width="2" height="2" fill="#111"/><rect x="29" y="31" width="6" height="1.5" fill="#6b3b22"/>' +
    '<path d="M20 36 H44 L46 58 H18Z" fill="' + coverall + '" stroke="#000"/><rect x="18" y="47" width="28" height="3" fill="#3a2a12"/><rect x="29" y="46" width="6" height="5" fill="#c9ccd2"/>' +
    '<rect x="19" y="40" width="26" height="2" fill="#eceff3" opacity=".8"/>' +
    '<rect x="13" y="37" width="7" height="16" rx="2" fill="' + coverall + '" stroke="#000"/><rect x="44" y="37" width="7" height="16" rx="2" fill="' + coverall + '" stroke="#000"/>' +
    '<rect x="13" y="52" width="7" height="5" fill="#f2c200" stroke="#000"/><rect x="44" y="52" width="7" height="5" fill="#f2c200" stroke="#000"/>' +
    '<rect x="21" y="58" width="9" height="5" fill="#2a2a2a"/><rect x="34" y="58" width="9" height="5" fill="#2a2a2a"/></g>';
}
const SVG = {
  dkorn: DKORN,
  tony: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="4" y="30" width="34" height="16" fill="#f28c28" stroke="#4a2600"/><rect x="38" y="33" width="20" height="13" fill="#f28c28" stroke="#4a2600"/><rect x="44" y="35" width="10" height="6" fill="#9fd8ff" stroke="#000" stroke-width=".6"/><rect x="4" y="38" width="54" height="2" fill="#fff" opacity=".7"/><circle cx="15" cy="48" r="5" fill="#1a1a1a" stroke="#999"/><circle cx="48" cy="48" r="5" fill="#1a1a1a" stroke="#999"/><path d="M12 30 L26 14 L33 14" stroke="#ddd" stroke-width="3" fill="none"/><rect x="31" y="8" width="11" height="8" fill="#ffd60a" stroke="#6a5200"/><circle cx="54" cy="16" r="8" fill="#ffd60a" stroke="#000" stroke-width="1.5"/><path d="M50.5 13 Q54 9 57 12.5 Q58 15 51 21 H58" fill="none" stroke="#000" stroke-width="2.2"/></svg>',
  ovn: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + lineman('#2f7bff', '#ffd60a', -8, 0.75) + lineman('#2fbf6a', '#ffffff', 24, 0.75) + '<path d="M16 9 L4 2 M40 9 L52 2" stroke="#fff8a0" stroke-width="2" opacity=".7"/></svg>',
  aid: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="5" y="29" width="34" height="16" rx="2" fill="#2aa8a0" stroke="#0d3d3a"/><rect x="38" y="33" width="20" height="12" fill="#2aa8a0" stroke="#0d3d3a"/><rect x="43" y="35" width="11" height="6" fill="#c8f4ff" stroke="#000" stroke-width=".6"/><rect x="5" y="37" width="53" height="2" fill="#f4efe0" opacity=".85"/><circle cx="16" cy="48" r="5" fill="#1a1a1a" stroke="#999"/><circle cx="47" cy="48" r="5" fill="#1a1a1a" stroke="#999"/><rect x="11" y="22" width="22" height="7" rx="1" fill="#1f6f6a" stroke="#0d3d3a"/><circle cx="22" cy="17" r="6" fill="none" stroke="#f2c200" stroke-width="2.2"/><circle cx="22" cy="17" r="2.2" fill="#f2c200"/><rect x="50" y="14" width="8" height="11" rx="1" fill="#ffd60a" stroke="#6a5200"/><rect x="52" y="11" width="4" height="3" fill="#fff8a0"/><path d="M50 20 h8" stroke="#6a5200" stroke-width=".8"/><circle cx="54" cy="19" r="1.4" fill="#fff36b"/></svg>',
  tonyClimb: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + lineman('#f28c28', '#ffd60a') + '</svg>',
  ovnClimb: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + lineman('#2f7bff', '#ffd60a') + '</svg>',
  aidClimb: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + lineman('#2aa8a0', '#f4efe0') + '</svg>'
};
const IMG = {};
for (const k in SVG) { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SVG[k]); IMG[k] = i; }

/* ---------- screens ---------- */
let cur = 'title';
function show(id) {
  if (cur === 'splice' && id !== 'splice' && SP.st) stopSurge(SP.st);
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'scr-' + id));
  cur = id; window.scrollTo(0, 0);
  if (id === 'log') renderLog();
}
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { beep(520, .05); show(g.dataset.go); } });

/* ---------- map generation ---------- */
const CREW_DEF = [
  { id: 'tony', name: 'Tony Two Trucks', short: 'TONY', move: 2, clears: ['debris'], ability: 'Moves 2 · tows debris', climb: 'tonyClimb' },
  { id: 'ovn', name: 'The Overnight Guys', short: 'OVERNIGHT', move: 1, clears: [], pair: true, ability: 'Pair · fixes 2 nearby', climb: 'ovnClimb' },
  { id: 'dkorn', name: 'Dkorn', short: 'DKORN', move: 1, clears: ['debris', 'tree', 'transformer'], ability: 'Clears trees + transformers', climb: 'dkorn' },
  { id: 'aid', name: 'Mutual Aid', short: 'MUTUAL', move: 3, clears: [], ability: 'Moves 3 · cannot clear', climb: 'aidClimb' }
];
const START = [[0, 6], [1, 6], [0, 5], [2, 6]];
const STORM_START = [[6, 0], [5, 0], [6, 1]];
const N8 = (x, y) => { const o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < H) o.push([a, b]); } return o; };
const N4 = (x, y) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < W && b < H);
const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function genMap(r, flags) {
  const grid = [];
  for (let y = 0; y < H; y++) { const row = []; for (let x = 0; x < W; x++) row.push({ x, y, road: false, house: -1, job: -1, haz: null, storm: false }); grid.push(row); }
  const rr = 2 + Math.floor(r() * 3), rc = 2 + Math.floor(r() * 3);
  for (let x = 0; x < W; x++) grid[rr][x].road = true;
  for (let y = 0; y < H; y++) grid[y][rc].road = true;
  const starts = flags.mutualAid ? START : START.slice(0, 3);
  const res = new Set(starts.concat([[1, 5], [2, 6]], STORM_START).map(p => p.join(',')));
  const jobs = [], nJobs = flags.jobs || 5;
  for (let g = 0; jobs.length < nJobs && g < 600; g++) {
    const x = Math.floor(r() * W), y = Math.floor(r() * H);
    if (res.has(x + ',' + y) || grid[y][x].job >= 0) continue;
    if (jobs.some(j => Math.abs(j.x - x) + Math.abs(j.y - y) < 2)) continue;
    jobs.push({ x, y, id: jobs.length, fixed: false, blown: false, houses: [], sparking: false, grade: null });
    grid[y][x].job = jobs.length - 1;
  }
  if (jobs.length < nJobs) return null;
  const houses = [];
  jobs.forEach((j, ji) => {
    const nb = shuffle(r, N8(j.x, j.y)).filter(([x, y]) => { const c = grid[y][x]; return !c.road && c.job < 0 && c.house < 0 && !res.has(x + ',' + y); });
    const n = 2 + (r() < 0.4 ? 1 : 0);
    for (const [x, y] of nb.slice(0, n)) { houses.push({ x, y, job: ji, lit: false }); grid[y][x].house = houses.length - 1; j.houses.push(houses.length - 1); }
  });
  if (jobs.some(j => j.houses.length < 1)) return null;
  jobs[1 + Math.floor(r() * (nJobs - 1))].blown = true;
  const place = (kind, n) => { for (let k = 0, g = 0; k < n && g < 400; g++) { const x = Math.floor(r() * W), y = Math.floor(r() * H), c = grid[y][x]; if (res.has(x + ',' + y) || c.job >= 0 || c.house >= 0 || c.haz) continue; c.haz = kind; k++; } };
  place('tree', 3); place('debris', 3);
  STORM_START.forEach(([x, y]) => grid[y][x].storm = true);
  return { grid, jobs, houses, rr, rc };
}

/* ---------- night state ---------- */
let S = null;
function newNight() {
  const tw = activeTwists(night);
  const r = rngFor('ns|' + night);
  let g = null; for (let i = 0; i < 60 && !g; i++) g = genMap(r, tw.flags);
  S = Object.assign(g, {
    flags: tw.flags, tonight: tw.tonight, turns: MAX_TURNS, turnNo: 1, shield: false, hot: tw.flags.hotStick || 0,
    overdrive: tw.flags.overdrive || 0, odFx: [],
    lifts: tw.flags.secondTruck || 0, liftOn: false, liftFx: null,
    coffee: tw.flags.coffeeRun || 0,
    ltnWarn: [], ltnFx: [], wind: null, windNext: null, hailWarn: [], hailFx: [], snowWarn: [], snowFx: [],
    stormRng: rngFor('storm|' + night), rows: [], sel: 0, over: false, climbN: 0, busy: false,
    stats: { cleanClimb: 0, cleanSplice: 0, falls: 0, cleared: 0 },
    crew: (tw.flags.mutualAid ? CREW_DEF : CREW_DEF.slice(0, 3)).map((d, i) => Object.assign({}, d, { x: START[i][0], y: START[i][1], steps: d.move, acted: false, odActive: false, stunned: false, cup: false }))
  });
  $('#crewBar').classList.toggle('four', S.crew.length > 3);
  const ltn = tw.flags.stormType === 'lightning';
  $('#mapCv').classList.toggle('ltn', ltn);
  $('#mapTwist').classList.toggle('ltn', ltn);
  if (ltn) pickLightningWarns();
  const windy = windOn();
  $('#mapCv').classList.toggle('windy', windy);
  $('#mapTwist').classList.toggle('windy', windy);
  if (windy) { S.wind = pickWind(null); S.windNext = pickWind(S.wind); }
  const hail = hailOn();
  if (hail) pickHailWarns();
  const snow = snowOn();
  $('#mapCv').classList.toggle('snowy', snow);
  if (snow) pickSnowWarns();
  hud(); renderCrew();
  msg('Tonight: <b>' + S.jobs.length + ' lines down</b>. ' +
    (tw.flags.stormType === 'fog' ? 'Fog is in: you only see 2 tiles around your crew, but downed poles blink through. ' : '') +
    (ltn ? 'Dry lightning is up: amber tiles strike next turn. Move off them, or fix a warned pole to ground it. ' : '') +
    (windy ? 'Wind is blowing <b>' + WIND[S.wind].name + '</b>: only tiles with arrows can flood with storm when you end the turn. ' : '') +
    (tw.flags.handLine ? 'The ground crew is on the hand line: catch 3 tool bags on a climb for a shield. ' : '') +
    (snow ? 'Snow squall tonight: the storm crawls 1 tile a turn, and the white marked tile drifts shut when you end the turn. Drifts block your crew and the storm. <b>Tony</b> or <b>Dkorn</b> can dig one out. ' : '') +
    (hail ? 'Hail squalls are coming: the pale marked tile takes a hail cell when you end the turn, unless a fixed pole shields it first. ' : '') +
    (tw.flags.twinStreamers ? 'Happy New Year! In the splice box, connecting one streamer wire connects its twin too. ' : '') +
    (tw.flags.fireworks ? 'Stray fireworks are stuck on the poles: a dud whistles in one lane, then bursts. Climb past a dud before it bursts, or switch lanes. ' : '') +
    (tw.flags.frostBox ? 'Deep freeze tonight: in every splice box, two far ends are iced over. Tap a ❄ end once to chip it clear before you match it. ' : '') +
    (tw.flags.springSteps ? 'Spring steps are bolted to the poles: climb onto a purple spring plate to spring upward and knock sparks and branches aside. ' : '') +
    (S.coffee ? 'Coffee Run: <b>' + S.coffee + ' cups</b> tonight. When a crew member is done for the turn, tap them, then COFFEE RUN to send them back out. ' : '') +
    (S.lifts ? 'Tony’s second truck is out: <b>' + S.lifts + ' rides</b> tonight. Pick a crew member, tap SECOND TRUCK, then an open tile beside Tony. ' : '') +
    'Tap a crew member to start.');
  mapChip();
}
const cell = (x, y) => S.grid[y][x];
const crewAt = (x, y) => S.crew.find(c => c.x === x && c.y === y);
const stormCount = () => S.grid.flat().filter(c => c.storm).length;
const litCount = () => S.houses.filter(h => h.lit).length;
const isProtected = (x, y) => S.jobs.some(j => j.fixed && Math.max(Math.abs(j.x - x), Math.abs(j.y - y)) <= 1);

function reach(c) {
  const out = new Map(); if (c.acted || c.steps <= 0) return out;
  const q = [[c.x, c.y, 0]], seen = new Set([c.x + ',' + c.y]);
  while (q.length) {
    const [x, y, d] = q.shift();
    if (d >= c.steps) continue;
    for (const [a, b] of N4(x, y)) {
      const k = a + ',' + b; if (seen.has(k)) continue; seen.add(k);
      const t = cell(a, b); if (t.haz) continue;
      const o = crewAt(a, b); if (!o) out.set(k, d + 1);
      q.push([a, b, d + 1]);
    }
  }
  return out;
}
/* Shortest walk the crew actually takes (same rules as reach: 4-way, hazards block). */
function stepPath(x0, y0, x1, y1) {
  const goal = x1 + ',' + y1, prev = new Map(), q = [[x0, y0]];
  prev.set(x0 + ',' + y0, '');
  while (q.length) {
    const [x, y] = q.shift();
    if (x === x1 && y === y1) break;
    for (const [a, b] of N4(x, y)) {
      const k = a + ',' + b;
      if (prev.has(k) || cell(a, b).haz) continue;
      prev.set(k, x + ',' + y);
      q.push([a, b]);
    }
  }
  if (!prev.has(goal)) return [[x0, y0], [x1, y1]];
  const path = [];
  let k = goal;
  while (k) {
    const [a, b] = k.split(',').map(Number);
    path.push([a, b]);
    k = prev.get(k);
  }
  path.reverse();
  return path;
}
function sweepStorm(x0, y0, x1, y1) {
  const path = stepPath(x0, y0, x1, y1);
  const t0 = performance.now();
  let n = 0;
  for (const [a, b] of path) {
    const tile = cell(a, b);
    if (tile.storm) { tile.storm = false; n++; }
    S.odFx.push({ x: a, y: b, t0 });
  }
  return n;
}
function fixTargets(c) { if (c.acted) return []; return S.jobs.filter(j => !j.fixed && !j.blown && man(c, j) <= 1); }
function clearTargets(c) {
  if (c.acted) return [];
  const out = [];
  for (const [x, y] of [[c.x, c.y]].concat(N4(c.x, c.y))) {
    const t = cell(x, y);
    if (t.haz && c.clears.includes(t.haz === 'drift' ? 'debris' : t.haz)) out.push({ x, y, kind: t.haz === 'drift' ? 'snowdrift' : t.haz });
    if (t.job >= 0 && S.jobs[t.job].blown && c.clears.includes('transformer')) out.push({ x, y, kind: 'transformer' });
  }
  return out;
}

/* ---------- HUD / crew bar ---------- */
function hud() {
  $('#hTurns').textContent = S.turns;
  $('#hLights').textContent = litCount() + '/' + S.houses.length;
  $('#hStorm').style.width = Math.min(100, stormCount() / STORM_LIMIT * 100) + '%';
  const c = S.crew[S.sel];
  $('#fixBtn').disabled = S.over || !c || !fixTargets(c).length;
  $('#clearBtn').disabled = S.over || !c || !clearTargets(c).length;
  const od = $('#odBtn');
  if (od) {
    const show = !!(c && S.overdrive > 0 && !c.acted && !c.odActive && !S.over && !S.busy);
    od.hidden = !show;
    $('#odN').textContent = S.overdrive;
  }
  const lb = $('#liftBtn');
  if (lb) {
    lb.hidden = !(S.lifts > 0 && !S.over);
    lb.disabled = !canLift(c);
    lb.setAttribute('aria-pressed', S.liftOn ? 'true' : 'false');
    $('#liftN').textContent = S.lifts;
  }
  const cb = $('#coffeeBtn');
  if (cb) {
    cb.hidden = !(S.coffee > 0 && !S.over);
    cb.disabled = !canCoffee(c);
    $('#coffeeN').textContent = S.coffee;
  }
  const keys = $('#mapKeys');
  if (keys) keys.textContent = 'Keys: ' + S.crew.map((_, i) => i + 1).join(' ') + ' crew · arrows move · F fix · C clear' + (S.overdrive > 0 ? ' · O overdrive' : '') + (S.lifts > 0 ? ' · T second truck' : '') + (S.coffee > 0 ? ' · R coffee run' : '') + ' · E end turn';
}
function renderCrew() {
  $('#crewBar').innerHTML = S.crew.map((c, i) =>
    '<button class="cb' + (i === S.sel ? ' sel' : '') + (c.acted ? ' done' : '') + (c.odActive ? ' od' : '') + (c.cup ? ' cup' : '') + '" data-crew="' + i + '"><span class="ci">' + SVG[c.id] + '</span>' + (i + 1) + ' ' + c.short +
    '<em>' + (c.acted ? 'done' : (c.odActive ? 'Overdrive · +2 steps' : (c.cup ? '☕ back out' : c.ability))) + '</em></button>').join('');
  hud();
}
$('#crewBar').addEventListener('click', e => { const b = e.target.closest('[data-crew]'); if (b) selectCrew(+b.dataset.crew); });
let msgT = 0;
function msg(h) { $('#mapMsg').innerHTML = h; }
function selectCrew(i) {
  if (S.over || S.busy) return;
  S.liftOn = false;
  S.sel = i; beep(440 + i * 80, .05); const c = S.crew[i];
  const bits = [];
  if (c.acted) bits.push(c.name + ' is done this turn.' + (canCoffee(c) ? ' Tap <b>☕ COFFEE RUN</b> to send them back out.' : ''));
  else {
    if (c.odActive) bits.push('Overdrive is on.');
    if (c.steps > 0) bits.push('Move up to <b>' + c.steps + '</b>.');
    if (fixTargets(c).length) bits.push('<b>FIX</b> the pole next to you.');
    if (clearTargets(c).length) bits.push('<b>CLEAR</b> the ' + clearTargets(c)[0].kind + '.');
    if (bits.length === 0) bits.push('Nothing to do here. End the turn.');
  }
  msg('<b>' + c.name + '</b>: ' + bits.join(' '));
  renderCrew();
}

/* ---------- map input ---------- */
const mcv = $('#mapCv'), mctx = mcv.getContext('2d');
mcv.addEventListener('pointerdown', e => {
  if (cur !== 'map' || S.over || S.busy) return;
  const r = mcv.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  tapTile(x, y);
});
function tapTile(x, y) {
  const c = S.crew[S.sel];
  if (S.liftOn) {
    if (liftSpots(c).some(([a, b]) => a === x && b === y)) { rideTo(c, x, y); return; }
    S.liftOn = false; hud();
    if (!crewAt(x, y)) { msg('Ride called off. No truck ride used.'); return; }
  }
  const o = crewAt(x, y);
  if (o && o !== c) { selectCrew(S.crew.indexOf(o)); return; }
  const rch = reach(c), k = x + ',' + y;
  if (rch.has(k)) { moveCrew(c, x, y, rch.get(k)); return; }
  const ct = clearTargets(c).find(t => t.x === x && t.y === y);
  if (ct) { doClear(c, ct); return; }
  const ft = fixTargets(c).find(j => j.x === x && j.y === y);
  if (ft) { doFix(c, ft); return; }
  const t = cell(x, y);
  if (t.job >= 0 && !S.jobs[t.job].fixed) msg(S.jobs[t.job].blown ? 'That transformer is blown. Only <b>Dkorn</b> can clear it.' : 'Get next to that pole, then tap it to fix.');
  else if (t.haz === 'tree') msg('A fallen tree. Only <b>Dkorn</b> can move it.');
  else if (t.haz === 'debris') msg('Debris. <b>Tony</b> or <b>Dkorn</b> can clear it.');
  else if (t.haz === 'drift') msg('A snowdrift. It blocks your crew and the storm. <b>Tony</b> or <b>Dkorn</b> can dig it out.');
  else if (snowAt(x, y)) msg('Snow mark: this tile drifts shut when you end the turn, unless someone is standing on it or a fixed pole is right next to it.');
  else if (hailAt(x, y)) msg('Hail mark: a squall drops a hail cell here when you end the turn. Fix a pole next to it to shield it.');
  else if (warnedAt(x, y)) msg('Amber warning: this tile will be struck next turn. Move off it, or fix a pole here to ground the strike.');
  else beep(160, .05);
}
function moveCrew(c, x, y, d) {
  let pushed = 0;
  if (c.odActive) pushed = sweepStorm(c.x, c.y, x, y);
  c.x = x; c.y = y; c.steps -= d; beep(330, .05, 'triangle');
  selectCrew(S.sel);
  if (pushed > 0) msg('<b>' + c.name + '</b> pushes the storm back off <b>' + pushed + '</b> tile' + (pushed === 1 ? '' : 's') + '.');
}
function overdrive() {
  if (cur !== 'map' || !S || S.over || S.busy) return;
  const c = S.crew[S.sel];
  if (!c || c.acted || c.odActive || !(S.overdrive > 0)) return;
  S.overdrive--;
  c.odActive = true; S.liftOn = false;
  c.steps += 2;
  beep(1180, .1, 'square');
  renderCrew();
  msg('<b>OVERDRIVE.</b> ' + c.name + ' gets <b>+2 steps</b> this turn and pushes the storm off tiles they cross. <b>' + S.overdrive + '</b> charge' + (S.overdrive === 1 ? '' : 's') + ' left.');
}
/* Coffee Run (Jan 2): a cup sends a crew member who is done this turn back out with a fresh walk and one more job.
   One cup per crew member per turn, so it can't be chained. */
function canCoffee(c) { return !!(c && S.coffee > 0 && !S.over && !S.busy && c.acted && !c.cup); }
function coffeeRun() {
  if (cur !== 'map' || !S || S.over || S.busy) return;
  const c = S.crew[S.sel];
  if (!canCoffee(c)) { if (c && S.coffee > 0) msg(c.cup ? c.name + ' already had a cup this turn.' : c.name + ' is still working. Coffee is for crew who are done this turn.'); return; }
  S.coffee--; c.cup = true; c.acted = false; c.stunned = false; c.steps = c.move; S.liftOn = false;
  beep(520, .08, 'triangle'); setTimeout(() => beep(780, .1, 'triangle'), 90);
  renderCrew();
  msg('<b>COFFEE RUN.</b> ' + c.name + ' is back out: move up to <b>' + c.steps + '</b> and take one more job. <b>' + S.coffee + '</b> cup' + (S.coffee === 1 ? '' : 's') + ' left.');
}
/* Second Truck: Tony's other truck drives any other crew member to an open tile right beside Tony. The ride uses up their walk, not their job. */
function liftSpots(c) {
  const tony = S.crew.find(k => k.id === 'tony');
  if (!c || !tony || c === tony) return [];
  return N4(tony.x, tony.y).filter(([x, y]) => !cell(x, y).haz && !crewAt(x, y));
}
function canLift(c) { return !!(c && S.lifts > 0 && !S.over && !S.busy && !c.acted && liftSpots(c).length); }
function toggleLift() {
  if (cur !== 'map' || !S || S.over || S.busy || !(S.lifts > 0)) return;
  const c = S.crew[S.sel];
  if (S.liftOn) { selectCrew(S.sel); return; }
  if (c.id === 'tony') { msg('Tony drives his own truck. Pick someone else for the ride.'); return; }
  if (!canLift(c)) { msg(c.acted ? c.name + ' is done this turn.' : 'No open tile beside Tony. Move him first.'); return; }
  S.liftOn = true; beep(700, .08, 'square'); hud();
  msg('<b>SECOND TRUCK.</b> Where should it drop ' + c.name + '? Tap a <b>green tile</b> beside Tony.');
}
function rideTo(c, x, y) {
  S.liftFx = { id: c.id, x0: c.x, y0: c.y, x1: x, y1: y, t0: performance.now() };
  S.lifts--; c.x = x; c.y = y; c.steps = 0;
  selectCrew(S.sel); beep(240, .14, 'sawtooth');
  const job = fixTargets(c).length ? ' <b>FIX</b> the pole next to you.' : clearTargets(c).length ? ' <b>CLEAR</b> the ' + clearTargets(c)[0].kind + '.' : '';
  msg('<b>' + c.name + '</b> hopped out beside Tony.' + job + ' <b>' + S.lifts + '</b> ride' + (S.lifts === 1 ? '' : 's') + ' left tonight.');
}
function drawLift(ctx, now, t, reduce) {
  if (S.liftOn && !S.over) for (const [x, y] of liftSpots(S.crew[S.sel])) {
    const px = x * T, py = y * T;
    ctx.fillStyle = 'rgba(124,255,107,' + (reduce ? 0.3 : 0.24 + 0.12 * Math.sin(t * 6)) + ')'; ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = '#7cff6b'; ctx.lineWidth = 3; ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
    ctx.fillStyle = '#05040c'; ctx.beginPath(); ctx.moveTo(px + 13, py + 17); ctx.lineTo(px + 35, py + 17); ctx.lineTo(px + 24, py + 35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7cff6b'; ctx.beginPath(); ctx.moveTo(px + 17, py + 19); ctx.lineTo(px + 31, py + 19); ctx.lineTo(px + 24, py + 31); ctx.closePath(); ctx.fill();
  }
  const fx = S.liftFx; if (!fx) return;
  const p = reduce ? 1 : (now - fx.t0) / 550;
  if (p >= 1) { S.liftFx = null; return; }
  const e = Math.max(0, p), x = (fx.x0 + (fx.x1 - fx.x0) * e) * T, y = (fx.y0 + (fx.y1 - fx.y0) * e) * T;
  if (IMG.tony.complete) ctx.drawImage(IMG.tony, x + 1, y + 1 - Math.abs(Math.sin(p * 18)) * 2, 46, 46);
}
function doClear(c, t) {
  if (t.kind === 'transformer') S.jobs[cell(t.x, t.y).job].blown = false; else cell(t.x, t.y).haz = null;
  S.stats.cleared++; beep(200, .12, 'sawtooth'); actDone(c);
  msg('<b>' + c.name + '</b> cleared the ' + t.kind + '.');
}
function actDone(c) {
  c.acted = true; c.steps = 0; c.odActive = false; S.liftOn = false; renderCrew();
  if (checkEnd()) return;
  if (S.crew.every(k => k.acted)) {
    if (S.coffee > 0 && S.crew.some(k => !k.cup)) { setTimeout(() => { if (!S.over && cur === 'map' && S.crew.every(k => k.acted)) msg(($('#mapMsg').innerHTML || '') + ' Everyone is done. Pour a <b>☕ COFFEE RUN</b> for someone, or <b>END TURN</b>.'); }, 60); }
    else setTimeout(() => { if (!S.over) endTurn(); }, 450);
  }
  else { const n = S.crew.findIndex(k => !k.acted); if (n >= 0) S.sel = n; renderCrew(); }
}
function endTurn() {
  if (S.over || S.busy) return;
  S.liftOn = false;
  const strike = S.flags.stormType === 'lightning' ? strikeLightning() : null;
  const hail = hailOn() ? dropHail() : null;
  const snow = snowOn() ? dropSnow() : null;
  const blow = windOn() ? blowStorm() : '';
  if (!blow) spreadStorm();
  S.turns--; S.turnNo++;
  S.crew.forEach(c => {
    const stunned = !!c.stunned;
    c.acted = stunned; c.steps = stunned ? 0 : c.move; c.odActive = false; c.stunned = false; c.cup = false;
  });
  if (S.flags.stormType === 'lightning') pickLightningWarns();
  if (hailOn()) pickHailWarns();
  if (snowOn()) pickSnowWarns();
  S.sel = S.crew.findIndex(k => !k.acted); if (S.sel < 0) S.sel = 0;
  beep(90, .25, 'sawtooth');
  renderCrew();
  if (!checkEnd()) {
    const bits = ['Turn ' + S.turnNo + '. ' + (blow || 'The storm spreads.') + ' <b>' + S.turns + '</b> turns left.'];
    if (hail) bits.unshift(hail.line);
    if (snow && snow.line) bits.unshift(snow.line);
    if (snowOn() && S.snowWarn.length) bits.push('The white tile is marked to drift shut.');
    if (hailOn() && S.hailWarn.length) bits.push('The pale tile is marked for hail.');
    if (strike && strike.hits.length) bits.unshift(strike.line);
    if (S.flags.stormType === 'lightning' && S.ltnWarn.length) bits.push('Amber tiles will strike next turn.');
    msg(bits.join(' '));
  }
}
/* Shifting Wind: the storm only moves downwind, and the next heading is always forecast. */
const WIND = {
  W: { d: [-1, 0], name: 'west', arrow: '←' }, S: { d: [0, 1], name: 'south', arrow: '↓' },
  E: { d: [1, 0], name: 'east', arrow: '→' }, N: { d: [0, -1], name: 'north', arrow: '↑' }
};
const WIND_SPREAD = 3;
function windOn() { return !!(S && S.flags && S.flags.stormType === 'wind'); }
/* Every tile the storm could take on this heading: clear, unshielded, with storm right behind it. */
function windTiles(h) {
  if (!WIND[h]) return [];
  const [dx, dy] = WIND[h].d;
  return S.grid.flat().filter(c => {
    const bx = c.x - dx, by = c.y - dy;
    return !c.storm && !isProtected(c.x, c.y) && bx >= 0 && by >= 0 && bx < W && by < H && cell(bx, by).storm;
  });
}
/* The wind always shifts: never the same heading twice in a row. */
function pickWind(prev) {
  const all = Object.keys(WIND).filter(h => h !== prev), live = all.filter(h => windTiles(h).length);
  return pick(S.stormRng, live.length ? live : all);
}
function mapChip() {
  $('#mapTwist').textContent = '⚡ ' + S.tonight.title + (windOn() ? ' · now ' + WIND[S.wind].arrow + ' ' + WIND[S.wind].name + ' · next ' + WIND[S.windNext].arrow + ' ' + WIND[S.windNext].name : '');
}
function blowStorm() {
  const hit = shuffle(S.stormRng, windTiles(S.wind)).slice(0, WIND_SPREAD);
  hit.forEach(c => { c.storm = true; if (c.job >= 0 && !S.jobs[c.job].fixed) S.jobs[c.job].sparking = true; });
  const blew = WIND[S.wind].name;
  S.wind = S.windNext; S.windNext = pickWind(S.wind);
  mapChip();
  return (hit.length ? 'The storm blows ' + blew + ' over <b>' + hit.length + '</b> tile' + (hit.length === 1 ? '' : 's') + '.' : 'The wind blows ' + blew + ' and finds nothing to take.') +
    ' Now it turns <b>' + WIND[S.wind].name + '</b>.';
}
function drawWind(ctx, t, reduce) {
  const [dx, dy] = WIND[S.wind].d;
  for (const c of windTiles(S.wind)) {
    const slide = reduce ? 0 : ((t * 14) % 10) - 5;
    const cx = c.x * T + 24 + dx * slide, cy = c.y * T + 24 + dy * slide;
    ctx.fillStyle = 'rgba(126,200,255,.14)'; ctx.fillRect(c.x * T, c.y * T, T, T);
    for (const [w, col] of [[6, 'rgba(5,4,12,.8)'], [3, '#9fdcff']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (const o of [-6, 5]) {
        const ax = cx + dx * o, ay = cy + dy * o;
        ctx.moveTo(ax - dx * 6 - dy * 8, ay - dy * 6 - dx * 8); ctx.lineTo(ax, ay); ctx.lineTo(ax - dx * 6 + dy * 8, ay - dy * 6 + dx * 8);
      }
      ctx.stroke();
    }
  }
}
function spreadStorm() {
  const ice = S.flags.stormType === 'ice';
  const slow = ice || S.flags.stormType === 'lightning' || S.flags.stormType === 'hail' || S.flags.stormType === 'snow';
  const n = slow ? 1 : 2;
  for (let k = 0; k < n; k++) {
    const cand = S.grid.flat().filter(c => !c.storm && c.haz !== 'drift' && !isProtected(c.x, c.y) && N4(c.x, c.y).some(([a, b]) => cell(a, b).storm));
    if (!cand.length) break;
    const c = pick(S.stormRng, cand); c.storm = true;
    if (c.job >= 0 && !S.jobs[c.job].fixed) S.jobs[c.job].sparking = true;
    if (ice && !c.haz && c.job < 0 && c.house < 0 && !crewAt(c.x, c.y) && S.stormRng() < 0.5) c.haz = 'debris';
  }
}
/* Hail Squall: one pale tile is marked a turn ahead; when the turn ends a hail cell drops there and seeds
   storm away from the front, unless a fixed pole shields it. The main front spreads slower, 1 tile a turn. */
function hailOn() { return !!(S && S.flags && S.flags.stormType === 'hail'); }
function hailAt(x, y) { return hailOn() && !!(S.hailWarn && S.hailWarn.some(w => w.x === x && w.y === y)); }
function pickHailWarns() {
  if (!hailOn()) { S.hailWarn = []; return; }
  const open = S.grid.flat().filter(c => !c.storm && !isProtected(c.x, c.y) && !(c.job >= 0 && S.jobs[c.job].fixed));
  if (!open.length) { S.hailWarn = []; return; }
  /* Prefer tiles away from the front, so hail seeds a new patch instead of just feeding the edge. */
  const far = open.filter(c => !N8(c.x, c.y).some(([a, b]) => cell(a, b).storm));
  const pool = far.length ? far : open;
  /* Lean toward tiles near a downed pole, so the marks matter and shielding them is a real choice. */
  const nearJob = pool.filter(c => S.jobs.some(j => !j.fixed && Math.max(Math.abs(j.x - c.x), Math.abs(j.y - c.y)) <= 2));
  const c = pick(S.stormRng, nearJob.length && S.stormRng() < 0.7 ? nearJob : pool);
  S.hailWarn = [{ x: c.x, y: c.y }];
}
function dropHail() {
  const warns = (S.hailWarn || []).slice();
  const t0 = performance.now();
  let landed = 0, shielded = 0, pole = false;
  for (const w of warns) {
    const tile = cell(w.x, w.y);
    S.hailFx.push({ x: w.x, y: w.y, t0 });
    if (tile.storm || isProtected(w.x, w.y)) { shielded++; continue; }
    tile.storm = true; landed++;
    if (tile.job >= 0 && !S.jobs[tile.job].fixed) { S.jobs[tile.job].sparking = true; pole = true; }
  }
  S.hailWarn = [];
  if (landed) beep(1900, .06, 'triangle');
  let line = '';
  if (landed) line = '<b>Hail squall!</b> A hail cell drops on the marked tile' + (pole ? ', right on a downed pole' : '') + '.';
  else if (shielded) line = '<b>Hail squall!</b> The marked tile was shielded, so the hail bounced off.';
  return { landed, shielded, line };
}
function drawHailWarn(ctx, t, reduce) {
  for (const w of S.hailWarn || []) {
    const px = w.x * T, py = w.y * T;
    const pulse = reduce ? 0.3 : 0.2 + 0.12 * Math.sin(t * 7);
    ctx.fillStyle = 'rgba(214,236,255,' + pulse + ')'; ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = '#e6f4ff'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.strokeRect(px + 3, py + 3, T - 6, T - 6); ctx.setLineDash([]);
    ctx.fillStyle = '#f4fbff'; ctx.strokeStyle = 'rgba(40,70,110,.8)'; ctx.lineWidth = 1;
    for (const [hx, hy] of [[12, 12], [34, 14], [14, 35], [35, 34], [24, 24]]) {
      const bob = reduce ? 0 : Math.sin(t * 5 + hx) * 1.5;
      ctx.beginPath(); ctx.arc(px + hx, py + hy + bob, 3, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
}
function drawHailFx(ctx, now) {
  if (!S.hailFx || !S.hailFx.length) return;
  let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const life = reduce ? 280 : 560;
  S.hailFx = S.hailFx.filter(fx => now - fx.t0 < life);
  for (const fx of S.hailFx) {
    const px = fx.x * T, py = fx.y * T, a = 1 - (now - fx.t0) / life;
    ctx.fillStyle = 'rgba(230,244,255,' + (0.6 * a) + ')'; ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * a) + ')'; ctx.lineWidth = 3; ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
  }
}
/* Snow Squall: the front crawls 1 tile a turn. One off-road tile is marked a turn ahead; when the turn ends it
   drifts shut (blocks walking and the storm) unless crew stands on it or a fixed pole shields it.
   Roads never drift, so every pole stays reachable. Tony and Dkorn dig drifts out like debris. */
function snowOn() { return !!(S && S.flags && S.flags.stormType === 'snow'); }
function snowAt(x, y) { return snowOn() && !!(S.snowWarn && S.snowWarn.some(w => w.x === x && w.y === y)); }
function snowOpen(c) { return !c.storm && !c.road && !c.haz && c.job < 0 && c.house < 0 && !isProtected(c.x, c.y) && !STORM_START.some(([a, b]) => a === c.x && b === c.y); }
function pickSnowWarns() {
  if (!snowOn()) { S.snowWarn = []; return; }
  const open = S.grid.flat().filter(c => snowOpen(c) && !crewAt(c.x, c.y));
  if (!open.length) { S.snowWarn = []; return; }
  /* Lean toward the storm's side so a drift can be a wall worth keeping, and away from the crew's feet. */
  const nearFront = open.filter(c => N8(c.x, c.y).some(([a, b]) => cell(a, b).storm));
  const c = pick(S.stormRng, nearFront.length && S.stormRng() < 0.6 ? nearFront : open);
  S.snowWarn = [{ x: c.x, y: c.y }];
}
function dropSnow() {
  const warns = (S.snowWarn || []).slice();
  const t0 = performance.now();
  let landed = 0, stomped = 0;
  for (const w of warns) {
    const tile = cell(w.x, w.y);
    S.snowFx.push({ x: w.x, y: w.y, t0 });
    if (crewAt(w.x, w.y) || !snowOpen(tile)) { stomped++; continue; }
    tile.haz = 'drift'; landed++;
  }
  S.snowWarn = [];
  if (landed) beep(620, .1, 'triangle', .03);
  let line = '';
  if (landed) line = '<b>Snow squall!</b> The marked tile drifts shut.';
  else if (stomped) line = '<b>Snow squall!</b> The marked tile was covered, so the snow blew on by.';
  return { landed, stomped, line };
}
function drawSnowWarn(ctx, t, reduce) {
  for (const w of S.snowWarn || []) {
    const px = w.x * T, py = w.y * T;
    const pulse = reduce ? 0.28 : 0.18 + 0.12 * Math.sin(t * 6);
    ctx.fillStyle = 'rgba(255,255,255,' + pulse + ')'; ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([2, 4]); ctx.strokeRect(px + 3, py + 3, T - 6, T - 6); ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    for (const [fx, fy] of [[10, 9], [30, 12], [18, 26], [37, 30], [12, 38], [26, 40]]) {
      const fall = reduce ? 0 : ((t * 12 + fx) % 8) - 4;
      ctx.fillRect(px + fx, py + fy + fall, 2, 2);
    }
  }
}
function drawDrift(ctx, px, py) {
  ctx.fillStyle = '#b9c7d6'; ctx.beginPath(); ctx.moveTo(px + 4, py + 40); ctx.quadraticCurveTo(px + 14, py + 18, px + 26, py + 24); ctx.quadraticCurveTo(px + 38, py + 14, px + 44, py + 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.moveTo(px + 8, py + 38); ctx.quadraticCurveTo(px + 16, py + 22, px + 26, py + 28); ctx.quadraticCurveTo(px + 36, py + 20, px + 40, py + 38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(px + 14, py + 28, 6, 2); ctx.fillRect(px + 28, py + 26, 5, 2);
}
function drawSnowFx(ctx, now) {
  if (!S.snowFx || !S.snowFx.length) return;
  let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const life = reduce ? 280 : 600;
  S.snowFx = S.snowFx.filter(fx => now - fx.t0 < life);
  for (const fx of S.snowFx) {
    const a = 1 - (now - fx.t0) / life;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * a) + ')'; ctx.fillRect(fx.x * T, fx.y * T, T, T);
  }
}
function lightningOn() { return !!(S && S.flags && S.flags.stormType === 'lightning'); }
function warnedAt(x, y) { return !!(S.ltnWarn && S.ltnWarn.some(w => w.x === x && w.y === y)); }
function pickLightningWarns() {
  if (!lightningOn()) { S.ltnWarn = []; return; }
  const cand = S.grid.flat().filter(c => {
    if (isProtected(c.x, c.y)) return false;
    if (c.job >= 0 && S.jobs[c.job].fixed) return false;
    if (c.storm) return false;
    return true;
  });
  if (!cand.length) { S.ltnWarn = []; return; }
  const open = cand.filter(c => c.job < 0);
  const poles = cand.filter(c => c.job >= 0 && !S.jobs[c.job].fixed);
  const pool = shuffle(S.stormRng, (open.length ? open : cand).concat(poles.length && S.stormRng() < 0.45 ? poles : []));
  const n = Math.min(cand.length, 1 + (S.stormRng() < 0.55 ? 1 : 0));
  const picked = [];
  for (const c of pool) {
    if (picked.length >= n) break;
    if (picked.some(p => p.x === c.x && p.y === c.y)) continue;
    picked.push({ x: c.x, y: c.y });
  }
  if (!picked.length) picked.push({ x: cand[0].x, y: cand[0].y });
  S.ltnWarn = picked;
}
function groundLightning(x, y) {
  if (!lightningOn() || !S.ltnWarn || !S.ltnWarn.length) return false;
  const before = S.ltnWarn.length;
  S.ltnWarn = S.ltnWarn.filter(w => !(w.x === x && w.y === y));
  return S.ltnWarn.length < before;
}
function strikeLightning() {
  const warns = (S.ltnWarn || []).slice();
  const hits = [], jolted = [], debris = [];
  const t0 = performance.now();
  for (const w of warns) {
    const tile = cell(w.x, w.y);
    S.ltnFx.push({ x: w.x, y: w.y, t0 });
    hits.push(w);
    const crew = S.crew.filter(k => k.x === w.x && k.y === w.y);
    if (crew.length) {
      crew.forEach(k => { k.stunned = true; jolted.push(k.short); });
      S.turns -= 1;
    } else if (!tile.haz && tile.job < 0 && tile.house < 0) {
      tile.haz = 'debris';
      debris.push(w);
    }
  }
  S.ltnWarn = [];
  if (hits.length) beep(1400, .08, 'sawtooth');
  let line = hits.length ? '<b>Lightning strike!</b>' : '';
  if (debris.length) line += ' Debris drops on ' + debris.length + ' empty tile' + (debris.length === 1 ? '' : 's') + '.';
  if (jolted.length) line += ' ' + jolted.join(' and ') + ' jolted: <b>-1 turn</b>, stunned next turn.';
  if (hits.length && !debris.length && !jolted.length) line += ' The warned tile flashes, but nothing was standing there.';
  return { hits, jolted, debris, line };
}
function checkEnd() {
  if (S.over) return true;
  if (S.jobs.every(j => j.fixed)) { endNight(true, 'Every light in the valley is back on.'); return true; }
  if (stormCount() >= STORM_LIMIT) { endNight(false, 'The storm swallowed the valley.'); return true; }
  if (S.turns <= 0) { endNight(false, 'Out of turns. The clock still says 12:49.'); return true; }
  hud(); return false;
}

/* ---------- keyboard ---------- */
window.addEventListener('keydown', e => {
  if (cur === 'map' && S && !S.over && !S.busy) {
    const c = S.crew[S.sel];
    if (e.key >= '1' && e.key <= String(S.crew.length)) selectCrew(+e.key - 1);
    else if (/^Arrow/.test(e.key)) {
      e.preventDefault();
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      const from = S.liftOn ? S.crew.find(k => k.id === 'tony') : c; /* on a ride, arrows pick the side of Tony's truck */
      const x = from.x + d[0], y = from.y + d[1];
      if (x >= 0 && y >= 0 && x < W && y < H) tapTile(x, y);
    }
    else if (e.key === 'f' || e.key === 'F') $('#fixBtn').click();
    else if (e.key === 'c' || e.key === 'C') $('#clearBtn').click();
    else if ((e.key === 'o' || e.key === 'O') && !e.repeat) overdrive();
    else if ((e.key === 't' || e.key === 'T') && !e.repeat) toggleLift();
    else if ((e.key === 'r' || e.key === 'R') && !e.repeat) coffeeRun();
    else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') endTurn();
  }
});
$('#fixBtn').onclick = () => { const c = S.crew[S.sel], t = fixTargets(c)[0]; if (t) doFix(c, t); };
$('#clearBtn').onclick = () => { const c = S.crew[S.sel], t = clearTargets(c)[0]; if (t) doClear(c, t); };
$('#odBtn').onclick = () => overdrive();
$('#liftBtn').onclick = () => toggleLift();
$('#coffeeBtn').onclick = () => coffeeRun();
$('#endBtn').onclick = () => endTurn();

/* ---------- map drawing ---------- */
function drawMap(now) {
  const ctx = mctx; ctx.setTransform(MS, 0, 0, MS, 0, 0); ctx.imageSmoothingEnabled = false;
  const t = now / 1000, c = S.crew[S.sel];
  let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const rch = S.over || S.liftOn ? new Map() : reach(c);
  const tgt = S.over || S.liftOn ? [] : fixTargets(c).map(j => j.x + ',' + j.y).concat(clearTargets(c).map(k => k.x + ',' + k.y));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = cell(x, y), px = x * T, py = y * T;
    ctx.fillStyle = g.road ? '#1d1b26' : '#0d1a13'; ctx.fillRect(px, py, T, T);
    if (g.road) {
      ctx.fillStyle = '#6b5a1a';
      if (y === S.rr) for (let i = 4; i < T; i += 14) ctx.fillRect(px + i, py + 23, 7, 2);
      if (x === S.rc) for (let i = 4; i < T; i += 14) ctx.fillRect(px + 23, py + i, 2, 7);
    } else { ctx.fillStyle = '#16301f'; for (let i = 0; i < 5; i++) ctx.fillRect(px + ((x * 13 + y * 7 + i * 11) % 44), py + ((x * 5 + y * 17 + i * 19) % 44), 2, 2); }
    if (isProtected(x, y)) { ctx.fillStyle = 'rgba(255,214,10,.08)'; ctx.fillRect(px, py, T, T); }
    if (g.house >= 0) drawHouse(ctx, px, py, S.houses[g.house].lit, t);
    if (g.job >= 0) drawPole(ctx, px, py, S.jobs[g.job], t);
    if (g.haz === 'tree') drawTree(ctx, px, py);
    if (g.haz === 'debris') drawDebris(ctx, px, py);
    if (g.haz === 'drift') drawDrift(ctx, px, py);
    if (g.storm) {
      ctx.fillStyle = 'rgba(96,36,190,' + (0.42 + 0.08 * Math.sin(t * 3 + x + y)) + ')'; ctx.fillRect(px, py, T, T);
      ctx.strokeStyle = 'rgba(170,190,255,.35)'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) { const rx = px + ((i * 13 + Math.floor(t * 40)) % 44), ry = py + ((i * 23 + Math.floor(t * 90)) % 40); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 8); ctx.stroke(); }
      if (((x * 7 + y * 3 + Math.floor(t * 2)) % 11) === 0) { ctx.fillStyle = '#fff36b'; ctx.beginPath(); ctx.moveTo(px + 28, py + 6); ctx.lineTo(px + 18, py + 26); ctx.lineTo(px + 25, py + 26); ctx.lineTo(px + 19, py + 42); ctx.lineTo(px + 32, py + 20); ctx.lineTo(px + 25, py + 20); ctx.closePath(); ctx.fill(); }
    }
    if (S.flags.stormType === 'fog' && !S.over && !S.crew.some(m => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 2)) {
      ctx.fillStyle = 'rgba(146,156,172,' + (0.91 + 0.03 * Math.sin(t * 1.5 + x * 0.7 + y)) + ')'; ctx.fillRect(px, py, T, T);
      if (g.job >= 0 && !S.jobs[g.job].fixed && Math.floor(t * 2 + x + y) % 2 === 0) { ctx.fillStyle = '#ff3ea5'; ctx.beginPath(); ctx.arc(px + 24, py + 12, 3, 0, 7); ctx.fill(); }
    }
    if (warnedAt(x, y) && !S.over) drawLightningWarn(ctx, px, py, t, reduce);
    const k = x + ',' + y;
    if (rch.has(k)) {
      const odOn = c && c.odActive;
      const alpha = odOn && reduce ? 0.9 : (odOn ? 0.65 + 0.3 * Math.sin(t * 8) : 0.55 + 0.3 * Math.sin(t * 6));
      ctx.strokeStyle = odOn ? 'rgba(255,138,0,' + alpha + ')' : 'rgba(62,240,255,' + alpha + ')';
      ctx.lineWidth = odOn ? 3 : 2; ctx.setLineDash([4, 3]); ctx.strokeRect(px + 3, py + 3, T - 6, T - 6); ctx.setLineDash([]);
    }
    if (tgt.includes(k)) { ctx.strokeStyle = '#ff3ea5'; ctx.lineWidth = 3; ctx.strokeRect(px + 2, py + 2, T - 4, T - 4); }
    ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1; ctx.strokeRect(px + .5, py + .5, T - 1, T - 1);
  }
  if (windOn() && !S.over) drawWind(ctx, t, reduce);
  if (hailOn() && !S.over) drawHailWarn(ctx, t, reduce);
  if (snowOn() && !S.over) drawSnowWarn(ctx, t, reduce);
  drawOdFx(ctx, now);
  drawLtnFx(ctx, now);
  drawHailFx(ctx, now);
  drawSnowFx(ctx, now);
  drawLift(ctx, now, t, reduce);
  S.crew.forEach((k, i) => {
    if (S.liftFx && S.liftFx.id === k.id) return; /* still in the truck */
    const px = k.x * T, py = k.y * T;
    ctx.globalAlpha = k.acted ? 0.55 : 1;
    if (IMG[k.id].complete) ctx.drawImage(IMG[k.id], px + 3, py + 3, 42, 42);
    ctx.globalAlpha = 1;
    if (k.odActive && !k.acted) { ctx.strokeStyle = '#ff8a00'; ctx.lineWidth = 2; ctx.strokeRect(px + 5, py + 5, T - 10, T - 10); }
    if (k.stunned) { ctx.fillStyle = 'rgba(255,214,10,.85)'; ctx.font = 'bold 11px monospace'; ctx.fillText('⚡', px + 16, py + 14); }
    if (i === S.sel && !S.over) { ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2; ctx.strokeRect(px + 1, py + 1, T - 2, T - 2); }
  });
  if (lightningOn() && !S.over) {
    for (const w of S.ltnWarn || []) {
      const px = w.x * T, py = w.y * T;
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.strokeRect(px + 2, py + 2, T - 4, T - 4);
    }
  }
}
function drawLightningWarn(ctx, px, py, t, reduce) {
  const pulse = reduce ? 0.42 : 0.28 + 0.22 * Math.sin(t * 10);
  ctx.fillStyle = 'rgba(255,176,40,' + pulse + ')'; ctx.fillRect(px, py, T, T);
  ctx.fillStyle = '#fff36b';
  ctx.beginPath(); ctx.moveTo(px + 28, py + 8); ctx.lineTo(px + 18, py + 24); ctx.lineTo(px + 25, py + 24); ctx.lineTo(px + 19, py + 40); ctx.lineTo(px + 32, py + 20); ctx.lineTo(px + 25, py + 20); ctx.closePath(); ctx.fill();
}
function drawLtnFx(ctx, now) {
  if (!S.ltnFx || !S.ltnFx.length) return;
  let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const life = reduce ? 280 : 520;
  S.ltnFx = S.ltnFx.filter(fx => now - fx.t0 < life);
  for (const fx of S.ltnFx) {
    const px = fx.x * T, py = fx.y * T;
    const a = 1 - (now - fx.t0) / life;
    ctx.fillStyle = 'rgba(255,255,220,' + (0.72 * a) + ')'; ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = 'rgba(255,214,10,' + (0.95 * a) + ')'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
  }
}
function drawOdFx(ctx, now) {
  if (!S.odFx || !S.odFx.length) return;
  let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const life = reduce ? 420 : 700;
  S.odFx = S.odFx.filter(fx => now - fx.t0 < life);
  for (const fx of S.odFx) {
    const px = fx.x * T, py = fx.y * T;
    if (reduce) {
      ctx.fillStyle = 'rgba(255,214,10,.34)'; ctx.fillRect(px + 2, py + 2, T - 4, T - 4);
      ctx.strokeStyle = '#ff8a00'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, T - 8, T - 8);
    } else {
      const a = 1 - (now - fx.t0) / life;
      ctx.fillStyle = 'rgba(255,214,10,' + (0.28 * a) + ')'; ctx.fillRect(px, py, T, T);
      const inset = 3 + (1 - a) * 14;
      ctx.strokeStyle = 'rgba(255,138,0,' + (0.95 * a) + ')'; ctx.lineWidth = 2;
      ctx.strokeRect(px + inset, py + inset, T - inset * 2, T - inset * 2);
    }
  }
}
function drawHouse(ctx, px, py, lit, t) {
  if (lit) { const g = ctx.createRadialGradient(px + 24, py + 30, 2, px + 24, py + 30, 26); g.addColorStop(0, 'rgba(255,214,10,.35)'); g.addColorStop(1, 'rgba(255,214,10,0)'); ctx.fillStyle = g; ctx.fillRect(px, py, T, T); }
  ctx.fillStyle = '#2a2438'; ctx.fillRect(px + 10, py + 22, 28, 18);
  ctx.fillStyle = '#4a3a5a'; ctx.beginPath(); ctx.moveTo(px + 7, py + 23); ctx.lineTo(px + 24, py + 9); ctx.lineTo(px + 41, py + 23); ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#ffd60a' : '#07070c'; ctx.fillRect(px + 14, py + 26, 7, 6); ctx.fillRect(px + 27, py + 26, 7, 6);
  ctx.fillStyle = '#1a1424'; ctx.fillRect(px + 21, py + 32, 6, 8);
}
function drawPole(ctx, px, py, j, t) {
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(px + 22, py + 6, 4, 38); ctx.fillRect(px + 11, py + 10, 26, 4);
  ctx.fillStyle = '#cfd6e0'; ctx.fillRect(px + 12, py + 7, 3, 3); ctx.fillRect(px + 33, py + 7, 3, 3);
  if (j.fixed) {
    ctx.strokeStyle = '#7cff6b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px, py + 10); ctx.lineTo(px + 13, py + 9); ctx.moveTo(px + 35, py + 9); ctx.lineTo(px + 48, py + 10); ctx.stroke();
    ctx.fillStyle = '#7cff6b'; ctx.fillRect(px + 34, py + 34, 10, 10); ctx.fillStyle = '#000'; ctx.font = 'bold 10px monospace'; ctx.fillText('✓', px + 35, py + 43);
  } else {
    ctx.strokeStyle = '#ff4b3e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px + 35, py + 10); ctx.lineTo(px + 40, py + 22); ctx.lineTo(px + 36, py + 30); ctx.lineTo(px + 42, py + 40); ctx.stroke();
    if (Math.sin(t * 9 + px) > 0) { ctx.fillStyle = '#fff36b'; ctx.fillRect(px + 40, py + 38, 4, 4); ctx.fillRect(px + 44, py + 36, 2, 2); ctx.fillRect(px + 38, py + 43, 2, 2); }
    if (j.sparking) { ctx.fillStyle = 'rgba(255,75,62,.35)'; ctx.fillRect(px + 2, py + 2, 8, 8); }
  }
  if (j.blown) {
    ctx.fillStyle = '#6d7480'; ctx.fillRect(px + 8, py + 16, 11, 14); ctx.fillStyle = '#3a3f48'; ctx.fillRect(px + 8, py + 16, 11, 3);
    const f = Math.sin(t * 12) > 0; ctx.fillStyle = f ? '#ff8a00' : '#ffd60a';
    ctx.beginPath(); ctx.moveTo(px + 10, py + 16); ctx.lineTo(px + 13, py + 7); ctx.lineTo(px + 17, py + 16); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = 'bold 9px monospace'; ctx.fillText('!', px + 12, py + 28);
  }
}
function drawTree(ctx, px, py) {
  ctx.save(); ctx.translate(px + 24, py + 26); ctx.rotate(-0.5);
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-18, -3, 34, 7);
  ctx.fillStyle = '#1f6b34'; [[14, -6, 9], [18, 4, 8], [8, 2, 7]].forEach(([a, b, r]) => { ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill(); });
  ctx.restore();
}
function drawDebris(ctx, px, py) {
  ctx.fillStyle = '#6d6a75'; ctx.fillRect(px + 10, py + 28, 12, 8); ctx.fillRect(px + 20, py + 24, 10, 12); ctx.fillStyle = '#8f8b99'; ctx.fillRect(px + 28, py + 30, 9, 6);
  ctx.fillStyle = '#ff8a00'; ctx.beginPath(); ctx.moveTo(px + 34, py + 14); ctx.lineTo(px + 39, py + 28); ctx.lineTo(px + 29, py + 28); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(px + 32, py + 20, 5, 2);
}
function mapLoop(now) { if (cur === 'map' && S) drawMap(now); requestAnimationFrame(mapLoop); }
requestAnimationFrame(mapLoop);

/* ---------- the fix: map -> climb -> splice -> map ---------- */
function doFix(c, job) {
  if (S.busy) return;
  S.liftOn = false;
  S.busy = true; beep(523, .08); beep(784, .1);
  startClimb({ who: c.name, sprite: c.climb, sparking: job.sparking, ice: S.flags.stormType === 'ice', gallop: !!S.flags.gallop, blackout: !!S.flags.blackoutClimb, handLine: !!S.flags.handLine, fireworks: !!S.flags.fireworks, springSteps: !!S.flags.springSteps, shield: S.shield }, cl => {
    S.shield = cl.shieldLeft;
    if (cl.fell) {
      S.turns -= 1; S.stats.falls++;
      S.rows.push({ c: '⬛', s: '⬛' });
      S.busy = false; show('map'); actDone(c);
      if (!S.over) msg('<b>' + c.name + '</b> slid off the pole. Lost a turn. Try again next turn.');
      return;
    }
    const cg = cl.hits === 0 ? 'clean' : cl.hits === 1 ? 'ok' : 'rough';
    startSplice({ wires: S.flags.wires || 4, tag: !!S.flags.tagMode, rattle: !!S.flags.rattle, surge: !!S.flags.surgePulse, loadOrder: !!S.flags.loadOrder, twinStreamers: !!S.flags.twinStreamers, frost: !!S.flags.frostBox, sparking: job.sparking, job: c.short }, sp => {
      const sg = sp.timedOut ? 'patch' : sp.mistakes === 0 ? 'clean' : 'ok';
      const bits = [];
      if (cg === 'clean') { S.turns += 1; S.stats.cleanClimb++; bits.push('Clean climb: <b>+1 turn</b>.'); }
      if (cg === 'rough') { S.turns -= 1; bits.push('Rough climb: -1 turn.'); }
      if (fixJob(job, sg)) bits.push('The fixed pole grounded the lightning warning.');
      if (sg === 'clean') { S.shield = true; S.stats.cleanSplice++; bits.push('Clean splice: storm pushed back + shield for the next climb.'); }
      if (sg === 'patch') bits.push('Timer ran out. Temporary patch.');
      if (c.pair) {
        const p = S.jobs.filter(j => !j.fixed && !j.blown && man(j, job) <= 3).sort((a, b) => man(a, job) - man(b, job))[0];
        if (p) { if (fixJob(p, sg === 'clean' ? 'ok' : sg)) bits.push('The second pole grounded a warning too.'); bits.push('The other guy fixed a second pole too!'); S.rows.push({ c: '🟦', s: '🟦' }); }
      }
      S.rows.push({ c: { clean: '🟩', ok: '🟨', rough: '🟥' }[cg], s: { clean: '🟩', ok: '🟨', patch: '🟥' }[sg] });
      S.busy = false; show('map'); actDone(c);
      if (!S.over) msg('<b>Lights on!</b> ' + bits.join(' '));
    });
  });
}
function fixJob(j, grade) {
  j.fixed = true; j.grade = grade; j.sparking = false;
  j.houses.forEach(h => S.houses[h].lit = true);
  cell(j.x, j.y).storm = false;
  if (grade === 'clean') N8(j.x, j.y).forEach(([x, y]) => cell(x, y).storm = false);
  const grounded = groundLightning(j.x, j.y);
  beep(880, .12, 'triangle');
  return grounded;
}

/* ---------- MIDDLE LAYER: pole climb ---------- */
const CL = { st: null };
const ccv = $('#climbCv'), cctx = ccv.getContext('2d');
const CW = 360, CH = 540, LX = [116, 180, 244], PY = 420, PPM = 24;
function startClimb(opts, done) {
  show('climb');
  const r = rngFor('climb|' + night + '|' + (S.climbN++));
  const st = { h: 0, lane: 1, rx: LX[1], hearts: 3, shield: !!opts.shield, inv: 0, slow: 0, haz: [], t: 0, spawn: 1.1, boost: false, hits: 0, target: 46, over: false, flash: 0, poleFlash: 0, shake: 0, opts, r, done };
  if (opts.handLine) layBags(st);
  if (opts.springSteps) laySprings(st);
  CL.st = st;
  $('#cWho').textContent = opts.who.replace('The ', '');
  $('#cHot').hidden = !(S.hot > 0); $('#cHotN').textContent = S.hot;
  ccv.classList.toggle('blackout', !!opts.blackout);
  let last = performance.now();
  const frame = now => {
    if (CL.st !== st) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!st.over) climbStep(st, dt);
    climbDraw(st);
    climbHud(st);
    if (!st.over) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function climbSpawn(st) {
  const types = ['branch', 'spark', 'gust'], w = [3, 3, 2];
  if (st.opts.ice) { types.push('ice'); w.push(3); }
  if (st.opts.gallop) { types.push('gallop'); w.push(2); }
  if (st.opts.fireworks) { types.push('firework'); w.push(3); }
  let k = st.r() * w.reduce((a, b) => a + b), ty = types[0];
  for (let i = 0; i < types.length; i++) { if ((k -= w[i]) < 0) { ty = types[i]; break; } }
  if (st.h > st.target - 7) return;
  if (ty === 'gust') st.haz.push({ ty, side: st.r() < .5 ? 'L' : 'R', warn: 1.0, live: true });
  else if (ty === 'gallop') st.haz.push({ ty, lane: st.r() < .5 ? 0 : 1, h: st.h + 19, live: true, j: st.r() }); /* covers lane and lane+1 */
  else if (ty === 'firework') st.haz.push({ ty, lane: Math.floor(st.r() * 3), h: st.h + 19, live: true, warn: FW_WARN, burst: 0, j: st.r() }); /* hangs on the pole; whistles, then bursts */
  else st.haz.push({ ty, lane: Math.floor(st.r() * 3), h: st.h + 19, live: true, j: st.r() });
  if (st.bags && ty !== 'gust') clearBagLane(st, st.haz[st.haz.length - 1]);
  if (st.springs && ty !== 'gust') clearSpringApproach(st, st.haz[st.haz.length - 1]);
}
/* Hand Line: the ground crew hoists tool bags up the pole. Every BAG_SET caught in one climb = shield (or a Hot Stick charge if already shielded). */
const BAG_SET = 3, BAG_H = [12, 18, 24, 30, 36, 42];
function layBags(st) {
  let lane = 1;
  st.got = 0; st.bagMsg = ''; st.bagT = 0;
  st.bags = BAG_H.map(h => { lane = Math.max(0, Math.min(2, lane + Math.floor(st.r() * 3) - 1)); return { h, lane, j: st.r() }; }); /* never more than one lane apart */
}
/* A hazard that appears level with a bag bumps the bag to a free lane while both are still off screen. */
function clearBagLane(st, o) {
  const hot = l => l === o.lane || (o.ty === 'gallop' && l === o.lane + 1);
  for (const b of st.bags) if (Math.abs(b.h - o.h) < 1.2 && hot(b.lane)) b.lane = [1, 0, 2].find(l => !hot(l));
}
function catchBags(st) {
  if (st.over) return;
  const n = st.bags.length;
  st.bags = st.bags.filter(b => !(b.lane === st.lane && Math.abs(b.h - st.h) < 0.9));
  if (st.bags.length === n) return;
  st.got += n - st.bags.length; st.bagT = 1.1;
  if (st.got % BAG_SET) { st.bagMsg = 'BAG ' + (st.got % BAG_SET) + '/' + BAG_SET; beep(620 + 90 * (st.got % BAG_SET), .07, 'triangle'); return; }
  if (!st.shield) { st.shield = true; st.bagMsg = 'SHIELD UP!'; }
  else { S.hot++; st.bagMsg = '+1 HOT STICK'; $('#cHotN').textContent = S.hot; $('#cHot').hidden = false; }
  beep(990, .14, 'triangle');
}
function drawBags(st) {
  const ctx = cctx;
  for (const b of st.bags) {
    const y = PY - (b.h - st.h) * PPM; if (y < -40 || y > CH + 40) continue;
    const x = LX[b.lane] + 2 * Math.sin(st.t * 3 + b.j * 6);
    ctx.strokeStyle = 'rgba(214,190,140,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 12); ctx.stroke();
    ctx.fillStyle = 'rgba(80,255,150,.2)'; ctx.beginPath(); ctx.arc(x, y, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 8, 7, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#1f9d5c'; ctx.fillRect(x - 13, y - 8, 26, 18); ctx.fillStyle = '#7dffb0'; ctx.fillRect(x - 13, y - 8, 26, 4);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y + 7); ctx.lineTo(x + 2, y); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 5, y - 1, 3, 0.4, 5.2); ctx.stroke(); /* wrench */
  }
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(8, CH - 34, 92, 24);
  ctx.fillStyle = '#7dffb0'; ctx.font = 'bold 12px monospace'; ctx.fillText('BAGS', 15, CH - 18);
  const lit = st.bagT > 0 && st.got && !(st.got % BAG_SET) ? BAG_SET : st.got % BAG_SET;
  for (let i = 0; i < BAG_SET; i++) { ctx.fillStyle = i < lit ? '#7dffb0' : 'rgba(125,255,176,.25)'; ctx.fillRect(52 + i * 15, CH - 28, 11, 12); }
  if (st.bagT > 0) { ctx.fillStyle = '#7dffb0'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.fillText(st.bagMsg, Math.max(60, Math.min(CW - 60, st.rx)), PY + 46 + (1.1 - st.bagT) * 8); ctx.textAlign = 'left'; }
}
/* Stray Fireworks (Dec 31): a dud shell hangs in one lane. It whistles for FW_WARN seconds (safe to pass),
   then bursts for FW_BURST seconds, and the burst covers that lane. Hot Stick knocks duds and bursts off the pole. */
const FW_WARN = 1.7, FW_BURST = 0.8;
function stepFirework(st, o, dt) {
  if (o.burst > 0) {
    o.burst -= dt;
    if (o.lane === st.lane && Math.abs(o.h - st.h) < 1.1) climbHit(st);
    if (o.burst <= 0 || o.h < st.h - 7) o.live = false;
    return;
  }
  o.warn -= dt;
  if (o.warn <= 0) { o.burst = FW_BURST; beep(520, .05, 'sawtooth'); beep(180, .18, 'triangle'); if (o.lane === st.lane && Math.abs(o.h - st.h) < 1.1) climbHit(st); return; }
  if (o.h < st.h - 7) o.live = false; /* climbed past a dud before it burst: it pops harmlessly below */
}
function drawFirework(st, o, x, y) {
  const ctx = cctx;
  if (o.burst > 0) {
    const k = 1 - o.burst / FW_BURST, R = 16 + 18 * Math.min(1, k * 2.2), cols = ['#ff4b6e', '#ffd60a', '#3ef0ff', '#7dffb0', '#ffffff'];
    ctx.save();
    ctx.fillStyle = 'rgba(255,214,90,' + (0.28 * (1 - k)) + ')'; ctx.beginPath(); ctx.arc(x, y, R + 10, 0, 7); ctx.fill();
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + o.j * 6, rr = R * (i % 2 ? 0.7 : 1);
      ctx.strokeStyle = cols[i % cols.length]; ctx.lineWidth = 2; ctx.globalAlpha = 1 - k * 0.6;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rr * 0.35, y + Math.sin(a) * rr * 0.35); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr + k * 10); ctx.stroke();
      ctx.fillStyle = cols[(i + 2) % cols.length]; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr + k * 10, 2.2, 0, 7); ctx.fill();
    }
    ctx.restore();
    return;
  }
  const hot = o.warn < 0.6, pulse = 0.5 + 0.5 * Math.sin(st.t * (hot ? 26 : 10));
  ctx.save();
  ctx.strokeStyle = 'rgba(255,' + (hot ? '80' : '190') + ',80,' + (0.35 + 0.45 * pulse) + ')'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 20 + 3 * pulse, 0, 7); ctx.stroke();
  ctx.fillStyle = '#c8323c'; ctx.fillRect(x - 5, y - 12, 10, 20);
  ctx.fillStyle = '#f2f2f2'; ctx.fillRect(x - 5, y - 3, 10, 4);
  ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.moveTo(x - 5, y - 12); ctx.lineTo(x, y - 19); ctx.lineTo(x + 5, y - 12); ctx.fill();
  ctx.strokeStyle = '#d8c79a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.quadraticCurveTo(x + 6, y + 14, x + 3, y + 19); ctx.stroke();
  const sx = x + 3, sy = y + 19, sr = 3 + 3 * pulse;
  ctx.fillStyle = hot ? '#ffffff' : '#ffb347';
  ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + st.t * 9, rr = i % 2 ? sr * 0.4 : sr; ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
  ctx.fillStyle = hot ? '#ffffff' : '#ffd9a0'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillText(hot ? 'BURST!' : 'FZZT', x, y - 24); ctx.textAlign = 'left';
  ctx.restore();
}
/* Spring Steps (Jan 4): three spring plates per pole. Each one springs the climber 5 units up
   and knocks sparks and branches out of the way. Missing one has no penalty. */
const SPRING_H = [12, 23, 34], SPRING_DIST = 5;
function laySprings(st) {
  const r = rngFor('springs|' + night + '|' + S.climbN);
  let lane = Math.floor(r() * 3);
  st.springs = SPRING_H.map(h => {
    const s = { h, lane, used: false };
    const opts = [lane - 1, lane + 1].filter(l => l >= 0 && l <= 2);
    lane = opts[Math.floor(r() * opts.length)];
    return s;
  });
  st.springEnd = 0; st.springT = 0;
}
/* Keep the approach to a spring plate clear so the player can always choose to use it. */
function clearSpringApproach(st, o) {
  if (!st.springs || o.ty === 'gust') return;
  for (const s of st.springs) {
    if (s.used || o.lane !== s.lane) continue;
    if (o.h > s.h - 2.2 && o.h < s.h + 1.5) {
      const lanes = [0, 1, 2].filter(l => l !== s.lane);
      o.lane = lanes[(o.j || 0) < .5 ? 0 : 1];
    }
  }
}
function drawSprings(st) {
  const ctx = cctx;
  for (const s of st.springs) {
    const y = PY - (s.h - st.h) * PPM; if (y < -40 || y > CH + 40) continue;
    const x = LX[s.lane];
    ctx.save();
    if (s.used) ctx.globalAlpha = .35;
    ctx.fillStyle = 'rgba(220,120,255,.22)'; ctx.beginPath(); ctx.arc(x, y, 25, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f0c8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 12, y + 10);
    for (let i = 0; i < 4; i++) ctx.lineTo(x + (i % 2 ? -12 : 12), y + 6 - i * 4);
    ctx.lineTo(x, y - 10); ctx.stroke();
    ctx.fillStyle = '#c56cff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.fillRect(x - 24, y - 15, 48, 7); ctx.strokeRect(x - 24, y - 15, 48, 7);
    ctx.fillRect(x - 18, y + 10, 36, 5);
    ctx.fillStyle = '#f0c8ff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    if (!s.used) { const w = ctx.measureText('▲ SPRING ▲').width; ctx.fillStyle = 'rgba(10,5,20,.8)'; ctx.fillRect(x - w / 2 - 3, y - 33, w + 6, 14); ctx.fillStyle = '#f0c8ff'; ctx.fillText('▲ SPRING ▲', x, y - 23); }
    ctx.restore();
  }
  if (st.springT > 0) {
    ctx.fillStyle = '#f0c8ff'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
    ctx.fillText('BOING!', Math.max(40, Math.min(CW - 40, st.rx)), PY + 46);
    ctx.textAlign = 'left';
  }
}
function climbHit(st) {
  if (st.inv > 0 || st.over) return;
  if (st.shield) { st.shield = false; st.inv = 0.8; st.flash = 0.3; beep(990, .1, 'triangle'); return; }
  st.hearts--; st.hits++; st.h = Math.max(0, st.h - 4); st.inv = 1.2; st.shake = 0.3; beep(110, .2, 'sawtooth');
  if (st.hearts <= 0) climbFinish(st, true);
}
function climbFinish(st, fell) {
  if (st.over) return; st.over = true;
  if (!fell) beep(1046, .15, 'triangle');
  setTimeout(() => { if (CL.st === st) CL.st = null; st.done({ fell, hits: st.hits, time: st.t, shieldLeft: st.shield }); }, fell ? 900 : 450);
}
function climbStep(st, dt) {
  st.t += dt; st.inv -= dt; st.slow -= dt; st.flash -= dt; st.poleFlash -= dt; st.shake -= dt;
  st.rx += (LX[st.lane] - st.rx) * Math.min(1, dt * 18);
  let sprang = false;
  if (st.springs && st.springEnd > 0) {
    st.h = Math.min(st.target, Math.max(st.h, Math.min(st.springEnd, st.h + 14 * dt)));
    sprang = true;
    if (st.h >= st.springEnd) st.springEnd = 0;
  } else {
    st.h += (st.boost ? 8 : 5) * (st.slow > 0 ? 0.45 : 1) * dt;
    if (st.springs && st.h < st.target) {
      for (const s of st.springs) {
        if (!s.used && s.lane === st.lane && Math.abs(s.h - st.h) < 0.9) {
          s.used = true; sprang = true; st.slow = 0; st.springT = 1;
          st.springEnd = Math.min(st.target, Math.max(st.h, s.h) + SPRING_DIST);
          beep(520, .1, 'triangle'); beep(780, .12, 'triangle');
          break;
        }
      }
    }
  }
  if (st.springs) st.springT -= dt;
  st.spawn -= dt;
  if (st.spawn <= 0) { climbSpawn(st); st.spawn = (st.opts.sparking ? 0.55 : 0.78) + st.r() * 0.3; }
  for (const o of st.haz) {
    if (!o.live) { if (o.blow > 0) o.blow -= dt; continue; }
    if (o.ty === 'firework') { stepFirework(st, o, dt); continue; }
    if (o.ty === 'gust') {
      o.warn -= dt;
      if (o.warn <= 0) { o.live = false; o.blow = 0.4; const nl = st.lane + (o.side === 'L' ? 1 : -1); if (nl < 0 || nl > 2) { if (!sprang) climbHit(st); } else st.lane = nl; beep(240, .15, 'triangle'); }
      continue;
    }
    if (o.ty === 'branch') {
      o.h -= 6 * dt;
      if (st.springs && o.h - st.h > 6) clearSpringApproach(st, o);
    }
    if (sprang && (o.h <= st.h + 1.4)) { o.live = false; continue; }
    const inLane = o.ty === 'gallop' ? (st.lane === o.lane || st.lane === o.lane + 1) : o.lane === st.lane;
    if (inLane && Math.abs(o.h - st.h) < 0.9) { o.live = false; if (o.ty === 'ice') { st.slow = 1.2; beep(300, .08, 'triangle'); } else climbHit(st); }
    if (o.h < st.h - 7) o.live = false;
  }
  st.haz = st.haz.filter(o => o.live || o.blow > 0);
  if (st.bags) { st.bagT -= dt; catchBags(st); }
  if (!st.over && st.h >= st.target) climbFinish(st, false);
}
function climbDraw(st) {
  const ctx = cctx; ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.save(); if (st.shake > 0) ctx.translate((Math.random() - .5) * 8, 0);
  const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, '#05030f'); g.addColorStop(1, '#1d0d33');
  ctx.fillStyle = g; ctx.fillRect(-10, 0, CW + 20, CH);
  ctx.fillStyle = '#fff'; for (let i = 0; i < 24; i++) ctx.fillRect((i * 67) % CW, (i * 41 + st.h * 2) % 260, 1, 1);
  if (Math.floor(st.t * 10) % 53 === 0) { ctx.fillStyle = 'rgba(200,210,255,.12)'; ctx.fillRect(0, 0, CW, CH); }
  const gy = PY + 34 + st.h * PPM;
  if (gy < CH + 80) {
    ctx.fillStyle = '#0b0716'; for (let i = 0; i < 6; i++) { const hx = i * 64 - 10, hh = 40 + (i * 23) % 30; ctx.fillRect(hx, gy - hh, 50, hh); ctx.fillStyle = i % 2 ? '#0b0716' : '#2a2210'; ctx.fillRect(hx + 10, gy - hh + 12, 8, 8); ctx.fillStyle = '#0b0716'; }
    ctx.fillStyle = '#0d1a13'; ctx.fillRect(0, gy, CW, 200);
  }
  ctx.strokeStyle = 'rgba(150,170,255,.25)'; ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) { const x = (i * 53 + st.t * 60) % CW, y = (i * 97 + st.t * 640) % CH; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 14); ctx.stroke(); }
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(165, 0, 30, CH);
  const off = (st.h * PPM) % 48;
  for (let y = -48; y < CH + 48; y += 48) {
    ctx.fillStyle = '#56381d'; ctx.fillRect(171, y + off, 3, 20); ctx.fillRect(186, y + off + 18, 2, 16);
    ctx.fillStyle = '#9aa0a8'; ctx.fillRect(150, y + off + 8, 15, 4); ctx.fillRect(195, y + off + 32, 15, 4);
  }
  const ty = PY - (st.target - st.h) * PPM - 18;
  if (ty > -80) {
    ctx.fillStyle = '#7a5532'; ctx.fillRect(84, ty, 192, 10);
    ctx.fillStyle = '#cfd6e0'; [96, 140, 220, 262].forEach(x => ctx.fillRect(x, ty - 10, 6, 10));
    ctx.fillStyle = '#5b616c'; ctx.fillRect(200, ty + 14, 46, 34); ctx.fillStyle = '#ffd60a'; ctx.fillRect(204, ty + 18, 38, 6);
    ctx.fillStyle = '#000'; ctx.font = 'bold 8px monospace'; ctx.fillText('SPLICE', 207, ty + 24);
    ctx.strokeStyle = '#ff4b3e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(99, ty - 6); ctx.lineTo(60, ty + 30); ctx.lineTo(70, ty + 50); ctx.stroke();
  }
  for (const o of st.haz) {
    if (o.ty === 'gust') {
      const L = o.side === 'L';
      if (o.live) {
        const a = 0.35 + 0.35 * Math.sin(st.t * 22);
        ctx.fillStyle = 'rgba(62,240,255,' + a + ')'; ctx.font = 'bold 22px monospace';
        ctx.fillText(L ? '≫ WIND ≫' : '≪ WIND ≪', L ? 8 : CW - 128, PY - 46);
      } else {
        ctx.strokeStyle = 'rgba(220,240,255,.6)'; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) { const y = PY - 40 + i * 14, x0 = L ? (1 - o.blow / .4) * CW - 80 : o.blow / .4 * CW; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + 70, y); ctx.stroke(); }
      }
      continue;
    }
    const y = PY - (o.h - st.h) * PPM, x = LX[o.lane];
    if (y < -40 || y > CH + 40) continue;
    if (o.ty === 'firework') { drawFirework(st, o, x, y); continue; }
    if (o.ty === 'gallop') {
      const x0 = LX[o.lane] - 30, x1 = LX[o.lane + 1] + 30, sag = 14 * Math.sin(st.t * 9 + o.j * 6);
      ctx.strokeStyle = 'rgba(255,120,40,.35)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + sag, x1, y); ctx.stroke();
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + sag, x1, y); ctx.stroke();
      ctx.fillStyle = '#fff36b'; [x0, x1].forEach(xx => { ctx.beginPath(); ctx.arc(xx, y, 4, 0, 7); ctx.fill(); });
      continue;
    }
    if (o.ty === 'spark') {
      ctx.fillStyle = 'rgba(255,230,80,.25)'; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill();
      ctx.fillStyle = Math.sin(st.t * 30 + o.j * 9) > 0 ? '#fff36b' : '#ffffff';
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + st.t * 4, rr = i % 2 ? 6 : 15 + Math.random() * 3; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
    } else if (o.ty === 'branch') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.4 + o.j);
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-24, -3, 48, 6); ctx.fillStyle = '#2b8a46';
      [[-16, -6], [0, 6], [16, -5]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 7, 0, 7); ctx.fill(); });
      ctx.restore();
    } else if (o.ty === 'ice') {
      ctx.fillStyle = 'rgba(170,230,255,.85)'; ctx.fillRect(x - 22, y - 5, 44, 10); ctx.fillStyle = '#fff'; ctx.fillRect(x - 16, y - 3, 10, 2);
    }
  }
  if (st.bags) drawBags(st);
  if (st.springs) drawSprings(st);
  if (st.opts.blackout) drawBlackout(st);
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(st.rx, PY - 2); ctx.quadraticCurveTo((st.rx + 180) / 2, PY + 14, st.rx < 180 ? 166 : 194, PY - 6); ctx.stroke();
  if (st.shield) { ctx.strokeStyle = 'rgba(62,240,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(st.rx, PY - 4, 32, 0, 7); ctx.stroke(); }
  if (!(st.inv > 0 && Math.floor(st.t * 16) % 2)) { const im = IMG[st.opts.sprite]; if (im.complete) ctx.drawImage(im, st.rx - 28, PY - 34, 56, 56); }
  if (st.opts.blackout && !(st.poleFlash > 0)) {
    const hx = st.rx, hy = PY - 22;
    const lamp = ctx.createRadialGradient(hx, hy, 2, hx, hy, 18);
    lamp.addColorStop(0, 'rgba(255,244,190,.95)'); lamp.addColorStop(1, 'rgba(255,190,70,0)');
    ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(hx, hy, 18, 0, 7); ctx.fill();
  }
  if (st.slow > 0) { ctx.fillStyle = '#aee6ff'; ctx.font = 'bold 12px monospace'; ctx.fillText('ICY!', st.rx - 14, PY + 36); }
  if (st.flash > 0) { ctx.fillStyle = 'rgba(62,240,255,.25)'; ctx.fillRect(0, 0, CW, CH); }
  if (st.t < 1.6) {
    const tall = !!(st.opts.blackout || st.opts.handLine || st.opts.fireworks || st.opts.springSteps);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(40, 200, 280, tall ? 86 : 70);
    ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 16px monospace'; ctx.fillText('CLIMB TO THE SPLICE BOX', 60, 230);
    ctx.fillStyle = '#fff'; ctx.font = '12px monospace'; ctx.fillText('◀ ▶ dodge · hold ▲ to climb faster', 62, 252);
    if (tall && st.opts.springSteps) { ctx.fillStyle = '#f0c8ff'; ctx.fillText('PURPLE SPRINGS = JUMP PAST HAZARDS', 62, 272); }
    else if (tall) { ctx.fillStyle = '#ffe7a0'; ctx.fillText(st.opts.blackout ? 'HEADLAMP ON · WATCH THE BEAM EDGE' : st.opts.handLine ? 'CATCH 3 GREEN BAGS = SHIELD' : 'DUD FIREWORKS: PASS BEFORE THEY BURST', st.opts.blackout ? 52 : st.opts.handLine ? 62 : 50, 272); }
  }
  if (st.over && st.hearts <= 0) { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 220, CW, 60); ctx.fillStyle = '#ff4b3e'; ctx.font = 'bold 22px monospace'; ctx.fillText('SLID OFF THE POLE', 70, 258); }
  ctx.restore();
}
/* Blackout Pole: warm headlamp cone up the shaft, faint glints at the beam edge. */
function beamGeom(st) {
  const ox = st.rx, oy = PY - 16, topY = -28;
  return { ox, oy, topY, dist: oy - topY, nearHalf: 44, farHalf: 132 };
}
function beamHalfAt(st, y, pad) {
  const b = beamGeom(st);
  if (y >= b.oy) return b.nearHalf + (pad || 0) + 18;
  const t = Math.max(0, Math.min(1, (b.oy - y) / b.dist));
  return b.nearHalf + (b.farHalf - b.nearHalf) * t + (pad || 0);
}
function inBeam(st, x, y, pad) {
  return Math.abs(x - beamGeom(st).ox) <= beamHalfAt(st, y, pad);
}
function drawBlackout(st) {
  const ctx = cctx;
  if (st.poleFlash > 0) {
    const a = Math.min(1, st.poleFlash / 0.5);
    ctx.fillStyle = 'rgba(255,246,210,' + (0.55 * a) + ')';
    ctx.fillRect(-10, 0, CW + 20, CH);
    ctx.fillStyle = 'rgba(255,255,240,' + (0.22 * a) + ')';
    ctx.fillRect(150, 0, 60, CH);
    return;
  }
  const b = beamGeom(st);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-10, 0, CW + 20, CH);
  ctx.moveTo(b.ox - b.nearHalf, b.oy);
  ctx.lineTo(b.ox - b.farHalf, b.topY);
  ctx.lineTo(b.ox + b.farHalf, b.topY);
  ctx.lineTo(b.ox + b.nearHalf, b.oy);
  ctx.closePath();
  ctx.clip('evenodd');
  const dark = ctx.createLinearGradient(0, 0, 0, CH);
  dark.addColorStop(0, 'rgba(2,1,8,0.90)');
  dark.addColorStop(0.62, 'rgba(2,1,8,0.86)');
  dark.addColorStop(0.82, 'rgba(2,1,8,0.42)');
  dark.addColorStop(1, 'rgba(2,1,8,0.18)');
  ctx.fillStyle = dark;
  ctx.fillRect(-10, 0, CW + 20, CH);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(b.ox - b.nearHalf, b.oy);
  ctx.lineTo(b.ox - b.farHalf, b.topY);
  ctx.lineTo(b.ox + b.farHalf, b.topY);
  ctx.lineTo(b.ox + b.nearHalf, b.oy);
  ctx.closePath();
  ctx.clip();
  const lamp = ctx.createRadialGradient(b.ox, b.oy, 10, b.ox, 40, 340);
  lamp.addColorStop(0, 'rgba(255,220,130,0.26)');
  lamp.addColorStop(0.45, 'rgba(255,196,90,0.10)');
  lamp.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(-10, 0, CW + 20, CH);
  ctx.restore();

  drawBeamGlints(st);
}
function drawBeamGlints(st) {
  const ctx = cctx;
  for (const o of st.haz) {
    if (!o.live || o.ty === 'gust') continue;
    const y = PY - (o.h - st.h) * PPM;
    const x = o.ty === 'gallop' ? (LX[o.lane] + LX[Math.min(2, o.lane + 1)]) / 2 : LX[o.lane];
    if (y < -40 || y > CH + 40) continue;
    const inside = inBeam(st, x, y, 0);
    const near = inBeam(st, x, y, 34);
    if (inside && inBeam(st, x, y, -22)) continue;
    if (!near) continue;
    const pulse = 0.38 + 0.28 * Math.sin(st.t * 16 + (o.j || 0) * 7);
    ctx.save();
    ctx.globalAlpha = inside ? 0.42 : 0.7;
    if (o.ty === 'spark' || o.ty === 'gallop') {
      ctx.fillStyle = 'rgba(255,236,140,' + pulse + ')';
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,230,' + (pulse * 0.8) + ')';
      ctx.fillRect(x - 1, y - 8, 2, 4); ctx.fillRect(x - 1, y + 4, 2, 4);
      ctx.fillRect(x - 8, y - 1, 4, 2); ctx.fillRect(x + 4, y - 1, 4, 2);
    } else if (o.ty === 'branch') {
      ctx.strokeStyle = 'rgba(180,210,140,' + pulse + ')'; ctx.lineWidth = 2;
      ctx.strokeRect(x - 18, y - 8, 36, 16);
    } else if (o.ty === 'firework') {
      ctx.strokeStyle = 'rgba(255,120,120,' + pulse + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.stroke();
    } else if (o.ty === 'ice') {
      ctx.strokeStyle = 'rgba(180,230,255,' + pulse + ')'; ctx.lineWidth = 2;
      ctx.strokeRect(x - 20, y - 6, 40, 12);
    }
    ctx.restore();
  }
}
function climbHud(st) {
  $('#cHearts').textContent = '♥'.repeat(Math.max(0, st.hearts)) + '♡'.repeat(3 - Math.max(0, st.hearts));
  $('#cHeight').textContent = Math.min(100, Math.floor(st.h / st.target * 100)) + '%';
  $('#cGear').textContent = (st.shield ? '🛡 ' : '') + (S.hot > 0 ? '⚡' + S.hot : '') || '—';
  if (!st.shield && !(S.hot > 0)) $('#cGear').textContent = '—';
}
function laneMove(d) { const st = CL.st; if (!st || st.over) return; st.lane = Math.max(0, Math.min(2, st.lane + d)); beep(380, .03); }
function hotStick() { const st = CL.st; if (!st || st.over || !(S.hot > 0)) return; S.hot--; st.haz = st.haz.filter(o => o.ty === 'gust' && o.live); st.flash = 0.35; if (st.opts.blackout) st.poleFlash = 0.72; beep(1400, .2, 'sawtooth'); $('#cHotN').textContent = S.hot; if (!S.hot) $('#cHot').hidden = true; }
window.addEventListener('keydown', e => {
  if (cur !== 'climb' || !CL.st) return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); if (!e.repeat) laneMove(-1); }
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); if (!e.repeat) laneMove(1); }
  else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); CL.st.boost = true; }
  else if (e.key === 'h' || e.key === 'H') hotStick();
});
window.addEventListener('keyup', e => { if (CL.st && (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ')) CL.st.boost = false; });
const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); on(); }); if (off) ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => el.addEventListener(t, off)); };
hold($('#cLeft'), () => laneMove(-1));
hold($('#cRight'), () => laneMove(1));
hold($('#cBoost'), () => { if (CL.st) CL.st.boost = true; }, () => { if (CL.st) CL.st.boost = false; });
$('#cHot').addEventListener('click', hotStick);
ccv.addEventListener('pointerdown', e => { const r = ccv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x < 0.4) laneMove(-1); else if (x > 0.6) laneMove(1); else if (CL.st) { CL.st.boost = true; } });
ccv.addEventListener('pointerup', () => { if (CL.st) CL.st.boost = false; });

/* ---------- INNER LAYER: splice box ---------- */
const WIRES = [{ n: 'Black', c: '#1b1b1b', s: '●' }, { n: 'Red', c: '#e8342f', s: '▲' }, { n: 'Blue', c: '#2f7bff', s: '■' }, { n: 'White', c: '#f2f2f2', s: '◆' }, { n: 'Green', c: '#2fd05a', s: '★' }];
const TAGS = ['A1', 'B2', 'C3', 'D4', 'E5'];
const SP = { st: null };
function startSplice(opts, done) {
  if (SP.st) stopSurge(SP.st);
  show('splice');
  const n = opts.wires, r = rngFor('splice|' + night + '|' + S.climbN);
  const order = shuffle(r, [...Array(n).keys()]);
  const tags = shuffle(r, TAGS.slice(0, n));
  const limit = (n >= 5 ? 15 : 12) - (opts.sparking ? 2 : 0) + (opts.rattle ? 3 : 0) + (opts.surge ? 2 : 0) + (opts.loadOrder ? 3 : 0) + (opts.frost ? 2 : 0);
  const st = { n, order, tags, linked: new Set(), sel: null, miss: 0, tl: limit, limit, over: false, done, tag: opts.tag, rattle: !!opts.rattle, surge: !!opts.surge, surgeI: null, surgeTid: 0, surgeEndTid: 0, r, seq: opts.loadOrder ? loadSeq(r, n) : null, twins: opts.twinStreamers ? twinPairs(r, n) : null };
  st.ice = opts.frost ? new Set(shuffle(r, [...Array(n).keys()]).slice(0, 2)) : null;  /* Frost Box: two far ends start iced over */
  SP.st = st;
  $('#sJob').textContent = opts.job;
  $('#sMiss').textContent = '0';
  $('#sBox').classList.toggle('surge', !!opts.surge);
  $('#sBox').classList.toggle('streamers', !!st.twins);
  $('#sBox').classList.toggle('frosty', !!st.ice);
  $('#sBox').classList.remove('jolt');
  $('#sMsg').innerHTML = (opts.tag ? 'The far ends are <b>tagged</b>. Match each color to its tag.' : 'Tap a wire on the left, then its match on the right.') + (opts.rattle ? ' The box is <b>rattling</b>: the far ends slide around after every good splice (+3 s).' : '') + (opts.surge ? ' A <b>voltage surge</b> hops between unmatched wires. Wait for a wire to cool, or splice a safe one first (+2 s).' : '') + (st.twins ? '<br><b>Twin Streamers:</b> connect one marked wire and the wire with the same mark connects too. The unmarked wire needs its own splice.' : '') + (st.seq ? ' Follow the <b>load order</b> on the left: 1ST, then 2ND, and on down (+3 s).' : '') + (st.ice ? '<br><b>Frost Box:</b> two far ends are <b>iced over</b>. Tap a ❄ end once to chip the ice off and see what it is. No penalty (+2 s).' : '');
  const lg = $('#sLegend'); lg.hidden = !opts.tag;
  lg.innerHTML = opts.tag ? WIRES.slice(0, n).map((w, i) => '<span><i style="background:' + w.c + '"></i>' + w.n + ' = <b>' + tags[i] + '</b></span>').join('') : '';
  $('#sLeft').innerHTML = WIRES.slice(0, n).map((w, i) => '<button class="wire" data-side="L" data-i="' + i + '" style="--wc:' + w.c + '" aria-label="' + w.n + ' wire, left ' + (i + 1) + (st.seq ? ', splice ' + ORD[st.seq.indexOf(i)] : '') + '"><span class="stub"></span>' + (i + 1) + (opts.tag ? '' : ' ' + w.s) + (st.seq ? '<span class="ord">' + ORD[st.seq.indexOf(i)] + '</span>' : '') + '</button>').join('');
  renderSpliceRight(st);
  paintStreamers(st);
  $('#sLines').innerHTML = '';
  if (st.surge) scheduleSurge(st);
  let last = performance.now();
  const tick = now => {
    if (SP.st !== st || st.over) return;
    st.tl -= Math.min(0.1, (now - last) / 1000); last = now;
    $('#sTime').style.width = Math.max(0, st.tl / st.limit * 100) + '%';
    if (st.tl <= 0) { spliceEnd(st, true); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function renderSpliceRight(st) {
  const tag = st.tag, tags = st.tags;
  $('#sRight').innerHTML = st.order.map((wi, k) => { const w = WIRES[wi]; return '<button class="wire" data-side="R" data-i="' + wi + '" style="--wc:' + (tag ? '#8a8f99' : w.c) + '" aria-label="' + (tag ? 'tag ' + tags[wi] : w.n) + ' end, right ' + (k + 1) + '"><span class="stub"></span>' + (tag ? tags[wi] : w.s + ' ' + (k + 1)) + '</button>'; }).join('');
  for (const i of st.linked) document.querySelectorAll('#sRight .wire[data-i="' + i + '"]').forEach(b => b.classList.add('ok'));
  paintIce(st);
  paintSurge(st);
  paintStreamers(st);
}
/* Frost Box twist: iced far ends hide their color or tag until chipped with one tap (no penalty). */
function paintIce(st) {
  if (!st || !st.ice) return;
  document.querySelectorAll('#sRight .wire').forEach((b, k) => {
    const i = +b.dataset.i; if (!st.ice.has(i)) return;
    b.classList.add('iced');
    b.innerHTML = '<span class="stub"></span>❄ ' + (k + 1);
    b.setAttribute('aria-label', 'iced end, right ' + (k + 1) + ', tap to chip the ice');
  });
}
function chipIce(st, i) {
  st.ice.delete(i);
  beep(1100, .05, 'triangle', .03);
  renderSpliceRight(st);
  const b = document.querySelector('#sRight .wire[data-i="' + i + '"]');
  if (b) { b.classList.add('chip'); setTimeout(() => b.classList.remove('chip'), 350); }
  $('#sMsg').innerHTML = 'You chip the ice off. ' + (st.sel === null ? 'Tap a wire on the <b>left</b>, then its match on the right.' : 'Now tap the matching end on the <b>right</b>.');
  drawSpliceLines(st);
}
/* Twin Streamers twist: two pairs of circuits are tied together; connecting either one connects both. */
function twinPairs(r, n) {
  const order = shuffle(r, [...Array(n).keys()]);
  const partner = Array(n).fill(null);
  for (let k = 0; k + 1 < n && k < 4; k += 2) {
    partner[order[k]] = order[k + 1];
    partner[order[k + 1]] = order[k];
  }
  return partner;
}
function paintStreamers(st) {
  if (!st || !st.twins) return;
  const pairs = [...new Set(st.twins.map((p, i) => p == null ? -1 : Math.min(p, i)).filter(i => i >= 0))];
  const marks = ['♥', '♣'];
  document.querySelectorAll('#sBox .wire').forEach(b => {
    const i = +b.dataset.i, p = st.twins[i];
    if (p == null) return;
    const g = pairs.indexOf(Math.min(i, p));
    if (!b.querySelector('.streamer')) {
      const badge = document.createElement('span');
      badge.className = 'streamer s' + g;
      badge.textContent = marks[g];
      badge.setAttribute('aria-hidden', 'true');
      b.appendChild(badge);
      b.setAttribute('aria-label', b.getAttribute('aria-label') + ', twin streamer ' + (g + 1));
    }
    b.classList.toggle('twin', st.sel === p && !st.linked.has(i));
  });
}
function unmatchedWires(st) {
  const out = [];
  for (let i = 0; i < st.n; i++) if (!st.linked.has(i)) out.push(i);
  return out;
}
function stopSurge(st) {
  if (!st) return;
  if (st.surgeTid) { clearTimeout(st.surgeTid); st.surgeTid = 0; }
  if (st.surgeEndTid) { clearTimeout(st.surgeEndTid); st.surgeEndTid = 0; }
  st.surgeI = null;
  paintSurge(st);
  const box = $('#sBox'); if (box) box.classList.remove('surge', 'jolt');
}
function paintSurge(st) {
  document.querySelectorAll('#sBox .wire.surge').forEach(b => b.classList.remove('surge'));
  if (!st || !st.surge || st.over || st.surgeI == null || st.linked.has(st.surgeI)) return;
  document.querySelectorAll('#sBox .wire[data-i="' + st.surgeI + '"]').forEach(b => b.classList.add('surge'));
}
function scheduleSurge(st) {
  if (!st || !st.surge || st.over || SP.st !== st) return;
  const left = unmatchedWires(st);
  if (!left.length) return;
  const wait = left.length === 1 ? 1800 : 2000 + st.r() * 400;
  st.surgeTid = setTimeout(() => beginSurge(st), wait);
}
function beginSurge(st) {
  st.surgeTid = 0;
  if (!st.surge || st.over || SP.st !== st) return;
  const left = unmatchedWires(st);
  if (!left.length) return;
  st.surgeI = left[Math.floor(st.r() * left.length)];
  paintSurge(st);
  drawSpliceLines(st);
  $('#sMsg').innerHTML = '<b>SURGE</b> on an unmatched conductor. Don’t tap it while it arcs.';
  beep(180, .08, 'sawtooth', .03);
  const dur = left.length === 1 ? 600 : 900;
  st.surgeEndTid = setTimeout(() => endSurge(st), dur);
}
function endSurge(st) {
  st.surgeEndTid = 0;
  if (!st.surge || st.over || SP.st !== st) return;
  st.surgeI = null;
  paintSurge(st);
  drawSpliceLines(st);
  if (!st.over) $('#sMsg').innerHTML = st.sel == null ? 'The surge cooled. Tap a wire on the <b>left</b>, then its match on the right.' : 'Now tap the matching end on the <b>right</b>.';
  scheduleSurge(st);
}
function surgeJolt(st, el) {
  st.miss++; st.tl -= 1; $('#sMiss').textContent = st.miss;
  st.sel = null;
  document.querySelectorAll('#sLeft .wire').forEach(b => b.classList.remove('sel'));
  beep(90, .14, 'sawtooth');
  if (el) { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); }
  const box = $('#sBox'); box.classList.remove('jolt'); void box.offsetWidth; box.classList.add('jolt');
  $('#sMsg').innerHTML = '<b>SURGE jolt!</b> That wire is arcing. <b>-1 second</b>.';
}
/* Rattle twist: after a good link, the unlinked far ends trade places (linked ones stay put). */
function rattleSplice(st) {
  const free = st.order.map((wi, k) => st.linked.has(wi) ? -1 : k).filter(k => k >= 0);
  if (free.length < 2) return;
  const vals = free.map(k => st.order[k]);
  let mixed = shuffle(st.r, vals.slice());
  if (mixed.every((v, j) => v === vals[j])) mixed = vals.slice(1).concat(vals[0]);
  free.forEach((k, j) => { st.order[k] = mixed[j]; });
  renderSpliceRight(st);
  const box = $('#sRight'); box.classList.remove('rattle'); void box.offsetWidth; box.classList.add('rattle');
  $('#sMsg').innerHTML = 'Good splice. The box rattles and the far ends <b>slide around</b>!';
}
/* Load Order twist: each left wire carries a 1ST..5TH badge, and the circuits only hold when picked up in that order. */
const ORD = ['1ST', '2ND', '3RD', '4TH', '5TH'];
function loadSeq(r, n) {
  const s = shuffle(r, [...Array(n).keys()]);
  return s.every((v, k) => v === k) ? s.slice(1).concat(s[0]) : s;  /* never plain top to bottom */
}
function orderTrip(st, el) {
  st.miss++; st.tl -= 1; $('#sMiss').textContent = st.miss; st.sel = null;
  document.querySelectorAll('#sLeft .wire').forEach(b => b.classList.remove('sel'));
  beep(130, .12, 'sawtooth');
  if (el) { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); }
  $('#sMsg').innerHTML = 'Breaker tripped: out of order. <b>-1 second</b>. Pick up the <b>' + ORD[st.linked.size] + '</b> wire next.';
}
function spliceTap(side, i, el) {
  const st = SP.st; if (!st || st.over || st.linked.has(i)) return;
  if (st.surge && st.surgeI === i) { surgeJolt(st, el); return; }
  if (side === 'R' && st.ice && st.ice.has(i)) { chipIce(st, i); return; }
  if (side === 'L' && st.seq && st.seq[st.linked.size] !== i) { orderTrip(st, el); return; }
  if (side === 'L') { st.sel = i; document.querySelectorAll('#sLeft .wire').forEach(b => b.classList.toggle('sel', +b.dataset.i === i)); paintStreamers(st); beep(500, .04); return; }
  if (st.sel === null) { $('#sMsg').innerHTML = 'Pick a wire on the <b>left</b> first.'; return; }
  if (i === st.sel) {
    st.linked.add(i); beep(700 + st.linked.size * 80, .07, 'triangle');
    const twin = st.twins ? st.twins[i] : null;
    if (twin != null) st.linked.add(twin);
    document.querySelectorAll('.wire[data-i="' + i + '"]').forEach(b => { b.classList.add('ok'); b.classList.remove('sel'); });
    if (twin != null) {
      document.querySelectorAll('.wire[data-i="' + twin + '"]').forEach(b => b.classList.add('ok'));
      $('#sMsg').innerHTML = 'Good splice. The <b>paper streamer</b> pulled its twin into place too!';
    } else if (st.twins) {
      $('#sMsg').innerHTML = 'Good splice. Keep matching the remaining wires.';
    }
    st.sel = null;
    paintStreamers(st);
    if (st.linked.size === st.n) { drawSpliceLines(st); spliceEnd(st, false); }
    else {
      if (st.rattle) rattleSplice(st);
      if (st.seq) $('#sMsg').innerHTML = 'Good splice, load is holding. Next up: <b>' + ORD[st.linked.size] + '</b>.';
      if (st.surge && st.surgeI != null && st.linked.has(st.surgeI)) { st.surgeI = null; paintSurge(st); }
      drawSpliceLines(st);
    }
  } else {
    st.miss++; st.tl -= 1; $('#sMiss').textContent = st.miss; beep(130, .12, 'sawtooth');
    el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad');
    $('#sMsg').innerHTML = 'Wrong match. <b>-1 second</b>.';
  }
}
function drawSpliceLines(st) {
  const box = $('#sBox').getBoundingClientRect();
  let h = '';
  for (const i of st.linked) {
    const a = document.querySelector('#sLeft .wire[data-i="' + i + '"]').getBoundingClientRect();
    const b = document.querySelector('#sRight .wire[data-i="' + i + '"]').getBoundingClientRect();
    const x1 = a.right - box.left, y1 = a.top + a.height / 2 - box.top, x2 = b.left - box.left, y2 = b.top + b.height / 2 - box.top, mx = (x1 + x2) / 2;
    h += '<path d="M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" stroke="#000" stroke-width="9" fill="none"/><path d="M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" stroke="' + WIRES[i].c + '" stroke-width="5" fill="none"/>';
  }
  if (st.surge && st.surgeI != null && !st.linked.has(st.surgeI)) {
    const aEl = document.querySelector('#sLeft .wire[data-i="' + st.surgeI + '"]');
    const bEl = document.querySelector('#sRight .wire[data-i="' + st.surgeI + '"]');
    if (aEl && bEl) {
      const a = aEl.getBoundingClientRect(), b = bEl.getBoundingClientRect();
      const x1 = a.right - box.left, y1 = a.top + a.height / 2 - box.top, x2 = b.left - box.left, y2 = b.top + b.height / 2 - box.top;
      const mx = (x1 + x2) / 2, jag = (y1 + y2) / 2;
      h += '<path d="M' + x1 + ' ' + y1 + ' L' + (mx - 18) + ' ' + (jag - 10) + ' L' + (mx - 4) + ' ' + (jag + 8) + ' L' + (mx + 10) + ' ' + (jag - 12) + ' L' + x2 + ' ' + y2 + '" stroke="#ff8a00" stroke-width="3" fill="none" stroke-linejoin="round"/>';
    }
  }
  $('#sLines').innerHTML = h;
}
function spliceEnd(st, timedOut) {
  if (st.over) return; st.over = true;
  stopSurge(st);
  $('#sMsg').innerHTML = timedOut ? '<b>Time!</b> Taping up a temporary patch…' : st.miss === 0 ? '<b>CLEAN SPLICE!</b>' : 'Spliced. ' + st.miss + ' slip' + (st.miss > 1 ? 's' : '') + '.';
  beep(timedOut ? 120 : 1200, .2, 'triangle');
  setTimeout(() => { if (SP.st === st) SP.st = null; st.done({ mistakes: st.miss, timedOut, timeLeft: Math.max(0, st.tl) }); }, 700);
}
$('#sBox').addEventListener('click', e => { const b = e.target.closest('.wire'); if (b) spliceTap(b.dataset.side, +b.dataset.i, b); });
window.addEventListener('resize', () => { if (SP.st) drawSpliceLines(SP.st); });
window.addEventListener('keydown', e => {
  const st = SP.st; if (cur !== 'splice' || !st || st.over) return;
  const k = +e.key; if (!(k >= 1 && k <= st.n)) return;
  if (st.sel === null) { const i = k - 1; if (!st.linked.has(i)) spliceTap('L', i, document.querySelector('#sLeft .wire[data-i="' + i + '"]')); }
  else { const wi = st.order[k - 1]; spliceTap('R', wi, document.querySelector('#sRight .wire[data-i="' + wi + '"]')); }
});

/* ---------- end of night, score, share ---------- */
function scoreNow(win) {
  let s = litCount() * 100 + S.stats.cleanClimb * 50 + S.stats.cleanSplice * 50 + S.stats.cleared * 10 - stormCount() * 5;
  if (win) s += 300 + Math.max(0, S.turns) * 40;
  return Math.max(0, s);
}
function emojiMap() {
  let out = '';
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { const c = cell(x, y); let e = '⬛'; if (c.house >= 0) e = S.houses[c.house].lit ? '🟨' : '🟫'; else if (c.job >= 0) e = S.jobs[c.job].fixed ? '🟩' : '🟥'; if (c.storm && !(c.house >= 0 && S.houses[c.house].lit)) e = '🟪'; out += e; } out += '\n'; }
  return out;
}
let shareText = '';
function endNight(win, line) {
  S.over = true; S.win = win;
  const score = scoreNow(win);
  let newClue = null;
  if (!practice) {
    store.plays = (store.plays || 0) + 1;
    if (!(store.best[night] >= score)) store.best[night] = score;
    const cl = clueFor(night);
    if (cl && !store.clues[night]) { store.clues[night] = true; newClue = cl; }
    save();
  }
  $('#rTitle').textContent = win ? 'LIGHTS ON!' : 'LINES STILL DOWN';
  $('#rLine').innerHTML = line + '<br>' + litCount() + '/' + S.houses.length + ' houses lit · ' + Math.max(0, S.turns) + ' turns left' + (practice ? '<br><b>Practice night</b> (' + pretty(night) + '). Scores and clues only count on tonight’s real date.' : '');
  $('#rScore').textContent = score;
  $('#rBest').textContent = practice ? '' : 'Best tonight: ' + store.best[night];
  const climbs = S.rows.map(r => r.c).join(''), splices = S.rows.map(r => r.s).join('');
  const grid = emojiMap();
  shareText = '⚡ Lines Down: Night Shift · ' + pretty(night) + '\n' + (win ? '💡 Lights on ' : '⛈️ Storm won · ') + litCount() + '/' + S.houses.length + ' lit · ' + Math.max(0, S.turns) + ' turns left\n' + grid + '🧗 ' + (climbs || '—') + '\n🔌 ' + (splices || '—') + '\nScore ' + score + '\n' + SITE;
  $('#rGrid').textContent = grid + '🧗 ' + (climbs || '—') + '\n🔌 ' + (splices || '—');
  const rc = $('#rClue');
  if (newClue) { rc.hidden = false; rc.innerHTML = '<span class="gl">' + newClue.glyph + '</span><b>NEW NIGHT LOG PIECE: ' + newClue.title + '</b><p>' + newClue.text + '</p>'; }
  else if (practice && clueFor(night)) { const pc = clueFor(night); rc.hidden = false; rc.innerHTML = '<span class="gl">' + pc.glyph + '</span><b>PRACTICE PREVIEW · NIGHT LOG PIECE: ' + pc.title + '</b><p>' + pc.text + '</p>'; }
  else if (!practice && store.clues[night]) { rc.hidden = false; rc.innerHTML = '<b>Tonight’s piece is already in your Night Log.</b>'; }
  else rc.hidden = true;
  $('#shareNote').textContent = '';
  beep(win ? 784 : 150, .3, 'triangle');
  setTimeout(() => show('result'), 700);
}
$('#shareBtn').onclick = async () => {
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text: shareText }); return; } } catch (e) {}
  try { await navigator.clipboard.writeText(shareText); $('#shareNote').textContent = 'Copied! Paste it anywhere.'; }
  catch (e) { $('#shareNote').textContent = 'Copy this:\n' + shareText; }
};
$('#againBtn').onclick = () => { newNight(); show('map'); };

/* ---------- Night Log (the meta-puzzle) ---------- */
function renderLog() {
  const preview = practice && S && S.over ? clueFor(night) : null;
  const hasClue = c => !!(store.clues[c.date] || (preview && preview.date === c.date));
  const pieces = CFG.clues.filter(hasClue);
  const lcv = $('#logCv'), ctx = lcv.getContext('2d'); ctx.setTransform(2, 0, 0, 2, 0, 0);
  const M = CFG.hiddenMap, cols = M[0].length, rows = M.length, ts = 24;
  const open = new Set(); pieces.forEach(p => { for (let x = p.reveal[0]; x <= p.reveal[1]; x++) open.add(x); });
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * ts, py = y * ts;
    if (!open.has(x)) { ctx.fillStyle = (x + y) % 2 ? '#141024' : '#181230'; ctx.fillRect(px, py, ts, ts); ctx.fillStyle = '#2c2448'; ctx.fillRect(px + 10, py + 10, 3, 3); continue; }
    const ch = M[y][x];
    ctx.fillStyle = '#d8c79a'; ctx.fillRect(px, py, ts, ts);
    ctx.fillStyle = '#c9b683'; ctx.fillRect(px + (x * 7) % 20, py + (y * 5) % 20, 3, 3);
    if (ch === '~') { ctx.fillStyle = '#4a7fb0'; ctx.fillRect(px, py, ts, ts); ctx.fillStyle = '#7fb3e0'; ctx.fillRect(px + 4, py + 8, 10, 2); }
    if (ch === '=') { ctx.fillStyle = '#7a6544'; ctx.fillRect(px, py + 8, ts, 8); }
    if (ch === 'T') { ctx.fillStyle = '#3f6b3a'; ctx.beginPath(); ctx.arc(px + 12, py + 12, 8, 0, 7); ctx.fill(); }
    if (ch === 'h') { ctx.fillStyle = '#6b4a2e'; ctx.fillRect(px + 6, py + 10, 12, 10); ctx.beginPath(); ctx.moveTo(px + 4, py + 11); ctx.lineTo(px + 12, py + 4); ctx.lineTo(px + 20, py + 11); ctx.fill(); }
    if (ch === '?') { ctx.fillStyle = '#2a1e12'; ctx.fillRect(px + 2, py + 2, 20, 20); ctx.fillStyle = '#ff3ea5'; ctx.font = 'bold 16px monospace'; ctx.fillText('?', px + 7, py + 18); }
  }
  pieces.forEach(p => (p.trail || []).forEach(([x, y]) => { if (!open.has(x)) return; ctx.fillStyle = '#c0242f'; ctx.beginPath(); ctx.arc(x * ts + 12, y * ts + 12, 3, 0, 7); ctx.fill(); }));
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, cols * ts - 2, rows * ts - 2);
  const total = Math.max(CFG.cluePieces || 0, CFG.clues.length);
  $('#logCount').textContent = pieces.length + ' of ' + total + ' pieces found.' + (pieces.length ? ' The pieces lead somewhere.' : ' Finish a night to find the first one.');
  let h = '';
  for (let i = 0; i < total; i++) {
    const c = CFG.clues[i];
    if (c && hasClue(c)) h += '<div class="pc"><b>#' + (i + 1) + ' · ' + c.kind.toUpperCase() + (store.clues[c.date] ? '' : ' · PRACTICE PREVIEW') + '</b><span class="gl">' + c.glyph + '</span><b>' + c.title + '</b><p>' + c.text + '</p></div>';
    else h += '<div class="pc lock"><b>#' + (i + 1) + '</b><span class="gl">?</span><p>Locked. A future night holds this one.</p></div>';
  }
  $('#logPieces').innerHTML = h;
  const best = Object.entries(store.best).sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 10);
  $('#logBest').innerHTML = best.length ? best.map(([d, s]) => '<li><b>' + pretty(d) + '</b> · ' + s + '</li>').join('') : '<li>No nights finished yet.</li>';
  $('#logChanges').innerHTML = CFG.changelog.filter(c => c.date <= (practice ? night : realToday)).slice().reverse().map(c => '<li><b>' + pretty(c.date) + '</b> · ' + c.text + '</li>').join('') || '<li>v' + CFG.version + '</li>';
}

/* ---------- title ---------- */
function initTitle() {
  const tw = activeTwists(night);
  $('#heroArt').innerHTML = SVG.dkorn;
  document.querySelectorAll('.ci[data-sprite]').forEach(e => e.innerHTML = SVG[e.dataset.sprite]);
  const aidHelp = $('#aidHelp');
  if (aidHelp) aidHelp.hidden = !tw.flags.mutualAid;
  $('#twistBanner').innerHTML = '<b>' + (tw.isNew ? '⚡ TONIGHT’S TWIST' : '⚡ LATEST TWIST') + ' · ' + tw.tonight.title.toUpperCase() + '</b><p>' + tw.tonight.blurb + '</p>';
  const b = store.best[night];
  $('#nightLine').textContent = (practice ? 'PRACTICE · ' : 'NIGHT OF ') + pretty(night) + (b != null && !practice ? ' · Your best: ' + b : '');
}
$('#startBtn').onclick = () => { beep(660, .1); newNight(); show('map'); };
$('#helpBtn').onclick = () => show('help');
$('#logBtn').onclick = () => show('log');
$('#muteBtn').onclick = () => setMute(!muted);
setMute(muted);
initTitle();

/* test hooks (harmless for players) */
window.NS_DEBUG = {
  get S() { return S; }, SVG, get climb() { return CL.st; }, get splice() { return SP.st; }, get screen() { return cur; },
  night, practice, activeTwists, tapTile, endTurn, selectCrew, overdrive, toggleLift, liftSpots, coffeeRun, canCoffee, reach, fixTargets, clearTargets, stepPath, store: () => store,
  pickLightningWarns, strikeLightning, groundLightning, warnedAt, hotStick, windTiles, pickHailWarns, dropHail, hailAt, pickSnowWarns, dropSnow, snowAt,
  solveSplice(miss = 0) {
    const st = SP.st; if (!st) return; st.miss = miss;
    const step = () => {
      if (SP.st !== st || st.over) return;
      for (let i = 0; i < st.n; i++) {
        if (st.linked.has(i) || (st.surge && st.surgeI === i) || (st.seq && st.seq[st.linked.size] !== i)) continue;
        st.sel = i; spliceTap('R', i, document.querySelector('#sRight .wire[data-i="' + i + '"]'));
      }
      if (!st.over && st.linked.size < st.n) setTimeout(step, 180);
    };
    step();
  },
  finishClimb(hits = 0) { const st = CL.st; if (!st) return; st.hits = hits; st.hearts = 3 - hits; st.haz = []; st.h = st.target; }
};
})();
