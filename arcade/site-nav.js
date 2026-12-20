/* One arcade bar for every page. Embeds and player cards skip it.
   Links are built from this file's URL, so the same bar works at any depth.
   Feed the Volcano is a real page. Family Capsule and the 1,000-Year Vault
   stay dark until those pages are actually in the arcade. */
(function(){
  if(window.__xcnav)return;
  window.__xcnav=1;
  if(!document.body||document.body.classList.contains('embed'))return;
  if(/\/embed\.html$/i.test(location.pathname))return;
  if(/\/preview\//.test(location.pathname))return;

  var root=findRoot();
  try{
    if(!window.XCAPlay){
      var ps=document.createElement('script');
      ps.src=root+'arcade/play-log.js';
      document.head.appendChild(ps);
    }
  }catch(e){}
  var rootPath=pathOf(root);
  var items=[
    {id:'home',label:'Home',href:root},
    {id:'play',label:'Play',href:root+'#play'},
    {id:'cards',label:'Cards',href:root+'cards/'},
    {id:'coinjar',label:'Coin Jar',href:root+'coinjar/'},
    {id:'locks',label:'Locks',href:root+'locks/'},
    {id:'about',label:'About',href:root+'about/'},
    {id:'volcano',label:'Volcano',href:root+'volcano/'},
    {id:'clockin',label:'Clock-In',href:root+'clockin/'},
    {id:'license',label:'License',href:root+'license/'}
  ];
  var slots=[
    {label:'Capsule · soon',title:'Family Capsule is still in review'},
    {label:'1,000-Year · soon',title:'The 1,000-Year Vault is still in review'}
  ];

  function findRoot(){
    var scripts=document.getElementsByTagName('script');
    for(var i=scripts.length-1;i>=0;i--){
      var src=scripts[i].src||'';
      if(src.indexOf('site-nav.js')!==-1)return src.replace(/arcade\/site-nav\.js(\?.*)?$/,'');
    }
    return './';
  }
  function pathOf(href){
    var a=document.createElement('a');
    a.href=href;
    var p=a.pathname.replace(/\/index\.html$/i,'/');
    if(p.slice(-1)!=='/')p+='/';
    return p;
  }
  function herePath(){
    var p=location.pathname.replace(/\/index\.html$/i,'/');
    if(p.slice(-1)!=='/')p+='/';
    return p;
  }
  function currentId(){
    var rel=herePath();
    if(rel.indexOf(rootPath)===0)rel=rel.slice(rootPath.length);
    else rel=rel.replace(/^\//,'');
    if(rel==='' )return location.hash==='#play'?'play':'home';
    if(rel.indexOf('cards/')===0||rel.indexOf('binder/')===0)return 'cards';
    if(rel.indexOf('coinjar/')===0)return 'coinjar';
    if(rel.indexOf('locks/')===0)return 'locks';
    if(rel.indexOf('about/')===0)return 'about';
    if(rel.indexOf('volcano/')===0)return 'volcano';
    if(rel.indexOf('clockin/')===0)return 'clockin';
    if(rel.indexOf('license/')===0)return 'license';
    return 'play';
  }
  function html(){
    var id=currentId();
    var out=items.map(function(item){
      var cur=item.id===id?' aria-current="page"':'';
      return '<a data-nav="'+item.id+'" href="'+item.href+'"'+cur+'>'+item.label+'</a>';
    }).join('');
    out+=slots.map(function(s){
      return '<span class="slot" title="'+s.title+'">'+s.label+'</span>';
    }).join('');
    return out;
  }
  function paint(nav){
    nav.innerHTML=html();
  }

  var css=document.createElement('style');
  css.textContent=[
    '#xcbar{--xcbar-h:52px;position:fixed;top:0;left:0;right:0;z-index:40;display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-height:48px;padding:6px 10px;padding-top:max(6px,env(safe-area-inset-top));background:#0a0812;border-bottom:4px solid #ff2e63;box-sizing:border-box}',
    '#xcbar .xc-logo{font:900 18px Impact,"Arial Black",sans-serif;color:#fff;text-decoration:none;letter-spacing:.5px;text-shadow:2px 2px 0 #ff2e63;line-height:1;flex:none}',
    '#xcbar .xc-logo span{color:#ffd400}',
    '#xcbar .xc-logo small{display:none}',
    '#xcbar nav{display:flex;flex-wrap:wrap;gap:6px;flex:1 0 100%;order:3;min-width:0}',
    '#xcbar nav a,#xcbar nav .slot{flex:none;display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;text-decoration:none;color:#000;border:2px solid #000;border-radius:20px;padding:8px 12px;font:900 15px/1 Impact,sans-serif;letter-spacing:.3px}',
    '#xcbar nav a{background:linear-gradient(#fff,#cfd8ff)}',
    '#xcbar nav a[aria-current="page"]{background:linear-gradient(#7dff5a,#1fae1f)}',
    '#xcbar nav .slot{background:repeating-linear-gradient(-45deg,#e7e0d4,#e7e0d4 5px,#d4cbbd 5px,#d4cbbd 10px);color:#3a342c;border-style:dashed;cursor:default}',
    '#xcbar .xc-clk{margin-left:auto;font:900 12px "Courier New",monospace;background:#f5e6b8;color:#000;border:2px solid #000;border-radius:20px;padding:4px 8px;flex:none}',
    '#xcbar a:focus-visible{outline:3px solid #ffd400;outline-offset:2px}',
    'body.xc-hasbar{padding-top:calc(var(--xcbar-h, 96px) + 8px)!important}',
    'body.xc-hasbar #over,body.xc-hasbar .ov,body.xc-hasbar .ovl{z-index:60}',
    '@media (min-width:760px){#xcbar .xc-logo small{display:inline;margin-left:6px;font:900 11px Impact,sans-serif;letter-spacing:2px;color:#fff;text-shadow:none}#xcbar nav{order:0;flex:1 1 auto}}'
  ].join('');
  document.head.appendChild(css);

  var existing=document.querySelector('header.top nav.sitenav');
  if(existing){
    paint(existing);
    var logo=existing.parentNode.querySelector('a.logo');
    if(logo){
      logo.setAttribute('href',root);
      logo.innerHTML='X-<span>COMIX</span> <small>ARCADE</small>';
    }
    window.addEventListener('hashchange',function(){paint(existing);});
    return;
  }

  var bar=document.createElement('header');
  bar.id='xcbar';
  bar.innerHTML='<a class="xc-logo" href="'+root+'">X-<span>COMIX</span> <small>ARCADE</small></a>'
    +'<nav aria-label="Arcade">'+html()+'</nav>'
    +'<div class="xc-clk" title="The valley clock, stuck">12:49</div>';
  document.body.insertBefore(bar,document.body.firstChild);
  document.body.classList.add('xc-hasbar');
  var h=bar.offsetHeight||96;
  document.documentElement.style.setProperty('--xcbar-h',h+'px');
  bar.style.setProperty('--xcbar-h',h+'px');

  [].forEach.call(document.querySelectorAll('a.back, a.bk'),function(a){
    var cs=getComputedStyle(a);
    if(cs.position!=='fixed'&&cs.position!=='absolute')return;
    if(cs.top==='auto')return;
    if(cs.bottom!=='auto'&&parseFloat(cs.bottom)<120)return;
    a.style.top=(h+8)+'px';
  });
  var app=document.getElementById('app');
  if(app&&getComputedStyle(app).position==='fixed')app.style.top=h+'px';
  var tb=document.querySelector('.tb98');
  if(tb)tb.style.top=h+'px';
  var cv=document.getElementById('cv');
  if(cv&&getComputedStyle(cv).position==='fixed'){
    cv.style.top='calc(var(--tbh, 0px) + '+h+'px)';
    cv.style.height='calc(100% - var(--tbh, 0px) - var(--sth, 0px) - '+h+'px)';
  }
  window.addEventListener('hashchange',function(){
    var nav=bar.querySelector('nav');
    if(nav)paint(nav);
  });
})();
