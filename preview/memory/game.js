const CAST=[["pete","Pete","Hold on, I had an idea for that."],["cap","Cap","Ooh, what does THIS button do?"],["pepper","Pepper","Acceptable. Barely."],["spanky","Spanky","I SAW that coming!"],["morgan","Morgan","Easy. Next."],["overmind","Overmind","As I calculated."],["krampus","Krampus","Flex for the pair! 💪"],["ivy","Ivy","Sketching this moment."],["aria","Aria","Some memories never fade."],["lumos","Lumos","A little light helps."],["bear","Bear","Woof! Good find! 🐾"],["bitboyjay","BitBoyJay","Pair secured. Bullish."],["dusty","Dusty","Thumbs up, legend! 👍"]];
/* mode: [pairs, cols] */
const MODES={easy:[6,3],medium:[8,4],hard:[12,4],blitz:[8,4],daily:[8,4]};
const ORDER=['easy','medium','hard','blitz','daily'];
const RANKS=[[0,'Rookie'],[3,'Regular'],[8,'Sidekick'],[15,'Crew Captain'],[25,'Legend of Mill Street']];
const $=s=>document.querySelector(s),board=$('#board');let st;
XC.muted=XC.get('muted')===true;if(!XC.embed)XC.muteBtn();
const fx=FX.overlay();
const today=()=>XC.today();
const rng=XC.rng,shuffle=XC.shuffle;
const starsKey=m=>'xcm-stars-'+m;
const getStars=m=>{try{return JSON.parse(localStorage.getItem(starsKey(m)))||0}catch(e){return 0}};
const totalStars=()=>ORDER.reduce((a,m)=>a+getStars(m),0);
const rankOf=n=>{let r=RANKS[0],i=0;RANKS.forEach((x,j)=>{if(n>=x[0]){r=x;i=j}});return{name:r[1],next:RANKS[i+1]}};
function drawRank(){const t=totalStars(),r=rankOf(t);$('#rank').innerHTML=`Crew rank: <b>${r.name}</b> · <i>★ ${t}</i>`+(r.next?` · ${r.next[0]-t} more ★ to ${r.next[1]}`:'');
 document.querySelectorAll('#modes button').forEach(b=>{b.querySelector('small').textContent=b.dataset.mode==='blitz'||b.dataset.mode==='daily'?'':'★'.repeat(getStars(b.dataset.mode))+'☆'.repeat(3-getStars(b.dataset.mode))})}
const par=n=>({three:Math.round(n*1.6),two:Math.round(n*2.4)});
function fit(){if(!st)return;const rows=Math.ceil(st.n*2/st.cols);const avail=innerHeight-(XC.embed?190:330);const w=Math.max(200,Math.min(520,avail/rows*st.cols));board.style.maxWidth=w+'px'}
addEventListener('resize',fit);
function start(mode){mode=mode||st?.mode||'easy';const[n,cols]=MODES[mode];clearInterval(st?.timer);
 const r=mode==='daily'?rng(today()):Math.random;
 const pick=shuffle(CAST.slice(),r).slice(0,n);const deck=shuffle([...pick,...pick].map((c,i)=>({c,i})),r);
 st={mode,moves:0,found:0,n,cols,open:[],lock:false,t0:0,timer:null,score:0,combo:0,bestCombo:0,peeks:2,peeked:false,left:mode==='blitz'?45:0,over:false};
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));
 board.style.setProperty('--cols',cols);board.innerHTML='';$('#win').hidden=true;
 $('#quip').textContent=mode==='daily'?'Daily board · '+today()+' · same cards for everyone':mode==='blitz'?'Blitz! 45 seconds. Every match adds 3 seconds.':'Flip two cards. Find the pairs.';
 deck.forEach(({c})=>{const el=document.createElement('button');el.type='button';el.className='card';el.dataset.id=c[0];el.setAttribute('aria-label','card');
  el.innerHTML=`<div class="in"><div class="f back"><span>X</span><small>COMIX</small></div><div class="f front"><img src="${window.CARDS}${c[0]}.webp" alt="${c[1]}" loading="eager" decoding="async"><b>${c[1]}</b></div></div>`;
  el.addEventListener('pointerdown',e=>{e.preventDefault();flip(el,c)});el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip(el,c)}});board.appendChild(el)});
 $('#peek').disabled=false;$('#peek').textContent='👁 Peek ×2';comboUI();hud();showBest();drawRank();fit()}
function hud(){$('#moves').textContent=st.moves;let s=st.t0?Math.floor((Date.now()-st.t0)/1000):0;
 if(st.mode==='blitz'){const left=Math.max(0,Math.ceil(st.left));$('#time').textContent=left+'s';$('.hud').classList.toggle('low',st.t0&&left<=10)}
 else{$('#time').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('.hud').classList.remove('low')}
 $('#score').textContent=st.score;return s}
function comboUI(){const c=$('#combo');if(st.combo>=2){c.innerHTML=`<b>x${Math.min(5,st.combo)}</b> ${st.combo} in a row!`;c.classList.add('hot')}else{c.classList.remove('hot');c.textContent=st.combo===1?'Nice. Match again for a combo.':'Match pairs in a row for a combo'}}
function begin(){st.t0=Date.now();st.last=Date.now();st.timer=setInterval(()=>{if(st.mode==='blitz'){const now=Date.now();st.left-=(now-st.last)/1000;st.last=now;if(st.left<=0){st.left=0;hud();lose();return}if(st.left<=10&&st.tk!==Math.ceil(st.left)){st.tk=Math.ceil(st.left);FX.tone(900,.05,{v:.04})}}hud()},200);hud()}
function centre(el){const r=el.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}
function flip(el,c){if(st.lock||st.over||el.classList.contains('up'))return;
 if(!st.t0)begin();
 el.classList.add('up');FX.noise(.04,{v:.04,freq:2500});FX.tone(520,.05,{type:'triangle',v:.03});st.open.push([el,c]);if(st.open.length<2)return;
 st.moves++;const[[a,ca],[b,cb]]=st.open;st.open=[];
 if(ca[0]===cb[0]){st.lock=true;setTimeout(()=>{st.lock=false},250);
  st.found++;st.combo++;st.bestCombo=Math.max(st.bestCombo,st.combo);const m=Math.min(5,st.combo);st.score+=100*m;
  if(st.mode==='blitz'){st.left+=3}
  setTimeout(()=>{a.classList.add('match','pop');b.classList.add('match','pop');
   for(const e of[a,b]){const[x,y]=centre(e);fx.burst(x,y,12+m*3,{speed:4+m*.6,life:34,colors:['#ffd400','#ff2e63','#2ee6ff','#fff']})}
   const[x,y]=centre(b);fx.text(x,y-30,'+'+(100*m),'#ffd400');if(st.mode==='blitz')fx.text(x,y-55,'+3s','#7dff5a');
   FX.arp([67+m*2,72+m*2,76+m*2].slice(0,m>1?3:2),.06,{v:.05});FX.buzz(m>1?[20,30,20]:20);
   $('#quip').innerHTML=`<b>${ca[1]}:</b> “${ca[2]}”`;comboUI();if(st.combo===3)fx.text(innerWidth/2,innerHeight*.25,'COMBO!','#ff5c8a',true);
   if(st.found===st.n)setTimeout(win,650);hud()},180)}
 else{st.lock=true;st.combo=0;
  setTimeout(()=>{a.classList.add('nope');b.classList.add('nope');FX.tone(150,.18,{type:'sawtooth',v:.04,slide:.7});FX.buzz(25)},250);
  setTimeout(()=>{a.classList.remove('up','nope');b.classList.remove('up','nope');st.lock=false;comboUI()},750)}
 hud();comboUI()}
$('#peek').onclick=()=>{if(st.lock||st.over||st.peeks<=0)return;if(!st.t0)begin();st.peeks--;st.peeked=true;st.lock=true;
 const cards=[...board.children].filter(c=>!c.classList.contains('up'));cards.forEach(c=>c.classList.add('peeking'));FX.arp([84,88,91],.05,{type:'sine',v:.05});
 $('#peek').textContent='👁 Peek ×'+st.peeks;$('#peek').disabled=st.peeks<=0;$('#quip').textContent='Peek! Memorize fast. (Peeking caps you at 2 stars.)';
 setTimeout(()=>{cards.forEach(c=>c.classList.remove('peeking'));st.lock=false},st.n>8?1800:1300)};
function key(){return'xcm-best-'+st.mode+(st.mode==='daily'?'-'+today():'')}
function showBest(){let b=null;try{b=JSON.parse(localStorage.getItem(key()))}catch(e){}$('#best').textContent=b?(b.score?b.score+' pts':`${b.moves}m · ${b.secs}s`):'—'}
function stars(){if(st.mode==='blitz')return st.left>=25?3:st.left>=12?2:1;const p=par(st.n);let s=st.moves<=p.three?3:st.moves<=p.two?2:1;if(st.peeked)s=Math.min(s,2);return s}
function lose(){if(st.over)return;st.over=true;clearInterval(st.timer);st.lock=true;FX.arp([64,60,55,48],.12,{type:'sawtooth',v:.05});
 $('#stars').innerHTML='<i>★</i><i>★</i><i>★</i>';$('#wt').textContent="TIME'S UP!";$('#stats').textContent=`${st.found} of ${st.n} pairs · ${st.score} pts`;$('#meta').innerHTML='So close. Matches add time, so keep chaining them.';
 $('#share').hidden=true;$('#next').hidden=true;$('#win').hidden=false}
function win(){if(st.over)return;st.over=true;clearInterval(st.timer);const secs=hud();let b=null;try{b=JSON.parse(localStorage.getItem(key()))}catch(e){}
 const star=stars(),tb=st.mode==='blitz'?Math.round(st.left*20):Math.max(0,st.n*6-secs)*10,pb=st.peeked?0:200;st.score+=tb+pb;
 const rec=!b||st.score>(b.score||0);if(rec)try{localStorage.setItem(key(),JSON.stringify({moves:st.moves,secs,score:st.score}))}catch(e){}
 const before=rankOf(totalStars()).name;if(star>getStars(st.mode))try{localStorage.setItem(starsKey(st.mode),star)}catch(e){}
 const after=rankOf(totalStars()).name;drawRank();
 let streak='';if(st.mode==='daily'){let d=null;try{d=JSON.parse(localStorage.getItem('xcm-daily-streak'))}catch(e){}
  const y=new Date();y.setDate(y.getDate()-1);const yk=y.getFullYear()+'-'+String(y.getMonth()+1).padStart(2,'0')+'-'+String(y.getDate()).padStart(2,'0');
  if(!d||d.last!==today()){const n=d&&d.last===yk?d.n+1:1;d={last:today(),n};try{localStorage.setItem('xcm-daily-streak',JSON.stringify(d))}catch(e){}}streak=` · 🔥 Daily streak <b>${d.n}</b>`}
 const label=st.mode==='daily'?'Daily '+today():st.mode[0].toUpperCase()+st.mode.slice(1);
 const text=`I cleared the X-COMIX ${label} board with ${'★'.repeat(star)}${'☆'.repeat(3-star)} in ${st.moves} moves, ${secs}s, best combo x${Math.min(5,st.bestCombo)}! 🃏 Can you beat me? #XCOMIX`;
 $('#share').hidden=false;$('#share').href='https://x.com/intent/post?text='+encodeURIComponent(text)+'&url='+encodeURIComponent('https://petecastic.github.io/xcomix-memory/memory/');
 $('#wt').textContent=star===3?'PERFECT!':'ALL MATCHED!';
 $('#stats').innerHTML=`${st.n} pairs · ${st.moves} moves · ${secs}s<br><b style="color:#ffd400;font-size:22px">${st.score}</b> pts`+(rec?' · <b>NEW BEST!</b>':'');
 $('#meta').innerHTML=`Best combo <b>x${Math.min(5,st.bestCombo)}</b>`+(st.peeked?' · peeked':' · no peeks +200')+streak+(after!==before?`<br>RANK UP: <b>${after}</b>!`:'');
 const nx=ORDER[ORDER.indexOf(st.mode)+1];const nb=$('#next');nb.hidden=!nx||st.mode==='daily';if(nx){nb.querySelector('span').textContent=nx[0].toUpperCase()+nx.slice(1);nb.onclick=()=>start(nx)}
 const S=$('#stars');S.innerHTML='<i>★</i><i>★</i><i>★</i>';$('#win').hidden=false;
 [...S.children].forEach((el,i)=>{if(i<star)setTimeout(()=>{el.classList.add('on');FX.tone(N(72+i*4),.2,{type:'triangle',v:.06});const r=el.getBoundingClientRect();fx.burst(r.left+r.width/2,r.top+r.height/2,14,{speed:5,life:34})},350+i*350)});
 setTimeout(()=>FX.arp([72,76,79,84],.09,{type:'triangle',v:.06}),300+star*350);FX.buzz([40,40,80]);fx.burst(innerWidth/2,innerHeight*.35,50,{speed:7,life:60,up:3});showBest()}
const N=FX.N;
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>start(b.dataset.mode));$('#again').onclick=()=>start();
start(document.body.dataset.start||'easy');
