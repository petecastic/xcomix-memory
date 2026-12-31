/* Signal Board: play SIGNAL puzzles, hash answers, save progress on this device. */
(function () {
  'use strict';

  var DATA = window.SIGNAL_BOARD || { signals: [], ranks: [], startOpen: 2 };
  var STORE = 'xca-save-signalboard';
  var SOUND_KEY = 'signalboard.sound';
  var LIVE = 'https://petecastic.github.io/xcomix-memory/signal-board/';

  var $ = function (s) { return document.querySelector(s); };
  var boardView = $('#boardView');
  var puzzleView = $('#puzzleView');
  var grid = $('#panelGrid');
  var soundBtn = $('#soundBtn');
  var answerForm = $('#answerForm');
  var answerInput = $('#answerInput');
  var hintBtn = $('#hintBtn');
  var hintText = $('#hintText');
  var statusMsg = $('#statusMsg');
  var shareBox = $('#shareBox');
  var shareLine = $('#shareLine');

  var soundOn = false;
  try { soundOn = localStorage.getItem(SOUND_KEY) === 'on'; } catch (e) {}

  var store = loadStore();
  var current = null;
  var audioCtx = null;

  function loadStore() {
    var empty = { solved: {}, hints: {}, streak: 0, lastDay: '' };
    try {
      var raw = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!raw || typeof raw !== 'object') return empty;
      return {
        solved: raw.solved && typeof raw.solved === 'object' ? raw.solved : {},
        hints: raw.hints && typeof raw.hints === 'object' ? raw.hints : {},
        streak: raw.streak | 0,
        lastDay: typeof raw.lastDay === 'string' ? raw.lastDay : ''
      };
    } catch (e) {
      return empty;
    }
  }

  function saveStore() {
    try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {}
  }

  function todayStamp() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function yesterdayStamp() {
    var d = new Date();
    d.setDate(d.getDate() - 1);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function playable() {
    return DATA.signals.filter(function (s) { return !s.upcoming && s.answerHash; });
  }

  function solvedCount() {
    return playable().filter(function (s) { return !!store.solved[s.id]; }).length;
  }

  function rankTitle() {
    var n = solvedCount();
    var title = 'APPRENTICE';
    (DATA.ranks || []).forEach(function (r) {
      if (n >= r.min) title = r.title;
    });
    return title;
  }

  function isUnlocked(sig) {
    if (!sig || sig.upcoming) return false;
    var list = playable();
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === sig.id) idx = i;
    if (idx < 0) return false;
    if (idx < (DATA.startOpen || 2)) return true;
    return !!store.solved[list[idx - 1].id];
  }

  function findSignal(id) {
    var want = String(id || '').replace(/^0+/, '') || '0';
    for (var i = 0; i < DATA.signals.length; i++) {
      var sid = String(DATA.signals[i].id).replace(/^0+/, '') || '0';
      if (sid === want || DATA.signals[i].id === id) return DATA.signals[i];
    }
    return null;
  }

  function padId(id) {
    var n = String(id).replace(/\D/g, '');
    return n.length < 2 ? '0' + n : n;
  }

  function normalize(s) {
    return String(s || '').toUpperCase().trim().replace(/\s+/g, ' ');
  }

  function hexFromBuffer(buf) {
    var bytes = new Uint8Array(buf);
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }

  function sha256(text) {
    if (!window.crypto || !crypto.subtle) {
      return Promise.reject(new Error('Secure hashing is unavailable in this browser.'));
    }
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(hexFromBuffer);
  }

  function setSoundUi() {
    soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundBtn.textContent = soundOn ? 'Sound on' : 'Sound off';
  }

  function tone(freq, dur, type, vol) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(vol || 0.04, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur + 0.02);
    } catch (e) {}
  }

  function successSound() {
    tone(520, 0.09, 'sine', 0.035);
    setTimeout(function () { tone(780, 0.14, 'sine', 0.03); }, 80);
  }

  function failSound() {
    tone(160, 0.12, 'square', 0.025);
  }

  function renderStats() {
    var total = playable().length;
    $('#statSolved').textContent = solvedCount() + ' / ' + total;
    $('#statStreak').textContent = String(store.streak | 0);
    $('#statRank').textContent = rankTitle();
  }

  function renderBoard(justId) {
    grid.innerHTML = '';
    DATA.signals.forEach(function (sig) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'panel';
      btn.setAttribute('role', 'listitem');
      btn.dataset.id = sig.id;
      var unlocked = isUnlocked(sig);
      var solved = !!store.solved[sig.id];
      if (sig.upcoming) {
        btn.classList.add('upcoming');
        btn.disabled = true;
        btn.innerHTML = '<span class="id">SIGNAL ' + padId(sig.id) + '</span><b>NO SIGNAL</b><span class="meta"><span>STANDBY</span><span>LOCKED</span></span>';
      } else if (!unlocked && !solved) {
        btn.classList.add('locked');
        btn.disabled = true;
        btn.innerHTML = '<span class="id">SIGNAL ' + padId(sig.id) + '</span><b>NO SIGNAL</b><span class="meta"><span>LOCKED</span><span>DIFF ' + (sig.difficulty || '') + '</span></span>';
      } else {
        if (solved) btn.classList.add('solved');
        if (justId && justId === sig.id) btn.classList.add('just');
        btn.innerHTML = '<span class="id">SIGNAL ' + padId(sig.id) + '</span><b>' + escapeHtml(sig.title) + '</b><span class="meta"><span>' + (solved ? 'CRACKED' : 'OPEN') + '</span><span>DIFF ' + (sig.difficulty || '') + '</span></span>';
        btn.addEventListener('click', function () { openSignal(sig.id, true); });
      }
      grid.appendChild(btn);
    });
    renderStats();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function showBoard(justId) {
    current = null;
    puzzleView.hidden = true;
    puzzleView.classList.remove('on');
    boardView.hidden = false;
    boardView.classList.add('on');
    renderBoard(justId);
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  }

  function shareText(sig) {
    return 'SIGNAL ' + padId(sig.id) + ' cracked on the X-COMIX Arcade ' + LIVE + '?s=' + padId(sig.id);
  }

  function openSignal(id, push) {
    var sig = findSignal(id);
    if (!sig) {
      showBoard();
      return;
    }
    if (sig.upcoming) {
      showBoard();
      return;
    }
    current = sig;
    boardView.hidden = true;
    boardView.classList.remove('on');
    puzzleView.hidden = false;
    puzzleView.classList.add('on');
    $('#pKicker').textContent = 'SIGNAL ' + padId(sig.id);
    $('#pTitle').textContent = sig.title;
    $('#pDiff').textContent = 'DIFFICULTY ' + (sig.difficulty || '');
    $('#pText').textContent = sig.text;
    answerInput.value = '';
    answerInput.disabled = !!store.solved[sig.id];
    if (store.solved[sig.id]) answerInput.placeholder = 'CRACKED';
    $('#transmitBtn').disabled = !!store.solved[sig.id];
    hintBtn.disabled = !!store.hints[sig.id] || !!store.solved[sig.id];
    hintBtn.textContent = store.hints[sig.id] ? 'HINT USED' : 'HINT';
    if (store.hints[sig.id]) {
      hintText.hidden = false;
      hintText.textContent = sig.hint;
    } else {
      hintText.hidden = true;
      hintText.textContent = '';
    }
    statusMsg.className = 'msg';
    if (store.solved[sig.id]) {
      statusMsg.classList.add('ok');
      statusMsg.textContent = 'Panel is live.';
      shareBox.hidden = false;
      shareLine.textContent = shareText(sig);
    } else {
      statusMsg.textContent = isUnlocked(sig) ? 'Transmit when you have it.' : 'Opened from a direct link.';
      shareBox.hidden = true;
      shareLine.textContent = '';
    }
    if (push !== false && history.replaceState) {
      history.replaceState(null, '', location.pathname + '?s=' + padId(sig.id));
    }
    if (!store.solved[sig.id]) {
      setTimeout(function () { answerInput.focus(); }, 40);
    }
  }

  function bumpStreak() {
    var today = todayStamp();
    if (store.lastDay === today) return;
    if (store.lastDay === yesterdayStamp()) store.streak = (store.streak | 0) + 1;
    else store.streak = 1;
    store.lastDay = today;
  }

  function markWrong() {
    statusMsg.className = 'msg bad';
    statusMsg.textContent = 'No lock. Check the panel and try again.';
    answerForm.classList.remove('shake', 'flicker');
    void answerForm.offsetWidth;
    answerForm.classList.add('shake', 'flicker');
    failSound();
  }

  function markRight(sig) {
    store.solved[sig.id] = true;
    bumpStreak();
    saveStore();
    answerInput.disabled = true;
    $('#transmitBtn').disabled = true;
    hintBtn.disabled = true;
    statusMsg.className = 'msg ok';
    statusMsg.textContent = 'Signal locked. Panel is live.';
    shareBox.hidden = false;
    shareLine.textContent = shareText(sig);
    puzzleView.classList.remove('just');
    void puzzleView.offsetWidth;
    puzzleView.classList.add('just');
    successSound();
    renderStats();
  }

  answerForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!current || store.solved[current.id]) return;
    var guess = normalize(answerInput.value);
    if (!guess) {
      statusMsg.className = 'msg bad';
      statusMsg.textContent = 'Type an answer before you transmit.';
      return;
    }
    var sig = current;
    sha256(guess).then(function (hash) {
      if (hash === sig.answerHash) markRight(sig);
      else markWrong();
    }).catch(function () {
      statusMsg.className = 'msg bad';
      statusMsg.textContent = 'This browser cannot check the answer right now.';
    });
  });

  hintBtn.addEventListener('click', function () {
    if (!current || store.hints[current.id]) return;
    store.hints[current.id] = true;
    saveStore();
    hintText.hidden = false;
    hintText.textContent = current.hint;
    hintBtn.disabled = true;
    hintBtn.textContent = 'HINT USED';
  });

  $('#backBtn').addEventListener('click', function () {
    showBoard(current && store.solved[current.id] ? current.id : null);
  });

  $('#copyBtn').addEventListener('click', function () {
    var text = shareLine.textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        $('#copyBtn').textContent = 'COPIED';
      }).catch(function () {
        $('#copyBtn').textContent = 'COPY FAILED';
      });
    } else {
      $('#copyBtn').textContent = 'COPY FAILED';
    }
  });

  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch (e) {}
    setSoundUi();
    if (soundOn) tone(640, 0.06, 'sine', 0.03);
  });

  window.addEventListener('popstate', function () {
    var q = new URLSearchParams(location.search).get('s');
    if (q) openSignal(q, false);
    else showBoard();
  });

  setSoundUi();
  renderBoard();
  var start = new URLSearchParams(location.search).get('s');
  if (start) openSignal(start, false);
})();
