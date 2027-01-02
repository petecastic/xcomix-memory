# ORBIT

Water-sphere hoop sport from the X-COMIX show Orbit. Static HTML/CSS/JS. No build step.

Live paths: `/orbit/` and `/orbit/3d/`

You swim as a Bristol Barnacle in a 3 vs 3 match against Harbor Watch. Grab the ball, pass, steal, and shoot the gold hoop. A goal is 2, or 3 from beyond the neon arc. Matches last 2:00.

## Layout for later work

Version 1 stays a single-player match. The files are split so later modes can land without rewriting the sport:

- `teams.js` — team catalog: id, name, colors, roster, play style. Add a world by appending a team.
- `sim.js` — match state and `step(state, inputs, dt)`. No DOM, audio, or storage.
- `input.js` — local seat snapshot `{ mx, my, pass, shoot }`. Seat 1 is reserved for a later second player.
- `save.js` — local hi-score and recent match results `{ date, homeId, awayId, score, winner }`.
- `game.js` — canvas, HUD, announcer, and the animation loop.

High score and results save on this device as `orbit.v1`.

## ORBIT 3D

`/orbit/3d/` is a separate true-3D mode. It reuses `teams.js`, `save.js`, and `audio.js`. three.js loads from a pinned CDN module. The 2D match stays at `/orbit/`.
