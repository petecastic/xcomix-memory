/* Creator's Sky. One shared daily sky from shop/sky.json.
   No location prompt. No weather lookup from the visitor's device.
   Pages pass the sky file with data-sky on this script tag. */
(function () {
  "use strict";
  var script = document.currentScript;
  var skyUrl = (script && script.getAttribute("data-sky")) || "sky.json";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var CONDS = { rain: "Rain", snow: "Snow", storm: "Storm", clear: "Clear", cloudy: "Cloudy", fog: "Fog" };
  var SKY = { condition: "cloudy", is_day: true, temp_f_band: "", updated: "", ok: false };
  var MODE = "live", WX = "cloudy", DAY = true;
  var after = [];
  var amb = null;

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function skyText() {
    return (CONDS[SKY.condition] || "Cloudy") + (SKY.is_day ? "" : " · Night") + (SKY.temp_f_band ? " · " + SKY.temp_f_band + " °F" : "");
  }
  function apply() {
    if (MODE === "live") { WX = SKY.condition; DAY = SKY.is_day; }
    else if (MODE === "day") { WX = "clear"; DAY = true; }
    else if (MODE === "night") { WX = "clear"; DAY = false; }
    else { WX = MODE; DAY = MODE === "storm" ? false : SKY.is_day; }
    document.body.setAttribute("data-wx", WX);
    document.body.setAttribute("data-day", DAY ? "1" : "0");
    var src = $("#wxSrc");
    if (src) {
      src.textContent = MODE !== "live" ? "PREVIEW" : (SKY.ok ? "LIVE" : "OFFLINE · NEUTRAL SKY");
      src.className = SKY.ok || MODE !== "live" ? "" : "off";
    }
    var cond = $("#wxCond");
    if (cond) cond.textContent = MODE === "live" ? (CONDS[SKY.condition] + (SKY.is_day ? "" : " · Night")) : ({ rain: "Rain", snow: "Snow", storm: "Storm", day: "Clear Day", night: "Night Shift" }[MODE] + " (preview)");
    var temp = $("#wxTemp");
    if (temp) temp.textContent = SKY.temp_f_band ? SKY.temp_f_band + " °F" : "-- °F";
    var upd = $("#wxUpd");
    if (upd) upd.textContent = SKY.updated ? "updated " + SKY.updated : "updated --";
    $$(".skyhud").forEach(function (h) {
      h.textContent = "Creator's Sky · " + (MODE === "live" ? skyText() : (cond ? cond.textContent : ""));
    });
    parts = null;
    if (amb) amb.set(WX, DAY);
    after.forEach(function (fn) { try { fn(); } catch (e) {} });
  }
  function loadSky() {
    return fetch(skyUrl + "?d=" + today(), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw 0;
      return r.json();
    }).then(function (j) {
      if (!j || !CONDS[j.condition]) throw 0;
      SKY = {
        condition: j.condition,
        is_day: j.is_day !== false,
        temp_f_band: /^-?\d{1,3}s$/.test(j.temp_f_band || "") ? j.temp_f_band : "",
        updated: /^\d{4}-\d{2}-\d{2}$/.test(j.updated || "") ? j.updated : "",
        ok: true
      };
    }).catch(function () {
      SKY = { condition: "cloudy", is_day: true, temp_f_band: "", updated: "", ok: false };
    }).then(apply);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#modes button");
    if (!b || !b.dataset.m) return;
    MODE = b.dataset.m;
    $$("#modes button").forEach(function (x) { x.classList.toggle("on", x === b); });
    apply();
  });

  var cv = $("#sky");
  var cx = cv && cv.getContext ? cv.getContext("2d") : null;
  var W = 0, H = 0, parts = null, t0 = 0;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function size() {
    if (!cv || !cx) return;
    var r = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    cv.width = W * r;
    cv.height = H * r;
    cx.setTransform(r, 0, 0, r, 0, 0);
    parts = null;
  }
  if (cv) { addEventListener("resize", size); size(); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function make() {
    var n = Math.round((W * H) / (reduce ? 40000 : 9000)), p = [], i;
    if (WX === "rain" || WX === "storm") { for (i = 0; i < n * (WX === "storm" ? 1.6 : 1.1); i++) p.push({ x: rnd(0, W), y: rnd(0, H), l: rnd(10, 22), v: rnd(9, 15) }); }
    else if (WX === "snow") { for (i = 0; i < n * 0.8; i++) p.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(1, 3.4), v: rnd(0.4, 1.4), w: rnd(0, 6.28) }); }
    else if (WX === "cloudy" || WX === "fog") { for (i = 0; i < (WX === "fog" ? 9 : 7); i++) p.push({ x: rnd(-200, W), y: WX === "fog" ? rnd(H * 0.35, H) : rnd(0, H * 0.45), rx: rnd(140, 320), ry: rnd(30, 70), v: rnd(0.1, 0.35) }); }
    else if (!DAY) { for (i = 0; i < n * 0.5; i++) p.push({ x: rnd(0, W), y: rnd(0, H * 0.7), r: rnd(0.4, 1.5), ph: rnd(0, 6.28) }); }
    else { for (i = 0; i < n * 0.25; i++) p.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.8, 2.2), v: rnd(0.1, 0.4), ph: rnd(0, 6.28) }); }
    return p;
  }
  var bolt = null, nextBolt = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!cx || document.hidden) return;
    if (!parts) parts = make();
    var dt = Math.min(2, (ts - t0) / 16.7 || 1); t0 = ts;
    cx.clearRect(0, 0, W, H);
    var i, q;
    if (WX === "rain" || WX === "storm") {
      cx.strokeStyle = WX === "storm" ? "rgba(170,220,255,.55)" : "rgba(190,220,255,.45)";
      cx.lineWidth = 1.1; cx.beginPath();
      for (i = 0; i < parts.length; i++) { q = parts[i]; cx.moveTo(q.x, q.y); cx.lineTo(q.x - q.l * 0.25, q.y + q.l); q.y += q.v * dt * (reduce ? 0.3 : 1); q.x -= q.v * 0.25 * dt; if (q.y > H) { q.y = -20; q.x = rnd(0, W + 60); } }
      cx.stroke();
      if (WX === "storm" && !reduce) {
        if (ts > nextBolt) { nextBolt = ts + rnd(2600, 6500); bolt = { pts: mkBolt(), life: 1 }; var f = $("#flash"); if (f) { f.classList.remove("go"); void f.offsetWidth; f.classList.add("go"); } }
        if (bolt && bolt.life > 0) { cx.strokeStyle = "rgba(46,230,255," + bolt.life + ")"; cx.lineWidth = 2.5; cx.shadowColor = "#2ee6ff"; cx.shadowBlur = 18; cx.beginPath(); bolt.pts.forEach(function (pt, j) { j ? cx.lineTo(pt[0], pt[1]) : cx.moveTo(pt[0], pt[1]); }); cx.stroke(); cx.shadowBlur = 0; bolt.life -= 0.035 * dt; }
      }
    } else if (WX === "snow") {
      cx.fillStyle = "rgba(255,255,255,.85)";
      for (i = 0; i < parts.length; i++) { q = parts[i]; cx.beginPath(); cx.arc(q.x, q.y, q.r, 0, 6.283); cx.fill(); q.y += q.v * dt * (reduce ? 0.4 : 1); q.w += 0.02 * dt; q.x += Math.sin(q.w) * 0.5; if (q.y > H + 4) { q.y = -4; q.x = rnd(0, W); } }
    } else if (WX === "cloudy" || WX === "fog") {
      for (i = 0; i < parts.length; i++) { q = parts[i]; var g = cx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.rx); var a = WX === "fog" ? (DAY ? 0.32 : 0.18) : (DAY ? 0.28 : 0.12); g.addColorStop(0, "rgba(235,240,245," + a + ")"); g.addColorStop(1, "rgba(235,240,245,0)"); cx.fillStyle = g; cx.save(); cx.translate(q.x, q.y); cx.scale(1, q.ry / q.rx); cx.translate(-q.x, -q.y); cx.beginPath(); cx.arc(q.x, q.y, q.rx, 0, 6.283); cx.fill(); cx.restore(); q.x += q.v * dt; if (q.x - q.rx > W) q.x = -q.rx; }
    } else if (!DAY) {
      for (i = 0; i < parts.length; i++) { q = parts[i]; cx.fillStyle = "rgba(255,250,230," + (0.35 + 0.4 * Math.sin(ts / 700 + q.ph)) + ")"; cx.fillRect(q.x, q.y, q.r, q.r); }
      var lg = cx.createRadialGradient(W * 0.88, 0, 0, W * 0.88, 0, Math.max(W, H) * 0.45); lg.addColorStop(0, "rgba(255,170,60,.22)"); lg.addColorStop(1, "rgba(255,170,60,0)"); cx.fillStyle = lg; cx.fillRect(0, 0, W, H);
    } else {
      cx.save(); cx.translate(W * 0.1, -40); cx.rotate(ts / 40000);
      for (i = 0; i < 10; i++) { cx.rotate(0.628); cx.fillStyle = "rgba(255,240,190,.06)"; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.max(W, H) * 1.4, -60); cx.lineTo(Math.max(W, H) * 1.4, 60); cx.fill(); }
      cx.restore();
      for (i = 0; i < parts.length; i++) { q = parts[i]; cx.fillStyle = "rgba(255,245,210," + (0.3 + 0.3 * Math.sin(ts / 900 + q.ph)) + ")"; cx.beginPath(); cx.arc(q.x, q.y, q.r, 0, 6.283); cx.fill(); q.y -= q.v * dt; if (q.y < -4) { q.y = H + 4; q.x = rnd(0, W); } }
    }
  }
  function mkBolt() { var x = rnd(W * 0.15, W * 0.85), y = 0, p = [[x, y]]; while (y < H * 0.6) { y += rnd(20, 50); x += rnd(-30, 30); p.push([x, y]); } return p; }
  if (cx) requestAnimationFrame(frame);

  function Ambient() {
    var A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    var ac = new A(), len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    var src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    var f = ac.createBiquadFilter(), g = ac.createGain(), hum = ac.createOscillator(), hg = ac.createGain();
    hum.frequency.value = 120; hg.gain.value = 0; hum.connect(hg).connect(ac.destination);
    src.connect(f).connect(g).connect(ac.destination); g.gain.value = 0; src.start(); hum.start();
    return { ac: ac, set: function (wx, day) { var p = { rain: [1800, 0.5, "bandpass"], storm: [900, 0.7, "lowpass"], snow: [400, 0.15, "lowpass"], fog: [300, 0.12, "lowpass"], cloudy: [600, 0.12, "lowpass"], clear: [day ? 2500 : 250, day ? 0.06 : 0.08, "lowpass"] }[wx] || [600, 0.1, "lowpass"]; f.type = p[2]; f.frequency.setTargetAtTime(p[0], ac.currentTime, 0.3); g.gain.setTargetAtTime(this.on ? p[1] : 0, ac.currentTime, 0.4); hg.gain.setTargetAtTime(this.on && !day && wx === "clear" ? 0.012 : 0, ac.currentTime, 0.4); }, on: false };
  }
  function toggleAmb(btn) {
    if (!amb) amb = Ambient();
    if (!amb) { if (btn) btn.textContent = "Sound unavailable"; return; }
    amb.on = !amb.on;
    if (amb.ac.state === "suspended") amb.ac.resume();
    amb.set(WX, DAY);
    $$(".ambbtn").forEach(function (b) { b.textContent = amb.on ? "🔊 Sky Ambience: ON" : "🔈 Sky Ambience: OFF"; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".ambbtn");
    if (b) toggleAmb(b);
  });

  window.XCOMIX_SKY = {
    load: loadSky,
    apply: apply,
    text: skyText,
    mode: function () { return MODE; },
    ambOn: function () { return !!(amb && amb.on); },
    toggleAmb: toggleAmb,
    onApply: function (fn) { after.push(fn); }
  };
  loadSky();
  setInterval(loadSky, 30 * 60 * 1000);
})();
