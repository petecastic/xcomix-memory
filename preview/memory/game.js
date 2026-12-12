const CAST=[["pete","Pete","Hold on, I had an idea for that."],["cap","Cap","Ooh, what does THIS button do?"],["pepper","Pepper","Acceptable. Barely."],["spanky","Spanky","I SAW that coming!"],["morgan","Morgan","Easy. Next."],["overmind","Overmind","As I calculated."],["krampus","Krampus","Flex for the pair! 💪"],["ivy","Ivy","Sketching this moment."],["aria","Aria","Some memories never fade."],["lumos","Lumos","A little light helps."],["bear","Bear","Woof! Good find! 🐾"],["bitboyjay","BitBoyJay","Pair secured. Bullish."],["dusty","Dusty","Thumbs up, legend! 👍"]];
const BUCKY_IMG='../../arcade/art/bucky.jpg';
const MODES={easy:{n:6,cols:3},medium:{n:8,cols:4},hard:{n:12,cols:4},blitz:{n:8,cols:4,time:45,add:3,rule:'Blitz! 45 seconds. Every match adds 3 seconds.'}};
const STAGES=[
 {name:'Warm-Up',n:4,cols:4},
 {name:'Pair Up',n:6,cols:4},
 {name:'Beat the Clock',n:6,cols:4,time:40,rule:'Timed: 40 seconds. Every match adds 2 seconds.'},
 {name:'Goose on the Loose',n:8,cols:4,bucky:1,rule:'Bucky the Goose hides in the deck. Flip him and he honks and scrambles two hidden cards.'},
 {name:'Shuffle Shift',n:8,cols:4,shuffle:5,rule:'Every 5 moves the hidden cards swap places. Pay attention.'},
 {name:"BOSS: Bucky's Pond",n:8,cols:4,bucky:2,time:70,boss:1,rule:'Two geese and a 70 second clock. Matches add 2 seconds.'},
 {name:'Look Fast',n:10,cols:5,preview:2.5,rule:'All the cards flash face up for 2.5 seconds at the start.'},
 {name:'Pond Rush',n:10,cols:5,time:70,shuffle:6,rule:'70 seconds, and the cards shuffle every 6 moves.'},
 {name:'Honk Hour',n:12,cols:4,bucky:2,preview:3,rule:'Two geese. Cards flash for 3 seconds first.'},
 {name:'Moving Day',n:12,cols:4,time:100,shuffle:4,rule:'100 seconds. The cards shuffle every 4 moves.'},
 {name:'Full Crew',n:13,cols:5,bucky:1,shuffle:6,preview:3,rule:'The whole crew, a goose, and a shuffle every 6 moves.'},
 {name:"BOSS: Krampus's Revenge",n:13,cols:5,bucky:2,shuffle:4,time:130,boss:1,rule:'Two geese, a shuffle every 4 moves, 130 seconds. Matches add 2 seconds.'}];
const TWISTS=[{time:50,rule:'Today\'s twist: 50 seconds on the clock.'},{shuffle:5,rule:'Today\'s twist: cards shuffle every 5 moves.'},{bucky:1,rule:'Today\'s twist: Bucky the Goose is hiding in the deck.'},{preview:2.5,rule:'Today\'s twist: cards flash face up for 2.5 seconds.'}];
const BACKS=[['classic','Classic',0],['night','Night Shift',5],['goose','Goose',10],['gold','Gold Foil',18],['neon','Neon',28],['galaxy','Galaxy',40]];
const ORDER=['easy','medium','hard','blitz','daily'];
const RANKS=[[0,'Rookie'],[3,'Regular'],[8,'Sidekick'],[15,'Crew Captain'],[28,'Legend of Mill Street'],[45,'Memory Master']];
const $=s=>document.querySelector(s),board=$('#board');let st;
XC.muted=XC.get('muted')===true;if(!XC.embed)XC.muteBtn();
if(!XC.embed)ARC.ui();
const fx=FX.overlay(),N=FX.N,today=()=>XC.today(),rng=XC.rng,shuffle=XC.shuffle;
const ls=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const lset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const camp=()=>{const a=ls('xcm-camp',[]);while(a.length<STAGES.length)a.push(0);return a};
const starsOf=m=>ls('xcm-stars-'+m,0);
const totalStars=()=>ORDER.reduce((a,m)=>a+starsOf(m),0)+camp().reduce((a,b)=>a+b,0);
const rankOf=n=>{let r=RANKS[0],i=0;RANKS.forEach((x,j)=>{if(n>=x[0]){r=x;i=j}});return{name:r[1],next:RANKS[i+1]}};
function applyBack(){const id=ls('xcm-back','classic'),t=totalStars();const ok=BACKS.find(b=>b[0]===id&&t>=b[2])?id:'classic';board.className=ok==='classic'?'':'b-'+ok}
function drawRank(){const t=totalStars(),r=rankOf(t);$('#rank').innerHTML=`Crew rank: <b>${r.name}</b> · <i>★ ${t}</i>`+(r.next?` · ${r.next[0]-t} more ★ to ${r.next[1]}`:'');
 const c=camp();document.querySelectorAll('#modes button').forEach(b=>{const m=b.dataset.mode;b.querySelector('small').textContent=m==='camp'?c.filter(x=>x>0).length+'/'+STAGES.length:m==='blitz'||m==='daily'?'':'★'.repeat(starsOf(m))+'☆'.repeat(3-starsOf(m))});applyBack();
 if(t>=10)ARC.award('m_stars10')}
function cfgFor(mode,stage){let c;if(mode==='camp')c=Object.assign({},STAGES[stage]);else if(mode==='daily'){const r=rng('tw'+today());c=Object.assign({n:8,cols:4},TWISTS[r()*TWISTS.length|0])}else c=Object.assign({},MODES[mode]);
 c.bucky=c.bucky||0;if(c.time&&!c.add)c.add=2;const x=(c.bucky*2)+(c.shuffle?Math.round(c.n*.5):0)-(c.preview?Math.round(c.n*.3):0);c.g3=Math.round(c.n*1.7)+x;c.g2=Math.round(c.n*2.6)+x*2;return c}
function fit(){if(!st)return;const rows=Math.ceil((st.n*2+st.cfg.bucky)/st.cols);const avail=innerHeight-(XC.embed?190:330);board.style.maxWidth=Math.max(220,Math.min(520,avail/rows*st.cols))+'px'}
addEventListener('resize',fit);
function start(mode,stage){mode=mode||st?.mode||'camp';stage=stage==null?(mode==='camp'?(st&&st.mode==='camp'?st.stage:firstOpen()):0):stage;clearInterval(st?.timer);
 const cfg=cfgFor(mode,stage),n=cfg.n,cols=cfg.cols;
 const r=mode==='daily'?rng(today()):Math.random;
 const pick=shuffle(CAST.slice(),r).slice(0,n);const deck=shuffle([...pick,...pick].map(c=>({c})),r);
 for(let i=0;i<cfg.bucky;i++)deck.splice(Math.floor(r()*(deck.length+1)),0,{c:['bucky','Bucky','HONK!']});
 st={mode,stage,cfg,moves:0,found:0,n,cols,open:[],lock:false,t0:0,timer:null,score:0,combo:0,bestCombo:0,peeks:2,peeked:false,left:cfg.time||0,over:false};
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));
 board.style.setProperty('--cols',cols);board.innerHTML='';$('#win').hidden=true;$('#modal').hidden=true;
 $('#quip').textContent=mode==='camp'?`Stage ${stage+1}: ${cfg.name}`:mode==='daily'?'Daily board · '+today()+' · '+cfg.rule:cfg.rule||'Flip two cards. Find the pairs.';
 deck.forEach(({c})=>{const el=document.createElement('button');el.type='button';el.className='card'+(c[0]==='bucky'?' bucky':'');el.dataset.id=c[0];el.setAttribute('aria-label','card');
  const src=c[0]==='bucky'?BUCKY_IMG:`${window.CARDS}${c[0]}.webp`;
  el.innerHTML=`<div class="in"><div class="f back"><span>X</span><small>COMIX</small></div><div class="f front"><img src="${src}" alt="${c[1]}" loading="eager" decoding="async"><b>${c[1]}</b></div></div>`;
  if(c[0]==='bucky')el.querySelector('b').style.opacity=1;
  el.addEventListener('pointerdown',e=>{e.preventDefault();flip(el,c)});el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip(el,c)}});board.appendChild(el)});
 $('#peek').disabled=false;$('#peek').textContent='👁 Peek ×2';comboUI();hud();showBest();drawRank();fit();
 if(cfg.preview){st.lock=true;const cs=[...board.children];setTimeout(()=>cs.forEach(c=>c.classList.add('peeking')),350);setTimeout(()=>{cs.forEach(c=>c.classList.remove('peeking'));st.lock=false},350+cfg.preview*1000);$('#quip').textContent='Memorize! '+(mode==='camp'?cfg.name:'')}}
const firstOpen=()=>{const c=camp();for(let i=0;i<c.length;i++)if(!c[i])return i;return c.length-1};
function hud(){$('#moves').textContent=st.moves;const s=st.t0?Math.floor((Date.now()-st.t0)/1000):0;
 if(st.cfg.time){const left=Math.max(0,Math.ceil(st.left));$('#time').textContent=left+'s';$('.hud').classList.toggle('low',st.t0&&left<=10)}
 else{$('#time').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('.hud').classList.remove('low')}
 $('#score').textContent=st.score;return s}
function comboUI(){const c=$('#combo');if(st.combo>=2){c.innerHTML=`<b>x${Math.min(5,st.combo)}</b> ${st.combo} in a row!`;c.classList.add('hot')}else{c.classList.remove('hot');c.textContent=st.cfg.shuffle?`Shuffle in ${st.cfg.shuffle-st.moves%st.cfg.shuffle} moves`:st.combo===1?'Nice. Match again for a combo.':'Match pairs in a row for a combo'}}
function begin(){st.t0=Date.now();st.last=Date.now();st.timer=setInterval(()=>{if(st.cfg.time){const now=Date.now();st.left-=(now-st.last)/1000;st.last=now;if(st.left<=0){st.left=0;hud();lose();return}if(st.left<=10&&st.tk!==Math.ceil(st.left)){st.tk=Math.ceil(st.left);FX.tone(900,.05,{v:.04})}}hud()},200);hud()}
const centre=el=>{const r=el.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
/* move cards around with a FLIP animation */
function rearrange(fn){const all=[...board.children],hid=all.filter(c=>!c.classList.contains('up')&&!c.classList.contains('match'));if(hid.length<2)return;
 const r0=new Map(hid.map(c=>[c,c.getBoundingClientRect()])),idx=hid.map(c=>all.indexOf(c)),sh=fn(hid.slice()),out=all.slice();idx.forEach((p,i)=>out[p]=sh[i]);out.forEach(c=>board.appendChild(c));
 for(const c of hid){const a=r0.get(c),b=c.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(!dx&&!dy)continue;c.style.transition='none';c.style.transform=`translate(${dx}px,${dy}px)`;requestAnimationFrame(()=>requestAnimationFrame(()=>{c.style.transition='transform .5s cubic-bezier(.3,1.2,.5,1)';c.style.transform=''}))}
 setTimeout(()=>hid.forEach(c=>c.style.transition=''),700)}
const swap2=()=>rearrange(a=>{if(a.length<2)return a;const i=Math.random()*a.length|0;let j=Math.random()*a.length|0;if(j===i)j=(i+1)%a.length;[a[i],a[j]]=[a[j],a[i]];return a});
function maybeShuffle(){const k=st.cfg.shuffle;if(k&&st.moves>0&&st.moves%k===0&&!st.over&&st.found<st.n){st.lock=true;setTimeout(()=>{if(st.over)return;rearrange(a=>shuffle(a));$('#quip').innerHTML='<b>SHUFFLE!</b> The hidden cards moved.';FX.tone(300,.3,{type:'triangle',slide:2,v:.05});FX.buzz(30);fx.text(innerWidth/2,innerHeight*.28,'SHUFFLE!','#2ee6ff',true);setTimeout(()=>{st.lock=false},600)},200)}}
function honk(){FX.tone(330,.22,{type:'sawtooth',v:.07,slide:.6});FX.tone(300,.25,{type:'sawtooth',v:.07,slide:.55,at:.2});FX.buzz([40,50,40])}
function bucky(el){ARC.award('m_goose');el.classList.add('up');honk();st.lock=true;const[x,y]=centre(el);fx.text(x,y-30,'HONK!','#ffd400',true);
 if(st.open.length){st.moves++;st.combo=0;const[[a]]=st.open;st.open=[];comboUI();hud();setTimeout(()=>{a.classList.remove('up');el.classList.remove('up');swap2();$('#quip').innerHTML='<b>Bucky:</b> “HONK!” He scrambled two cards.';st.lock=false;maybeShuffle()},800)}
 else setTimeout(()=>{el.classList.remove('up');swap2();$('#quip').innerHTML='<b>Bucky:</b> “HONK!” He scrambled two cards.';st.lock=false},800)}
function flip(el,c){if(st.lock||st.over||el.classList.contains('up'))return;
 if(!st.t0)begin();
 if(c[0]==='bucky'){FX.noise(.04,{v:.04,freq:2500});return bucky(el)}
 el.classList.add('up');FX.noise(.04,{v:.04,freq:2500});FX.tone(520,.05,{type:'triangle',v:.03});st.open.push([el,c]);if(st.open.length<2)return;
 st.moves++;const[[a,ca],[b,cb]]=st.open;st.open=[];
 if(ca[0]===cb[0]){st.lock=true;setTimeout(()=>{st.lock=false},250);
  st.found++;st.combo++;st.bestCombo=Math.max(st.bestCombo,st.combo);const m=Math.min(5,st.combo);st.score+=100*m;if(m>=5)ARC.award('m_combo5');
  if(st.cfg.time)st.left+=st.cfg.add;
  setTimeout(()=>{a.classList.add('match','pop');b.classList.add('match','pop');
   for(const e of[a,b]){const[x,y]=centre(e);fx.burst(x,y,12+m*3,{speed:4+m*.6,life:34,colors:['#ffd400','#ff2e63','#2ee6ff','#fff']})}
   const[x,y]=centre(b);fx.text(x,y-30,'+'+(100*m),'#ffd400');if(st.cfg.time)fx.text(x,y-55,'+'+st.cfg.add+'s','#7dff5a');
   FX.arp([67+m*2,72+m*2,76+m*2].slice(0,m>1?3:2),.06,{v:.05});FX.buzz(m>1?[20,30,20]:20);
   $('#quip').innerHTML=`<b>${ca[1]}:</b> “${ca[2]}”`;comboUI();if(st.combo===3)fx.text(innerWidth/2,innerHeight*.25,'COMBO!','#ff5c8a',true);
   if(st.found===st.n)setTimeout(win,650);else maybeShuffle();hud()},180)}
 else{st.lock=true;st.combo=0;
  setTimeout(()=>{a.classList.add('nope');b.classList.add('nope');FX.tone(150,.18,{type:'sawtooth',v:.04,slide:.7});FX.buzz(25)},250);
  setTimeout(()=>{a.classList.remove('up','nope');b.classList.remove('up','nope');st.lock=false;comboUI();maybeShuffle()},750)}
 hud();comboUI()}
$('#peek').onclick=()=>{if(st.lock||st.over||st.peeks<=0)return;if(!st.t0)begin();st.peeks--;st.peeked=true;st.lock=true;
 const cards=[...board.children].filter(c=>!c.classList.contains('up'));cards.forEach(c=>c.classList.add('peeking'));FX.arp([84,88,91],.05,{type:'sine',v:.05});
 $('#peek').textContent='👁 Peek ×'+st.peeks;$('#peek').disabled=st.peeks<=0;$('#quip').textContent='Peek! Memorize fast. (Peeking caps you at 2 stars.)';
 setTimeout(()=>{cards.forEach(c=>c.classList.remove('peeking'));st.lock=false},st.n>8?1800:1300)};
const key=()=>'xcm-best-'+(st.mode==='camp'?'camp'+st.stage:st.mode)+(st.mode==='daily'?'-'+today():'');
function showBest(){const b=ls(key(),null);$('#best').textContent=b?(b.score?b.score+' pts':`${b.moves}m · ${b.secs}s`):'—'}
function stars(){const c=st.cfg;let s=1+(st.moves<=c.g2?1:0)+(st.moves<=c.g3?1:0);if(c.time&&st.left<c.time*.15&&s>1)s--;if(st.peeked)s=Math.min(s,2);return Math.max(1,s)}
function lose(){if(st.over)return;st.over=true;clearInterval(st.timer);st.lock=true;FX.arp([64,60,55,48],.12,{type:'sawtooth',v:.05});
 $('#stars').innerHTML='<i>★</i><i>★</i><i>★</i>';$('#wt').textContent="TIME'S UP!";$('#stats').textContent=`${st.found} of ${st.n} pairs · ${st.score} pts`;$('#meta').innerHTML='So close. Matches add time, so keep chaining them.';
 $('#share').hidden=true;$('#next').hidden=true;$('#maps').hidden=st.mode!=='camp';$('#maps').onclick=openMap;$('#again').textContent='Retry';$('#win').hidden=false}
function win(){if(st.over)return;st.over=true;st.won=1;clearInterval(st.timer);const secs=hud();const b=ls(key(),null),c=st.cfg;
 const star=stars(),tb=c.time?Math.round(st.left*20):Math.max(0,st.n*6-secs)*10,pb=st.peeked?0:200;st.score+=tb+pb+(c.boss?500:0);
 const rec=!b||st.score>(b.score||0);if(rec)lset(key(),{moves:st.moves,secs,score:st.score});
 const tBefore=totalStars(),before=rankOf(tBefore).name;
 if(st.mode==='camp'){const a=camp();if(star>a[st.stage]){a[st.stage]=star;lset('xcm-camp',a)}if(st.stage===5)ARC.award('m_boss1');if(st.stage===11)ARC.award('m_boss2')}
 else if(star>starsOf(st.mode))lset('xcm-stars-'+st.mode,star);
 ARC.award('m_first');if(st.mode==='daily')ARC.award('m_daily');
 const after=rankOf(totalStars()).name;drawRank();
 let streak='';if(st.mode==='daily'){let d=ls('xcm-daily-streak',null);const y=new Date();y.setDate(y.getDate()-1);const yk=y.getFullYear()+'-'+String(y.getMonth()+1).padStart(2,'0')+'-'+String(y.getDate()).padStart(2,'0');
  if(!d||d.last!==today()){const n=d&&d.last===yk?d.n+1:1;d={last:today(),n};lset('xcm-daily-streak',d)}streak=` · 🔥 Daily streak <b>${d.n}</b>`}
 const label=st.mode==='daily'?'Daily '+today():st.mode==='camp'?`Stage ${st.stage+1} (${c.name.replace('BOSS: ','')})`:st.mode[0].toUpperCase()+st.mode.slice(1);
 const text=`I cleared the X-COMIX ${label} board with ${'★'.repeat(star)}${'☆'.repeat(3-star)} in ${st.moves} moves, ${secs}s, best combo x${Math.min(5,st.bestCombo)}! 🃏 Can you beat me? #XCOMIX`;
 $('#share').hidden=false;$('#share').href='https://x.com/intent/post?text='+encodeURIComponent(text)+'&url='+encodeURIComponent('https://petecastic.github.io/xcomix-memory/memory/');
 $('#wt').textContent=c.boss?'BOSS DOWN!':star===3?'PERFECT!':'ALL MATCHED!';$('#again').textContent='Play again';
 $('#stats').innerHTML=`${st.n} pairs · ${st.moves} moves · ${secs}s<br><b style="color:#ffd400;font-size:22px">${st.score}</b> pts`+(rec?' · <b>NEW BEST!</b>':'')+(st.mode==='camp'?`<br><small>★★★ needs ${c.g3} moves or fewer</small>`:'');
 const unl=BACKS.filter(k=>k[2]>0&&k[2]>tBefore&&k[2]<=totalStars());
 $('#meta').innerHTML=`Best combo <b>x${Math.min(5,st.bestCombo)}</b>`+(st.peeked?' · peeked':' · no peeks +200')+streak+(after!==before?`<br>RANK UP: <b>${after}</b>!`:'')+(unl.length?`<br>🎴 New card back: <b>${unl.map(k=>k[1]).join(', ')}</b>`:'');
 const nb=$('#next');let nxt=null;if(st.mode==='camp'&&st.stage<STAGES.length-1)nxt=()=>start('camp',st.stage+1),nb.querySelector('span').textContent='Stage '+(st.stage+2);
 else if(st.mode!=='camp'&&st.mode!=='daily'){const nx=ORDER[ORDER.indexOf(st.mode)+1];if(nx){nxt=()=>start(nx,0);nb.querySelector('span').textContent=nx[0].toUpperCase()+nx.slice(1)}}
 nb.hidden=!nxt;nb.onclick=nxt;$('#maps').hidden=st.mode!=='camp';$('#maps').onclick=openMap;
 const S=$('#stars');S.innerHTML='<i>★</i><i>★</i><i>★</i>';$('#win').hidden=false;
 [...S.children].forEach((el,i)=>{if(i<star)setTimeout(()=>{el.classList.add('on');FX.tone(N(72+i*4),.2,{type:'triangle',v:.06});const r=el.getBoundingClientRect();fx.burst(r.left+r.width/2,r.top+r.height/2,14,{speed:5,life:34})},350+i*350)});
 setTimeout(()=>FX.arp([72,76,79,84],.09,{type:'triangle',v:.06}),300+star*350);FX.buzz([40,40,80]);fx.burst(innerWidth/2,innerHeight*.35,50,{speed:7,life:60,up:3});showBest()}
/* stage map, stage intro, card backs */
function openMap(){const a=camp(),t=totalStars();let h=`<h3>CAMPAIGN</h3><div class="meta">${a.filter(x=>x>0).length} of ${STAGES.length} cleared · ★ ${a.reduce((x,y)=>x+y,0)}/${STAGES.length*3}</div><div class="smap">`;
 STAGES.forEach((s,i)=>{const open=i===0||a[i-1]>0;h+=`<button type="button" data-i="${i}" class="${s.boss?'boss ':''}${open?'':'lock '}${a[i]?'done':''}">${open?i+1:'🔒'}<small>${'★'.repeat(a[i])}${'☆'.repeat(3-a[i])}</small></button>`});
 $('#mbody').innerHTML=h+'</div><button type="button" id="mclose">Close</button>';$('#modal').hidden=false;$('#mclose').onclick=()=>$('#modal').hidden=true;
 document.querySelectorAll('.smap button').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(b.classList.contains('lock')){$('#quip').textContent='Clear the stage before it first.';return}intro(i)})}
function intro(i){const s=cfgFor('camp',i);$('#mbody').innerHTML=`<h3>${i+1}. ${s.name}</h3><div class="rule">${s.rule||'No tricks. Just match the crew.'}</div><div class="goal">${s.n} pairs${s.bucky?` · ${s.bucky} goose`:''}<br>★ clear · ★★ ${s.g2} moves or fewer · <b>★★★ ${s.g3} moves or fewer</b><br>Peeking caps you at 2 stars.</div><div class="row"><button type="button" id="mgo" class="on">Start</button><button type="button" id="mback">Map</button></div>`;$('#modal').hidden=false;$('#mgo').onclick=()=>start('camp',i);$('#mback').onclick=openMap}
function openBacks(){const t=totalStars(),cur=ls('xcm-back','classic');$('#mbody').innerHTML=`<h3>CARD BACKS</h3><div class="meta">Unlocked with stars · you have ★ ${t}</div><div class="bk">`+BACKS.map(([id,n,need])=>`<button type="button" data-id="${id}" class="${t>=need?'':'lock'} ${cur===id?'on':''}"><div class="sw b-${id}"><div class="back" style="position:static;height:100%;border:0;box-shadow:none;border-radius:4px"></div></div>${n}<br>${t>=need?(cur===id?'In use':'Use'):'🔒 ★ '+need}</button>`).join('')+'</div><button type="button" id="mclose">Close</button>';
 $('#modal').hidden=false;$('#mclose').onclick=()=>$('#modal').hidden=true;document.querySelectorAll('.bk button').forEach(b=>b.onclick=()=>{if(b.classList.contains('lock'))return;lset('xcm-back',b.dataset.id);applyBack();openBacks()})}
$('#backsb').onclick=openBacks;
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{const m=b.dataset.mode;if(m==='camp'){openMap()}else start(m,0)});
$('#again').onclick=()=>start(st.mode,st.stage);
const first=document.body.dataset.start||'camp';start(first==='camp'?'easy':first,0);if(first==='camp'){document.querySelector('[data-mode=camp]').classList.remove('on');openMap()}
/* $DKORN save (free preview): checkpoint between stages */
const saveCan=()=>!(st.t0&&!st.over);
function saveSnap(){if(!saveCan())return{error:'Save between stages: finish or retry this board first.'};
 const a=camp(),c=st.mode==='camp'?Math.min(STAGES.length-1,st.won?st.stage+1:st.stage):firstOpen(),stars={};ORDER.forEach(m=>stars[m]=starsOf(m));
 return{state:{stage:c,camp:a,stars,back:ls('xcm-back','classic'),score:st.score},summary:'Stage '+(c+1)+': '+STAGES[c].name+' · '+a.filter(x=>x>0).length+'/'+STAGES.length+' cleared · ★ '+totalStars()}}
function applySave(s){if(!s||!Array.isArray(s.camp)||s.camp.length>STAGES.length)throw 0;
 const a=camp();s.camp.forEach((v,i)=>{if(v>a[i]&&v<=3)a[i]=v|0});lset('xcm-camp',a);
 ORDER.forEach(m=>{const v=s.stars&&s.stars[m];if(v>starsOf(m)&&v<=3)lset('xcm-stars-'+m,v|0)});
 if(BACKS.some(b=>b[0]===s.back))lset('xcm-back',s.back);
 drawRank();start('camp',Math.max(0,Math.min(STAGES.length-1,s.stage|0)))}
if(!XC.embed&&window.DkornSave){DkornSave.button('memory',saveSnap,{can:saveCan});DkornSave.resume('memory',applySave)}
