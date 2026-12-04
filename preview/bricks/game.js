const A='../../arcade/art/',cv=XC.$('#cv'),c=cv.getContext('2d'),W=360,H=480,stage=XC.$('#stage');
XC.muted=XC.get('muted')===true; /* preview: sound on unless you muted it */
cv.width=W*2;cv.height=H*2;c.setTransform(2,0,0,2,0,0);
const PY=H-34,PH=11,R=5.5;
const PAL={A:'#c0533a',B:'#8a5a3c',C:'#5b6ea8',D:'#3d8a5a',G:'#ffd45a',S:'#9aa3b5',Y:'#ffd400'};
const LV=[
 {name:'MILL STREET',map:['..AA....BB....','.AAAA..BBBB..','.AGAG..BGBG..','CAAAAACBBBBBDD','CAGAGACBGBGBDD','CAAAAACBBBBBDD','CAADAACBBDBBDD']},
 {name:'BEAR',img:'bear_face'},
 {name:'NIGHT SHIFT',map:['..SS......SS..','.CCCCCCCCCCCC.','DDDDDDDDDDDDDD','..GG.GGGG.GG..','AAAAAAAAAAAAAA','.BBBBBBBBBBBB.','..SSSSSSSSSS..']},
 {name:'ZIB',img:'zib_face'},
 {name:'12:49',map:['....AAAAAA....','..AAAAYAAAAA..','.AAAAAYAAAAAA.','AAAAAAYAAAAAAA','AAAAAGGYYAAAAA','.AAAAAAAAAAAA.','.AAAAAAAAAAAA.','..AAAAAAAAAA..','....AAAAAA....']},
 {name:'OVERMIND',img:'overmind_head'},
 {name:'BOSS: KRAMPUS',img:'krampus_face',boss:true}];
const PU={W:['#2ee6ff','W'],M:['#ff2e63','M'],S:['#7dff5a','S'],F:['#ff9f1c','F'],H:['#ff7aa8','♥']};
const PUBAG='WWWWWMMMMSSSFFFH';
let bricks=[],balls=[],drops=[],P=new FX.Parts(),lv=0,lives=3,score=0,combo=0,bestCombo=0,run=false,phase='title',paused=false;
let pad=W/2,pw=78,tx=null,drag=null,wideT=0,slowT=0,fireT=0,arm=0,shk=0,squash=0,tick=0,clearT=0,banner=null,lost=0,sway=0,bossMax=1,spd=4,paddleHits=0,keys={};
const imgs={};LV.forEach(l=>{if(l.img){const i=new Image();i.src=A+l.img+'.jpg';imgs[l.img]=i}});
const mult=()=>Math.min(8,1+Math.floor(combo/5));
const lvName=()=>{const L=LV[lv%LV.length],loop=Math.floor(lv/LV.length);return L.name+(loop?' +'+loop:'')};
function build(){const L=LV[lv%LV.length],cols=14;bricks=[];sway=0;
 if(L.map){const bw=W/cols,bh=15;L.map.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch!=='.'){const hp=ch==='G'?2:ch==='S'?3:1;bricks.push({bx:x*bw,x:x*bw,y:56+y*bh,w:bw-1.5,h:bh-1.5,col:PAL[ch],hp,max:hp,fl:0})}}))}
 else{const rows=12,bw=W/cols,bh=16;let d=null;
  try{const o=document.createElement('canvas');o.width=cols;o.height=rows;const oc=o.getContext('2d');oc.drawImage(imgs[L.img],0,0,cols,rows);d=oc.getImageData(0,0,cols,rows).data}catch(e){d=null}
  const FB={bear_face:[140,90,50],zib_face:[120,200,80],overmind_head:[150,90,220],krampus_face:[110,80,50]}[L.img]||[200,120,60];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){let r,g,b;
   if(d){const i=(y*cols+x)*4;r=d[i];g=d[i+1];b=d[i+2];if(r+g+b>720||d[i+3]<40)continue}
   else{const dx=(x-cols/2+.5)/(cols/2),dy=(y-rows/2+.5)/(rows/2);if(dx*dx+dy*dy>1)continue;const k=1-.35*y/rows;r=FB[0]*k+40*(y<4);g=FB[1]*k+40*(y<4);b=FB[2]*k}
   const hp=L.boss&&x>=4&&x<=9&&y>=3&&y<=8?2:1;
   bricks.push({bx:x*bw,x:x*bw,y:46+y*bh,w:bw-1.5,h:bh-1.5,col:'rgb('+(r|0)+','+(g|0)+','+(b|0)+')',hp,max:hp,fl:0})}}
 bossMax=bricks.reduce((a,k)=>a+k.hp,0)||1;
 spd=4+Math.min(lv,14)*.17;serve();banner={t:130,a:'LEVEL '+(lv+1),b:lvName()};FX.arp([60,64,67],.07,{type:'triangle',v:.05})}
function serve(){arm=45;pw=78;wideT=slowT=fireT=0;combo=0;pad=W/2;const a=(Math.random()-.5)*.8;balls=[{x:W/2,y:PY-R-1,vx:spd*Math.sin(a),vy:-spd*Math.cos(a),stuck:true,tr:[]}];drops=[]}
function start(){lv=0;lives=3;score=0;bestCombo=0;phase='play';run=true;paused=false;build();hud()}
function hud(){XC.$('#sc').textContent=score;XC.$('#lv').textContent=lv+1;XC.$('#li').textContent='♥'.repeat(Math.max(0,lives));XC.$('#hi').textContent=XC.get('bricks-best')??'—'}
function fixV(b){const s=Math.hypot(b.vx,b.vy)||1,mv=.32*s;if(Math.abs(b.vy)<mv){b.vy=(b.vy<0?-1:1)*mv;b.vx=(b.vx<0?-1:1)*Math.sqrt(Math.max(0,s*s-mv*mv))}}
function hitBrick(k,b){const dmg=b.fire?99:1;k.hp-=dmg;combo++;bestCombo=Math.max(bestCombo,combo);const m=mult();k.fl=5;
 if(k.hp<=0){score+=10*m*k.max;shk=Math.max(shk,LV[lv%LV.length].boss?2.5:1);P.burst(k.x+k.w/2,k.y+k.h/2,b.fire?10:7,{colors:[k.col,'#fff',k.col],speed:3.2,life:26,size:3.5});
  FX.tone(FX.N(58+Math.min(combo,22)),.07,{v:.04});if(combo&&combo%10===0){P.text(W/2,H*.55,'COMBO x'+m+'!','#ff5c8a',true);FX.arp([72,76,79],.05,{v:.04});FX.buzz(25)}
  if(Math.random()<(k.max>1?.2:.1)){drops.push({x:k.x+k.w/2,y:k.y+k.h/2,t:PUBAG[Math.random()*PUBAG.length|0]})}}
 else{FX.tone(170,.05,{v:.035});P.burst(b.x,b.y,3,{colors:['#fff','#9aa3b5'],speed:2,life:14,size:2})}}
function loseLife(b){lives--;shk=12;combo=0;P.burst(b.x,H-8,24,{colors:['#ff2e63','#fff','#ffd400'],speed:5,life:34,up:2});FX.tone(220,.5,{type:'sawtooth',v:.07,slide:.25});FX.buzz([60,40,60]);hud();
 if(lives<=0){end();return}lost=100;serve()}
function step(){tick++;
 if(phase==='clear'){clearT--;if(Math.random()<.35)P.burst(Math.random()*W,H*.4,6,{speed:3,life:40,up:2,colors:['#ffd400','#ff2e63','#2ee6ff','#7dff5a']});if(clearT<=0){lv++;phase='play';build();hud()}return}
 const hw=(wideT>0?pw*1.6:pw)/2;
 if(keys.ArrowLeft)pad-=7;if(keys.ArrowRight)pad+=7;if(tx!=null)pad+=(tx-pad)*.55;pad=Math.max(hw,Math.min(W-hw,pad));
 wideT--;slowT--;fireT--;if(arm>0)arm--;if(lost>0)lost--;squash*=.8;
 if(LV[lv%LV.length].boss){sway=Math.sin(tick*.025)*24;for(const k of bricks)k.x=k.bx+sway}
 const sp=slowT>0?.65:1,N=2;
 for(let s=0;s<N;s++)for(const b of balls){if(b.stuck){b.x=pad;b.y=PY-R-1;continue}
  b.fire=fireT>0;b.x+=b.vx*sp/N;b.y+=b.vy*sp/N;
  if(b.x<R){b.x=R;b.vx=Math.abs(b.vx);fixV(b);FX.tone(250,.03,{v:.03})}else if(b.x>W-R){b.x=W-R;b.vx=-Math.abs(b.vx);fixV(b);FX.tone(250,.03,{v:.03})}
  if(b.y<R){b.y=R;b.vy=Math.abs(b.vy);FX.tone(300,.03,{v:.03})}
  if(b.vy>0&&b.y+R>=PY&&b.y-R<=PY+PH&&Math.abs(b.x-pad)<hw+R){const t=Math.max(-1,Math.min(1,(b.x-pad)/hw));paddleHits++;spd=Math.min(spd+.012,4+Math.min(lv,14)*.17+1.3);const a=t*1.12;b.vx=spd*Math.sin(a);b.vy=-spd*Math.cos(a);b.y=PY-R;squash=1;combo=0;FX.tone(160,.07,{type:'triangle',v:.07,slide:1.8});FX.noise(.03,{v:.03,freq:1500});FX.buzz(8);P.burst(b.x,PY,4,{colors:['#ffd400','#fff'],speed:2,life:14,size:2,grav:.08})}
  for(const k of bricks){if(k.hp<=0)continue;const cx=Math.max(k.x,Math.min(b.x,k.x+k.w)),cy=Math.max(k.y,Math.min(b.y,k.y+k.h)),dx=b.x-cx,dy=b.y-cy;
   if(dx*dx+dy*dy<R*R){hitBrick(k,b);if(!b.fire){if(dx===0&&dy===0)b.vy=-b.vy;else if(Math.abs(dx)>Math.abs(dy)){b.vx=Math.sign(dx)*Math.abs(b.vx);b.x=cx+Math.sign(dx)*R}else{b.vy=Math.sign(dy)*Math.abs(b.vy);b.y=cy+Math.sign(dy)*R}fixV(b);break}}}}
 for(const b of balls){if(!b.stuck){b.tr.push(b.x,b.y);if(b.tr.length>16)b.tr.splice(0,2)}}
 for(const k of bricks)if(k.fl>0)k.fl--;
 const out=balls.filter(b=>b.y>=H+10);balls=balls.filter(b=>b.y<H+10);
 if(!balls.length&&out.length){loseLife(out[0]);if(phase!=='play')return}
 for(const d of drops){d.y+=2.1;if(d.y+8>=PY&&d.y-8<=PY+PH&&Math.abs(d.x-pad)<hw+12){d.y=H+50;score+=50;const[col,l]=PU[d.t];FX.arp([72,79,84],.05,{type:'triangle',v:.05});FX.buzz(15);P.burst(d.x,PY,14,{colors:[col,'#fff'],speed:4,life:30});
  P.text(pad,PY-24,{W:'WIDE!',M:'MULTI!',S:'SLOW-MO!',F:'FIREBALL!',H:'+1 LIFE'}[d.t],col);
  if(d.t==='W')wideT=900;if(d.t==='S')slowT=600;if(d.t==='F')fireT=480;if(d.t==='H'){lives=Math.min(5,lives+1);hud()}
  if(d.t==='M'){const b=balls.find(q=>!q.stuck)||balls[0];for(const a of[-.45,.45])balls.push({x:b.x,y:b.y,vx:b.vx*Math.cos(a)-b.vy*Math.sin(a),vy:b.vx*Math.sin(a)+b.vy*Math.cos(a),tr:[],stuck:b.stuck})}}}
 drops=drops.filter(d=>d.y<H);
 if(!bricks.some(k=>k.hp>0)){const boss=LV[lv%LV.length].boss;score+=500+lives*100;phase='clear';clearT=boss?170:120;balls=[];drops=[];banner={t:clearT,a:boss?'KRAMPUS DEFEATED!':'LEVEL CLEAR!',b:'+'+(500+lives*100)+(boss?' · +1 life':'')};if(boss)lives=Math.min(5,lives+1);FX.arp(boss?[60,64,67,72,76,79]:[64,67,72],.09,{type:'triangle',v:.06});FX.buzz([40,30,80]);shk=boss?10:4}
 P.step();hud()}
function pill(x,y,t){const[col,l]=PU[t];c.shadowColor=col;c.shadowBlur=10;c.fillStyle=col;c.beginPath();c.roundRect(x-15,y-8,30,16,8);c.fill();c.shadowBlur=0;c.strokeStyle='#000';c.lineWidth=2;c.stroke();c.fillStyle='#000';c.font='900 12px monospace';c.textAlign='center';c.fillText(l,x,y+4)}
function draw(){c.save();c.setTransform(2,0,0,2,0,0);
 if(shk>.3){c.translate((Math.random()-.5)*shk,(Math.random()-.5)*shk);shk*=.88}else shk=0;
 const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#150c35');bg.addColorStop(1,'#0b0820');c.fillStyle=bg;c.fillRect(-10,-10,W+20,H+20);
 c.fillStyle='#ffffff30';for(let i=0;i<28;i++){const x=(i*97)%W,y=((i*53+tick*(.15+i%3*.1))%H);c.fillRect(x,y,1.5,1.5)}
 c.fillStyle='#ffffff08';for(let i=0;i<H;i+=4)c.fillRect(0,i,W,1);
 const boss=LV[lv%LV.length].boss;
 for(const k of bricks)if(k.hp>0){c.fillStyle=k.fl>0?'#fff':k.col;c.fillRect(k.x,k.y,k.w,k.h);c.fillStyle='#ffffff55';c.fillRect(k.x,k.y,k.w,3);c.fillStyle='#00000040';c.fillRect(k.x,k.y+k.h-3,k.w,3);
  if(k.max>1){c.strokeStyle=k.hp===k.max?'#fff':'#000a';c.lineWidth=1.5;c.strokeRect(k.x+1,k.y+1,k.w-2,k.h-2);if(k.hp<k.max){c.beginPath();c.moveTo(k.x+3,k.y+k.h-3);c.lineTo(k.x+k.w/2,k.y+k.h/2);c.lineTo(k.x+k.w-4,k.y+3);c.stroke()}}}
 if(boss&&phase==='play'){const left=bricks.reduce((a,k)=>a+Math.max(0,k.hp),0)/bossMax;c.fillStyle='#000';c.fillRect(10,8,W-62,12);c.fillStyle=left>.3?'#ff2e63':'#ffd400';c.fillRect(12,10,(W-66)*left,8);c.fillStyle='#fff';c.font='900 9px monospace';c.textAlign='center';c.fillText('KRAMPUS',(W-52)/2,17)}
 const hw=(wideT>0?pw*1.6:pw)/2,pc=fireT>0?'#ff9f1c':wideT>0?'#2ee6ff':'#ffd400',sq=squash*3;
 if(phase==='play'||phase==='clear'||phase==='over'){c.shadowColor=pc;c.shadowBlur=12;c.fillStyle=pc;c.beginPath();c.roundRect(pad-hw,PY+sq,hw*2,PH-sq,5);c.fill();c.shadowBlur=0;c.fillStyle='#ffffff90';c.fillRect(pad-hw+5,PY+sq+1.5,hw*2-10,2);c.fillStyle='#000';c.fillRect(pad-hw+3,PY+PH-3,hw*2-6,2)}
 for(const b of balls){const col=b.fire?'#ff9f1c':'#fff';for(let i=0;i<b.tr.length;i+=2){const f=i/b.tr.length;c.globalAlpha=f*.45;c.fillStyle=b.fire?'#ff5a1c':'#2ee6ff';c.beginPath();c.arc(b.tr[i],b.tr[i+1],R*f*1.1,0,6.283);c.fill()}c.globalAlpha=1;c.shadowColor=b.fire?'#ff5a1c':'#2ee6ff';c.shadowBlur=14;c.fillStyle=col;c.beginPath();c.arc(b.x,b.y,R,0,6.283);c.fill();c.shadowBlur=0}
 for(const d of drops)pill(d.x,d.y,d.t);
 P.draw(c);
 /* timers */
 let ty=H-14;for(const[v,max,col,l]of[[wideT,900,'#2ee6ff','W'],[slowT,600,'#7dff5a','S'],[fireT,480,'#ff9f1c','F']])if(v>0){c.fillStyle='#000a';c.fillRect(8,ty-2,64,8);c.fillStyle=col;c.fillRect(10,ty,60*v/max,4);c.font='900 9px monospace';c.textAlign='left';c.fillStyle=col;c.fillText(l,76,ty+5);ty-=11}
 if(mult()>1&&phase==='play'){c.font='900 14px Impact,sans-serif';c.textAlign='right';c.fillStyle='#ff5c8a';c.fillText('COMBO x'+mult()+' · '+combo,W-8,H-8)}
 if(phase==='play'&&balls.some(b=>b.stuck)){c.textAlign='center';c.font='900 16px "Courier New",monospace';c.lineWidth=4;c.strokeStyle='#000';const msg=arm>0?(lost>0?'BALL LOST!':'GET READY'):(lost>0||tick%60<40?'TAP TO LAUNCH':'');c.strokeText(msg,W/2,H-90);c.fillStyle='#fff';c.fillText(msg,W/2,H-90);if(lost>0&&arm<=0){c.font='900 11px "Courier New",monospace';c.fillStyle='#ffd400';c.fillText(lives+(lives===1?' life left':' lives left'),W/2,H-72)}}
 if(banner&&banner.t>0){banner.t--;const a=Math.min(1,banner.t/25);c.globalAlpha=a;c.textAlign='center';c.font='900 30px Impact,sans-serif';c.lineWidth=6;c.strokeStyle='#000';c.strokeText(banner.a,W/2,H*.5);c.fillStyle='#ffd400';c.fillText(banner.a,W/2,H*.5);c.font='900 16px "Courier New",monospace';c.strokeText(banner.b,W/2,H*.5+24);c.fillStyle='#fff';c.fillText(banner.b,W/2,H*.5+24);c.globalAlpha=1}
 c.restore()}
var acc=0,lt=0;function loop(t){if(!lt)lt=t;acc+=Math.min(100,t-lt);lt=t;var n=0;while(acc>=16.67&&n<6){if(run&&!paused)step();acc-=16.67;n++}try{draw()}catch(e){}requestAnimationFrame(loop)}
function launch(){if(!run||paused||arm>0||phase!=='play')return;let go=false;for(const b of balls)if(b.stuck){b.stuck=false;go=true}if(go)FX.arp([67,74],.04,{v:.05})}
function end(){run=false;phase='over';const b=XC.best('bricks-best',score);hud();const lt=XC.get('bricks-lv')||0;if(lv+1>lt)XC.set('bricks-lv',lv+1);
 FX.arp(b.rec?[67,71,74,79,83]:[67,64,60],.09,{type:'triangle',v:.06});
 XC.over({img:A+'krampus_face.jpg',title:b.rec?'NEW HI-SCORE!':'GAME OVER',stats:`Score <b>${score}</b> · Reached level ${lv+1}: ${lvName()}<br>Best combo <b>${bestCombo}</b> · Best score ${b.best}`,text:`I scored ${score} in X-COMIX Brick Breaker and made it to ${lvName()}. Beat me.`,path:'bricks/',again:start});
 const back=document.querySelector('#over a[href="../"]');if(back)back.href='../../'}
cv.style.touchAction='none';const pos=e=>{const r=cv.getBoundingClientRect();return(e.clientX-r.left)/r.width*W};
/* touch = relative drag, so your finger never hides the paddle and it never jumps; mouse = follows the pointer */
cv.addEventListener('pointerdown',e=>{e.preventDefault();const x=pos(e);if(e.pointerType==='mouse')tx=x;else{drag={x0:x,p0:pad};tx=null}launch()});
cv.addEventListener('pointermove',e=>{const x=pos(e);if(e.pointerType==='mouse')tx=x;else if(drag)tx=drag.p0+(x-drag.x0)*1.35});
const up=e=>{if(e.pointerType!=='mouse'){drag=null;tx=null}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
function pause(p){if(!run||phase==='title')return;paused=p===undefined?!paused:p;XC.$('#pzo').hidden=!paused;XC.$('#pz').textContent=paused?'▶':'⏸'}
XC.$('#pz').onclick=()=>pause();XC.$('#resume').onclick=()=>pause(false);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
addEventListener('keydown',e=>{keys[e.key]=1;if(e.key===' '){launch();e.preventDefault()}if(e.key==='p'||e.key==='Escape')pause();if(String(e.key).indexOf('Arrow')===0)tx=null});addEventListener('keyup',e=>keys[e.key]=0);
XC.muteBtn();hud();
var ready=false;function boot(){if(ready)return;ready=true;try{build()}catch(e){bricks=[];serve()}banner=null;requestAnimationFrame(loop);
 XC.title(stage,{name:'BRICK BREAKER',img:A+'krampus_face.jpg',how:'Drag anywhere to slide the paddle (your finger never has to cover it). Tap to launch. Catch the falling capsules: W wide · M multi-ball · S slow · F fireball · ♥ extra life. Chain bricks without touching the paddle for a combo.',best:XC.get('bricks-best'),start:start})}
Promise.all(Object.values(imgs).map(function(i){return new Promise(function(r){if(i.complete&&i.naturalWidth)return r();i.onload=i.onerror=r})})).then(boot);setTimeout(boot,2500);
