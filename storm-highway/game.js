/* Storm Highway — night bucket-truck dodge. Score saves on this device. */
(function(){
  var cv=document.getElementById('cv'),c=cv.getContext('2d');
  var W=420,H=480,LANES=3;
  var muteBtn=document.getElementById('mute');
  var muted=true;
  try{muted=JSON.parse(localStorage.getItem('xca-muted'));if(muted==null)muted=true}catch(e){muted=true}
  function paintMute(){muteBtn.textContent=muted?'🔇':'🔊';muteBtn.setAttribute('aria-label',muted?'Sound off':'Sound on')}
  paintMute();
  muteBtn.onclick=function(){muted=!muted;try{localStorage.setItem('xca-muted',JSON.stringify(muted))}catch(e){}paintMute();beep(660,.06)};
  var ac=null;
  function beep(f,d,type){
    if(muted)return;
    try{
      ac=ac||new (window.AudioContext||window.webkitAudioContext)();
      var o=ac.createOscillator(),g=ac.createGain();
      o.type=type||'square';o.frequency.value=f;g.gain.value=.05;
      o.connect(g);g.connect(ac.destination);
      var t=ac.currentTime;g.gain.exponentialRampToValueAtTime(.0001,t+(d||.08));
      o.start(t);o.stop(t+(d||.08));
    }catch(e){}
  }
  function hi(){try{return +localStorage.getItem('xca-best-stormhighway')||0}catch(e){return 0}}
  function setHi(n){try{if(n>hi())localStorage.setItem('xca-best-stormhighway',String(n))}catch(e){}}
  document.getElementById('hi').textContent=hi()||'—';

  var st=null,raf=0,keys={};
  function laneX(i){return 70+i*140}
  function fresh(){
    st={on:true,over:false,lane:1,x:laneX(1),boom:0,wantBoom:0,score:0,ins:0,hp:3,speed:180,t:0,spawn:0,items:[],flash:0,inv:0,shake:0};
    hud();
    document.getElementById('quip').textContent='Road is live. Raise the boom under cyan arcs.';
    document.getElementById('start').hidden=true;
  }
  function hud(){
    document.getElementById('sc').textContent=st?st.score:0;
    document.getElementById('ins').textContent=st?st.ins:0;
    document.getElementById('hp').textContent=st?st.hp:3;
  }
  function spawn(){
    var lane=Math.floor(Math.random()*LANES);
    var roll=Math.random();
    var kind=roll<.38?'arc':roll<.68?'branch':roll<.86?'cone':'spark';
    st.items.push({lane:lane,y:-40,kind:kind,wob:Math.random()*6});
  }
  function hit(){
    if(st.inv>0)return;
    st.hp--;st.inv=1.1;st.flash=.25;st.shake=10;
    beep(140,.18,'sawtooth');
    document.getElementById('quip').textContent=st.hp? 'That arc bit. Keep rolling.':'Truck dark. Night run over.';
    hud();
    if(st.hp<=0)end();
  }
  function end(){
    st.on=false;st.over=true;
    setHi(st.score);
    document.getElementById('hi').textContent=hi();
    try{localStorage.setItem('xca-save-stormhighway',JSON.stringify({score:st.score,best:hi(),t:Date.now()}))}catch(e){}
    beep(90,.3,'sawtooth');
    var over=document.getElementById('over');
    if(!over){over=document.createElement('div');over.id='over';document.body.appendChild(over)}
    over.hidden=false;
    over.innerHTML='<div class="panel"><h2>LIGHTS OUT</h2><p>Score '+st.score+' · Best '+hi()+'</p><div class="row"><button id="again" type="button">Run again</button></div><p style="margin:12px 0 0;font-size:12px"><a href="../" style="color:#ffd400">← Back to the arcade</a></p></div>';
    document.getElementById('again').onclick=function(){over.hidden=true;fresh();loop(performance.now())};
    document.getElementById('start').hidden=false;
    document.getElementById('start').textContent='RUN AGAIN';
  }
  function boomToggle(){if(!st||!st.on)return;st.wantBoom=st.wantBoom?0:1;beep(st.wantBoom?520:300,.05)}
  function move(d){if(!st||!st.on)return;st.lane=Math.max(0,Math.min(2,st.lane+d));beep(240,.04)}

  function update(dt){
    if(!st||!st.on)return;
    st.t+=dt;
    st.speed=180+Math.min(220,st.t*8);
    st.score=Math.floor(st.t*12)+st.ins*25;
    st.x+=(laneX(st.lane)-st.x)*Math.min(1,dt*10);
    st.boom+=(st.wantBoom-st.boom)*Math.min(1,dt*8);
    st.spawn-=dt;st.inv=Math.max(0,st.inv-dt);st.flash=Math.max(0,st.flash-dt);st.shake=Math.max(0,st.shake-dt*20);
    if(st.spawn<=0){spawn();st.spawn=Math.max(.38,.9-st.t*.012)}
    var truckY=H-92, boomY=truckY-28-st.boom*46;
    for(var i=st.items.length-1;i>=0;i--){
      var it=st.items[i];
      it.y+=st.speed*dt;
      if(it.y>H+40){st.items.splice(i,1);continue}
      if(it.lane!==st.lane)continue;
      var ix=laneX(it.lane);
      if(it.kind==='spark'){
        if(Math.abs(it.y-boomY)<28){st.ins++;st.items.splice(i,1);beep(880,.07);document.getElementById('quip').textContent='Insulator caught. Nice reach.';hud()}
        continue;
      }
      if(it.kind==='arc'){
        if(Math.abs(it.y-boomY)>=26)continue;
        st.items.splice(i,1);
        if(st.boom>.55){st.score+=8;beep(640,.05)}
        else hit();
        continue;
      }
      if(Math.abs(it.y-truckY)>=24)continue;
      st.items.splice(i,1);
      if(st.boom<.4){st.score+=4;beep(500,.04)}
      else hit();
    }
    hud();
  }

  function drawRoad(){
    var g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#1a1440');g.addColorStop(.35,'#0b1224');g.addColorStop(1,'#070b16');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    c.fillStyle='#f4f1c8';c.beginPath();c.arc(348,42,16,0,7);c.fill();
    c.fillStyle='#1a1440';c.beginPath();c.arc(356,38,14,0,7);c.fill();
    c.fillStyle='#12180f';c.fillRect(0,0,48,H);c.fillRect(W-48,0,48,H);
    c.fillStyle='#1b2438';c.fillRect(48,0,W-96,H);
    c.fillStyle='#2a3348';c.fillRect(48,0,6,H);c.fillRect(W-54,0,6,H);
    c.strokeStyle='#ffd400';c.setLineDash([18,16]);c.lineWidth=4;
    var off=(st?st.t*st.speed:0)%34;
    for(var L=1;L<3;L++){c.beginPath();c.moveTo(48+L*((W-96)/3),-34+off);c.lineTo(48+L*((W-96)/3),H);c.stroke()}
    c.setLineDash([]);
    for(var y=((st?st.t*st.speed:0)%80)-80;y<H;y+=80){
      c.fillStyle='#3a2a18';c.fillRect(16,y,10,34);c.fillRect(W-26,y,10,34);
      c.strokeStyle='#8aa';c.lineWidth=2;c.beginPath();c.moveTo(21,y+6);c.lineTo(40,y+10);c.moveTo(W-21,y+6);c.lineTo(W-40,y+10);c.stroke();
    }
    c.strokeStyle='#9ad8ff55';c.lineWidth=1;
    var rain=(st?st.t*420:0)%18;
    for(var i=0;i<28;i++){
      var rx=(i*47+(st?st.t*90:0))%W, ry=(i*73+rain*8)%H;
      c.beginPath();c.moveTo(rx,ry);c.lineTo(rx-4,ry+12);c.stroke();
    }
  }
  function drawItem(it){
    var x=laneX(it.lane);
    if(it.kind==='arc'){
      c.strokeStyle='#7df9ff';c.lineWidth=3;c.beginPath();
      c.moveTo(x-28,it.y);c.lineTo(x-8,it.y-16);c.lineTo(x+6,it.y+10);c.lineTo(x+28,it.y-8);c.stroke();
      c.strokeStyle='#fff';c.lineWidth=1;c.stroke();
    }else if(it.kind==='branch'){
      c.fillStyle='#6b3b1f';c.fillRect(x-30,it.y-6,60,12);
      c.fillStyle='#2f6b32';c.beginPath();c.arc(x-16,it.y-10,10,0,7);c.arc(x+10,it.y-12,12,0,7);c.fill();
    }else if(it.kind==='cone'){
      c.fillStyle='#ff8a00';c.beginPath();c.moveTo(x,it.y-16);c.lineTo(x+14,it.y+12);c.lineTo(x-14,it.y+12);c.fill();
      c.fillStyle='#fff';c.fillRect(x-10,it.y,20,4);
    }else{
      c.fillStyle='#2ee6ff';c.beginPath();c.arc(x,it.y,9,0,7);c.fill();
      c.strokeStyle='#fff';c.stroke();
    }
  }
  function drawTruck(){
    var x=st?st.x:laneX(1), y=H-92, boom=st?st.boom:0;
    c.save();
    if(st&&st.inv>0&&Math.floor(st.t*16)%2===0)c.globalAlpha=.45;
    c.fillStyle='#0008';c.beginPath();c.ellipse(x,y+28,34,8,0,0,7);c.fill();
    c.fillStyle='#f2c200';c.fillRect(x-30,y-6,60,30);
    c.fillStyle='#d9a400';c.fillRect(x-30,y+16,60,8);
    c.fillStyle='#1a1a22';c.fillRect(x-26,y-24,34,20);
    c.fillStyle='#7df9ff';c.fillRect(x-22,y-20,22,12);
    c.fillStyle='#ff2e63';c.fillRect(x+10,y-2,12,8);
    c.fillStyle='#111';c.beginPath();c.arc(x-16,y+24,8,0,7);c.arc(x+16,y+24,8,0,7);c.fill();
    c.fillStyle='#666';c.beginPath();c.arc(x-16,y+24,3,0,7);c.arc(x+16,y+24,3,0,7);c.fill();
    c.strokeStyle='#eee';c.lineWidth=5;
    c.beginPath();c.moveTo(x+12,y-6);c.lineTo(x+12,y-30-boom*52);c.stroke();
    c.fillStyle='#ffd400';c.fillRect(x-4,y-44-boom*52,28,18);
    c.strokeStyle='#000';c.lineWidth=2;c.strokeRect(x-4,y-44-boom*52,28,18);
    c.fillStyle='#2ee6ff';c.fillRect(x+2,y-40-boom*52,8,8);
    c.restore();
  }
  function draw(){
    c.save();
    if(st&&st.shake)c.translate((Math.random()-.5)*st.shake,(Math.random()-.5)*st.shake);
    drawRoad();
    if(st)st.items.forEach(drawItem);
    drawTruck();
    if(st&&st.flash){c.fillStyle='rgba(255,46,99,'+st.flash+')';c.fillRect(0,0,W,H)}
    if(!st||!st.on){
      c.fillStyle='#000a';c.fillRect(0,0,W,H);
      c.fillStyle='#ffd400';c.font='900 28px Impact,sans-serif';c.textAlign='center';
      c.fillText('STORM HIGHWAY',W/2,H/2-10);
      c.fillStyle='#fff';c.font='700 14px system-ui';c.fillText('Tap START RUN',W/2,H/2+18);
    }
    c.restore();
  }
  var last=0;
  function loop(ts){
    var dt=Math.min(.033,(ts-last)/1000||.016);last=ts;
    update(dt);draw();
    if(st&&st.on)raf=requestAnimationFrame(loop);
  }
  function start(){cancelAnimationFrame(raf);fresh();last=performance.now();raf=requestAnimationFrame(loop);beep(440,.08)}
  document.getElementById('start').onclick=start;
  document.getElementById('left').onclick=function(){move(-1)};
  document.getElementById('right').onclick=function(){move(1)};
  document.getElementById('boom').onclick=boomToggle;
  document.addEventListener('keydown',function(e){
    if(e.key==='ArrowLeft'||e.key==='a'||e.key==='A'){e.preventDefault();move(-1)}
    if(e.key==='ArrowRight'||e.key==='d'||e.key==='D'){e.preventDefault();move(1)}
    if(e.key==='ArrowUp'||e.key==='w'||e.key==='W'||e.key===' '){e.preventDefault();boomToggle()}
    if((e.key==='Enter'||e.key==='s')&&(!st||!st.on))start();
  });
  var tx=null;
  cv.addEventListener('pointerdown',function(e){tx=e.clientX;if(!st||!st.on)start()});
  cv.addEventListener('pointerup',function(e){
    if(tx==null)return;
    var dx=e.clientX-tx;tx=null;
    if(Math.abs(dx)>24)move(dx>0?1:-1);
    else boomToggle();
  });
  draw();
  window.__STORM={start:start,state:function(){return st},move:move,boom:boomToggle};
})();
