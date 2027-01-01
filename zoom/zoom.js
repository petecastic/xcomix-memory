/* X-COMIX Season 2 Infinite Zoom
   Continuous Droste zoom: each world is drawn inside the previous portal
   at the matching small scale, then grows with the camera. */
(function () {
  "use strict";

  var WORLDS = window.ZOOM_WORLDS || [];
  var N = WORLDS.length;
  var canvas = document.getElementById("stage");
  var ctx = canvas.getContext("2d", { alpha: false });
  var maskCanvas = document.createElement("canvas");
  var maskCtx = maskCanvas.getContext("2d");
  var loader = document.getElementById("loader");
  var loadBar = document.getElementById("loadBar");
  var hint = document.getElementById("hint");
  var caption = document.getElementById("caption");
  var worldName = document.getElementById("worldName");
  var worldLine = document.getElementById("worldLine");
  var depthLabel = document.getElementById("depthLabel");
  var timelineLabel = document.getElementById("timelineLabel");
  var zoomInBtn = document.getElementById("zoomIn");
  var zoomOutBtn = document.getElementById("zoomOut");

  var images = [];
  var ready = false;
  var vw = 0;
  var vh = 0;
  var dpr = 1;
  var depth = 0;
  var target = 0;
  var lastTs = 0;
  var interacted = false;
  var holdDir = 0;
  var pointers = {};
  var pinchStart = 0;
  var pinchDepth = 0;
  var dragY = 0;
  var dragDepth = 0;
  var dragging = false;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var layouts = [];

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function markInteracted() {
    if (interacted) return;
    interacted = true;
    hint.classList.add("gone");
  }

  function resize() {
    var vv = window.visualViewport;
    vw = Math.max(1, Math.round((vv && vv.width) || window.innerWidth));
    vh = Math.max(1, Math.round((vv && vv.height) || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = vw + "px";
    canvas.style.height = vh + "px";
    maskCanvas.width = canvas.width;
    maskCanvas.height = canvas.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layouts = [];
    if (ready) cacheLayouts();
  }

  function cacheLayouts() {
    layouts = WORLDS.map(function (w, i) {
      var img = images[i];
      var iw = img.naturalWidth;
      var ih = img.naturalHeight;
      var contain = Math.min(vw / iw, vh / ih);
      var cover = Math.max(vw / iw, vh / ih);
      return {
        img: img,
        iw: iw,
        ih: ih,
        home: contain,
        cover: cover,
        homeW: iw * contain,
        homeH: ih * contain,
        px: w.px * iw,
        py: w.py * ih,
        pr: w.pr * ih
      };
    });
  }

  function zoomFactor(layout, next) {
    // The next world reaches its home scale near the end of the step.
    // Zooming further than that made the portal outgrow the nested image.
    var portalHomeR = layout.pr * layout.home;
    var nextStart = portalCoverScale(next, portalHomeR);
    var reach = next.home / Math.max(0.0001, nextStart);
    return Math.max(1.35, Math.pow(reach, 1 / 0.9));
  }

  function worldState(d) {
    var i0 = Math.floor(d);
    var frac = d - i0;
    if (frac < 0) {
      i0 -= 1;
      frac += 1;
    }
    return {
      i0: i0,
      idx: mod(i0, N),
      frac: frac,
      timeline: Math.floor(i0 / N) + 1
    };
  }

  function drawBackdrop(c, layout, scale, focusImgX, focusImgY, focusScrX, focusScrY) {
    var coverScale = layout.cover * (scale / layout.home);
    var dw = layout.iw * coverScale;
    var dh = layout.ih * coverScale;
    var dx = focusScrX - focusImgX * coverScale;
    var dy = focusScrY - focusImgY * coverScale;
    c.save();
    c.filter = "blur(22px) brightness(0.45)";
    c.drawImage(layout.img, dx - 24, dy - 24, dw + 48, dh + 48);
    c.restore();
  }

  function drawWorldImage(c, layout, scale, focusImgX, focusImgY, focusScrX, focusScrY) {
    var dw = layout.iw * scale;
    var dh = layout.ih * scale;
    var dx = focusScrX - focusImgX * scale;
    var dy = focusScrY - focusImgY * scale;
    c.drawImage(layout.img, dx, dy, dw, dh);
    return { dx: dx, dy: dy, scale: scale };
  }

  function drawHomeWorld(c, layout, scale, focusImgX, focusImgY, focusScrX, focusScrY, withBackdrop) {
    if (withBackdrop) drawBackdrop(c, layout, scale, focusImgX, focusImgY, focusScrX, focusScrY);
    return drawWorldImage(c, layout, scale, focusImgX, focusImgY, focusScrX, focusScrY);
  }

  function drawMaskedHome(layout, scale, focusImgX, focusImgY, focusScrX, focusScrY, mx, my, mr, withBackdrop) {
    maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maskCtx.clearRect(0, 0, vw, vh);
    drawHomeWorld(maskCtx, layout, scale, focusImgX, focusImgY, focusScrX, focusScrY, withBackdrop);
    var feather = Math.max(5, mr * 0.14);
    var inner = Math.max(0, mr - feather);
    var g = maskCtx.createRadialGradient(mx, my, inner, mx, my, Math.max(inner + 0.5, mr));
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.78, "rgba(0,0,0,0.94)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    maskCtx.globalCompositeOperation = "destination-in";
    maskCtx.fillStyle = g;
    maskCtx.beginPath();
    maskCtx.arc(mx, my, mr + 0.5, 0, Math.PI * 2);
    maskCtx.fill();
    maskCtx.globalCompositeOperation = "source-over";
    ctx.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height, 0, 0, vw, vh);
  }

  function portalCoverScale(layout, portalR) {
    var minSide = Math.min(layout.homeW, layout.homeH);
    return layout.home * (portalR * 2.16) / Math.max(1, minSide);
  }

  function drawScene(d) {
    var st = worldState(d);
    var cur = layouts[st.idx];
    var next = layouts[mod(st.idx + 1, N)];
    var after = layouts[mod(st.idx + 2, N)];
    var Z = zoomFactor(cur, next);
    var s = Math.pow(Z, st.frac);
    var blend = smoothstep(0, 0.42, st.frac);
    var focusX = lerp(cur.iw / 2, cur.px, blend);
    var focusY = lerp(cur.ih / 2, cur.py, blend);
    var hue = Math.max(0, st.timeline - 1) * 16;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.filter = hue ? "hue-rotate(" + hue + "deg)" : "none";
    ctx.fillStyle = "#070814";
    ctx.fillRect(0, 0, vw, vh);

    var curScale = cur.home * s;
    drawHomeWorld(ctx, cur, curScale, focusX, focusY, vw / 2, vh / 2, true);
    var portal = {
      x: vw / 2 + (cur.px - focusX) * curScale,
      y: vh / 2 + (cur.py - focusY) * curScale,
      r: cur.pr * curScale
    };

    if (portal.r > 1.4) {
      var portalHomeR = cur.pr * cur.home;
      var nextStart = portalCoverScale(next, portalHomeR);
      var nextGrown = nextStart * s;
      var nextScale = Math.min(next.home, nextGrown);
      var settled = nextGrown / Math.max(0.0001, next.home);
      var open = settled >= 0.999 ? smoothstep(0.9, 0.995, st.frac) : 0;
      var maskR = lerp(portal.r, Math.hypot(vw, vh) * 1.12, open);
      var nextScrX = lerp(portal.x, vw / 2, open);
      var nextScrY = lerp(portal.y, vh / 2, open);
      var showNextBack = open > 0.01 || nextScale >= next.home * 0.98;
      drawMaskedHome(next, nextScale, next.iw / 2, next.ih / 2, nextScrX, nextScrY, portal.x, portal.y, maskR, showNextBack);

      var nextPortal = {
        x: nextScrX + (next.px - next.iw / 2) * nextScale,
        y: nextScrY + (next.py - next.ih / 2) * nextScale,
        r: next.pr * nextScale
      };
      if (nextPortal.r > 2.2 && maskR > 16) {
        var afterScale = Math.min(after.home, portalCoverScale(after, nextPortal.r));
        var clipR = Math.min(nextPortal.r, maskR * 0.98);
        drawMaskedHome(after, afterScale, after.iw / 2, after.ih / 2, nextPortal.x, nextPortal.y, nextPortal.x, nextPortal.y, clipR, false);
      }
    }

    ctx.filter = "none";

    if (window.ZOOM_DEBUG) {
      ctx.strokeStyle = "#ff2e63";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(portal.x, portal.y, portal.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    updateHud(st);
  }

  function updateHud(st) {
    var revealNext = st.frac > 0.94;
    var w = WORLDS[revealNext ? mod(st.idx + 1, N) : st.idx];
    worldName.textContent = w.name;
    worldLine.textContent = w.caption;
    caption.classList.toggle("on", st.frac < 0.22 || revealNext);
    depthLabel.textContent = "ZOOM " + depth.toFixed(2);
    timelineLabel.textContent = "Timeline " + Math.max(1, st.timeline);
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (holdDir) {
      target += holdDir * dt * 0.55;
      markInteracted();
    }

    var follow = reduceMotion ? 1 : 1 - Math.pow(0.0008, dt);
    depth = lerp(depth, target, follow);
    if (Math.abs(target - depth) < 0.00015) depth = target;

    if (ready) drawScene(depth);
    requestAnimationFrame(tick);
  }

  function addZoom(delta) {
    target += delta;
    markInteracted();
  }

  function onWheel(e) {
    e.preventDefault();
    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    if (e.deltaMode === 2) dy *= vh;
    addZoom(-dy * (e.ctrlKey ? 0.012 : 0.0018));
  }

  function pointerCount() {
    return Object.keys(pointers).length;
  }
  function pointerList() {
    return Object.keys(pointers).map(function (k) { return pointers[k]; });
  }
  function pinchDist() {
    var p = pointerList();
    if (p.length < 2) return 0;
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }

  function onPointerDown(e) {
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pointerCount() === 2) {
      pinchStart = pinchDist();
      pinchDepth = target;
      dragging = false;
    } else if (pointerCount() === 1) {
      dragging = true;
      dragY = e.clientY;
      dragDepth = target;
    }
    markInteracted();
  }
  function onPointerMove(e) {
    if (!pointers[e.pointerId]) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pointerCount() >= 2 && pinchStart > 8) {
      var ratio = pinchDist() / pinchStart;
      target = pinchDepth + Math.log(Math.max(0.2, ratio)) / Math.log(2) * 0.85;
      e.preventDefault();
    } else if (dragging && pointerCount() === 1) {
      target = dragDepth + (dragY - e.clientY) / Math.max(280, vh) * 1.15;
      e.preventDefault();
    }
  }
  function onPointerUp(e) {
    delete pointers[e.pointerId];
    if (pointerCount() < 2) pinchStart = 0;
    if (pointerCount() === 0) dragging = false;
    if (pointerCount() === 1) {
      var p = pointerList()[0];
      dragging = true;
      dragY = p.y;
      dragDepth = target;
    }
  }

  function bindHold(btn, dir) {
    var start = function (e) {
      e.preventDefault();
      holdDir = dir;
      markInteracted();
    };
    var stop = function () { holdDir = 0; };
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointerleave", stop);
    btn.addEventListener("pointercancel", stop);
  }

  function onKey(e) {
    if (e.key === "ArrowUp" || e.key === "ArrowRight" || e.key === "+" || e.key === "=") {
      e.preventDefault();
      holdDir = 1;
      markInteracted();
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "-" || e.key === "_") {
      e.preventDefault();
      holdDir = -1;
      markInteracted();
    }
  }
  function onKeyUp(e) {
    if (["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft", "+", "=", "-", "_"].indexOf(e.key) >= 0) {
      holdDir = 0;
    }
  }

  function finishLoad() {
    ready = images.every(function (im) { return im && im.naturalWidth > 0; });
    if (ready) {
      cacheLayouts();
      loader.classList.add("done");
      caption.classList.add("on");
    }
  }

  function loadAll() {
    var loaded = 0;
    WORLDS.forEach(function (w, i) {
      var img = new Image();
      img.decoding = "async";
      img.onload = img.onerror = function () {
        loaded += 1;
        loadBar.style.width = Math.round((loaded / N) * 100) + "%";
        if (loaded === N) finishLoad();
      };
      img.src = w.src;
      images[i] = img;
    });
  }

  window.ZOOM_DEBUG = /(?:\?|&)debug=1(?:&|$)/.test(location.search);
  var depthMatch = /(?:\?|&)depth=([-0-9.]+)/.exec(location.search);
  if (depthMatch) {
    depth = target = parseFloat(depthMatch[1]) || 0;
  }

  resize();
  loadAll();
  requestAnimationFrame(tick);

  window.addEventListener("resize", resize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resize);
    window.visualViewport.addEventListener("scroll", resize);
  }
  window.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener("gesturechange", function (e) { e.preventDefault(); }, { passive: false });
  bindHold(zoomInBtn, 1);
  bindHold(zoomOutBtn, -1);
})();
