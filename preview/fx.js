/* Preview-only juice helpers: sound, particles, haptics. Uses XC.muted from ../../arcade/common.js */
const FX=(()=>{
 let ac;const on=()=>!XC.muted;
 const ctx=()=>{if(!ac&&navigator.userActivation&&!navigator.userActivation.hasBeenActive)return null;if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();return ac};
 const N=n=>440*Math.pow(2,(n-69)/12);
 function tone(f,d=.1,o={}){if(!on())return;try{const a=ctx(),t=a.currentTime+(o.at||0),os=a.createOscillator(),g=a.createGain();os.type=o.type||'square';os.frequency.setValueAtTime(f,t);if(o.slide)os.frequency.exponentialRampToValueAtTime(Math.max(30,f*o.slide),t+d);g.gain.setValueAtTime(o.v||.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);os.connect(g);g.connect(a.destination);os.start(t);os.stop(t+d+.03)}catch(e){}}
 function noise(d=.1,o={}){if(!on())return;try{const a=ctx(),t=a.currentTime+(o.at||0),len=Math.max(1,a.sampleRate*d|0),buf=a.createBuffer(1,len,a.sampleRate),ch=buf.getChannelData(0);for(let i=0;i<len;i++)ch[i]=Math.random()*2-1;const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=buf;f.type=o.type||'highpass';f.frequency.value=o.freq||900;g.gain.setValueAtTime(o.v||.06,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f);f.connect(g);g.connect(a.destination);s.start(t)}catch(e){}}
 const arp=(notes,step=.07,o={})=>notes.forEach((n,i)=>tone(N(n),step*1.8,Object.assign({},o,{at:i*step})));
 const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
 /* particles on a full-screen overlay canvas (DOM games) or a given canvas context */
 class Parts{constructor(){this.p=[]}
  burst(x,y,n,o={}){const cols=o.colors||['#ffd400','#ff2e63','#2ee6ff','#7dff5a'];for(let i=0;i<n;i++){const a=Math.random()*6.283,s=(o.speed||4)*(.35+Math.random());this.p.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(o.up||0),life:(o.life||40)*(.6+Math.random()*.6),max:o.life||40,g:o.grav==null?.15:o.grav,c:cols[i%cols.length],s:o.size||3+Math.random()*2,sq:o.sq!==false})}}
  text(x,y,s,c='#ffd400',big){this.p.push({x,y,vx:0,vy:-1.1,life:big?60:42,max:big?60:42,g:0,t:s,c,s:big?22:15})}
  step(){for(const q of this.p){q.x+=q.vx;q.y+=q.vy;q.vy+=q.g;q.vx*=.985;q.life--}this.p=this.p.filter(q=>q.life>0)}
  draw(c){for(const q of this.p){const a=Math.max(0,Math.min(1,q.life/q.max*1.6));c.globalAlpha=a;c.fillStyle=q.c;if(q.t){c.font='900 '+q.s+'px Impact,Arial Black,sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#000';c.strokeText(q.t,q.x,q.y);c.fillText(q.t,q.x,q.y)}else if(q.sq)c.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s);else{c.beginPath();c.arc(q.x,q.y,q.s/2,0,6.283);c.fill()}}c.globalAlpha=1}}
 /* full-screen overlay for DOM games */
 function overlay(){const cv=document.createElement('canvas');cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:30';document.body.appendChild(cv);const c=cv.getContext('2d'),P=new Parts();let run=false;
  const size=()=>{cv.width=innerWidth;cv.height=innerHeight};size();addEventListener('resize',size);
  const loop=()=>{c.clearRect(0,0,cv.width,cv.height);P.step();P.draw(c);if(P.p.length)requestAnimationFrame(loop);else run=false};
  const kick=()=>{if(!run){run=true;requestAnimationFrame(loop)}};
  return{P,burst(x,y,n,o){P.burst(x,y,n,o);kick()},text(x,y,s,c,b){P.text(x,y,s,c,b);kick()}}}
 return{N,tone,noise,arp,buzz,Parts,overlay,ctx}
})();
