/* Preview-only: local achievements + arcade rank shared by Memory, Moose and Bricks. Stored in localStorage only. */
const ARC=(()=>{
 const LIST=[
 ['m_first','Memory','First Clear','Clear any Memory board'],['m_combo5','Memory','Hot Hands','Hit a x5 combo in Memory'],['m_goose','Memory','Honked At','Flip Bucky the Goose'],['m_boss1',"Memory",'Goose Chaser','Beat the Bucky\'s Pond boss board'],['m_boss2','Memory','Krampus Unmasked','Beat the final Memory boss board'],['m_stars10','Memory','Star Collector','Collect 10 stars in Memory'],['m_daily','Memory','Daily Habit','Clear a Daily board'],
 ['o_streak10','Moose','Ten in a Row','Catch 10 Krampus in a row'],['o_clean','Moose','Clean Sweep','Finish a shift with 10+ catches and no wrong taps'],['o_frenzy','Moose','Honk Frenzy','Trigger a frenzy with Bucky'],['o_shift3','Moose','Night Owl','Pass shift 3'],['o_promo','Moose','Promoted','Get promoted in Officer Tim\'s ranks'],['o_iron','Moose','Iron Officer','Pass a shift with Iron Man on'],
 ['b_lv1','Bricks','Wall Down','Clear a Brick Breaker level'],['b_krampus','Bricks','Krampus Down','Beat the Krampus boss'],['b_overmind','Bricks','Overmind Offline','Beat the Overmind boss'],['b_combo25','Bricks','Chain Reaction','Hit a x25 brick combo'],['b_laser','Bricks','Pew Pew','Catch a laser capsule'],['b_boom','Bricks','Boom','Blow up an explosive brick'],['b_stars15','Bricks','Starry Night','Collect 15 stars in Brick Breaker']];
 const RANKS=[[0,'Visitor'],[2,'Regular'],[5,'Night Owl'],[9,'Mill Street Local'],[13,'Crew Member'],[18,'Circuit 13 Legend']];
 const get=()=>{try{return JSON.parse(localStorage.getItem('xca-ach'))||{}}catch(e){return{}}};
 const count=()=>Object.keys(get()).length;
 const rank=()=>{const n=count();let r=RANKS[0][1];for(const[t,x]of RANKS)if(n>=t)r=x;return r};
 const css=document.createElement('style');css.textContent=`
 #arcb{position:fixed;right:8px;bottom:10px;z-index:40;padding:4px 8px;font:900 13px system-ui;border-radius:20px;background:#ffd400;color:#000;border:3px solid #000;box-shadow:2px 2px 0 #000}
 #arcm{position:fixed;inset:0;z-index:60;background:#000d;display:flex;align-items:center;justify-content:center;padding:14px}#arcm[hidden]{display:none}
 #arcm .bx{background:#1b1b2b;border:4px solid #000;outline:3px solid #ffd400;border-radius:16px;padding:14px;max-width:380px;width:100%;max-height:86vh;overflow:auto;box-shadow:6px 6px 0 #ff2e63;color:#fff;font:600 13px/1.3 system-ui}
 #arcm h2{font:900 26px Impact,sans-serif;color:#ffd400;text-align:center;-webkit-text-stroke:1px #000}#arcm .rk{text-align:center;margin:2px 0 8px;color:#bbb}#arcm .rk b{color:#ffd400}
 #arcm h3{font:900 12px system-ui;letter-spacing:1px;color:#2ee6ff;margin:8px 0 3px}
 #arcm .a{display:flex;gap:8px;padding:5px 6px;border-radius:8px;background:#272738;margin:3px 0;opacity:.45}#arcm .a.on{opacity:1;background:#2a3a22}#arcm .a b{display:block;color:#ffd400}#arcm .a small{color:#aab}
 #arcm button{margin-top:10px;width:100%;font:800 14px system-ui;padding:10px;border:3px solid #000;border-radius:10px;background:#ffd400;color:#000}
 #arct{position:fixed;left:50%;top:14px;transform:translate(-50%,-90px);z-index:70;background:#ffd400;color:#000;border:3px solid #000;border-radius:12px;padding:8px 14px;font:900 14px system-ui;box-shadow:3px 3px 0 #000;transition:transform .4s cubic-bezier(.3,1.5,.5,1);max-width:90vw;text-align:center}#arct.on{transform:translate(-50%,0)}
 `;document.head.appendChild(css);
 let btn,modal,toast,tt;
 const EMB=document.body.classList.contains('embed');
 function ui(){if(btn||EMB)return;btn=document.createElement('button');btn.id='arcb';btn.type='button';btn.onclick=open;document.body.appendChild(btn);
  modal=document.createElement('div');modal.id='arcm';modal.hidden=true;document.body.appendChild(modal);modal.onclick=e=>{if(e.target===modal)modal.hidden=true};
  toast=document.createElement('div');toast.id='arct';document.body.appendChild(toast);upd()}
 const upd=()=>{if(btn)btn.textContent='🏆 '+count()+'/'+LIST.length};
 function open(){const g=get();let h=`<div class="bx"><h2>ARCADE RANK</h2><div class="rk">Rank: <b>${rank()}</b> · ${count()} of ${LIST.length} achievements · saved on this device only</div>`;let last='';
  for(const[id,gm,n,d]of LIST){if(gm!==last){h+=`<h3>${gm.toUpperCase()}</h3>`;last=gm}h+=`<div class="a ${g[id]?'on':''}"><span>${g[id]?'🏆':'🔒'}</span><div><b>${n}</b><small>${d}</small></div></div>`}
  modal.innerHTML=h+'<button type="button">Close</button></div>';modal.querySelector('button').onclick=()=>modal.hidden=true;modal.hidden=false}
 function award(id){ui();const g=get();if(g[id])return false;const a=LIST.find(x=>x[0]===id);if(!a)return false;g[id]=Date.now();try{localStorage.setItem('xca-ach',JSON.stringify(g))}catch(e){}upd();
  if(toast){toast.textContent='🏆 Achievement: '+a[2];toast.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('on'),2800)}try{FX.arp([76,81,88,93],.07,{type:'triangle',v:.05})}catch(e){}return true}
 return{award,ui,count,rank,get,LIST}})();
