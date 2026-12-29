/* Pole 13: Night Splice — Chapter 1 climb + fiber splice. Vanilla JS, no deps. */
(function () {
  'use strict';

  var CHAPTERS = window.POLE13_CHAPTERS || [];
  var SFX = window.POLE13_SFX;
  var STORE = 'pole13.v1';
  var W = 480, H = 640;
  var LANES = [214, 240, 266];

  var $ = function (s) { return document.querySelector(s); };
  var screens = {
    title: $('#scr-title'),
    help: $('#scr-help'),
    climb: $('#scr-climb'),
    splice: $('#scr-splice'),
    win: $('#scr-win'),
    lose: $('#scr-lose')
  };

  var titleCv = $('#titleCv'), titleCtx = titleCv.getContext('2d');
  var cv = $('#cv'), ctx = cv.getContext('2d');

  var store = loadStore();
  var chapter = CHAPTERS[0];
  var st = null;
  var raf = 0;
  var last = 0;
  var keys = {};
  var holdClimb = false;
  var titleT = 0;
  var rainTitle = [];

  function loadStore() {
    try { return Object.assign({ hi: 0, cleared: {} }, JSON.parse(localStorage.getItem(STORE) || '{}')); }
    catch (e) { return { hi: 0, cleared: {} }; }
  }
  function saveStore() {
    try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {}
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hearts(n) { return '♥♥♥'.slice(0, n) + '♡♡♡'.slice(0, 3 - n); }

  function show(name) {
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle('on', k === name);
    });
  }

  function setMuteUi() {
    var b = $('#muteBtn');
    var m = SFX.muted();
    b.textContent = m ? 'Sound off' : 'Sound on';
    b.setAttribute('aria-pressed', m ? 'false' : 'true');
  }

  function articleUrl(ch) {
    return (ch && ch.articleUrl) || window.CHAPTER_1_ARTICLE_URL || 'https://x.com/Xcomixworld';
  }

  function bindArticleLinks() {
    var url = articleUrl(chapter);
    $('#readBtn').href = url;
    $('#readWin').href = url;
  }

  function renderChapters() {
    var strip = $('#chapterStrip');
    strip.innerHTML = '';
    CHAPTERS.forEach(function (ch) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ch' + (ch.unlocked ? '' : ' lock') + (chapter && chapter.id === ch.id ? ' on' : '');
      btn.setAttribute('role', 'listitem');
      btn.innerHTML = '<small>CHAPTER ' + ch.id + '</small><b>' + (ch.unlocked ? ch.title : 'Coming Soon') + '</b><small>' +
        (ch.unlocked ? (store.cleared[ch.id] ? 'Cleared' : 'Play now') : 'Locked') + '</small>';
      btn.addEventListener('click', function () {
        SFX.ui();
        if (!ch.unlocked) {
          $('#chapterNote').textContent = 'Chapter ' + ch.id + ' unlocks when the next book chapter drops.';
          return;
        }
        $('#chapterNote').textContent = ch.blurb;
        chapter = ch;
        bindArticleLinks();
        renderChapters();
        $('.tag').textContent = 'Chapter ' + ch.id + ' · ' + ch.title;
      });
      strip.appendChild(btn);
    });
  }

  function hiText() { return store.hi ? String(store.hi) : '—'; }

  /* ---------- drawing helpers ---------- */
  function sky(c, t, w, h) {
    var g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#090814');
    g.addColorStop(0.55, '#16101c');
    g.addColorStop(0.82, '#3a1420');
    g.addColorStop(1, '#1a0c10');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,80,60,' + (0.08 + Math.sin(t * 0.7) * 0.03) + ')';
    c.fillRect(0, h * 0.72, w, h * 0.28);
  }

  function drawRain(c, drops, w, h, wind) {
    c.strokeStyle = 'rgba(190,210,230,.35)';
    c.lineWidth = 1;
    c.beginPath();
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      c.moveTo(d.x, d.y);
      c.lineTo(d.x + wind * 6, d.y + d.len);
    }
    c.stroke();
  }

  function stepRain(drops, dt, w, h, wind) {
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      d.y += d.spd * dt;
      d.x += wind * 40 * dt;
      if (d.y > h) { d.y = -10; d.x = Math.random() * w; }
      if (d.x < -10) d.x = w + 10;
      if (d.x > w + 10) d.x = -10;
    }
  }

  function makeRain(n, w, h) {
    w = w || W; h = h || H;
    var a = [];
    for (var i = 0; i < n; i++) a.push({ x: Math.random() * w, y: Math.random() * h, len: 8 + Math.random() * 12, spd: 280 + Math.random() * 220 });
    return a;
  }

  function street(c, w, h, t) {
    c.fillStyle = '#0b0a10';
    c.fillRect(0, h - 78, w, 78);
    c.fillStyle = 'rgba(255,179,71,.12)';
    c.beginPath();
    c.ellipse(78, h - 70, 90, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2a241c';
    c.fillRect(70, h - 150, 6, 78);
    c.fillStyle = '#ffb347';
    c.beginPath();
    c.arc(73, h - 154, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,179,71,' + (0.18 + Math.sin(t * 3) * 0.04) + ')';
    c.beginPath();
    c.moveTo(73, h - 154);
    c.lineTo(20, h - 70);
    c.lineTo(140, h - 70);
    c.fill();
    c.fillStyle = '#141018';
    c.fillRect(0, h - 42, w, 42);
    c.strokeStyle = 'rgba(255,179,71,.18)';
    c.beginPath();
    c.moveTo(0, h - 42);
    c.lineTo(w, h - 42);
    c.stroke();
  }

  function pole(c, x, top, bot, climb) {
    c.fillStyle = '#3a2a1c';
    c.fillRect(x - 9, top, 18, bot - top);
    c.fillStyle = '#2a1d14';
    c.fillRect(x - 9, top, 5, bot - top);
    c.fillStyle = '#4a3828';
    var rungOff = ((climb || 0) * 320) % 28;
    for (var y = top + 18 + rungOff; y < bot; y += 28) c.fillRect(x - 11, y, 22, 3);
    c.fillStyle = '#3d3126';
    c.fillRect(x - 78, top + 36, 156, 8);
    c.fillRect(x - 62, top + 78, 124, 7);
    c.strokeStyle = '#3ef0ff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 78, top + 40);
    c.quadraticCurveTo(x - 140, top + 70, x - 200, top + 48);
    c.stroke();
    c.strokeStyle = '#ff2a4a';
    c.beginPath();
    c.moveTo(x + 78, top + 40);
    c.quadraticCurveTo(x + 150, top + 78, x + 210, top + 52);
    c.stroke();
    c.fillStyle = '#2b2620';
    c.fillRect(x + 16, top + 96, 34, 42);
    c.strokeStyle = '#6a5a48';
    c.strokeRect(x + 16, top + 96, 34, 42);
    c.fillStyle = 'rgba(255,179,71,.55)';
    c.font = '900 11px Impact, sans-serif';
    c.fillText('XcX', x + 21, top + 122);
  }

  function cole(c, x, y, flash, step) {
    c.save();
    c.translate(x, y);
    if (flash) c.globalAlpha = 0.45 + Math.sin(performance.now() / 40) * 0.3;
    var kick = step ? Math.sin(step * 16) * 4 : 0;
    c.fillStyle = '#1a120c';
    c.fillRect(-10, 18 + kick, 8, 22);
    c.fillRect(3, 18 - kick, 8, 22);
    c.fillStyle = '#c8a070';
    c.fillRect(-8, -6, 16, 14);
    c.fillStyle = '#d8c24a';
    c.beginPath();
    c.arc(0, -10, 11, Math.PI, 0);
    c.fill();
    c.fillRect(-13, -10, 26, 4);
    c.fillStyle = '#2a3340';
    c.fillRect(-12, 8, 24, 18);
    c.fillStyle = '#d6ff3a';
    c.fillRect(-12, 10, 24, 8);
    c.fillStyle = '#111';
    c.fillRect(-5, -2, 3, 3);
    c.fillRect(3, -2, 3, 3);
    c.restore();
  }

  function bolt(c, x, y, life) {
    c.save();
    c.globalAlpha = clamp(life * 3, 0, 1);
    c.strokeStyle = '#fff6c8';
    c.lineWidth = 3;
    c.shadowColor = '#ffb347';
    c.shadowBlur = 16;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x - 10, y * 0.35);
    c.lineTo(x + 8, y * 0.55);
    c.lineTo(x - 4, y);
    c.stroke();
    c.restore();
  }

  /* ---------- title canvas ---------- */
  function drawTitle(t) {
    sky(titleCtx, t, 480, 220);
    street(titleCtx, 480, 220, t);
    pole(titleCtx, 240, 18, 168);
    cole(titleCtx, 240, 128, false);
    drawRain(titleCtx, rainTitle, 480, 220, 0.4);
  }

  /* ---------- climb ---------- */
  function startChapter() {
    if (!chapter || !chapter.unlocked || !chapter.level) return;
    var lv = chapter.level;
    st = {
      phase: 'climb',
      t: 0,
      lane: 1,
      height: 0,
      hitsLeft: lv.hits,
      inv: 0,
      score: 0,
      hold: false,
      rain: makeRain(90),
      bolts: [],
      winds: [],
      sparks: [],
      nextBolt: 0.8,
      nextWind: 2.2,
      cam: 0,
      shake: 0,
      flash: 0
    };
    holdClimb = false;
    $('#hHi').textContent = hiText();
    $('#climbMsg').textContent = 'Storm on the line. Keep moving.';
    show('climb');
    SFX.rainOn();
    hudClimb();
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function hudClimb() {
    $('#hHits').textContent = hearts(st.hitsLeft);
    $('#hHeight').textContent = Math.floor(st.height * 100) + '%';
    $('#hScore').textContent = st.score;
  }

  function stepLane(dir) {
    if (!st || st.phase !== 'climb') return;
    st.lane = clamp(st.lane + dir, 0, 2);
    SFX.climb();
  }

  function spawnBolt() {
    var lane = Math.floor(Math.random() * 3);
    st.bolts.push({ lane: lane, warn: 0.72, strike: 0, hit: false });
  }

  function spawnWind() {
    var dir = Math.random() < 0.5 ? -1 : 1;
    st.winds.push({ dir: dir, warn: 0.85, push: 0, done: false });
    SFX.wind();
  }

  function hurt(msg) {
    if (st.inv > 0) return;
    st.hitsLeft--;
    st.inv = 1.05;
    st.shake = 0.28;
    st.flash = 0.18;
    SFX.hit();
    $('#climbMsg').textContent = msg;
    hudClimb();
    if (st.hitsLeft <= 0) lose('pole');
  }

  function updateClimb(dt) {
    var lv = chapter.level;
    st.t += dt;
    st.inv = Math.max(0, st.inv - dt);
    st.shake = Math.max(0, st.shake - dt);
    st.flash = Math.max(0, st.flash - dt);
    var climbing = st.hold || holdClimb || keys.ArrowUp || keys.w || keys.W || keys[' '];
    st.climbing = climbing;
    var spd = (climbing ? 0.092 : 0.048);
    st.height = clamp(st.height + spd * dt * (22 / lv.climbSeconds), 0, 1);
    st.score = Math.floor(st.height * 400 + st.t * 4);
    st.cam = st.height;

    st.nextBolt -= dt;
    st.nextWind -= dt;
    if (st.nextBolt <= 0) { spawnBolt(); st.nextBolt = lv.lightningEvery * (0.75 + Math.random() * 0.5) * (1 - st.height * 0.25); }
    if (st.nextWind <= 0) { spawnWind(); st.nextWind = lv.windEvery * (0.8 + Math.random() * 0.5); }

    st.bolts.forEach(function (b) {
      if (b.warn > 0) b.warn -= dt;
      else if (b.strike <= 0 && !b.hit) {
        b.strike = 0.22;
        b.hit = true;
        SFX.spark();
        if (b.lane === st.lane) hurt('Lightning kissed the line. Move!');
      } else b.strike -= dt;
    });
    st.bolts = st.bolts.filter(function (b) { return b.warn > 0 || b.strike > 0; });

    st.winds.forEach(function (w) {
      if (w.warn > 0) w.warn -= dt;
      else if (!w.done) {
        w.done = true;
        w.push = 0.3;
        var next = st.lane + w.dir;
        if (next < 0 || next > 2) hurt('A gust slammed you into the hardware.');
        else {
          st.lane = next;
          $('#climbMsg').textContent = w.dir < 0 ? 'Wind shoved you left.' : 'Wind shoved you right.';
        }
      } else w.push -= dt;
    });
    st.winds = st.winds.filter(function (w) { return w.warn > 0 || w.push > 0; });

    stepRain(st.rain, dt, W, H, 0.55);
    hudClimb();
    if (st.height >= 1) beginSplice();
  }

  function drawClimb() {
    var t = st.t;
    ctx.save();
    if (st.shake) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    sky(ctx, t, W, H);
    street(ctx, W, H, t);
    var poleTop = 28;
    var poleBot = H - 70;
    pole(ctx, 240, poleTop, poleBot, st.height);
    var coleStart = poleBot - 52;
    var coleEnd = poleTop + 128;
    var coleY = coleStart + (coleEnd - coleStart) * st.height;
    cole(ctx, LANES[st.lane], coleY, st.inv > 0, st.climbing ? st.t : 0);

    st.bolts.forEach(function (b) {
      var x = LANES[b.lane];
      if (b.warn > 0) {
        ctx.fillStyle = 'rgba(255,179,71,' + (0.18 + Math.sin(st.t * 18) * 0.12) + ')';
        ctx.fillRect(x - 18, 40, 36, H - 140);
      }
      if (b.strike > 0) bolt(ctx, x, coleY, b.strike);
    });
    st.winds.forEach(function (w) {
      if (w.warn > 0) {
        ctx.fillStyle = 'rgba(62,240,255,.85)';
        ctx.font = '900 22px Impact, sans-serif';
        ctx.fillText(w.dir < 0 ? 'WIND ◀' : 'WIND ▶', w.dir < 0 ? 24 : 340, 70);
      }
    });
    drawRain(ctx, st.rain, W, H, 0.55);
    if (st.flash) {
      ctx.fillStyle = 'rgba(255,240,200,' + st.flash + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /* ---------- splice ---------- */
  var splice = null;
  var PAIR_STYLE = [
    { cls: 'cyan', label: 'CYAN A' },
    { cls: 'crimson', label: 'CRIMSON A' },
    { cls: 'cyan band', label: 'CYAN B' },
    { cls: 'crimson band', label: 'CRIMSON B' }
  ];

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function beginSplice() {
    holdClimb = false;
    st.hold = false;
    st.phase = 'splice';
    var n = chapter.level.pairs;
    var ids = [];
    for (var i = 0; i < n; i++) ids.push(i);
    splice = {
      left: shuffle(ids),
      right: shuffle(ids),
      done: {},
      sel: null,
      selSide: null,
      leftTime: chapter.level.spliceSeconds,
      total: chapter.level.spliceSeconds,
      locked: 0,
      showingHeadline: false
    };
    show('splice');
    renderSplice();
    $('#sMsg').textContent = 'Tap a fiber, then its match. Beat the blackout.';
  }

  function renderSplice() {
    var left = $('#sLeft'), right = $('#sRight');
    left.innerHTML = '';
    right.innerHTML = '';
    splice.left.forEach(function (id, idx) { left.appendChild(fiberBtn(id, 'L', idx)); });
    splice.right.forEach(function (id, idx) { right.appendChild(fiberBtn(id, 'R', idx)); });
    $('#sPairs').textContent = splice.locked + '/' + chapter.level.pairs;
    $('#sScore').textContent = st.score;
    $('#sTime').textContent = Math.ceil(splice.leftTime);
    $('#sBar').style.width = (splice.leftTime / splice.total * 100) + '%';
  }

  function fiberBtn(id, side, idx) {
    var style = PAIR_STYLE[id] || PAIR_STYLE[0];
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'fiber ' + style.cls + (splice.done[id] ? ' ok' : '');
    if (splice.sel === id && splice.selSide === side) b.classList.add('sel');
    b.innerHTML = '<i></i><span>' + style.label + '</span>';
    b.disabled = !!splice.done[id];
    b.addEventListener('click', function () { pickFiber(id, side, b); });
    b.dataset.side = side;
    b.dataset.idx = String(idx);
    return b;
  }

  function pickFiber(id, side, el) {
    if (!splice || splice.showingHeadline || splice.done[id]) return;
    SFX.ui();
    if (splice.sel == null) {
      splice.sel = id;
      splice.selSide = side;
      renderSplice();
      return;
    }
    if (splice.selSide === side) {
      splice.sel = id;
      renderSplice();
      return;
    }
    if (splice.sel === id) {
      splice.done[id] = true;
      splice.locked++;
      splice.sel = null;
      splice.selSide = null;
      st.score += 250 + Math.floor(splice.leftTime * 8);
      SFX.chime();
      renderSplice();
      flashHeadline(chapter.headlines[(splice.locked - 1) % chapter.headlines.length], function () {
        if (splice.locked >= chapter.level.pairs) win();
      });
    } else {
      SFX.spark();
      splice.leftTime = Math.max(0, splice.leftTime - 2);
      splice.sel = null;
      splice.selSide = null;
      if (el) {
        el.classList.add('bad');
        setTimeout(function () { el.classList.remove('bad'); }, 280);
      }
      $('#sMsg').textContent = 'Wrong pair. The live fiber snapped back.';
      renderSplice();
      if (splice.leftTime <= 0) lose('blackout');
    }
  }

  function flashHeadline(text, done) {
    splice.showingHeadline = true;
    $('#headlineText').textContent = text;
    $('#headline').hidden = false;
    setTimeout(function () {
      $('#headline').hidden = true;
      if (splice) splice.showingHeadline = false;
      if (done) done();
    }, 1450);
  }

  function updateSplice(dt) {
    if (!splice || splice.showingHeadline) return;
    splice.leftTime -= dt;
    $('#sTime').textContent = Math.ceil(Math.max(0, splice.leftTime));
    $('#sBar').style.width = (Math.max(0, splice.leftTime) / splice.total * 100) + '%';
    if (splice.leftTime <= 0) lose('blackout');
  }

  function win() {
    st.phase = 'win';
    st.score += 500 + st.hitsLeft * 120;
    var rec = st.score > store.hi;
    if (rec) store.hi = st.score;
    store.cleared[chapter.id] = true;
    saveStore();
    $('#wScore').textContent = st.score;
    $('#wBest').textContent = rec ? 'New hi-score' : ('Hi-score ' + store.hi);
    $('#wClue').textContent = chapter.clue;
    $('#hiTitle').textContent = hiText();
    SFX.win();
    SFX.rainOff();
    show('win');
    renderChapters();
  }

  function lose(kind) {
    if (!st || st.phase === 'lose' || st.phase === 'win') return;
    st.phase = 'lose';
    if (st.score > store.hi) { store.hi = st.score; saveStore(); }
    $('#lScore').textContent = st.score;
    $('#hiTitle').textContent = hiText();
    if (kind === 'blackout') {
      $('#loseTitle').textContent = 'BLACKOUT';
      $('#loseMsg').textContent = 'The timer ran out. Millbrook went dark.';
    } else {
      $('#loseTitle').textContent = 'SLIPPED THE POLE';
      $('#loseMsg').textContent = 'The storm took the climb. Millbrook is still waiting.';
    }
    SFX.lose();
    SFX.rainOff();
    show('lose');
  }

  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (st && st.phase === 'climb') {
      updateClimb(dt);
      if (st.phase === 'climb') drawClimb();
    } else if (st && st.phase === 'splice') {
      updateSplice(dt);
    }
    if (st && (st.phase === 'climb' || st.phase === 'splice')) raf = requestAnimationFrame(loop);
  }

  function titleLoop(now) {
    titleT = now / 1000;
    stepRain(rainTitle, 0.016, 480, 220, 0.4);
    drawTitle(titleT);
    if (screens.title.classList.contains('on')) requestAnimationFrame(titleLoop);
  }

  /* ---------- input ---------- */
  document.addEventListener('keydown', function (e) {
    keys[e.key] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
    if (!st) return;
    if (st.phase === 'climb') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stepLane(-1);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stepLane(1);
    }
    if (st.phase === 'splice' && splice && !splice.showingHeadline) {
      var mapL = { '1': 0, '2': 1, '3': 2, '4': 3 };
      var mapR = { q: 0, w: 1, e: 2, r: 3, Q: 0, W: 1, E: 2, R: 3 };
      if (e.key in mapL) {
        var idL = splice.left[mapL[e.key]];
        if (idL != null) pickFiber(idL, 'L');
      }
      if (e.key in mapR) {
        var idR = splice.right[mapR[e.key]];
        if (idR != null) pickFiber(idR, 'R');
      }
    }
  });
  document.addEventListener('keyup', function (e) { keys[e.key] = false; });

  function holdOn(e) {
    e.preventDefault();
    holdClimb = true;
    if (st) st.hold = true;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function holdOff() { holdClimb = false; if (st) st.hold = false; }
  function blockCallout(e) { e.preventDefault(); }
  var holdBtn = $('#holdBtn');
  holdBtn.addEventListener('pointerdown', holdOn);
  holdBtn.addEventListener('pointerup', holdOff);
  holdBtn.addEventListener('pointercancel', holdOff);
  holdBtn.addEventListener('lostpointercapture', holdOff);
  holdBtn.addEventListener('contextmenu', blockCallout);
  $('#leftBtn').addEventListener('click', function () { stepLane(-1); });
  $('#rightBtn').addEventListener('click', function () { stepLane(1); });
  $('#leftBtn').addEventListener('contextmenu', blockCallout);
  $('#rightBtn').addEventListener('contextmenu', blockCallout);

  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (!st || st.phase !== 'climb') return;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width * W;
    if (x < W * 0.38) stepLane(-1);
    else if (x > W * 0.62) stepLane(1);
    else { holdClimb = true; st.hold = true; }
  });
  cv.addEventListener('pointerup', holdOff);
  cv.addEventListener('pointercancel', holdOff);
  cv.addEventListener('lostpointercapture', holdOff);
  cv.addEventListener('contextmenu', blockCallout);
  window.addEventListener('pointerup', holdOff);
  window.addEventListener('pointercancel', holdOff);

  $('#startBtn').addEventListener('click', function () { SFX.ui(); startChapter(); });
  $('#helpBtn').addEventListener('click', function () { SFX.ui(); show('help'); });
  $('#againBtn').addEventListener('click', function () { SFX.ui(); startChapter(); });
  $('#retryBtn').addEventListener('click', function () { SFX.ui(); startChapter(); });
  $('#muteBtn').addEventListener('click', function () { SFX.setMuted(!SFX.muted()); setMuteUi(); });
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () {
      SFX.ui();
      show(b.getAttribute('data-go'));
      if (b.getAttribute('data-go') === 'title') requestAnimationFrame(titleLoop);
    });
  });

  /* debug hooks for verification */
  window.POLE13 = {
    start: startChapter,
    skipClimb: function () { if (st && st.phase === 'climb') { st.height = 1; beginSplice(); } },
    solveSplice: function () {
      if (!splice) return;
      chapter.level.pairs;
      var ids = splice.left.slice();
      ids.forEach(function (id) {
        if (!splice.done[id]) {
          pickFiber(id, 'L');
          pickFiber(id, 'R');
        }
      });
    },
    state: function () { return { st: st, splice: splice, chapter: chapter, hi: store.hi }; }
  };

  /* boot */
  rainTitle = makeRain(40, 480, 220);
  $('#hiTitle').textContent = hiText();
  bindArticleLinks();
  renderChapters();
  setMuteUi();
  requestAnimationFrame(titleLoop);
})();
