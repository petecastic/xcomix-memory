/* Local ORBIT input. Produces a seat snapshot the sim can apply.
   Later, a remote peer can fill the same snapshot shape. */
(function (root) {
  'use strict';

  function emptySeat() {
    return { mx: 0, my: 0, pass: false, shoot: false };
  }

  function create() {
    var keys = {};
    var stick = { x: 0, y: 0, on: false, id: null };
    var passTap = false;
    var shootTap = false;
    var knob = null;
    var stickEl = null;

    function hypot(x, y) { return Math.sqrt(x * x + y * y); }

    function axis() {
      var x = 0, y = 0;
      if (keys.ArrowLeft || keys.a || keys.A) x -= 1;
      if (keys.ArrowRight || keys.d || keys.D) x += 1;
      if (keys.ArrowUp || keys.w || keys.W) y -= 1;
      if (keys.ArrowDown || keys.s || keys.S) y += 1;
      if (stick.on) { x += stick.x; y += stick.y; }
      var m = hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      return { x: x, y: y };
    }

    function snapshot() {
      var a = axis();
      var seat0 = { mx: a.x, my: a.y, pass: passTap, shoot: shootTap };
      passTap = false;
      shootTap = false;
      return {
        seats: [seat0, emptySeat()]
      };
    }

    function bindStick(el, knobEl) {
      stickEl = el;
      knob = knobEl;
      function setFrom(ev) {
        var r = stickEl.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width * 2 - 1;
        var y = (ev.clientY - r.top) / r.height * 2 - 1;
        var m = hypot(x, y);
        if (m > 1) { x /= m; y /= m; }
        stick.x = x; stick.y = y; stick.on = true;
        if (knob) knob.style.transform = 'translate(' + (x * 28) + 'px,' + (y * 28) + 'px)';
      }
      function clear() {
        stick.x = 0; stick.y = 0; stick.on = false; stick.id = null;
        if (knob) knob.style.transform = '';
      }
      stickEl.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        stickEl.setPointerCapture(e.pointerId);
        stick.id = e.pointerId;
        setFrom(e);
      });
      stickEl.addEventListener('pointermove', function (e) {
        if (stick.id !== e.pointerId) return;
        setFrom(e);
      });
      stickEl.addEventListener('pointerup', clear);
      stickEl.addEventListener('pointercancel', clear);
    }

    function bind(opts) {
      opts = opts || {};
      window.addEventListener('keydown', function (e) {
        keys[e.key] = true;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
        if (!opts.isPlaying || !opts.isPlaying() || e.repeat) return;
        if (e.key === 'j' || e.key === 'J' || e.key === ' ') passTap = true;
        if (e.key === 'k' || e.key === 'K' || e.key === 'Shift') shootTap = true;
      });
      window.addEventListener('keyup', function (e) { keys[e.key] = false; });
      if (opts.passBtn) opts.passBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); passTap = true; });
      if (opts.shootBtn) opts.shootBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); shootTap = true; });
      if (opts.stick && opts.knob) bindStick(opts.stick, opts.knob);
    }

    return { snapshot: snapshot, bind: bind, emptySeat: emptySeat };
  }

  root.ORBIT_INPUT = { create: create, emptySeat: emptySeat };
})(window);
