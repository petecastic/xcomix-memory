/* ORBIT 3D view. three.js from a pinned CDN module. Simulation stays in sim3d.js. */
import * as THREE from 'three';

(function () {
  'use strict';

  var SFX = window.ORBIT_SFX;
  var SIM = window.ORBIT_SIM3D;
  var SAVE = window.ORBIT_SAVE;
  var TEAMS = window.ORBIT_TEAMS;
  var $ = function (s) { return document.querySelector(s); };

  var SUITS = {
    home: ['#2f7bff', '#ff3b4a', '#3dff8a'],
    away: ['#ff4d7a', '#ff9a3c', '#c77dff']
  };

  var screens = { title: $('#scr-title'), end: $('#scr-end') };
  var hud = $('#hud');
  var touchUi = $('#touch');
  var hintEl = $('#hint');
  var announceEl = $('#announce');
  var canvas = $('#cv');
  var input = window.ORBIT_INPUT3D.create();

  var wantTouch = false;
  var phase = 'title';
  var match = null;
  var preview = null;
  var announceT = 0;
  var last = 0;
  var hi3d = 0;

  var renderer, scene, camera;
  var sphere, inner, ballMesh, hoopMeshes = [], playerMeshes = [], bubbles;
  var xcx;
  var camPos = new THREE.Vector3(0, 4, 18);
  var camLook = new THREE.Vector3();

  function currentTeams() {
    var ids = TEAMS.defaultMatch();
    return { home: TEAMS.byId(ids.homeId), away: TEAMS.byId(ids.awayId) };
  }

  function loadHi() {
    hi3d = 0;
    SAVE.results().forEach(function (r) {
      if (r && r.mode === '3d' && r.homeId === 'barnacles' && r.score && r.score.home > hi3d) hi3d = r.score.home;
    });
  }

  function setHi() {
    var t = hi3d ? String(hi3d) : '—';
    $('#hiTitle').textContent = t;
    $('#hiHud').textContent = t;
    $('#hiEnd').textContent = t;
  }

  function showScreen(name) {
    screens.title.classList.toggle('on', name === 'title');
    screens.end.classList.toggle('on', name === 'end');
    hud.hidden = name !== 'play';
    hintEl.hidden = name !== 'play';
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    wantTouch = !!(coarse || ('ontouchstart' in window && window.innerWidth < 900));
    input.setTouch(wantTouch);
    touchUi.hidden = !(name === 'play' && wantTouch);
  }

  function setMuteUi() {
    var b = $('#muteBtn');
    var m = SFX.muted();
    b.textContent = m ? 'Sound off' : 'Sound on';
    b.setAttribute('aria-pressed', m ? 'false' : 'true');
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

  function makeLabel() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(232,251,255,0.55)';
    g.font = '900 72px Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('XcX', 128, 68);
    var tex = new THREE.CanvasTexture(c);
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.28 });
    var spr = new THREE.Sprite(mat);
    spr.scale.set(6.4, 3.2, 1);
    spr.position.set(0, -SIM.R - 1.6, SIM.R + 3.4);
    return spr;
  }

  function makePlayer(suit, human) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.55, 3, 8),
      new THREE.MeshLambertMaterial({ color: suit, emissive: suit, emissiveIntensity: human ? 0.28 : 0.12 })
    );
    var head = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 8, 8),
      new THREE.MeshLambertMaterial({ color: '#f2d2b0' })
    );
    head.position.y = 0.62;
    g.add(body); g.add(head);
    if (human) {
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.035, 6, 16),
        new THREE.MeshBasicMaterial({ color: '#ffd400' })
      );
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
    return g;
  }

  function buildScene() {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x05060d, 1);
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x05060d, 28, 70);
    camera = new THREE.PerspectiveCamera(62, 1, 0.1, 120);

    scene.add(new THREE.HemisphereLight(0x9ad8ff, 0x120814, 0.85));
    var key = new THREE.DirectionalLight(0xffffff, 0.7);
    key.position.set(8, 14, 6);
    scene.add(key);
    var core = new THREE.PointLight(0x66e7ff, 1.4, 28);
    scene.add(core);

    var water = new THREE.Mesh(
      new THREE.CircleGeometry(48, 24),
      new THREE.MeshLambertMaterial({ color: '#071422' })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -SIM.R - 3.2;
    scene.add(water);

    var bay = new THREE.Mesh(
      new THREE.RingGeometry(SIM.R + 2.2, SIM.R + 5.4, 28),
      new THREE.MeshBasicMaterial({ color: '#12324a', side: THREE.DoubleSide })
    );
    bay.rotation.x = -Math.PI / 2;
    bay.position.y = -SIM.R - 3.1;
    scene.add(bay);

    sphere = new THREE.Mesh(
      new THREE.SphereGeometry(SIM.R, 28, 20),
      new THREE.MeshLambertMaterial({ color: '#1b8fbe', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
    );
    scene.add(sphere);
    var rim = new THREE.Mesh(
      new THREE.SphereGeometry(SIM.R + 0.05, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#3ef0ff', wireframe: true, transparent: true, opacity: 0.07 })
    );
    scene.add(rim);

    inner = new THREE.Mesh(
      new THREE.SphereGeometry(SIM.INNER, 20, 14),
      new THREE.MeshBasicMaterial({ color: '#ffd400', wireframe: true, transparent: true, opacity: 0.16 })
    );
    scene.add(inner);

    ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(SIM.BALL_R * 1.25, 10, 10),
      new THREE.MeshLambertMaterial({ color: '#ffe56a', emissive: '#ffb020', emissiveIntensity: 0.85 })
    );
    scene.add(ballMesh);

    preview = SIM.createMatch(TEAMS.defaultMatch());
    preview.phase = 'title';
    preview.hoops.forEach(function (h) {
      var mesh = new THREE.Mesh(
        new THREE.TorusGeometry(SIM.HOOP_R, 0.055, 8, 22),
        new THREE.MeshBasicMaterial({ color: h.color })
      );
      hoopMeshes.push(mesh);
      scene.add(mesh);
    });
    preview.players.forEach(function (p) {
      var mesh = makePlayer(SUITS[p.team === 0 ? 'home' : 'away'][p.i], p.human);
      playerMeshes.push(mesh);
      scene.add(mesh);
    });

    var bgeo = new THREE.BufferGeometry();
    var pos = [];
    for (var i = 0; i < 48; i++) {
      pos.push((Math.random() * 2 - 1) * 12, (Math.random() * 2 - 1) * 12, (Math.random() * 2 - 1) * 12);
    }
    bgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bubbles = new THREE.Points(bgeo, new THREE.PointsMaterial({ color: '#b8f6ff', size: 0.12, transparent: true, opacity: 0.55 }));
    scene.add(bubbles);

    xcx = makeLabel();
    scene.add(xcx);
    resize();
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function syncMeshes(state) {
    if (!state) return;
    ballMesh.position.set(state.ball.x, state.ball.y, state.ball.z);
    state.players.forEach(function (p, i) {
      var m = playerMeshes[i];
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = p.yaw;
    });
    state.hoops.forEach(function (h, i) {
      var m = hoopMeshes[i];
      m.position.set(h.cx, h.cy, h.cz);
      m.lookAt(h.cx + h.nx, h.cy + h.ny, h.cz + h.nz);
      m.rotateZ(h.spin);
      m.visible = camera.position.distanceTo(m.position) > 5.4;
    });
  }

  function updateCamera(state, look, dt) {
    if (phase === 'play' && state && state.players[0]) {
      var p = state.players[0];
      var back = 11.2;
      var desired = new THREE.Vector3(
        p.x - Math.sin(look.yaw) * back,
        p.y + 3.3 - Math.sin(look.pitch) * 2.2,
        p.z - Math.cos(look.yaw) * back
      );
      var maxCam = SIM.R - 1.1;
      var cd = desired.length();
      if (cd > maxCam) desired.multiplyScalar(maxCam / cd);
      camPos.lerp(desired, 1 - Math.pow(0.0008, dt));
      var cp = camPos.length();
      if (cp > maxCam) camPos.multiplyScalar(maxCam / cp);
      camLook.set(
        p.x + Math.sin(look.yaw) * 7,
        p.y + 0.4 + Math.sin(look.pitch) * 4,
        p.z + Math.cos(look.yaw) * 7
      );
    } else {
      var t = performance.now() * 0.00015;
      camPos.set(Math.sin(t) * 26, 7, Math.cos(t) * 26);
      camLook.set(0, 0, 0);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  function handleEvents(events) {
    var teams = currentTeams();
    events.forEach(function (ev) {
      if (ev.type === 'tipoff') announce('TIP OFF', 1.2);
      if (ev.type === 'play') announce('PLAY', 0.7);
      if (ev.type === 'pickup') {
        SFX.splash();
        if (ev.human) hintEl.textContent = 'You have the ball. SHOOT a glowing hoop, or PASS.';
      }
      if (ev.type === 'pass') {
        SFX.pass();
        if (ev.human) hintEl.textContent = 'Pass away. Swim to an open hoop.';
      }
      if (ev.type === 'shoot') {
        SFX.shoot();
        if (ev.human) hintEl.textContent = ev.long ? 'Deep shot. Three if it drops.' : 'Shot up. Crash a ring.';
      }
      if (ev.type === 'steal') {
        SFX.steal();
        if (ev.human) {
          announce('STEAL!', 0.9);
          hintEl.textContent = 'Stolen. Turn and shoot.';
        }
      }
      if (ev.type === 'bounce') SFX.bounce();
      if (ev.type === 'goal') {
        SFX.goal(ev.team === 0);
        var name = ev.team === 0 ? teams.home.short : teams.away.short;
        announce(ev.pts === 3 ? name + ' FROM DEEP!' : name + (ev.team === 0 ? ' SCORE!' : ' SCORES!'), 1.5);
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
    camPos.set(match.players[0].x, match.players[0].y + 3.3, match.players[0].z - 11.2);
    hintEl.textContent = 'Swim to the ball. Shoot any glowing hoop.';
    showScreen('play');
    handleEvents(SIM.drainEvents(match));
    syncHud();
    setHi();
  }

  function finishMatch(result) {
    phase = 'end';
    SFX.end();
    SAVE.recordMatch(result);
    loadHi();
    $('#endHome').textContent = String(result.score.home);
    $('#endAway').textContent = String(result.score.away);
    if (result.winner === 'home') {
      $('#endTitle').textContent = result.homeName.toUpperCase() + ' WIN';
      $('#endMsg').textContent = 'The rings still glow. ' + result.homeName + ' take Barnacle Bay.';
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

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!last) last = ts;
    var dt = Math.min(0.033, (ts - last) / 1000);
    last = ts;
    if (announceT > 0) {
      announceT -= dt;
      if (announceT <= 0) announceEl.hidden = true;
    }
    var look = input.look;
    if (phase === 'play' && match) {
      var snap = match.freeze > 0
        ? { seats: [window.ORBIT_INPUT3D.emptySeat(), window.ORBIT_INPUT3D.emptySeat()], look: { yaw: look.yaw, pitch: look.pitch } }
        : input.snapshot(look.yaw);
      SIM.step(match, snap, dt);
      handleEvents(SIM.drainEvents(match));
      syncHud();
      syncMeshes(match);
    } else {
      var idle = match || preview;
      if (idle) {
        idle.time = (idle.time || 0) + dt;
        SIM.placeHoops(idle, idle.time);
        idle.ball.x = Math.sin(idle.time * 0.7) * 1.4;
        idle.ball.y = Math.cos(idle.time * 0.9) * 0.8;
        idle.ball.z = Math.cos(idle.time * 0.5) * 1.2;
        syncMeshes(idle);
      }
    }
    if (bubbles) bubbles.rotation.y += dt * 0.08;
    updateCamera(phase === 'play' ? match : (match || preview), look, dt);
    renderer.render(scene, camera);
  }

  function boot() {
    if (!window.WebGLRenderingContext) {
      $('#loadMsg').hidden = false;
      $('#loadMsg').textContent = 'This browser cannot open the 3D sphere.';
      return;
    }
    try { buildScene(); }
    catch (e) {
      $('#loadMsg').hidden = false;
      $('#loadMsg').textContent = 'The 3D arena could not start on this device.';
      return;
    }
    var teams = currentTeams();
    $('#matchTag').textContent = teams.home.name + ' vs ' + teams.away.name + ' · 3 vs 3 · 2:00';
    loadHi();
    setHi();
    setMuteUi();
    showScreen('title');
    input.bind({
      isPlaying: function () { return phase === 'play'; },
      canvas: canvas,
      passBtn: $('#passBtn'),
      shootBtn: $('#shootBtn'),
      upBtn: $('#upBtn'),
      downBtn: $('#downBtn'),
      stick: $('#stick'),
      knob: $('#knob'),
      wantTouch: wantTouch
    });
    $('#playBtn').addEventListener('click', startMatch);
    $('#againBtn').addEventListener('click', startMatch);
    $('#muteBtn').addEventListener('click', function () {
      SFX.unlock();
      SFX.setMuted(!SFX.muted());
      setMuteUi();
      SFX.ui();
    });
    window.addEventListener('resize', resize);
    requestAnimationFrame(loop);
  }

  boot();
})();
