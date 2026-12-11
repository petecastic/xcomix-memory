// Dkorn Clock-In. One punch a day, saved on this phone.
// pass.js holds the record a pass can mirror later. Nothing here dials out.

import {
  LINES, HOW_IT_WORKS, activeMarks, chipText, emptyState, forceGag,
  localISO, missedState, nextShiftText, nextStoryDay, onShift, phaseOf,
  punch, reconcile, rehiredState, sanitize, seasonKey, skipDay, statusLine,
  storyOpenCount, withDays
} from './rules.js';
import { toPassRecord } from './pass.js';

const KEY = 'xcomix.dkorn-clockin.v1';
const PORTRAIT = '../arcade/dkorn-art/dkorn_face.jpg';
const PORTRAIT_ALT = 'Dkorn, the antlered ape-moose, yellow hard hat over his antlers, hi-vis vest and chain, holding a cable spool.';

const params = new URLSearchParams(location.search);
const debugOn = params.get('debug') === '1';

let pack = { storyEvery: 7, story: [], gags: [], secrets: [] };
let state = emptyState();
let sessionNote = '';
let saveError = '';
const clock = { today: localISO(new Date()) };

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function safeSrc(s) {
  const t = String(s || '').trim();
  if (!t || /^(javascript|data):/i.test(t)) return '';
  return t;
}

function everyOf() {
  const n = Number(pack.storyEvery);
  return n > 0 ? n : 7;
}

function storyList() {
  return Array.isArray(pack.story) ? pack.story : [];
}

function gagList() {
  return Array.isArray(pack.gags) ? pack.gags : [];
}

function secretList() {
  return Array.isArray(pack.secrets) ? pack.secrets : [];
}

function loadRaw() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch (e) {
    return null;
  }
}

function save(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    saveError = '';
  } catch (e) {
    saveError = 'This browser did not keep the save.';
  }
}

function secretMeta(key) {
  const q = Number(String(key).split('-Q')[1]);
  return secretList().find(s => s.quarter === q) || null;
}

function seasonLabel(key) {
  const bits = String(key).split('-Q');
  if (bits.length !== 2) return key;
  return bits[0] + ' Q' + bits[1];
}

function media(item) {
  const src = safeSrc(item && item.image);
  if (!src) return '';
  const alt = (item.alt || item.title || '').trim();
  return '<img src="' + esc(src) + '" alt="' + esc(alt) + '">';
}

function drawGag(id) {
  if (id === 'gag-sign') return '<div class="draw sign" aria-hidden="true"><span>GONE<br>TO WAWA</span></div>';
  if (id === 'gag-tarp') return '<div class="draw tarp" aria-hidden="true"><i></i><b>Zzz</b></div>';
  if (id === 'gag-dash') return '<div class="draw dash" aria-hidden="true"><i class="hat"></i><i class="pret"></i></div>';
  if (id === 'gag-glove') return '<div class="draw glove" aria-hidden="true"><i></i></div>';
  return '<div class="draw crooked" aria-hidden="true"><i></i><b>BACK WHEN<br>THE LIGHTS ARE</b></div>';
}

function gagBlock(mode) {
  if (mode !== 'off') return '';
  const gag = gagList().find(g => g.id === state.gagId) || gagList()[0];
  if (!gag) return '<p class="gag-miss">The yard is dark.</p>';
  const img = media(gag);
  const tag = img ? '' : '<span class="tag ghost">Placeholder</span>';
  return '<figure class="gag">' + tag +
    (img || drawGag(gag.id)) +
    '<figcaption><b>' + esc(gag.title) + '</b><p>' + esc(gag.scene) + '</p></figcaption></figure>';
}

function frame(item, kicker, dayLabel) {
  const img = media(item);
  const slot = img
    ? '<div class="artslot filled">' + img + '</div>'
    : '<div class="artslot"><span class="tag ghost">Placeholder</span><p>' + esc(item.scene) + '</p><small>Art slot. Set image in panels.json.</small></div>';
  return '<article class="frame">' + slot +
    '<div class="cap"><span class="tag">' + esc(kicker) + '</span>' +
    (dayLabel ? '<b class="daynum">' + esc(dayLabel) + '</b>' : '') +
    '<h3>' + esc(item.title || 'Panel') + '</h3>' +
    (img ? '<p class="scene">' + esc(item.scene || '') + '</p>' : '') +
    '</div></article>';
}

function storyFrames(days) {
  const every = everyOf();
  const list = storyList();
  const open = storyOpenCount(days, every, list.length);
  if (!open) {
    return '<p class="empty">No story panels yet. The first one opens at ' + every + ' days on the clock.</p>';
  }
  return list.slice(0, open).map((item, i) => frame(item, 'Story', 'Day ' + ((i + 1) * every))).join('');
}

function secretFrames() {
  if (!state.secrets.length) {
    return '<p class="empty">No season secret yet. Call him back from a blackout, once each season.</p>';
  }
  return state.secrets.map(key => {
    const meta = secretMeta(key) || {
      title: 'Season secret',
      scene: 'A quiet panel for ' + seasonLabel(key) + '.',
      image: '',
      alt: ''
    };
    return frame(meta, 'Secret', seasonLabel(key));
  }).join('');
}

function marksHtml(days) {
  const marks = activeMarks(days);
  if (!marks.length) return '';
  return '<p class="marks">' + marks.map(m =>
    '<span class="mark ' + m.id + '">' + esc(m.name) + '</span>'
  ).join('') + '</p>';
}

function debugHtml(today) {
  if (!debugOn) return '';
  const gagButtons = gagList().map((g, i) =>
    '<button type="button" data-act="debug" data-debug="gag" data-i="' + i + '">' + esc(g.title) + '</button>'
  ).join('');
  return '<section class="debug" id="debug">' +
    '<h2>Test controls</h2>' +
    '<p>Skip a day walks the shift and keeps your days. The other buttons replace the save on this phone.</p>' +
    '<p class="debug-now">Phase: ' + esc(phaseOf(state, today)) + '. Season ' + esc(seasonKey(today) || '—') + '.</p>' +
    '<div class="rowbtns">' +
    '<button type="button" data-act="debug" data-debug="skip">Skip a day</button>' +
    '<button type="button" data-act="debug" data-debug="on">On shift</button>' +
    '<button type="button" data-act="debug" data-debug="nap">Miss 1 day</button>' +
    '<button type="button" data-act="debug" data-debug="wawa">Miss 2 days</button>' +
    '<button type="button" data-act="debug" data-debug="off">Lights out</button>' +
    gagButtons +
    '<button type="button" data-act="debug" data-debug="days" data-days="7">7 days</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="30">30 days</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="100">100 days</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="21">Gallery, 21 days</button>' +
    '<button type="button" data-act="debug" data-debug="rehire">Rehired</button>' +
    '<button type="button" data-act="debug" data-debug="clear-secret">Clear this season\'s secret</button>' +
    '<button type="button" data-act="debug" data-debug="reset">Reset</button>' +
    '</div></section>';
}

function view(today, now) {
  const mode = phaseOf(state, today);
  const days = state.daysOnClock;
  const every = everyOf();
  const total = storyList().length;
  const nextDay = nextStoryDay(days, every, total);
  const open = storyOpenCount(days, every, total);
  const actionLabel = mode === 'off' ? 'Call Him Back' : 'Clock In';
  const actionHint = mode === 'off' ? 'The lights are out' : (mode === 'on' ? 'Done today' : 'Once today');
  const disabled = mode === 'on' ? ' disabled' : '';
  const storyNote = nextDay
    ? 'Next story panel at ' + nextDay + ' days on the clock.'
    : 'All ' + total + ' story panels are open.';
  const storyLead = open
    ? '<p class="empty" id="gal-next">' + open + ' open. ' + esc(storyNote) + '</p>'
    : '';
  const note = sessionNote ? '<p class="banner" id="unlock">' + esc(sessionNote) + '</p>' : '';
  const foot = saveError
    ? '<p class="fine warn">' + esc(saveError) + '</p>'
    : '<p class="fine">Saved on this phone. No account.</p>';

  return '<h1>Dkorn Clock-In</h1>' +
    '<p class="deck">Once a day, on this phone.</p>' +
    '<article class="card ' + mode + '" id="card" data-phase="' + mode + '" data-gag="' + esc(state.gagId || '') + '">' +
      '<div class="well">' +
        '<img class="who" src="' + PORTRAIT + '" width="192" height="192" alt="' + esc(PORTRAIT_ALT) + '">' +
        '<p class="chip">' + esc(chipText(state, today)) + '</p>' +
        marksHtml(days) +
        gagBlock(mode) +
      '</div>' +
      '<p class="status">' + esc(statusLine(state, today)) + '</p>' +
    '</article>' +
    '<div class="rows">' +
      '<button class="go" type="button" data-act="punch"' + disabled + '>' +
        '<span class="k">' + actionLabel + '</span>' +
        '<span class="v">' + actionHint + '</span>' +
      '</button>' +
      '<div class="row"><span class="k">Days on the Clock</span><span class="v" id="days">' + days + '</span></div>' +
      '<div class="row"><span class="k">Streak</span><span class="v" id="streak">' + state.streak + '</span></div>' +
      '<div class="row"><span class="k">Next Shift</span><span class="v" id="next">' + esc(nextShiftText(state, today, now)) + '</span></div>' +
      '<div class="row note"><span class="k">How It Works</span><p>' + esc(HOW_IT_WORKS) + '</p></div>' +
      '<a class="row link" href="../"><span class="k">Arcade</span><span class="v">Back to the arcade</span></a>' +
    '</div>' +
    foot +
    '<section class="gallery" id="gallery" aria-label="Unlocked panels">' +
      note +
      '<h2>Story</h2>' +
      storyLead +
      storyFrames(days) +
      '<h2>Season secret</h2>' +
      secretFrames() +
    '</section>' +
    debugHtml(today);
}

function render(opts) {
  const now = new Date();
  const today = localISO(now);
  clock.today = today;
  const root = document.getElementById('app');
  if (!root) return;
  root.innerHTML = view(today, now);
  const live = document.getElementById('live');
  if (live) live.textContent = statusLine(state, today);
  const slot = document.getElementById('shift-record');
  if (slot) {
    const open = storyOpenCount(state.daysOnClock, everyOf(), storyList().length);
    slot.textContent = JSON.stringify(toPassRecord(state, open));
  }
  if (opts && opts.scrollUnlock) {
    const unlock = document.getElementById('unlock');
    if (unlock) unlock.scrollIntoView({ block: 'start' });
  }
}

function onPunch() {
  const today = localISO(new Date());
  state = reconcile(state, today, gagList());
  const beforeSecrets = state.secrets.length;
  const result = punch(state, today, LINES.length, everyOf(), storyList().length);
  if (!result.ok) return;
  state = result.state;
  const bits = [];
  if (result.secret) {
    const meta = secretMeta(result.secret);
    bits.push('Secret panel unlocked. ' + (meta && meta.title ? meta.title : seasonLabel(result.secret)));
  } else if (result.state.secrets.length > beforeSecrets) {
    bits.push('Secret panel unlocked.');
  }
  if (result.storyOpened) bits.push('Story panel unlocked.');
  sessionNote = bits.join(' ');
  save(state);
  render({ scrollUnlock: !!sessionNote });
}

function onDebug(btn) {
  const today = localISO(new Date());
  const name = btn.dataset.debug;
  sessionNote = '';
  if (name === 'reset') state = emptyState();
  else if (name === 'skip') state = reconcile(skipDay(state, today), today, gagList());
  else if (name === 'on') state = reconcile(onShift(today), today, gagList());
  else if (name === 'nap') state = reconcile(missedState(1, today), today, gagList());
  else if (name === 'wawa') state = reconcile(missedState(2, today), today, gagList());
  else if (name === 'off') state = reconcile(missedState(3, today), today, gagList());
  else if (name === 'gag') state = reconcile(forceGag(today, Number(btn.dataset.i), gagList()), today, gagList());
  else if (name === 'days') state = reconcile(withDays(Number(btn.dataset.days), today), today, gagList());
  else if (name === 'rehire') state = reconcile(rehiredState(today), today, gagList());
  else if (name === 'clear-secret') {
    const key = seasonKey(today);
    state = reconcile({ ...state, secrets: state.secrets.filter(s => s !== key) }, today, gagList());
  }
  save(state);
  render();
}

function onClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  if (btn.dataset.act === 'punch') onPunch();
  else if (btn.dataset.act === 'debug') onDebug(btn);
}

async function boot() {
  const res = await fetch(new URL('./panels.json', import.meta.url));
  if (!res.ok) throw new Error('panels');
  pack = await res.json();
  state = reconcile(sanitize(loadRaw(), LINES.length), clock.today, gagList());
  save(state);
  const app = document.getElementById('app');
  if (app) app.addEventListener('click', onClick);
  render();
  const link = document.querySelector('a[data-nav="clockin"]');
  const nav = link && link.parentElement;
  if (link && nav) {
    const navBox = nav.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    const delta = linkBox.left - navBox.left - 8;
    if (delta < 0 || linkBox.right > navBox.right) nav.scrollLeft += delta;
  }
  setInterval(() => {
    const now = new Date();
    const today = localISO(now);
    if (today !== clock.today) {
      state = reconcile(state, today, gagList());
      save(state);
      render();
      return;
    }
    const el = document.getElementById('next');
    if (el) el.textContent = nextShiftText(state, today, now);
  }, 1000);
}

boot().catch(() => {
  const app = document.getElementById('app');
  if (app) {
    app.innerHTML = '<h1>Dkorn Clock-In</h1><p class="deck">The panel list did not load. Refresh the page.</p>';
  }
});
