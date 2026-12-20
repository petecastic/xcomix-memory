/* Records arcade plays on this device. Hub and game pages both call this. */
(function(){
  if(window.XCAPlay)return;
  var KEY='xca-arcade';
  function today(){
    var d=new Date();
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function yday(){
    var d=new Date();d.setDate(d.getDate()-1);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function load(){
    try{
      var s=JSON.parse(localStorage.getItem(KEY)||'null');
      if(s&&typeof s==='object'){
        s.recent=s.recent||[];
        s.favs=s.favs||{};
        s.plays=s.plays||{};
        s.streak=s.streak||0;
        s.lastDay=s.lastDay||'';
        s.total=s.total||0;
        return s;
      }
    }catch(e){}
    return {recent:[],favs:{},plays:{},streak:0,lastDay:'',total:0};
  }
  function save(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
  function touchStreak(s){
    var t=today();
    if(s.lastDay===t)return;
    s.streak=(s.lastDay===yday())?(s.streak||0)+1:1;
    s.lastDay=t;
  }
  var XCAPlay={
    load:load,
    save:save,
    today:today,
    record:function(k,meta){
      if(!k)return load();
      var s=load();
      touchStreak(s);
      s.plays[k]=(s.plays[k]||0)+1;
      s.total=(s.total||0)+1;
      s.recent=[{k:k,t:Date.now(),title:(meta&&meta.title)||k,href:(meta&&meta.href)||'',img:(meta&&meta.img)||''}]
        .concat((s.recent||[]).filter(function(r){return r.k!==k})).slice(0,8);
      save(s);
      return s;
    },
    toggleFav:function(k){
      var s=load();
      if(s.favs[k])delete s.favs[k];else s.favs[k]=1;
      save(s);
      return !!s.favs[k];
    },
    isFav:function(k){return !!load().favs[k]},
    bestOf:function(k){
      var keys=['xca-best-'+k,'xca-hi-'+k,k+'-best','xca-save-'+k];
      for(var i=0;i<keys.length;i++){
        try{
          var raw=localStorage.getItem(keys[i]);
          if(raw==null)continue;
          var v=JSON.parse(raw);
          if(typeof v==='number')return v;
          if(v&&typeof v==='object'){
            if(typeof v.best==='number')return v.best;
            if(typeof v.score==='number')return v.score;
            if(typeof v.hi==='number')return v.hi;
          }
        }catch(e){
          var n=+localStorage.getItem(keys[i]);
          if(!isNaN(n)&&localStorage.getItem(keys[i])!==null)return n;
        }
      }
      try{
        var p=JSON.parse(localStorage.getItem('xca-prog-'+k)||'null');
        if(p&&p.b){
          var best=0,any=false;
          Object.keys(p.b).forEach(function(i){any=true;best=Math.max(best,+p.b[i]||0)});
          if(any)return best;
        }
      }catch(e){}
      return null;
    }
  };
  window.XCAPlay=XCAPlay;

  /* Auto-log when a game page opens, using the folder name as the key. */
  try{
    if(document.body&&document.body.classList.contains('portal'))return;
    if(document.body&&document.body.classList.contains('embed'))return;
    var path=location.pathname.replace(/\/index\.html$/i,'/');
    var m=path.match(/\/xcomix-memory\/([^\/]+)\/?$/i)||path.match(/\/([^\/]+)\/$/);
    if(!m)return;
    var folder=m[1];
    var skip={arcade:1,about:1,shop:1,cards:1,locks:1,license:1,preview:1,shots:1,volcano:1};
    if(skip[folder])return;
    var MAP={'storm-highway':'stormhighway','circuit-13':'circuit13','wire-code':'wirecode','drop-run':'droprun','last-booth':'booth','doge-yard':'dogeyard','crew-pets':'crewpets','dkorn-pinball':'pinball'};
    var key=MAP[folder]||folder;
    var title=(document.title||folder).split('·')[0].trim();
    XCAPlay.record(key,{title:title,href:folder+'/'});
  }catch(e){}
})();
