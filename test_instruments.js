// Unit tests of the instrument read-outs, run on the real source files (meters.js, app.js, scope.js, engine.js):
// multimeter display logic for every edge case, and the oscilloscope's automatic measurements.
// Run: node test_instruments.js
const fs = require('fs'), vm = require('vm');
const src = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const grab = (text, re) => { const m = text.match(re); if (!m) throw new Error('not found: ' + re); return m[0]; };
const app = src('app.js'), scope = src('scope.js');
const code = [src('meters.js'), grab(src('parts.js'), /function fmtSI\([\s\S]*?\n\}/), grab(src('engine.js'), /function sigStats\([\s\S]*?\n\}/),
  grab(app, /function meterReading\([\s\S]*?\n\}\nfunction fmtHz[^\n]*/), grab(scope, /function scMeasure\([\s\S]*?\n\}/), grab(scope, /function scPhase\([\s\S]*?\n\}/)].join('\n');
const ctx = { console, Math, isFinite, Infinity, NaN, Number, String, Array, Float64Array, Object, SCR: {} }; vm.createContext(ctx);
vm.runInContext(code + ';this.read=meterReading;this.scMeasure=scMeasure;this.scPhase=scPhase;', ctx);
let bad = 0;
const ok = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); if (!cond) bad++; };
const meter = o => ({ model: 'F117', dial: 'VDC', jack: 'V', red: 'a', black: 'b', sel: 0, hold: null, fuseOK: { A: true, mA: true }, ...o });
const read = (m, last, running = true) => { ctx.S = { lang: 'en', running, last, P: { inst: { M1: m } } }; return ctx.read('M1'); };
const V = (mean, rms = Math.abs(mean), acrms = 0, freq = 0) => ({ mean, rms, acrms, freq });
// --- multimeter
let r = read(meter({ dial: 'OFF' }), null); ok('dial OFF: blank display with a hint', r.v === '' && /turn the dial/.test(r.mode));
r = read(meter({ red: null }), null); ok('probe missing: hint names the probes', /connect probes/.test(r.mode));
r = read(meter(), null, false); ok('simulation stopped: asks to press Run', /Run/.test(r.mode));
r = read(meter(), { obs: { M1_V: V(5) } }); ok('DC volts 5 V → 5.000 V', r.v === '5.000' && r.u === 'V', r.v + ' ' + r.u);
r = read(meter(), { obs: { M1_V: V(-12.3456) } }); ok('negative DC volts keep the sign (6000 counts: −12.35 V)', r.v === '-12.35', r.v);
r = read(meter({ dial: 'VAC' }), { obs: { M1_V: V(2, 2.9154759, 2.1213203, 1000) } }); ok('AC true-RMS uses the AC component only (3 V peak + 2 V DC → 2.121 V)', r.v === '2.121', r.v);
r = read(meter({ dial: 'ADC', jack: 'A' }), { obs: {} }); ok('missing current sample with a good fuse is “waiting”, not a blown fuse', r.v === '----' && /waiting/.test(r.mode), r.v + ' ' + r.mode);
r = read(meter({ dial: 'ADC', jack: 'A', fuseOK: { A: false, mA: true } }), { obs: {} }); ok('blown fuse shows OL', r.v === 'OL' && /fuse/.test(r.mode));
r = read(meter({ dial: 'ADC', jack: 'A' }), { obs: { M1_I: V(0) } }); ok('a real zero current reads 0.000 A', r.v.startsWith('0.000') && r.u === 'A', r.v + ' ' + r.u);
r = read(meter({ dial: 'ADC', jack: 'V' }), { obs: { M1_I: V(0.1) } }); ok('current dial with the red lead in VΩ asks for the A jack', /A jack/.test(r.mode));
r = read(meter({ dial: 'VDC', jack: 'A' }), { obs: { M1_V: V(5) } }); ok('volts with the red lead in the A jack is flagged', /current jack/.test(r.mode));
r = read(meter({ dial: 'OHM' }), { obs: { M1_V: V(0.9090909), M1_O: V(0.0009090909) } }); ok('ohms from measured V/I → 1.000 kΩ', r.v === '1.000' && r.u === 'kΩ', r.v + ' ' + r.u);
r = read(meter({ dial: 'OHM' }), { obs: { M1_V: V(2.5) } }); ok('ohms without a test-current sample is “waiting”', r.v === '----');
r = read(meter({ dial: 'OHM' }), { obs: { M1_V: V(2.5), M1_O: V(0) } }); ok('open leads on ohms read OL', r.v === 'OL', r.v);
r = read(meter({ dial: 'DIODE' }), { obs: { M1_V: V(0.62) } }); ok('diode test shows the forward drop in 1 mV steps (0.620 V)', r.v === '0.620', r.v);
r = read(meter({ dial: 'DIODE' }), { obs: { M1_V: V(2.6) } }); ok('diode test above 2.0 V reads OL (Fluke 117 limit)', r.v === 'OL', r.v);
// display resolution from the manuals, coarser than the counts imply on some ranges
r = read(meter({ dial: 'OHM' }), { obs: { M1_V: V(2.4990), M1_O: V(2.4990 / 12.3456e6) } }); ok('Fluke 40 MΩ range shows 0.01 MΩ steps (12.35 MΩ)', r.v === '12.35' && r.u === 'MΩ', r.v + ' ' + r.u);
r = read(meter({ model: 'UT139A' }), { obs: { M1_V: V(345.6) } }); ok('UT139A 600 V range shows 1 V steps (346 V)', r.v === '346', r.v);
r = read(meter({ model: 'UT139A', dial: 'AA', jack: 'A' }), { obs: { M1_I: V(5.678) } }); ok('UT139A 10 A range shows 10 mA steps (5.68 A)', r.v === '5.68' && r.u === 'A', r.v + ' ' + r.u);
r = read(meter({ dial: 'ADC', jack: 'A' }), { obs: { M1_I: V(7.5) } }); ok('Fluke 10.00 A range: 7.50 A', r.v === '7.50' && r.mode === 'DC', r.v + ' ' + r.mode);
r = read(meter({ dial: 'ADC', jack: 'A' }), { obs: { M1_I: V(15) } }); ok('Fluke above 10 A: 15.00 A with the 30 s note', r.v === '15.00' && /above 10 A/.test(r.mode), r.v + ' ' + r.mode);
r = read(meter({ dial: 'VAC' }), { obs: { M1_V: V(0, 1, 1, 2000) } }); ok('Fluke V~ above 1 kHz is flagged outside its specified band', /outside specified band/.test(r.mode), r.mode);
// --- oscilloscope automatic measurements (sine 1 kHz, 3 V peak, +2 V offset, 200 samples per period)
const dt = 5e-6, n = 2000, f = 1000, sine = ph => Array.from({ length: n }, (_, i) => 2 + 3 * Math.sin(2 * Math.PI * f * i * dt + ph));
const a = sine(0), M = t => ctx.scMeasure(a, dt, t);
ok('scope Freq 1 kHz', Math.abs(M('freq') - 1000) < 5, M('freq'));
ok('scope Period 1 ms', Math.abs(M('period') - 1e-3) < 5e-6, M('period'));
ok('scope Mean 2 V', Math.abs(M('mean') - 2) < 0.02, M('mean'));
ok('scope Pk-Pk 6 V', Math.abs(M('pp') - 6) < 0.01, M('pp'));
ok('scope Max 5 V / Min −1 V', Math.abs(M('max') - 5) < 0.01 && Math.abs(M('min') + 1) < 0.01);
ok('scope Cyc RMS √(2² + 3²/2) = 2.915 V', Math.abs(M('cycrms') - Math.sqrt(4 + 4.5)) < 0.01, M('cycrms'));
ok('scope Pos/Neg width 0.5 ms each', Math.abs(M('pwid') - 5e-4) < 2e-5 && Math.abs(M('nwid') - 5e-4) < 2e-5, M('pwid') + ' / ' + M('nwid'));
const sq = Array.from({ length: n }, (_, i) => (i * dt * f) % 1 < 0.25 ? 5 : 0); ok('scope duty 25 % square: +width 0.25 ms', Math.abs(ctx.scMeasure(sq, dt, 'pwid') - 2.5e-4) < 1e-5, ctx.scMeasure(sq, dt, 'pwid'));
const rc = Array.from({ length: n }, (_, i) => { const t = (i * dt) % 1e-3; return t < 5e-4 ? 1 - Math.exp(-t / 5e-5) : Math.exp(-(t - 5e-4) / 5e-5); });
ok('scope Rise time of an RC edge ≈ 2.2·τ = 110 µs', Math.abs(ctx.scMeasure(rc, dt, 'rise') - 2.2 * 5e-5) < 1e-5, ctx.scMeasure(rc, dt, 'rise'));
ctx.SCR.frame = { chs: [a, sine(-Math.PI / 2)], dt }; ok('scope phase CH1→CH2 = 90° (CH2 lags)', Math.abs(Math.abs(ctx.scPhase()) - 90) < 2, ctx.scPhase());
const odd = Array.from({ length: 1000 }, (_, i) => Math.sin(2 * Math.PI * f * i * 7e-6)); ok('scope Freq interpolates between samples (7 µs step, 1 kHz)', Math.abs(ctx.scMeasure(odd, 7e-6, 'freq') - 1000) < 0.5, ctx.scMeasure(odd, 7e-6, 'freq'));
const one = Array.from({ length: 320 }, (_, i) => Math.cos(2 * Math.PI * f * i * dt)); ok('scope Period from falling edges when only one rising edge is on screen', Math.abs(ctx.scMeasure(one, dt, 'period') - 1e-3) < 2e-6, ctx.scMeasure(one, dt, 'period'));
ok('scope flat line: Freq unavailable (?)', ctx.scMeasure(Array(n).fill(1.5), dt, 'freq') === null);
console.log(`\n${bad ? bad + ' failed' : 'all passed'}`); process.exit(bad ? 1 : 0);
