/* ORBIT synthesized splashes, passes, and goal horns. No audio files. */
(function (root) {
  'use strict';

  var STORE = 'orbit.sound';
  var muted = true;
  try { muted = localStorage.getItem(STORE) !== 'on'; } catch (e) {}

  var ctx = null;

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function envGain(c, v, d) {
    var g = c.createGain();
    g.gain.setValueAtTime(v, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d);
    return g;
  }

  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    try {
      var c = ac();
      var o = c.createOscillator();
      var g = envGain(c, vol, dur);
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch (e) {}
  }

  function noiseBurst(dur, vol, hp) {
    if (muted) return;
    try {
      var c = ac();
      var n = Math.floor(c.sampleRate * dur);
      var buf = c.createBuffer(1, n, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = c.createBufferSource();
      src.buffer = buf;
      var filter = c.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = hp || 700;
      var g = envGain(c, vol, dur);
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
    } catch (e) {}
  }

  root.ORBIT_SFX = {
    muted: function () { return muted; },
    setMuted: function (v) {
      muted = !!v;
      try { localStorage.setItem(STORE, muted ? 'off' : 'on'); } catch (e) {}
    },
    unlock: function () { try { ac(); } catch (e) {} },
    ui: function () { tone(520, 0.08, 'triangle', 0.05); },
    splash: function () { noiseBurst(0.12, 0.08, 500); tone(180, 0.1, 'sine', 0.04, 90); },
    pass: function () { tone(340, 0.12, 'sine', 0.06, 620); noiseBurst(0.08, 0.04, 900); },
    shoot: function () { tone(220, 0.16, 'sawtooth', 0.05, 480); noiseBurst(0.1, 0.05, 600); },
    steal: function () { tone(160, 0.1, 'square', 0.04, 90); noiseBurst(0.1, 0.06, 400); },
    bounce: function () { tone(140, 0.07, 'sine', 0.035, 80); },
    goal: function (home) {
      tone(home ? 392 : 196, 0.18, 'triangle', 0.07);
      tone(home ? 523 : 247, 0.28, 'triangle', 0.06);
      tone(home ? 659 : 311, 0.4, 'sine', 0.05);
      noiseBurst(0.2, 0.05, 300);
    },
    whistle: function () { tone(880, 0.18, 'square', 0.04); tone(988, 0.22, 'square', 0.035); },
    end: function () { tone(330, 0.2, 'triangle', 0.05); tone(262, 0.35, 'triangle', 0.05); }
  };
})(window);
