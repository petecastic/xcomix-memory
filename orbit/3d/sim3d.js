/* ORBIT 3D match simulation. Reuses ORBIT_TEAMS. No DOM or storage.
   Input snapshot matches the 2D seat shape, plus vertical swim. */
(function (root) {
  'use strict';

  var MATCH = 120;
  var R = 16;
  var INNER = 9.2;
  var PLAYER_R = 0.62;
  var BALL_R = 0.34;
  var HOOP_R = 1.55;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function len(x, y, z) { return Math.sqrt(x * x + y * y + z * z); }
  function dist(a, b) { return len(a.x - b.x, a.y - b.y, a.z - b.z); }

  function teamOf(state, side) { return state.teams[side]; }

  function spawnPlayer(team, i, x, y, z, human) {
    return {
      team: team, i: i, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0,
      yaw: team === 0 ? 0 : Math.PI, pitch: 0,
      human: !!human, stun: 0, steal: 0, holdT: 0
    };
  }

  function makeHoops() {
    return [
      { id: 0, color: '#ffd400', orbit: 7.4, phase: 0.2, speed: 0.18, spin: 0, cx: 0, cy: 0, cz: 0, nx: 1, ny: 0, nz: 0 },
      { id: 1, color: '#3ef0ff', orbit: 8.6, phase: 2.3, speed: -0.14, spin: 0, cx: 0, cy: 0, cz: 0, nx: 0, ny: 0, nz: 1 },
      { id: 2, color: '#ff2e63', orbit: 6.6, phase: 4.1, speed: 0.11, spin: 0, cx: 0, cy: 0, cz: 0, nx: 1, ny: 0, nz: 0 }
    ];
  }

  function placeHoops(state, t) {
    state.hoops.forEach(function (h, i) {
      var a = t * h.speed + h.phase;
      h.cx = Math.cos(a) * h.orbit;
      h.cz = Math.sin(a) * h.orbit;
      h.cy = Math.sin(a * 1.35 + i) * 2.6;
      h.nx = -Math.sin(a);
      h.ny = 0.18 * Math.cos(a * 0.8);
      h.nz = Math.cos(a);
      var n = len(h.nx, h.ny, h.nz) || 1;
      h.nx /= n; h.ny /= n; h.nz /= n;
      h.spin += 0.012;
    });
  }

  function resetFormation(state, kickTeam) {
    state.players = [
      spawnPlayer(0, 0, -3.2, 0.2, 0.6, true),
      spawnPlayer(0, 1, -5.4, 1.4, -2.2, false),
      spawnPlayer(0, 2, -4.1, -1.6, 2.4, false),
      spawnPlayer(1, 0, 3.2, -0.2, -0.6, false),
      spawnPlayer(1, 1, 5.4, -1.4, 2.2, false),
      spawnPlayer(1, 2, 4.1, 1.6, -2.4, false)
    ];
    state.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, holder: null, cool: 0.35, passTo: null, lastTeam: null };
    state.shotFrom = null;
    state.time = state.time || 0;
    placeHoops(state, state.time);
    if (kickTeam === 0 || kickTeam === 1) {
      var taker = state.players[kickTeam === 0 ? 0 : 3];
      taker.x = kickTeam === 0 ? -2.2 : 2.2;
      taker.y = 0; taker.z = 0;
      state.ball.holder = taker;
      state.ball.lastTeam = kickTeam;
      taker.holdT = 0;
    }
  }

  function createMatch(opts) {
    opts = opts || {};
    var catalog = root.ORBIT_TEAMS;
    var ids = catalog.defaultMatch();
    var home = catalog.byId(opts.homeId || ids.homeId);
    var away = catalog.byId(opts.awayId || ids.awayId);
    var state = {
      mode: '3d',
      phase: 'play',
      timeLeft: MATCH,
      time: 0,
      freeze: 0.8,
      resetAfter: null,
      score: { home: 0, away: 0 },
      teams: [home, away],
      homeId: home.id,
      awayId: away.id,
      players: [],
      ball: null,
      hoops: makeHoops(),
      shotFrom: null,
      events: [],
      startedAt: new Date().toISOString()
    };
    resetFormation(state, null);
    push(state, { type: 'tipoff' });
    return state;
  }

  function push(state, ev) { state.events.push(ev); }
  function drainEvents(state) {
    var ev = state.events;
    state.events = [];
    return ev;
  }

  function teamPlayers(state, team) {
    return state.players.filter(function (p) { return p.team === team; });
  }

  function nearestTo(list, obj) {
    var best = null, bd = 1e9;
    list.forEach(function (p) {
      var d = dist(p, obj);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  function nearestHoop(state, p) {
    return nearestTo(state.hoops.map(function (h) {
      return { x: h.cx, y: h.cy, z: h.cz, hoop: h };
    }), p).hoop;
  }

  function keepIn(p, rad) {
    var d = len(p.x, p.y, p.z);
    var max = R - rad - 0.15;
    if (d > max && d > 0) {
      var nx = p.x / d, ny = p.y / d, nz = p.z / d;
      p.x = nx * max; p.y = ny * max; p.z = nz * max;
      var vn = p.vx * nx + p.vy * ny + p.vz * nz;
      if (vn > 0) {
        p.vx -= 1.6 * vn * nx;
        p.vy -= 1.6 * vn * ny;
        p.vz -= 1.6 * vn * nz;
      }
    }
  }

  function swim(p, ax, ay, az, speed, dt) {
    p.vx += ax * speed * dt;
    p.vy += ay * speed * dt;
    p.vz += az * speed * dt;
    var drag = Math.pow(0.07, dt);
    p.vx *= drag; p.vy *= drag; p.vz *= drag;
    var sp = len(p.vx, p.vy, p.vz);
    var cap = p.human ? 7.4 : 6.2;
    if (sp > cap) { p.vx *= cap / sp; p.vy *= cap / sp; p.vz *= cap / sp; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (sp > 0.4) {
      p.yaw = Math.atan2(p.vx, p.vz);
      p.pitch = Math.atan2(p.vy, Math.sqrt(p.vx * p.vx + p.vz * p.vz));
    }
    keepIn(p, PLAYER_R);
  }

  function tryPickup(state) {
    var ball = state.ball;
    if (ball.holder || ball.cool > 0) return;
    var best = null, bd = 1.15;
    if (ball.passTo && ball.passTo.stun <= 0 && dist(ball.passTo, ball) < 1.45) best = ball.passTo;
    else {
      state.players.forEach(function (p) {
        if (p.stun > 0) return;
        var d = dist(p, ball);
        if (d < bd) { bd = d; best = p; }
      });
    }
    if (best) {
      ball.holder = best;
      ball.passTo = null;
      ball.lastTeam = best.team;
      ball.vx = ball.vy = ball.vz = 0;
      best.holdT = 0;
      push(state, { type: 'pickup', human: best.human, team: best.team });
    }
  }

  function releaseBall(state, p, vx, vy, vz, cool) {
    var ball = state.ball;
    ball.holder = null;
    ball.x = p.x + Math.sin(p.yaw) * 0.9;
    ball.y = p.y + Math.sin(p.pitch) * 0.5;
    ball.z = p.z + Math.cos(p.yaw) * 0.9;
    ball.vx = vx; ball.vy = vy; ball.vz = vz;
    ball.cool = cool || 0.22;
    ball.lastTeam = p.team;
  }

  function doPass(state, p) {
    if (state.ball.holder !== p) return;
    var mates = teamPlayers(state, p.team).filter(function (m) { return m !== p; });
    var hoop = nearestHoop(state, p);
    mates.sort(function (a, b) {
      return dist(a, { x: hoop.cx, y: hoop.cy, z: hoop.cz }) - dist(b, { x: hoop.cx, y: hoop.cy, z: hoop.cz });
    });
    var t = mates[0];
    if (!t) return;
    var dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
    var d = len(dx, dy, dz) || 1;
    p.yaw = Math.atan2(dx, dz);
    var spd = clamp(9 + d * 0.55, 10, 15);
    state.shotFrom = null;
    state.ball.passTo = t;
    releaseBall(state, p, dx / d * spd + t.vx * 0.3, dy / d * spd + t.vy * 0.3, dz / d * spd + t.vz * 0.3, 0.12);
    push(state, { type: 'pass', human: p.human, team: p.team });
  }

  function doShoot(state, p, look) {
    if (state.ball.holder !== p) return;
    var style = teamOf(state, p.team).style;
    var hoop = nearestHoop(state, p);
    var tx = hoop.cx, ty = hoop.cy, tz = hoop.cz;
    if (look && p.human) {
      tx = p.x + look.x * 8;
      ty = p.y + look.y * 8;
      tz = p.z + look.z * 8;
      var aim = nearestHoop(state, { x: tx, y: ty, z: tz });
      if (dist({ x: tx, y: ty, z: tz }, { x: aim.cx, y: aim.cy, z: aim.cz }) < 4.5) {
        tx = aim.cx; ty = aim.cy; tz = aim.cz; hoop = aim;
      }
    }
    var dx = tx - p.x, dy = ty - p.y, dz = tz - p.z;
    var d = len(dx, dy, dz) || 1;
    var fromCenter = len(p.x, p.y, p.z);
    var long = fromCenter > INNER;
    var err = (p.human ? style.shotError : style.aiShotError) + d * 0.004;
    dx += (Math.random() * 2 - 1) * err * 4;
    dy += (Math.random() * 2 - 1) * err * 3;
    dz += (Math.random() * 2 - 1) * err * 4;
    d = len(dx, dy, dz) || 1;
    p.yaw = Math.atan2(dx, dz);
    var spd = clamp(12 + d * 0.35, 13, 18);
    state.shotFrom = { team: p.team, long: long, x: p.x, y: p.y, z: p.z };
    state.ball.passTo = null;
    releaseBall(state, p, dx / d * spd, dy / d * spd, dz / d * spd, 0.28);
    push(state, { type: 'shoot', human: p.human, team: p.team, long: long });
  }

  function trySteal(state, p, dt) {
    var h = state.ball.holder;
    var style = teamOf(state, p.team).style;
    if (!h || h.team === p.team || p.stun > 0) { p.steal = 0; return; }
    if (dist(p, h) < PLAYER_R * 2.15) {
      p.steal += dt * (p.human ? style.steal : style.aiSteal);
      if (p.steal >= 1) {
        p.steal = 0;
        h.stun = 0.35;
        state.ball.holder = p;
        state.ball.lastTeam = p.team;
        p.holdT = 0;
        push(state, { type: 'steal', human: p.human, team: p.team, x: h.x, y: h.y, z: h.z });
      }
    } else p.steal = Math.max(0, p.steal - dt);
  }

  function scoreGoal(state, team, hoop) {
    var pts = (state.shotFrom && state.shotFrom.team === team && state.shotFrom.long) ? 3 : 2;
    if (team === 0) state.score.home += pts;
    else state.score.away += pts;
    state.freeze = 1.6;
    state.ball.holder = null;
    state.ball.vx = state.ball.vy = state.ball.vz = 0;
    state.ball.cool = 2;
    state.shotFrom = null;
    state.resetAfter = team === 0 ? 1 : 0;
    push(state, { type: 'goal', team: team, pts: pts, hoop: hoop.id, score: { home: state.score.home, away: state.score.away } });
  }

  function checkHoops(state, prev) {
    var ball = state.ball;
    if (ball.holder || ball.lastTeam == null) return;
    for (var i = 0; i < state.hoops.length; i++) {
      var h = state.hoops[i];
      var d0 = (prev.x - h.cx) * h.nx + (prev.y - h.cy) * h.ny + (prev.z - h.cz) * h.nz;
      var d1 = (ball.x - h.cx) * h.nx + (ball.y - h.cy) * h.ny + (ball.z - h.cz) * h.nz;
      if (d0 === 0 || d0 * d1 > 0) continue;
      var t = d0 / (d0 - d1);
      var hx = prev.x + (ball.x - prev.x) * t;
      var hy = prev.y + (ball.y - prev.y) * t;
      var hz = prev.z + (ball.z - prev.z) * t;
      if (len(hx - h.cx, hy - h.cy, hz - h.cz) < HOOP_R - 0.12) {
        scoreGoal(state, ball.lastTeam, h);
        return;
      }
    }
  }

  function ai(state, p, dt, warm) {
    var ball = state.ball;
    var h = ball.holder;
    var style = teamOf(state, p.team).style;
    var tx = p.x, ty = p.y, tz = p.z;
    var speed = (p.team === 1 && warm ? 8.2 : 10.4) * style.speed;
    if (h === p) {
      var hoop = nearestHoop(state, p);
      var dHoop = dist(p, { x: hoop.cx, y: hoop.cy, z: hoop.cz });
      var press = nearestTo(teamPlayers(state, 1 - p.team), p);
      if (p.holdT > style.holdBeforeShot && dHoop < 5.2 && (!press || dist(press, p) > 1.4 || dHoop < 3.4)) {
        doShoot(state, p, null);
        return;
      }
      if (p.holdT > 0.35 && press && dist(press, p) < 1.5 && Math.random() < 0.04) {
        doPass(state, p);
        return;
      }
      tx = hoop.cx; ty = hoop.cy; tz = hoop.cz;
    } else if (!h) {
      var chaser = nearestTo(teamPlayers(state, p.team), ball);
      if (chaser === p) { tx = ball.x; ty = ball.y; tz = ball.z; }
      else { tx = p.x * 0.4; ty = (p.i - 1) * 1.6; tz = p.z * 0.4; }
    } else if (h.team !== p.team) {
      var marker = nearestTo(teamPlayers(state, p.team), h);
      if (marker === p) { tx = h.x; ty = h.y; tz = h.z; }
      else { tx = h.x * 0.4; ty = (p.i - 1) * 1.5; tz = h.z * 0.4; }
    } else {
      var mine = nearestHoop(state, p);
      tx = mine.cx * 0.55; ty = (p.i === 1 ? 2.2 : -2.2); tz = mine.cz * 0.55;
    }
    var dx = tx - p.x, dy = ty - p.y, dz = tz - p.z;
    var d = len(dx, dy, dz) || 1;
    swim(p, dx / d, dy / d, dz / d, speed, dt);
    trySteal(state, p, dt);
  }

  function applySeat(state, player, seat, dt) {
    if (!player || !seat) return;
    if (player.stun > 0) { player.stun -= dt; return; }
    var style = teamOf(state, player.team).style;
    swim(player, seat.mx, seat.my, seat.mz, 13.2 * style.humanSpeed, dt);
    trySteal(state, player, dt);
    if (seat.pass) doPass(state, player);
    if (seat.shoot) doShoot(state, player, seat.look);
  }

  function updateBall(state, dt) {
    var ball = state.ball;
    if (ball.cool > 0) ball.cool -= dt;
    if (ball.holder) {
      var p = ball.holder;
      p.holdT += dt;
      ball.x = p.x + Math.sin(p.yaw) * 0.85;
      ball.y = p.y + 0.15;
      ball.z = p.z + Math.cos(p.yaw) * 0.85;
      ball.vx = p.vx; ball.vy = p.vy; ball.vz = p.vz;
      return;
    }
    if (ball.passTo) {
      var tx = ball.passTo.x - ball.x, ty = ball.passTo.y - ball.y, tz = ball.passTo.z - ball.z;
      var td = len(tx, ty, tz) || 1;
      ball.vx += tx / td * 4 * dt;
      ball.vy += ty / td * 4 * dt;
      ball.vz += tz / td * 4 * dt;
    }
    ball.vx *= Math.pow(0.28, dt);
    ball.vy *= Math.pow(0.28, dt);
    ball.vz *= Math.pow(0.28, dt);
    var prev = { x: ball.x, y: ball.y, z: ball.z };
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    checkHoops(state, prev);
    var d = len(ball.x, ball.y, ball.z);
    var max = R - BALL_R - 0.12;
    if (d > max && d > 0) {
      var nx = ball.x / d, ny = ball.y / d, nz = ball.z / d;
      ball.x = nx * max; ball.y = ny * max; ball.z = nz * max;
      var vn = ball.vx * nx + ball.vy * ny + ball.vz * nz;
      if (vn > 0) {
        ball.vx -= 1.85 * vn * nx;
        ball.vy -= 1.85 * vn * ny;
        ball.vz -= 1.85 * vn * nz;
        push(state, { type: 'bounce' });
      }
    }
    tryPickup(state);
  }

  function step(state, inputs, dt) {
    if (state.phase !== 'play') return state;
    inputs = inputs || { seats: [] };
    state.time += dt;
    placeHoops(state, state.time);

    if (state.freeze > 0) {
      state.freeze -= dt;
      if (state.freeze <= 0 && state.resetAfter !== null) {
        resetFormation(state, state.resetAfter);
        state.resetAfter = null;
        push(state, { type: 'play' });
      }
      return state;
    }

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = 'end';
      push(state, { type: 'end', result: resultOf(state) });
      return state;
    }

    var warm = state.timeLeft > MATCH - 10;
    applySeat(state, state.players[0], inputs.seats && inputs.seats[0], dt);
    state.players.forEach(function (p) {
      if (p.human) return;
      if (p.stun > 0) { p.stun -= dt; return; }
      ai(state, p, dt, warm);
    });
    updateBall(state, dt);
    return state;
  }

  function resultOf(state) {
    var home = state.score.home;
    var away = state.score.away;
    return {
      date: new Date().toISOString(),
      mode: '3d',
      homeId: state.homeId,
      awayId: state.awayId,
      homeName: state.teams[0].name,
      awayName: state.teams[1].name,
      score: { home: home, away: away },
      winner: home > away ? 'home' : away > home ? 'away' : 'draw',
      duration: MATCH
    };
  }

  root.ORBIT_SIM3D = {
    MATCH: MATCH,
    R: R,
    INNER: INNER,
    PLAYER_R: PLAYER_R,
    BALL_R: BALL_R,
    HOOP_R: HOOP_R,
    createMatch: createMatch,
    step: step,
    drainEvents: drainEvents,
    resultOf: resultOf,
    placeHoops: placeHoops
  };
})(window);
