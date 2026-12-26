/* Lines Down: Night Shift — daily config.
   Add a twist or a clue by adding ONE entry below. See DEVLOG.md.
   Dates are the player's local date, YYYY-MM-DD. */
window.NS_CONFIG = {
  version: "1.0.0",

  /* TWISTS — each date can switch something on in any layer.
     layer: "map" | "climb" | "splice" | "crew"
     flags: merged into the night's rules (see DEVLOG.md for every flag).
     persist:false = only on that one date. Otherwise it stays on from that date forward. */
  twists: [
    { date: "2026-12-14", id: "first-shift", layer: "map", title: "First Shift",
      blurb: "Opening night. Five lines down, one blown transformer, and the storm is rolling in from the northeast.",
      flags: {} },
    { date: "2026-12-15", id: "ice-storm", layer: "map", title: "Storm type: Ice Storm",
      blurb: "The storm moves slower tonight, but it drops debris as it goes and glazes the poles. Ice patches slow your climb.",
      flags: { stormType: "ice" }, persist: false },
    { date: "2026-12-16", id: "hot-stick", layer: "climb", title: "New tool: Hot Stick",
      blurb: "Two charges a night. Tap HOT STICK on the climb to knock every spark and branch off the pole.",
      flags: { hotStick: 2 } },
    { date: "2026-12-17", id: "five-wire", layer: "splice", title: "Splice pattern: Five-Wire Box",
      blurb: "A fifth conductor, and the far ends are tagged, not colored. Read the legend before the clock runs out.",
      flags: { wires: 5, tagMode: true } },
    { date: "2026-12-18", id: "night-fog", layer: "map", title: "Storm type: Fog",
      blurb: "Fog rolls up off the river. You only see two tiles around your crew, but downed poles still blink through the gray.",
      flags: { stormType: "fog" }, persist: false },
    { date: "2026-12-19", id: "galloping-line", layer: "climb", title: "Hazard: Galloping Line",
      blurb: "High wind sets a loose line jumping. It swings across two lanes at once, so find the one lane it can't reach. A Hot Stick knocks it clear.",
      flags: { gallop: true }, persist: false },
    { date: "2026-12-20", id: "rattling-box", layer: "splice", title: "Splice pattern: Rattling Box",
      blurb: "Wind is shaking the splice box loose. Every time you land a good splice, the far ends slide to new spots. You get 3 extra seconds, so look before you tap.",
      flags: { rattle: true }, persist: false },
    { date: "2026-12-21", id: "overdrive", layer: "crew", title: "Crew move: Overdrive",
      blurb: "Two charges tonight. Tap OVERDRIVE (or O) on the map to give your selected crew +2 steps this turn and push back storm on the tiles they cross.",
      flags: { overdrive: 2 }, persist: false },
    { date: "2026-12-22", id: "dry-lightning", layer: "map", title: "Storm type: Dry Lightning",
      blurb: "Dry lightning crackles ahead of the front. Warned tiles flash amber one turn before they strike, dropping debris or jolting any crew caught there, while the storm spreads slower at 1 tile a turn.",
      flags: { stormType: "lightning" }, persist: false },
    { date: "2026-12-23", id: "blackout-pole", layer: "climb", title: "Hazard: Blackout Pole",
      blurb: "The pole floodlight is blown. Your climber's headlamp lights only the cone ahead of you—watch for faint spark glints at the beam edge, and a Hot Stick flashes the whole pole bright.",
      flags: { blackoutClimb: true }, persist: false },
    { date: "2026-12-24", id: "surge-pulse", layer: "splice", title: "Splice pattern: Surge Pulse",
      blurb: "A stray voltage surge jumps between unmatched wires every couple of seconds. Don't touch the hot wire while it's arcing—wait it out or splice a safe one first (+2 s on the clock).",
      flags: { surgePulse: true }, persist: false },
    { date: "2026-12-25", id: "mutual-aid", layer: "crew", title: "New crew: Mutual Aid",
      blurb: "A neighboring valley sent a truck for the holiday callout. Mutual Aid moves 3 tiles and can fix poles, but they can't clear debris, trees, or transformers. Six poles are down tonight, so every pair of hands counts.",
      flags: { mutualAid: true, jobs: 6 }, persist: false },
    { date: "2026-12-26", id: "shifting-wind", layer: "map", title: "Storm type: Shifting Wind",
      blurb: "The storm only goes where the wind pushes it, up to 3 tiles a turn, and the wind turns every time. Arrows mark the tiles at risk and the forecast shows the next heading, so fix the poles downwind first.",
      flags: { stormType: "wind" }, persist: false },
    { date: "2026-12-27", id: "hand-line", layer: "climb", title: "Crew assist: Hand Line",
      blurb: "The ground crew is hoisting green tool bags up the pole. Catch 3 on one climb and you're shielded from the next hit. Already shielded? You get an extra Hot Stick charge. Six bags a pole, so pick your lanes.",
      flags: { handLine: true }, persist: false },
    { date: "2026-12-28", id: "load-order", layer: "splice", title: "Splice pattern: Load Order",
      blurb: "Bring the whole box back at once and the breaker trips. Every wire on the left is marked 1ST to 5TH, so splice them in that order. Out of order costs a second and your clean splice. You get 3 extra seconds.",
      flags: { loadOrder: true }, persist: false },
    { date: "2026-12-29", id: "second-truck", layer: "crew", title: "Crew move: Second Truck",
      blurb: "They don't call him Two Trucks for nothing. Three rides tonight: pick any other crew member, tap SECOND TRUCK, and they get dropped on an open tile right beside Tony, ready to fix or clear. The ride uses up their walk, so drive Tony into place first.",
      flags: { secondTruck: 3 }, persist: false }
  ],

  /* CLUES — the Night Log. Finishing a night (win or lose) earns that date's piece, once.
     kind: "fragment" | "symbol" | "coordinate"
     reveal: [firstCol, lastCol] of hiddenMap that this piece uncovers. */
  clues: [
    { date: "2026-12-14", kind: "fragment",   glyph: "≈",  title: "Map scrap",
      text: "A soaked scrap of road map. The river road bends north, past the last lit porch.", reveal: [0, 2] },
    { date: "2026-12-15", kind: "symbol",     glyph: "⚙",  title: "Stamped gear",
      text: "A gear stamped into a burnt fuse. Somebody built something big out here once.", reveal: [3, 5] },
    { date: "2026-12-16", kind: "coordinate", glyph: "✛",  title: "Glove note",
      text: "Scrawled on the inside of a lineman's glove: GRID K-7. Walk east from the bridge.", reveal: [6, 8] },
    { date: "2026-12-17", kind: "fragment",   glyph: "◔",  title: "Hands that never move",
      text: "Ask anyone in the valley what time it is. They all give the same answer.", reveal: [9, 11] },
    { date: "2026-12-18", kind: "fragment",   glyph: "▤",  title: "Soaked time card",
      text: "A crew time card found in the fog. Every shift is punched in at 12:49, none punched out. Boot prints leave the road just past the bridge.",
      reveal: [9, 11], trail: [[6, 2], [7, 3], [8, 3], [8, 4]] },
    { date: "2026-12-19", kind: "symbol",     glyph: "✺",  title: "Wet paddle",
      text: "Snagged on the galloping line: a splintered wooden paddle, still dripping. The boot prints stop where the old water channel runs under the road. Listen. Something there used to turn.",
      reveal: [9, 11], trail: [[9, 3], [10, 3]] },
    { date: "2026-12-20", kind: "coordinate", glyph: "◎",  title: "Brass tag",
      text: "Shaken loose from the rattling box: a worn brass tag stamped K-7, ROW 5, dusted fine and white like flour. From the water channel, one field south. The big wheel stopped the same minute the clocks did.",
      reveal: [9, 11], trail: [[10, 4]] },
    { date: "2026-12-21", kind: "fragment", glyph: "◷", title: "Chalk tally",
      text: "Chalked inside a dry switchbox on the south road: forty-nine paces north from the guard rail, past the fallen gate. A tall timber gable still faces the water, dark since 12:49.",
      reveal: [9, 11], trail: [[9, 5]] },
    { date: "2026-12-22", kind: "symbol", glyph: "⏚", title: "Iron latch",
      text: "A heavy iron chute latch dusted white with stone-ground grit, hanging off the timber door where the dry water race meets the wall. Inside the doorway a brass pendulum is frozen at 12:49.",
      reveal: [9, 11], trail: [[8, 5]] },
    { date: "2026-12-23", kind: "coordinate", glyph: "⌖", title: "Survey pin",
      text: "Driven into the shoulder at the east end of the south road: GRID K-7, STAKE 10-5. From the iron pin, sight northwest past the dry wheel pit to the gable where the hands still point to 12:49.",
      reveal: [9, 11], trail: [[10, 5]] },
    { date: "2026-12-24", kind: "fragment", glyph: "⧖", title: "Shift ledger",
      text: "Tucked behind the surging terminal block: a water-stained shift ledger. Every line out of the valley ran through the big timber building by the sluice, right up to 12:49—when the belt slipped, the grinding stones stopped, and the whole grid went dark.",
      reveal: [9, 11], trail: [[7, 4]] },
    { date: "2026-12-25", kind: "symbol", glyph: "▣", title: "Warm thermos",
      text: "Left on the south-road rail past the survey pin: a thermos still warm, lid unscrewed. Fresh boot prints turn north off the road and stop at a side hatch whose hasp hangs open. Somebody has been inside since the clocks stopped at 12:49.",
      reveal: [9, 11], trail: [[7, 5]] },
    { date: "2026-12-26", kind: "coordinate", glyph: "☾", title: "Torn logbook page",
      text: "Blown flat against the fence by the shifting wind, ink barely dry: GRID K-7, STAKE 11-4. From here the timber gable shows one lantern, climbing floor by floor behind the shutters. The last line reads: \"Wound it again tonight. It still won't go past 12:49.\"",
      reveal: [9, 11], trail: [[11, 4]] },
    { date: "2026-12-27", kind: "fragment", glyph: "⇡", title: "Hoist tag",
      text: "Knotted to the last bag on the hand line, a tag from some older rope: SACK HOIST, LOADING DOOR TO TOP FLOOR. Drag marks cross the east field toward that door. Penciled on the back: \"He rides it up every night with the lantern and a winding key. 12:49, and not a minute more.\"",
      reveal: [9, 11], trail: [[11, 3]] },
    { date: "2026-12-28", kind: "symbol", glyph: "☰", title: "Start-up card",
      text: "Taped inside the splice box lid, a start-up card far older than the box: 1ST GATE. 2ND WHEEL. 3RD BELT. 4TH STONES. 5TH CLOCK. The first four are ticked in fresh pencil. The fifth has been ticked and rubbed out so often the paper is worn through. On the back, a boot-print path rounds the last corner of the east field, and a note: \"Everything else is ready. 12:49 is all that's left.\"",
      reveal: [9, 11], trail: [[11, 5]] },
    { date: "2026-12-29", kind: "coordinate", glyph: "⊙", title: "Unused ride slip",
      text: "Folded in the second truck's visor, a dispatch slip nobody ever closed out: ONE RIDER. PICK UP 12:49. GRID K-7, STAKE 6-4, WEST SHOULDER. Deep tire ruts show where a truck sat waiting, engine running. The driver's note: \"He waved me off from the top window. Says he can't leave until it strikes one.\"",
      reveal: [9, 11], trail: [[6, 4]] }
  ],
  cluePieces: 20,  /* total slots shown in the Night Log (locked slots show as ???) */

  /* The map the clues build. 12 cols x 6 rows. Never shown whole until every piece is in.
     . field  ~ river  = road  T trees  h house  ? the destination */
  hiddenMap: [
    "TT.h~~..TT..",
    "T...~~......",
    "==h.~~======",
    "..==~~=..T..",
    ".h..~~=..?..",
    "TT..~~=====."
  ],

  changelog: [
    { date: "2026-12-14", text: "v1.0 — Night Shift opens. Storm map, pole climb, splice box, Night Log, daily seed, share grid." },
    { date: "2026-12-15", text: "Ice Storm night: slower storm, falling debris, icy poles." },
    { date: "2026-12-16", text: "Hot Stick added to the crew truck." },
    { date: "2026-12-17", text: "Five-Wire Box with tagged ends." },
    { date: "2026-12-18", text: "Fog night: you only see two tiles around your crew." },
    { date: "2026-12-19", text: "Galloping Line night: a live line swings across two climb lanes." },
    { date: "2026-12-20", text: "Rattling Box night: the far ends of the splice slide around after every good splice." },
    { date: "2026-12-21", text: "Overdrive night: two charges give a crew +2 steps and push the storm off the tiles they cross." },
    { date: "2026-12-22", text: "Dry Lightning night: amber tiles warn a turn ahead, then a strike drops debris or jolts crew. Storm spreads 1 tile a turn." },
    { date: "2026-12-23", text: "Blackout Pole night: the floodlight is out, so you climb by headlamp. Watch the beam edge for faint glints. Hot Stick flashes the whole pole bright." },
    { date: "2026-12-24", text: "Surge Pulse night: a voltage surge hops across unmatched splice wires. Wait for a wire to cool before tapping it (+2 s splice timer)." },
    { date: "2026-12-25", text: "Mutual Aid night: a neighboring crew joins for one night. They move 3 tiles and can fix poles, but they can't clear debris, trees, or transformers. Six poles are down." },
    { date: "2026-12-26", text: "Shifting Wind night: the storm only blows downwind, up to 3 tiles a turn. Arrows show the tiles at risk, and the next heading is forecast." },
    { date: "2026-12-27", text: "Hand Line night: the ground crew hoists six tool bags up every pole. Catch 3 on one climb for a shield, or a Hot Stick charge if you already have one." },
    { date: "2026-12-28", text: "Load Order night: the left wires are marked 1ST to 5TH and only hold when spliced in that order (+3 s splice timer)." },
    { date: "2026-12-29", text: "Second Truck night: three rides drop any other crew member on an open tile beside Tony, ready to work." }
  ]
};
