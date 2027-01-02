/* ORBIT match simulation. No DOM, no audio, no localStorage.
   step(state, inputs, dt) is the only gameplay tick, so a later
   netcode layer can feed the same input snapshots. */
(function (root) {
  'use strict';

  var MATCH = 120;
  var R = 280;
  var HOOP_X = 232;
  var HOOP_R = 27;
  var ARC = 124;
  var PLAYER_R = 16;
  var BALL_R = 9;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function dist(a, b) { return hypot(a.x - b.x, a.y - b.y); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function teamOf(state, side) {
    return state.teams[side];
  }

  function spawnPlayer(team, i, x, y, human) {
    return {
      team: team, i: i, x: x, y: y, vx: 0, vy: 0,
      face: team === 0 ? 0 : Math.PI,
      human: !!human,
      stun: 0, steal: 0, holdT: 0, bob: Math.random() * 6.28
    };
  }

  function resetFormation(state, kickTeam) {
    state.players = [
      spawnPlayer(0, 0, -70, 18, true),
      spawnPlayer(0, 1, -120, -70, false),
      spawnPlayer(0, 2, -40, 90, false),
      spawnPlayer(1, 0, 70, -18, false),
      spawnPlayer(1, 1, 120, 70, false),
      spawnPlayer(1, 2, 40, -90, false)
    ];
    state.ball = { x: 0, y: 0, vx: 0, vy: 0, holder: null, cool: 0.35, passTo: null };
    state.shotFrom = null;
    if (kickTeam === 0 || kickTeam === 1) {
      var taker = state.players[kickTeam === 0 ? 0 : 3];
      taker.x = kickTeam === 0 ? -36 : 36;
      taker.y = 0;
      state.ball.holder = taker;
      taker.holdT = 0;
      state.ball.x = taker.x + (kickTeam === 0 ? 18 : -18);
      state.ball.y = taker.y;
    }
  }

  function createMatch(opts) {
    opts = opts || {};
    var catalog = root.ORBIT_TEAMS;
    var ids = catalog.defaultMatch();
    var home = catalog.byId(opts.homeId || ids.homeId);
    var away = catalog.byId(opts.awayId || ids.awayId);
    var state = {
      phase: 'play',
      timeLeft: MATCH,
      freeze: 0.8,
      resetAfter: null,
      score: { home: 0, away: 0 },
      teams: [home, away],
      homeId: home.id,
      awayId: away.id,
      players: [],
      ball: null,
      shotFrom: null,
      events: [],
      startedAt: new Date().toISOString()
    };
    resetFormation(state, null);
    push(state, { type: 'tipoff' });
    return state;
  }

  function push(state, ev) {
    state.events.push(ev);
  }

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

  function hoopFor(team) {
    return team === 0 ? { x: HOOP_X, y: 0 } : { x: -HOOP_X, y: 0 };
  }

  function keepIn(p, rad) {
    var d = hypot(p.x, p.y);
    var max = R - rad - 2;
    if (d > max && d > 0) {
      var nx = p.x / d, ny = p.y / d;
      p.x = nx * max;
      p.y = ny * max;
      var vn = p.vx * nx + p.vy * ny;
      if (vn > 0) {
        p.vx -= 1.6 * vn * nx;
        p.vy -= 1.6 * vn * ny;
      }
    }
  }

  function swim(p, ax, ay, speed, dt) {
    p.vx += ax * speed * dt;
    p.vy += ay * speed * dt;
    var drag = Math.pow(0.08, dt);
    p.vx *= drag;
    p.vy *= drag;
    var sp = hypot(p.vx, p.vy);
    var cap = p.human ? 168 : 142;
    if (sp > cap) { p.vx *= cap / sp; p.vy *= cap / sp; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (sp > 12) p.face = Math.atan2(p.vy, p.vx);
    keepIn(p, PLAYER_R);
  }

  function tryPickup(state) {
    var ball = state.ball;
    if (ball.holder || ball.cool > 0) return;
    var best = null, bd = 28;
    if (ball.passTo && ball.passTo.stun <= 0 && dist(ball.passTo, ball) < 36) {
      best = ball.passTo;
    } else {
      state.players.forEach(function (p) {
        if (p.stun > 0) return;
        var d = dist(p, ball);
        if (d < bd) { bd = d; best = p; }
      });
    }
    if (best) {
      ball.holder = best;
      ball.passTo = null;
      ball.vx = 0; ball.vy = 0;
      best.holdT = 0;
      push(state, { type: 'pickup', human: best.human, team: best.team });
    }
  }

  function releaseBall(state, p, vx, vy, cool) {
    var ball = state.ball;
    ball.holder = null;
    ball.x = p.x + Math.cos(p.face) * (PLAYER_R + BALL_R + 2);
    ball.y = p.y + Math.sin(p.face) * (PLAYER_R + BALL_R + 2);
    ball.vx = vx;
    ball.vy = vy;
    ball.cool = cool || 0.22;
  }

  function doPass(state, p) {
    if (state.ball.holder !== p) return;
    var mates = teamPlayers(state, p.team).filter(function (m) { return m !== p; });
    var hoop = hoopFor(p.team);
    mates.sort(function (a, b) {
      var sa = dist(a, hoop) - dist(p, hoop) * 0.15 + dist(a, p) * 0.2;
      var sb = dist(b, hoop) - dist(p, hoop) * 0.15 + dist(b, p) * 0.2;
      return sa - sb;
    });
    var t = mates[0];
    if (!t) return;
    var dx = t.x - p.x, dy = t.y - p.y;
    var d = hypot(dx, dy) || 1;
    p.face = Math.atan2(dy, dx);
    var spd = clamp(220 + d * 0.7, 240, 340);
    state.shotFrom = null;
    state.ball.passTo = t;
    releaseBall(state, p, (dx / d) * spd + t.vx * 0.35, (dy / d) * spd + t.vy * 0.35, 0.12);
    push(state, { type: 'pass', human: p.human, team: p.team });
  }

  function doShoot(state, p) {
    if (state.ball.holder !== p) return;
    var style = teamOf(state, p.team).style;
    var hoop = hoopFor(p.team);
    var dx = hoop.x - p.x, dy = hoop.y - p.y;
    var d = hypot(dx, dy) || 1;
    var long = d > ARC;
    var err = (p.human ? style.shotError : style.aiShotError) + d * (p.human ? 0.00028 : 0.0007);
    var ang = Math.atan2(dy, dx) + (Math.random() * 2 - 1) * err;
    p.face = ang;
    var spd = clamp(280 + d * 0.35, 300, 420);
    state.shotFrom = { team: p.team, long: long, x: p.x, y: p.y };
    state.ball.passTo = null;
    releaseBall(state, p, Math.cos(ang) * spd, Math.sin(ang) * spd, 0.28);
    push(state, { type: 'shoot', human: p.human, team: p.team, long: long });
  }

  function trySteal(state, p, dt) {
    var h = state.ball.holder;
    var style = teamOf(state, p.team).style;
    if (!h || h.team === p.team || p.stun > 0) { p.steal = 0; return; }
    if (dist(p, h) < PLAYER_R * 2.05) {
      p.steal += dt * (p.human ? style.steal : style.aiSteal);
      if (p.steal >= 1) {
        p.steal = 0;
        h.stun = 0.35;
        state.ball.holder = p;
        p.holdT = 0;
        push(state, { type: 'steal', human: p.human, team: p.team, x: h.x, y: h.y });
      }
    } else p.steal = Math.max(0, p.steal - dt);
  }

  function scoreGoal(state, team) {
    var pts = (state.shotFrom && state.shotFrom.team === team && state.shotFrom.long) ? 3 : 2;
    if (team === 0) state.score.home += pts;
    else state.score.away += pts;
    state.freeze = 1.7;
    state.ball.holder = null;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.cool = 2;
    state.shotFrom = null;
    state.resetAfter = team === 0 ? 1 : 0;
    push(state, { type: 'goal', team: team, pts: pts, score: { home: state.score.home, away: state.score.away } });
  }

  function ai(state, p, dt, warm) {
    var ball = state.ball;
    var h = ball.holder;
    var hoop = hoopFor(p.team);
    var own = p.team === 0 ? { x: -HOOP_X, y: 0 } : { x: HOOP_X, y: 0 };
    var style = teamOf(state, p.team).style;
    var tx = p.x, ty = p.y;
    var speed = (p.team === 1 && warm ? 190 : 250) * style.speed;

    if (h === p) {
      var dHoop = dist(p, hoop);
      var press = nearestTo(teamPlayers(state, 1 - p.team), p);
      if (p.holdT > style.holdBeforeShot && dHoop < style.shootRange && (!press || dist(press, p) > 26 || dHoop < 58)) {
        doShoot(state, p);
        return;
      }
      if (p.holdT > 0.35 && press && dist(press, p) < 32 && Math.random() < 0.03 + style.passBias * 0.04) {
        doPass(state, p);
        return;
      }
      tx = lerp(p.x, hoop.x, 0.55);
      ty = lerp(p.y, hoop.y + (p.i - 1) * 28, 0.4);
    } else if (!h) {
      var chaser = nearestTo(teamPlayers(state, p.team), ball);
      if (chaser === p) { tx = ball.x; ty = ball.y; }
      else {
        tx = lerp(p.x, hoop.x * 0.35, 0.2);
        ty = (p.i - 1) * 70;
      }
    } else if (h.team !== p.team) {
      var marker = nearestTo(teamPlayers(state, p.team), h);
      if (marker === p) { tx = h.x; ty = h.y; }
      else {
        tx = lerp(own.x, h.x, 0.35);
        ty = (p.i - 1) * 64;
      }
    } else {
      tx = lerp(hoop.x, 0, 0.35 + p.i * 0.08);
      ty = (p.i === 1 ? -78 : 78);
    }

    var dx = tx - p.x, dy = ty - p.y;
    var d = hypot(dx, dy) || 1;
    swim(p, dx / d, dy / d, speed, dt);
    trySteal(state, p, dt);
  }

  function applySeat(state, player, seat, dt) {
    if (!player || !seat) return;
    if (player.stun > 0) { player.stun -= dt; return; }
    var style = teamOf(state, player.team).style;
    swim(player, seat.mx, seat.my, 340 * style.humanSpeed, dt);
    trySteal(state, player, dt);
    if (seat.pass) doPass(state, player);
    if (seat.shoot) doShoot(state, player);
  }

  function updateBall(state, dt) {
    var ball = state.ball;
    if (ball.cool > 0) ball.cool -= dt;
    if (ball.holder) {
      var p = ball.holder;
      p.holdT += dt;
      ball.x = p.x + Math.cos(p.face) * (PLAYER_R + 4);
      ball.y = p.y + Math.sin(p.face) * (PLAYER_R + 4);
      ball.vx = p.vx; ball.vy = p.vy;
      return;
    }
    if (ball.passTo) {
      var tx = ball.passTo.x - ball.x, ty = ball.passTo.y - ball.y;
      var td = hypot(tx, ty) || 1;
      ball.vx += (tx / td) * 90 * dt;
      ball.vy += (ty / td) * 90 * dt;
    }
    ball.vx *= Math.pow(0.28, dt);
    ball.vy *= Math.pow(0.28, dt);
    var px = ball.x;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (px < HOOP_X && ball.x >= HOOP_X && Math.abs(ball.y) < HOOP_R - 2 && ball.vx > 50) scoreGoal(state, 0);
    else if (px > -HOOP_X && ball.x <= -HOOP_X && Math.abs(ball.y) < HOOP_R - 2 && ball.vx < -50) scoreGoal(state, 1);

    var d = hypot(ball.x, ball.y);
    var max = R - BALL_R - 2;
    if (d > max && d > 0) {
      var nx = ball.x / d, ny = ball.y / d;
      ball.x = nx * max;
      ball.y = ny * max;
      var vn = ball.vx * nx + ball.vy * ny;
      if (vn > 0) {
        ball.vx -= 1.85 * vn * nx;
        ball.vy -= 1.85 * vn * ny;
        push(state, { type: 'bounce' });
      }
    }
    tryPickup(state);
  }

  function step(state, inputs, dt) {
    if (state.phase !== 'play') return state;
    inputs = inputs || { seats: [] };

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
    /* Seat 1 is reserved for a later second local or online player.
       v1 leaves it empty, so every other swimmer is AI. */
    if (inputs.seats && inputs.seats[1] && (inputs.seats[1].mx || inputs.seats[1].my || inputs.seats[1].pass || inputs.seats[1].shoot)) {
      applySeat(state, state.players[3], inputs.seats[1], dt);
    }

    state.players.forEach(function (p) {
      if (p.human) return;
      if (inputs.seats && inputs.seats[1] && p === state.players[3] &&
          (inputs.seats[1].mx || inputs.seats[1].my || inputs.seats[1].pass || inputs.seats[1].shoot)) return;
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
      homeId: state.homeId,
      awayId: state.awayId,
      homeName: state.teams[0].name,
      awayName: state.teams[1].name,
      score: { home: home, away: away },
      winner: home > away ? 'home' : away > home ? 'away' : 'draw',
      duration: MATCH
    };
  }

  root.ORBIT_SIM = {
    MATCH: MATCH,
    R: R,
    HOOP_X: HOOP_X,
    HOOP_R: HOOP_R,
    ARC: ARC,
    PLAYER_R: PLAYER_R,
    BALL_R: BALL_R,
    createMatch: createMatch,
    step: step,
    drainEvents: drainEvents,
    resultOf: resultOf
  };
})(window);
