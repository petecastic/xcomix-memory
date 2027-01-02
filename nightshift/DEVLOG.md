# Lines Down: Night Shift — DEVLOG

A game in a game in a game, made for the X-COMIX Arcade. Vanilla HTML/CSS/JS, no dependencies, all art drawn in code/SVG.

| File | What it is |
|---|---|
| index.html | Page, screens, share tags (twitter:site @XComixArcade, twitter:creator @XComixWorld) |
| nightshift.css | Retro CRT look |
| nightshift.js | The game: storm map, pole climb, splice box, Night Log |
| twists.js | **The daily config.** Twists, clues, hidden map, changelog |
| share.png | 1200×630 share card |

## The three layers
1. **Storm map (outer).** 7×7 grid seeded from the local date (same map for everyone that day). 5 downed poles (6 when `jobs: 6`), 1 blown transformer, trees and debris. Storm starts in the NE corner and spreads 2 tiles a turn (it can't enter tiles next to a fixed pole). 14 turns. Lose if the storm covers 55% of the map or turns run out.
   - Tony Two Trucks: moves 2, clears debris. Overnight Guys: a pair, one fix also fixes the closest downed pole within 3 tiles. Dkorn: clears debris, trees and blown transformers. Mutual Aid (Dec 25 only): a neighboring valley truck, moves 3, can fix poles, cannot clear debris, trees or transformers.
2. **Pole climb (middle).** 3 lanes, auto climb, hold ▲ to go faster. Sparks, falling branches, wind gusts (warned, then push you one lane). 3 hits and you slide off (pole not fixed, -1 turn).
3. **Splice box (inner).** Match 4 colored conductors (5 with the Five-Wire twist) under a 12 s timer. Wrong match = -1 s.

**Feeding outward:** clean climb (0 hits) = +1 turn; 2 hits = -1 turn. Clean splice (0 mistakes) = storm cleared around that pole + a shield for the next climb. Timer out = temporary patch (pole fixed, no bonus).

## Add a daily twist (the usual daily upgrade)
Open twists.js and add one entry to twists:

```js
{ date: "2026-12-18", id: "night-fog", layer: "map", title: "Storm type: Fog",
  blurb: "One line for the title-screen banner.",
  flags: { stormType: "fog" }, persist: false }
```

- date is the player's local date. The newest twist on or before tonight is the "Tonight's twist" banner.
- persist: false means only that night. Otherwise it stays on from then on (tools, crew, splice patterns).
- Add a matching line to changelog. Entries only appear once their date arrives.

**Flags the code understands today:**

| flag | layer | effect |
|---|---|---|
| stormType: "ice" | map + climb | storm spreads 1/turn, drops debris, ice patches on the climb slow you |
| hotStick: N | climb | N charges a night; HOT STICK (or H) clears sparks + branches |
| wires: 5 | splice | five conductors, 15 s timer |
| tagMode: true | splice | far ends show tags (A1…E5) instead of colors, with a legend |
| stormType: "fog" | map | only tiles within 2 of a crew member are visible; downed poles blink through (one night only) |
| gallop: true | climb | galloping-line hazard spans two lanes (lane and lane+1); dodge to the free lane, Hot Stick clears it (one night only) |
| rattle: true | splice | after each good link the unlinked far ends trade places (with a shake); +3 s on the timer (one night only) |
| jobs: N | map | number of downed poles (default 5) |
| overdrive: N | crew | N charges a night; OVERDRIVE (or O) gives the selected crew +2 steps and clears storm on the tiles they cross (one night only) |
| stormType: "lightning" | map | storm spreads 1/turn; 1–2 tiles flash amber a turn ahead, then a strike drops debris on an empty tile or jolts crew standing there (−1 turn and stunned next turn). Fixing a pole on a warned tile grounds that warning (one night only) |
| blackoutClimb: true | climb | pole floodlight is out; a warm headlamp cone lights a generous stretch of shaft ahead of the climber, hazards near the beam edge show faint spark glints, and Hot Stick flashes the whole pole bright (one night only) |
| surgePulse: true | splice | a voltage surge hops to one unmatched conductor every ~2.0–2.4 s for ~0.9 s; both terminals pulse amber with a SURGE cue. Tapping a surging terminal is a jolt (−1 s, selection cleared, no splice). Last unmatched wire uses a gentler ~0.6 s surge / ~1.8 s safe window. +2 s on the timer (one night only) |
| mutualAid: true | crew | a 4th crew, Mutual Aid, joins for one night: moves 3, can fix poles, cannot clear debris, trees or transformers. Starts on [2, 6]. Pair with `jobs: 6` (one night only) |
| stormType: "wind" | map | storm only spreads downwind, up to 3 tiles a turn, onto tiles marked with arrows (no other tile can be taken). The heading changes every turn, and the chip above the map shows the current and next heading (one night only) |
| handLine: true | climb | six tool bags hang at fixed heights on every pole, never more than one lane apart as laid. Every 3 caught in one climb = a shield, or +1 Hot Stick charge if already shielded. A hazard that spawns level with a bag bumps it to a free lane (one night only) |
| loadOrder: true | splice | left wires carry 1ST-5TH badges and must be spliced in that order; picking one out of order is a slip (-1 s); +3 s on the timer (one night only) |
| stormType: "hail" | map | storm spreads 1/turn; one pale tile is marked a turn ahead, then a hail cell drops there and seeds storm (on a downed pole it also makes it spark). A tile shielded by a fixed pole, or fixed during the turn, makes the hail bounce off (one night only) |
| secondTruck: N | crew | N rides a night; SECOND TRUCK (or T) drops the selected crew member (anyone but Tony) on an open tile directly beside Tony. Uses up their walk, not their fix/clear. Works even if Tony is done for the turn. Tapping elsewhere cancels at no cost (one night only) |
| coffeeRun: N | crew | N cups a night; COFFEE RUN (or R) sends the selected crew member who is done this turn back out with a fresh walk and one more fix/clear (also wakes a stunned crew member). One cup per crew member per turn. While cups remain, the turn doesn't auto-end when everyone is done (one night only) |
| frostBox: true | splice | two far ends per box start iced (❄, color/tag hidden); the first tap on one chips the ice off with no penalty and keeps your left selection; +2 s on the timer (one night only) |
| twinStreamers: true | splice | two pairs of circuits share matching streamer marks; connecting one connects its twin, and the fifth wire is spliced on its own. Selecting a paired wire outlines its twin (one night only) |
| stormType: "snow" | map | storm spreads 1/turn and can't enter drifts; one off-road tile (never a road, pole, house or crew tile, never next to a fixed pole) is marked white a turn ahead and becomes a `drift` hazard when the turn ends unless crew stands on it. Drifts block walking like debris; Tony and Dkorn dig them out (one night only) |
| fireworks: true | climb | stray dud fireworks hang in one lane each, whistling and sparking for ~1.7 s (safe to climb past), then burst for ~0.8 s and hit a climber in that lane. Hot Stick clears them (one night only) |
| springSteps: true | climb | three purple spring plates on every pole; each springs the climber 5 units upward and clears sparks and branches along the way. Optional, no penalty for missing one (one night only) |

A new kind of twist (a new crew member, a new storm type) = one config entry + a small code addition: read the flag in newNight() (map), startClimb()/climbSpawn() (climb) or startSplice() (splice). New crew go in CREW_DEF with an SVG sprite in SVG.

## The clue system (Night Log meta-puzzle)
Every finished night (win or lose, on the real date) awards that date's piece once. Pieces live in localStorage key nightshift.v1 (clues: {date: true}). The Night Log shows a hidden map and the pieces found.

Add a clue to clues in twists.js:

```js
{ date: "2026-12-18", kind: "symbol", glyph: "☼", title: "Short title",
  text: "One or two lines the player reads.", reveal: [0, 2] }
```

- kind: fragment, symbol or coordinate.
- reveal: [firstCol, lastCol] of hiddenMap uncovered by this piece (12 cols, 0–11). The four queued pieces uncover 0–2, 3–5, 6–8, 9–11.
- trail: optional [[x,y], ...] tiles of hiddenMap marked with red dots once that piece is found (used once every column is already open).
- cluePieces sets how many slots the log shows (locked ones show ???). Raise it as the trail grows.
- hiddenMap legend: . field, ~ river, = road, T trees, h house, ? the destination.
- **Rule:** the pieces point toward the destination, but the UI never names it. Don't put its name in any clue text, title or the changelog until we decide to reveal it.

## Testing
- ?date=YYYY-MM-DD plays any night as **practice** (no scores or clues saved). Use it to preview tomorrow's twist. After a finished practice night, the results screen and Night Log preview that date's clue (not saved).
- window.NS_DEBUG has test hooks (state, finishClimb, solveSplice). The headless Chrome harness lives outside the repo at /workspace/arcade_audit/nightshift/test.mjs.

## Changelog
- 2026-12-14 · v1.0 · first release: three layers, daily seed, 4 queued twists (Dec 14–17), 4 queued clues, share grid, Night Log.
- 2026-12-18 · Fog storm type (map layer) + clue #5 with the new trail marks on the Night Log map.
- 2026-12-19 · Galloping Line hazard (climb layer) + clue #6 (Wet paddle) extending the trail.
- 2026-12-20 · Rattling Box splice pattern (splice layer) + clue #7 (Brass tag), one more trail mark.
- 2026-12-21 · Overdrive crew move (crew layer) + clue #8 (Chalk tally), one more trail mark.
- 2026-12-22 · Dry Lightning storm type (map layer) + clue #9 (Iron latch), one more trail mark.
- 2026-12-23 · Blackout Pole hazard (climb layer, `blackoutClimb: true`) + clue #10 (Survey pin), one more trail mark.
- 2026-12-24 · Surge Pulse splice pattern (splice layer, `surgePulse: true`) + clue #11 (Shift ledger), one more trail mark.
- 2026-12-25 · Mutual Aid crew (crew layer, `mutualAid: true`, `jobs: 6`) + clue #12 (Warm thermos), one more trail mark. Night Log slots raised to 16.
- 2026-12-26 · Shifting Wind storm type (map layer, `stormType: "wind"`) + clue #13 (Torn logbook page), one more trail mark.
- 2026-12-27 · Hand Line crew assist (climb layer, `handLine: true`) + clue #14 (Hoist tag), one more trail mark.
- 2026-12-28 · Load Order splice pattern (splice layer, `loadOrder: true`) + clue #15 (Start-up card), one more trail mark.
- 2026-12-29 · Second Truck crew move (crew layer, `secondTruck: 3`) + clue #16 (Unused ride slip), one more trail mark. Night Log slots raised to 20.
- 2026-12-30 · Hail Squall storm type (map layer, `stormType: "hail"`) + clue #17 (Cracked clock glass), one more trail mark.
- 2026-12-31 · Stray Fireworks hazard (climb layer, `fireworks: true`) + clue #18 (Spent rocket stick), one more trail mark.
- 2027-01-01 · Twin Streamers splice pattern (splice layer, `twinStreamers: true`) + clue #19 (Unopened New Year card), one more trail mark.
- 2027-01-02 · Coffee Run crew move (crew layer, `coffeeRun: 2`) + clue #20 (Coffee-ringed work order), one more trail mark. Night Log slots raised to 24.
- 2027-01-03 · Snow Squall storm type (map layer, `stormType: "snow"`) + clue #21 (Bare ring in the snow).
- 2027-01-04 · Spring Steps tool (climb layer, `springSteps: true`) + clue #22 (Sketch under a spring step), one more trail mark. Finished practice nights preview that night's clue without saving it.
- 2027-01-05 · Frost Box splice pattern (splice layer, `frostBox: true`) + clue #23 (Thawed splice sleeve), one more trail mark.

## Known gaps (v1)
- A night in progress isn't saved; refreshing starts the night over.
- The date is the player's local date, so players in other time zones roll over at their own midnight.
- Sound is simple beeps (off by default).
