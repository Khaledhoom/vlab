// Cross-validation of the lab engine against ngspice (independent reference simulator).
// Each circuit is built twice — as a lab netlist and as a SPICE deck — and the same quantity is compared.
// Run: node test_ngspice_xval.js   (needs `ngspice` on PATH; the lab itself does not need it)
const { Sim, sigStats } = require('./engine.js');
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
let pass = 0, fail = 0;
const rows = [];
function cmp(name, lab, spice, tolRel, tolAbs = 0) {
  const err = Math.abs(lab - spice), ok = err <= Math.max(tolRel * Math.abs(spice), tolAbs);
  ok ? pass++ : fail++;
  rows.push({ name, lab, spice, err: spice ? err / Math.abs(spice) * 100 : err, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: lab ${lab.toPrecision(5)} | ngspice ${spice.toPrecision(5)} | Δ ${(spice ? err / Math.abs(spice) * 100 : err).toFixed(3)}${spice ? ' %' : ''}`);
}
function spice(deck) {               // runs ngspice in batch mode on a temporary deck and returns {name: value} from print/meas lines
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xval-')), f = path.join(dir, 'c.cir');
  fs.writeFileSync(f, `* xval\n.options temp=26.85 tnom=26.85\n${deck}\n.end\n`);
  const out = execFileSync('ngspice', ['-b', f], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  fs.rmSync(dir, { recursive: true, force: true });
  const r = {}; for (const m of out.matchAll(/^\s*([\w#()]+)\s*=\s*([-+\d.eE]+)/gm)) r[m[1].toLowerCase()] = +m[2];
  return r;
}
const DC = v => ({ kind: 'dc', offs: v });
const VS = (id, a, b, wave, Rint = 1e-6) => ({ id, type: 'VS', n: [a, b], p: { wave, Rint, Ilim: Infinity } });
const run = (net, T, dt) => { const s = new Sim(net), n = Math.round(T / dt); for (let i = 0; i < n; i++) { const r = s.step(dt); if (!r.ok) throw new Error(r.err); } return s; };
const D4007 = { IS: 7.02767e-9, N: 1.80803, RS: 0.0341512 }, DM = '.model D4007 D(IS=7.02767e-9 N=1.80803 RS=0.0341512)';

// 1 divider (operating point)
{ const s = new Sim({ N: 3, elements: [VS('v', 1, 0, DC(10)), { id: 'a', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'b', type: 'R', n: [2, 0], p: { R: 2200 } }] }), x = s.op();
  const r = spice('V1 1 0 DC 10\nR1 1 2 1k\nR2 2 0 2.2k\n.control\nop\nprint v(2)\n.endc'); cmp('Voltage divider V(2)', x[2], r['v(2)'], 1e-6); }
// 2 Wheatstone bridge (unbalanced) — differential voltage
{ const s = new Sim({ N: 4, elements: [VS('v', 1, 0, DC(12)), ...[[1, 2, 1000], [2, 0, 1500], [1, 3, 2200], [3, 0, 2700]].map(([a, b, R], i) => ({ id: 'r' + i, type: 'R', n: [a, b], p: { R } }))] }), x = s.op();
  const r = spice('V1 1 0 12\nR1 1 2 1k\nR2 2 0 1.5k\nR3 1 3 2.2k\nR4 3 0 2.7k\n.control\nop\nlet vab=v(2)-v(3)\nprint vab\n.endc'); cmp('Wheatstone Vab', x[2] - x[3], r.vab, 1e-6); }
// 3 diode 1N4007 forward point
{ const s = new Sim({ N: 3, elements: [VS('v', 1, 0, DC(5)), { id: 'r', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'd', type: 'D', n: [2, 0], p: D4007 }] }), x = s.op();
  const r = spice(`V1 1 0 5\nR1 1 2 1k\nD1 2 0 D4007\n${DM}\n.control\nop\nprint v(2)\n.endc`); cmp('1N4007 Vf @ ~4.3 mA', x[2], r['v(2)'], 2e-3); }
// 3b red LED (high-N, tiny IS model with RS and BV) — regression for the operating-point 'noncon' fix
{ const lp = { IS: 2.196507e-18, N: 2, RS: 2, BV: 5, IBV: 1e-5 }, s = new Sim({ N: 3, elements: [VS('v', 1, 0, DC(9)), { id: 'r', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'd', type: 'D', n: [2, 0], p: lp }] }), x = s.op();
  const r = spice('V1 1 0 9\nR1 1 2 1k\nD1 2 0 DL\n.model DL D(IS=2.196507e-18 N=2 RS=2 BV=5 IBV=1e-5)\n.control\nop\nprint v(2)\n.endc'); cmp('Red LED Vf (OP analysis)', x[2], r['v(2)'], 1e-3); }
// 4 zener 5.1 V in reverse breakdown
{ const zp = { IS: 1e-14, N: 1, BV: 5.1, IBV: 5e-3 }, s = new Sim({ N: 3, elements: [VS('v', 1, 0, DC(12)), { id: 'r', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'z', type: 'D', n: [0, 2], p: zp }] }), x = s.op();
  const r = spice('V1 1 0 12\nR1 1 2 1k\nDZ 0 2 DZ51\n.model DZ51 D(IS=1e-14 N=1 BV=5.1 IBV=5m)\n.control\nop\nprint v(2)\n.endc'); cmp('Zener 5.1 V regulation', x[2], r['v(2)'], 5e-3); }
// 5 NPN fixed bias (active) and saturated switch
{ const qp = { pol: 1, IS: 1e-14, BF: 200, BR: 5 }, QM = '.model QN NPN(IS=1e-14 BF=200 BR=5)';
  let s = new Sim({ N: 4, elements: [VS('v', 1, 0, DC(12)), { id: 'rb', type: 'R', n: [1, 2], p: { R: 470e3 } }, { id: 'rc', type: 'R', n: [1, 3], p: { R: 1000 } }, { id: 'q', type: 'Q', n: [3, 2, 0], p: qp }] }), x = s.op();
  let r = spice(`V1 1 0 12\nRB 1 2 470k\nRC 1 3 1k\nQ1 3 2 0 QN\n${QM}\n.control\nop\nprint v(2) v(3)\n.endc`);
  cmp('NPN active VBE', x[2], r['v(2)'], 2e-3); cmp('NPN active VCE', x[3], r['v(3)'], 5e-3);
  s = new Sim({ N: 4, elements: [VS('v', 1, 0, DC(5)), { id: 'rb', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'rc', type: 'R', n: [1, 3], p: { R: 1000 } }, { id: 'q', type: 'Q', n: [3, 2, 0], p: qp }] }); x = s.op();
  r = spice(`V1 1 0 5\nRB 1 2 1k\nRC 1 3 1k\nQ1 3 2 0 QN\n${QM}\n.control\nop\nprint v(3)\n.endc`); cmp('NPN saturated VCE(sat)', x[3], r['v(3)'], 0.05, 2e-3); }
// 5b NPN with Early voltage (BC140 model: IS=102f BF=130 BR=4 VAF=114): collector current at two VCE
{ const qp = { pol: 1, IS: 1.02e-13, BF: 130, BR: 4, VAF: 114 };
  for (const vc of [2, 20]) { const s = new Sim({ N: 4, elements: [VS('vb', 1, 0, DC(5)), VS('vc', 3, 0, DC(vc)), { id: 'rb', type: 'R', n: [1, 2], p: { R: 100e3 } }, { id: 'q', type: 'Q', n: [3, 2, 0], p: qp }] }); s.op();
    const r = spice(`VB 1 0 5\nVC 3 0 ${vc}\nRB 1 2 100k\nQ1 3 2 0 QE\n.model QE NPN(IS=1.02e-13 BF=130 BR=4 VAF=114)\n.control\nop\nlet ic=-i(VC)\nprint ic\n.endc`);
    cmp(`NPN Early effect IC @ VCE ${vc} V`, s.cur(s.el[3]), r.ic, 2e-3); } }
// 6 RC step response v(τ) and v(5τ)
{ const R = 1000, C = 1e-6, tau = R * C, s = new Sim({ N: 3, elements: [VS('v', 1, 0, DC(5)), { id: 'r', type: 'R', n: [1, 2], p: { R } }, { id: 'c', type: 'C', n: [2, 0], p: { C } }] });
  const dt = tau / 2000; let vt = 0; for (let i = 1; i <= 10000; i++) { s.step(dt); if (i === 2000) vt = s.v[2]; }
  const r = spice('V1 1 0 DC 5\nR1 1 2 1k\nC1 2 0 1u IC=0\n.control\ntran 0.5u 5m uic\nmeas tran vt FIND v(2) AT=1m\nmeas tran v5 FIND v(2) AT=5m\n.endc');
  cmp('RC charge v(τ)', vt, r.vt, 2e-3); cmp('RC charge v(5τ)', s.v[2], r.v5, 2e-3); }
// 7 series RLC driven at resonance — steady-state current peak
{ const L = 1e-3, C = 1e-6, f0 = 1 / (2 * Math.PI * Math.sqrt(L * C)), s = new Sim({ N: 4, elements: [VS('v', 1, 0, { kind: 'sine', amp: 1, freq: f0 }), { id: 'r', type: 'R', n: [1, 2], p: { R: 10 } }, { id: 'l', type: 'L', n: [2, 3], p: { L } }, { id: 'c', type: 'C', n: [3, 0], p: { C } }] });
  const dt = 1 / f0 / 400; for (let i = 0; i < 400 * 60; i++) s.step(dt); const xs = []; for (let i = 0; i < 400 * 10; i++) { s.step(dt); xs.push(s.cur(s.el[1])); }
  const T = 1 / f0, r = spice(`V1 1 0 SIN(0 1 ${f0})\nR1 1 2 10\nL1 2 3 1m\nC1 3 0 1u\n.control\ntran ${T / 400} ${70 * T} 0 ${T / 400}\nmeas tran ip MAX i(V1) from=${60 * T} to=${70 * T}\nmeas tran in MIN i(V1) from=${60 * T} to=${70 * T}\n.endc`);
  cmp('Series RLC Ipk at f0', sigStats(xs).max, (r.ip - r.in) / 2, 5e-3); }
// 8 half-wave rectifier (no filter): peak and mean output
{ const s = new Sim({ N: 3, elements: [VS('v', 1, 0, { kind: 'sine', amp: 10, freq: 60 }), { id: 'd', type: 'D', n: [1, 2], p: D4007 }, { id: 'r', type: 'R', n: [2, 0], p: { R: 1000 } }] }), dt = 5e-6, o = [];
  for (let i = 0; i < Math.round(5 / 60 / dt); i++) { s.step(dt); if (i * dt >= 3 / 60) o.push(s.v[2]); } const st = sigStats(o);
  const r = spice(`V1 1 0 SIN(0 10 60)\nD1 1 2 D4007\nR1 2 0 1k\n${DM}\n.control\ntran 5u ${5 / 60} 0 5u\nmeas tran vp MAX v(2) from=${3 / 60} to=${5 / 60}\nmeas tran va AVG v(2) from=${3 / 60} to=${5 / 60}\n.endc`);
  cmp('Half-wave Vpeak', st.max, r.vp, 3e-3); cmp('Half-wave Vdc (mean)', st.mean, r.va, 5e-3); }
// 9 bridge rectifier + 470 µF filter: DC level and ripple
{ const R = 1000, C = 470e-6, s = new Sim({ N: 5, elements: [VS('v', 1, 2, { kind: 'sine', amp: 12, freq: 60 }, 0.01), { id: 'd1', type: 'D', n: [1, 3], p: D4007 }, { id: 'd2', type: 'D', n: [2, 3], p: D4007 }, { id: 'd3', type: 'D', n: [4, 1], p: D4007 }, { id: 'd4', type: 'D', n: [4, 2], p: D4007 }, { id: 'r', type: 'R', n: [3, 4], p: { R } }, { id: 'c', type: 'C', n: [3, 4], p: { C } }] });
  const dt = 2e-5, o = []; for (let i = 0; i < 150000; i++) { s.step(dt); if (i >= 140000) o.push(s.v[3] - s.v[4]); } const st = sigStats(o);
  const r = spice(`V1 1 2 SIN(0 12 60)\nRS 1 1a 0.01\nD1 1a 3 D4007\nD2 2 3 D4007\nD3 4 1a D4007\nD4 4 2 D4007\nRL 3 4 1k\nCF 3 4 470u\nRG1 2 0 1G\nRG2 4 0 1G\n${DM}\n.options rshunt=1e9\n.control\ntran 20u 3 0 20u\nlet vo=v(3)-v(4)\nmeas tran vmx MAX vo from=2.8 to=3\nmeas tran vmn MIN vo from=2.8 to=3\n.endc`);
  cmp('Bridge+C Vmax', st.max, r.vmx, 5e-3); cmp('Bridge+C ripple Vpp', st.max - st.min, r.vmx - r.vmn, 0.03); }
// 10 AC small-signal: RC low-pass at 1 kHz and CE stage-free RLC band-pass
{ const net = { N: 3, elements: [VS('in', 1, 0, DC(0)), { id: 'r', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'c', type: 'C', n: [2, 0], p: { C: 100e-9 } }] }, s = new Sim(net);
  const res = s.ac('in', [1e3, 1e4], [[2, 0]])[0].map(([a, b]) => [Math.hypot(a, b), Math.atan2(b, a) * 180 / Math.PI]);
  const r = spice('V1 1 0 DC 0 AC 1\nR1 1 2 1k\nC1 2 0 100n\n.control\nac lin 1 1k 1k\nprint vm(2) vp(2)\nac lin 1 10k 10k\nlet m2=vm(2)\nprint m2\n.endc');
  cmp('RC low-pass |H| @1 kHz', res[0][0], r['vm(2)'], 1e-4); cmp('RC low-pass phase @1 kHz (deg)', res[0][1], r['vp(2)'] * 180 / Math.PI, 1e-3); cmp('RC low-pass |H| @10 kHz', res[1][0], r.m2, 1e-4); }

// 11 one resistor across a source (Ohm's law)
{ const x = new Sim({ N: 2, elements: [VS('v', 1, 0, DC(12)), { id: 'r', type: 'R', n: [1, 0], p: { R: 4700 } }] }).op();
  const r = spice('V1 1 0 DC 12\nR1 1 0 4.7k\n.control\nop\nlet i1=-i(V1)\nprint i1\n.endc'); cmp('Single resistor I', x[1] / 4700, r.i1, 1e-6); }
// 12 three resistors in series: current and the drop across the middle one
{ const x = new Sim({ N: 4, elements: [VS('v', 1, 0, DC(10)), { id: 'a', type: 'R', n: [1, 2], p: { R: 1000 } }, { id: 'b', type: 'R', n: [2, 3], p: { R: 2200 } }, { id: 'c', type: 'R', n: [3, 0], p: { R: 3300 } }] }).op();
  const r = spice('V1 1 0 DC 10\nR1 1 2 1k\nR2 2 3 2.2k\nR3 3 0 3.3k\n.control\nop\nlet vr2=v(2)-v(3)\nlet i1=-i(V1)\nprint vr2 i1\n.endc');
  cmp('Series R: V across R2', x[2] - x[3], r.vr2, 1e-6); cmp('Series R: current', (x[1] - x[2]) / 1000, r.i1, 1e-6); }
// 13 three resistors in parallel: total current
{ const x = new Sim({ N: 2, elements: [VS('v', 1, 0, DC(10)), { id: 'a', type: 'R', n: [1, 0], p: { R: 1000 } }, { id: 'b', type: 'R', n: [1, 0], p: { R: 2200 } }, { id: 'c', type: 'R', n: [1, 0], p: { R: 4700 } }] }).op();
  const r = spice('V1 1 0 DC 10\nR1 1 0 1k\nR2 1 0 2.2k\nR3 1 0 4.7k\n.control\nop\nlet i1=-i(V1)\nprint i1\n.endc'); cmp('Parallel R: total current', x[1] / 1000 + x[1] / 2200 + x[1] / 4700, r.i1, 1e-6); }
// 14 RL step: current at one time constant (L/R = 100 µs)
{ const R = 100, L = 10e-3, tau = L / R, s = new Sim({ N: 3, elements: [VS('v', 1, 0, DC(10)), { id: 'r', type: 'R', n: [1, 2], p: { R } }, { id: 'l', type: 'L', n: [2, 0], p: { L } }] });
  const dt = tau / 2000; for (let i = 0; i < 2000; i++) s.step(dt);
  const r = spice('V1 1 0 DC 10\nR1 1 2 100\nL1 2 0 10m IC=0\n.control\ntran 0.05u 0.3m uic\nlet vrl=v(1)-v(2)\nmeas tran vr FIND vrl AT=0.1m\n.endc'); cmp('RL step i(τ)', (s.v[1] - s.v[2]) / R, r.vr / R, 2e-3); }
// 15 full-wave rectifier with a centre-tapped secondary (two antiphase halves) into 1 kΩ
{ const s = new Sim({ N: 4, elements: [VS('a', 1, 0, { kind: 'sine', amp: 12, freq: 60 }), VS('b', 0, 3, { kind: 'sine', amp: 12, freq: 60 }), { id: 'd1', type: 'D', n: [1, 2], p: D4007 }, { id: 'd2', type: 'D', n: [3, 2], p: D4007 }, { id: 'r', type: 'R', n: [2, 0], p: { R: 1000 } }] }), dt = 5e-6, o = [];
  for (let i = 0; i < 40000; i++) { s.step(dt); if (i >= 20000) o.push(s.v[2]); } const st = sigStats(o);
  const r = spice(`V1 1 0 SIN(0 12 60)\nV2 0 3 SIN(0 12 60)\nD1 1 2 D4007\nD2 3 2 D4007\nRL 2 0 1k\n${DM}\n.control\ntran 5u 0.2 0 5u\nmeas tran vpk MAX v(2) from=0.1 to=0.2\nmeas tran vavg AVG v(2) from=0.1 to=0.2\n.endc`);
  cmp('Full-wave Vpeak', st.max, r.vpk, 2e-3); cmp('Full-wave Vdc (mean)', st.mean, r.vavg, 5e-3); }
// 16 half-wave voltage doubler (Greinacher): two 100 µF stages, 10 kΩ load, after 2 s
{ const s = new Sim({ N: 4, elements: [VS('v', 1, 0, { kind: 'sine', amp: 10, freq: 50 }), { id: 'c1', type: 'C', n: [1, 2], p: { C: 100e-6 } }, { id: 'd1', type: 'D', n: [0, 2], p: D4007 }, { id: 'd2', type: 'D', n: [2, 3], p: D4007 }, { id: 'c2', type: 'C', n: [3, 0], p: { C: 100e-6 } }, { id: 'r', type: 'R', n: [3, 0], p: { R: 10000 } }] }), dt = 2e-5, o = [];
  for (let i = 0; i < 100000; i++) { s.step(dt); if (i >= 99000) o.push(s.v[3]); } const st = sigStats(o);
  const r = spice(`V1 1 0 SIN(0 10 50)\nC1 1 2 100u\nD1 0 2 D4007\nD2 2 3 D4007\nC2 3 0 100u\nRL 3 0 10k\n${DM}\n.control\ntran 20u 2 0 20u\nmeas tran vavg AVG v(3) from=1.98 to=2\n.endc`);
  cmp('Voltage doubler Vout (mean)', st.mean, r.vavg, 5e-3); }
// 17 DC sweep: a 1N4007 behind 100 Ω, current at 1 V and 2 V of the source
{ const at = V => new Sim({ N: 3, elements: [VS('v', 1, 0, DC(V)), { id: 'r', type: 'R', n: [1, 2], p: { R: 100 } }, { id: 'd', type: 'D', n: [2, 0], p: D4007 }] }).op();
  const r = spice(`V1 1 0 DC 0\nR1 1 2 100\nD1 2 0 D4007\n${DM}\n.control\ndc V1 0 2 0.5\nlet id=-i(V1)\nmeas dc i1 FIND id AT=1\nmeas dc i2 FIND id AT=2\n.endc`);
  [[1, r.i1], [2, r.i2]].forEach(([V, ref]) => { const x = at(V); cmp(`DC sweep diode I @ ${V} V`, (x[1] - x[2]) / 100, ref, 2e-3); }); }

console.log(`\n${pass} passed, ${fail} failed`);
if (process.argv.includes('--md')) fs.writeFileSync('xval_report.md', '| Test | Lab engine | ngspice-42 | Δ | Result |\n|---|---|---|---|---|\n' + rows.map(r => `| ${r.name} | ${r.lab.toPrecision(6)} | ${r.spice.toPrecision(6)} | ${r.err.toFixed(3)}% | ${r.ok ? 'PASS' : 'FAIL'} |`).join('\n') + '\n');
process.exit(fail ? 1 : 0);
