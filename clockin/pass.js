// Shift record for a later wallet pass.
//
// Apple Wallet or Google Wallet can mirror this through a partner pass kit.
// That kit is not imported here. issue() stays closed so this page never
// connects a wallet, names a price, or moves anything of value.
//
// Keep the record fields stable. A future adapter should read toPassRecord()
// and write the same fields back into the local save.

// Paths are relative to /clockin/ so they resolve on GitHub Pages at /xcomix-memory/clockin/.
export const PASS_FILES = {
  apple: {
    icon: 'art/pass/apple/icon.png',
    icon2x: 'art/pass/apple/icon@2x.png',
    icon3x: 'art/pass/apple/icon@3x.png',
    logo: 'art/pass/apple/logo.png',
    logo2x: 'art/pass/apple/logo@2x.png',
    logo3x: 'art/pass/apple/logo@3x.png',
    stripOnShift: 'art/pass/apple/strip-on-shift.png',
    stripOnShift2x: 'art/pass/apple/strip-on-shift@2x.png',
    stripOnShift3x: 'art/pass/apple/strip-on-shift@3x.png',
    stripLightsOut: 'art/pass/apple/strip-lights-out.png',
    stripLightsOut2x: 'art/pass/apple/strip-lights-out@2x.png',
    stripLightsOut3x: 'art/pass/apple/strip-lights-out@3x.png'
  },
  google: {
    heroOnShift: 'art/pass/google/hero-on-shift.png',
    heroLightsOut: 'art/pass/google/hero-lights-out.png',
    wordmark: 'art/pass/google/wordmark-480x150.png',
    logoCircle: 'art/pass/google/logo-circle-660.png',
    logoSquare: 'art/pass/google/logo-square-660.png'
  }
};

export function toPassRecord(state, storyUnlocked) {
  return {
    kind: 'dkorn-clock-in',
    v: 1,
    lastClockIn: state.lastClockIn,
    streak: state.streak,
    daysOnClock: state.daysOnClock,
    lineIndex: state.lineIndex,
    secrets: Array.isArray(state.secrets) ? state.secrets.slice() : [],
    storyUnlocked: storyUnlocked || 0,
    files: PASS_FILES
  };
}

export function issue() {
  return { ok: false, reason: 'not-built' };
}
