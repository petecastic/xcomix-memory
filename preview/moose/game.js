const A='../../arcade/art/',$=XC.$,ROUND=45;
XC.muted=XC.get('muted')===true; /* preview: sound on unless you muted it */
const WHO={
 krampus:{img:'krampus_face',pts:1,kind:'k',tag:'KRAMPUS',say:['<b>Officer Tim:</b> “Got a suspicious moose on Mill Street.”','<b>Krampus:</b> “Okay ma\'am. For compliance.”','<b>Krampus:</b> “...wit\' mustard?”','<b>Krampus:</b> “I\'m just here for the hoagie.”']},
 zib:{img:'zib_wink',pts:5,kind:'z',tag:'ZIB +5',say:['<b>Zib:</b> “Hi again! ...You don\'t remember me, do you?” (+5)']},
 marjorie:{img:'marjorie_face',pts:0,kind:'m',tag:'LEAVE HER',say:['<b>Marjorie:</b> “Goodness.” That\'s the clerk. Streak broken, no points lost.']},
 tabby:{img:'tabby_face',pts:0,kind:'m',tag:'LEAVE HER',say:['<b>The Tabby:</b> “Hissss!” Wrong window. Streak broken, no points lost.']},
 toaster:{img:'overmind_toaster',pts:0,kind:'x',tag:'TRAP −2s',say:['<b>Overmind:</b> “I am not a toaster. As I calculated, you tapped me.” (−2 sec)']}};
const RANKS=[[0,'Rookie Dispatcher'],[25,'Patrol Officer'],[60,'Officer Tim\'s Partner'],[110,'Chief of Mill Street'],[180,'Legend of Circuit 13']];
const rankOf=s=>{let r=RANKS[0][1];for(const[t,n]of RANKS)if(s>=t)r=n;return r};
const g=$('#grid'),ov=FX.overlay();let st=null,armT,tick;
XC.muteBtn();
/* legend: makes it obvious who to tap */
$('#legend').innerHTML=[['krampus_face','t','TAP!'],['zib_wink','z','+5 BONUS'],['marjorie_face','m','LEAVE'],['tabby_face','m','LEAVE'],['overmind_toaster','x','TRAP −2s']].map(([i,c,t])=>`<div class="${c}"><img src="${A}${i}.jpg" alt=""><b>${t}</b></div>`).join('');
for(let i=0;i<9;i++){const h=document.createElement('button');h.className='hole';h.type='button';h.setAttribute('aria-label','window '+(i+1));h.innerHTML='<div class="sash"></div><img alt=""><b class="tag"></b>';h.onpointerdown=e=>{e.preventDefault();hit(h)};g.appendChild(h)}
const holes=[...g.children];
const mult=()=>st?Math.min(5,1+Math.floor(st.streak/5)):1;
function clearHoles(){holes.forEach(h=>{h.className='hole';h.who=null;h.life=0;h.busy=0;h.querySelector('.tag').textContent=''})}
function showCombo(){const m=mult();$('#mult').textContent='x'+m;$('#combo').classList.toggle('hot',m>=3);
 $('#streak').textContent=st&&st.streak>0?`Streak ${st.streak} · ${m<5?(5-st.streak%5)+' more for x'+(m+1):'MAX COMBO!'}`:'Tap Krampus. Build a streak.'}
function arm(){$('#go').hidden=true;$('#pzo').hidden=true;clearHoles();st=null;clearInterval(tick);clearTimeout(armT);
 let n=3;const cd=$('#cd');cd.hidden=false;
 const show=()=>{cd.innerHTML='<b>'+(n||'GO!')+'</b>';FX.tone(n?440:880,.18,{v:.07});$('#time').textContent=ROUND};
 $('#quip').innerHTML='<b>Get ready.</b> Tap <b>Krampus</b> (green glow). Leave Marjorie and the Tabby. Dodge the toaster.';
 $('#score').textContent=0;$('#bar').style.width='100%';$('#bar').parentNode.classList.remove('low');
 show();const step=()=>{n--;show();if(n>0)armT=setTimeout(step,650);else armT=setTimeout(()=>{cd.hidden=true;begin()},500)};armT=setTimeout(step,650)}
function begin(){clearHoles();st={score:0,t:ROUND,on:true,pause:false,streak:0,bestStreak:0,hits:0,taps:0,zibs:0,traps:0,wrong:0,next:.3};
 $('#quip').innerHTML='Circuit 13 blinked. Tap <b>Krampus</b>!';showCombo();clearInterval(tick);
 tick=setInterval(()=>{if(!st||!st.on||st.pause)return;const dt=.1;st.t-=dt;st.next-=dt;
  for(const h of holes)if(h.who&&h.life>0){h.life-=dt;if(h.life<=0){h.className='hole';h.who=null}}
  const el=ROUND-st.t;
  if(st.next<=0){spawn(el);if(st.t<12&&Math.random()<.5)spawn(el);st.next=Math.max(.5,1.15-el*.012)*(st.t<12?.75:1)}
  const t=Math.max(0,Math.ceil(st.t));$('#time').textContent=t;$('#bar').style.width=Math.max(0,st.t/ROUND*100)+'%';$('#bar').parentNode.classList.toggle('low',st.t<10);
  if(st.t<=5&&Math.abs(st.t-Math.round(st.t))<.06&&st.t>.2)FX.tone(1000,.05,{v:.04});
  if(st.t<=0)end()},100)}
function spawn(el){const free=holes.filter(h=>!h.who&&!h.busy);if(!free.length)return;const h=free[Math.random()*free.length|0],r=Math.random();
 let w;if(el<10)w=r<.86?'krampus':r<.94?'zib':'marjorie';
 else if(el<22)w=r<.62?'krampus':r<.78?'marjorie':r<.9?'tabby':'zib';
 else w=r<.52?'krampus':r<.66?'marjorie':r<.78?'tabby':r<.9?'toaster':'zib';
 h.who=w;const W=WHO[w];h.querySelector('img').src=A+W.img+'.jpg';h.querySelector('.tag').textContent=W.tag;h.className='hole up '+W.kind;
 h.life=Math.max(1,2.0-el*.018);FX.tone(w==='krampus'?220:w==='zib'?900:160,.06,{type:'triangle',v:.025,slide:1.4})}
function centre(h){const r=h.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}
function shake(){g.classList.remove('shake');void g.offsetWidth;g.classList.add('shake')}
function hit(h){if(!st||!st.on||st.pause)return;st.taps++;const[cx,cy]=centre(h);
 if(!h.who){breakStreak();$('#quip').innerHTML='Empty window. Streak broken. Wait for a face.';h.classList.add('empty');setTimeout(()=>h.classList.remove('empty'),180);FX.tone(120,.12,{type:'sawtooth',v:.04});return}
 const k=h.who,w=WHO[k];h.who=null;h.life=0;h.busy=1;$('#quip').innerHTML=w.say[Math.random()*w.say.length|0];
 if(w.kind==='k'||w.kind==='z'){
  st.streak++;st.bestStreak=Math.max(st.bestStreak,st.streak);st.hits++;if(k==='zib')st.zibs++;
  const m=mult(),pts=w.pts*m;st.score+=pts;$('#score').textContent=st.score;
  h.className='hole '+(k==='zib'?'zib':'good');h.querySelector('.tag').textContent=k==='zib'?'ZIB!':'CAUGHT!';
  ov.burst(cx,cy,k==='zib'?26:16,{colors:k==='zib'?['#ffd400','#fff','#ff9f1c']:['#7dff5a','#ffd400','#fff'],speed:5,life:34});ov.text(cx,cy-20,'+'+pts,k==='zib'?'#ffd400':'#7dff5a');
  FX.arp(k==='zib'?[76,81,88]:[60+Math.min(m,5)*2,67+Math.min(m,5)*2],.05,{type:'square',v:.045});FX.noise(.05,{v:.03});FX.buzz(14);
  if(st.streak%5===0&&st.streak>0){const mm=mult();ov.text(innerWidth/2,innerHeight*.3,'COMBO x'+mm+'!','#ff5c8a',true);FX.arp([64,68,71,76],.05,{v:.05});FX.buzz(35)}
  showCombo();
 }else{
  st.wrong++;breakStreak(true);h.className='hole '+(w.kind==='x'?'trap':'miss');h.querySelector('.tag').textContent=w.kind==='x'?'−2 SEC':'OOPS';
  shake();FX.tone(110,.2,{type:'sawtooth',v:.05,slide:.6});FX.buzz(40);ov.burst(cx,cy,8,{colors:['#888','#ff5c8a'],speed:3,life:24});
  if(w.kind==='x'){st.traps++;st.t=Math.max(0,st.t-2);ov.text(cx,cy-20,'−2s','#ff2e63')}}
 setTimeout(()=>{h.className='hole';h.busy=0},380)}
function breakStreak(){if(st.streak>=5)ov.text(innerWidth/2,innerHeight*.3,'streak lost','#aaa');st.streak=0;showCombo()}
function end(){if(!st||!st.on)return;st.on=false;clearInterval(tick);const s=st;clearHoles();$('#cd').hidden=true;
 const{best,rec}=XC.best('moose',s.score);$('#best').textContent=best;
 const life=(XC.get('moose-life')||0)+s.hits;XC.set('moose-life',life);const bs=Math.max(XC.get('moose-streak')||0,s.bestStreak);XC.set('moose-streak',bs);
 const acc=s.taps?Math.round(s.hits/s.taps*100):0;
 $('#go').hidden=false;$('#go').textContent='Try again';
 FX.arp(rec?[67,71,74,79,83]:[67,64,60],.09,{type:'triangle',v:.06});if(rec)ov.burst(innerWidth/2,innerHeight/2,60,{speed:7,life:60,up:3});
 XC.over({img:A+'krampus.jpg',title:rec?'NEW BEST SHIFT!':'SHIFT OVER',
  stats:`<div class="over-rank">${rankOf(s.score)}</div><b>${s.score}</b> points`+(rec?'':` · Best ${best}`)+
  `<div class="over-grid"><span>Krampus spotted<b>${s.hits-s.zibs}</b></span><span>Zib bonuses<b>${s.zibs}</b></span><span>Best streak<b>${s.bestStreak}</b></span><span>Accuracy<b>${acc}%</b></span><span>Wrong taps<b>${s.wrong}</b></span><span>Lifetime sightings<b>${life}</b></span></div><small>“Antlered persons after dark? Unacceptable.” — Linda Pfister</small>`,
  text:`I made ${rankOf(s.score)} on Mill Street: ${s.score} points, ${s.bestStreak}-streak 🫎 Can you beat my report?`,path:'moose/',again:arm,againLabel:'Try again'});
 const back=document.querySelector('#over a[href="../"]');if(back)back.href='../../'}
function pause(p){if(!st||!st.on)return;st.pause=p===undefined?!st.pause:p;$('#pzo').hidden=!st.pause;$('#pz').textContent=st.pause?'▶':'⏸'}
$('#pz').onclick=()=>pause();$('#resume').onclick=()=>pause(false);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
$('#best').textContent=XC.get('moose')??'—';$('#go').onclick=arm;
addEventListener('keydown',e=>{const n=+e.key;if(n>=1&&n<=9){e.preventDefault();hit(holes[n-1])}if(e.key==='p'||e.key==='Escape')pause()});
