// Dkorn Clock-In. One punch a day, saved on this phone.
// Weather reads Open-Meteo for Bensalem. Nothing else leaves the phone.
// pass.js holds the record a pass can mirror later. It does not connect one.

import {
  LINES, HOW_IT_WORKS, MARKS, chipText, emptyState, forceGag,
  localISO, missedState, nextShiftText, nextStoryDay, onShift, phaseOf,
  punch, reconcile, rehiredState, sanitize, seasonKey, skipDay, statusLine,
  storyOpenCount, withDays
} from './rules.js';
import { toPassRecord } from './pass.js';
import { mountScene, skyName } from './scene.js';
import {
  applyStoryArt, cameoForStreak, lineForDate, moodFromReading, normalizeManifest,
  readLines, shareBlurb, syncCrew, xIntentUrl
} from './v2.js';
import { canvasBlob, paintCard } from './sharecard.js';

const KEY = 'xcomix.dkorn-clockin.v1';
const SOUND_KEY = 'xcomix.dkorn-clockin.sound';
const WEATHER_KEY = 'xcomix.dkorn-clockin.weather';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=40.10&longitude=-74.95&current=temperature_2m,precipitation,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York';
const HOUR = 60 * 60 * 1000;

const params = new URLSearchParams(location.search);
const debugOn = params.get('debug') === '1';

let pack = { storyEvery: 7, story: [], gags: [], secrets: [] };
let manifest = normalizeManifest(null);
let dayLines = [];
let state = emptyState();
let sessionNote = '';
let saveError = '';
let skyPick = '';
let weather = null;
let weatherPick = '';
let soundOn = false;
let shareNote = '';
let shareSquare = '';
let shareZones = null;
let flipKeys = new Set();
let stopScene = function () {};
const clock = { today: localISO(new Date()) };

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function todayLine(today) {
  return lineForDate(today, dayLines);
}

function featureArt(mode) {
  if (mode !== 'on') return null;
  const cameo = cameoForStreak(state.streak, manifest.crew);
  if (cameo && cameo.image) {
    return { src: cameo.image, alt: cameo.alt || cameo.name, caption: cameo.caption };
  }
  const id = activeMood();
  if (!id || (id === 'clear' && !weatherPick)) return null;
  const item = moodMeta(id);
  if (!item || !item.image) return null;
  let caption = item.caption || '';
  if (!weatherPick && weather && Number.isFinite(weather.tempF)) {
    caption = caption.replace(/\.$/, '') + '. ' + Math.round(weather.tempF) + '\u00b0F.';
  }
  return { src: item.image, alt: item.alt || caption, caption };
}

function spoken(today) {
  const mode = phaseOf(state, today);
  if (mode === 'on') {
    const feature = featureArt(mode);
    if (feature && feature.caption) return feature.caption;
    const line = todayLine(today);
    if (line) return line;
  }
  return statusLine(state, today);
}

function activeMood() {
  if (weatherPick === 'off') return '';
  if (weatherPick) return weatherPick;
  return weather && weather.mood ? weather.mood : '';
}

function moodMeta(id) {
  return manifest.weather.find(item => item.id === id) || null;
}

function keepCrew(next) {
  return syncCrew(next, manifest.crew);
}

function sceneLine(mode) {
  if (mode === 'nap') return 'Dkorn, antlers through his yellow hard hat, is asleep in the bucket and snoring.';
  if (mode === 'wawa') return 'The bucket truck is parked at a corner store with a Gone to Wawa sign. Dkorn\'s antlers and hard hat show in the cab.';
  if (mode === 'off') return 'The Route 13 block is going dark, window by window.';
  if (mode === 'on') return 'Dkorn, an antlered ape-moose in a yellow hard hat, hi-vis vest, and chain, works the wires from the bucket with a sparking cable and a pretzel.';
  return 'Dkorn, an antlered ape-moose in a yellow hard hat and hi-vis vest, waits by the bucket truck on Route 13 with a pretzel.';
}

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

function webpOf(png) {
  return png && /\.png$/i.test(png) ? png.replace(/\.png$/i, '.webp') : '';
}

function media(item, cls) {
  const png = safeSrc(item && item.image);
  if (!png) return '';
  const alt = (item.alt || item.title || '').trim();
  const tall = safeSrc(item && item.image4x5);
  let html = '<picture>';
  if (tall) {
    const tallWebp = webpOf(tall);
    if (tallWebp) html += '<source media="(max-width: 759px)" srcset="' + esc(tallWebp) + '" type="image/webp">';
    html += '<source media="(max-width: 759px)" srcset="' + esc(tall) + '">';
  }
  const webp = webpOf(png);
  if (webp) html += '<source srcset="' + esc(webp) + '" type="image/webp">';
  html += '<img src="' + esc(png) + '" alt="' + esc(alt) + '"' + (cls ? ' class="' + cls + '"' : '') + '>';
  html += '</picture>';
  return html;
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
  if (!gag) return '';
  const img = media(gag, 'gag-art');
  const shown = reducedMotion() ? ' gag in' : ' gag';
  const cap = gag.caption ? '<p>' + esc(gag.caption) + '</p>' : '';
  return '<figure class="' + shown.trim() + '" id="gag">' +
    (img || drawGag(gag.id)) +
    '<figcaption><b>' + esc(gag.title) + '</b>' + cap + '</figcaption></figure>';
}

function frame(item, kicker, dayLabel, id) {
  const img = media(item);
  const slot = img
    ? '<div class="artslot filled">' + img + '</div>'
    : '<div class="artslot"><span class="tag ghost">Placeholder</span><p>' + esc(item.scene) + '</p><small>Art slot. Set image in panels.json.</small></div>';
  const flip = flipKeys.has(id) ? ' flip' : '';
  const line = item.caption || (!img ? item.scene : '');
  return '<article class="frame' + flip + '" id="' + esc(id) + '">' + slot +
    '<div class="cap"><span class="tag">' + esc(kicker) + '</span>' +
    (dayLabel ? '<b class="daynum">' + esc(dayLabel) + '</b>' : '') +
    '<h3>' + esc(item.title || 'Panel') + '</h3>' +
    (line ? '<p class="scene">' + esc(line) + '</p>' : '') +
    '</div></article>';
}

function storyFrames(days) {
  const every = everyOf();
  const list = storyList();
  const open = storyOpenCount(days, every, list.length);
  if (!open) {
    return '<p class="lead">No story panels yet. The first one opens at ' + every + ' days on the clock.</p>';
  }
  return '<div class="pages">' + list.slice(0, open).map((item, i) =>
    frame(item, 'Story', 'Day ' + ((i + 1) * every), 'story-' + (i + 1))
  ).join('') + '</div>';
}

function secretFrames() {
  if (!state.secrets.length) {
    return '<p class="lead">No season secret yet. Call him back from a blackout, once each season.</p>';
  }
  return '<div class="pages">' + state.secrets.map(key => {
    const meta = secretMeta(key) || {
      title: 'Season secret',
      scene: 'A quiet panel for ' + seasonLabel(key) + '.',
      image: '',
      alt: ''
    };
    return frame(meta, 'Secret', seasonLabel(key), 'secret-' + key);
  }).join('') + '</div>';
}

const STICKER_ART = {
  sticker: ['art/milestones/milestone_day7_hat_128.png', 'art/milestones/milestone_day7_hat.png'],
  patch: ['art/milestones/milestone_day30_vest_128.png', 'art/milestones/milestone_day30_vest.png'],
  tine: ['art/milestones/milestone_day100_antler_128.png', 'art/milestones/milestone_day100_antler.png']
};

function marksHtml(days) {
  if (days < MARKS[0].days) return '';
  return '<ul class="marks">' + MARKS.map(m => {
    const on = days >= m.days;
    const pair = STICKER_ART[m.id];
    const alt = m.name + (on ? ', earned' : ', not yet');
    return '<li class="mark ' + m.id + (on ? ' on' : ' off') + '">' +
      '<img src="' + esc(pair[0]) + '" srcset="' + esc(pair[0]) + ' 1x, ' + esc(pair[1]) + ' 2x" width="64" height="64" alt="' + esc(alt) + '">' +
      '</li>';
  }).join('') + '</ul>';
}

function debugHtml(today) {
  if (!debugOn) return '';
  const gagButtons = gagList().map((g, i) =>
    '<button type="button" data-act="debug" data-debug="gag" data-i="' + i + '">' + esc(g.title) + '</button>'
  ).join('');
  return '<section class="debug" id="debug">' +
    '<h2>Test controls</h2>' +
    '<p>Skip a day walks the shift and keeps your days. The other buttons replace the save on this phone.</p>' +
    '<p class="debug-now">Phase: ' + esc(phaseOf(state, today)) + '. Season ' + esc(seasonKey(today) || '—') +
      '. Weather: ' + esc(activeMood() || 'normal') + '.</p>' +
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
    '<button type="button" data-act="debug" data-debug="sky" data-sky="dawn">Dawn</button>' +
    '<button type="button" data-act="debug" data-debug="sky" data-sky="day">Day</button>' +
    '<button type="button" data-act="debug" data-debug="sky" data-sky="dusk">Dusk</button>' +
    '<button type="button" data-act="debug" data-debug="sky" data-sky="night">Night</button>' +
    '<button type="button" data-act="debug" data-debug="weather" data-mood="rain">Rain</button>' +
    '<button type="button" data-act="debug" data-debug="weather" data-mood="snow">Snow</button>' +
    '<button type="button" data-act="debug" data-debug="weather" data-mood="heat">Heat</button>' +
    '<button type="button" data-act="debug" data-debug="weather" data-mood="wind">Wind</button>' +
    '<button type="button" data-act="debug" data-debug="weather" data-mood="clear">Clear</button>' +
    '<button type="button" data-act="debug" data-debug="weather" data-mood="off">Weather off</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="3">Day 3 cameo</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="10">Day 10 cameo</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="17">Day 17 cameo</button>' +
    '<button type="button" data-act="debug" data-debug="days" data-days="24">Day 24 cameo</button>' +
    '</div></section>';
}

function heroFor(mode) {
  const files = {
    on: 'art/dkorn/dkorn_on_shift.png',
    nap: 'art/dkorn/dkorn_napping.png',
    wawa: 'art/dkorn/dkorn_gone_to_wawa.png',
    cheer: 'art/dkorn/dkorn_callback_cheer.png'
  };
  const alts = {
    on: 'Dkorn, an antlered ape-moose in a yellow hard hat, stands in the bucket holding a sparking cable and a pretzel.',
    nap: 'Dkorn asleep in the bucket, antlers up through his hard hat, snoring over a pretzel.',
    wawa: 'Dkorn walking off in his hi-vis vest, antlers through the hard hat, coffee in hand, beside a sign that says Gone to Wawa.',
    cheer: 'Dkorn cheering with both arms up, sparking cable in one hand and a pretzel in the other, antlers wide.'
  };
  const feature = featureArt(mode);
  if (feature) return { src: feature.src, alt: feature.alt };
  let key = 'on';
  if (mode === 'nap') key = 'nap';
  else if (mode === 'wawa') key = 'wawa';
  else if (state.justRehired || (mode === 'on' && (state.daysOnClock === 7 || state.daysOnClock === 30 || state.daysOnClock === 100))) key = 'cheer';
  return { src: files[key], alt: alts[key] };
}

function heroTag(hero) {
  const src = safeSrc(hero.src);
  const webp = src.indexOf('art/v2/') === 0 ? webpOf(src) : '';
  const img = '<img class="hero" id="hero" src="' + esc(src) + '" alt="' + esc(hero.alt) + '">';
  if (!webp) return img;
  return '<picture><source srcset="' + esc(webp) + '" type="image/webp">' + img + '</picture>';
}

function wordmarkHtml() {
  const src = safeSrc(manifest.wordmark);
  if (!src) return '<h1 class="wordmark">Clock in. <span>Lights on.</span></h1>';
  const webp = webpOf(src);
  const img = '<img src="' + esc(src) + '" alt="Clock in. Lights on.">';
  const picture = webp
    ? '<picture><source srcset="' + esc(webp) + '" type="image/webp">' + img + '</picture>'
    : img;
  return '<h1 class="wordmark">' + picture + '</h1>';
}

function weatherBlock(mode) {
  if (mode !== 'on' || featureArt(mode)) return '';
  if (activeMood() !== 'clear' || weatherPick) return '';
  const item = moodMeta('clear');
  if (!item || !item.caption) return '';
  return '<p class="wxchip" id="weather">' + esc(item.caption) + '</p>';
}

function cameoBlock() {
  return '';
}

function crewHtml() {
  const met = manifest.crew.filter(person => state.crew.includes(person.id));
  if (!met.length) {
    return '<div class="row"><span class="k">Crew</span><span class="v">Nobody yet</span></div>';
  }
  return '<div class="row crewrow"><span class="k">Crew</span><ul class="crew">' + met.map(person => {
    const img = person.image ? '<img src="' + esc(person.image) + '" alt="">' : '';
    return '<li>' + img + '<b>' + esc(person.name) + '</b></li>';
  }).join('') + '</ul></div>';
}

function shareHtml(today) {
  const lightsOn = phaseOf(state, today) !== 'off';
  const href = xIntentUrl(state.daysOnClock, lightsOn);
  const preview = shareNote
    ? '<div class="share-out" id="share-out"><img id="share-preview" alt="Your time card, ready to share" src="' + shareNote + '">' +
      '<img id="share-preview-square" alt="Square time card" src="' + shareSquare + '"></div>'
    : '';
  return '<div class="sharebar">' +
    '<button type="button" data-act="share">Share my time card</button>' +
    '<a class="xpost" target="_blank" rel="noopener" href="' + esc(href) + '">Post on X</a>' +
    '</div>' + preview;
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
    ? '<p class="lead" id="gal-next">' + open + ' open. ' + esc(storyNote) + '</p>'
    : '';
  const note = sessionNote ? '<p class="banner" id="unlock">' + esc(sessionNote) + '</p>' : '';
  const foot = saveError
    ? '<p class="fine warn">' + esc(saveError) + '</p>'
    : '<p class="fine">Saved on this phone. No account.</p>';

  const sky = skyPick || skyName(now);
  const call = mode === 'off' ? ' call' : '';
  const hero = heroFor(mode);
  const wx = weatherBlock(mode);
  const cameo = cameoBlock(mode);
  const stageClass = 'stage ' + mode;
  const line = todayLine(today);
  return wordmarkHtml() +
    '<p class="deck">Dkorn Clock-In. Route 13. One punch a day.</p>' +
    '<article class="' + stageClass + '" id="card" data-phase="' + mode + '" data-sky="' + esc(sky) + '" data-gag="' + esc(state.gagId || '') + '">' +
      '<svg class="street" id="street" role="img" aria-label="' + esc(sceneLine(mode)) + '"></svg>' +
      heroTag(hero) +
      '<p class="bubble status">' + esc(spoken(today)) + '</p>' +
      '<div class="punch" id="punch" aria-hidden="true"><div class="slot"><div class="timecard"><b>DKORN</b><span>RT 13</span><em class="stamp">IN</em></div></div></div>' +
      wx +
      cameo +
      gagBlock(mode) +
    '</article>' +
    '<section class="timecard-sheet" aria-label="Time card">' +
      '<div class="cardhead"><h2>Time card</h2>' +
        '<button class="sound" type="button" data-act="sound" aria-pressed="' + (soundOn ? 'true' : 'false') + '">' +
          (soundOn ? 'Sound on' : 'Sound off') + '</button></div>' +
      '<p class="chip">' + esc(chipText(state, today)) + '</p>' +
      marksHtml(days) +
      '<button class="go' + call + '" type="button" data-act="punch"' + disabled + '>' +
        '<span class="k">' + actionLabel + '</span>' +
        '<span class="v">' + actionHint + '</span>' +
      '</button>' +
      '<div class="row"><span class="k">Days on the Clock</span><span class="v" id="days">' + days + '</span></div>' +
      '<div class="row"><span class="k">Streak</span><span class="v" id="streak">' + state.streak + '</span></div>' +
      '<div class="row today"><span class="k">Today</span><p>' + esc(line || 'The line is still on the truck.') + '</p></div>' +
      crewHtml() +
      '<div class="row"><span class="k">Next Shift</span><span class="v" id="next">' + esc(nextShiftText(state, today, now)) + '</span></div>' +
      shareHtml(today) +
      '<div class="row note"><span class="k">How It Works</span><p>' + esc(HOW_IT_WORKS) + '</p></div>' +
      '<a class="row link" href="../"><span class="k">Arcade</span><span class="v">Back to the arcade</span></a>' +
    '</section>' +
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

function kaChunk() {
  if (!soundOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const ac = audioContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.13);
    const len = Math.floor(ac.sampleRate * 0.04);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const noise = ac.createBufferSource();
    noise.buffer = buf;
    const ng = ac.createGain();
    ng.gain.value = 0.08;
    noise.connect(ng);
    ng.connect(ac.destination);
    noise.start(now);
  } catch (e) { /* this browser stayed quiet */ }
}

function render(opts) {
  const now = new Date();
  const today = localISO(now);
  clock.today = today;
  const root = document.getElementById('app');
  if (!root) return;
  stopScene();
  root.innerHTML = view(today, now);
  const live = document.getElementById('live');
  if (live) live.textContent = spoken(today);
  const slot = document.getElementById('shift-record');
  if (slot) {
    const open = storyOpenCount(state.daysOnClock, everyOf(), storyList().length);
    slot.textContent = JSON.stringify(toPassRecord(state, open));
  }
  const canvas = document.getElementById('street');
  const mode = phaseOf(state, today);
  if (canvas) {
    const reduced = reducedMotion();
    const handle = mountScene(canvas, {
      mode: mode,
      sky: skyPick || skyName(now),
      reduced: reduced,
      celebrate: opts && opts.celebrate && !reduced ? 1 : 0,
      onDark: function () {
        const gag = document.getElementById('gag');
        if (gag) gag.classList.add('in');
      }
    });
    stopScene = handle.stop;
  }
  if (opts && opts.celebrate) {
    requestAnimationFrame(function () {
      const punchEl = document.getElementById('punch');
      const hero = document.getElementById('hero');
      const stage = document.getElementById('card');
      if (!reducedMotion()) {
        if (punchEl) punchEl.classList.add('chunk');
        if (hero) hero.classList.add('wiggle');
        if (stage) stage.classList.add('sparked');
      }
      kaChunk();
    });
  }
  if (opts && opts.scrollUnlock) {
    const unlock = document.getElementById('unlock');
    if (unlock) unlock.scrollIntoView({ block: 'start' });
  }
}

function audioContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    const ac = audioContext.ac || (audioContext.ac = new AC());
    if (ac.state === 'suspended') ac.resume();
    return ac;
  } catch (e) {
    return null;
  }
}

function sparkZap() {
  if (!soundOn) return;
  const src = manifest.spark || 'art/v2/audio/sfx_spark.mp3';
  try {
    const audio = sparkZap.audio || (sparkZap.audio = new Audio(src));
    if (audio.src && !audio.src.endsWith(src) && !sparkZap.fellBack) audio.src = src;
    audio.currentTime = 0;
    const attempt = audio.play();
    if (attempt && attempt.catch) {
      attempt.catch(() => {
        if (!sparkZap.fellBack && manifest.sparkWav) {
          sparkZap.fellBack = true;
          audio.src = manifest.sparkWav;
          audio.play().catch(() => {});
        }
      });
    }
  } catch (e) { /* this browser stayed quiet */ }
}

function stickerSrcs(days) {
  return MARKS.filter(mark => days >= mark.days).map(mark => STICKER_ART[mark.id][0]);
}

async function onShare() {
  const today = localISO(new Date());
  const lightsOn = phaseOf(state, today) !== 'off';
  const blurb = shareBlurb(state.daysOnClock, lightsOn);
  const wide = document.createElement('canvas');
  wide.width = 1200;
  wide.height = 675;
  const square = document.createElement('canvas');
  square.width = 1080;
  square.height = 1080;
  const opts = {
    days: state.daysOnClock,
    streak: state.streak,
    line: todayLine(today) || statusLine(state, today),
    stickers: stickerSrcs(state.daysOnClock),
    zones: shareZones
  };
  try {
    await paintCard(wide, { ...opts, template: manifest.shareWide });
    await paintCard(square, { ...opts, template: manifest.shareSquare });
  } catch (e) {
    return;
  }
  shareNote = wide.toDataURL('image/png');
  shareSquare = square.toDataURL('image/png');
  render();
  const blob = await canvasBlob(wide);
  if (!blob) return;
  const file = new File([blob], 'dkorn-time-card.png', { type: 'image/png' });
  const payload = { files: [file], text: blurb, title: 'Dkorn Clock-In' };
  const canFile = navigator.canShare && navigator.canShare({ files: [file] });
  try {
    if (canFile) {
      await navigator.share(payload);
      return;
    }
    if (navigator.share) {
      await navigator.share({ text: blurb, url: 'https://petecastic.github.io/xcomix-memory/clockin/' });
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'dkorn-time-card.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

function onPunch() {
  const today = localISO(new Date());
  state = reconcile(state, today, gagList());
  const beforeCrew = new Set(state.crew);
  const beforeSecrets = state.secrets.length;
  const result = punch(state, today, LINES.length, everyOf(), storyList().length);
  if (!result.ok) return;
  state = keepCrew(result.state);
  const bits = [];
  const added = state.crew.filter(id => !beforeCrew.has(id));
  if (added.length) {
    const person = manifest.crew.find(item => item.id === added[added.length - 1]);
    bits.push((person ? person.name : 'Someone') + ' showed up.');
  }
  if (result.secret) {
    const meta = secretMeta(result.secret);
    bits.push('Secret panel unlocked. ' + (meta && meta.title ? meta.title : seasonLabel(result.secret)));
  } else if (result.state.secrets.length > beforeSecrets) {
    bits.push('Secret panel unlocked.');
  }
  if (result.storyOpened) bits.push('Story panel unlocked.');
  sessionNote = bits.join(' ');
  flipKeys = new Set();
  if (result.storyOpened) {
    flipKeys.add('story-' + storyOpenCount(state.daysOnClock, everyOf(), storyList().length));
  }
  if (result.secret) flipKeys.add('secret-' + result.secret);
  save(state);
  if (soundOn) {
    audioContext();
    sparkZap();
  }
  render({ scrollUnlock: !!sessionNote, celebrate: true });
}

function onDebug(btn) {
  const today = localISO(new Date());
  const name = btn.dataset.debug;
  sessionNote = '';
  flipKeys = new Set();
  if (name === 'reset') {
    state = emptyState();
    skyPick = '';
    weatherPick = '';
    shareNote = '';
    shareSquare = '';
  } else if (name === 'sky') skyPick = btn.dataset.sky || '';
  else if (name === 'weather') weatherPick = btn.dataset.mood || '';
  else if (name === 'skip') state = keepCrew(reconcile(skipDay(state, today), today, gagList()));
  else if (name === 'on') state = keepCrew(reconcile(onShift(today), today, gagList()));
  else if (name === 'nap') state = keepCrew(reconcile(missedState(1, today), today, gagList()));
  else if (name === 'wawa') state = keepCrew(reconcile(missedState(2, today), today, gagList()));
  else if (name === 'off') state = keepCrew(reconcile(missedState(3, today), today, gagList()));
  else if (name === 'gag') state = keepCrew(reconcile(forceGag(today, Number(btn.dataset.i), gagList()), today, gagList()));
  else if (name === 'days') state = keepCrew(reconcile(withDays(Number(btn.dataset.days), today), today, gagList()));
  else if (name === 'rehire') state = keepCrew(reconcile(rehiredState(today), today, gagList()));
  else if (name === 'clear-secret') {
    const key = seasonKey(today);
    state = keepCrew(reconcile({ ...state, secrets: state.secrets.filter(s => s !== key) }, today, gagList()));
  }
  save(state);
  render();
}

function onClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  if (btn.dataset.act === 'sound') {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch (err) { /* keep the toggle for this view */ }
    btn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    btn.textContent = soundOn ? 'Sound on' : 'Sound off';
    return;
  }
  if (btn.dataset.act === 'punch') onPunch();
  else if (btn.dataset.act === 'share') onShare();
  else if (btn.dataset.act === 'debug') onDebug(btn);
}

function readWeatherCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(WEATHER_KEY) || 'null');
    if (!saved || typeof saved.at !== 'number') return null;
    if (Date.now() - saved.at > HOUR) return null;
    if (!saved.mood) return null;
    return saved;
  } catch (e) {
    return null;
  }
}

async function loadWeather() {
  const cached = readWeatherCache();
  if (cached) {
    weather = cached;
    return;
  }
  try {
    const res = await fetch(WEATHER_URL);
    if (!res.ok) return;
    const data = await res.json();
    const current = data && data.current ? data.current : null;
    if (!current) return;
    const mood = moodFromReading({
      code: current.weather_code,
      tempF: current.temperature_2m,
      windMph: current.wind_speed_10m,
      precip: current.precipitation
    });
    if (!mood) return;
    weather = {
      at: Date.now(),
      mood,
      tempF: Number(current.temperature_2m),
      windMph: Number(current.wind_speed_10m)
    };
    try { localStorage.setItem(WEATHER_KEY, JSON.stringify(weather)); } catch (e) { /* the mood can stay for this view */ }
  } catch (e) { /* normal art, no banner */ }
}

async function boot() {
  const res = await fetch(new URL('./panels.json', import.meta.url));
  if (!res.ok) throw new Error('panels');
  pack = await res.json();
  try {
    const manifestUrl = new URL('./art/v2/manifest.json', import.meta.url);
    const manifestRes = await fetch(manifestUrl);
    if (manifestRes.ok) {
      manifest = normalizeManifest(await manifestRes.json());
      applyStoryArt(pack, manifest);
      const lineRes = await fetch(new URL(manifest.linesFile || 'lines.json', manifestUrl));
      if (lineRes.ok) dayLines = readLines(await lineRes.json());
      const zoneRes = await fetch(new URL('share/zones.json', manifestUrl));
      if (zoneRes.ok) shareZones = await zoneRes.json();
    }
  } catch (e) { /* the shift still runs without the extra art */ }
  try { soundOn = localStorage.getItem(SOUND_KEY) === '1'; } catch (e) { soundOn = false; }
  state = keepCrew(reconcile(sanitize(loadRaw(), LINES.length), clock.today, gagList()));
  save(state);
  const app = document.getElementById('app');
  if (app) app.addEventListener('click', onClick);
  render();
  loadWeather().then(() => {
    if (!weatherPick) render();
  });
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
