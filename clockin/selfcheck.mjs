import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HOW_IT_WORKS, LINES, activeMarks, addDays, callBack, clockIn, daysBetween,
  emptyState, forceGag, missedState, nextStoryDay, onShift, phaseOf, punch,
  reconcile, seasonKey, skipDay, statusLine, storyOpenCount, withDays
} from './rules.js';
import { PASS_FILES, issue, toPassRecord } from './pass.js';
import {
  cameoForStreak, lineForDate, moodFromReading, normalizeManifest, readLines,
  shareBlurb, syncCrew, xIntentUrl
} from './v2.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  }
}

const today = '2026-12-11';
assert(seasonKey(today) === '2026-Q4', 'december is Q4');
assert(seasonKey('2026-01-01') === '2026-Q1', 'january is Q1');
assert(seasonKey('2026-03-31') === '2026-Q1', 'march is Q1');
assert(seasonKey('2026-04-01') === '2026-Q2', 'april is Q2');
assert(seasonKey('2026-07-01') === '2026-Q3', 'july is Q3');
assert(seasonKey('2026-10-01') === '2026-Q4', 'october is Q4');
assert(daysBetween('2026-12-11', '2027-01-01') === 21, 'cross-year day count');
assert(addDays('2026-03-01', -1) === '2026-02-28', 'month boundary');
assert(addDays(today, -4) === '2026-12-07', 'skip four days');

assert(LINES.length >= 12, 'a dozen status lines');
assert(LINES.every(line => line.endsWith('.') && !/kong/i.test(line)), 'lines are clean');

assert(phaseOf(emptyState(), today) === 'fresh', 'fresh');
let s = onShift(today);
assert(phaseOf(s, today) === 'on', 'on shift');
assert(statusLine(s, today) === 'Holding a pretzel, do not disturb.', 'rotating line');
assert(clockIn(s, today, LINES.length).ok === false, 'second punch blocked');

s = missedState(0, today);
assert(phaseOf(s, today) === 'open', 'yesterday is open');
s = missedState(1, today);
assert(phaseOf(s, today) === 'nap', 'miss 1 naps');
assert(statusLine(s, today) === 'Asleep in the bucket truck.', 'nap line');
s = missedState(2, today);
assert(phaseOf(s, today) === 'wawa', 'miss 2 is the Wawa run');
s = missedState(3, today);
assert(phaseOf(s, today) === 'off', 'miss 3 is lights out');
s = missedState(9, today);
assert(phaseOf(s, today) === 'off', 'miss 9 stays lights out');

const gags = [
  { id: 'gag-tarp' }, { id: 'gag-sign' }, { id: 'gag-dash' },
  { id: 'gag-glove' }, { id: 'gag-crooked' }
];
s = reconcile(missedState(3, today), today, gags);
assert(s.gagId === 'gag-tarp' && s.blackouts === 1, 'first blackout picks the first gag');
const again = reconcile(s, today, gags);
assert(again.gagId === 'gag-tarp' && again.blackouts === 1, 'gag stays put');
const forced = reconcile(forceGag(today, 1, gags), today, gags);
assert(forced.gagId === 'gag-sign', 'debug can pick a gag');

let walked = reconcile(onShift(today), today, gags);
walked = reconcile(skipDay(walked, today), today, gags);
assert(phaseOf(walked, today) === 'open', 'one skip opens the shift');
walked = reconcile(skipDay(walked, today), today, gags);
assert(phaseOf(walked, today) === 'nap', 'two skips nap');
walked = reconcile(skipDay(walked, today), today, gags);
assert(phaseOf(walked, today) === 'wawa', 'three skips Wawa');
walked = reconcile(skipDay(walked, today), today, gags);
assert(phaseOf(walked, today) === 'off' && walked.gagId === 'gag-tarp', 'four skips black out');

s = emptyState();
const first = clockIn(s, today, LINES.length);
assert(first.ok && first.state.streak === 1 && first.state.daysOnClock === 1, 'first punch');
const nextDay = addDays(today, 1);
const second = clockIn(first.state, nextDay, LINES.length);
assert(second.ok && second.state.streak === 2 && second.state.daysOnClock === 2, 'next day continues the streak');
const afterNap = clockIn(missedState(1, today), today, LINES.length);
assert(afterNap.ok && afterNap.state.streak === 1 && afterNap.state.daysOnClock === 5, 'a nap breaks the streak');

s = reconcile(missedState(3, today), today, gags);
const back = callBack(s, today, LINES.length);
assert(back.ok && back.secret === '2026-Q4', 'first callback unlocks the season');
assert(back.state.streak === 1 && back.state.justRehired && phaseOf(back.state, today) === 'on', 'rehire restarts the streak');
assert(statusLine(back.state, today).startsWith('Back on the clock'), 'rehired line');
let laidOff = { ...back.state, lastClockIn: addDays(today, -4), justRehired: false };
laidOff = reconcile(laidOff, today, gags);
const secondBack = callBack(laidOff, today, LINES.length);
assert(secondBack.ok && secondBack.secret === null, 'same season pays once');
assert(secondBack.state.secrets.length === 1, 'secret list stays at one');
const july = '2026-07-15';
let fall = { ...secondBack.state, lastClockIn: '2026-06-01', justRehired: false };
fall = reconcile(fall, july, gags);
const q3 = callBack(fall, july, LINES.length);
assert(q3.secret === '2026-Q3' && q3.state.secrets.length === 2, 'next season pays again');

assert(storyOpenCount(6, 7, 8) === 0, 'day 6 is still closed');
assert(storyOpenCount(7, 7, 8) === 1, 'day 7 opens the first panel');
assert(storyOpenCount(13, 7, 8) === 1, 'day 13 holds');
assert(storyOpenCount(21, 7, 8) === 3, 'day 21 opens three');
assert(storyOpenCount(100, 7, 8) === 8, 'extra days do not invent panels');
assert(nextStoryDay(21, 7, 8) === 28, 'next panel day');
assert(nextStoryDay(100, 7, 8) === null, 'no next when the file is done');
assert(activeMarks(6).length === 0, 'no mark before 7');
assert(activeMarks(7).map(m => m.id).join() === 'sticker', 'hat sticker at 7');
assert(activeMarks(30).map(m => m.id).join() === 'sticker,patch', 'patch at 30');
assert(activeMarks(100).length === 3, 'antler point at 100');

let run = emptyState();
for (let i = 0; i < 6; i++) {
  const r = punch(run, addDays('2026-06-01', i), LINES.length, 7, 8);
  assert(r.ok && r.storyOpened === false, 'no panel before day 7, punch ' + i);
  run = r.state;
}
const seventh = punch(run, addDays('2026-06-01', 6), LINES.length, 7, 8);
assert(seventh.ok && seventh.storyOpened && seventh.state.daysOnClock === 7, 'seventh day opens a panel');

const rec = toPassRecord(seventh.state, 1);
assert(rec.kind === 'dkorn-clock-in' && rec.v === 1 && rec.storyUnlocked === 1, 'pass record shape');
assert(rec.files.apple.stripOnShift.endsWith('strip-on-shift.png'), 'pass strip on shift');
assert(rec.files.apple.stripLightsOut.endsWith('strip-lights-out.png'), 'pass strip lights out');
assert(rec.files.google.heroOnShift.endsWith('hero-on-shift.png'), 'google hero');
assert(!('price' in rec) && !('address' in rec) && !('balance' in rec), 'record has no value fields');
assert(issue().reason === 'not-built', 'pass issue stays closed');

const future = onShift(today);
future.lastClockIn = addDays(today, 1);
assert(phaseOf(future, today) === 'on', 'a future punch still counts as on');

const pack = JSON.parse(fs.readFileSync(path.join(dir, 'panels.json'), 'utf8'));
assert(pack.storyEvery === 7, 'story step');
assert(pack.story.length === 8, 'drawn story panels');
assert(pack.story.map(s => s.id).join() === 'story-07,story-14,story-21,story-28,story-35,story-42,story-49,story-56', 'story order');
assert(pack.gags.map(g => g.id).join() === 'gag-tarp,gag-sign,gag-dash,gag-glove,gag-crooked', 'gag order');
assert(pack.secrets.length === 4, 'four seasons');
const ids = [...pack.story, ...pack.gags, ...pack.secrets].map(x => x.id);
assert(new Set(ids).size === ids.length, 'unique panel ids');
assert(pack.secrets.map(s => s.quarter).join() === '1,2,3,4', 'quarters in order');
for (const item of [...pack.story, ...pack.gags, ...pack.secrets]) {
  assert(item.title && item.scene && item.caption && item.alt && item.image, 'panel fields ' + item.id);
  assert(!/coming soon/i.test(item.caption), 'no coming soon ' + item.id);
  assert(!item.image.includes('captioned'), 'clean art ' + item.id);
  assert(fs.existsSync(path.join(dir, item.image)), 'file ' + item.image);
  const webp = item.image.replace(/\.png$/i, '.webp');
  assert(fs.existsSync(path.join(dir, webp)), 'webp ' + webp);
}
assert(pack.gags.every(g => g.image4x5 && g.image4x5.includes('_4x5.png')), 'phone gag art');
for (const g of pack.gags) {
  assert(fs.existsSync(path.join(dir, g.image4x5.replace(/\.png$/i, '.webp'))), '4x5 webp ' + g.id);
}
assert(pack.secrets.map(s => s.title).join('|') === 'Icicles on the antlers|Nest on the crossarm|Fireworks up high|The heater clicks', 'secret titles');
for (const group of [PASS_FILES.apple, PASS_FILES.google]) {
  for (const file of Object.values(group)) assert(fs.existsSync(path.join(dir, file)), 'pass file ' + file);
}

const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
assert(html.includes(HOW_IT_WORKS), 'how it works is on the page');
assert(html.includes('data-nav="clockin"'), 'page nav link');
const nav = fs.readFileSync(path.join(dir, '../arcade/site-nav.js'), 'utf8');
assert(nav.includes("id:'clockin'") && nav.includes("root+'clockin/'") && nav.includes("clockin/"), 'shared nav link');

const pool = readLines(JSON.parse(fs.readFileSync(path.join(dir, 'art/v2/lines.json'), 'utf8')));
assert(pool.length >= 12, 'one-liner pool');
assert(pool.every(line => !/kong|coin|price|token/i.test(line)), 'lines stay clean');
const seen = new Set();
let cursor = '2026-01-01';
for (let i = 0; i < pool.length; i++) {
  const line = lineForDate(cursor, pool);
  assert(!seen.has(line), 'line repeats before the pool cycles');
  seen.add(line);
  cursor = addDays(cursor, 1);
}
assert(seen.size === pool.length, 'a full cycle uses every line');
assert(lineForDate('2026-01-01', pool) === lineForDate(addDays('2026-01-01', pool.length), pool), 'the pool repeats after one cycle');
assert(lineForDate('2026-12-12', pool) === lineForDate('2026-12-12', pool), 'a date keeps its line');

assert(moodFromReading({ code: 0, tempF: 46, windMph: 5, precip: 0 }) === 'clear', 'clear mood');
assert(moodFromReading({ code: 61, tempF: 50, windMph: 5, precip: 1 }) === 'rain', 'rain mood');
assert(moodFromReading({ code: 73, tempF: 30, windMph: 5, precip: 1 }) === 'snow', 'snow code');
assert(moodFromReading({ code: 0, tempF: 30, windMph: 4, precip: 0.2 }) === 'snow', 'cold precip is snow');
assert(moodFromReading({ code: 0, tempF: 88, windMph: 30, precip: 0 }) === 'heat', 'heat beats wind');
assert(moodFromReading({ code: 0, tempF: 70, windMph: 25, precip: 0 }) === 'wind', 'wind at 25');
assert(moodFromReading({ code: 95, tempF: 90, windMph: 40, precip: 2 }) === 'rain', 'a storm stays rain');
assert(moodFromReading(null) === '', 'no reading, no mood');

const crew = [
  { id: 'bear', streak: 3 }, { id: 'tony', streak: 10 },
  { id: 'overnight', streak: 17 }, { id: 'raccoon', streak: 24 }
];
assert(cameoForStreak(2, crew) === null, 'no cameo before day 3');
assert(cameoForStreak(3, crew).id === 'bear', 'day 3 is Bear');
assert(cameoForStreak(10, crew).id === 'tony', 'day 10 is Tony');
assert(cameoForStreak(17, crew).id === 'overnight', 'day 17 is the Overnight Guys');
assert(cameoForStreak(24, crew).id === 'raccoon', 'day 24 is the raccoon');
assert(cameoForStreak(31, crew).id === 'bear', 'the crew rotates');
assert(cameoForStreak(4, crew) === null, 'day 4 is a regular shift');
const met = syncCrew({ streak: 10, crew: [], secrets: [] }, crew);
assert(met.crew.join() === 'bear,tony', 'a streak remembers who showed up');
const kept = syncCrew({ streak: 1, crew: ['raccoon'], secrets: ['2026-Q4'] }, crew);
assert(kept.crew.join() === 'raccoon' && kept.secrets[0] === '2026-Q4', 'a reset streak keeps old crew');

const blurb = shareBlurb(12, true);
assert(blurb === 'Clocked in with Dkorn. Day 12. Lights on. x-comix', 'share line');
assert(shareBlurb(3, false).includes('Lights out.'), 'lights out share line');
assert(!/coin|price|token|\$/i.test(blurb), 'share line has no value words');
assert(xIntentUrl(12, true).includes(encodeURIComponent(blurb)), 'X intent is prefilled');
const manifest = normalizeManifest(JSON.parse(fs.readFileSync(path.join(dir, 'art/v2/manifest.json'), 'utf8')));
assert(manifest.weather.map(w => w.id).join() === 'rain,snow,heat,wind,clear', 'weather moods');
assert(manifest.crew.map(c => c.id).join() === 'bear,tony,overnight_guys,raccoon', 'crew order');
assert(manifest.shareWide.endsWith('share_template_1200x675.png'), 'wide share template');
assert(manifest.shareSquare.endsWith('share_template_1080x1080.png'), 'square share template');
assert(manifest.wordmark.endsWith('wordmark_clockin_lightson.png'), 'wordmark');
assert(manifest.spark.endsWith('sfx_spark.mp3') && manifest.sparkWav.endsWith('sfx_spark.wav'), 'spark files');
assert(manifest.weather.find(w => w.id === 'rain').caption.startsWith('Rain?'), 'rain caption');
assert(manifest.crew.find(c => c.id === 'bear').caption.includes('half the pretzel'), 'bear caption');
const story56 = pack.story.find(s => s.id === 'story-56');
assert(story56 && story56.caption.includes('pretzel') && story56.caption.includes('raccoon'), 'story 56 caption');
assert(!fs.existsSync(path.join(dir, 'art/v2/share/_zones_preview_1200x675.png')), 'no wide zone preview');
assert(!fs.existsSync(path.join(dir, 'art/v2/share/_zones_preview_1080x1080.png')), 'no square zone preview');
const zones = JSON.parse(fs.readFileSync(path.join(dir, 'art/v2/share/zones.json'), 'utf8'));
for (const size of ['1200x675', '1080x1080']) {
  assert(zones[size].streak_number && zones[size].day_line && zones[size].stickers.length === 3, 'zones ' + size);
}
for (const item of [...manifest.weather, ...manifest.crew]) {
  if (item.image) assert(fs.existsSync(path.join(dir, item.image)), 'v2 file ' + item.image);
}

const pageSrc = ['index.html', 'clockin.js', 'clockin.css', 'scene.js', 'rules.js', 'panels.json', 'v2.js', 'sharecard.js']
  .map(name => fs.readFileSync(path.join(dir, name), 'utf8')).join('\n');
assert(!/kong/i.test(pageSrc), 'the name stays Dkorn');
for (const word of ['phantom', 'solana', 'web3', 'sell button', '$dkorn']) {
  assert(!pageSrc.toLowerCase().includes(word), 'page stays clear of ' + word);
}

if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('selfcheck ok');
