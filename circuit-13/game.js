/* Circuit 13 — rotate switches, light houses, chain reactions. */
(function(){
  var cv=document.getElementById('cv'),c=cv.getContext('2d');
  var W=480,N=5,CELL=80,OX=40,OY=40;
  var muteBtn=document.getElementById('mute');
  var muted=true;
  try{muted=JSON.parse(localStorage.getItem('xca-muted'));if(muted==null)muted=true}catch(e){muted=true}
  function paintMute(){muteBtn.textContent=muted?'🔇':'🔊'}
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
  function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function rng(seed){var s=0;for(var i=0;i<seed.length;i++)s=(s*31+seed.charCodeAt(i))|0;return function(){s|=0;s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
  function hi(){try{return +localStorage.getItem('xca-best-circuit13')||0}catch(e){return 0}}
  function setHi(n){try{if(n>hi())localStorage.setItem('xca-best-circuit13',String(n))}catch(e){}}
  document.getElementById('hi').textContent=hi()||'—';

  /* dirs: 1 N, 2 E, 4 S, 8 W */
  var DIRS=[{b:1,dx:0,dy:-1,ob:4},{b:2,dx:1,dy:0,ob:8},{b:4,dx:0,dy:1,ob:1},{b:8,dx:-1,dy:0,ob:2}];
  function rot(mask){return ((mask<<1)| (mask>>3))&15}

  var mode='daily',st=null,sel={x:0,y:0};

  function makeBoard(level,seed){
    var r=rng(seed+':'+level);
    var tiles=[];
    for(var y=0;y<N;y++){
      tiles[y]=[];
      for(var x=0;x<N;x++)tiles[y][x]={mask:0,house:false,src:false};
    }
    /* carve a spanning path from source (0,2) to houses */
    var path=[{x:0,y:2}];
    var seen={ '0,2':1 };
    var cx=0,cy=2;
    while(path.length<10+level){
      var opts=[];
      DIRS.forEach(function(d){
        var nx=cx+d.dx,ny=cy+d.dy;
        if(nx<0||ny<0||nx>=N||ny>=N)return;
        opts.push({x:nx,y:ny,d:d});
      });
      if(!opts.length)break;
      var pick=opts[Math.floor(r()*opts.length)];
      var a=tiles[cy][cx],b=tiles[pick.y][pick.x];
      a.mask|=pick.d.b;b.mask|=pick.d.ob;
      cx=pick.x;cy=pick.y;
      if(!seen[cx+','+cy]){seen[cx+','+cy]=1;path.push({x:cx,y:cy})}
    }
    tiles[2][0].src=true;
    tiles[2][0].mask|=8; /* feed from the west */
    var houses=0;
    path.slice(1).forEach(function(p,i){
      if(i%2===1||p.x===N-1){tiles[p.y][p.x].house=true;houses++}
    });
    if(!houses){tiles[cy][cx].house=true;houses=1}
    /* scramble */
    for(var y=0;y<N;y++)for(var x=0;x<N;x++){
      var turns=Math.floor(r()*4);
      for(var t=0;t<turns;t++)tiles[y][x].mask=rot(tiles[y][x].mask);
      if(!tiles[y][x].mask)tiles[y][x].mask=1+Math.floor(r()*3);
    }
    return {tiles:tiles,houses:houses};
  }

  function powered(tiles){
    var on=[],q=[{x:0,y:2}],seen={};
    for(var y=0;y<N;y++){on[y]=[];for(var x=0;x<N;x++)on[y][x]=false}
    if(!(tiles[2][0].mask&8) && !tiles[2][0].src)return on;
    /* source feeds if it has a west or any connection; always start if source tile exists */
    q=[{x:0,y:2}];seen['0,2']=1;on[2][0]=true;
    while(q.length){
      var p=q.shift();
      DIRS.forEach(function(d){
        if(!(tiles[p.y][p.x].mask&d.b))return;
        var nx=p.x+d.dx,ny=p.y+d.dy;
        if(nx<0||ny<0||nx>=N||ny>=N)return;
        if(!(tiles[ny][nx].mask&d.ob))return;
        var k=nx+','+ny;
        if(seen[k])return;
        seen[k]=1;on[ny][nx]=true;q.push({x:nx,y:ny});
      });
    }
    return on;
  }

  function litCount(tiles,on){
    var n=0;for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(tiles[y][x].house&&on[y][x])n++;
    return n;
  }

  function hud(){
    if(!st)return;
    document.getElementById('lit').textContent=st.lit+'/'+st.houses;
    document.getElementById('mv').textContent=st.moves;
    document.getElementById('lv').textContent=st.level;
  }

  function start(level){
    var seed=mode==='daily'?('daily-'+today()):('endless-'+Date.now());
    var made=makeBoard(level||1,seed);
    st={tiles:made.tiles,houses:made.houses,level:level||1,moves:0,lit:0,on:powered(made.tiles),score:0,done:false,chain:0};
    st.lit=litCount(st.tiles,st.on);
    document.getElementById('start').hidden=true;
    document.getElementById('quip').textContent=mode==='daily'?'Tonight\'s board. Light every house.':'Endless board '+st.level+'. Keep the chain going.';
    hud();draw();
    beep(400,.07);
  }

  function chainFrom(x,y){
    /* lighting a house nudges one unpowered neighbor a quarter turn */
    var nbs=[{x:x+1,y:y},{x:x-1,y:y},{x:x,y:y+1},{x:x,y:y-1}];
    for(var i=0;i<nbs.length;i++){
      var n=nbs[i];
      if(n.x<0||n.y<0||n.x>=N||n.y>=N)continue;
      if(st.on[n.y][n.x])continue;
      st.tiles[n.y][n.x].mask=rot(st.tiles[n.y][n.x].mask);
      st.chain++;
      beep(720+st.chain*40,.05);
      break;
    }
  }

  function rotateAt(x,y){
    if(!st||st.done)return;
    st.tiles[y][x].mask=rot(st.tiles[y][x].mask);
    st.moves++;
    var before=st.lit;
    st.on=powered(st.tiles);
    st.lit=litCount(st.tiles,st.on);
    if(st.lit>before){
      document.getElementById('quip').textContent='House lit. The board kicks back.';
      chainFrom(x,y);
      st.on=powered(st.tiles);
      st.lit=litCount(st.tiles,st.on);
    }else beep(280,.04);
    hud();draw();
    if(st.lit>=st.houses)win();
  }

  function win(){
    st.done=true;
    var add=Math.max(50,400-st.moves*8)+st.level*40+st.chain*15;
    st.score+=add;
    setHi(Math.max(hi(),st.score+(mode==='endless'?0:st.score)));
    var best=Math.max(hi(),st.score);
    setHi(best);
    document.getElementById('hi').textContent=hi();
    try{localStorage.setItem('xca-save-circuit13',JSON.stringify({score:st.score,level:st.level,best:hi(),t:Date.now()}))}catch(e){}
    beep(980,.12);
    if(mode==='endless'){
      document.getElementById('quip').textContent='Board clear. Next circuit coming up.';
      setTimeout(function(){start(st.level+1)},700);
      return;
    }
    var over=document.getElementById('over');
    if(!over){over=document.createElement('div');over.id='over';document.body.appendChild(over)}
    over.hidden=false;
    over.innerHTML='<div class="panel"><h2>VALLEY LIT</h2><p>Daily board clear in '+st.moves+' moves. Score '+st.score+'.</p><div class="row"><button id="again" type="button">Play endless</button></div><p style="margin:12px 0 0;font-size:12px"><a href="../" style="color:#ffd400">← Back to the arcade</a></p></div>';
    document.getElementById('again').onclick=function(){over.hidden=true;mode='endless';document.getElementById('daily').classList.remove('on');document.getElementById('endless').classList.add('on');start(1)};
    document.getElementById('start').hidden=false;
  }

  function draw(){
    c.fillStyle='#0b1020';c.fillRect(0,0,W,W);
    c.fillStyle='#1a2440';c.fillRect(12,12,W-24,W-24);
    if(!st){
      c.fillStyle='#ffd400';c.font='900 28px Impact,sans-serif';c.textAlign='center';
      c.fillText('CIRCUIT 13',W/2,W/2);
      return;
    }
    /* source mast */
    c.fillStyle='#2ee6ff';c.fillRect(8,OY+2*CELL+28,24,24);
    for(var y=0;y<N;y++)for(var x=0;x<N;x++){
      var t=st.tiles[y][x],px=OX+x*CELL,py=OY+y*CELL,live=st.on[y][x];
      c.fillStyle=live?'#16324a':'#12182a';
      c.strokeStyle=sel.x===x&&sel.y===y?'#ffd400':'#000';
      c.lineWidth=3;
      c.beginPath();c.rect(px+4,py+4,CELL-8,CELL-8);c.fill();c.stroke();
      c.strokeStyle=live?'#7df9ff':'#5a6788';c.lineWidth=live?6:4;
      var cx=px+CELL/2,cy=py+CELL/2;
      if(t.mask&1){c.beginPath();c.moveTo(cx,cy);c.lineTo(cx,py+8);c.stroke()}
      if(t.mask&2){c.beginPath();c.moveTo(cx,cy);c.lineTo(px+CELL-8,cy);c.stroke()}
      if(t.mask&4){c.beginPath();c.moveTo(cx,cy);c.lineTo(cx,py+CELL-8);c.stroke()}
      if(t.mask&8){c.beginPath();c.moveTo(cx,cy);c.lineTo(px+8,cy);c.stroke()}
      c.fillStyle=live?'#ffd400':'#889';
      c.beginPath();c.arc(cx,cy,8,0,7);c.fill();
      if(t.house){
        c.fillStyle=live?'#ffe066':'#3a3348';
        c.fillRect(px+CELL-30,py+14,18,12);
        c.beginPath();c.moveTo(px+CELL-32,py+14);c.lineTo(px+CELL-21,py+6);c.lineTo(px+CELL-10,py+14);c.fill();
        c.fillStyle=live?'#ff2e63':'#222';
        c.fillRect(px+CELL-24,py+18,6,6);
      }
      if(t.src){c.fillStyle='#2ee6ff';c.font='900 10px sans-serif';c.fillText('IN',px+10,py+18)}
    }
  }

  function cellFromEvent(e){
    var r=cv.getBoundingClientRect();
    var x=Math.floor(((e.clientX-r.left)/r.width*W-OX)/CELL);
    var y=Math.floor(((e.clientY-r.top)/r.height*W-OY)/CELL);
    if(x<0||y<0||x>=N||y>=N)return null;
    return {x:x,y:y};
  }
  cv.addEventListener('pointerup',function(e){
    if(!st){start(1);return}
    var cell=cellFromEvent(e);if(!cell)return;
    sel=cell;rotateAt(cell.x,cell.y);
  });
  document.addEventListener('keydown',function(e){
    if(!st){if(e.key==='Enter'||e.key===' '){e.preventDefault();start(1)}return}
    if(e.key==='ArrowLeft'){sel.x=Math.max(0,sel.x-1);draw()}
    if(e.key==='ArrowRight'){sel.x=Math.min(N-1,sel.x+1);draw()}
    if(e.key==='ArrowUp'){sel.y=Math.max(0,sel.y-1);draw()}
    if(e.key==='ArrowDown'){sel.y=Math.min(N-1,sel.y+1);draw()}
    if(e.key===' '||e.key==='Enter'){e.preventDefault();rotateAt(sel.x,sel.y)}
  });
  document.getElementById('start').onclick=function(){start(1)};
  document.getElementById('daily').onclick=function(){mode='daily';this.classList.add('on');document.getElementById('endless').classList.remove('on');start(1)};
  document.getElementById('endless').onclick=function(){mode='endless';this.classList.add('on');document.getElementById('daily').classList.remove('on');start(1)};
  draw();
  window.__CIRCUIT={start:start,state:function(){return st},rotate:rotateAt,powered:powered};
})();
