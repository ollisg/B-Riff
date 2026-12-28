require('../src/engine.js');const {Engine,toHz,noteName}=Bass;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647*2-1};
function pluck(x,sr,t,m,len,a=.3,o={}){const f=toHz(m)*2**((o.c||0)/1200);const s=Math.round(t*sr),n=Math.round(len*sr);
 for(let i=0;i<n&&s+i<x.length;i++){const u=i/sr;let v=0;for(let h=1;h<=14&&h*f<sr/2;h++)v+=Math.sin(2*Math.PI*h*f*u+h)*Math.pow(h,-1.3)*Math.exp(-u*(1+.7*h))*(o.thin&&h*f<130?.08:1);
  v*=Math.min(1,u/.003);v+=rnd()*.25*Math.exp(-u/.006);if(o.buzz)v+=rnd()*.22*Math.exp(-u*2)*(Math.sin(2*Math.PI*f*u)>0.5?1:0);
  x[s+i]+=a*v*Math.min(1,(n-i)/(sr*.015));}}
function scrape(x,sr,t){for(let i=0;i<.12*sr;i++){const u=i/sr;x[Math.round(t*sr)+i]+=.03*rnd()*Math.sin(Math.PI*u/.12)}}
function thump(x,sr,t){for(let i=0;i<.06*sr;i++)x[Math.round(t*sr)+i]+=.2*rnd()*Math.exp(-i/sr/.012)}
function run(name,sr,dur,f,opts){const x=new Float32Array(dur*sr);for(let i=0;i<x.length;i++)x[i]=rnd()*.0008;const truth=f(x,sr)||[];const e=new Engine(sr,opts);const t0=Date.now();
 for(let i=0;i<x.length;i+=2048)e.push(x.subarray(i,i+2048));e.finish();
 let hit=0,err=[];for(const[t,m]of truth){const n=e.notes.find(n=>Math.abs(n.t-t)<.05&&n.midi===m);if(n){hit++;err.push(n.t-t)}}
 const mu=err.reduce((a,b)=>a+b,0)/err.length,sd=Math.sqrt(err.reduce((a,b)=>a+(b-mu)**2,0)/err.length);
 console.log(`\n== ${name}: ${hit}/${truth.length} oikein, löytyi ${e.notes.length}, viive ${(mu*1e3).toFixed(1)}±${(sd*1e3).toFixed(1)} ms, laskenta ${Date.now()-t0} ms / ${dur} s`);
 console.log(' huomiot:',e.events().map(v=>v.t.toFixed(2)+' '+(v.note||'')+' '+v.text).join(' | ')||'-');return e}
const seq=(notes,step,len,o)=>(x,sr)=>notes.map((m,i)=>{const t=.6+i*step;pluck(x,sr,t,m,len,.3,o);return[t,m]});
const scale=[28,30,31,33,35,36,38,40,42,43,45,47,48,50,52];
let e=run('asteikko 48k',48000,9,seq(scale,.5,.47));console.log(e.summary());
run('asteikko 44.1k',44100,9,seq(scale,.5,.47));
run('16k bluetooth',16000,9,seq(scale,.5,.47));
run('ohut läppärimikki',48000,9,seq(scale,.5,.47,{thin:1}));
run('toisto E1 8-osat 120',48000,6,seq(Array(18).fill(28),.25,.24));
run('16-osat 110',48000,6,seq(Array(32).fill(0).map((_,i)=>[33,33,36,38][i%4]),.136,.13));
run('H0',48000,5,seq([23,24,26,28],.8,.75));
run('väärä sävel G-duuri (F1 = 29)',48000,6,seq([31,33,35,29,36,38],.6,.55),{scale:'duuri',root:7});
run('hankaus 1.45 ja 2.85, kopsahdus 3.75',48000,6,(x,sr)=>{const r=[];[28,31,33,35].forEach((m,i)=>{const t=.6+i*.7;pluck(x,sr,t,m,.55);r.push([t,m])});scrape(x,sr,1.21);scrape(x,sr,2.6);thump(x,sr,3.75);return r});
run('särinä 7. nuotti',48000,8,(x,sr)=>[28,31,33,28,31,33,31,33,28].map((m,i)=>{const t=.6+i*.7;pluck(x,sr,t,m,.65,.3,{buzz:i===7});return[t,m]}));
run('A1 soi D2:n alla (2.) + E1+H1',48000,6,(x,sr)=>{pluck(x,sr,.6,33,2.4);pluck(x,sr,1.6,38,1.2);pluck(x,sr,3.6,28,1);pluck(x,sr,3.6,35,1);return[[.6,33],[1.6,38]]});
e=run('epävire +35c',48000,4,seq([33,38,31],.8,.7,{c:35}));console.log(e.text());
run('hiljaisuus',48000,4,()=>[]);

run('hankaus 1.3 ja kopsahdus 2.3 soivan sävelen päällä',48000,5,(x,sr)=>{pluck(x,sr,.6,28,1.4);scrape(x,sr,1.3);pluck(x,sr,2,33,2);thump(x,sr,2.6);return[[.6,28],[2,33]]});
{const x=new Float32Array(48000*12);for(let i=0;i<x.length;i++)x[i]=rnd()*.0008;for(let i=0;i<20;i++)pluck(x,48000,.6+i*.5+rnd()*.03,28+[0,3,5,7][i%4],.45,.2+.1*rnd());const e=new Engine(48000);e.push(x);e.finish();console.log(e.summary())}

{ // kuuntelun yläsävelet: pelkistä matalista osasävelistä (kolme alinta) syntyy täysi sarja samassa korkeudessa, eikä matalin jyrinä pääse kaiuttimeen
  const sr=12000,x=new Float32Array(sr*2),f=41;for(let i=0;i<sr;i++)for(const[h,g]of[[1,.02],[2,.2],[3,.08]])x[sr/2+i]+=g*Math.min(1,i/60)*Math.exp(-i/sr)*Math.sin(2*Math.PI*f*h*i/sr);
  const o=Bass.bright(x,sr,t=>t<.48?[0,0]:[f,t-.5]),amp=(y,z)=>{let c=0,s=0;const n=sr*.5;for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/n),v=y[Math.round(.6*sr)+i]*w;c+=v*Math.cos(2*Math.PI*z*i/sr);s+=v*Math.sin(2*Math.PI*z*i/sr)}return 4*Math.hypot(c,s)/n},y=x.map((v,i)=>v+o[i]),s=Bass.slim(y,sr,200);
  const r=[[5,6,7,8,9,10,11].every(h=>amp(y,h*f)>.01),[5,6,7,8].every(h=>amp(y,(h+.5)*f)<.002),amp(s,2*f)<.1*amp(y,2*f),amp(s,8*f)>.8*amp(y,8*f),Math.max(...s.map(Math.abs))<=Math.max(...y.map(Math.abs))*1.001,o.slice(0,sr*.45).every(v=>Math.abs(v)<.01)];console.log('kirkkaus',r.join(' '));if(r.includes(false))process.exitCode=1;}
