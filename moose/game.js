const A='../arcade/art/',$=XC.$;let ROUND=40,L=0,TARGET=6,wrong=0;
/* Level ramp: a higher target and quicker windows each level. Level 1 is slow and forgiving. */
function setLevel(i){L=i;ROUND=40;TARGET=6+i*3}
const WHO={krampus:{img:'krampus_face',pts:1,tag:'KRAMPUS',say:['<b>Officer Tim:</b> “Got a suspicious moose on Mill Street.”','<b>Krampus:</b> “Okay ma\'am. For compliance.”','<b>Krampus:</b> “...wit\' mustard?”']},
 marjorie:{img:'marjorie_face',pts:0,tag:'NOT THE MOOSE',say:['<b>Marjorie:</b> “Goodness.” That\'s the clerk. No points lost.']},
 tabby:{img:'tabby_face',pts:0,tag:'NOT THE MOOSE',say:['<b>The Tabby:</b> “Hissss!” Wrong window. No points lost.']},
 zib:{img:'zib_wink',pts:5,tag:'ZIB +5',say:['<b>Zib:</b> “Hi again! ...You don\'t remember me, do you?” (+5)']}};
const g=$('#grid');let st,armT;
for(let i=0;i<9;i++){const h=document.createElement('button');h.className='hole';h.innerHTML='<div class="sash"></div><img alt=""><b class="tag"></b>';h.onpointerdown=e=>{e.preventDefault();hit(h)};g.appendChild(h)}
const holes=[...g.children];
function clearHoles(){holes.forEach(h=>{clearTimeout(h.tm);h.className='hole';h.who=null;const tag=h.querySelector('.tag');if(tag)tag.textContent=''})}
function arm(){$('#go').hidden=true;clearHoles();if(st){st.on=false;clearInterval(st.ti);clearTimeout(st.sp)}
 let n=3;$('#time').textContent=n;$('#quip').innerHTML='<b>Get ready.</b> Tap the moose. A miss costs nothing.';
 clearTimeout(armT);
 const tick=()=>{if(n>1){n--;$('#time').textContent=n;armT=setTimeout(tick,700)}else begin()};
 armT=setTimeout(tick,700)}
function begin(){clearHoles();st={score:0,t:ROUND,on:true};$('#score').textContent=0;$('#time').textContent=ROUND;
 wrong=0;$('#quip').innerHTML='Level '+(L+1)+': tap <b>Krampus</b> '+TARGET+' times. Marjorie and the Tabby are free misses. Zib is +5.';
 clearInterval(st.ti);st.ti=setInterval(()=>{st.t--;$('#time').textContent=st.t;if(st.t<=0)end()},1000);spawn()}
function spawn(){if(!st?.on)return;const free=holes.filter(h=>!h.who);const elapsed=ROUND-st.t;
 if(free.length){const h=free[Math.random()*free.length|0];const r=Math.random();
  const w=elapsed<12?(r<.84?'krampus':r<.93?'zib':'marjorie'):r<.6?'krampus':r<.78?'marjorie':r<.92?'tabby':'zib';
  h.who=w;h.querySelector('img').src=A+WHO[w].img+'.jpg';h.querySelector('.tag').textContent=WHO[w].tag;h.classList.add('up');
  const life=Math.max(900,(2600-L*120)-elapsed*14);
  h.tm=setTimeout(()=>{h.classList.remove('up');h.who=null},life)}
 const gap=Math.max(520,(1350-L*55)-elapsed*10);
 st.sp=setTimeout(spawn,gap)}
function hit(h){if(!st?.on)return;if(!h.who){$('#quip').innerHTML='Empty window. Wait for a face.';return}
 const w=WHO[h.who];if(!w.pts)K.miss();st.score+=w.pts;$('#score').textContent=st.score;
 $('#quip').innerHTML=w.say[Math.random()*w.say.length|0];h.classList.add(w.pts>0?'good':'miss');clearTimeout(h.tm);h.who=null;navigator.vibrate?.(w.pts>0?16:10);
 setTimeout(()=>h.className='hole',420)}
function end(){if(!st?.on)return;st.on=false;clearInterval(st.ti);clearTimeout(st.sp);clearHoles();const{best}=XC.best('moose',st.score);$('#best').textContent=best;
 $('#go').hidden=false;$('#go').textContent='Start level '+(L+1);
 if(st.score>=TARGET)K.win(st.score>=TARGET*1.6?3:st.score>=TARGET*1.25?2:1,st.score);
 else K.lose(st.score,'You needed '+TARGET+'. Level '+(L+1)+' is still yours to try.')}
$('#best').textContent=XC.get('moose')??'—';$('#go').onclick=()=>K.play(K.level);
const K=Kit.create({id:'moose',name:'SUSPICIOUS MOOSE',img:A+'krampus_face.jpg',stripBefore:'.hud',
 how:['Tap Krampus when he pops up in a window.','Hit the target before the clock runs out.','Marjorie and the Tabby cost nothing. Zib is +5.'],
 levels:10,bonus:5,levelName:i=>'Target '+(6+i*3),
 play:i=>{setLevel(i);arm()},getScore:()=>st?st.score:0,revive:()=>{st.on=true;st.t=15;st.ti=setInterval(()=>{st.t--;$('#time').textContent=st.t;if(st.t<=0)end()},1000);spawn()},
 hint:'Only Krampus (and Zib) score. Wait for the face, then tap.'});
addEventListener('keydown',e=>{const n=+e.key;if(n>=1&&n<=9){e.preventDefault();hit(holes[n-1])}});
