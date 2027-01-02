/* ORBIT 3D local input: swim axes, look, pass, shoot. */
(function (root) {
  'use strict';

  function emptySeat() {
    return { mx: 0, my: 0, mz: 0, pass: false, shoot: false, look: null };
  }

  function create() {
    var keys = {};
    var stick = { x: 0, y: 0, on: false, id: null };
    var look = { yaw: 0, pitch: 0 };
    var passTap = false;
    var shootTap = false;
    var upHold = false;
    var downHold = false;
    var lookDrag = null;
    var tiltY = 0;
    var wantTouch = false;

    function hypot(x, y) { return Math.sqrt(x * x + y * y); }

    function snapshot(camYaw) {
      var ax = 0, ay = 0, az = 0;
      if (keys.a || keys.A || keys.ArrowLeft) ax -= 1;
      if (keys.d || keys.D || keys.ArrowRight) ax += 1;
      if (keys.w || keys.W || keys.ArrowUp) az += 1;
      if (keys.s || keys.S || keys.ArrowDown) az -= 1;
      if (keys[' '] || upHold) ay += 1;
      if (keys.q || keys.Q || downHold) ay -= 1;
      if (stick.on) { ax += stick.x; az -= stick.y; }
      if (wantTouch && Math.abs(tiltY) > 0.12) ay += clamp(tiltY, -1, 1);
      var m = hypot(ax, az);
      if (m > 1) { ax /= m; az /= m; }
      ay = clamp(ay, -1, 1);
      var cy = Math.cos(camYaw), sy = Math.sin(camYaw);
      var wx = ax * cy + az * sy;
      var wz = -ax * sy + az * cy;
      var seat = {
        mx: wx, my: ay, mz: wz,
        pass: passTap, shoot: shootTap,
        look: {
          x: Math.sin(look.yaw) * Math.cos(look.pitch),
          y: Math.sin(look.pitch),
          z: Math.cos(look.yaw) * Math.cos(look.pitch)
        }
      };
      passTap = false;
      shootTap = false;
      return { seats: [seat, emptySeat()], look: { yaw: look.yaw, pitch: look.pitch } };
    }

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    function bindStick(el, knob) {
      function setFrom(ev) {
        var r = el.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width * 2 - 1;
        var y = (ev.clientY - r.top) / r.height * 2 - 1;
        var mag = hypot(x, y);
        if (mag > 1) { x /= mag; y /= mag; }
        stick.x = x; stick.y = y; stick.on = true;
        if (knob) knob.style.transform = 'translate(' + (x * 28) + 'px,' + (y * 28) + 'px)';
      }
      function clear() {
        stick.x = 0; stick.y = 0; stick.on = false; stick.id = null;
        if (knob) knob.style.transform = '';
      }
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        stick.id = e.pointerId;
        setFrom(e);
      });
      el.addEventListener('pointermove', function (e) {
        if (stick.id !== e.pointerId) return;
        setFrom(e);
      });
      el.addEventListener('pointerup', clear);
      el.addEventListener('pointercancel', clear);
    }

    function bind(opts) {
      opts = opts || {};
      wantTouch = !!opts.wantTouch;
      window.addEventListener('keydown', function (e) {
        keys[e.key] = true;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
        if (!opts.isPlaying || !opts.isPlaying() || e.repeat) return;
        if (e.key === 'j' || e.key === 'J') passTap = true;
        if (e.key === 'k' || e.key === 'K') shootTap = true;
      });
      window.addEventListener('keyup', function (e) { keys[e.key] = false; });

      var canvas = opts.canvas;
      if (canvas) {
        canvas.addEventListener('pointerdown', function (e) {
          if (!opts.isPlaying || !opts.isPlaying()) return;
          if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.42) return;
          lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        });
        window.addEventListener('pointermove', function (e) {
          if (!lookDrag || lookDrag.id !== e.pointerId) return;
          look.yaw -= (e.clientX - lookDrag.x) * 0.005;
          look.pitch = clamp(look.pitch - (e.clientY - lookDrag.y) * 0.004, -1.1, 1.1);
          lookDrag.x = e.clientX; lookDrag.y = e.clientY;
        });
        window.addEventListener('pointerup', function (e) {
          if (lookDrag && lookDrag.id === e.pointerId) lookDrag = null;
        });
      }

      if (opts.passBtn) opts.passBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); passTap = true; });
      if (opts.shootBtn) opts.shootBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); shootTap = true; });
      if (opts.upBtn) {
        opts.upBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); upHold = true; });
        opts.upBtn.addEventListener('pointerup', function () { upHold = false; });
        opts.upBtn.addEventListener('pointercancel', function () { upHold = false; });
      }
      if (opts.downBtn) {
        opts.downBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); downHold = true; });
        opts.downBtn.addEventListener('pointerup', function () { downHold = false; });
        opts.downBtn.addEventListener('pointercancel', function () { downHold = false; });
      }
      if (opts.stick && opts.knob) bindStick(opts.stick, opts.knob);

      window.addEventListener('deviceorientation', function (e) {
        if (e.beta == null) return;
        tiltY = clamp((e.beta - 45) / 35, -1, 1);
      });
    }

    return {
      snapshot: snapshot,
      bind: bind,
      look: look,
      setTouch: function (v) { wantTouch = !!v; }
    };
  }

  root.ORBIT_INPUT3D = { create: create, emptySeat: emptySeat };
})(window);
