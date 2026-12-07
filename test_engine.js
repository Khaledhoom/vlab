const {Sim,sigStats,sigFreq}=require('./engine.js');
let pass=0,fail=0;
function check(name,got,exp,tol){const ok=Math.abs(got-exp)<=tol;ok?pass++:fail++;console.log((ok?'PASS':'FAIL')+' '+name+': got '+got.toPrecision(6)+' expected '+exp.toPrecision(6)+' ±'+tol);}
const DC=v=>({kind:'dc',offs:v});
const VS=(id,a,b,wave,Rint=1e-3,Ilim=Infinity)=>({id,type:'VS',n:[a,b],p:{wave,Rint,Ilim}});
function run(net,T,dt,rec){const s=new Sim(net);const n=Math.round(T/dt);for(let i=0;i<n;i++){const r=s.step(dt);if(!r.ok)throw new Error(r.err+' at '+s.t);rec&&rec(s,i);}return s;}
// 1 Ohm's law + divider
let s=run({N:3,elements:[VS('v',1,0,DC(10)),{id:'r1',type:'R',n:[1,2],p:{R:1000}},{id:'r2',type:'R',n:[2,0],p:{R:2000}}]},1e-3,1e-4);
check('Divider V(2)=10*2k/3k',s.v[2],6.66667,1e-3); check('Ohm I=10/3k',s.cur(s.el[1]),10/3000,1e-6);
// KCL parallel
s=run({N:2,elements:[VS('v',1,0,DC(12)),{id:'a',type:'R',n:[1,0],p:{R:100}},{id:'b',type:'R',n:[1,0],p:{R:300}}]},1e-3,1e-4);
check('KCL: Isrc = I1+I2',s.cur(s.el[0]),s.cur(s.el[1])+s.cur(s.el[2]),1e-9);
// RC charging: v(tau)=1-e^-1
const R=1000,C=1e-6,tau=R*C;let vt=null;
s=run({N:3,elements:[VS('v',1,0,DC(5)),{id:'r',type:'R',n:[1,2],p:{R}},{id:'c',type:'C',n:[2,0],p:{C}}]},tau,tau/2000);
check('RC v(tau)=5(1-1/e)',s.v[2],5*(1-Math.exp(-1)),5e-3);
// RL: i(tau)=V/R(1-1/e)
const L=10e-3;s=run({N:3,elements:[VS('v',1,0,DC(1)),{id:'r',type:'R',n:[1,2],p:{R:100}},{id:'l',type:'L',n:[2,0],p:{L}}]},L/100,L/100/2000);
check('RL i(tau)',s.el[2].s.i,0.01*(1-Math.exp(-1)),2e-5);
// LC resonance f=1/(2pi sqrt(LC)) via series RLC driven at resonance: |I| max = V/R
{const L=1e-3,C=1e-6,f0=1/(2*Math.PI*Math.sqrt(L*C));const net={N:4,elements:[VS('v',1,0,{kind:'sine',amp:1,freq:f0}),{id:'r',type:'R',n:[1,2],p:{R:10}},{id:'l',type:'L',n:[2,3],p:{L}},{id:'c',type:'C',n:[3,0],p:{C}}]};
 const dt=1/f0/400;const s=new Sim(net);for(let i=0;i<400*60;i++)s.step(dt);const xs=[];for(let i=0;i<400*10;i++){s.step(dt);xs.push(s.cur(s.el[1]));}
 check('Series RLC at f0: Ipeak=V/R',sigStats(xs).max,0.1,2e-3);}
// Diode Shockley consistency: 5V through 1k into diode; check I = IS(exp(Vd/nVt)-1) and KVL
{const p={IS:7.02767e-9,N:1.80803,RS:0.0341512};const s=run({N:3,elements:[VS('v',1,0,DC(5)),{id:'r',type:'R',n:[1,2],p:{R:1000}},{id:'d',type:'D',n:[2,0],p}]},1e-4,1e-5);
 const I=(5-s.v[2])/1000;const vd=s.v[2]-I*p.RS;check('Diode Shockley I',I,p.IS*(Math.exp(vd/(p.N*0.025852))-1),1e-7);check('Diode Vf ~0.7V region',s.v[2],0.7,0.1);}
// Zener breakdown: 12V via 1k into zener BV=5.1 reverse -> ~5.1V
{const s=run({N:3,elements:[VS('v',1,0,DC(12)),{id:'r',type:'R',n:[1,2],p:{R:1000}},{id:'z',type:'D',n:[0,2],p:{IS:1e-14,N:1,BV:5.1,IBV:5e-3}}]},1e-4,1e-5);check('Zener clamps near BV',s.v[2],5.1+0.026*Math.log(((12-s.v[2])/1000)/5e-3),0.01);}
// Half-wave rectifier: 10Vpk 50Hz, 1N4007, 1k: peak out ~ 10 - Vf
{const p={IS:7.02767e-9,N:1.80803,RS:0.0341512};const net={N:3,elements:[VS('v',1,0,{kind:'sine',amp:10,freq:50},0.01),{id:'d',type:'D',n:[1,2],p},{id:'r',type:'R',n:[2,0],p:{R:1000}}]};
 const s=new Sim(net),dt=1e-5,out=[];for(let i=0;i<4000;i++){s.step(dt);out.push(s.v[2]);}const st=sigStats(out.slice(2000));
 check('HalfWave min ~0',st.min,0,1e-3);check('HalfWave peak 10-Vf',st.max,9.3,0.15);check('HalfWave freq 50Hz',sigFreq(out,dt),50,1);
 check('HalfWave avg ~ (Vp-Vf)/pi',st.mean,(st.max)/Math.PI,0.15);}
// Bridge rectifier with floating source
{const p={IS:7.02767e-9,N:1.80803,RS:0.0341512};const net={N:5,elements:[VS('v',1,2,{kind:'sine',amp:12,freq:50},0.01),
 {id:'d1',type:'D',n:[1,3],p},{id:'d2',type:'D',n:[2,3],p},{id:'d3',type:'D',n:[4,1],p},{id:'d4',type:'D',n:[4,2],p},{id:'r',type:'R',n:[3,4],p:{R:1000}}]};
 const s=new Sim(net),dt=1e-5,o=[];for(let i=0;i<4000;i++){s.step(dt);o.push(s.v[3]-s.v[4]);}const st=sigStats(o.slice(2000));
 check('Bridge min >=0',Math.min(st.min,0),0,1e-3);check('Bridge peak 12-2Vf',st.max,10.6,0.25);check('Bridge ripple freq 100Hz',sigFreq(o.slice(1000),dt),100,2);}
// NPN active region: VCC 12, RB 100k from 12V? use fixed bias: IB=(12-0.65)/470k; IC ~ BF*IB
{const qp={pol:1,IS:1e-14,BF:200,BR:5};const s=run({N:4,elements:[VS('v',1,0,DC(12)),{id:'rb',type:'R',n:[1,2],p:{R:470e3}},{id:'rc',type:'R',n:[1,3],p:{R:1000}},{id:'q',type:'Q',n:[3,2,0],p:qp}]},1e-4,1e-5);
 const ib=s.qbase(s.el[3]),ic=s.cur(s.el[3]);check('NPN IC/IB = BF (active)',ic/ib,200*(1+ (s.v[3]-s.v[2])/1e9),2);check('NPN Vbe ~0.65',s.v[2],0.65,0.1);}
// PNP mirror
{const qp={pol:-1,IS:1e-14,BF:200,BR:5};const s=run({N:4,elements:[VS('v',1,0,DC(12)),{id:'rb',type:'R',n:[2,0],p:{R:470e3}},{id:'rc',type:'R',n:[3,0],p:{R:1000}},{id:'q',type:'Q',n:[3,2,1],p:qp}]},1e-4,1e-5);
 check('PNP Veb ~0.65',12-s.v[2],0.65,0.1);check('PNP IC/IB',s.cur(s.el[3])/s.qbase(s.el[3]),200,2);}
// Saturation switch: RB 1k -> Vce small
{const qp={pol:1,IS:1e-14,BF:200,BR:5};const s=run({N:4,elements:[VS('v',1,0,DC(5)),{id:'rb',type:'R',n:[1,2],p:{R:1000}},{id:'rc',type:'R',n:[1,3],p:{R:1000}},{id:'q',type:'Q',n:[3,2,0],p:qp}]},1e-4,1e-5);check('NPN saturated Vce<0.2',s.v[3],0.08,0.12);}
// Current limit: short across 15V supply limited 0.8A
{const s=run({N:2,elements:[VS('v',1,0,DC(15),0.05,0.8),{id:'r',type:'R',n:[1,0],p:{R:0.01}}]},1e-4,1e-5);check('Supply current limit 0.8A',s.cur(s.el[0]),0.8,0.01);}
{const s=run({N:2,elements:[VS('v',1,0,DC(15),0.05,0.8)]},1e-4,1e-5);check('Limited supply unloaded = 15V',s.v[1],15,1e-6);}
{const s=run({N:2,elements:[VS('v',1,0,DC(15),0.05,0.8),{id:'r',type:'R',n:[1,0],p:{R:1000}}]},1e-4,1e-5);check('Limited supply 1k load CV',s.v[1],15*1000/1000.05,1e-6);}
{const R=1000,C=470e-6,p={IS:7.02767e-9,N:1.80803,RS:0.0341512};const net={N:5,elements:[VS('v',1,2,{kind:'sine',amp:12,freq:60},0.01),
 {id:'d1',type:'D',n:[1,3],p},{id:'d2',type:'D',n:[2,3],p},{id:'d3',type:'D',n:[4,1],p},{id:'d4',type:'D',n:[4,2],p},{id:'r',type:'R',n:[3,4],p:{R}},{id:'c',type:'C',n:[3,4],p:{C}}]};
 const s=new Sim(net),o=[];for(let i=0;i<300000;i++){s.step(2e-5);if(i>=290000)o.push(s.v[3]-s.v[4]);}const st=sigStats(o);
 check('Bridge+C ripple ~ Vp/(2fRC) (approx formula, 25%)',st.max-st.min,st.max/(2*60*R*C),0.25*st.max/(2*60*R*C));}
// Board 5 counters (74191 polarities; the BCD counter on the falling edge)
{const {DIG}=require('./engine.js');const U=DIG.UDC.f,st={},clk=(ENn,DN)=>{U([ENn,DN,0,1,0,0,0,0],st,[0,0,0],[0,0,0]);return U([ENn,DN,1,1,0,0,0,0],st,[0,0,1],[0,0,0]);};
 for(let k=0;k<3;k++)clk(0,0); check('74191: EN̅=0, U̅/D=0 counts up',st.c,3,0);
 clk(0,1); check('74191: U̅/D=1 counts down',st.c,2,0); clk(1,0); check('74191: EN̅=1 holds',st.c,2,0);
 st.c=15; check('74191: RCO̅ low while the clock is low at max',+U([0,0,0,1,0,0,0,0],st,[0,0,0],[0,0,0])[1],0,0);
 check('74191: RCO̅ high while the clock is high',+U([0,0,1,1,0,0,0,0],st,[0,0,0],[0,0,0])[1],1,0);
 const B=DIG.BCD.f,b={};B([1,1],b,[1,0],[0,0]); check('BCD counter ignores the rising edge',b.c||0,0,0); B([0,1],b,[0,0],[1,0]); check('BCD counter counts on the falling edge',b.c,1,0);}
{const {waveVal}=require('./engine.js');const div=k=>({kind:'square',amp:2.5,offs:2.5,freq:1/2**k,phase:-360*(2**k-1)/2**(k+1)});let moved=0,tog=0;
 for(let n=1;n<20;n++)for(let k=1;k<5;k++)if(waveVal(div(k),n-0.01)!==waveVal(div(k),n+0.01))moved++;
 for(let n=0;n<8;n++)if(waveVal(div(1),n+0.49)!==waveVal(div(1),n+0.51))tog++;
 check('Board 5 clock: F/2…F/16 never change on F\'s rising edge',moved,0,0); check('Board 5 clock: F/2 toggles on every falling edge of F',tog,8,0);}
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
