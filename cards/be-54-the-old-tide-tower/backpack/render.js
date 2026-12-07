/* BE-54 Tower Backpack renderer. Draws the card front, then adds the relics the card's
   token-bound account (TBA) holds on Base, plus the DKORN drip strip. Read-only: it only
   makes eth_call reads. Add ?preview=1,2,3,4&unlocked=0 to force a preview state. */
(function () {
  var W = 1080, H = 1350, PANEL = [48, 176, 1032, 1200], SHELF = 1046;
  var BINK = '#121426', PAPER = '#f6f1e2', COB_D = '#0e2478';

  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
  async function rpc(urls, body) {
    for (var i = 0; i < urls.length; i++) {
      try {
        var r = await fetch(urls[i], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        var j = await r.json();
        if (j.result !== undefined) return j.result;
      } catch (e) {}
    }
    throw new Error('rpc failed');
  }
  function word(n) { return BigInt(n).toString(16).padStart(64, '0'); }
  function addrWord(a) { return a.toLowerCase().replace(/^0x/, '').padStart(64, '0'); }
  async function call(cfg, to, data) { return rpc(cfg.rpc, { jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: to, data: data }, 'latest'] }); }

  async function readChain(cfg) {
    var out = { holder: null, items: [], unlocked: 0, relicsLive: !!cfg.relics.contract, dripLive: cfg.drip.stream_id !== null };
    var o = await call(cfg, cfg.card.contract, '0x6352211e' + word(cfg.card.token_id)); // ownerOf(uint256)
    out.holder = '0x' + o.slice(-40);
    if (cfg.relics.contract) {
      for (var k = 0; k < cfg.relics.items.length; k++) {
        var id = cfg.relics.items[k].id;
        var b = await call(cfg, cfg.relics.contract, '0x00fdd58e' + addrWord(cfg.tba) + word(id)); // balanceOf(address,uint256)
        if (BigInt(b) > 0n) out.items.push(id);
      }
    }
    if (cfg.drip.stream_id !== null) {
      var w = await call(cfg, cfg.drip.sablier_lockup, '0xf80e23b1' + word(cfg.drip.stream_id)); // withdrawableAmountOf(uint256)
      out.unlocked = Number(BigInt(w) / 1000000n); // DKORN has 6 decimals
    }
    return out;
  }

  function coin(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x + r + 2, y + r + 2, r, 0, Math.PI * 2); ctx.fillStyle = '#ecb83e'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#5c3e10'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + r + 2, y + r + 2, r - 5, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = '#a0701c'; ctx.stroke();
    ctx.fillStyle = '#6e4a14'; ctx.font = Math.round(r * 1.2) + 'px Bangers'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('D', x + r + 2, y + r + 3);
  }
  function plate(ctx, x0, y0, x1, y1) {
    ctx.fillStyle = BINK; ctx.fillRect(x0 + 4, y0 + 4, x1 - x0, y1 - y0);
    ctx.fillStyle = PAPER; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.lineWidth = 3; ctx.strokeStyle = BINK; ctx.strokeRect(x0 + 1.5, y0 + 1.5, x1 - x0 - 3, y1 - y0 - 3);
  }

  async function draw(canvas, cfg, state) {
    var ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    var front = await loadImg('tower_front.png');
    ctx.drawImage(front, 0, 0, W, H);
    var held = state.items;
    // jetty
    ctx.save();
    ctx.fillStyle = 'rgba(126,94,62,0.88)'; ctx.fillRect(PANEL[0], SHELF, PANEL[2] - PANEL[0], 22);
    ctx.lineWidth = 3; ctx.strokeStyle = '#322418'; ctx.strokeRect(PANEL[0], SHELF, PANEL[2] - PANEL[0], 22);
    ctx.fillStyle = 'rgba(86,62,42,0.59)'; ctx.fillRect(PANEL[0], SHELF + 22, PANEL[2] - PANEL[0], PANEL[3] - SHELF - 22);
    ctx.strokeStyle = 'rgba(52,38,26,0.67)'; for (var x = PANEL[0] + 60; x < PANEL[2]; x += 120) { ctx.beginPath(); ctx.moveTo(x, SHELF + 22); ctx.lineTo(x, PANEL[3]); ctx.stroke(); }
    for (var p = 0; p < 2; p++) { var px = p ? PANEL[2] - 150 : PANEL[0] + 150; ctx.fillStyle = 'rgba(60,44,32,0.82)'; ctx.fillRect(px - 12, SHELF + 22, 24, PANEL[3] - SHELF - 22); ctx.strokeStyle = 'rgba(36,26,18,0.9)'; ctx.strokeRect(px - 12, SHELF + 22, 24, PANEL[3] - SHELF - 22); }
    ctx.restore();
    // relics
    for (var k = 0; k < cfg.relics.items.length; k++) {
      var it = cfg.relics.items[k];
      if (held.indexOf(it.id) < 0) continue;
      var img = await loadImg(it.file);
      var s = it.h / img.height, w = Math.max(1, Math.round(img.width * s));
      var ix = Math.round(it.cx - w / 2), iy = Math.round(SHELF + 8 - it.h);
      ctx.save(); ctx.filter = 'blur(6px)'; ctx.fillStyle = 'rgba(10,8,6,0.51)';
      ctx.beginPath(); ctx.ellipse(ix + w / 2, SHELF + 3, w * 0.45, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.drawImage(img, ix, iy, w, it.h);
    }
    // plates
    plate(ctx, 64, 192, 372, 262);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = COB_D; ctx.font = '22px Bungee'; ctx.fillText('TOWER BACKPACK', 80, 208);
    ctx.fillStyle = BINK; ctx.font = '18px "JetBrains Mono"'; ctx.fillText(held.length + ' of ' + cfg.relics.items.length + ' relics inside', 80, 237);
    var y0 = PANEL[3] - 50, y1 = PANEL[3] - 8;
    plate(ctx, PANEL[0] + 8, y0, PANEL[2] - 8, y1);
    var cx = PANEL[0] + 20;
    for (var c = 0; c < Math.min(state.unlocked, 12); c++) { coin(ctx, cx, PANEL[3] - 46, 14); cx += 30; }
    var label = 'DKORN unlocked: ' + state.unlocked + '   ·   drip ' + cfg.drip.per_quarter + ' per quarter   ·   ' + cfg.drip.total.toLocaleString('en-US') + ' in the drip lock';
    if (!state.dripLive) label += '   ·   COMING';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = BINK; ctx.font = '17px "JetBrains Mono"'; ctx.fillText(label, cx + 8, PANEL[3] - 29);
  }

  async function main() {
    var canvas = document.getElementById('card');
    var status = document.getElementById('status');
    await Promise.all([document.fonts.load('22px Bungee'), document.fonts.load('18px "JetBrains Mono"'), document.fonts.load('16px Bangers')]);
    var cfg = await (await fetch('config.json', { cache: 'no-store' })).json();
    var q = new URLSearchParams(location.search);
    var state, note;
    if (q.has('preview') || !cfg.relics.contract) {
      var pv = q.has('preview') ? q.get('preview') : cfg.preview.items.join(',');
      state = { items: pv.split(',').filter(Boolean).map(Number), unlocked: Number(q.get('unlocked') || cfg.preview.unlocked), dripLive: cfg.drip.stream_id !== null };
      note = 'Preview. The relics and the DKORN drip are coming. Once the relics contract is live, this picture reads what the card holds straight from Base.';
    } else {
      try { state = await readChain(cfg); note = 'Live from Base. Holder of token 55: ' + state.holder + '. Card wallet: ' + cfg.tba + '.'; }
      catch (e) { state = { items: [], unlocked: 0, dripLive: false }; note = 'Could not read Base right now. Showing the tower with no relics.'; }
    }
    await draw(canvas, cfg, state);
    if (status) status.textContent = note;
    var dl = document.getElementById('download');
    if (dl) dl.addEventListener('click', function () { var a = document.createElement('a'); a.download = 'be54_tower_backpack.png'; a.href = canvas.toDataURL('image/png'); a.click(); });
  }
  main();
})();
