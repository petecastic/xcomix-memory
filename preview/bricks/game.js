const A='../../arcade/art/',cv=XC.$('#cv'),c=cv.getContext('2d'),W=360,H=480,stage=XC.$('#stage'),$=XC.$;
XC.muted=XC.get('muted')===true; /* preview: sound on unless you muted it */
cv.width=W*2;cv.height=H*2;c.setTransform(2,0,0,2,0,0);
const PY=H-34,PH=11,R=5.5;
const PAL={A:'#c0533a',B:'#8a5a3c',C:'#5b6ea8',D:'#3d8a5a',G:'#ffd45a',S:'#9aa3b5',Y:'#ffd400',X:'#ff6a1c',R:'#2ee6c0'};
const CLOCK=['....AAAAAA....','..AAAAYAAAAA..','.AAAAAYAAAAAA.','AAAAAAYAAAAAAA','AAAAAGGYYAAAAA','.AAAAAAAAAAAA.','.AAAAAAAAAAAA.','..AAAAAAAAAA..','....AAAAAA....'];
const LV=[
 {name:'MILL STREET',map:['..AA....BB....','.AAAA..BBBB..','.AGAG..BGBG..','CAAAAACBBBBBDD','CAGAGACBGBGBDD','CAAAAACBBBBBDD','CAADAACBBDBBDD'],mis:['gold','Break every gold brick while over half the wall still stands']},
 {name:'BEAR',img:'bear_face',mis:['combo15','Reach a x15 brick combo']},
 {name:'NIGHT SHIFT',map:['..SS......SS..','.CCCCCCCCCCCC.','DDDDDDDDDDDDDD','..GG.GGGG.GG..','AAAAAAAAAAAAAA','.BBBBBBBBBBBB.','..SSSSSSSSSS..'],mis:['time60','Clear it in 60 seconds']},
 {name:'ZIB',img:'zib_face',boom:.09,mis:['pow3','Catch 3 capsules']},
 {name:'WORMHOLE',map:['DD..........DD','.CCCCCCCCCCCC.','..BBBBBBBBBB..','...AAAAAAAA...','....YYYYYY....'],portals:[[60,300],[300,240]],mis:['time70','Clear it in 70 seconds']},
 {name:'12:49',map:CLOCK,move:1,mis:['combo20','Reach a x20 brick combo']},
 {name:'BOSS: KRAMPUS',img:'krampus_face',boss:'k',mis:['time150','Beat Krampus in 2 min 30']},
 {name:'REGEN ROW',map:['RRRRRRRRRRRRRR','AAAAAAAAAAAAAA','RBBBBBBBBBBBBR','CCCCCCCCCCCCCC','RDDDDDDDDDDDDR'],mis:['pow4','Catch 4 capsules']},
 {name:'EXPLOSIVE ALLEY',map:['AXAAAAXXAAAAXA','BBBXBBBBBBXBBB','CCCCCXCCXCCCCC','DXDDDDDDDDDDXD','AAAAXAAAAXAAAA','GGGGGGGGGGGGGG'],mis:['boom8','Blow up 8 bricks with explosions']},
 {name:'BOSS: OVERMIND',img:'overmind_head',boss:'o',mis:['time180','Beat the Overmind in 3 minutes']}];
const PU={W:['#2ee6ff','W'],M:['#ff2e63','M'],S:['#7dff5a','S'],F:['#ff9f1c','F'],H:['#ff7aa8','♥'],L:['#b66dff','L'],C:['#4a7bff','C'],B:['#e8f0ff','B']};
const PUBAG='WWWWMMMMSSSFFFLLLCCCBBH';
let bricks=[],balls=[],drops=[],lasers=[],bolts=[],portals=[],P=new FX.Parts(),lv=0,endless=false,lives=3,score=0,combo=0,bestCombo=0,run=false,phase='title',paused=false,M={};
let pad=W/2,pw=78,tx=null,drag=null,wideT=0,slowT=0,fireT=0,laserT=0,catchT=0,shrinkT=0,shield=false,arm=0,shk=0,squash=0,tick=0,clearT=0,banner=null,lost=0,sway=0,bossMax=1,spd=4,keys={},lostBalls=0;
const imgs={};LV.forEach(l=>{if(l.img){const i=new Image();i.src=A+l.img+'.jpg';imgs[l.img]=i}});
let cp={s:0,l:3},won=false;const L=()=>LV[lv%LV.length];
const mult=()=>Math.min(8,1+Math.floor(combo/5));
const lvName=()=>endless?(L().name+(lv>=LV.length?' +'+Math.floor(lv/LV.length):'')):L().name;
const ls=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const mapStars=()=>{const a=ls('bricks-map',[]);while(a.length<LV.length)a.push(0);return a};
function build(){cp={s:score,l:lives};const Lv=L(),cols=14;bricks=[];sway=0;portals=(Lv.portals||[]).map(p=>({x:p[0],y:p[1]}));lasers=[];bolts=[];
 M={maxCombo:0,caught:0,boom:0,frames:0,goldOK:false};
 if(Lv.map){const bw=W/cols,bh=15;Lv.map.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch!=='.'){const hp=ch==='G'?2:ch==='S'?3:1;bricks.push({bx:x*bw,x:x*bw,y:56+y*bh,w:bw-1.5,h:bh-1.5,col:PAL[ch],hp,max:hp,fl:0,t:ch,rgn:ch==='R',rg:0,row:y})}}))}
 else{const rows=12,bw=W/cols,bh=16;let d=null;
  try{const o=document.createElement('canvas');o.width=cols;o.height=rows;const oc=o.getContext('2d');oc.drawImage(imgs[Lv.img],0,0,cols,rows);d=oc.getImageData(0,0,cols,rows).data}catch(e){d=null}
  const FB={bear_face:[140,90,50],zib_face:[120,200,80],overmind_head:[150,90,220],krampus_face:[110,80,50]}[Lv.img]||[200,120,60];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){let r,g,b;
   if(d){const i=(y*cols+x)*4;r=d[i];g=d[i+1];b=d[i+2];if(r+g+b>720||d[i+3]<40)continue}
   else{const dx=(x-cols/2+.5)/(cols/2),dy=(y-rows/2+.5)/(rows/2);if(dx*dx+dy*dy>1)continue;const k=1-.35*y/rows;r=FB[0]*k+40*(y<4);g=FB[1]*k+40*(y<4);b=FB[2]*k}
   const hp=Lv.boss&&x>=4&&x<=9&&y>=3&&y<=8?2:1,bomb=Lv.boom&&Math.random()<Lv.boom&&!Lv.boss;
   bricks.push({bx:x*bw,x:x*bw,y:46+y*bh,w:bw-1.5,h:bh-1.5,col:bomb?PAL.X:'rgb('+(r|0)+','+(g|0)+','+(b|0)+')',hp,max:hp,fl:0,t:bomb?'X':'i',rgn:false,rg:0,row:y})}}
 M.goldN=bricks.filter(k=>k.t==='G').length;M.otherN=bricks.length-M.goldN;
 bossMax=bricks.reduce((a,k)=>a+k.hp,0)||1;
 spd=4+Math.min(endless?lv:lv*.55,14)*.17;serve();banner={t:130,a:endless?'LEVEL '+(lv+1):'LEVEL '+(lv+1),b:lvName()};FX.arp([60,64,67],.07,{type:'triangle',v:.05});misUI()}
function serve(){shield=false;arm=45;pw=78;wideT=slowT=fireT=laserT=catchT=shrinkT=0;combo=0;pad=W/2;const a=(Math.random()-.5)*.8;balls=[{x:W/2,y:PY-R-1,vx:spd*Math.sin(a),vy:-spd*Math.cos(a),stuck:true,off:0,tr:[],pcd:0}];drops=[];lasers=[];bolts=[]}
function startLevel(i){won=false;endless=false;lv=i;lives=3;score=0;lostBalls=0;bestCombo=0;phase='play';run=true;paused=false;$('#menu').hidden=true;build();hud()}
function startEndless(){won=false;endless=true;lv=0;lives=3;score=0;lostBalls=0;bestCombo=0;phase='play';run=true;paused=false;$('#menu').hidden=true;build();hud()}
function hud(){$('#sc').textContent=score;$('#lv').textContent=endless?(lv+1):(lv+1);$('#li').textContent='♥'.repeat(Math.max(0,lives));$('#hi').textContent=XC.get('bricks-best')??'—'}
const misOK=id=>{const m=/^(combo|time|pow|boom)(\d+)$/.exec(id);if(id==='gold')return M.goldOK;if(!m)return false;const n=+m[2];return m[1]==='combo'?M.maxCombo>=n:m[1]==='time'?M.frames<=n*60:m[1]==='pow'?M.caught>=n:M.boom>=n};
let lastMis='';function misUI(){const el=$('#mis');if(endless||!run&&phase==='title'){el.textContent=endless?'ENDLESS: no mission, just survive and score':'';return}const id=L().mis[0],tm=/^time(\d+)$/.exec(id);let ok=misOK(id),extra='';
 if(tm){ok=false;const left=Math.ceil(+tm[1]-M.frames/60);extra=left>=0?' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+' left':' · too slow, but you can still clear it'}
 const s='Mission: '+L().mis[1]+(ok?' ✓':'')+extra;if(s!==lastMis){lastMis=s;el.className='mis'+(ok?' ok':'');el.textContent=s;if(ok)FX.arp([79,84],.05,{type:'triangle',v:.04})}}
function fixV(b){const s=Math.hypot(b.vx,b.vy)||1,mv=.32*s;if(Math.abs(b.vy)<mv){b.vy=(b.vy<0?-1:1)*mv;b.vx=(b.vx<0?-1:1)*Math.sqrt(Math.max(0,s*s-mv*mv))}}
function damage(k,n,src){k.hp-=n;k.fl=5;if(k.hp>0){FX.tone(170,.05,{v:.035});P.burst(k.x+k.w/2,k.y+k.h/2,3,{colors:['#fff','#9aa3b5'],speed:2,life:14,size:2});return}breakBrick(k,src)}
function breakBrick(k,src){const m=src&&src.vx!==undefined?mult():1;score+=10*m*k.max;shk=Math.max(shk,L().boss?2.5:1);
 P.burst(k.x+k.w/2,k.y+k.h/2,src&&src.fire?10:7,{colors:[k.col,'#fff',k.col],speed:3.2,life:26,size:3.5});
 if(src&&src.vx!==undefined){FX.tone(FX.N(58+Math.min(combo,22)),.07,{v:.04});if(combo&&combo%10===0){P.text(W/2,H*.55,'COMBO x'+m+'!','#ff5c8a',true);FX.arp([72,76,79],.05,{v:.04});FX.buzz(25)}}
 else FX.tone(FX.N(70),.05,{v:.03});
 if(k.t==='G'){M.goldN--;if(M.goldN<=0&&bricks.filter(q=>q.t!=='G'&&q.hp>0).length/Math.max(1,M.otherN)>=.5)M.goldOK=true}
 if(k.rgn)k.rg=340;
 if(src!=='drop'&&Math.random()<(k.max>1?.2:.1)&&k.t!=='X')drops.push({x:k.x+k.w/2,y:k.y+k.h/2,t:PUBAG[Math.random()*PUBAG.length|0]});
 if(k.t==='X'){ARC.award('b_boom');shk=8;FX.noise(.3,{v:.09,freq:300,type:'lowpass'});FX.tone(90,.35,{type:'sawtooth',v:.07,slide:.4});FX.buzz(30);const cx=k.x+k.w/2,cy=k.y+k.h/2;P.burst(cx,cy,34,{colors:['#ff6a1c','#ffd400','#fff'],speed:6,life:30,size:4});
  for(const q of bricks)if(q!==k&&q.hp>0&&Math.hypot(q.x+q.w/2-cx,q.y+q.h/2-cy)<44){M.boom++;damage(q,99,'blast')}}}
function hitBrick(k,b){combo++;bestCombo=Math.max(bestCombo,combo);M.maxCombo=Math.max(M.maxCombo,combo);if(combo>=25)ARC.award('b_combo25');damage(k,b.fire?99:1,b)}
function loseLife(b){lives--;lostBalls++;shk=12;combo=0;P.burst(b.x,H-8,24,{colors:['#ff2e63','#fff','#ffd400'],speed:5,life:34,up:2});FX.tone(220,.5,{type:'sawtooth',v:.07,slide:.25});FX.buzz([60,40,60]);hud();
 if(lives<=0){end();return}lost=100;serve()}
function hwNow(){return pw*(wideT>0?1.6:1)*(shrinkT>0?.55:1)/2}
function step(){tick++;
 if(phase==='clear'){clearT--;if(Math.random()<.35)P.burst(Math.random()*W,H*.4,6,{speed:3,life:40,up:2,colors:['#ffd400','#ff2e63','#2ee6ff','#7dff5a']});P.step();if(clearT<=0)afterClear();return}
 M.frames++;const hw=hwNow();
 if(keys.ArrowLeft)pad-=7;if(keys.ArrowRight)pad+=7;if(tx!=null)pad+=(tx-pad)*.55;pad=Math.max(hw,Math.min(W-hw,pad));
 wideT--;slowT--;fireT--;laserT--;catchT--;shrinkT--;if(arm>0)arm--;if(lost>0)lost--;squash*=.8;
 const Lv=L();
 if(Lv.boss){sway=Math.sin(tick*.025)*(Lv.boss==='o'?20:24);for(const k of bricks)k.x=k.bx+sway}
 else if(Lv.move){for(const k of bricks)k.x=k.bx+Math.sin(tick*.03+k.row*.6)*14*(k.row%2?1:-1)}
 if(Lv.boss==='o'&&tick%150===0){const al=bricks.filter(k=>k.hp>0);if(al.length){const k=al[Math.random()*al.length|0];bolts.push({x:k.x+k.w/2,y:k.y+k.h});FX.tone(500,.25,{type:'sawtooth',v:.04,slide:.3})}}
 for(const k of bricks)if(k.hp<=0&&k.rgn&&k.rg>0){k.rg--;if(k.rg===0&&bricks.some(q=>q.hp>0&&!q.rgn)){k.hp=1;k.fl=8;P.burst(k.x+k.w/2,k.y+k.h/2,5,{colors:[k.col,'#fff'],speed:2,life:18,size:2.5})}}
 if(laserT>0&&tick%14===0){lasers.push({x:pad-hw*.8,y:PY},{x:pad+hw*.8,y:PY});FX.tone(900,.05,{type:'square',v:.03,slide:.4})}
 for(const z of lasers){z.y-=9;for(const k of bricks){if(k.hp>0&&z.x>=k.x&&z.x<=k.x+k.w&&z.y<=k.y+k.h&&z.y>=k.y-6){damage(k,1,'laser');z.y=-50;break}}}
 lasers=lasers.filter(z=>z.y>-20);
 const sp=slowT>0?.65:1,N=2;
 for(let s=0;s<N;s++)for(const b of balls){if(b.stuck){b.x=pad+(b.off||0);b.y=PY-R-1;if(b.hold!==undefined&&s===0&&++b.hold>200){b.hold=undefined;release(b)}continue}
  b.fire=fireT>0;b.x+=b.vx*sp/N;b.y+=b.vy*sp/N;if(b.pcd>0)b.pcd-=1/N;
  for(let i=0;i<portals.length;i++){const p=portals[i];if(b.pcd<=0&&Math.hypot(b.x-p.x,b.y-p.y)<13){const o=portals[1-i],sd=Math.hypot(b.vx,b.vy)||1;b.x=o.x+b.vx/sd*16;b.y=o.y+b.vy/sd*16;b.pcd=40;FX.tone(300,.18,{type:'sine',v:.06,slide:3});P.burst(p.x,p.y,10,{colors:['#b66dff','#2ee6ff'],speed:3,life:20});P.burst(o.x,o.y,10,{colors:['#b66dff','#2ee6ff'],speed:3,life:20});break}}
  if(b.x<R){b.x=R;b.vx=Math.abs(b.vx);fixV(b);FX.tone(250,.03,{v:.03})}else if(b.x>W-R){b.x=W-R;b.vx=-Math.abs(b.vx);fixV(b);FX.tone(250,.03,{v:.03})}
  if(b.y<R){b.y=R;b.vy=Math.abs(b.vy);FX.tone(300,.03,{v:.03})}
  if(shield&&b.vy>0&&b.y>H-12){shield=false;b.vy=-Math.abs(b.vy);b.y=H-12;P.burst(b.x,H-8,16,{colors:['#e8f0ff','#2ee6ff'],speed:4,life:22});FX.arp([84,72],.05,{v:.05});FX.buzz(20)}
  if(b.vy>0&&b.y+R>=PY&&b.y-R<=PY+PH&&Math.abs(b.x-pad)<hw+R){const t=Math.max(-1,Math.min(1,(b.x-pad)/hw));
   if(catchT>0&&!b.stuck){b.stuck=true;b.off=b.x-pad;b.hold=0;b.y=PY-R-1;squash=1;FX.tone(200,.1,{type:'triangle',v:.06});continue}
   spd=Math.min(spd+.012,4+Math.min(endless?lv:lv*.55,14)*.17+1.3);const a=t*1.12;b.vx=spd*Math.sin(a);b.vy=-spd*Math.cos(a);b.y=PY-R;squash=1;combo=0;FX.tone(160,.07,{type:'triangle',v:.07,slide:1.8});FX.noise(.03,{v:.03,freq:1500});FX.buzz(8);P.burst(b.x,PY,4,{colors:['#ffd400','#fff'],speed:2,life:14,size:2,grav:.08})}
  for(const k of bricks){if(k.hp<=0)continue;const cx=Math.max(k.x,Math.min(b.x,k.x+k.w)),cy=Math.max(k.y,Math.min(b.y,k.y+k.h)),dx=b.x-cx,dy=b.y-cy;
   if(dx*dx+dy*dy<R*R){hitBrick(k,b);if(!b.fire){if(dx===0&&dy===0)b.vy=-b.vy;else if(Math.abs(dx)>Math.abs(dy)){b.vx=Math.sign(dx)*Math.abs(b.vx);b.x=cx+Math.sign(dx)*R}else{b.vy=Math.sign(dy)*Math.abs(b.vy);b.y=cy+Math.sign(dy)*R}fixV(b);break}}}}
 for(const b of balls){if(!b.stuck){b.tr.push(b.x,b.y);if(b.tr.length>16)b.tr.splice(0,2)}}
 for(const k of bricks)if(k.fl>0)k.fl--;
 const out=balls.filter(b=>b.y>=H+10);balls=balls.filter(b=>b.y<H+10);
 if(!balls.length&&out.length){loseLife(out[0]);if(phase!=='play')return}
 for(const bo of bolts){bo.y+=2.8;if(bo.y>PY&&bo.y<PY+PH+8&&Math.abs(bo.x-pad)<hw+4){bo.y=H+50;shrinkT=360;shk=8;FX.tone(120,.3,{type:'sawtooth',v:.07,slide:.5});FX.buzz(50);P.text(pad,PY-24,'ZAPPED!','#b66dff')}}
 bolts=bolts.filter(b=>b.y<H);
 for(const d of drops){d.y+=2.1;if(d.y+8>=PY&&d.y-8<=PY+PH&&Math.abs(d.x-pad)<hw+12){d.y=H+50;score+=50;M.caught++;const[col,l]=PU[d.t];FX.arp([72,79,84],.05,{type:'triangle',v:.05});FX.buzz(15);P.burst(d.x,PY,14,{colors:[col,'#fff'],speed:4,life:30});
  P.text(pad,PY-24,{W:'WIDE!',M:'MULTI!',S:'SLOW-MO!',F:'FIREBALL!',H:'+1 LIFE',L:'LASERS!',C:'CATCH!',B:'SHIELD!'}[d.t],col);
  if(d.t==='W')wideT=900;if(d.t==='S')slowT=600;if(d.t==='F')fireT=480;if(d.t==='H'){lives=Math.min(5,lives+1);hud()}if(d.t==='L'){laserT=540;ARC.award('b_laser')}if(d.t==='C')catchT=900;if(d.t==='B')shield=true;
  if(d.t==='M'){const b=balls.find(q=>!q.stuck)||balls[0];for(const a of[-.45,.45])balls.push({x:b.x,y:b.y,vx:b.vx*Math.cos(a)-b.vy*Math.sin(a),vy:b.vx*Math.sin(a)+b.vy*Math.cos(a),tr:[],stuck:b.stuck,off:b.off||0,pcd:0})}}}
 drops=drops.filter(d=>d.y<H);
 if(!bricks.some(k=>k.hp>0&&!k.rgn))cleared();
 P.step();hud();misUI()}
function cleared(){const boss=L().boss;for(const k of bricks)if(k.hp>0){k.hp=0;P.burst(k.x+k.w/2,k.y+k.h/2,4,{colors:[k.col,'#fff'],speed:3,life:24})}
 score+=500+lives*100;phase='clear';clearT=boss?170:110;balls=[];drops=[];lasers=[];bolts=[];banner={t:clearT,a:boss?(boss==='o'?'OVERMIND OFFLINE!':'KRAMPUS DEFEATED!'):'LEVEL CLEAR!',b:'+'+(500+lives*100)};FX.arp(boss?[60,64,67,72,76,79]:[64,67,72],.09,{type:'triangle',v:.06});FX.buzz([40,30,80]);shk=boss?10:4;ARC.award('b_lv1');
 if(!endless){if(lv===6)ARC.award('b_krampus');if(lv===9)ARC.award('b_overmind')}}
function afterClear(){if(endless){if(L().boss)lives=Math.min(5,lives+1);lv++;phase='play';build();hud();return}
 const okM=misOK(L().mis[0]),stars=1+(okM?1:0)+(lostBalls===0?1:0),a=mapStars(),first=!a[lv];if(stars>a[lv]){a[lv]=stars;try{localStorage.setItem('bricks-map',JSON.stringify(a))}catch(e){}}
 const tot=a.reduce((x,y)=>x+y,0);if(tot>=15)ARC.award('b_stars15');won=true;run=false;phase='over';
 menu(`<div class="big">${L().boss?'BOSS DOWN!':'LEVEL CLEAR!'}</div><div class="st">${[0,1,2].map(i=>`<i class="${i<stars?'on':''}">★</i>`).join('')}</div><div style="font-size:12px;color:#bbb">★ clear · ★ mission · ★ no ball lost</div><div class="ms ${okM?'ok':''}">${okM?'✅':'◻'} ${L().mis[1]}</div><div class="ms ${lostBalls===0?'ok':''}">${lostBalls===0?'✅':'◻'} Lost no balls</div><div style="margin:6px">Score <b style="color:#ffd400">${score}</b> · Best combo <b style="color:#ffd400">${bestCombo}</b></div><div class="row">${lv<LV.length-1?'<button type="button" id="mnext" class="go">Next level →</button>':''}<button type="button" id="mretry">Retry</button><button type="button" id="mmap">Map</button></div>`,{next:()=>startLevel(lv+1),retry:()=>startLevel(lv),map:levelMap});
 [0,1,2].forEach(i=>{if(i<stars)setTimeout(()=>FX.tone(FX.N(72+i*4),.2,{type:'triangle',v:.06}),300+i*300)})}
function menu(html,h){const m=$('#menu');m.innerHTML=html;m.hidden=false;if(h){const n=$('#mnext'),r=$('#mretry'),p=$('#mmap');if(n)n.onclick=h.next;if(r)r.onclick=h.retry;if(p)p.onclick=h.map}}
function levelMap(){run=false;phase='title';const a=mapStars(),tot=a.reduce((x,y)=>x+y,0);$('#mis').textContent='';lastMis='';
 let h=`<h2>CHOOSE A LEVEL</h2><div style="font-size:12px;color:#bbb;margin-bottom:4px">★ ${tot} / ${LV.length*3} · ★ clear · ★ mission · ★ no ball lost</div>`;
 LV.forEach((l,i)=>{const open=i===0||a[i-1]>0;h+=`<button type="button" class="lv ${l.boss?'boss':''} ${open?'':'lock'}" data-i="${i}"><span class="n">${open?i+1:'🔒'}</span><span>${l.name}<small>${l.mis[1]}</small></span><span class="s">${'★'.repeat(a[i])}${'☆'.repeat(3-a[i])}</span></button>`});
 h+=`<button type="button" class="lv endless" id="mend"><span class="n">∞</span><span>ENDLESS<small>All levels on a loop, getting faster. Best ${XC.get('bricks-best')??'—'}</small></span></button>`;
 $('#menu').innerHTML=h;$('#menu').hidden=false;$('#menu').scrollTop=0;document.querySelectorAll('#menu .lv[data-i]').forEach(b=>b.onclick=()=>{if(b.classList.contains('lock'))return;startLevel(+b.dataset.i)});$('#mend').onclick=startEndless}
function end(){won=false;run=false;phase='over';hud();FX.arp([67,64,60],.09,{type:'triangle',v:.06});
 if(endless){const b=XC.best('bricks-best',score);if(b.rec)FX.arp([67,71,74,79,83],.09,{type:'triangle',v:.06});
  XC.over({img:A+'krampus_face.jpg',title:b.rec?'NEW HI-SCORE!':'GAME OVER',stats:`Score <b>${score}</b> · Reached level ${lv+1}: ${lvName()}<br>Best combo <b>${bestCombo}</b> · Best score ${b.best}`,text:`I scored ${score} in X-COMIX Brick Breaker Endless and made it to ${lvName()}. Beat me.`,path:'bricks/',again:startEndless});
  const back=document.querySelector('#over a[href="../"]');if(back)back.href='../../';return}
 menu(`<div class="big">GAME OVER</div><div style="margin:8px">${L().name}<br>Score <b style="color:#ffd400">${score}</b> · Best combo <b style="color:#ffd400">${bestCombo}</b></div><div class="ms ${misOK(L().mis[0])?'ok':''}">Mission: ${L().mis[1]}</div><div class="row"><button type="button" id="mretry" class="go">Retry</button><button type="button" id="mmap">Map</button></div>`,{retry:()=>startLevel(lv),map:levelMap})}
function draw(){c.save();c.setTransform(2,0,0,2,0,0);
 if(shk>.3){c.translate((Math.random()-.5)*shk,(Math.random()-.5)*shk);shk*=.88}else shk=0;
 const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#150c35');bg.addColorStop(1,'#0b0820');c.fillStyle=bg;c.fillRect(-10,-10,W+20,H+20);
 c.fillStyle='#ffffff30';for(let i=0;i<28;i++){const x=(i*97)%W,y=((i*53+tick*(.15+i%3*.1))%H);c.fillRect(x,y,1.5,1.5)}
 c.fillStyle='#ffffff08';for(let i=0;i<H;i+=4)c.fillRect(0,i,W,1);
 const boss=L().boss;
 for(const p of portals){for(let r=0;r<3;r++){c.strokeStyle=r%2?'#2ee6ff':'#b66dff';c.lineWidth=2;c.beginPath();c.arc(p.x,p.y,6+r*4+Math.sin(tick*.1+r)*1.5,tick*.05*(r%2?1:-1),tick*.05*(r%2?1:-1)+4.2);c.stroke()}}
 for(const k of bricks)if(k.hp>0){c.fillStyle=k.fl>0?'#fff':k.col;c.fillRect(k.x,k.y,k.w,k.h);c.fillStyle='#ffffff55';c.fillRect(k.x,k.y,k.w,3);c.fillStyle='#00000040';c.fillRect(k.x,k.y+k.h-3,k.w,3);
  if(k.t==='X'){c.fillStyle='#000';c.font='900 11px monospace';c.textAlign='center';c.fillText('✸',k.x+k.w/2,k.y+k.h-3)}
  if(k.rgn){c.strokeStyle='#fff9';c.lineWidth=1;c.strokeRect(k.x+1.5,k.y+1.5,k.w-3,k.h-3)}
  if(k.max>1){c.strokeStyle=k.hp===k.max?'#fff':'#000a';c.lineWidth=1.5;c.strokeRect(k.x+1,k.y+1,k.w-2,k.h-2);if(k.hp<k.max){c.beginPath();c.moveTo(k.x+3,k.y+k.h-3);c.lineTo(k.x+k.w/2,k.y+k.h/2);c.lineTo(k.x+k.w-4,k.y+3);c.stroke()}}}
 else if(k.rgn&&k.rg>0&&k.rg<90){c.globalAlpha=.25+.2*Math.sin(tick*.4);c.strokeStyle=k.col;c.strokeRect(k.x+1,k.y+1,k.w-2,k.h-2);c.globalAlpha=1}
 if(boss&&phase==='play'){const left=bricks.reduce((a,k)=>a+Math.max(0,k.hp),0)/bossMax;c.fillStyle='#000';c.fillRect(10,8,W-62,12);c.fillStyle=left>.3?(boss==='o'?'#b66dff':'#ff2e63'):'#ffd400';c.fillRect(12,10,(W-66)*left,8);c.fillStyle='#fff';c.font='900 9px monospace';c.textAlign='center';c.fillText(boss==='o'?'OVERMIND':'KRAMPUS',(W-52)/2,17)}
 if(shield){c.shadowColor='#2ee6ff';c.shadowBlur=10;c.fillStyle='#e8f0ff';c.fillRect(0,H-9,W,3);c.shadowBlur=0}
 const hw=hwNow(),pc=shrinkT>0?'#b66dff':fireT>0?'#ff9f1c':laserT>0?'#b66dff':catchT>0?'#4a7bff':wideT>0?'#2ee6ff':'#ffd400',sq=squash*3;
 if(phase==='play'||phase==='clear'||phase==='over'){c.shadowColor=pc;c.shadowBlur=12;c.fillStyle=pc;c.beginPath();c.roundRect(pad-hw,PY+sq,hw*2,PH-sq,5);c.fill();c.shadowBlur=0;c.fillStyle='#ffffff90';c.fillRect(pad-hw+5,PY+sq+1.5,hw*2-10,2);c.fillStyle='#000';c.fillRect(pad-hw+3,PY+PH-3,hw*2-6,2);if(laserT>0){c.fillStyle='#fff';c.fillRect(pad-hw*.8-2,PY-4,4,6);c.fillRect(pad+hw*.8-2,PY-4,4,6)}}
 for(const z of lasers){c.shadowColor='#b66dff';c.shadowBlur=8;c.fillStyle='#e8c8ff';c.fillRect(z.x-1.5,z.y,3,10);c.shadowBlur=0}
 for(const bo of bolts){c.strokeStyle='#d9a0ff';c.lineWidth=3;c.shadowColor='#b66dff';c.shadowBlur=10;c.beginPath();c.moveTo(bo.x,bo.y-14);c.lineTo(bo.x-4,bo.y-7);c.lineTo(bo.x+4,bo.y-2);c.lineTo(bo.x,bo.y+6);c.stroke();c.shadowBlur=0}
 for(const b of balls){const col=b.fire?'#ff9f1c':'#fff';for(let i=0;i<b.tr.length;i+=2){const f=i/b.tr.length;c.globalAlpha=f*.45;c.fillStyle=b.fire?'#ff5a1c':'#2ee6ff';c.beginPath();c.arc(b.tr[i],b.tr[i+1],R*f*1.1,0,6.283);c.fill()}c.globalAlpha=1;c.shadowColor=b.fire?'#ff5a1c':'#2ee6ff';c.shadowBlur=14;c.fillStyle=col;c.beginPath();c.arc(b.x,b.y,R,0,6.283);c.fill();c.shadowBlur=0}
 for(const d of drops){const[col,l]=PU[d.t];c.shadowColor=col;c.shadowBlur=10;c.fillStyle=col;c.beginPath();c.roundRect(d.x-15,d.y-8,30,16,8);c.fill();c.shadowBlur=0;c.strokeStyle='#000';c.lineWidth=2;c.stroke();c.fillStyle='#000';c.font='900 12px monospace';c.textAlign='center';c.fillText(l,d.x,d.y+4)}
 P.draw(c);
 let ty=H-20;for(const[v,max,col,l]of[[wideT,900,'#2ee6ff','W'],[slowT,600,'#7dff5a','S'],[fireT,480,'#ff9f1c','F'],[laserT,540,'#b66dff','L'],[catchT,900,'#4a7bff','C'],[shrinkT,360,'#ff2e63','!']])if(v>0){c.fillStyle='#000a';c.fillRect(8,ty-2,64,8);c.fillStyle=col;c.fillRect(10,ty,60*v/max,4);c.font='900 9px monospace';c.textAlign='left';c.fillStyle=col;c.fillText(l,76,ty+5);ty-=11}
 if(mult()>1&&phase==='play'){c.font='900 14px Impact,sans-serif';c.textAlign='right';c.fillStyle='#ff5c8a';c.fillText('COMBO x'+mult()+' · '+combo,W-8,H-12)}
 if(phase==='play'&&balls.some(b=>b.stuck&&b.hold===undefined)){c.textAlign='center';c.font='900 16px "Courier New",monospace';c.lineWidth=4;c.strokeStyle='#000';const msg=arm>0?(lost>0?'BALL LOST!':'GET READY'):(lost>0||tick%60<40?'TAP TO LAUNCH':'');c.strokeText(msg,W/2,H-90);c.fillStyle='#fff';c.fillText(msg,W/2,H-90);if(lost>0&&arm<=0){c.font='900 11px "Courier New",monospace';c.fillStyle='#ffd400';c.fillText(lives+(lives===1?' life left':' lives left'),W/2,H-72)}}
 else if(phase==='play'&&balls.some(b=>b.stuck)){c.textAlign='center';c.font='900 13px "Courier New",monospace';c.fillStyle='#4a7bff';c.fillText('CAUGHT! TAP TO RELEASE',W/2,H-60)}
 if(banner&&banner.t>0){banner.t--;const a=Math.min(1,banner.t/25);c.globalAlpha=a;c.textAlign='center';c.font='900 28px Impact,sans-serif';c.lineWidth=6;c.strokeStyle='#000';c.strokeText(banner.a,W/2,H*.5);c.fillStyle='#ffd400';c.fillText(banner.a,W/2,H*.5);c.font='900 16px "Courier New",monospace';c.strokeText(banner.b,W/2,H*.5+24);c.fillStyle='#fff';c.fillText(banner.b,W/2,H*.5+24);c.globalAlpha=1}
 c.restore()}
var acc=0,lt=0;function loop(t){if(!lt)lt=t;acc+=Math.min(100,t-lt);lt=t;var n=0;while(acc>=16.67&&n<6){if(run&&!paused)step();acc-=16.67;n++}try{draw()}catch(e){}requestAnimationFrame(loop)}
function release(b){b.stuck=false;const t=Math.max(-1,Math.min(1,(b.off||0)/hwNow()))*.9;b.vx=spd*Math.sin(t);b.vy=-spd*Math.cos(t);b.off=0;b.hold=undefined}
function launch(){if(!run||paused||arm>0||phase!=='play')return;let go=false;for(const b of balls)if(b.stuck){release(b);go=true}if(go)FX.arp([67,74],.04,{v:.05})}
cv.style.touchAction='none';const pos=e=>{const r=cv.getBoundingClientRect();return(e.clientX-r.left)/r.width*W};
cv.addEventListener('pointerdown',e=>{e.preventDefault();const x=pos(e);if(e.pointerType==='mouse')tx=x;else{drag={x0:x,p0:pad};tx=null}launch()});
cv.addEventListener('pointermove',e=>{const x=pos(e);if(e.pointerType==='mouse')tx=x;else if(drag)tx=drag.p0+(x-drag.x0)*1.35});
const up=e=>{if(e.pointerType!=='mouse'){drag=null;tx=null}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
function pause(p){if(!run||phase!=='play')return;paused=p===undefined?!paused:p;$('#pzo').hidden=!paused;$('#pz').textContent=paused?'▶':'⏸'}
$('#pz').onclick=()=>pause();$('#resume').onclick=()=>pause(false);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
addEventListener('keydown',e=>{keys[e.key]=1;if(e.key===' '){launch();e.preventDefault()}if(e.key==='p'||e.key==='Escape')pause();if(String(e.key).indexOf('Arrow')===0)tx=null});addEventListener('keyup',e=>keys[e.key]=0);
XC.muteBtn();ARC.ui();hud();
var ready=false;function boot(){if(ready)return;ready=true;lv=0;try{build()}catch(e){bricks=[];serve()}banner=null;run=false;requestAnimationFrame(loop);
 const tt=XC.title(stage,{name:'BRICK BREAKER',img:A+'krampus_face.jpg',how:'Drag anywhere to slide the paddle. Tap to launch. Clear 10 levels with missions and stars, beat Krampus and the Overmind. Capsules: W wide · M multi · S slow · F fire · L laser · C catch · B shield · ♥ life.',best:XC.get('bricks-best'),start:levelMap});if(window.DkornSave){DkornSave.button('bricks',saveSnap,{can:saveCan,onOpen:()=>pause(true)});DkornSave.resume('bricks',applySave)}}
/* $DKORN save (free preview): checkpoint at a level, or between balls */
const saveCan=()=>phase==='play'?balls.length>0&&balls.every(b=>b.stuck):phase==='title'||(phase==='over'&&!endless);
function saveSnap(){const a=mapStars(),best=XC.get('bricks-best')||0;
 if(phase==='play'){if(!saveCan())return{error:'Save between balls, before you launch.'};
  return{state:{e:endless?1:0,lv,score:cp.s,lives,map:a,best},summary:(endless?'Endless: level '+(lv+1):'Level '+(lv+1)+': '+L().name)+' · '+lives+(lives===1?' life':' lives')+' · '+cp.s+' pts'}}
 if(!saveCan())return{error:'Save between levels or between balls.'};
 const f=a.findIndex(x=>!x),n=phase==='over'?(won?Math.min(lv+1,LV.length-1):lv):(f<0?LV.length-1:f);
 if(!a.some(x=>x)&&!won)return{error:'Clear a level first, then save.'};
 return{state:{e:0,lv:n,score:0,lives:3,map:a,best},summary:'Level '+(n+1)+': '+LV[n].name+' · ★ '+a.reduce((x,y)=>x+y,0)+'/'+LV.length*3}}
function applySave(s){if(!s||!Array.isArray(s.map)||s.map.length>LV.length)throw 0;
 const a=mapStars();s.map.forEach((v,i)=>{if(v>a[i]&&v<=3)a[i]=v|0});try{localStorage.setItem('bricks-map',JSON.stringify(a))}catch(e){}
 if(s.best>(XC.get('bricks-best')||0))XC.set('bricks-best',s.best|0);
 const l=Math.max(1,Math.min(5,s.lives|0)),sc=Math.max(0,s.score|0),n=Math.max(0,s.lv|0);
 document.querySelectorAll('#stage .title').forEach(t=>t.remove());
 if(s.e){startEndless();lv=n}else{if(n>=LV.length)throw 0;startLevel(n)}
 score=sc;lives=l;build();hud()}
Promise.all(Object.values(imgs).map(function(i){return new Promise(function(r){if(i.complete&&i.naturalWidth)return r();i.onload=i.onerror=r})})).then(boot);setTimeout(boot,2500);
