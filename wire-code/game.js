/* Wire Code — unscramble night-dispatch callsigns. Daily + endless. */
(function(){
  var WORDS=[
    {w:'SPLICE',h:'Join the conductors. Match the far ends.'},
    {w:'BUCKET',h:'The yellow truck waits at the pole.'},
    {w:'HOTSTICK',h:'Two charges. Knock the spark off the climb.'},
    {w:'CIRCUIT',h:'Number 13 just blinked.'},
    {w:'DROPLINE',h:'Cyan from the pole to the house.'},
    {w:'INSULATOR',h:'Glass that keeps the live wire honest.'},
    {w:'GROUNDED',h:'Clip on before you touch the box.'},
    {w:'LINEMAN',h:'Gloves on. Climb slow.'},
    {w:'OUTAGE',h:'Porch lights went first.'},
    {w:'CROSSARM',h:'The timber that holds the wires out.'},
    {w:'TRANSFORM',h:'The can that hums on the pole.'},
    {w:'DISPATCH',h:'Night desk calling Circuit 13.'},
    {w:'NEUTRAL',h:'The wire that brings it home.'},
    {w:'JUMPER',h:'Temporary path while the splice cools.'},
    {w:'CUTOUT',h:'Fuse door on the pole.'},
    {w:'RUBBER',h:'Gloves first. Then the work.'}
  ];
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
  function shuffle(a,r){for(var i=a.length-1;i>0;i--){var j=Math.floor(r()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
  function hi(){try{return +localStorage.getItem('xca-best-wirecode')||0}catch(e){return 0}}
  function setHi(n){try{if(n>hi())localStorage.setItem('xca-best-wirecode',String(n))}catch(e){}}
  document.getElementById('hi').textContent=hi()||'—';

  var mode='daily',st=null,timer=0;
  function pickList(){
    var r=rng(mode==='daily'?('wire-'+today()):('wire-e-'+Date.now()));
    var bag=WORDS.slice();
    shuffle(bag,r);
    return mode==='daily'?bag.slice(0,5):bag;
  }
  function scramble(word,r){
    var a=word.split('');
    var guard=0;
    do{shuffle(a,r);guard++}while(a.join('')===word && guard<12);
    return a;
  }
  function start(){
    st={list:pickList(),i:0,score:0,picked:[],used:[],left:mode==='daily'?70:50,hints:2,over:false};
    document.getElementById('start').hidden=true;
    deal();
    tick();
    beep(420,.07);
  }
  function deal(){
    var item=st.list[st.i%st.list.length];
    var r=rng((mode==='daily'?today():'e')+':'+item.w+':'+st.i);
    st.word=item.w;st.clue=item.h;st.letters=scramble(item.w,r);st.picked=[];st.used=st.letters.map(function(){return false});
    document.getElementById('clue').textContent=st.clue;
    document.getElementById('rd').textContent=String(st.i+1);
    document.getElementById('quip').textContent=mode==='daily'?'Daily dispatch '+(st.i+1)+' of 5.':'Endless dispatch. Clock is running.';
    paint();
  }
  function paint(){
    var ans=document.getElementById('answer');
    ans.innerHTML='';
    for(var i=0;i<st.word.length;i++){
      var el=document.createElement('i');
      el.textContent=st.picked[i]||'';
      if(st.picked[i])el.className='fill';
      ans.appendChild(el);
    }
    var box=document.getElementById('tiles');
    box.innerHTML='';
    st.letters.forEach(function(ch,idx){
      var b=document.createElement('button');
      b.type='button';b.textContent=ch;b.disabled=!!st.used[idx];
      b.onclick=function(){take(idx)};
      box.appendChild(b);
    });
    document.getElementById('sc').textContent=st.score;
    document.getElementById('tm').textContent=Math.max(0,Math.ceil(st.left));
  }
  function take(idx){
    if(!st||st.over||st.used[idx])return;
    st.used[idx]=true;st.picked.push(st.letters[idx]);
    beep(360+st.picked.length*30,.04);
    paint();
    if(st.picked.length===st.word.length)check();
  }
  function check(){
    if(st.picked.join('')===st.word){
      var add=80+Math.ceil(st.left)*2;
      st.score+=add;st.i++;
      beep(880,.1);
      document.getElementById('quip').textContent='Signal clear. +'+add;
      if(mode==='daily'&&st.i>=5)return finish(true);
      if(mode==='endless'&&st.i>=st.list.length)st.list=pickList();
      st.left+=mode==='daily'?8:6;
      deal();
    }else{
      beep(140,.16,'sawtooth');
      document.getElementById('quip').textContent='Wrong order. Tiles reset.';
      st.left=Math.max(0,st.left-4);
      st.picked=[];st.used=st.letters.map(function(){return false});
      paint();
    }
  }
  function tick(){
    clearInterval(timer);
    timer=setInterval(function(){
      if(!st||st.over)return;
      st.left-=0.25;
      document.getElementById('tm').textContent=Math.max(0,Math.ceil(st.left));
      if(st.left<=0)finish(false);
    },250);
  }
  function finish(won){
    st.over=true;clearInterval(timer);
    setHi(st.score);
    document.getElementById('hi').textContent=hi();
    try{localStorage.setItem('xca-save-wirecode',JSON.stringify({score:st.score,best:hi(),t:Date.now()}))}catch(e){}
    var over=document.getElementById('over');
    if(!over){over=document.createElement('div');over.id='over';document.body.appendChild(over)}
    over.hidden=false;
    over.innerHTML='<div class="panel"><h2>'+(won?'DISPATCH CLEAR':'SIGNAL LOST')+'</h2><p>Score '+st.score+' · Best '+hi()+'</p><div class="row"><button id="again" type="button">Play again</button></div><p style="margin:12px 0 0;font-size:12px"><a href="../" style="color:#ffd400">← Back to the arcade</a></p></div>';
    document.getElementById('again').onclick=function(){over.hidden=true;start()};
    document.getElementById('start').hidden=false;
    document.getElementById('start').textContent='OPEN DISPATCH';
  }
  document.getElementById('start').onclick=start;
  document.getElementById('clear').onclick=function(){
    if(!st||st.over)return;
    st.picked=[];st.used=st.letters.map(function(){return false});paint();
  };
  document.getElementById('hint').onclick=function(){
    if(!st||st.over||st.hints<=0)return;
    var need=st.word[st.picked.length];
    if(!need)return;
    for(var i=0;i<st.letters.length;i++){
      if(!st.used[i]&&st.letters[i]===need){st.hints--;st.left=Math.max(0,st.left-3);take(i);return}
    }
  };
  document.getElementById('daily').onclick=function(){mode='daily';this.classList.add('on');document.getElementById('endless').classList.remove('on');start()};
  document.getElementById('endless').onclick=function(){mode='endless';this.classList.add('on');document.getElementById('daily').classList.remove('on');start()};
  document.addEventListener('keydown',function(e){
    if(!st||st.over){if(e.key==='Enter')start();return}
    if(e.key==='Backspace'){document.getElementById('clear').click();return}
    var ch=(e.key||'').toUpperCase();
    if(ch.length!==1||ch<'A'||ch>'Z')return;
    for(var i=0;i<st.letters.length;i++)if(!st.used[i]&&st.letters[i]===ch){take(i);return}
  });
  window.__WIRE={start:start,state:function(){return st},take:take};
})();
