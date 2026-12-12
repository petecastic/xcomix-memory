/* X-COMIX Arcade Kit: one start screen, level select, free auto-save, hints, mute,
   back button, and the arcade token dispenser, shared by every game.
   Saving and playing are always free. No ads, no accounts, no analytics.
   Storage (this device only):
     xca-save-<id>  {level, score, lives, state, t}  -> "Continue"
     xca-prog-<id>  {u: highest unlocked level index, s:{i:stars}, b:{i:best}}
     xca-tokens     {bal, credited:[tx signatures], log:[]}
     xca-owned      {packs:{<id>:1}, skins:{<key>:1}, skin:"<key>"} */
(function(){
'use strict';
if(window.Kit)return;
var CFG=window.XC_TOKEN_CONFIG||{};
var LS={get:function(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
function $(t,cls,html){var e=document.createElement(t);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var root=(function(){var s=document.currentScript&&document.currentScript.src||'';return s?s.replace(/arcade\/kit\.js(\?.*)?$/,''):'../'})();
var embed=document.body&&document.body.classList.contains('embed');

/* ---------- sound: one mute for the whole arcade ---------- */
var ctxs=[];
(function(){var A=window.AudioContext||window.webkitAudioContext;if(!A||A.__kit)return;
 function K(o){var c=o?new A(o):new A();ctxs.push(c);if(Kit.muted)try{c.suspend()}catch(e){}return c}
 K.prototype=A.prototype;K.__kit=1;try{window.AudioContext=K;if(window.webkitAudioContext)window.webkitAudioContext=K}catch(e){}})();
function isMuted(){var m=LS.get('xca-muted');return m!==false}
function applyMute(){var m=Kit.muted;if(window.XC)XC.muted=m;
 ctxs.forEach(function(c){try{m?c.suspend():c.resume()}catch(e){}});
 [].forEach.call(document.querySelectorAll('audio,video'),function(a){a.muted=m});
 [].forEach.call(document.querySelectorAll('[data-kit-mute]'),function(b){b.textContent=m?'🔇':'🔊';b.setAttribute('aria-label',m?'Sound off. Tap for sound on':'Sound on. Tap to mute')});
 if(Kit.onMute)try{Kit.onMute(m)}catch(e){}}
function beep(f,d,type,v){if(Kit.muted)return;try{var A=window.AudioContext||window.webkitAudioContext;Kit._ac=Kit._ac||new A();var c=Kit._ac,o=c.createOscillator(),g=c.createGain();o.type=type||'square';o.frequency.value=f;g.gain.value=v||.06;o.connect(g);g.connect(c.destination);var t=c.currentTime;g.gain.exponentialRampToValueAtTime(.0001,t+(d||.08));o.start(t);o.stop(t+(d||.08))}catch(e){}}

var Kit=window.Kit={root:root,ls:LS,muted:isMuted(),beep:beep,cfg:CFG};
Kit.setMuted=function(m){Kit.muted=!!m;LS.set('xca-muted',Kit.muted);if(window.XC)try{XC.set('muted',Kit.muted)}catch(e){}applyMute()};
Kit.muteButton=function(){var b=$('button','kit-b kit-mute');b.type='button';b.setAttribute('data-kit-mute','');b.onclick=function(e){e.stopPropagation();Kit.setMuted(!Kit.muted);beep(660)};setTimeout(applyMute,0);return b};

/* ---------- tokens (shared across every game) ---------- */
function tokState(){var t=LS.get('xca-tokens');if(!t||typeof t.bal!=='number')t={bal:0,credited:[],log:[]};return t}
Kit.shopOn=function(){return !!(CFG.ENABLED&&CFG.ARCADE_WALLET&&CFG.DKORN_PER_STACK>0&&CFG.TOKENS_PER_STACK>0)};
Kit.tokens={
 get:function(){return tokState().bal},
 add:function(n,why,sig){var t=tokState();if(sig){if(t.credited.indexOf(sig)>=0)return false;t.credited.push(sig)}t.bal+=n;t.log.unshift({n:n,why:why||'',t:Date.now()});t.log=t.log.slice(0,30);LS.set('xca-tokens',t);paintChips();return true},
 spend:function(n,why){var t=tokState();if(t.bal<n)return false;t.bal-=n;t.log.unshift({n:-n,why:why||'',t:Date.now()});t.log=t.log.slice(0,30);LS.set('xca-tokens',t);paintChips();return true},
 credited:function(sig){return tokState().credited.indexOf(sig)>=0}
};
function owned(){var o=LS.get('xca-owned');if(!o||typeof o!=='object')o={};o.packs=o.packs||{};o.skins=o.skins||{};return o}
Kit.owned=owned;
Kit.setOwned=function(o){LS.set('xca-owned',o)};
function paintChips(){var b=Kit.tokens.get();[].forEach.call(document.querySelectorAll('[data-kit-tokens]'),function(e){e.textContent='🪙 '+b})}
Kit.tokenChip=function(cls){var a=$('button',cls||'kit-b kit-tok');a.type='button';a.setAttribute('data-kit-tokens','');a.setAttribute('aria-label','Arcade tokens. Open the token machine');a.textContent='🪙 '+Kit.tokens.get();a.onclick=function(e){e.preventDefault();e.stopPropagation();Kit.dispenser()};return a};
window.addEventListener('storage',function(e){if(e.key==='xca-tokens')paintChips()});

/* ---------- Dkorn hat / vest / cable colors (on-model: antlers never change) ---------- */
Kit.SKINS=[
 {key:'stock',name:'Stock yellow hat',hat:null,vest:null,cable:null,free:1},
 {key:'safety-orange',name:'Safety-orange hat',hat:24},
 {key:'night-blue',name:'Night-shift blue hat',hat:210},
 {key:'philly-green',name:'Philly green hat + vest',hat:140,vest:140},
 {key:'krampus-red',name:'Krampus red hat + cable',hat:355,cable:355},
 {key:'storm-cyan',name:'Storm cyan cable + vest',vest:185,cable:185}
];
Kit.skin=function(){var o=owned();var k=o.skin||'stock';for(var i=0;i<Kit.SKINS.length;i++)if(Kit.SKINS[i].key===k)return Kit.SKINS[i];return Kit.SKINS[0]};

/* ---------- overlay helper ---------- */
var ov=null;
function overlay(html,cls){if(!ov){ov=$('div','kit-ov');ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');document.body.appendChild(ov)}
 ov.className='kit-ov'+(cls?' '+cls:'');ov.innerHTML=html;ov.hidden=false;var f=ov.querySelector('[data-focus]')||ov.querySelector('button');if(f)try{f.focus({preventScroll:true})}catch(e){}return ov}
function closeOv(){if(ov){ov.hidden=true;ov.innerHTML=''}}
Kit.closeOverlay=closeOv;
Kit.overlayOpen=function(){return !!(ov&&!ov.hidden)};

var toastEl=null,toastT=0;
Kit.toast=function(msg,ms){if(!toastEl){toastEl=$('div','kit-toast');toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');document.body.appendChild(toastEl)}toastEl.textContent=msg;toastEl.hidden=false;toastEl.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(function(){toastEl.style.opacity=0;setTimeout(function(){toastEl.hidden=true},300)},ms||3200)};

/* ---------- the game wrapper ---------- */
Kit.create=function(o){document.body.classList.add('kit-game');setTimeout(remeasure,0);
 var id=o.id,N=o.levels||10,B=o.bonus==null?5:o.bonus,saveKey='xca-save-'+id,progKey='xca-prog-'+id;
 var g={id:id,level:0,levels:N,bonus:B,misses:0,playing:false,levelStartScore:0};
 function prog(){var p=LS.get(progKey);if(!p||typeof p!=='object')p={u:0,s:{},b:{}};p.s=p.s||{};p.b=p.b||{};return p}
 function packOwned(){return !!owned().packs[id]}
 function total(){return N+(B&&packOwned()?B:0)}
 function name(i){return o.levelName?o.levelName(i):('Level '+(i+1))}
 g.prog=prog;g.total=total;g.name=name;
 g.getSave=function(){var s=LS.get(saveKey);return s&&typeof s.level==='number'?s:null};
 g.save=function(extra){var s={level:g.level,score:o.getScore?o.getScore():0,lives:o.getLives?o.getLives():null,state:null,t:Date.now()};
  if(o.snapshot&&g.playing)try{s.state=o.snapshot()}catch(e){s.state=null}
  if(extra)for(var k in extra)s[k]=extra[k];LS.set(saveKey,s);return s};
 g.wipe=function(){LS.del(saveKey);LS.del(progKey);g.level=0};
 function autosave(){if(g.playing||g.getSave())g.save(g.playing?null:{state:(g.getSave()||{}).state||null,level:(g.getSave()||{}).level})}
 window.addEventListener('pagehide',function(){if(g.playing)g.save()});
 document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'&&g.playing)g.save()});
 setInterval(function(){if(g.playing&&!document.hidden)g.save()},15000);

 /* strip: back, level, levels, tokens, mute */
 if(o.strip!==false){
  var strip=$('div','kit-strip');
  if(!embed){var back=$('a','kit-b kit-back','← Arcade');back.href=root+'#play';back.setAttribute('data-kit-back','');strip.appendChild(back)}
  var lv=$('span','kit-lv');lv.setAttribute('aria-live','polite');strip.appendChild(lv);
  var lb=$('button','kit-b','☰ Levels');lb.type='button';lb.onclick=function(e){e.stopPropagation();g.pause&&g.pause();g.levelSelect()};strip.appendChild(lb);
  strip.appendChild(Kit.tokenChip());
  strip.appendChild(Kit.muteButton());
  var anchor=o.stripBefore?document.querySelector(o.stripBefore):null;
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(strip,anchor);else{var w=document.querySelector('.wrap')||document.body;w.insertBefore(strip,w.firstChild)}
  [].forEach.call(document.querySelectorAll('button.mute'),function(b){if(!b.hasAttribute('data-kit-mute'))b.remove()});
  [].forEach.call(document.querySelectorAll('a.back'),function(a){if(!a.hasAttribute('data-kit-back'))a.style.display='none'});
  g.paintStrip=function(){var p=prog();var st=p.s[g.level]||0;lv.innerHTML='LV <b>'+(g.level+1)+'</b>/'+total()+'<span class="kit-ln"> · '+esc(name(g.level))+'</span>'+(st?' <b>'+'★'.repeat(st)+'</b>':'')}
 } else g.paintStrip=function(){};

 g.play=function(i,resume){closeOv();g.level=Math.max(0,Math.min(total()-1,i|0));g.misses=0;g.playing=true;g.paintStrip();
  if(!resume)g.save({state:null,score:o.getScore?o.getScore():0});
  try{o.play(g.level,resume||null)}catch(e){console.error(e)}
  g.levelStartScore=o.getScore?o.getScore():0;
  if(!resume)g.save({state:null});};
 g.pause=o.pause||null;

 g.miss=function(){g.misses++;if(o.hint&&(g.misses===2||g.misses%4===0)){var h=typeof o.hint==='function'?o.hint(g.level,g.misses):o.hint;if(h)Kit.toast('💡 '+h)}};

 g.win=function(stars,score){g.playing=false;stars=Math.max(1,Math.min(3,stars|0||1));var p=prog();
  if((p.s[g.level]||0)<stars)p.s[g.level]=stars;if(score!=null&&(p.b[g.level]==null||score>p.b[g.level]))p.b[g.level]=score;
  var next=g.level+1;if(next<total()&&p.u<next)p.u=next;LS.set(progKey,p);
  var last=next>=total();
  LS.set(saveKey,{level:last?g.level:next,score:o.getScore?o.getScore():0,lives:o.getLives?o.getLives():null,state:null,t:Date.now()});
  beep(880,.12,'triangle');setTimeout(function(){beep(1320,.18,'triangle')},120);
  var s='';for(var k=1;k<=3;k++)s+=k<=stars?'<b>★</b>':'☆';
  var bonusLine=(last&&B&&!packOwned())?'<p class="kit-note">You beat all '+N+' levels! '+B+' bonus levels are in the token machine.</p>':'';
  overlay('<div class="kit-card"><h2>'+(last?'YOU BEAT IT!':'LEVEL '+(g.level+1)+' CLEAR')+'</h2><div class="kit-stars">'+s+'</div>'+(score!=null?'<p>Score <b>'+score+'</b> · Best <b>'+p.b[g.level]+'</b></p>':'')+'<p class="kit-note">Saved ✓</p>'+bonusLine+
   (last?'':'<button class="kit-go" data-a="next" data-focus>NEXT LEVEL ▶</button>')+'<div class="kit-row"><button class="kit-go alt" data-a="again">↻ Replay</button><button class="kit-go alt" data-a="levels">☰ Levels</button></div>'+(bonusLine&&Kit.shopOn()?'<button class="kit-go alt" data-a="shop">🪙 Bonus levels</button>':'')+'</div>');
  ov.onclick=function(e){var a=e.target.closest('[data-a]');if(!a)return;a=a.dataset.a;if(a==='next'){o.onNext?o.onNext(next):null;g.play(next)}else if(a==='again')g.play(g.level);else if(a==='levels')g.levelSelect();else if(a==='shop')Kit.dispenser({after:function(){g.levelSelect()}})};
 };

 g.lose=function(score,msg){g.playing=false;var cost=(CFG.COST&&CFG.COST.CONTINUE)||5;var canCont=Kit.shopOn()&&o.revive!==false;
  LS.set(saveKey,{level:g.level,score:g.levelStartScore,lives:null,state:null,t:Date.now()});
  overlay('<div class="kit-card"><h2>SO CLOSE!</h2>'+(msg?'<p>'+esc(msg)+'</p>':'')+(score!=null?'<p>Score <b>'+score+'</b></p>':'')+'<p class="kit-note">Your level is saved. Try again costs nothing.</p>'+
   '<button class="kit-go" data-a="retry" data-focus>↻ TRY LEVEL '+(g.level+1)+' AGAIN</button>'+
   (canCont?'<button class="kit-go alt" data-a="cont">🪙 Continue right here<small>keeps your level and score · '+cost+' tokens</small></button>':'')+
   '<div class="kit-row"><button class="kit-go alt" data-a="levels">☰ Levels</button>'+(embed?'':'<a class="kit-go alt" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="'+root+'#play">← Arcade</a>')+'</div></div>');
  ov.onclick=function(e){var a=e.target.closest('[data-a]');if(!a)return;a=a.dataset.a;
   if(a==='retry'){if(o.restoreScore)o.restoreScore(g.levelStartScore);g.play(g.level)}
   else if(a==='levels')g.levelSelect();
   else if(a==='cont'){var go=function(){if(Kit.tokens.spend(cost,'continue '+id)){closeOv();g.playing=true;if(o.revive)o.revive();else g.play(g.level)}else Kit.dispenser({need:cost,after:function(){g.lose(score,msg)}})};go()}};
 };

 g.levelSelect=function(){var p=prog(),t=total(),cells='';
  for(var i=0;i<N+B;i++){var bonus=i>=N,lock=bonus?!packOwned():i>p.u,st=p.s[i]||0;
   if(bonus&&!Kit.shopOn()&&!packOwned())continue;
   cells+='<button type="button" class="kit-cell'+(lock?' lock':'')+(bonus?' bonus':'')+(i===g.level?' cur':'')+'" data-i="'+i+'"'+(lock&&!bonus?' aria-disabled="true"':'')+' aria-label="Level '+(i+1)+(lock?' locked':'')+(st?', '+st+' stars':'')+'">'+(lock?(bonus?'🪙':'🔒'):(i+1))+'<i>'+(st?'★'.repeat(st):(lock?'':'·'))+'</i></button>'}
  var packLine=B?(packOwned()?'':(Kit.shopOn()?'<p class="kit-note">🪙 '+B+' bonus levels: '+((CFG.COST&&CFG.COST.BONUS_PACK)||25)+' tokens</p>':'<p class="kit-note">Bonus level packs: coming soon</p>')):'';
  overlay('<div class="kit-card"><h2>LEVELS</h2><div class="kit-grid">'+cells+'</div>'+packLine+'<p class="kit-note">Beat a level to open the next. Progress saves on this device.</p><button class="kit-go alt" data-a="back" data-focus>◀ Back</button></div>');
  ov.onclick=function(e){var b=e.target.closest('[data-i]');if(b){var i=+b.dataset.i;if(i>=N&&!packOwned()){g.buyPack();return}if(i>p.u&&i<N){Kit.toast('🔒 Beat level '+i+' first');return}g.play(i);return}
   if(e.target.closest('[data-a="back"]'))g.start()};
 };
 g.buyPack=function(){var cost=(CFG.COST&&CFG.COST.BONUS_PACK)||25;if(!Kit.shopOn()){Kit.dispenser();return}
  if(Kit.tokens.spend(cost,'bonus pack '+id)){var ow=owned();ow.packs[id]=1;Kit.setOwned(ow);var p=prog();if(p.u<N)p.u=Math.max(p.u,N);LS.set(progKey,p);Kit.toast('🎉 '+B+' bonus levels unlocked');g.levelSelect()}
  else Kit.dispenser({need:cost,after:g.levelSelect})};

 g.start=function(){g.playing=false;var s=g.getSave(),p=prog();var has=!!(s&&(s.level>0||s.state||(s.score|0)>0||Object.keys(p.s).length));
  var how=(o.how||[]).slice(0,3).map(function(l){return '<li>'+esc(l)+'</li>'}).join('');
  overlay('<div class="kit-card">'+(o.img?'<img class="kit-art" src="'+esc(o.img)+'" alt="">':'')+'<h2>'+esc(o.name)+'</h2><ul class="kit-how">'+how+'</ul>'+(o.extra?(typeof o.extra==='function'?o.extra():o.extra):'')+
   (has?'<button class="kit-go" data-a="cont" data-focus>▶ CONTINUE<small>Level '+(s.level+1)+(s.score?' · score '+s.score:'')+'</small></button>':'<button class="kit-go" data-a="play" data-focus>▶ START</button>')+
   '<div class="kit-row"><button class="kit-go alt" data-a="levels">☰ Levels</button>'+(has?'<button class="kit-go alt" data-a="new">✚ New game</button>':'')+'</div>'+
   '<p class="kit-note">Free to play. Progress saves by itself.</p></div>');
  ov.onclick=function(e){if(o.onStartClick&&o.onStartClick(e))return;var a=e.target.closest('[data-a]');if(!a)return;a=a.dataset.a;
   if(a==='play')g.play(0);
   else if(a==='cont'){if(o.restoreScore)o.restoreScore(s.score|0);if(o.restoreLives&&s.lives!=null)o.restoreLives(s.lives);g.play(s.level,s.state&&o.snapshot?s.state:null)}
   else if(a==='levels')g.levelSelect();
   else if(a==='new')g.confirmNew()};
  g.paintStrip();
 };
 g.confirmNew=function(){overlay('<div class="kit-card"><h2>NEW GAME?</h2><p>This wipes your saved level, stars and best scores for '+esc(o.name)+'. Tokens and extras stay.</p><button class="kit-go warn" data-a="wipe">Yes, wipe my save</button><button class="kit-go alt" data-a="keep" data-focus>No, keep it</button></div>');
  ov.onclick=function(e){var a=e.target.closest('[data-a]');if(!a)return;if(a.dataset.a==='wipe'){g.wipe();if(o.restoreScore)o.restoreScore(0);Kit.toast('Save wiped. Fresh start!');g.start()}else g.start()}};

 var s0=g.getSave();if(s0)g.level=Math.min(s0.level|0,total()-1);
 g.paintStrip();
 if(o.autoStart!==false)setTimeout(g.start,0);
 Kit.game=g;return g;
};

/* ---------- the token machine ---------- */
var walletLoading=null;
function loadWallet(){if(window.XCWallet)return Promise.resolve(window.XCWallet);if(walletLoading)return walletLoading;
 walletLoading=new Promise(function(res,rej){var s=document.createElement('script');s.src=root+'arcade/token-wallet.js';s.onload=function(){window.XCWallet?res(window.XCWallet):rej(new Error('wallet code missing'))};s.onerror=function(){rej(new Error('wallet code missing'))};document.head.appendChild(s)});return walletLoading}
Kit.dispenser=function(opt){opt=opt||{};var on=Kit.shopOn(),bal=Kit.tokens.get();
 var per=CFG.TOKENS_PER_STACK,dk=CFG.DKORN_PER_STACK;
 var sel=Kit.skin().key,ow=owned(),skinCost=(CFG.COST&&CFG.COST.SKIN)||15;
 var skins=Kit.SKINS.map(function(s){var have=s.free||ow.skins[s.key];return '<button type="button" class="tm-skin'+(s.key===sel?' on':'')+'" data-skin="'+s.key+'" '+(!on&&!have?'disabled':'')+'><span class="sw" style="--h:'+(s.hat==null?48:s.hat)+'"></span>'+esc(s.name)+(have?'':' · 🪙'+skinCost)+'</button>'}).join('');
 overlay('<div class="kit-card tm"><div class="tm-top"><span class="tm-mq">EASY PAY. CLICK CLICK.</span><small>DKORN\'S TOKEN MACHINE</small></div>'+
  '<div class="tm-face"><img class="tm-dk" src="'+root+'arcade/dkorn-art/'+'dkorn_machine.jpg" alt="Dkorn, the antlered ape-moose in his yellow hard hat, minding the machine" onerror="this.remove()">'+
  '<div class="tm-count" aria-live="polite"><small>YOUR TOKENS</small><b id="tmBal">'+bal+'</b></div>'+
  (on?'<p class="tm-rate">1 stack = '+esc(dk)+' DKORN → '+esc(per)+' tokens</p>':'<p class="tm-rate">COMING SOON</p>')+
  '<button class="tm-go" data-a="get" '+(on?'':'disabled')+' data-focus>'+(on?'GET TOKENS':'COMING SOON')+'</button>'+
  '<p class="tm-msg" id="tmMsg">'+(on?(opt.need?'You need '+opt.need+' tokens for that.':'Double-tap the big button: click click. Approve in your wallet, and the tokens drop.'):'The token machine is still being built. Saving and every game stay free.')+'</p>'+
  '<div class="tm-tray" id="tmTray" aria-hidden="true"></div></div>'+
  '<details class="tm-extras"><summary>Spend tokens: Dkorn hat colors</summary><p class="kit-note">Only the hard hat, vest and cable change color. The antlers never come off.</p><div class="tm-skins">'+skins+'</div></details>'+
  '<button class="kit-go alt" data-a="close">'+(opt.after?'◀ Back to the game':'◀ Close')+'</button></div>','tm-ov');
 ov.onclick=function(e){var a=e.target.closest('[data-a]'),sk=e.target.closest('[data-skin]');
  if(sk){var k=sk.dataset.skin,o2=owned(),sd=null;Kit.SKINS.forEach(function(x){if(x.key===k)sd=x});if(!sd)return;
   if(!sd.free&&!o2.skins[k]){if(!on)return;if(!Kit.tokens.spend(skinCost,'skin '+k)){msg('You need '+skinCost+' tokens for that color.');return}o2.skins[k]=1}
   o2.skin=k;Kit.setOwned(o2);if(Kit.onSkin)try{Kit.onSkin(sd)}catch(_){}Kit.dispenser(opt);return}
  if(!a)return;a=a.dataset.a;
  if(a==='close'){closeOv();if(opt.after)opt.after();return}
  if(a==='get'&&on){var bt=e.target.closest('button'),now=Date.now();click();burst(bt);
   if(armedAt&&now-armedAt<1200){armedAt=0;bt.classList.remove('armed');buy(bt)}else{armedAt=now;bt.classList.add('armed');msg('Tap again to get tokens. Click click!');setTimeout(function(){if(armedAt===now){armedAt=0;bt.classList.remove('armed');msg('Double-tap the button: click click.')}},1200)}}};
 var armedAt=0;
 function msg(t){var m=document.getElementById('tmMsg');if(m)m.textContent=t}
 function buy(btn){btn.disabled=true;msg('Opening your wallet…');
  loadWallet().then(function(W){return W.buyStack(CFG,{status:msg})}).then(function(r){
   if(Kit.tokens.add(CFG.TOKENS_PER_STACK,'stack',r.signature)){dropCoins(CFG.TOKENS_PER_STACK);msg('Got it! '+CFG.TOKENS_PER_STACK+' tokens dropped in the tray.')}else msg('That one was already counted.');
   btn.disabled=false}).catch(function(err){btn.disabled=false;msg(err&&err.friendly||'Nothing was sent. Try again when you are ready.')})}
};
Kit.dropCoins=dropCoins;
/* "Easy Pay. Click click." Each tap on the big button pops a comic CLICK! burst and a crisp click. */
function click(){beep(2600,.016,'square',.09);setTimeout(function(){beep(1300,.022,'square',.06)},26)}
function burst(btn){if(!btn||!btn.parentNode)return;var b=document.createElement('span');b.className='tm-burst';b.textContent='CLICK!';b.style.left=(18+Math.random()*64)+'%';b.style.setProperty('--r',(Math.random()*24-12)+'deg');btn.parentNode.appendChild(b);setTimeout(function(){b.remove()},700)}
Kit.click=click;Kit.burst=burst;
function dropCoins(n){var tray=document.getElementById('tmTray'),bal=document.getElementById('tmBal');var end=Kit.tokens.get(),startN=Math.max(0,end-n),shown=Math.min(n,24);
 for(var i=0;i<shown;i++)(function(i){setTimeout(function(){if(!tray)return;var c=$('i','tm-coin');c.style.left=(8+Math.random()*84)+'%';c.style.animationDelay='0s';tray.appendChild(c);beep(1500+Math.random()*500,.05,'triangle',.05);setTimeout(function(){beep(900,.04,'square',.03)},180);if(tray.children.length>30)tray.removeChild(tray.firstChild)},i*90)})(i);
 var t0=performance.now(),dur=Math.max(600,shown*90);(function tick(){var k=Math.min(1,(performance.now()-t0)/dur);if(bal)bal.textContent=Math.round(startN+(end-startN)*k);if(k<1)requestAnimationFrame(tick);else paintChips()})()}

/* chip in the arcade bar */
function barChip(){var bar=document.getElementById('xcbar')||document.querySelector('header.top');if(!bar||bar.querySelector('.xc-tok'))return;var c=Kit.tokenChip('xc-tok');var clk=bar.querySelector('.xc-clk,.clk');if(clk)bar.insertBefore(c,clk);else bar.appendChild(c)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(barChip,0)});else setTimeout(barChip,0);
window.addEventListener('load',barChip);
function remeasure(){var bar=document.getElementById('xcbar');if(!bar)return;var h=bar.offsetHeight;if(h){document.documentElement.style.setProperty('--xcbar-h',h+'px');bar.style.setProperty('--xcbar-h',h+'px')}}
Kit.remeasure=remeasure;
var st=document.querySelector('link[href$="arcade/kit.css"]');if(!st){st=document.createElement('link');st.rel='stylesheet';st.href=root+'arcade/kit.css';document.head.appendChild(st)}
st.addEventListener('load',remeasure);window.addEventListener('load',remeasure);window.addEventListener('resize',remeasure);setTimeout(remeasure,50);
})();
