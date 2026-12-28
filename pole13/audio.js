/* Pole 13 synthesized rain, spark, wind, and chime. No audio files. */
(function (root) {
  'use strict';

  var STORE = 'pole13.sound';
  var muted = true;
  try { muted = localStorage.getItem(STORE) !== 'on'; } catch (e) {}

  var ctx = null;
  var rainNode = null;
  var rainGain = null;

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

  function tone(freq, dur, type, vol) {
    if (muted) return;
    try {
      var c = ac();
      var o = c.createOscillator();
      var g = envGain(c, vol, dur);
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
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
      filter.frequency.value = hp || 800;
      var g = envGain(c, vol, dur);
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
    } catch (e) {}
  }

  function startRain() {
    if (muted || rainNode) return;
    try {
      var c = ac();
      var n = c.sampleRate * 2;
      var buf = c.createBuffer(1, n, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
      rainNode = c.createBufferSource();
      rainNode.buffer = buf;
      rainNode.loop = true;
      var filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 0.6;
      rainGain = c.createGain();
      rainGain.gain.value = 0.035;
      rainNode.connect(filter).connect(rainGain).connect(c.destination);
      rainNode.start();
    } catch (e) {}
  }

  function stopRain() {
    try { if (rainNode) rainNode.stop(); } catch (e) {}
    rainNode = null;
    rainGain = null;
  }

  var SFX = {
    muted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem(STORE, muted ? 'off' : 'on'); } catch (e) {}
      if (muted) stopRain();
      else { startRain(); tone(660, 0.08, 'sine', 0.05); }
    },
    rainOn: startRain,
    rainOff: stopRain,
    spark: function () { noiseBurst(0.12, 0.09, 1800); tone(920, 0.06, 'square', 0.03); },
    hit: function () { noiseBurst(0.18, 0.12, 400); tone(140, 0.16, 'sawtooth', 0.05); },
    wind: function () { noiseBurst(0.35, 0.07, 200); },
    climb: function () { tone(180, 0.04, 'triangle', 0.02); },
    chime: function () {
      tone(523, 0.12, 'sine', 0.05);
      setTimeout(function () { tone(784, 0.16, 'sine', 0.045); }, 70);
    },
    win: function () {
      tone(392, 0.14, 'sine', 0.05);
      setTimeout(function () { tone(523, 0.14, 'sine', 0.05); }, 120);
      setTimeout(function () { tone(784, 0.28, 'sine', 0.055); }, 240);
    },
    lose: function () { tone(196, 0.3, 'triangle', 0.05); tone(130, 0.4, 'sine', 0.04); },
    ui: function () { tone(440, 0.06, 'square', 0.03); }
  };

  root.POLE13_SFX = SFX;
})(window);
