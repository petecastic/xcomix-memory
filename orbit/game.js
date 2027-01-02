/* ORBIT view and match loop. Simulation lives in sim.js; this file draws,
   reads local input, plays events, and writes the local match result. */
(function () {
  'use strict';

  var SFX = window.ORBIT_SFX;
  var SIM = window.ORBIT_SIM;
  var SAVE = window.ORBIT_SAVE;
  var TEAMS = window.ORBIT_TEAMS;
  var R = SIM.R;
  var HOOP_X = SIM.HOOP_X;
  var HOOP_R = SIM.HOOP_R;
  var ARC = SIM.ARC;
  var PLAYER_R = SIM.PLAYER_R;
  var BALL_R = SIM.BALL_R;

  var cv = document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var $ = function (s) { return document.querySelector(s); };

  var screens = { title: $('#scr-title'), end: $('#scr-end') };
  var hud = $('#hud');
  var touchUi = $('#touch');
  var hintEl = $('#hint');
  var announceEl = $('#announce');
  var input = window.ORBIT_INPUT.create();

  var wantTouch = false;
  var W = 800, H = 600, dpr = 1;
  var cam = { s: 1, ox: 0, oy: 0 };
  var tNow = 0;
  var last = 0;
  var phase = 'title';
  var announceT = 0;
  var hintT = 0;
  var match = null;
  var preview = null;
  var bubbles = [];
  var sparks = [];
  var stars = [];
  var lastResult = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }

  function currentTeams() {
    var ids = TEAMS.defaultMatch();
    return { home: TEAMS.byId(ids.homeId), away: TEAMS.byId(ids.awayId) };
  }

  function applyTeamChrome() {
    var t = currentTeams();
    document.documentElement.style.setProperty('--home', t.home.colors.hud);
    document.documentElement.style.setProperty('--away', t.away.colors.hud);
    $('#hudHome').textContent = t.home.short;
    $('#hudAway').textContent = t.away.short;
    $('#endHomeName').textContent = t.home.short;
    $('#endAwayName').textContent = t.away.short;
    $('#matchTag').textContent = t.home.name + ' vs ' + t.away.name + ' · 3 vs 3 · 2:00';
  }

  function showScreen(name) {
    screens.title.classList.toggle('on', name === 'title');
    screens.end.classList.toggle('on', name === 'end');
    hud.hidden = name !== 'play';
    hintEl.hidden = name !== 'play';
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    wantTouch = !!(coarse || ('ontouchstart' in window && window.innerWidth < 900));
    touchUi.hidden = !(name === 'play' && wantTouch);
  }

  function setHi() {
    var hi = SAVE.hi();
    var t = hi ? String(hi) : '—';
    $('#hiTitle').textContent = t;
    $('#hiHud').textContent = t;
    $('#hiEnd').textContent = t;
  }

  function setMuteUi() {
    var b = $('#muteBtn');
    var m = SFX.muted();
    b.textContent = m ? 'Sound off' : 'Sound on';
    b.setAttribute('aria-pressed', m ? 'false' : 'true');
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.floor(W * dpr);
    cv.height = Math.floor(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var padX = 18;
    var padY = wantTouch ? 132 : 70;
    var sx = (W - padX * 2) / (R * 2 + 48);
    var sy = (H - padY - 58) / (R * 2 + 28);
    cam.s = Math.max(0.42, Math.min(sx, sy, 1.35));
    cam.ox = W / 2;
    cam.oy = H / 2 - (wantTouch ? 18 : 6);
  }

  function wx(x) { return cam.ox + x * cam.s; }
  function wy(y) { return cam.oy + y * cam.s; }

  function makeStars() {
    stars = [];
    for (var i = 0; i < 70; i++) {
      stars.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + 0.3, a: Math.random() });
    }
  }

  function makeBubbles() {
    bubbles = [];
    for (var i = 0; i < 36; i++) {
      bubbles.push({
        x: (Math.random() * 2 - 1) * R * 0.85,
        y: (Math.random() * 2 - 1) * R * 0.85,
        r: 1.5 + Math.random() * 4,
        v: 8 + Math.random() * 18,
        p: Math.random() * 6.28
      });
    }
  }

  function inSphere(x, y, rad) {
    return hypot(x, y) + rad <= R - 2;
  }

  function announce(text, dur) {
    announceEl.hidden = false;
    announceEl.textContent = text;
    announceT = dur || 1.6;
  }

  function syncHud() {
    if (!match) return;
    $('#scHome').textContent = String(match.score.home);
    $('#scAway').textContent = String(match.score.away);
    var s = Math.max(0, Math.ceil(match.timeLeft));
    var m = Math.floor(s / 60);
    var r = s % 60;
    $('#clock').textContent = m + ':' + (r < 10 ? '0' : '') + r;
  }

  function burst(x, y, color) {
    for (var i = 0; i < 18; i++) {
      var a = Math.random() * 6.28;
      var s = 40 + Math.random() * 90;
      sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, color: color });
    }
  }

  function teamShort(side) {
    return match.teams[side].short;
  }

  function handleEvents(events) {
    events.forEach(function (ev) {
      if (ev.type === 'tipoff') announce('TIP OFF', 1.2);
      if (ev.type === 'play') announce('PLAY', 0.7);
      if (ev.type === 'pickup') {
        SFX.splash();
        if (ev.human) hintEl.textContent = 'You have the ball. SHOOT the gold hoop, or PASS.';
      }
      if (ev.type === 'pass') {
        SFX.pass();
        if (ev.human) hintEl.textContent = 'Pass away. Get open or crash the glass.';
      }
      if (ev.type === 'shoot') {
        SFX.shoot();
        if (ev.human) hintEl.textContent = ev.long ? 'Deep shot. Three if it drops.' : 'Shot up. Crash the glass.';
      }
      if (ev.type === 'steal') {
        SFX.steal();
        burst(ev.x, ev.y, match.teams[ev.team].colors.glow);
        if (ev.human) {
          announce('STEAL!', 0.9);
          hintEl.textContent = 'Stolen. Turn and shoot.';
        }
      }
      if (ev.type === 'bounce') SFX.bounce();
      if (ev.type === 'goal') {
        SFX.goal(ev.team === 0);
        if (ev.team === 0) announce(ev.pts === 3 ? teamShort(0) + ' FROM DEEP!' : teamShort(0) + ' SCORE!', 1.5);
        else announce(ev.pts === 3 ? teamShort(1) + ' FROM DEEP!' : teamShort(1) + ' SCORES!', 1.5);
        burst(ev.team === 0 ? HOOP_X : -HOOP_X, 0, ev.team === 0 ? '#ffd400' : match.teams[1].colors.glow);
        syncHud();
      }
      if (ev.type === 'end') finishMatch(ev.result);
    });
  }

  function startMatch() {
    SFX.unlock();
    SFX.whistle();
    match = SIM.createMatch(TEAMS.defaultMatch());
    phase = 'play';
    hintEl.textContent = 'Swim to the ball. Shoot the gold hoop.';
    hintT = 8;
    lastResult = null;
    showScreen('play');
    handleEvents(SIM.drainEvents(match));
    syncHud();
    setHi();
  }

  function finishMatch(result) {
    phase = 'end';
    lastResult = result;
    SFX.end();
    SAVE.recordMatch(result);
    $('#endHome').textContent = String(result.score.home);
    $('#endAway').textContent = String(result.score.away);
    if (result.winner === 'home') {
      $('#endTitle').textContent = result.homeName.toUpperCase() + ' WIN';
      $('#endMsg').textContent = 'The gold hoop still rings. ' + result.homeName + ' take the sphere.';
    } else if (result.winner === 'away') {
      $('#endTitle').textContent = result.awayName.toUpperCase() + ' WIN';
      $('#endMsg').textContent = 'Close one. Swim it back next match.';
    } else {
      $('#endTitle').textContent = 'DRAW';
      $('#endMsg').textContent = 'Even score. The sphere wants another round.';
    }
    setHi();
    showScreen('end');
  }

  function updateFx(dt) {
    tNow += dt;
    bubbles.forEach(function (b) {
      b.y -= b.v * dt;
      b.x += Math.sin(tNow * 1.4 + b.p) * 8 * dt;
      if (!inSphere(b.x, b.y, b.r) || b.y < -R) {
        b.x = (Math.random() * 2 - 1) * R * 0.7;
        b.y = R * 0.7;
      }
    });
    sparks = sparks.filter(function (s) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return s.life > 0;
    });
    if (announceT > 0) {
      announceT -= dt;
      if (announceT <= 0) announceEl.hidden = true;
    }
  }

  function drawArena() {
    ctx.fillStyle = '#05060d';
    ctx.fillRect(0, 0, W, H);
    stars.forEach(function (st) {
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(tNow * 0.7 + st.a * 8));
      ctx.fillStyle = '#dce9ff';
      ctx.beginPath();
      ctx.arc(st.x * W, st.y * H, st.r, 0, 6.28);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    var cx = wx(0), cy = wy(0), rr = R * cam.s;

    var glow = ctx.createRadialGradient(cx, cy, rr * 0.2, cx, cy, rr * 1.25);
    glow.addColorStop(0, 'rgba(40,90,140,.18)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, rr * 1.25, 0, 6.28);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, 6.28);
    ctx.clip();

    var water = ctx.createRadialGradient(cx - rr * 0.2, cy - rr * 0.25, rr * 0.1, cx, cy, rr);
    water.addColorStop(0, '#1b4d78');
    water.addColorStop(0.45, '#0c2c4c');
    water.addColorStop(1, '#071525');
    ctx.fillStyle = water;
    ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);

    ctx.globalAlpha = 0.16;
    for (var i = 0; i < 7; i++) {
      ctx.strokeStyle = i % 2 ? '#7af0ff' : '#c9a6ff';
      ctx.lineWidth = 10 * cam.s;
      ctx.beginPath();
      ctx.ellipse(cx, cy + Math.sin(tNow * 0.6 + i) * 8, rr * (0.25 + i * 0.1), rr * (0.12 + i * 0.05), tNow * 0.1 + i, 0, 6.28);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#b8f6ff';
    for (var r = 0; r < 5; r++) {
      ctx.save();
      ctx.translate(cx, cy - rr);
      ctx.rotate(-0.4 + r * 0.18 + Math.sin(tNow * 0.3) * 0.04);
      ctx.fillRect(-8, 0, 16, rr * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(180,240,255,.35)';
    bubbles.forEach(function (b) {
      ctx.beginPath();
      ctx.arc(wx(b.x), wy(b.y), b.r * cam.s, 0, 6.28);
      ctx.fill();
    });

    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = '#e8fbff';
    ctx.font = '900 ' + Math.floor(54 * cam.s) + 'px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('XcX', cx, cy + 8 * cam.s);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,212,0,.35)';
    ctx.setLineDash([6, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx(HOOP_X), wy(0), ARC * cam.s, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,46,99,.3)';
    ctx.beginPath();
    ctx.arc(wx(-HOOP_X), wy(0), ARC * cam.s, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(62,240,255,.85)';
    ctx.shadowColor = '#3ef0ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, 6.28);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,46,99,.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, rr + 5, 0, 6.28);
    ctx.stroke();
  }

  function drawHoop(x, color) {
    var hx = wx(x), hy = wy(0);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 5 * cam.s;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 10 * cam.s, HOOP_R * cam.s, 0, 0, 6.28);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 10 * cam.s, HOOP_R * cam.s, 0, 0, 6.28);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(p, teams) {
    var x = wx(p.x), y = wy(p.y + Math.sin(tNow * 3 + p.bob) * 1.6);
    var rad = PLAYER_R * cam.s;
    var kit = teams[p.team].colors;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.face);
    ctx.fillStyle = kit.primary;
    ctx.shadowColor = kit.glow;
    ctx.shadowBlur = p.human ? 16 : 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 1.05, rad * 0.82, 0, 0, 6.28);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = kit.secondary;
    ctx.beginPath();
    ctx.arc(-rad * 0.15, -rad * 0.55, rad * 0.42, 0, 6.28);
    ctx.arc(-rad * 0.45, -rad * 0.28, rad * 0.28, 0, 6.28);
    ctx.arc(rad * 0.12, -rad * 0.62, rad * 0.26, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(rad * 0.35, -rad * 0.08, rad * 0.16, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = '#081018';
    ctx.beginPath();
    ctx.arc(rad * 0.4, -rad * 0.08, rad * 0.08, 0, 6.28);
    ctx.fill();
    if (p.human) {
      ctx.strokeStyle = '#ffd400';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * 1.28, rad * 1.05, 0, 0, 6.28);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBall(ball) {
    if (!ball) return;
    var x = wx(ball.x), y = wy(ball.y);
    ctx.save();
    ctx.shadowColor = '#fff6a8';
    ctx.shadowBlur = 16;
    var g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, BALL_R * cam.s);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.4, '#ffe56a');
    g.addColorStop(1, '#ff9a1a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, BALL_R * cam.s, 0, 6.28);
    ctx.fill();
    ctx.restore();
  }

  function drawSparks() {
    sparks.forEach(function (s) {
      ctx.globalAlpha = clamp(s.life * 2, 0, 1);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(wx(s.x), wy(s.y), 2.4 * cam.s, 0, 6.28);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawGuide() {
    if (phase !== 'play') return;
    var hoopX = wx(HOOP_X), hoopY = wy(0);
    ctx.save();
    ctx.fillStyle = 'rgba(255,212,0,.85)';
    ctx.font = '900 ' + Math.max(11, 13 * cam.s) + 'px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOOT', hoopX + 28 * cam.s, hoopY - HOOP_R * cam.s - 8);
    ctx.restore();
  }

  function draw() {
    var state = match || preview;
    drawArena();
    if (state && state.ball) {
      drawHoop(-HOOP_X, '#3ef0ff');
      drawHoop(HOOP_X, '#ffd400');
      state.players.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (p) {
        drawPlayer(p, state.teams);
      });
      drawBall(state.ball);
      drawSparks();
      if (phase === 'play') drawGuide();
    } else {
      drawHoop(-HOOP_X, '#3ef0ff');
      drawHoop(HOOP_X, '#ffd400');
    }
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!last) last = ts;
    var dt = clamp((ts - last) / 1000, 0, 0.033);
    last = ts;
    updateFx(dt);
    if (phase === 'play' && match) {
      var snap = match.freeze > 0
        ? { seats: [window.ORBIT_INPUT.emptySeat(), window.ORBIT_INPUT.emptySeat()] }
        : input.snapshot();
      SIM.step(match, snap, dt);
      handleEvents(SIM.drainEvents(match));
      syncHud();
      if (hintT > 0) {
        hintT -= dt;
        if (hintT <= 0 && match.ball.holder !== match.players[0]) {
          hintEl.textContent = wantTouch ? 'Stick to swim. PASS and SHOOT on the right.' : 'WASD or arrows to swim. J pass. K shoot.';
        }
      }
    } else if (phase === 'title' && preview && preview.ball) {
      preview.ball.x = Math.sin(tNow * 0.7) * 40;
      preview.ball.y = Math.cos(tNow * 0.9) * 24;
    }
    draw();
  }

  function bind() {
    window.addEventListener('resize', resize);
    input.bind({
      isPlaying: function () { return phase === 'play'; },
      passBtn: $('#passBtn'),
      shootBtn: $('#shootBtn'),
      stick: $('#stick'),
      knob: $('#knob')
    });
    $('#playBtn').addEventListener('click', startMatch);
    $('#againBtn').addEventListener('click', startMatch);
    $('#muteBtn').addEventListener('click', function () {
      SFX.unlock();
      SFX.setMuted(!SFX.muted());
      setMuteUi();
      SFX.ui();
    });
  }

  applyTeamChrome();
  makeStars();
  makeBubbles();
  preview = SIM.createMatch(TEAMS.defaultMatch());
  preview.phase = 'title';
  setHi();
  setMuteUi();
  showScreen('title');
  resize();
  bind();
  requestAnimationFrame(loop);
})();
