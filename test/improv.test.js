require('../src/engine.js');require('../src/trainer.js');require('../src/improv.js');const fs=require('fs'),assert=require('assert'),I=BassImprov;
const {pluck,rnd}=new Function('require',fs.readFileSync(__dirname+'/test.js','utf8').split('function run(')[0].replace('../src/engine.js',__dirname+'/../src/engine.js')+';return{pluck,rnd}')(require);
let s=5;const r=()=>(s=s*16807%2147483647)/2147483647,k=60/75,gauss=()=>(r()+r()+r()+r()-2)*1.73,OPEN=[43,38,33,28];
// keys: every key has an area of four frets with the home note, and the five-note area has two notes on every string
for(const kind of ['major','minor'])for(let h=0;h<12;h++)for(const low of [0,1,2])for(const L of I.LEVELS){const K=I.key(h,kind,L,low),at=[];for(const o of OPEN)for(let f=K.from;f<=K.to;f++)at.push([o,K.kindOf(o+f)]);
 assert(K.from>=0&&K.to<=12,`${K.title} ${K.from}`);assert(at.some(q=>q[1]==='home'));const shown=at.filter(q=>q[1]==='home'||q[1]==='good');if(L.five)for(const o of OPEN)assert.equal(shown.filter(q=>q[0]===o).length,2,`${K.title} low ${low} from ${K.from}`);
 for(let m=28;m<56;m++){const n=K.next(m),kd=K.kindOf(m);assert.equal(n.length,kd==='home'||kd==='good'?0:2);for(const q of n)assert(Math.abs(q-m)<4&&['home','good'].includes(K.kindOf(q)))}}
{const K=I.key(9,'minor');assert.deepEqual([K.from,K.to,K.title],[5,8,'A minor']);assert.deepEqual(K.notes,['A','C','D','E','G']);assert.equal(K.kindOf(35),'also');assert.equal(K.kindOf(34),'out');assert.deepEqual(K.next(34),[33,36])}
{const K=I.key(9,'minor',I.LEVELS[2]);assert.deepEqual(K.next(34),[33,35]);assert.deepEqual(I.key(9,'major',I.LEVELS[2]).notes,['A','B','C#','D','E','F#','G#']);assert.deepEqual(I.key(5,'major',I.LEVELS[2]).notes,['F','G','A','Bb','C','D','E'])}
// families: every other note of the key from the played one
{const K=I.key(9,'minor',I.LEVELS[2]),f=m=>K.family(m);assert.deepEqual(f(33).names,['A','C','E']);assert.equal(f(33).chord,'A minor');assert.deepEqual(f(36).names,['C','E','G']);assert.equal(f(36).chord,'C major');assert.deepEqual(f(38).names,['D','F','A']);assert.equal(f(35).chord,'B diminished');assert.equal(f(34),null);const five=I.key(9,'minor').family(38);assert.deepEqual([five.names,five.missing],[['D','A'],['F']]);assert(five.has(45)&&!five.has(41))}
for(const kind of ['major','minor'])for(let h=0;h<12;h++)for(const low of [0,1,2])for(const L of I.LEVELS){const K=I.key(h,kind,L,low);let n=0;for(let m=28;m<40;m++){const q=K.kindOf(m),F=K.family(m);assert.equal(!F,q==='out');if(F){n++;assert(F.has(m)===(q!=='also'))}}assert.equal(n,7)}
const make=(at,err,o={})=>{const N=[];for(let b=o.from||0;b<(o.to||63);b+=at[Math.floor(r()*at.length)])N.push({b:b+(err*gauss()+(o.late||0)+(o.drift||0)*b/63)/k,db:-20+(o.db||0)*gauss(),midi:[33,36,38,40,43,39][Math.floor(r()*6)]});return N};
const show=(name,R)=>{console.log(name.padEnd(18),R&&`${R.points} rhythm ${R.rhythm} beat ${R.beat} steady ${R.steady} off by ${R.avg} ms, ${R.grid}, volume ${R.volume?.pct} clean ${R.clean?.pct}`);return R};
let R=show('exact',I.evaluate(make([.5,1,1.5],.005),k));assert(R.points>97&&R.grid==='eighth notes');
R=show('20 ms loose',I.evaluate(make([.5,1,1.5],.02),k));assert(R.rhythm>88);
R=show('90 ms loose',I.evaluate(make([.5,1,1.5],.09),k));assert(R.rhythm<65);
R=show('all 100 ms late',I.evaluate(make([.5,1],.01,{late:.1}),k));assert(R.rhythm>95&&Math.abs(R.shift*k-.1)<.02);
R=show('rushing 120 ms',I.evaluate(make([.5,1],.01,{drift:-.12}),k));assert(R.steady<60&&R.lean<-.05);
R=show('shuffle',I.evaluate(make([1/3,2/3,1],.01),k));assert(R.rhythm>92&&R.grid==='a shuffle');
R=show('ten minutes',I.evaluate(make([.5,1],.01,{to:750}),k));assert(R.rhythm>95);
R=show('late start',I.evaluate(make([.5,1],.01,{from:40,to:60}),k));assert(R.rhythm>93);
R=show('uneven volume',I.evaluate(make([.5,1],.005,{db:6}),k));assert(R.volume.pct<85&&R.rhythm>95&&R.points<97);
R=show('messy',I.evaluate(make([.5,1],.005).map((n,i)=>({...n,midi:i%5?n.midi:null,ring:i%4===1})),k,12));assert(R.clean.pct<70&&R.rhythm>95);
{const N=make([.5,1],.005),a=I.evaluate(N,k).points,b=I.evaluate(N.map(n=>({...n,midi:34})),k).points;assert.equal(a,b)} // the choice of notes does not change the grade
{let sum=0;for(let j=0;j<20;j++){const N=Array.from({length:40},()=>({b:r()*63,midi:33})).sort((a,b)=>a.b-b.b);sum+=I.evaluate(N,k).rhythm/20}console.log('random plucks, average',sum.toFixed(1));assert(sum<45)}
{const R=I.evaluate(make([.5,1,1.5],.09),k);assert(R.points<=R.rhythm)}
assert.equal(I.evaluate(make([1],0).slice(0,5),k),null);
// one note on every click at a slow tempo: compared with the clicks, small human errors are fine, and a thump is not a late note
for(const [sd,lo,hi] of [[.02,97,101],[.05,84,100],[.08,65,90],[.16,0,60]]){let a=0,grid=0;for(let j=0;j<20;j++){const q=60/50,N=Array.from({length:32},(_,i)=>({b:i+sd*gauss()/q,midi:33,db:-20}));N.push({b:9.4,midi:null,db:-25});const R=I.evaluate(N,q);a+=R.rhythm/20;grid+=R.grid==='the clicks';assert.equal(R.count,32)}console.log('one note a click',sd*1000,'ms',a.toFixed(0),grid);assert(a>lo&&a<hi)}
{const q=60/50,play=f=>I.evaluate(Array.from({length:32},(_,i)=>({b:i/2+f(i)/q,midi:33,db:-20})),q),A=[I.advice(play(()=>0)),I.advice(play(i=>(i%2?-.1:0)+.08*gauss())),I.advice(I.evaluate(make([1],.09),q)),I.advice(I.evaluate(make([1],.01,{drift:-.3}),k))];console.log(A.join('\n'));assert.equal(A[0],null);assert(A[1].includes('between'));assert(A[2].includes('80 bpm')&&!A[2].includes('slower'));assert(A[3].includes('ahead'))}
// chords and groups of notes: all in the key, none twice, and each one is followed by itself
for(const kind of ['major','minor'])for(let h=0;h<12;h++)for(const L of I.LEVELS){const K=I.key(h,kind,L),G=I.groups(K);assert.equal(G.length,32);assert.equal(new Set(G.map(g=>[...g.pcs].sort().join())).size,32);assert.equal(new Set(G.map(g=>g.name)).size,32);assert(G.every(g=>g.pcs.every(K.owns)));assert.deepEqual([3,4,5].map(n=>G.filter(g=>g.pcs.length===n).length),[12,12,8])}
{const K=I.key(9,'minor');assert.equal(I.groups(K)[0].name,'Am');assert.deepEqual(I.pick(K,'3').map(g=>g.name),['Am','Bdim','C','Dm','Em','F','G']);assert.deepEqual(['3','4','5','all'].map(q=>I.pick(K,q).length),[7,12,8,32]);
 const on=id=>(...N)=>{const G=I.pick(K,id),T=I.tracker(G);let b=0;for(const m of N){if(typeof m==='string'){b+=+m;continue}T.play(K.pc(m),b++)}const L=T.look(b-1);return{T,G,n:L.open.filter(Boolean).length,open:n=>L.open[G.findIndex(g=>g.name===n)],up:L.up.map(i=>G[i].name)}},run=on('3');
 assert.equal(run().n,0);for(const N of [[33],[33,36],[33,36,40],[33,36,40,43],[38,35,41]])assert.equal(run(...N).n,3,'every note of the key is in three triads, also after a full one');
 assert.deepEqual(run(33,36).open('Am'),[true,true,false]);assert.deepEqual(run(33,36,40).up,['Am']);assert.deepEqual(run(33,36,40).open('C'),[true,true,false],'the others are followed in the same way');
 assert.deepEqual(run(33,36,40,43).up,['C','Am']);assert.deepEqual(run(33,36,40,43,40,36,33).up,['Am','C'],'filled again: to the front, once');assert.deepEqual(run(33,36,40).open('Am'),[true,true,true]);assert.deepEqual(run(33,36,40,33).open('Am'),[true,false,false],'after a full one the next note starts again');assert.deepEqual(run(33,36,40,33,36,40).T.done(),[{name:'Am',times:2}]);
 assert.equal(run(33,36,38).open('Am'),null);assert.equal(run(33,36,34).n,0,'a note outside the key empties all');assert.deepEqual(run(33,33,45,36,40).up,['Am'],'the same note again, also an octave up, changes nothing');
 assert.deepEqual(run(33,36,40,34,42,39,'20').up,['Am'],'a full one stays');assert.equal(run(33,36,'9',40).open('Am')[0],false,'a long pause starts again');assert.deepEqual(run(33,36,40,34,33,36,40).T.done(),[{name:'Am',times:2}]);
 assert.deepEqual(on('4')(33,36,40,43).up,['Am7']);assert(on('all')(33,36,40,43).up.includes('C'))}
{const K=I.key(9,'minor',I.LEVELS[0],2);assert(I.groups(K)[0].pcs.includes(K.pc(35)))} // tuned down: the sounding note counts
// pauses and note length: hints that never touch the grade
{const seq=(steps,len)=>{let b=0;const N=[];for(let i=0;b<48;i++){const d=steps[i%steps.length];N.push({b,e:b+len(d),midi:33,db:-20});b+=d}return N},F=(s,l)=>I.flow(seq(s,l),k),join=d=>d-.03,short=()=>.25;
 let f=F([1],join);assert(f.endless&&!f.short&&f.pauses===0);f=F([1],short);assert(f.endless&&f.short&&f.pauses===0,'short notes on every click are not pauses');
 f=F([.5,.5,1,.5,.5,1,1,3],d=>Math.min(1,d)-.03);assert(!f.endless&&!f.short&&f.pauses>4);f=F([2],join);assert(!f.endless);assert.equal(I.flow(seq([1],join).slice(0,5),k),null);
 const N=seq([1],short);assert.equal(I.evaluate(N,k).points,I.evaluate(N.map(({e,...n})=>n),k).points)}
// the same through the microphone: joined and short notes are told apart, also when the metronome is heard
{const sr=24000;for(const vol of [0,.3])for(const [name,part] of [['joined',1],['short',.45]]){const lead=2.5,x=new Float32Array((lead+34*k)*sr);for(let i=0;i<x.length;i++)x[i]=rnd()*.0015;for(let b=0;b<33;b++){const kd=b%4%2,o=Math.round((lead+b*k)*sr);for(let i=0;i<.08*sr;i++)x[o+i]+=vol*Bass.clickShape(kd,i/sr)*Math.sin(2*Math.PI*Bass.CLICK[kd]*i/sr)}
 for(let b=0;b<32;b++)if(b%8<6)pluck(x,sr,lead+b*k+.02,[33,36,38,40,43][b%5],k*part-.02,.17);
 const e=new Bass.Engine(sr);e.clicks=true;for(let i=0;i<x.length;i+=2048)e.push(x.subarray(i,i+2048));e.finish();const f=I.flow(BassTrainer.heard(e,lead-.3,.1).filter(n=>!n.ghost).map(n=>({b:(n.t-lead)/k,e:(n.end-lead)/k,midi:n.m})),k);console.log('note length',name,'metronome',vol,JSON.stringify(f));assert.equal(f.short,part<1);assert.equal(f.pauses,3);assert(!f.endless)}}
// the metronome from a speaker reaches the microphone: the plucks are found, and clicks are not taken for notes
const sr=24000;for(const vol of [0,.1,.3])for(const play of [1,0]){const lead=2.5,x=new Float32Array((lead+34*k)*sr),truth=[];for(let i=0;i<x.length;i++)x[i]=rnd()*.0015;for(let b=0;b<32;b++){const kd=b%4%2,o=Math.round((lead+b*k)*sr);for(let i=0;i<.08*sr;i++)x[o+i]+=vol*Bass.clickShape(kd,i/sr)*Math.sin(2*Math.PI*Bass.CLICK[kd]*i/sr)}
 if(play)for(let b=0;b<32;){const d=[.5,.5,1,1,1.5][Math.floor(r()*5)];if(r()>.2){const j=(r()-.5)*.06;truth.push(b+j/k);pluck(x,sr,lead+b*k+j,[33,36,38,40,43,34][Math.floor(r()*6)],d*k*.9,.15+.05*r())}b+=d}
 const e=new Bass.Engine(sr);e.clicks=true;for(let i=0;i<x.length;i+=2048)e.push(x.subarray(i,i+2048));e.finish();const L=BassTrainer.heard(e,lead-.3,.1).filter(n=>I.pluck((a,b)=>x.slice(Math.round(a*sr),Math.round(b*sr)),sr,n.t).ok),hit=truth.filter(b=>L.some(q=>Math.abs((q.t-lead)/k-b)*k<.06)).length;
 const loud=L.length?[...L.map(n=>n.db)].sort((a,b)=>a-b)[L.length>>1]:0;console.log('metronome',vol,`found ${hit}/${truth.length}, extra ${L.length-hit}, unclear ${L.filter(n=>n.m===null).length}, ringing ${L.filter(n=>n.poly.length).length}, noises ${e.noises.filter(n=>n.db>loud-12&&!L.some(o=>Math.abs(o.t-n.t)<.1)).length}`);assert(hit>=truth.length-1&&L.length-hit<=1)}
