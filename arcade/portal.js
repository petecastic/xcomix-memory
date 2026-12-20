/* X-COMIX Arcade hub: search, category pills, Night Shift spotlight, favorites,
   recently played, streak, star ratings. Everything stays on this device. */
(function(){
  var tiles=[].slice.call(document.querySelectorAll('#grid .tile'));
  var q=document.getElementById('q');
  var empty=document.getElementById('empty');
  var showing=document.getElementById('showing');
  var spot=document.getElementById('spot');
  var cat='All';
  var Play=window.XCAPlay;

  function catsOf(t){return (t.dataset.cat||'').split(' ').filter(Boolean)}
  function apply(){
    var n=0,term=(q.value||'').trim().toLowerCase();
    var favs=Play?Play.load().favs:{};
    tiles.forEach(function(t){
      var blob=(t.querySelector('b').textContent+' '+t.querySelector('small').textContent+' '+t.dataset.cat).toLowerCase();
      var list=catsOf(t);
      var okCat=cat==='All'||(cat==='Fav'?!!favs[t.dataset.k]:list.indexOf(cat)>=0);
      var ok=okCat&&(!term||blob.indexOf(term)>=0);
      t.hidden=!ok;
      if(ok)n++;
    });
    empty.hidden=n>0;
    showing.textContent=n+' on the board';
    if(spot)spot.hidden=(cat!=='All'||!!term);
    var night=document.getElementById('spotnight');
    if(night)night.hidden=!(cat==='All'&&!term);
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

  function tonightTwist(){
    var cfg=window.NS_CONFIG;
    if(!cfg||!cfg.twists||!cfg.twists.length)return null;
    var day=Play?Play.today():'';
    var exact=null,carry=null;
    cfg.twists.forEach(function(tw){
      if(tw.date===day)exact=tw;
      if(tw.date<=day && tw.persist!==false)carry=tw;
    });
    return exact||carry||cfg.twists[cfg.twists.length-1];
  }
  var twist=tonightTwist();
  var twistEl=document.getElementById('nstwist');
  if(twist&&twistEl){
    twistEl.textContent=(twist.title?twist.title+'. ':'')+(twist.blurb||'A new storm every night.');
  }
  var nscard=document.getElementById('nscard');
  if(nscard)nscard.addEventListener('click',function(){
    if(Play)Play.record('nightshift',{title:'LINES DOWN: NIGHT SHIFT',href:'nightshift/',img:'arcade/promo/nightshift.jpg'});
  });
  [].slice.call(document.querySelectorAll('#quick a')).forEach(function(a){
    a.addEventListener('click',function(){
      var href=a.getAttribute('href')||'';
      var k=href.indexOf('storm')>=0?'stormhighway':href.indexOf('circuit')>=0?'circuit13':'wirecode';
      if(Play)Play.record(k,{title:a.querySelector('b').textContent,href:href,img:(a.querySelector('img')||{}).getAttribute('src')});
    });
  });

  function visibleTiles(){return tiles.filter(function(t){return !t.hidden})}
  document.getElementById('surprise').addEventListener('click',function(){
    var pool=visibleTiles();
    if(!pool.length)pool=tiles;
    var t=pool[Math.floor(Math.random()*pool.length)];
    if(Play)Play.record(t.dataset.k,{title:t.querySelector('b').textContent,href:t.getAttribute('href'),img:t.querySelector('img').getAttribute('src')});
    location.href=t.getAttribute('href');
  });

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

  tiles.forEach(function(t){
    var btn=document.createElement('button');
    btn.type='button';
    btn.className='fav';
    btn.setAttribute('aria-label','Favorite '+t.querySelector('b').textContent);
    function paint(){
      var on=Play&&Play.isFav(t.dataset.k);
      btn.classList.toggle('on',!!on);
      btn.textContent=on?'♥':'♡';
      btn.setAttribute('aria-pressed',on?'true':'false');
    }
    paint();
    btn.addEventListener('click',function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      if(Play)Play.toggleFav(t.dataset.k);
      paint();
      paintShelves();
      paintPlayer();
      if(cat==='Fav')apply();
    });
    t.appendChild(btn);
    t.addEventListener('click',function(){
      if(!Play)return;
      Play.record(t.dataset.k,{title:t.querySelector('b').textContent,href:t.getAttribute('href'),img:(t.querySelector('img')||{}).src||''});
    });
  });

  var MAP={pinball:'pinball',droprun:'droprun',booth:'booth',dogeyard:'nightwatch',crewpets:'crew-pets',stormhighway:'stormhighway',circuit13:'circuit13',wirecode:'wirecode'};
  tiles.forEach(function(t){
    var k=t.dataset.k,id=MAP[k]||k,s=null;
    try{s=JSON.parse(localStorage.getItem('xca-save-'+id))}catch(e){}
    if(!s)return;
    var th=t.querySelector('.th');if(!th)return;
    var b=document.createElement('i');b.className='saved';
    b.textContent=(s.level!=null&&!(s.chrome&&s.total==null))?'Saved · Lv '+((s.level|0)+1):'Saved ✓';
    th.appendChild(b);
  });

  function paintMeta(){
    var s=Play?Play.load():{plays:{}};
    [].slice.call(document.querySelectorAll('.meta')).forEach(function(el){
      var k=el.dataset.k;
      var bits=[];
      if(s.plays[k])bits.push(s.plays[k]+' play'+(s.plays[k]===1?'':'s'));
      var best=Play?Play.bestOf(k):null;
      if(best!=null)bits.push('best '+best);
      el.textContent=bits.join(' · ');
      el.hidden=!bits.length;
    });
  }

  function shelfCard(item,tile){
    var a=document.createElement('a');
    a.className='scard';
    a.href=(tile&&tile.getAttribute('href'))||item.href||'#';
    var img=(tile&&tile.querySelector('img')&&tile.querySelector('img').getAttribute('src'))||item.img||'';
    var title=(tile&&tile.querySelector('b').textContent)||item.title||item.k;
    a.innerHTML=(img?'<img src="'+img+'" alt="">':'')+'<b>'+title+'</b>';
    a.addEventListener('click',function(){
      if(Play)Play.record(item.k,{title:title,href:a.getAttribute('href'),img:img});
    });
    return a;
  }
  function tileByKey(k){
    for(var i=0;i<tiles.length;i++)if(tiles[i].dataset.k===k)return tiles[i];
    return null;
  }
  function paintShelves(){
    if(!Play)return;
    var s=Play.load();
    var recent=document.getElementById('recent');
    var recentWrap=document.getElementById('recent-wrap');
    recent.innerHTML='';
    (s.recent||[]).forEach(function(item){
      var tile=tileByKey(item.k);
      if(!tile&&!item.href)return;
      recent.appendChild(shelfCard(item,tile));
    });
    recentWrap.hidden=!recent.children.length;
    var fav=document.getElementById('favshelf');
    var favWrap=document.getElementById('fav-wrap');
    fav.innerHTML='';
    Object.keys(s.favs||{}).forEach(function(k){
      var tile=tileByKey(k);
      if(!tile)return;
      fav.appendChild(shelfCard({k:k},tile));
    });
    favWrap.hidden=!fav.children.length;
  }
  function paintPlayer(){
    if(!Play)return;
    var s=Play.load();
    document.getElementById('st-streak').textContent=s.streak||0;
    document.getElementById('st-plays').textContent=s.total||0;
    document.getElementById('st-favs').textContent=Object.keys(s.favs||{}).length;
    var last=(s.recent&&s.recent[0]&&(s.recent[0].title||s.recent[0].k))||'—';
    document.getElementById('st-last').textContent=last;
  }

  paintShelves();
  paintPlayer();
  paintMeta();
  apply();
})();
