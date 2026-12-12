const A='../../arcade/art/',$=XC.$;
XC.muted=XC.get('muted')===true; /* preview: sound on unless you muted it */
const WHO={
 krampus:{img:'krampus_face',pts:1,kind:'k',tag:'KRAMPUS',say:['<b>Officer Tim:</b> “Got a suspicious moose on Mill Street.”','<b>Krampus:</b> “Okay ma\'am. For compliance.”','<b>Krampus:</b> “...wit\' mustard?”','<b>Krampus:</b> “I\'m just here for the hoagie.”']},
 zib:{img:'zib_wink',pts:5,kind:'z',tag:'ZIB +5',say:['<b>Zib:</b> “Hi again! ...You don\'t remember me, do you?” (+5)']},
 bucky:{img:'bucky',pts:3,kind:'b',tag:'FRENZY!',say:['<b>Bucky:</b> “HONK HONK HONK!” FRENZY! Double points!']},
 marjorie:{img:'marjorie_face',pts:0,kind:'m',tag:'LEAVE HER',say:['<b>Marjorie:</b> “Goodness.” That\'s the clerk. Streak broken, no points lost.']},
 tabby:{img:'tabby_face',pts:0,kind:'m',tag:'LEAVE HER',say:['<b>The Tabby:</b> “Hissss!” Wrong window. Streak broken, no points lost.']},
 toaster:{img:'overmind_toaster',pts:0,kind:'x',tag:'TRAP −2s',say:['<b>Overmind:</b> “I am not a toaster. As I calculated, you tapped me.” (−2 sec)']}};
/* Officer Tim's ranks (XP is saved on this device only) */
const RANKS=[[0,'Rookie'],[80,'Patrol Officer'],[200,'Corporal'],[400,'Sergeant'],[700,'Lieutenant'],[1100,'Captain'],[1600,'Chief of Mill Street']];
const rankIdx=x=>{let r=0;RANKS.forEach((k,i)=>{if(x>=k[0])r=i});return r};
const SHIFTS=[
 {name:'Evening Patrol',rule:'Spot Krampus. Leave the others alone.',g:[18,34,55],bucky:0,miss:['streak8','nowrong','zib1']},
 {name:'Fog on Mill Street',fog:1,rule:'Fog hides the glow and name tags. Know your faces.',g:[22,40,65],bucky:.06,miss:['streak8','hits20','zib1']},
 {name:'Shutters',shut:1,rule:'Shutters slam shut. A closed window is dead, so wait for the next one.',g:[24,44,70],bucky:.06,miss:['streak10','nowrong','frenzy']},
 {name:'Decoy Shuffle',hop:1,rule:'Marjorie and the Tabby hop between windows.',g:[24,44,70],bucky:.06,miss:['streak10','acc85','zib2']},
 {name:'Goose Night',rule:'Bucky the Goose is loose. Tap him for FRENZY.',g:[28,52,85],bucky:.15,miss:['frenzy','streak12','hits25']},
 {name:'Endless Night',fog:1,shut:1,hop:1,dur:60,rule:'Fog, shutters, hopping decoys and geese. 60 seconds.',g:[34,64,105],bucky:.1,miss:['streak12','acc85','frenzy']}];
const MISS={streak8:['Catch 8 in a row',s=>s.bestStreak>=8],streak10:['Catch 10 in a row',s=>s.bestStreak>=10],streak12:['Catch 12 in a row',s=>s.bestStreak>=12],nowrong:['No wrong taps (10+ catches)',s=>!s.wrong&&s.hits>=10],zib1:['Catch a Zib',s=>s.zibs>=1],zib2:['Catch 2 Zibs',s=>s.zibs>=2],frenzy:['Trigger a Frenzy (tap Bucky)',s=>s.frenzies>=1],hits20:['Catch 20 Krampus',s=>s.hits-s.zibs>=20],hits25:['Catch 25 Krampus',s=>s.hits-s.zibs>=25],acc85:['Accuracy 85% or better',s=>s.taps>=15&&s.hits/s.taps>=.85]};
const MODS=[['short','Short Shift','30s, same goals ×.65',1],['rush','Rush Hour','Faster pop-ups, score ×1.5',2],['iron','Iron Man','One wrong tap ends it, score ×2',3]];
const ls=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const lset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const shiftStars=()=>{const a=ls('moose-shifts',[]);while(a.length<SHIFTS.length)a.push(0);return a};
const xp=()=>ls('moose-xp',0);
const g=$('#grid'),gw=$('#gridw'),ov=FX.overlay();let st=null,armT,tick,sel=0,mod=null;
XC.muteBtn();ARC.ui();
$('#legend').innerHTML=[['krampus_face','t','TAP!'],['zib_wink','z','+5 BONUS'],['bucky','b','FRENZY!'],['marjorie_face','m','LEAVE'],['tabby_face','m','LEAVE'],['overmind_toaster','x','TRAP −2s']].map(([i,c,t])=>`<div class="${c}"><img src="${A}${i}.jpg" alt=""><b>${t}</b></div>`).join('');
for(let i=0;i<9;i++){const h=document.createElement('button');h.className='hole';h.type='button';h.setAttribute('aria-label','window '+(i+1));h.innerHTML='<div class="sash"></div><img alt=""><b class="tag"></b>';h.onpointerdown=e=>{e.preventDefault();hit(h)};g.appendChild(h)}
const holes=[...g.children];
const cfg=()=>Object.assign({dur:45},SHIFTS[sel]);
const dur=()=>{const c=cfg();return mod==='short'?30:c.dur};
const mult=()=>st?Math.min(5,1+Math.floor(st.streak/5)):1;
function clearHoles(){holes.forEach(h=>{h.className='hole';h.who=null;h.life=0;h.busy=0;h.shut=0;h.querySelector('.tag').textContent=''})}
/* briefing screen */
function brief(){const a=shiftStars(),c=SHIFTS[sel],r=rankIdx(xp()),unlocked=sel===0||a[sel-1]>0;
 $('#sname').textContent=`Shift ${sel+1}: ${c.name}`;$('#sstars').textContent=unlocked?('★'.repeat(a[sel])+'☆'.repeat(3-a[sel])):'🔒 pass the shift before it';
 $('#sprev').disabled=sel===0;$('#snext').disabled=sel===SHIFTS.length-1;
 $('#srule').textContent=c.rule+'  Goals: ★ '+gl(0)+' · ★★ '+gl(1)+' · ★★★ '+gl(2);
 $('#missions').innerHTML=c.miss.map(m=>`<li>${MISS[m][0]} <small>(+30 XP)</small></li>`).join('');
 $('#mods').innerHTML=MODS.map(([id,n,d,need])=>`<button type="button" data-m="${id}" class="${r>=need?'':'lock'} ${mod===id?'on':''}" title="${d}">${r>=need?'':'🔒 '}${n}</button>`).join('');
 document.querySelectorAll('#mods button').forEach(b=>b.onclick=()=>{if(b.classList.contains('lock')){$('#quip').innerHTML=`<b>${MODS.find(x=>x[0]===b.dataset.m)[1]}</b> unlocks at rank <b>${RANKS[MODS.find(x=>x[0]===b.dataset.m)[3]][1]}</b>.`;return}mod=mod===b.dataset.m?null:b.dataset.m;const d=MODS.find(x=>x[0]===b.dataset.m);$('#quip').innerHTML=mod?`<b>${d[1]}:</b> ${d[2]}.`:'Modifier off.';brief()});
 const nx=RANKS[r+1];$('#rankline').innerHTML=`Officer Tim's ranks: <b>${RANKS[r][1]}</b> · ${xp()} XP`+(nx?` · ${nx[0]-xp()} to ${nx[1]}`:'');
 $('#go').disabled=!unlocked;$('#brief').hidden=false;$('#mlive').innerHTML='';gw.classList.toggle('fog',!!c.fog&&false)}
const gl=i=>Math.round(SHIFTS[sel].g[i]*(mod==='short'?.65:1));
$('#sprev').onclick=()=>{sel=Math.max(0,sel-1);brief()};$('#snext').onclick=()=>{sel=Math.min(SHIFTS.length-1,sel+1);brief()};
function showCombo(){const m=mult();$('#mult').textContent='x'+m+(st&&st.fz>0?' ×2':'');$('#combo').classList.toggle('hot',m>=3||(st&&st.fz>0));
 $('#streak').textContent=st&&st.fz>0?`FRENZY! ${Math.ceil(st.fz)}s of double points`:st&&st.streak>0?`Streak ${st.streak} · ${m<5?(5-st.streak%5)+' more for x'+(m+1):'MAX COMBO!'}`:'Tap Krampus. Build a streak.'}
function mlive(){if(!st)return;$('#mlive').innerHTML=st.cfg.miss.map(m=>`<span class="${MISS[m][1](st)?'ok':''}">${MISS[m][0]}</span>`).join('')}
function arm(){$('#go').hidden=true;$('#brief').hidden=true;$('#pzo').hidden=true;clearHoles();st=null;clearInterval(tick);clearTimeout(armT);gw.classList.remove('frenzy');
 let n=3;const cd=$('#cd'),c=cfg();cd.hidden=false;gw.classList.toggle('fog',!!c.fog);
 const show=()=>{cd.innerHTML='<b>'+(n||'GO!')+'</b>';FX.tone(n?440:880,.18,{v:.07});$('#time').textContent=dur()};
 $('#quip').innerHTML=`<b>Shift ${sel+1}: ${c.name}.</b> ${c.rule}`;$('#score').textContent=0;$('#bar').style.width='100%';$('#bar').parentNode.classList.remove('low');
 show();const step=()=>{n--;show();if(n>0)armT=setTimeout(step,650);else armT=setTimeout(()=>{cd.hidden=true;begin()},500)};armT=setTimeout(step,650)}
function begin(){clearHoles();const c=cfg(),d=dur();st={cfg:c,dur:d,score:0,t:d,on:true,pause:false,streak:0,bestStreak:0,hits:0,taps:0,zibs:0,traps:0,wrong:0,frenzies:0,fz:0,next:.3,shutIn:2,mod};
 $('#quip').innerHTML='Circuit 13 blinked. Tap <b>Krampus</b>!';showCombo();mlive();clearInterval(tick);
 tick=setInterval(()=>{if(!st||!st.on||st.pause)return;const dt=.1;st.t-=dt;st.next-=dt;if(st.fz>0){st.fz-=dt;if(st.fz<=0){gw.classList.remove('frenzy');showCombo()}else if(Math.abs(st.fz-Math.round(st.fz))<.05)showCombo()}
  for(const h of holes){if(h.shut>0){h.shut-=dt;if(h.shut<=0)h.classList.remove('shut')}
   if(h.who&&h.life>0){h.life-=dt;if(c.hop&&!h.hopped&&WHO[h.who].kind==='m'&&h.life<h.life0*.5){const f=holes.filter(x=>!x.who&&!x.busy&&!x.shut);if(f.length){const to=f[Math.random()*f.length|0],w=h.who,l=h.life;h.className='hole';h.who=null;place(to,w,l,true)}}
    if(h.life<=0&&h.who){h.className='hole'+(h.shut>0?' shut':'');h.who=null}}}
  if(c.shut){st.shutIn-=dt;if(st.shutIn<=0){st.shutIn=4.2;const cand=holes.filter(x=>!x.busy&&!x.shut);for(let k=0;k<3&&cand.length;k++){const x=cand.splice(Math.random()*cand.length|0,1)[0];x.who=null;x.shut=3.2;x.className='hole shut';FX.tone(110,.12,{type:'square',v:.03})}}}
  const el=st.dur-st.t,rush=st.mod==='rush'?.7:1;
  if(st.next<=0){spawn(el);if(st.t<12&&Math.random()<.5)spawn(el);st.next=Math.max(.45,1.15-el*.012)*(st.t<12?.75:1)*rush*(st.fz>0?.5:1)}
  $('#time').textContent=Math.max(0,Math.ceil(st.t));$('#bar').style.width=Math.max(0,st.t/st.dur*100)+'%';$('#bar').parentNode.classList.toggle('low',st.t<10);
  if(st.t<=5&&Math.abs(st.t-Math.round(st.t))<.06&&st.t>.2)FX.tone(1000,.05,{v:.04});mlive();
  if(st.t<=0)end()},100)}
function place(h,w,life,hopped){const W=WHO[w];h.who=w;h.querySelector('img').src=A+W.img+'.jpg';h.querySelector('.tag').textContent=W.tag;h.className='hole up '+W.kind;h.life=life;h.life0=life;h.hopped=!!hopped}
function spawn(el){const free=holes.filter(h=>!h.who&&!h.busy&&!h.shut);if(!free.length)return;const h=free[Math.random()*free.length|0],r=Math.random(),c=st.cfg,late=Math.max(0,el-(c.dur>45?4:0))/Math.min(st.dur,45)*45;
 let w;if(c.bucky&&!st.fz&&Math.random()<c.bucky&&el>4)w='bucky';
 else if(late<10)w=r<.86?'krampus':r<.94?'zib':'marjorie';
 else if(late<18)w=r<.62?'krampus':r<.78?'marjorie':r<.9?'tabby':'zib';
 else w=r<.52?'krampus':r<.66?'marjorie':r<.78?'tabby':r<.9?'toaster':'zib';
 const rush=st.mod==='rush'?.85:1;place(h,w,Math.max(1,2.0-el*.018)*rush*(w==='bucky'?.7:1));FX.tone(w==='krampus'?220:w==='zib'?900:w==='bucky'?500:160,.06,{type:'triangle',v:.025,slide:1.4})}
function centre(h){const r=h.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}
function shake(){g.classList.remove('shake');void g.offsetWidth;g.classList.add('shake')}
function pts(base){let m=mult()*(st.fz>0?2:1);if(st.mod==='rush')m*=1.5;if(st.mod==='iron')m*=2;return Math.round(base*m)}
function hit(h){if(!st||!st.on||st.pause)return;if(h.shut>0)return;st.taps++;const[cx,cy]=centre(h);
 if(!h.who){breakStreak();$('#quip').innerHTML='Empty window. Streak broken. Wait for a face.';h.classList.add('empty');setTimeout(()=>h.classList.remove('empty'),180);FX.tone(120,.12,{type:'sawtooth',v:.04});return}
 const k=h.who,w=WHO[k];h.who=null;h.life=0;h.busy=1;$('#quip').innerHTML=w.say[Math.random()*w.say.length|0];
 if(w.kind==='k'||w.kind==='z'||w.kind==='b'){
  st.streak++;st.bestStreak=Math.max(st.bestStreak,st.streak);st.hits++;if(k==='zib')st.zibs++;if(st.streak>=10)ARC.award('o_streak10');
  const p=pts(w.pts);st.score+=p;$('#score').textContent=st.score;
  h.className='hole '+(k==='zib'?'zib':k==='bucky'?'bucky':'good');h.querySelector('.tag').textContent=k==='zib'?'ZIB!':k==='bucky'?'HONK!':'CAUGHT!';
  ov.burst(cx,cy,k==='krampus'?16:26,{colors:k==='zib'?['#ffd400','#fff','#ff9f1c']:k==='bucky'?['#ff9f1c','#fff','#8a5a3c']:['#7dff5a','#ffd400','#fff'],speed:5,life:34});ov.text(cx,cy-20,'+'+p,k==='zib'?'#ffd400':k==='bucky'?'#ff9f1c':'#7dff5a');
  FX.arp(k==='zib'?[76,81,88]:[60+Math.min(mult(),5)*2,67+Math.min(mult(),5)*2],.05,{type:'square',v:.045});FX.noise(.05,{v:.03});FX.buzz(14);
  if(k==='bucky'){st.fz=7;st.frenzies++;gw.classList.add('frenzy');ARC.award('o_frenzy');FX.tone(330,.22,{type:'sawtooth',v:.07,slide:.6});FX.tone(300,.25,{type:'sawtooth',v:.07,slide:.55,at:.2});ov.text(innerWidth/2,innerHeight*.3,'FRENZY!','#ff9f1c',true);FX.buzz([40,40,40]);st.next=Math.min(st.next,.2)}
  if(st.streak%5===0&&st.streak>0){const mm=mult();ov.text(innerWidth/2,innerHeight*.36,'COMBO x'+mm+'!','#ff5c8a',true);FX.arp([64,68,71,76],.05,{v:.05});FX.buzz(35)}
  showCombo()
 }else{
  st.wrong++;breakStreak(true);h.className='hole '+(w.kind==='x'?'trap':'miss');h.querySelector('.tag').textContent=w.kind==='x'?'−2 SEC':'OOPS';
  shake();FX.tone(110,.2,{type:'sawtooth',v:.05,slide:.6});FX.buzz(40);ov.burst(cx,cy,8,{colors:['#888','#ff5c8a'],speed:3,life:24});
  if(w.kind==='x'){st.traps++;st.t=Math.max(0,st.t-2);ov.text(cx,cy-20,'−2s','#ff2e63')}
  if(st.mod==='iron'){setTimeout(end,350)}}
 setTimeout(()=>{if(!h.shut)h.className='hole';h.busy=0},380)}
function breakStreak(){if(st.streak>=5)ov.text(innerWidth/2,innerHeight*.36,'streak lost','#aaa');st.streak=0;showCombo()}
function end(){if(!st||!st.on)return;st.on=false;clearInterval(tick);const s=st;clearHoles();$('#cd').hidden=true;gw.classList.remove('frenzy','fog');
 const{best,rec}=XC.best('moose',s.score);$('#best').textContent=best;
 const goals=SHIFTS[sel].g.map(x=>Math.round(x*(s.mod==='short'?.65:1))),stars=s.score>=goals[2]?3:s.score>=goals[1]?2:s.score>=goals[0]?1:0;
 const done=s.cfg.miss.map(m=>MISS[m][1](s));const mx=done.filter(Boolean).length*30,gain=s.score+mx+stars*20;
 const old=xp(),oldR=rankIdx(old);lset('moose-xp',old+gain);const newR=rankIdx(old+gain);
 const a=shiftStars();if(stars>a[sel]){a[sel]=stars;lset('moose-shifts',a)}
 const life=(XC.get('moose-life')||0)+s.hits;XC.set('moose-life',life);
 if(stars>0&&sel===2)ARC.award('o_shift3');if(stars>0&&s.mod==='iron')ARC.award('o_iron');if(!s.wrong&&s.hits>=10)ARC.award('o_clean');if(newR>oldR)ARC.award('o_promo');
 const acc=s.taps?Math.round(s.hits/s.taps*100):0;$('#go').hidden=false;$('#go').textContent='Try again';
 FX.arp(rec||newR>oldR?[67,71,74,79,83]:[67,64,60],.09,{type:'triangle',v:.06});if(rec||newR>oldR)ov.burst(innerWidth/2,innerHeight/2,60,{speed:7,life:60,up:3});
 const ok=stars>0;
 XC.over({img:A+'krampus.jpg',title:newR>oldR?'PROMOTED!':ok?(stars===3?'PERFECT SHIFT!':'SHIFT PASSED'):'SHIFT FAILED',
  stats:`<div class="over-rank">${newR>oldR?'Now: '+RANKS[newR][1]:RANKS[newR][1]}</div><b>${s.score}</b> points · ${'★'.repeat(stars)+'☆'.repeat(3-stars)}`+(rec?' · NEW BEST':'')+
  `<div class="over-grid">${s.cfg.miss.map((m,i)=>`<span class="ms ${done[i]?'ok':'no'}">${done[i]?'✅':'◻'} ${MISS[m][0]}${done[i]?' +30 XP':''}</span>`).join('')}<span>Best streak<b>${s.bestStreak}</b></span><span>Accuracy<b>${acc}%</b></span><span>Frenzies<b>${s.frenzies}</b></span><span>XP gained<b>+${gain}</b></span></div><small>${ok?'Goals: ★ '+goals[0]+' ★★ '+goals[1]+' ★★★ '+goals[2]:'Need '+goals[0]+' points to pass this shift.'}</small>`,
  text:`Shift ${sel+1} (${SHIFTS[sel].name}) on Mill Street: ${s.score} points, ${s.bestStreak}-streak, rank ${RANKS[newR][1]} 🫎 Can you beat my report? #XCOMIX`,path:'moose/',again:arm,againLabel:'Try again'});
 const back=document.querySelector('#over a[href="../"]');if(back)back.href='../../';
 const row=document.createElement('div');row.className='xtra';const p=document.querySelector('#over .panel');
 const b1=document.createElement('button');b1.type='button';b1.textContent='Briefing';b1.onclick=()=>{$('#over').hidden=true;brief()};row.appendChild(b1);
 if(ok&&sel<SHIFTS.length-1){const b2=document.createElement('button');b2.type='button';b2.textContent='Next shift →';b2.style.background='#7dff5a';b2.style.color='#000';b2.onclick=()=>{$('#over').hidden=true;sel++;brief()};row.appendChild(b2)}
 p.appendChild(row)}
function pause(p){if(!st||!st.on)return;st.pause=p===undefined?!st.pause:p;$('#pzo').hidden=!st.pause;$('#pz').textContent=st.pause?'▶':'⏸'}
$('#pz').onclick=()=>pause();$('#resume').onclick=()=>pause(false);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
$('#best').textContent=XC.get('moose')??'—';$('#go').onclick=arm;
addEventListener('keydown',e=>{const n=+e.key;if(n>=1&&n<=9){e.preventDefault();hit(holes[n-1])}if(e.key==='p'||e.key==='Escape')pause()});
sel=XC.embed?0:Math.min(SHIFTS.length-1,Math.max(0,shiftStars().findIndex(x=>!x)<0?SHIFTS.length-1:shiftStars().findIndex(x=>!x)));brief();
/* $DKORN save (free preview): checkpoint between shifts */
const saveCan=()=>!(st&&st.on);
function saveSnap(){if(!saveCan())return{error:'Save between shifts, not mid-shift.'};
 const a=shiftStars(),n=a.findIndex(x=>!x),s=n<0?SHIFTS.length-1:n;if(!a.some(x=>x)&&!xp())return{error:'Pass a shift first, then save.'};
 return{state:{shift:s,mod,shifts:a,xp:xp(),life:XC.get('moose-life')||0,best:XC.get('moose')||0},summary:'Shift '+(s+1)+': '+SHIFTS[s].name+' · ★ '+a.reduce((x,y)=>x+y,0)+' · '+RANKS[rankIdx(xp())][1]+' · '+xp()+' XP'}}
function applySave(s){if(!s||!Array.isArray(s.shifts)||s.shifts.length>SHIFTS.length)throw 0;
 const a=shiftStars();s.shifts.forEach((v,i)=>{if(v>a[i]&&v<=3)a[i]=v|0});lset('moose-shifts',a);
 if(s.xp>xp())lset('moose-xp',s.xp|0);if(s.life>(XC.get('moose-life')||0))XC.set('moose-life',s.life|0);if(s.best>(XC.get('moose')||0)){XC.set('moose',s.best|0);$('#best').textContent=s.best|0}
 const md=MODS.find(m=>m[0]===s.mod);mod=md&&rankIdx(xp())>=md[3]?s.mod:null;
 sel=Math.max(0,Math.min(SHIFTS.length-1,s.shift|0));const ov=$('#over');if(ov)ov.hidden=true;brief()}
if(!XC.embed&&window.DkornSave){DkornSave.button('moose',saveSnap,{can:saveCan});DkornSave.resume('moose',applySave)}
