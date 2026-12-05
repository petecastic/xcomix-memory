import assert from "node:assert/strict";
import test from "node:test";
import {
  eighteenthBirthdayLocal,
  formatTokenAmount,
  minutesFromNow,
  nextNewYearNoon,
  parseTokenAmount,
  capsuleConfirmCopy,
  cleanTitle,
  countdown,
  assertFutureUnlock,
} from "../src/schedule.js";

test("parses token amounts at 6 decimals", () => {
  assert.equal(parseTokenAmount("1"), 1_000_000n);
  assert.equal(parseTokenAmount("1.5"), 1_500_000n);
  assert.equal(parseTokenAmount("0.000001"), 1n);
  assert.equal(formatTokenAmount(1_500_000n), "1.5");
  assert.equal(formatTokenAmount(1n), "0.000001");
  assert.equal(formatTokenAmount(1_000_000n), "1");
  assert.throws(() => parseTokenAmount("0"), /more than zero/);
  assert.throws(() => parseTokenAmount("1.0000001"), /decimal/);
  assert.throws(() => parseTokenAmount("1e2"), /amount/i);
});

test("18th birthday stays on the calendar day, including a leap day", () => {
  const born = eighteenthBirthdayLocal("2010-06-15");
  assert.equal(born.getFullYear(), 2028);
  assert.equal(born.getMonth(), 5);
  assert.equal(born.getDate(), 15);
  assert.equal(born.getHours(), 12);
  const leap = eighteenthBirthdayLocal("2008-02-29");
  assert.equal(leap.getFullYear(), 2026);
  assert.equal(leap.getMonth(), 1);
  assert.equal(leap.getDate(), 28);
  assert.throws(() => eighteenthBirthdayLocal("2010-13-01"));
  assert.throws(() => eighteenthBirthdayLocal("2010-02-31"));
});

test("presets are in the future and the confirm names the seal", () => {
  const now = new Date("2026-12-05T16:00:00");
  const soon = minutesFromNow(10, now);
  assert.ok(soon.getTime() >= now.getTime() + 60_000);
  const ny = nextNewYearNoon(now);
  assert.equal(ny.getFullYear(), 2027);
  assert.equal(ny.getMonth(), 0);
  assert.equal(ny.getDate(), 1);
  const copy = capsuleConfirmCopy({
    amountText: "1 $DKORN",
    unlockText: "soon",
    recipient: "family",
    title: "For the porch light",
  });
  assert.match(copy.warning, /cannot be undone/i);
  assert.equal(copy.rows[0][1], "1 $DKORN");
  assert.equal(cleanTitle("  For   Jo  "), "For Jo");
  assert.throws(() => cleanTitle(""));
  const open = countdown(1_000, 1_000);
  assert.equal(open.open, true);
  const wait = countdown(1_000 + 90, 1_000);
  assert.equal(wait.open, false);
  assert.match(wait.label, /01:30/);
  assert.throws(() => assertFutureUnlock(new Date(now.getTime() + 10_000), now.getTime()));
});
