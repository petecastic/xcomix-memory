const $=XC.$,P=[
['Krampus Storm Desk: “Fog Check”','2115389105140043806',0],['Lil Spanky, Ep. 2','2117330807908176127',1],['Trail Trouble: Morgan Shoutout','2112703319202255212',2],
['Echoes of the Red Horizon, Ep. 4: “Tryouts”','2116644855342670249',3],['The Timeline Classifieds, Ep. 1: “Lost: One Tuesday”','2113006493595238797',4],['Morgan, Ep. 2','2117711382116519949',5],
['Stink Patrol, Ep. 6: “The Mummy Cat”','2112255102384025950',7],['Toll Booth Night Shift: “Dark Booth”','2114910184745107728',8],['Graveyard Shift: Ceres, WO No. 5: “Going Down”','2112614618573259008',9]];
let N=3,L=0,SW=0;const b=$('#board');let st;
/* Levels: 2x2 grids first, then 3x3, then 4x4, with more scrambling as you go. */
function setLevel(i){L=i;N=i<2?2:i<6?3:4;SW=i<2?1+i:i<6?2+(i-2):4+(i-6)*2}
function minSwaps(o){const seen=new Array(o.length).fill(0);let c=0;for(let i=0;i<o.length;i++){if(seen[i])continue;let j=i;while(!seen[j]){seen[j]=1;j=o[j]}c++}return o.length-c}
function start(mode){mode=mode||'daily';const r=mode==='level'?XC.rng('panelL'+L+'-'+(XC.get('panels-roll-'+L)||0)):mode==='daily'?XC.rng('panel'+XC.today()):Math.random;if(mode!=='level'){N=3}const pi=mode==='level'?L%P.length:Math.floor(r()*P.length);
 let order;if(mode==='level'){do{order=[...Array(N*N).keys()];for(let k=0;k<SW;k++){const a=Math.floor(r()*N*N);let c=Math.floor(r()*N*N);if(c===a)c=(a+1)%(N*N);[order[a],order[c]]=[order[c],order[a]]}}while(order.every((v,i)=>v===i))}
 else{do{order=XC.shuffle([...Array(N*N).keys()],r)}while(order.every((v,i)=>v===i))}
 st={mode,pi,img:P[pi][2],order,sel:null,moves:0,min:minSwaps(order)};b.style.gridTemplateColumns='repeat('+N+',1fr)';document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('on',x.dataset.mode===mode));
 $('#quip').innerHTML='Circuit 13 scrambled a page from <b>'+P[pi][0]+'</b>. Tap two tiles to swap.';render()}
function render(){b.innerHTML='';st.order.forEach((t,i)=>{const d=document.createElement('button');d.className='tile'+(st.sel===i?' sel':'')+(t===i?' home':'');
 d.style.backgroundImage=`url(../arcade/panels/p${st.img}.jpg)`;d.style.backgroundSize=(N*100)+'% '+(N*100)+'%';d.style.backgroundPosition=((t%N)*(100/(N-1)))+'% '+(Math.floor(t/N)*(100/(N-1)))+'%';d.onclick=()=>tap(i);b.appendChild(d)});$('#moves').textContent=st.moves}
function tap(i){if(st.sel==null){st.sel=i}else{if(st.sel!==i){const a=st.sel;[st.order[a],st.order[i]]=[st.order[i],st.order[a]];st.moves++;navigator.vibrate?.(10);if(st.order[a]!==a&&st.order[i]!==i)K.miss();else XC.sfx(880,.05)}st.sel=null}render();
 if(st.order.every((v,k)=>v===k))setTimeout(end,350)}
function end(){if(st.mode==='level'){const ex=st.moves-st.min;K.win(ex<=0?3:ex<=2?2:1,Math.max(10,200-st.moves*10));return}
 const k='panels-'+(st.mode==='daily'?XC.today():'free'),{best,rec}=XC.best(k,st.moves,true);$('#best').textContent=best;
 XC.over({img:`../arcade/panels/p${st.img}.jpg`,title:'PAGE FIXED!',stats:`${st.moves} swaps`+(rec?' · NEW BEST!':` · Best ${best}`)+`<br><small>${P[st.pi][0]} · <a style="color:#ffd400" target="_blank" rel="noopener" href="https://x.com/PeteCastic/status/${P[st.pi][1]}">read it on X</a></small>`,
 text:`I unscrambled a ${P[st.pi][0].split(/[,:·]/)[0].trim()} page in ${st.moves} swaps 🧩`,path:'panels/',again:()=>K.start(),againLabel:'Back to levels'})}
document.querySelectorAll('[data-mode]').forEach(x=>x.onclick=()=>{K.playing=false;start(x.dataset.mode)});$('#best').textContent=XC.get('panels-'+XC.today())??'—';setLevel(0);
const K=Kit.create({id:'panels',name:'PANEL PANIC',img:'../arcade/panels/p0.jpg',stripBefore:'.hud',
 how:['A real comic page got scrambled.','Tap one tile, then another, to swap them.','Tiles with a green edge are already home.'],
 levels:10,bonus:5,levelName:i=>(i<2?'2×2':i<6?'3×3':'4×4')+' page',play:i=>{setLevel(i);start('level')},getScore:()=>0,revive:false,
 hint:'Look for a tile that belongs in a corner first. Green edges mean the tile is home.'});
