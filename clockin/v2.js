// Clock-In 2.0. One-liners, weather moods, and crew cameos.
// The art manifest is the list. Missing files fall back to the normal scene.

import { daysBetween } from './rules.js';

export const PAGE_URL = 'https://petecastic.github.io/xcomix-memory/clockin/';
const EPOCH = '2020-01-01';
const LINE_SEED = 0xC10C1A;
const MOODS = ['rain', 'snow', 'heat', 'wind', 'clear'];

const MOOD_COPY = {
  rain: 'Rain on the wires. The pretzel stays in the vest.',
  snow: 'Snow on the antlers. He clocks in anyway.',
  heat: 'Hot enough to soften the mustard. The bucket still goes up.',
  wind: 'The wind wants the hard hat. The antlers say no.',
  clear: 'Clear over Bensalem. The block can see him coming.'
};

const CREW_FALLBACK = [
  { id: 'bear', name: 'Bear', streak: 3 },
  { id: 'tony', name: 'Tony Two Trucks', streak: 10 },
  { id: 'overnight_guys', name: 'Overnight Guys', streak: 17 },
  { id: 'raccoon', name: 'Raccoon', streak: 24 }
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function permutation(n, seed) {
  const order = [];
  for (let i = 0; i < n; i++) order.push(i);
  const rnd = mulberry32(seed);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const swap = order[i];
    order[i] = order[j];
    order[j] = swap;
  }
  return order;
}

export function readLines(raw) {
  const list = Array.isArray(raw) ? raw : (raw && (raw.lines || raw.oneLiners || raw.items)) || [];
  return list.map(item => {
    if (typeof item === 'string') return item.trim();
    if (item && typeof item === 'object') return String(item.text || item.line || item.caption || '').trim();
    return '';
  }).filter(Boolean);
}

// Same date, same line. A run of dates the length of the pool never repeats.
export function lineForDate(iso, lines) {
  const list = Array.isArray(lines) ? lines : [];
  const n = list.length;
  if (!n) return '';
  const serial = daysBetween(EPOCH, iso);
  const order = permutation(n, LINE_SEED);
  const slot = ((serial % n) + n) % n;
  return list[order[slot]];
}

function snowCode(code) {
  return (code >= 71 && code <= 77) || code === 85 || code === 86;
}

function rainCode(code) {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99);
}

// Snow, then rain, then heat at 88F, then wind at 25 mph, otherwise clear.
export function moodFromReading(reading) {
  if (!reading || typeof reading !== 'object') return '';
  const code = Number(reading.code);
  const temp = Number(reading.tempF);
  const wind = Number(reading.windMph);
  const precip = Number(reading.precip);
  if (snowCode(code)) return 'snow';
  if (rainCode(code)) return 'rain';
  if (Number.isFinite(precip) && precip > 0) {
    if (Number.isFinite(temp) && temp <= 32) return 'snow';
    return 'rain';
  }
  if (Number.isFinite(temp) && temp >= 88) return 'heat';
  if (Number.isFinite(wind) && wind >= 25) return 'wind';
  return 'clear';
}

function fileOf(item) {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return String(item.image || item.file || item.src || item.png || '').trim();
}

function asPath(value) {
  const file = fileOf(value);
  if (!file || /^(javascript|data):/i.test(file)) return '';
  if (/^(https?:|art\/)/i.test(file)) return file;
  return 'art/v2/' + file.replace(/^\.\//, '');
}

function textOf(item, fallback) {
  if (!item || typeof item !== 'object') return fallback;
  return String(item.caption || item.text || item.line || fallback || '').trim();
}

function findMood(list, id) {
  if (!Array.isArray(list)) return null;
  return list.find(item => item && (item.id === id || item.mood === id || item.state === id)) || null;
}

function pngItems(data, kind) {
  const items = Array.isArray(data.items) ? data.items : [];
  return items.filter(item => {
    const file = String(item && item.file || '');
    return item.kind === kind && file && !/\.webp$/i.test(file) && !file.includes('_zones_preview');
  });
}

export function normalizeManifest(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const fromItems = pngItems(data, 'weather');
  const weatherSrc = fromItems.length ? fromItems : (data.weather || data.moods || []);
  const weather = MOODS.map(id => {
    const item = findMood(weatherSrc, id) || {};
    const caption = textOf(item, MOOD_COPY[id]);
    return {
      id,
      image: asPath(item.file || item.image ? item : ''),
      caption,
      alt: String(item.alt || caption).trim()
    };
  });
  const cameoItems = pngItems(data, 'cameo');
  const crewSrc = cameoItems.length
    ? cameoItems
    : (Array.isArray(data.crew) ? data.crew : (Array.isArray(data.cameos) ? data.cameos : []));
  const base = crewSrc.length ? crewSrc : CREW_FALLBACK;
  const crew = base.map((item, i) => {
    const key = String(item.character || item.id || '');
    const fallback = CREW_FALLBACK.find(person => person.id === key) || CREW_FALLBACK[i] || { id: 'crew-' + i, name: 'Crew', streak: 3 + i * 7 };
    const caption = textOf(item, '');
    return {
      id: key || fallback.id,
      name: String(item.name || item.title || fallback.name),
      streak: Number(item.streak) > 0 ? Number(item.streak) : fallback.streak,
      image: asPath(item.file || item.image ? item : ''),
      caption,
      alt: String(item.alt || fallback.name).trim()
    };
  }).sort((a, b) => a.streak - b.streak);
  const storySrc = pngItems(data, 'story');
  const storyList = storySrc.length ? storySrc : (Array.isArray(data.story) ? data.story : []);
  const story = storyList.map(item => {
    const day = Number(item.day || item.days || String(item.id || item.file || '').replace(/\D/g, ''));
    const caption = item.caption || item.scene || '';
    return {
      day,
      id: item.id || ('story-' + String(day).padStart(2, '0')),
      title: item.title || '',
      scene: item.scene || caption,
      caption,
      image: asPath(item.file || item.image ? item : ''),
      alt: item.alt || item.title || ''
    };
  }).filter(item => item.day > 0);
  const shareItems = pngItems(data, 'share');
  const share = data.share || {};
  const wideItem = shareItems.find(item => /1200x675\.png$/i.test(item.file));
  const squareItem = shareItems.find(item => /1080x1080\.png$/i.test(item.file));
  const brands = pngItems(data, 'brand');
  const word = brands.find(item => /wordmark_clockin_lightson\.png$/i.test(item.file)) || brands[0];
  const audio = Array.isArray(data.items) ? data.items.filter(item => item && item.kind === 'audio') : [];
  const spark = audio.find(item => /\.mp3$/i.test(item.file || ''));
  const sparkWav = audio.find(item => /\.wav$/i.test(item.file || ''));
  const linesItem = Array.isArray(data.items) ? data.items.find(item => item && item.kind === 'lines') : null;
  return {
    linesFile: (linesItem && linesItem.file) || (typeof data.lines === 'string' ? data.lines : 'lines.json'),
    wordmark: asPath(word || data.wordmark),
    shareWide: asPath(wideItem || share.wide || share['1200x675'] || ''),
    shareSquare: asPath(squareItem || share.square || share['1080x1080'] || ''),
    spark: asPath(spark || ''),
    sparkWav: asPath(sparkWav || ''),
    weather,
    crew,
    story
  };
}

export function cameoForStreak(streak, crew) {
  const list = Array.isArray(crew) ? crew : [];
  const day = streak | 0;
  if (!list.length || day < 3 || (day - 3) % 7 !== 0) return null;
  const turn = Math.floor((day - 3) / 7);
  return list[turn % list.length] || null;
}

export function syncCrew(state, crew) {
  const list = Array.isArray(crew) ? crew : [];
  const known = new Set(list.map(person => person.id));
  const kept = (Array.isArray(state.crew) ? state.crew : []).filter(id => known.has(id));
  const have = new Set(kept);
  const streak = state.streak | 0;
  for (const person of list) {
    if (streak >= (person.streak | 0)) have.add(person.id);
  }
  return {
    ...state,
    secrets: Array.isArray(state.secrets) ? state.secrets.slice() : [],
    crew: list.map(person => person.id).filter(id => have.has(id))
  };
}

export function shareBlurb(days, lightsOn) {
  const n = Math.max(0, days | 0);
  const lights = lightsOn ? 'Lights on.' : 'Lights out.';
  return 'Clocked in with Dkorn. Day ' + n + '. ' + lights + ' x-comix';
}

export function xIntentUrl(days, lightsOn) {
  const text = shareBlurb(days, lightsOn);
  return 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(PAGE_URL);
}

export function applyStoryArt(pack, manifest) {
  const story = pack && Array.isArray(pack.story) ? pack.story : [];
  const extras = manifest && Array.isArray(manifest.story) ? manifest.story : [];
  for (const item of extras) {
    const hit = story.find(panel => panel.id === item.id);
    if (!hit) continue;
    if (item.title) hit.title = item.title;
    if (item.scene) hit.scene = item.scene;
    if (item.caption) hit.caption = item.caption;
    if (item.image) hit.image = item.image;
    if (item.alt) hit.alt = item.alt;
  }
  return pack;
}
