const W=[
["CAST","KRAMPUS"],["CAST","BIG WALT"],["CAST","FATHER RAY"],["CAST","LINDA PFISTER"],["CAST","MARJORIE"],["CAST","NANA DOT"],["CAST","OFFICER TIM"],["CAST","OVERMIND"],["CAST","ROZ PAK"],["CAST","TONY TWO TRUCKS"],["CAST","BUCKY THE GOOSE"],["CAST","THE TABBY"],["CAST","ZIB"],["CAST","KYLE"],["CAST","DEB"],["CAST","SAL"],
["PLACE","MILL STREET"],["PLACE","SALS HOAGIES"],["PLACE","THE 3 AM VALLEY"],["PLACE","LIBERTY TAVERN"],["PLACE","LEVITTOWN DINER"],["PLACE","OTTER STREET"],["PLACE","RADCLIFFE STREET"],["PLACE","SYCAMORE STREET"],["PLACE","THE TURNPIKE"],
["SHOW","TOLL BOOTH NIGHT SHIFT"],["SHOW","NITRO GRID"],["SHOW","STINK PATROL"],["SHOW","GRAVEYARD SHIFT CERES"],["SHOW","LIL SPANKY"],["SHOW","SIGNAL LOST"],["SHOW","WILD FILES"],["SHOW","ECHOES OF THE RED HORIZON"],["SHOW","ONIGIRI SQUAD"],["SHOW","TIMELINE CLASSIFIEDS"],["SHOW","TRAIL TROUBLE"],
["SAID IT","POINT OF ORDER"],["SAID IT","COPY EATING"],["SAID IT","BLESS THIS BUCKET TRUCK"],["SAID IT","SOFT PRETZEL MUSTARD NO QUESTIONS"],["SAID IT","COFFEE ISLANDS NEUTRAL GROUND"],["SAID IT","PLUG IT IN JUST ONCE"],["SAID IT","ORIGINAL RECIPE NOT TELLING"],["SAID IT","TRUCK 4 YOURE ON"],["SAID IT","OKAY MAAM FOR COMPLIANCE"],
["VALLEY LORE","CIRCUIT 13"],["VALLEY LORE","THE MILL CLOCK"],["VALLEY LORE","WE NEVER CLOSE"]];
const $=XC.$,stage=$('#stage');let word,cat,got,miss,mode,streak=XC.get('hang-streak')||0,done,L=0,MAXM=8;
const PIECES0=['🥖','🧀','🥬','🍅','🧅','🫑','🧀','🥖'];let PIECES=PIECES0;
/* Levels: words sorted from short and easy to long and tricky. Early levels allow more misses. */
const BYDIFF=W.map((w,i)=>({w,i,d:new Set(w[1].replace(/[^A-Z]/g,'')).size*2+w[1].length*.3})).sort((a,b)=>a.d-b.d);
function levelWord(i){const n=BYDIFF.length,band=Math.floor(n/15),lo=Math.min(n-1,i*band),r=XC.rng('hangL'+i+'-'+(XC.get('hang-roll-'+i)||0));return BYDIFF[lo+Math.floor(r()*Math.max(1,band))].w}
function setLevel(i){L=i;MAXM=i<3?8:i<7?7:6;PIECES=PIECES0.slice(0,MAXM)}
function pick(m){mode=m;if(m==='level')[cat,word]=levelWord(L);else{const r=m==='daily'?XC.rng('hang'+XC.today()):Math.random;[cat,word]=W[Math.floor(r()*W.length)]}got=new Set();miss=0;done=false;draw();}
function draw(){
 $('#cat').textContent=cat;$('#miss').textContent=miss+'/'+MAXM;$('#streak').textContent=streak;
 $('#word').innerHTML=word.split(' ').map(w=>'<span class="w">'+[...w].map(c=>/[A-Z]/.test(c)?`<i class="${got.has(c)?'on':''}">${got.has(c)||done?c:''}</i>`:`<i class="on">${c}</i>`).join('')+'</span>').join('');
 $('#hoagie').innerHTML=PIECES.map((p,i)=>`<span class="${i<miss?'gone':''}">${p}</span>`).join('');
 const g=$('#goose');g.style.left=(4+miss*(78/MAXM))+'%';g.src='../arcade/art/'+(miss>=MAXM?'bucky_honk':'bucky')+'.jpg';
 $('#kb').innerHTML=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c=>`<button data-k="${c}" ${got.has(c)?'disabled class="'+(word.includes(c)?'hit':'no')+'"':''}>${c}</button>`).join('');
}
function guess(c){if(done||got.has(c))return;got.add(c);if(word.includes(c))XC.sfx(880);else{miss++;XC.sfx(140,.2,'sawtooth');K.miss()}
 const win=[...word].every(ch=>!/[A-Z]/.test(ch)||got.has(ch));draw();
 if(win||miss>=MAXM){done=true;draw();if(win){streak++;XC.sfx(1320,.3)}else streak=0;XC.set('hang-streak',streak);XC.best('hang-best',streak);
  setTimeout(()=>{if(mode!=='level'){XC.over({img:'../arcade/art/'+(win?'bear_pant':'bucky_honk')+'.jpg',title:win?'SAVED THE HOAGIE!':'HONK.',stats:cat+': <b>'+word+'</b>',text:win?'I saved Sal\'s hoagie from Bucky the Goose in X-COMIX Hangman. Can you?':'Bucky the Goose ate my hoagie in X-COMIX Hangman. Your turn.',path:'hangman/',againLabel:'Back to levels',again:()=>K.start()});return}
   if(win)K.win(miss<=1?3:miss<=3?2:1,(MAXM-miss)*10);else{XC.set('hang-roll-'+L,(XC.get('hang-roll-'+L)||0)+1);K.lose(null,'The word was '+word+'. Try a fresh word.')}},500)}}
$('#kb').onclick=e=>{const b=e.target.closest('button[data-k]');if(b)guess(b.dataset.k)};
addEventListener('keydown',e=>{if(Kit.overlayOpen())return;const k=e.key.toUpperCase();if(/^[A-Z]$/.test(k))guess(k)});
setLevel(0);mode='level';[cat,word]=levelWord(0);got=new Set();miss=0;done=false;draw();
const K=Kit.create({id:'hangman',name:'HANGMAN',img:'../arcade/art/bucky.jpg',stripBefore:'.bhud',
 how:['Tap letters to guess the 3 AM Valley word.','Each wrong letter lets Bucky the Goose grab a piece of Sal\'s hoagie.','Solve it before the hoagie is gone. Early levels give extra misses.'],
 extra:'<button class="kit-go alt" data-daily>📅 Today\'s word</button>',onStartClick:e=>{if(!e.target.closest('[data-daily]'))return false;Kit.closeOverlay();setLevel(0);pick('daily');return true},
 levels:10,bonus:5,levelName:i=>'Word '+(i+1),play:i=>{setLevel(i);pick('level')},
 hint:()=>{const left=[...new Set(word.replace(/[^A-Z]/g,''))].filter(c=>!got.has(c));return left.length?'Hint: the word has the letter '+left[Math.floor(Math.random()*left.length)]+'. Vowels are a good start.':''}});
