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
 console.log(`\n== ${name}: ${hit}/${truth.length} right, found ${e.notes.length}, delay ${(mu*1e3).toFixed(1)}±${(sd*1e3).toFixed(1)} ms, computing ${Date.now()-t0} ms / ${dur} s`);
 console.log(' findings:',e.events().map(v=>v.t.toFixed(2)+' '+(v.note||'')+' '+v.text).join(' | ')||'-');return e}
const seq=(notes,step,len,o)=>(x,sr)=>notes.map((m,i)=>{const t=.6+i*step;pluck(x,sr,t,m,len,.3,o);return[t,m]});
const scale=[28,30,31,33,35,36,38,40,42,43,45,47,48,50,52];
let e=run('scale 48k',48000,9,seq(scale,.5,.47));console.log(e.summary());
run('scale 44.1k',44100,9,seq(scale,.5,.47));
run('16k bluetooth',16000,9,seq(scale,.5,.47));
run('thin laptop microphone',48000,9,seq(scale,.5,.47,{thin:1}));
run('repeated E1, eighths, 120',48000,6,seq(Array(18).fill(28),.25,.24));
run('sixteenths, 110',48000,6,seq(Array(32).fill(0).map((_,i)=>[33,33,36,38][i%4]),.136,.13));
run('B0',48000,5,seq([23,24,26,28],.8,.75));
run('wrong note in G major (F1 = 29)',48000,6,seq([31,33,35,29,36,38],.6,.55),{scale:'major',root:7});
run('scrapes at 1.21 and 2.6, thump at 3.75',48000,6,(x,sr)=>{const r=[];[28,31,33,35].forEach((m,i)=>{const t=.6+i*.7;pluck(x,sr,t,m,.55);r.push([t,m])});scrape(x,sr,1.21);scrape(x,sr,2.6);thump(x,sr,3.75);return r});
run('buzz on the 8th note',48000,8,(x,sr)=>[28,31,33,28,31,33,31,33,28].map((m,i)=>{const t=.6+i*.7;pluck(x,sr,t,m,.65,.3,{buzz:i===7});return[t,m]}));
run('A1 rings under D2 (2nd) + E1+B1',48000,6,(x,sr)=>{pluck(x,sr,.6,33,2.4);pluck(x,sr,1.6,38,1.2);pluck(x,sr,3.6,28,1);pluck(x,sr,3.6,35,1);return[[.6,33],[1.6,38]]});
e=run('out of tune +35c',48000,4,seq([33,38,31],.8,.7,{c:35}));console.log(e.text());
run('silence',48000,4,()=>[]);

run('scrape at 1.3 and thump at 2.6 over a ringing note',48000,5,(x,sr)=>{pluck(x,sr,.6,28,1.4);scrape(x,sr,1.3);pluck(x,sr,2,33,2);thump(x,sr,2.6);return[[.6,28],[2,33]]});
{const x=new Float32Array(48000*12);for(let i=0;i<x.length;i++)x[i]=rnd()*.0008;for(let i=0;i<20;i++)pluck(x,48000,.6+i*.5+rnd()*.03,28+[0,3,5,7][i%4],.45,.2+.1*rnd());const e=new Engine(48000);e.push(x);e.finish();console.log(e.summary())}
