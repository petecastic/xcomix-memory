/* DkornSave: preview-only "Save my game" for the X-COMIX arcade.
   Free during preview. localStorage only: no wallet, no network, no on-chain calls.
   API: offer(id,getState,o) | resume(id,apply,o) | button(id,getState,o) | has/peek/clear(id) */
window.DkornSave=(function(){
 var PRE='dkorn-save-',V=1,COST=5,sty,root,toast,tt;
 function key(id){return PRE+id}
 function peek(id){var raw,d;try{raw=localStorage.getItem(key(id));if(!raw)return null;d=JSON.parse(raw)}catch(e){clear(id);return null}
  if(!d||d.v!==V||d.game!==id||!d.state||typeof d.state!=='object'||typeof d.t!=='number'){clear(id);return null}return d}
 function has(id){return !!peek(id)}
 function clear(id){try{localStorage.removeItem(key(id))}catch(e){}}
 function put(id,state,sum){try{localStorage.setItem(key(id),JSON.stringify({v:V,game:id,t:Date.now(),sum:String(sum||''),cost:COST,state:state}));return true}catch(e){return false}}
 function ago(t){var m=Math.max(0,Math.round((Date.now()-t)/60000));return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'}
 function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 function css(){if(sty)return;sty=document.createElement('style');sty.textContent=
  '#dks{position:fixed;inset:0;z-index:100;background:#000d;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto;font:600 14px/1.35 system-ui,sans-serif;color:#fff}#dks[hidden]{display:none}'+
  '#dks .bx{background:#1b1b2b;border:4px solid #000;outline:3px solid #ffd400;border-radius:16px;padding:16px;max-width:340px;width:100%;text-align:center;box-shadow:6px 6px 0 #ff2e63}'+
  '#dks h2{margin:0;font:900 24px/1.05 Impact,"Arial Black",sans-serif;color:#ffd400;-webkit-text-stroke:1px #000;letter-spacing:.5px}'+
  '#dks .tk{color:#2ee6ff;font-weight:800;margin:4px 0 8px}#dks .sum{background:#272738;border-radius:8px;padding:7px 8px;margin:6px 0;color:#ffd400;font-weight:800}'+
  '#dks .fr{background:#7dff9a;color:#000;border:2px solid #000;border-radius:8px;padding:6px;margin:8px 0;font-weight:900}#dks p{margin:4px 0;color:#ccd}'+
  '#dks button{display:block;width:100%;margin-top:9px;font:800 15px system-ui;padding:12px;border:3px solid #000;border-radius:10px;background:#272738;color:#fff;cursor:pointer;touch-action:manipulation}'+
  '#dks button.go{background:#ffd400;color:#000}#dks button.del{background:none;border:0;color:#ff7a9a;font-size:13px;padding:8px;text-decoration:underline}'+
  '#dkb{position:fixed;left:8px;bottom:10px;z-index:40;padding:5px 10px;font:900 13px system-ui;border-radius:20px;background:#2ee6ff;color:#000;border:3px solid #000;box-shadow:2px 2px 0 #000;cursor:pointer}#dkb.dim{opacity:.55}#dkb[hidden]{display:none}'+
  '#dkt{position:fixed;left:50%;bottom:56px;transform:translateX(-50%);z-index:101;background:#ffd400;color:#000;border:3px solid #000;border-radius:12px;padding:8px 14px;font:900 14px system-ui;max-width:90vw;text-align:center;box-shadow:3px 3px 0 #000}#dkt[hidden]{display:none}';
  document.head.appendChild(sty);root=document.createElement('div');root.id='dks';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.appendChild(root);
  toast=document.createElement('div');toast.id='dkt';toast.hidden=true;document.body.appendChild(toast)}
 function say(m){css();toast.textContent=m;toast.hidden=false;clearTimeout(tt);tt=setTimeout(function(){toast.hidden=true},2600)}
 function show(html,o,onClose){css();root.innerHTML='<div class="bx">'+html+'</div>';root.hidden=false;if(o&&o.onOpen)try{o.onOpen()}catch(e){}
  root.close=function(){root.hidden=true;root.innerHTML='';if(o&&o.onClose)try{o.onClose()}catch(e){}if(onClose)onClose()};return root}
 function bind(sel,fn){var b=root.querySelector(sel);if(b)b.onclick=fn}
 /* confirm screen. getState() returns {state,summary} or {error:'why not'} */
 function offer(id,getState,o){o=o||{};css();var r;try{r=getState()}catch(e){r={error:'Could not read the game right now.'}}
  if(!r||r.error||!r.state){say((r&&r.error)||'Nothing to save yet.');return false}
  var old=peek(id);
  show('<h2>Save my game: '+COST+' coins</h2><div class="tk">$DKORN arcade token</div><div class="sum">'+esc(r.summary||'Your progress')+'</div>'+
   '<div class="fr">Free during preview, tokens coming soon</div><p>Saved coins are burned.</p><p>Saves may be removed if invalid.</p><p>Bragging rights only. No prizes.</p>'+
   '<button type="button" class="go" data-a="ok">Save my game</button><button type="button" data-a="no">Not now</button>'+
   (old?'<p style="font-size:12px;margin-top:10px">Replaces your save from '+ago(old.t)+': '+esc(old.sum)+'</p><button type="button" class="del" data-a="del">Delete saved game</button>':''),o);
  bind('[data-a=ok]',function(){var ok=put(id,r.state,r.summary);root.close();say(ok?'Game saved. Continue it any time.':'Could not save on this device.')});
  bind('[data-a=no]',function(){root.close()});
  bind('[data-a=del]',function(){clear(id);root.close();say('Saved game deleted.')});
  return true}
 /* "Continue saved game" prompt for game start. apply(state) restores it. Returns true if prompt shown. */
 function resume(id,apply,o){o=o||{};if(document.body.classList.contains('embed'))return false;var d=peek(id);if(!d)return false;
  show('<h2>Continue saved game?</h2><div class="sum">'+esc(d.sum||'Saved progress')+'</div><p>Saved '+ago(d.t)+'</p>'+
   '<button type="button" class="go" data-a="go">Continue saved game</button><button type="button" data-a="new">Start fresh</button><button type="button" class="del" data-a="del">Delete saved game</button>',o);
  bind('[data-a=go]',function(){var ok=true;try{apply(d.state)}catch(e){ok=false}root.close();if(!ok){clear(id);say('That save was not valid, so it was removed.')}else say('Saved game loaded.')});
  bind('[data-a=new]',function(){root.close()});
  bind('[data-a=del]',function(){var b=root.querySelector('[data-a=del]');if(b.dataset.s){clear(id);root.close();say('Saved game deleted.')}else{b.dataset.s=1;b.textContent='Tap again to delete the save'}});
  return true}
 /* small floating button. o.el = use your own button; o.can() = false dims it (o.hide hides it instead) */
 function button(id,getState,o){o=o||{};if(document.body.classList.contains('embed'))return null;css();var b=o.el;
  if(!b){b=document.createElement('button');b.id='dkb';b.type='button';b.textContent='💾 Save';document.body.appendChild(b)}
  b.onclick=function(e){e.stopPropagation();offer(id,getState,o)};
  if(o.can)setInterval(function(){var c=false;try{c=!!o.can()}catch(e){}b.classList.toggle('dim',!c);if(o.hide)b.hidden=!c},250);
  return b}
 return{offer:offer,resume:resume,button:button,has:has,peek:peek,clear:clear,COST:COST}})();
