const {Sim,sigStats,sigFreq}=require('./engine.js');
let pass=0,fail=0;const out=[];
function check(name,got,exp,tol){const ok=Math.abs(got-exp)<=tol;ok?pass++:fail++;out.push((ok?'PASS':'FAIL')+' '+name+': got '+(+got).toPrecision(6)+' expected '+(+exp).toPrecision(6)+' ±'+(+tol).toPrecision(3));}
const DC=v=>({kind:'dc',offs:v});
const VS=(id,a,b,wave,Rint=1e-3,Ilim=Infinity)=>({id,type:'VS',n:[a,b],p:{wave,Rint,Ilim}});
const R=(id,a,b,R)=>({id,type:'R',n:[a,b],p:{R}});
function run(net,T,dt,rec){const s=new Sim(net);const n=Math.round(T/dt);for(let i=0;i<n;i++){const r=s.step(dt);if(!r.ok)throw new Error(r.err+' at '+s.t);rec&&rec(s,i);}return s;}
// MOSFET 2N7000-like as switch, triode region R = 1/(K*(Vgs-Vth))
{const p={pol:1,Vth:2.1,K:0.025,lam:0};const s=run({N:4,elements:[VS('v',1,0,DC(10)),R('rd',1,2,100),VS('g',3,0,DC(10)),{id:'m',type:'M',n:[2,3,0],p}]},1e-4,1e-5);
 const Ron=1/(0.025*7.9);check('NMOS triode Vds ≈ 10*Ron/(Ron+100) (Vds small)',s.v[2],10*Ron/(Ron+100),0.4);}
// MOSFET saturation current K/2*(Vgs-Vth)^2
{const p={pol:1,Vth:2,K:0.01,lam:0};const s=run({N:4,elements:[VS('v',1,0,DC(15)),R('rd',1,2,100),VS('g',3,0,DC(3)),{id:'m',type:'M',n:[2,3,0],p}]},1e-4,1e-5);
 check('NMOS saturation Id = K/2 (Vgs-Vth)^2',s.cur(s.el[3]),0.005,5e-5);}
// PMOS saturation
{const p={pol:-1,Vth:2,K:0.01,lam:0};const s=run({N:4,elements:[VS('v',1,0,DC(15)),R('rd',2,0,100),VS('g',3,0,DC(12)),{id:'m',type:'M',n:[2,3,1],p}]},1e-4,1e-5);
 check('PMOS saturation |Id| = K/2 (|Vgs|-|Vth|)^2',Math.abs(s.cur(s.el[3])),0.005,5e-5);}
// JFET Idss at Vgs=0
{const p={pol:1,Idss:5e-3,Vp:-2,lam:0};const s=run({N:3,elements:[VS('v',1,0,DC(15)),R('rd',1,2,100),{id:'j',type:'J',n:[2,0,0],p}]},1e-4,1e-5);
 check('JFET Id = Idss at Vgs=0 (saturation)',s.cur(s.el[2]),5e-3,5e-5);}
// Transformer 10:1 with load
{const net={N:5,elements:[VS('v',1,0,{kind:'sine',amp:100,freq:60},0.01),{id:'k',type:'K',n:[1,0,2,0],p:{L1:10,L2:0.1,k:0.9999}},R('rl',2,0,1000)]};
 const s=new Sim(net),dt=1/60/400,o=[];for(let i=0;i<400*20;i++){s.step(dt);if(i>400*15)o.push(s.v[2]);}check('Transformer 10:1 secondary peak',sigStats(o).max,10,0.1);}
// Op-amp inverting amplifier gain -10 (DC)
const OA={dev:'opamp',Ao:2e5,GBW:1e6,Rin:2e6,Rout:75,hrp:1.5,hrn:1.5,SR:0.5e6,Rq:1e4};
{const net={N:6,elements:[VS('vcc',4,0,DC(15)),VS('vee',5,0,DC(-15)),VS('in',1,0,DC(0.5)),R('ri',1,2,1e3),R('rf',2,3,1e4),{id:'u',type:'DEV',n:[0,2,3,4,5],p:OA}]};
 const s=run(net,2e-3,1e-6);check('Inverting op-amp Vout = -Rf/Ri*Vin',s.v[3],-5,0.01);
 const s2=new Sim(net);const x=s2.op();check('Operating point (DC OP analysis) same result',x[3],-5,0.01);}
// Op-amp saturation at rails
{const net={N:6,elements:[VS('vcc',4,0,DC(15)),VS('vee',5,0,DC(-15)),VS('in',1,0,DC(3)),R('ri',1,2,1e3),R('rf',2,3,1e4),{id:'u',type:'DEV',n:[0,2,3,4,5],p:OA}]};
 const s=new Sim(net);const x=s.op();check('Op-amp clips near -Vee+headroom',x[3],-13.5,0.2);}
// Op-amp AC: non-inverting x1 follower closed loop bandwidth ≈ GBW
{const net={N:5,elements:[VS('vcc',4,0,DC(15)),VS('vee',3,0,DC(-15)),VS('in',1,0,DC(0)),{id:'u',type:'DEV',n:[1,2,2,4,3],p:OA}]};
 const s=new Sim(net);const r=s.ac('in',[1e3,1e6],[[2,0]]);const g=r[0].map(([a,b])=>Math.hypot(a,b));check('Follower |H| at 1kHz = 1',g[0],1,0.01);check('Follower |H| at f=GBW ≈ 0.707',g[1],0.707,0.05);}
// AC RC low-pass -3 dB at fc
{const net={N:3,elements:[VS('in',1,0,DC(0),1e-3),R('r',1,2,1e3),{id:'c',type:'C',n:[2,0],p:{C:1e-6}}]};const fc=1/(2*Math.PI*1e3*1e-6);
 const s=new Sim(net);const r=s.ac('in',[fc],[[2,0]]);const [a,b]=r[0][0];check('RC low-pass |H(fc)| = 0.7071',Math.hypot(a,b),0.7071,0.002);check('RC low-pass phase(fc) = -45°',Math.atan2(b,a)*180/Math.PI,-45,0.3);}
// AC series RLC resonance peak
{const L=1e-3,C=1e-6,f0=1/(2*Math.PI*Math.sqrt(L*C));const net={N:4,elements:[VS('in',1,0,DC(0),1e-3),R('r',1,2,10),{id:'l',type:'L',n:[2,3],p:{L}},{id:'c',type:'C',n:[3,0],p:{C}}]};
 const s=new Sim(net);const r=s.ac('in',[f0*0.9,f0,f0*1.1],[[1,2]]);const I=r[0].map(([a,b])=>Math.hypot(a,b)/10);check('RLC AC: current max at f0 = 1/R',I[1],0.1,1e-3);check('RLC AC: off-resonance smaller',I[0]<I[1]&&I[2]<I[1]?1:0,1,0);}
// Comparator LM393 with pull-up
{const net={N:5,elements:[VS('vcc',3,0,DC(5)),VS('a',1,0,DC(2)),VS('b',2,0,DC(3)),R('pu',3,4,1e4),{id:'u',type:'DEV',n:[1,2,4,3,0],p:{dev:'comparator',Ron:50,Rq:12e3}}]};
 const s=run(net,1e-4,1e-6);check('Comparator V+<V- → output low',s.v[4],0.025,0.03);}
// Gates truth tables
for(const [fn,tt] of Object.entries({AND:[0,0,0,1],OR:[0,1,1,1],NAND:[1,1,1,0],NOR:[1,0,0,0],XOR:[0,1,1,0],XNOR:[1,0,0,1]})){
  let ok=0;for(let k=0;k<4;k++){const a=k&1,b=(k>>1)&1;const net={N:5,elements:[VS('vcc',3,0,DC(5)),VS('a',1,0,DC(a*5)),VS('b',2,0,DC(b*5)),{id:'g',type:'DEV',n:[1,2,4,3,0],p:{dev:'dig',fn,Rout:50}},R('l',4,0,1e5)]};
  const s=run(net,2e-6,1e-7);if((s.v[4]>2.5?1:0)===tt[(a)+(b)*2])ok++;}check(fn+' gate truth table (4/4 rows)',ok,4,0);}
{const net={N:4,elements:[VS('vcc',2,0,DC(5)),VS('a',1,0,DC(5)),{id:'g',type:'DEV',n:[1,3,2,0],p:{dev:'dig',fn:'NOT',Rout:50}},R('l',3,0,1e5)]};const s=run(net,2e-6,1e-7);check('NOT gate: in 1 → out 0',s.v[3],0,0.01);}
// 4-bit counter counts clock edges
{const net={N:9,elements:[VS('vcc',2,0,DC(5)),VS('clk',1,0,{kind:'pulse',amp:5,freq:1000,duty:.5}),VS('clr',3,0,DC(5)),{id:'c',type:'DEV',n:[1,3,4,5,6,7,2,0],p:{dev:'dig',fn:'CNT4',Rout:50}}]};
 const s=run(net,5.25e-3,1e-5);const val=[4,5,6,7].map((n,i)=>(s.v[n]>2.5?1:0)<<i).reduce((a,b)=>a+b);check('4-bit counter after 6 rising edges = 6',val,6,0);}
// D flip-flop
{const net={N:6,elements:[VS('vcc',3,0,DC(5)),VS('d',1,0,DC(5)),VS('clk',2,0,{kind:'pulse',amp:5,freq:1000,duty:.5,phase:180}),{id:'f',type:'DEV',n:[1,2,4,5,3,0],p:{dev:'dig',fn:'DFF',Rout:50}}]};
 const s=run(net,1.2e-3,1e-5);check('D flip-flop Q=D after rising edge',s.v[4],5,0.01);}
// 555 astable frequency 1.44/((R1+2R2)C)
{const R1=1e3,R2=10e3,C=0.1e-6;const net={N:6,elements:[VS('vcc',1,0,DC(9)),R('r1',1,2,R1),R('r2',2,3,R2),{id:'c',type:'C',n:[3,0],p:{C}},{id:'t',type:'DEV',n:[0,3,4,1,5,3,2,1],p:{dev:'timer555',Rq:3e3}},{id:'cv',type:'C',n:[5,0],p:{C:10e-9}},R('rl',4,0,1e4)]};
 const s=new Sim(net),dt=2e-6,o=[];for(let i=0;i<20000;i++){s.step(dt);if(i>5000)o.push(s.v[4]);}check('555 astable f = 1.44/((R1+2R2)C)',sigFreq(o,dt),1.44/((R1+2*R2)*C),25);}
// 7805 regulator
{const net={N:4,elements:[VS('in',1,0,DC(12)),{id:'u',type:'DEV',n:[1,0,2],p:{dev:'reg',Vref:5,Vdo:2,Ilim:1.5,Iq:5e-3}},R('rl',2,0,100)]};const s=run(net,1e-4,1e-6);check('7805 output 5 V into 100 Ω',s.v[2],5,0.01);}
{const net={N:4,elements:[VS('in',1,0,DC(6)),{id:'u',type:'DEV',n:[1,0,2],p:{dev:'reg',Vref:5,Vdo:2,Ilim:1.5,Iq:5e-3}},R('rl',2,0,100)]};const s=run(net,1e-4,1e-6);check('7805 in dropout: Vout = Vin - 2 V',s.v[2],4,0.02);}
// LM317: Vout = 1.25(1+R2/R1) + Iadj R2
{const R1=240,R2=720;const net={N:4,elements:[VS('in',1,0,DC(12)),{id:'u',type:'DEV',n:[3,2,1],p:{dev:'reg',adj:true,Vref:1.25,Vdo:1.8,Ilim:1.5,Iq:50e-6}},R('r1',2,3,R1),R('r2',3,0,R2)]};
 const s=run(net,1e-4,1e-6);check('LM317 Vout = 1.25(1+R2/R1)+Iadj·R2',s.v[2],1.25*(1+R2/R1)+50e-6*R2,0.01);}
// Relay pulls in with 12V on a 400Ω coil
{const net={N:5,elements:[VS('v',1,0,DC(12)),{id:'k',type:'DEV',n:[1,0,2,3,4],p:{dev:'relay',Rcoil:400,L:0.1,Ipull:0.0225,Idrop:0.006}},VS('s',2,0,DC(5)),R('no',3,0,1e3),R('nc',4,0,1e3)]};
 const s=run(net,0.05,1e-5);check('Relay energised: NO contact closed (V=5)',s.v[3],5,0.01);check('Relay energised: NC open',s.v[4],0,0.01);}
// DC motor steady state: w = Kt*V/(Ra*b + Kt*Ke)
{const p={dev:'motor',Ra:2,La:1e-3,Ke:0.02,Kt:0.02,J:1e-5,b:1e-5};const net={N:2,elements:[VS('v',1,0,DC(12)),{id:'m',type:'DEV',n:[1,0],p}]};
 const s=run(net,2,1e-4);check('DC motor steady speed ω = Kt·V/(Ra·b+Kt·Ke)',s.el[1].s.w,0.02*12/(2*1e-5+0.02*0.02),2);}
// Lamp hot resistance
{const p={dev:'lamp',Rc:12,Rh:120,Prated:1.2,tau:0.05};const net={N:2,elements:[VS('v',1,0,DC(12)),{id:'l',type:'DEV',n:[1,0],p}]};const s=run(net,1,1e-4);check('Lamp 12V/0.1A: hot current 0.1 A',s.cur(s.el[1]),0.1,0.005);}
// IS controlled (optocoupler-style lagged CCCS)
{const net={N:3,elements:[VS('v',1,0,DC(5)),R('r',1,0,1000),{id:'i',type:'IS',n:[0,2],p:{ref:'r',gain:0.5}},R('rl',2,0,100)]};const s=run(net,1e-4,1e-6);check('Lagged CCCS: Iout = 0.5 · Iref',s.v[2]/100,0.0025,1e-6);}
// SCR: off until the gate fires, then latched with the gate removed; off again when the anode current falls below IH
{const P={dev:'thy',bi:false,Igt:2e-4,Vgt:0.8,Rg:100,Ih:3e-3,Vt:1.0,Ron:0.15},gate={kind:'dc',offs:0};
 const net={N:4,elements:[VS('v',1,0,DC(12)),R('rl',1,2,100),{id:'t',type:'DEV',n:[2,0,3],p:P},VS('g',3,0,gate,1e3)]};
 const s=new Sim(net);for(let i=0;i<200;i++)s.step(1e-5);check('SCR blocks without gate: load current ≈ 0',s.el[2].s.i||0,0,1e-4);
 s.el[3].p.wave={kind:'dc',offs:5};for(let i=0;i<200;i++)s.step(1e-5);check('SCR fires: load current ≈ (12−1)/100',s.el[2].s.i,(12-1)/100.15,2e-3);
 s.el[3].p.wave={kind:'dc',offs:0};for(let i=0;i<200;i++)s.step(1e-5);check('SCR latched after the gate is removed',s.el[2].s.i,(12-1)/100.15,2e-3);
 s.el[1].p.R=1e4;for(let i=0;i<200;i++)s.step(1e-5);check('SCR turns off below IH (load 10 kΩ → 1.1 mA < 3 mA)',s.el[2].s.i,0,1e-4);}
// TRIAC on AC: fired each half cycle by the gate, conducts both polarities
{const P={dev:'thy',bi:true,Igt:5e-3,Vgt:0.8,Rg:50,Ih:5e-3,Vt:1.2,Ron:0.1};
 const net={N:4,elements:[VS('v',1,0,{kind:'sine',amp:24,freq:50,offs:0}),R('rl',1,2,100),{id:'t',type:'DEV',n:[2,0,3],p:P},VS('g',3,0,{kind:'sine',amp:5,freq:50,offs:0},100)]};
 let mx=0,mn=0;const s=new Sim(net);for(let i=0;i<4000;i++){s.step(1e-5);if(i>2000){mx=Math.max(mx,s.el[2].s.i||0);mn=Math.min(mn,s.el[2].s.i||0);}}
 check('TRIAC conducts positive half cycle (peak ≈ (24−1.2)/100)',mx,(24-1.2)/100.1,0.01);check('TRIAC conducts negative half cycle',mn,-(24-1.2)/100.1,0.01);}
// 8→3 priority encoder: inputs 2 and 5 high → code 5, GS high; nothing high → 000, GS low
{const ins=[0,0,5,0,0,5,0,0];const el=[VS('vcc',1,0,DC(5))];ins.forEach((v,k)=>el.push(VS('i'+k,2+k,0,DC(v))));
 el.push({id:'e',type:'DEV',n:[2,3,4,5,6,7,8,9,10,11,12,13,1,0],p:{dev:'dig',fn:'ENC83',Rout:50}});[10,11,12,13].forEach(n=>el.push(R('l'+n,n,0,1e5)));
 const s=run({N:14,elements:el},1e-4,1e-6);check('Encoder: I5 beats I2 → A0=1',s.v[10],5,0.1);check('Encoder: A1=0',s.v[11],0,0.1);check('Encoder: A2=1',s.v[12],5,0.1);check('Encoder: GS=1',s.v[13],5,0.1);}
console.log(out.join('\n'));console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
