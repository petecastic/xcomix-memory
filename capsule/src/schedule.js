import { DECIMALS, MIN_UNLOCK_LEAD_SEC, TITLE_MAX } from "./config.js";

export function parseTokenAmount(text, decimals = DECIMALS) {
  const s = String(text ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(s)) {
    const err = new Error("Enter an amount like 1 or 0.5.");
    err.code = "AMOUNT";
    throw err;
  }
  const [whole, frac = ""] = s.split(".");
  if (frac.length > decimals) {
    const err = new Error(`This token uses ${decimals} decimal places.`);
    err.code = "DECIMALS";
    throw err;
  }
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, "0") || "0");
  if (units <= 0n) {
    const err = new Error("The amount has to be more than zero.");
    err.code = "AMOUNT_ZERO";
    throw err;
  }
  return units;
}

export function formatTokenAmount(units, decimals = DECIMALS) {
  const n = BigInt(units);
  const neg = n < 0n;
  const v = neg ? -n : n;
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const frac = (v % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  const body = frac ? `${whole}.${frac}` : whole.toString();
  return (neg ? "-" : "") + body;
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

/** Local noon on the 18th birthday. Feb 29 lands on Feb 28 when the year has no 29th. */
export function eighteenthBirthdayLocal(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || "").trim());
  if (!m) {
    const err = new Error("Enter a birthdate as a calendar day.");
    err.code = "BIRTHDATE";
    throw err;
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    const err = new Error("That birthdate does not look like a real calendar day.");
    err.code = "BIRTHDATE";
    throw err;
  }
  if (day > daysInMonth(year, month)) {
    const err = new Error("That birthdate does not look like a real calendar day.");
    err.code = "BIRTHDATE";
    throw err;
  }
  const targetYear = year + 18;
  const targetDay = Math.min(day, daysInMonth(targetYear, month));
  return new Date(targetYear, month - 1, targetDay, 12, 0, 0, 0);
}

export function toDatetimeLocalValue(date) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

export function fromDatetimeLocal(value) {
  if (!value) {
    const err = new Error("Pick an unlock date and time.");
    err.code = "DATE";
    throw err;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const err = new Error("That unlock date did not parse.");
    err.code = "DATE";
    throw err;
  }
  return d;
}

export function assertFutureUnlock(date, nowMs = Date.now()) {
  const unix = Math.floor(date.getTime() / 1000);
  const now = Math.floor(nowMs / 1000);
  if (unix < now + MIN_UNLOCK_LEAD_SEC) {
    const err = new Error("Pick an unlock time at least a minute from now.");
    err.code = "TOO_SOON";
    throw err;
  }
  return unix;
}

export function minutesFromNow(min, now = new Date()) {
  const t = new Date(now.getTime() + min * 60 * 1000);
  t.setSeconds(0, 0);
  if (t.getTime() < now.getTime() + MIN_UNLOCK_LEAD_SEC * 1000) {
    t.setMinutes(t.getMinutes() + 1);
  }
  return t;
}

export function oneYearFrom(now = new Date()) {
  const t = new Date(now.getTime());
  t.setFullYear(t.getFullYear() + 1);
  t.setSeconds(0, 0);
  return t;
}

export function nextNewYearNoon(now = new Date()) {
  const thisYear = new Date(now.getFullYear(), 0, 1, 12, 0, 0, 0);
  if (thisYear.getTime() > now.getTime()) return thisYear;
  return new Date(now.getFullYear() + 1, 0, 1, 12, 0, 0, 0);
}

export function formatWhen(unixSec) {
  const d = new Date(Number(unixSec) * 1000);
  return d.toLocaleString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function countdown(unixSec, nowSec = Math.floor(Date.now() / 1000)) {
  const left = Number(unixSec) - nowSec;
  if (left <= 0) return { open: true, label: "Open" };
  const days = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  const pad = (n) => String(n).padStart(2, "0");
  const label = days > 0 ? `${days}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s)}`;
  return { open: false, label, days, h, m, s, left };
}

export function cleanTitle(text) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!t) {
    const err = new Error("Give the capsule a short title.");
    err.code = "TITLE";
    throw err;
  }
  if (t.length > TITLE_MAX) {
    const err = new Error(`Keep the title to ${TITLE_MAX} characters.`);
    err.code = "TITLE";
    throw err;
  }
  if (/[\u0000-\u001f]/.test(t)) {
    const err = new Error("The title has a character this page will not seal.");
    err.code = "TITLE";
    throw err;
  }
  return t;
}

export function capsuleConfirmCopy({ amountText, unlockText, recipient, title }) {
  return {
    heading: "Seal this capsule?",
    rows: [
      ["Amount", amountText],
      ["Unlocks", unlockText],
      ["Opens for", recipient],
      ["Title", title],
    ],
    warning:
      "This cannot be undone. Nobody can crack it early, change who it opens for, or take it back. Not you, not the family, not the arcade.",
  };
}

export function familyConfirmCopy({ members, threshold, vault }) {
  return {
    heading: "Create this family wallet?",
    rows: [
      ["Members", String(members)],
      ["Opens when", `${threshold} of ${members} agree`],
      ["Family wallet", vault],
    ],
    warning:
      "The vault address is the family wallet. Each member can suggest, vote, and carry out an action. An action goes through only when enough members agree. There is no single key that can rewrite the rules.",
  };
}
