const A='../arcade/art/',$=XC.$,POOL=LINES.filter(l=>l[0]!=='bear'),WHO=[...new Map(POOL.map(l=>[l[0],l[1]])).entries()];
let st,L=0,QN=10,NEED=0,OPTS=4,easyNext=false;
/* Levels: 5 lines each. Early levels have 3 choices and need 3 right; later ones 4 choices and 4 right. */
function setLevel(i){L=i;QN=5;OPTS=i<3?3:4;NEED=i<4?3:4}
function start(mode){mode=mode||st?.mode||'daily';const r=mode==='level'?XC.rng('saidL'+L+'-'+(XC.get('said-roll-'+L)||0)):mode==='daily'?XC.rng('said'+XC.today()):Math.random;if(mode!=='level'){QN=10;OPTS=4}
 st={mode,qs:XC.shuffle(POOL.slice(),r).slice(0,QN),i:0,right:0,r};document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));ask()}
function ask(){const q=st.qs[st.i];$('#n').textContent=(st.i+1)+'/'+QN;$('#right').textContent=st.right;
 $('#line').textContent='“'+q[2]+'”';$('#reveal').innerHTML='<div class="mystery">?</div>';
 const opts=XC.shuffle([q,...XC.shuffle(WHO.filter(w=>w[0]!==q[0]),st.r).slice(0,easyNext?1:OPTS-1).map(w=>[w[0],w[1]])],st.r);
 easyNext=false;$('#opts').innerHTML='';opts.forEach(o=>{const b=document.createElement('button');b.textContent=o[1];b.onclick=()=>pick(b,o,q);$('#opts').appendChild(b)})}
function pick(b,o,q){if($('#opts').dataset.lock==='1')return;$('#opts').dataset.lock='1';const ok=o[0]===q[0];if(ok)st.right++;else if(st.mode==='level'){K.miss();if(K.misses>=2&&K.misses%2===0){easyNext=true}}
 [...$('#opts').children].forEach(x=>{if(x.textContent===q[1])x.classList.add('ok');else if(x===b)x.classList.add('no')});
 $('#reveal').innerHTML=`<img src="${A}card_${q[0]}.jpg" alt="${q[1]}"><b>${ok?'✅ Right!':'❌ Nope'} That was ${q[1]}.</b>`;$('#right').textContent=st.right;navigator.vibrate?.(ok?20:[40,30,40]);
 setTimeout(()=>{$('#opts').dataset.lock='0';if(++st.i<QN)ask();else end()},1700)}
function end(){if(st.mode==='level'){XC.best('said',st.right);if(st.right>=NEED)K.win(st.right===QN?3:st.right>=QN-1?2:1,st.right*100);else{XC.set('said-roll-'+L,(XC.get('said-roll-'+L)||0)+1);K.lose(st.right*100,st.right+'/'+QN+' right. You need '+NEED+'. New lines next time.')}return}
 let streak='';if(st.mode==='daily'){const s=XC.get('said-streak')||{d:'',n:0},y=new Date(Date.now()-864e5),yd=y.getFullYear()+'-'+String(y.getMonth()+1).padStart(2,'0')+'-'+String(y.getDate()).padStart(2,'0');
  if(s.d!==XC.today()){s.n=s.d===yd?s.n+1:1;s.d=XC.today();XC.set('said-streak',s)}streak=` · 🔥 ${s.n}-day streak`}
 const{best,rec}=XC.best('said',st.right);$('#best').textContent=best+'/10';
 XC.over({title:st.right>=8?'VALLEY LEGEND':st.right>=5?'NIGHT SHIFT':'DAYTIME PERSON',stats:`${st.right}/10 right`+streak+(rec?' · NEW BEST!':''),
 text:`I got ${st.right}/10 on today's X-COMIX "Who Said It?" from the 3 AM Valley 🗯️${streak.replace(' · ',' ')}`,path:'said/',again:()=>K.start(),againLabel:'Back to levels'})}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{K.playing=false;start(b.dataset.mode)});$('#best').textContent=(XC.get('said')??'—');setLevel(0);
const K=Kit.create({id:'said',name:'WHO SAID IT?',img:A+'card_krampus.jpg',stripBefore:'.hud',
 how:['Read the line from the 3 AM Valley.','Tap who said it. Each level is 5 lines.','Miss twice and the next line only has 2 choices.'],
 levels:10,bonus:5,levelName:i=>(i<3?'3 choices':'4 choices')+' · need '+(i<4?3:4),play:i=>{setLevel(i);start('level')},getScore:()=>st?st.right*100:0,revive:false,
 hint:'Next line has only 2 choices. Watch the card that pops up after each answer.'});
