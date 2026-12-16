/* X-COMIX Arcade hub: search, category pills, today's pick, star ratings, saved badges.
   Everything stays on this device (localStorage). No accounts, no network calls. */
(function(){
  var tiles=[].slice.call(document.querySelectorAll('#grid .tile'));
  var q=document.getElementById('q');
  var empty=document.getElementById('empty');
  var showing=document.getElementById('showing');
  var spot=document.getElementById('spot');
  var cat='All';
  function apply(){
    var n=0,term=(q.value||'').trim().toLowerCase();
    tiles.forEach(function(t){
      var blob=(t.querySelector('b').textContent+' '+t.querySelector('small').textContent+' '+t.dataset.cat).toLowerCase();
      var okCat=cat==='All'||t.dataset.cat.split(' ').indexOf(cat)>=0;
      var ok=okCat&&(!term||blob.indexOf(term)>=0);
      t.hidden=!ok;
      if(ok)n++;
    });
    empty.hidden=n>0;
    showing.textContent=n+' on the board';
    spot.hidden=(cat!=='All'||!!term);
  }
  document.getElementById('cats').addEventListener('click',function(e){
    var b=e.target.closest('button');
    if(!b)return;
    cat=b.dataset.c;
    [].slice.call(document.querySelectorAll('#cats button')).forEach(function(x){
      var on=x===b;
      x.classList.toggle('on',on);
      x.setAttribute('aria-selected',on?'true':'false');
    });
    apply();
  });
  q.addEventListener('input',apply);
  document.addEventListener('keydown',function(e){
    if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus();}
  });
  var d=new Date();
  var pick=tiles[(d.getFullYear()*400+d.getMonth()*31+d.getDate())%tiles.length];
  var box=document.getElementById('pick');
  box.href=pick.getAttribute('href');
  box.innerHTML='<img src="'+pick.querySelector('img').getAttribute('src')+'" alt=""><div><h3>★ TODAY\'S PICK</h3><b>'+pick.querySelector('b').textContent+'</b><small>'+pick.querySelector('small').textContent+'</small><span class="play">PLAY NOW</span></div>';
  function rate(k){var v=0;try{v=+(localStorage.getItem('xca-rate-'+k)||0)}catch(e){}return v}
  [].slice.call(document.querySelectorAll('.stars')).forEach(function(s){
    var k=s.dataset.k;
    function draw(){
      s.innerHTML=[1,2,3,4,5].map(function(i){
        return '<s data-i="'+i+'" class="'+(i<=rate(k)?'on':'')+'" role="button" tabindex="0" aria-label="'+i+' star'+(i>1?'s':'')+'">★</s>';
      }).join('');
    }
    function set(i,ev){
      if(!i)return;
      ev.preventDefault();
      ev.stopPropagation();
      try{localStorage.setItem('xca-rate-'+k,i)}catch(e){}
      draw();
    }
    draw();
    s.addEventListener('click',function(ev){set(ev.target.dataset.i,ev)});
    s.addEventListener('keydown',function(ev){
      if(ev.key==='Enter'||ev.key===' ')set(ev.target.dataset.i,ev);
    });
  });
  /* "Saved" badges: every game keeps its own progress in xca-save-<id> on this device. */
  var MAP={pinball:'pinball',droprun:'droprun',booth:'booth',dogeyard:'nightwatch',crewpets:'crew-pets'};
  tiles.forEach(function(t){
    var k=t.dataset.k,id=MAP[k]||k,s=null;
    try{s=JSON.parse(localStorage.getItem('xca-save-'+id))}catch(e){}
    if(!s)return;
    var th=t.querySelector('.th');if(!th)return;
    var b=document.createElement('i');b.className='saved';
    b.textContent=(s.level!=null&&!(s.chrome&&s.total==null))?'Saved · Lv '+((s.level|0)+1):'Saved ✓';
    th.appendChild(b);
  });
  apply();
})();
