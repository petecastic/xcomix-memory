// Shift record for a later wallet pass.
//
// Apple Wallet or Google Wallet can mirror this through a partner pass kit.
// That kit is not imported here. issue() stays closed so this page never
// connects a wallet, names a price, or moves anything of value.
//
// Keep the record fields stable. A future adapter should read toPassRecord()
// and write the same fields back into the local save.

export function toPassRecord(state, storyUnlocked) {
  return {
    kind: 'dkorn-clock-in',
    v: 1,
    lastClockIn: state.lastClockIn,
    streak: state.streak,
    daysOnClock: state.daysOnClock,
    lineIndex: state.lineIndex,
    secrets: Array.isArray(state.secrets) ? state.secrets.slice() : [],
    storyUnlocked: storyUnlocked || 0
  };
}

export function issue() {
  return { ok: false, reason: 'not-built' };
}
