// Calendar-day shift rules for Dkorn Clock-In.
// Days are the player's local calendar dates (YYYY-MM-DD), not a 24-hour timer.
// A wallet pass can mirror the saved record later. This file does not issue one.

export const LINES = [
  'Waiting on the bucket truck.',
  'Holding a pretzel, do not disturb.',
  'Tony Two Trucks has the keys.',
  'Up the pole. Back in five.',
  'The hot stick is racked. The coffee is not.',
  'One glove on. The other is in the truck.',
  'The transformer hums. So does he.',
  'Pretzel first. Then the splice.',
  'Circuit 13 can wait until the mustard settles.',
  'Hard hat on. Antlers through the slots.',
  'He has the spool. The plan is on the dash.',
  'Night shift is quiet. The baby stays asleep.',
  'The ground is made. He is standing in it.',
  'Chain on. Vest zipped. That is a shift.',
  'Out at the last pole. The signal is a pretzel.',
  'The bucket is up. He is talking to a gull.'
];

export const HOW_IT_WORKS = 'Clock in once a day. Miss a day and he naps in the truck, two and he\'s on a Wawa run, three and the lights go out. Every 7 days on the clock opens the next story panel. The first time each season you call him back from a blackout, you get that season\'s secret panel.';

export const MARKS = [
  { id: 'sticker', days: 7, name: 'Hat sticker' },
  { id: 'patch', days: 30, name: 'Vest patch' },
  { id: 'tine', days: 100, name: 'Antler point' }
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SEASON = /^\d{4}-Q[1-4]$/;

export function emptyState() {
  return {
    v: 1,
    lastClockIn: null,
    streak: 0,
    daysOnClock: 0,
    lineIndex: 0,
    blackouts: 0,
    gagId: null,
    blackoutMarked: false,
    secrets: [],
    crew: [],
    justRehired: false
  };
}

function clone(state) {
  return {
    ...state,
    secrets: state.secrets.slice(),
    crew: Array.isArray(state.crew) ? state.crew.slice() : []
  };
}

function clampInt(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.trunc(v)));
}

function parts(iso) {
  if (!DATE.test(iso || '')) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return [y, m, d];
}

export function localISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

export function addDays(iso, n) {
  const p = parts(iso);
  if (!p) return iso;
  const dt = new Date(p[0], p[1] - 1, p[2]);
  dt.setDate(dt.getDate() + n);
  return localISO(dt);
}

export function daysBetween(a, b) {
  const pa = parts(a);
  const pb = parts(b);
  if (!pa || !pb) return 0;
  const ua = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const ub = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((ub - ua) / 86400000);
}

export function seasonKey(iso) {
  const p = parts(iso);
  if (!p) return '';
  const q = Math.floor((p[1] - 1) / 3) + 1;
  return p[0] + '-Q' + q;
}

export function sanitize(raw, lineCount) {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  if (DATE.test(raw.lastClockIn || '')) s.lastClockIn = raw.lastClockIn;
  s.daysOnClock = clampInt(raw.daysOnClock, 0, 100000);
  s.streak = clampInt(raw.streak, 0, s.daysOnClock);
  const lines = Math.max(1, lineCount || LINES.length);
  s.lineIndex = clampInt(raw.lineIndex, 0, lines - 1);
  s.blackouts = clampInt(raw.blackouts, 0, 100000);
  s.blackoutMarked = raw.blackoutMarked === true;
  s.justRehired = raw.justRehired === true;
  if (typeof raw.gagId === 'string' && raw.gagId.length > 0 && raw.gagId.length < 40) s.gagId = raw.gagId;
  if (Array.isArray(raw.secrets)) {
    s.secrets = [...new Set(raw.secrets.filter(x => typeof x === 'string' && SEASON.test(x)))];
  }
  if (Array.isArray(raw.crew)) {
    s.crew = [...new Set(raw.crew.filter(x => typeof x === 'string' && /^[a-z0-9-]{1,32}$/.test(x)))];
  }
  return s;
}

// gap 0: clocked in today. gap 1: yesterday, shift is open.
// missed days = gap - 1. 1 nap, 2 Wawa, 3+ lights out.
export function phaseOf(state, today) {
  if (!state.lastClockIn) return 'fresh';
  const gap = daysBetween(state.lastClockIn, today);
  if (gap <= 0) return 'on';
  if (gap === 1) return 'open';
  const missed = gap - 1;
  if (missed === 1) return 'nap';
  if (missed === 2) return 'wawa';
  return 'off';
}

export function storyOpenCount(days, every, total) {
  const step = every > 0 ? every : 7;
  const n = Math.floor(Math.max(0, days) / step);
  return Math.min(Math.max(0, total), n);
}

export function nextStoryDay(days, every, total) {
  const step = every > 0 ? every : 7;
  const open = Math.floor(Math.max(0, days) / step);
  if (open >= total) return null;
  return (open + 1) * step;
}

export function activeMarks(days) {
  return MARKS.filter(m => days >= m.days);
}

export function statusLine(state, today) {
  const mode = phaseOf(state, today);
  if (mode === 'fresh') return 'Not on the clock yet.';
  if (mode === 'open') return "Shift's open.";
  if (mode === 'nap') return 'Asleep in the bucket truck.';
  if (mode === 'wawa') return 'On a Wawa run.';
  if (mode === 'off') return 'Laid off.';
  if (state.justRehired) return 'Back on the clock. Streak starts at one.';
  const n = LINES.length;
  const i = ((state.lineIndex % n) + n) % n;
  return LINES[i];
}

export function chipText(state, today) {
  const mode = phaseOf(state, today);
  if (mode === 'fresh') return 'Off the clock';
  if (mode === 'open') return 'Shift open';
  if (mode === 'on' && state.justRehired) return 'Rehired';
  if (mode === 'on') return 'On the clock';
  if (mode === 'nap') return 'Zzz · bucket truck';
  if (mode === 'wawa') return 'Wawa run';
  return 'Lights out';
}

export function msUntilMidnight(now) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next - now;
}

export function formatWait(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm';
  return m + 'm ' + String(sec).padStart(2, '0') + 's';
}

export function nextShiftText(state, today, now) {
  const mode = phaseOf(state, today);
  if (mode === 'off') return 'Call him back';
  if (mode !== 'on') return 'Now';
  return formatWait(msUntilMidnight(now));
}

// Entering a blackout picks one gag and keeps it until he is called back.
export function reconcile(state, today, gags) {
  const next = clone(state);
  const list = Array.isArray(gags) ? gags : [];
  if (next.justRehired && next.lastClockIn !== today) next.justRehired = false;
  if (phaseOf(next, today) === 'off') {
    const known = list.some(g => g && g.id === next.gagId);
    if (!next.blackoutMarked) {
      next.blackoutMarked = true;
      next.blackouts += 1;
    }
    if (!known && list.length) {
      const gag = list[(Math.max(1, next.blackouts) - 1) % list.length];
      next.gagId = gag.id;
    }
  } else {
    next.blackoutMarked = false;
    next.gagId = null;
  }
  return next;
}

export function clockIn(state, today, lineCount) {
  const mode = phaseOf(state, today);
  if (mode !== 'fresh' && mode !== 'open' && mode !== 'nap' && mode !== 'wawa') {
    return { ok: false, state, secret: null, reason: mode };
  }
  const next = clone(state);
  next.streak = mode === 'open' ? state.streak + 1 : 1;
  next.daysOnClock = state.daysOnClock + 1;
  next.lastClockIn = today;
  const n = lineCount || LINES.length || 1;
  next.lineIndex = state.lastClockIn ? (state.lineIndex + 1) % n : 0;
  next.justRehired = false;
  next.blackoutMarked = false;
  next.gagId = null;
  return { ok: true, state: next, secret: null };
}

// Season secret: the quarter of the day you call him back.
// The first callback from a blackout in that quarter earns it. Later ones do not.
export function callBack(state, today, lineCount) {
  if (phaseOf(state, today) !== 'off') return { ok: false, state, secret: null, reason: phaseOf(state, today) };
  const next = clone(state);
  const season = seasonKey(today);
  let secret = null;
  if (season && !next.secrets.includes(season)) {
    next.secrets = next.secrets.concat(season);
    secret = season;
  }
  next.streak = 1;
  next.daysOnClock = state.daysOnClock + 1;
  next.lastClockIn = today;
  const n = lineCount || LINES.length || 1;
  next.lineIndex = (state.lineIndex + 1) % n;
  next.justRehired = true;
  next.blackoutMarked = false;
  next.gagId = null;
  return { ok: true, state: next, secret };
}

export function punch(state, today, lineCount, every, storyTotal) {
  const before = storyOpenCount(state.daysOnClock, every, storyTotal);
  const mode = phaseOf(state, today);
  const result = mode === 'off'
    ? callBack(state, today, lineCount)
    : clockIn(state, today, lineCount);
  if (!result.ok) return { ...result, storyOpened: false };
  const after = storyOpenCount(result.state.daysOnClock, every, storyTotal);
  return { ...result, storyOpened: after > before };
}

export function onShift(today) {
  const s = emptyState();
  s.lastClockIn = today;
  s.daysOnClock = 4;
  s.streak = 4;
  s.lineIndex = 1;
  return s;
}

export function missedState(missed, today) {
  const s = emptyState();
  s.daysOnClock = 4;
  s.streak = 4;
  s.lineIndex = 2;
  s.lastClockIn = addDays(today, -(missed + 1));
  return s;
}

export function withDays(days, today) {
  const n = Math.max(0, days | 0);
  if (n <= 0) return emptyState();
  const s = emptyState();
  s.lastClockIn = today;
  s.daysOnClock = n;
  s.streak = n;
  s.lineIndex = n % LINES.length;
  return s;
}

export function rehiredState(today) {
  const s = emptyState();
  s.lastClockIn = today;
  s.daysOnClock = 5;
  s.streak = 1;
  s.lineIndex = 3;
  s.justRehired = true;
  return s;
}

export function forceGag(today, index, gags) {
  const list = Array.isArray(gags) ? gags : [];
  const i = Math.max(0, Math.min(list.length - 1, index | 0));
  const s = missedState(3, today);
  s.blackoutMarked = true;
  s.blackouts = i + 1;
  s.gagId = list[i] ? list[i].id : null;
  return s;
}

export function skipDay(state, today) {
  const s = clone(state);
  if (!s.lastClockIn) {
    s.lastClockIn = addDays(today, -1);
    s.daysOnClock = Math.max(s.daysOnClock, 1);
    s.streak = Math.max(s.streak, 1);
    return s;
  }
  s.lastClockIn = addDays(s.lastClockIn, -1);
  return s;
}
