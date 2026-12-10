// ===== Component library =====
// src: 'DS' = manufacturer datasheet ratings, 'GEN' = generic/approximate educational model,
// 'COM' = widely circulated community SPICE model (to be replaced by the manufacturer's own model file).
// net(c, n) returns the simulator elements for a placed part; n = node index of each pin, in pin order.
const D400x = { IS: 7.02767e-9, N: 1.80803, RS: 0.0341512 };
const LEDP = (Vf, col) => ({ IS: 0.02 / Math.exp(Vf / (2 * 0.025852)), N: 2, RS: 2, BV: 5, IBV: 1e-5, Imax: 0.02, col });
const R2 = (c, n) => [{ id: c.id, type: 'R', n, p: { R: c.p.R } }];
const C2 = (c, n) => [{ id: c.id, type: 'C', n, p: { C: c.p.C } }];
const D2 = (c, n) => [{ id: c.id, type: 'D', n, p: c.p }];
const Q3 = (c, n) => { const o = PARTS[c.type].pins; return [{ id: c.id, type: 'Q', n: [n[o.indexOf('C')], n[o.indexOf('B')], n[o.indexOf('E')]], p: c.p }]; };
const M3 = (c, n) => { const o = PARTS[c.type].pins, D = n[o.indexOf('D')], G = n[o.indexOf('G')], S = n[o.indexOf('S')];
  const els = [{ id: c.id, type: 'M', n: [D, G, S], p: c.p }];
  if (c.p.body) els.push({ id: c.id + '_bd', type: 'D', n: c.p.pol > 0 ? [S, D] : [D, S], p: { ...D400x, BV: 0 } });
  return els; };
const DIGP = fn => (c, n) => [{ id: c.id, type: 'DEV', n, p: { dev: 'dig', fn, Rout: 50 } }];
const sensorR = c => c.type === 'NTC' ? c.p.R25 * Math.exp(c.p.B * (1 / (c.p.T + 273.15) - 1 / 298.15))
  : c.type === 'PTC' ? c.p.R25 * Math.exp(c.p.a * (c.p.T - 25)) : c.p.R10 * Math.pow(Math.max(c.p.lux, 0.1) / 10, -c.p.g);
const PARTS = {
  // ---- resistors ----
  R: { cat: 'res', ar: 'مقاومة كربونية', en: 'Carbon-film resistor', pins: ['1', '2'], p: { R: 1000, P: 0.25 }, edit: ['R', 'P'], sym: 'R', src: 'GEN', ds: '±5%, 0.25 W', net: R2 },
  RMF: { cat: 'res', ar: 'مقاومة معدنية 1%', en: 'Metal-film resistor 1%', pins: ['1', '2'], p: { R: 10000, P: 0.25 }, edit: ['R'], sym: 'R', src: 'GEN', ds: '±1%, 0.25 W, low noise', net: R2 },
  R2W: { cat: 'res', ar: 'مقاومة قدرة 2W', en: 'Power resistor 2 W', pins: ['1', '2'], p: { R: 330, P: 2 }, edit: ['R'], sym: 'R', src: 'GEN', net: R2 },
  RWW: { cat: 'res', ar: 'مقاومة سلكية 5W', en: 'Wire-wound resistor 5 W', pins: ['1', '2'], p: { R: 10, P: 5 }, edit: ['R'], sym: 'R', src: 'GEN', ds: 'high power, slight inductance (not modelled)', net: R2 },
  RSMD: { cat: 'res', ar: 'مقاومة سطحية SMD 0805', en: 'SMD resistor 0805', pins: ['1', '2'], p: { R: 4700, P: 0.125 }, edit: ['R'], sym: 'R', src: 'GEN', ds: '0.125 W', net: R2 },
  RPU: { cat: 'res', ar: 'مقاومة رفع Pull-up', en: 'Pull-up resistor', pins: ['1', '2'], p: { R: 10000, P: 0.25 }, edit: ['R'], sym: 'R', src: 'GEN', ds: 'typ. 4.7k–10k to VCC', net: R2 },
  RPD: { cat: 'res', ar: 'مقاومة خفض Pull-down', en: 'Pull-down resistor', pins: ['1', '2'], p: { R: 10000, P: 0.25 }, edit: ['R'], sym: 'R', src: 'GEN', ds: 'typ. 10k to GND', net: R2 },
  RCL: { cat: 'res', ar: 'مقاومة تحديد تيار', en: 'Current-limiting resistor', pins: ['1', '2'], p: { R: 330, P: 0.25 }, edit: ['R'], sym: 'R', src: 'GEN', ds: 'R = (Vs − Vf) / I', net: R2 },
  RDIV: { cat: 'res', ar: 'شبكة مقسم جهد (R1+R2)', en: 'Voltage-divider network', pins: ['IN', 'OUT', 'GND'], p: { R1: 10000, R2: 10000, P: 0.25 }, edit: ['R1', 'R2'], sym: 'POT', src: 'GEN',
    net: (c, n) => [{ id: c.id, type: 'R', n: [n[0], n[1]], p: { R: c.p.R1 } }, { id: c.id + '_2', type: 'R', n: [n[1], n[2]], p: { R: c.p.R2 } }] },
  POT: { cat: 'res', ar: 'مقاومة متغيرة (بوتنشيوميتر)', en: 'Potentiometer', pins: ['A', 'W', 'B'], p: { R: 10000, pos: 0.5, P: 0.5 }, edit: ['R', 'pos'], sym: 'POT', src: 'GEN', net: (c, n) => [{ id: c.id, type: 'POT', n, p: c.p }] },
  RV: { cat: 'res', ar: 'مقاومة متغيرة (ريوستات)', en: 'Variable resistor (rheostat)', pins: ['1', '2'], p: { Rmax: 1000, pos: 0.5, P: 1 }, edit: ['Rmax', 'pos'], sym: 'RV', src: 'GEN', net: (c, n) => [{ id: c.id, type: 'R', n, p: { R: Math.max(c.p.Rmax * c.p.pos, 1) } }] },
  NTC: { cat: 'res', ar: 'ثرمستور NTC 10k', en: 'NTC thermistor 10k', pins: ['1', '2'], p: { R25: 10000, B: 3950, T: 25, P: 0.1 }, edit: ['T'], sym: 'TH', src: 'GEN', ds: 'R = R25·e^{B(1/T − 1/298.15)}, B = 3950 K', net: (c, n) => [{ id: c.id, type: 'R', n, p: { R: sensorR(c) } }] },
  PTC: { cat: 'res', ar: 'ثرمستور PTC', en: 'PTC thermistor', pins: ['1', '2'], p: { R25: 100, a: 0.05, T: 25, P: 0.25 }, edit: ['T'], sym: 'TH', src: 'GEN', ds: 'R = R25·e^{α(T−25)}', net: (c, n) => [{ id: c.id, type: 'R', n, p: { R: sensorR(c) } }] },
  LDR: { cat: 'res', ar: 'مقاومة ضوئية LDR', en: 'Light-dependent resistor (LDR)', pins: ['1', '2'], p: { R10: 15000, g: 0.7, lux: 100, P: 0.1 }, edit: ['lux'], sym: 'LDR', src: 'GEN', ds: 'R = R10·(lux/10)^−γ, γ ≈ 0.7', net: (c, n) => [{ id: c.id, type: 'R', n, p: { R: sensorR(c) } }] },
  // ---- capacitors ----
  CC: { cat: 'cap', ar: 'مكثف سيراميك', en: 'Ceramic capacitor', pins: ['1', '2'], p: { C: 100e-9, Vmax: 50 }, edit: ['C'], sym: 'C', src: 'GEN', net: C2 },
  CF: { cat: 'cap', ar: 'مكثف فيلم', en: 'Film capacitor', pins: ['1', '2'], p: { C: 1e-6, Vmax: 63 }, edit: ['C'], sym: 'C', src: 'GEN', net: C2 },
  CE: { cat: 'cap', ar: 'مكثف إلكتروليتي (له قطبية)', en: 'Electrolytic capacitor (polarised)', pins: ['+', '−'], p: { C: 100e-6, Vmax: 35 }, edit: ['C', 'Vmax'], sym: 'CE', src: 'GEN', net: C2 },
  CT: { cat: 'cap', ar: 'مكثف تنتالوم (له قطبية)', en: 'Tantalum capacitor (polarised)', pins: ['+', '−'], p: { C: 10e-6, Vmax: 16 }, edit: ['C', 'Vmax'], sym: 'CE', src: 'GEN', net: C2 },
  CM: { cat: 'cap', ar: 'مكثف مايكا', en: 'Mica capacitor', pins: ['1', '2'], p: { C: 100e-12, Vmax: 500 }, edit: ['C'], sym: 'C', src: 'GEN', net: C2 },
  CV: { cat: 'cap', ar: 'مكثف متغير', en: 'Variable capacitor', pins: ['1', '2'], p: { Cmin: 10e-12, Cmax: 365e-12, pos: 0.5, Vmax: 50 }, edit: ['Cmax', 'pos'], sym: 'CV', src: 'GEN', net: (c, n) => [{ id: c.id, type: 'C', n, p: { C: c.p.Cmin + (c.p.Cmax - c.p.Cmin) * c.p.pos } }] },
  CS: { cat: 'cap', ar: 'مكثف فائق 1F', en: 'Supercapacitor 1 F', pins: ['+', '−'], p: { C: 1, Vmax: 5.5, ESR: 0.1 }, edit: ['C'], sym: 'CE', src: 'GEN',
    net: (c, n, nn) => { const m = nn(); return [{ id: c.id, type: 'C', n: [n[0], m], p: { C: c.p.C } }, { id: c.id + '_esr', type: 'R', n: [m, n[1]], p: { R: c.p.ESR } }]; } },
  CDEC: { cat: 'cap', ar: 'مكثف فك اقتران 100nF', en: 'Decoupling capacitor 100 nF', pins: ['1', '2'], p: { C: 100e-9, Vmax: 50 }, edit: ['C'], sym: 'C', src: 'GEN', ds: 'close to IC supply pins', net: C2 },
  CFIL: { cat: 'cap', ar: 'مكثف ترشيح 470µF', en: 'Filter capacitor 470 µF', pins: ['+', '−'], p: { C: 470e-6, Vmax: 35 }, edit: ['C', 'Vmax'], sym: 'CE', src: 'GEN', net: C2 },
  CCPL: { cat: 'cap', ar: 'مكثف ربط 10µF', en: 'Coupling capacitor 10 µF', pins: ['+', '−'], p: { C: 10e-6, Vmax: 25 }, edit: ['C'], sym: 'CE', src: 'GEN', net: C2 },
  // ---- inductors / magnetics ----
  L: { cat: 'ind', ar: 'ملف ثابت', en: 'Fixed inductor', pins: ['1', '2'], p: { L: 10e-3, Rdc: 0 }, edit: ['L', 'Rdc'], sym: 'L', src: 'GEN', net: null },
  LV: { cat: 'ind', ar: 'ملف متغير', en: 'Variable inductor', pins: ['1', '2'], p: { Lmax: 10e-3, pos: 0.5, Rdc: 1 }, edit: ['Lmax', 'pos'], sym: 'L', src: 'GEN', net: null },
  LFE: { cat: 'ind', ar: 'ملف بقلب حديدي', en: 'Iron-core inductor', pins: ['1', '2'], p: { L: 100e-3, Rdc: 5 }, edit: ['L', 'Rdc'], sym: 'LFE', src: 'GEN', ds: 'saturation not modelled', net: null },
  LAIR: { cat: 'ind', ar: 'ملف بقلب هوائي', en: 'Air-core inductor', pins: ['1', '2'], p: { L: 10e-6, Rdc: 0.05 }, edit: ['L'], sym: 'L', src: 'GEN', net: null },
  CHK: { cat: 'ind', ar: 'ملف خانق (Choke)', en: 'Choke coil', pins: ['1', '2'], p: { L: 1e-3, Rdc: 0.2 }, edit: ['L'], sym: 'LFE', src: 'GEN', net: null },
  XFMR: { cat: 'ind', ar: 'محول (ملف ابتدائي/ثانوي)', en: 'Transformer', pins: ['P1', 'P2', 'S1', 'S2'], p: { ratio: 2, L1: 10, k: 0.999, R1: 1, R2: 0.25 }, edit: ['ratio'], sym: 'XF', src: 'GEN', ds: 'Np:Ns = ratio, magnetising L = 10 H',
    net: (c, n, nn) => { const a = nn(), b = nn(); return [{ id: c.id + '_r1', type: 'R', n: [n[0], a], p: { R: c.p.R1 } }, { id: c.id + '_r2', type: 'R', n: [n[2], b], p: { R: c.p.R2 } }, { id: c.id, type: 'K', n: [a, n[1], b, n[3]], p: { L1: c.p.L1, L2: c.p.L1 / (c.p.ratio * c.p.ratio), k: c.p.k } }]; } },
  // ---- diodes ----
  D4001: { cat: 'dio', ar: 'دايود 1N4001', en: '1N4001 rectifier', pins: ['A', 'K'], p: { ...D400x, BV: 50, IBV: 5e-6, Imax: 1 }, sym: 'D', src: 'COM', ds: 'VRRM 50 V, IF(AV) 1 A, IR 5 µA', net: D2 },
  D4002: { cat: 'dio', ar: 'دايود 1N4002', en: '1N4002 rectifier', pins: ['A', 'K'], p: { ...D400x, BV: 100, IBV: 5e-6, Imax: 1 }, sym: 'D', src: 'COM', ds: 'VRRM 100 V, IF(AV) 1 A', net: D2 },
  D4004: { cat: 'dio', ar: 'دايود 1N4004', en: '1N4004 rectifier', pins: ['A', 'K'], p: { ...D400x, BV: 400, IBV: 5e-6, Imax: 1 }, sym: 'D', src: 'COM', ds: 'VRRM 400 V, IF(AV) 1 A', net: D2 },
  D4007: { cat: 'dio', ar: 'دايود 1N4007', en: '1N4007 rectifier', pins: ['A', 'K'], p: { ...D400x, BV: 1000, IBV: 5e-6, Imax: 1 }, sym: 'D', src: 'COM', ds: 'VRRM 1000 V, IF(AV) 1 A', net: D2 },
  D4148: { cat: 'dio', ar: 'دايود سيليكون إشارة 1N4148', en: 'Silicon signal diode 1N4148', pins: ['A', 'K'], p: { IS: 2.52e-9, N: 1.752, RS: 0.568, BV: 100, IBV: 5e-6, Imax: 0.2 }, sym: 'D', src: 'COM', ds: 'VRRM 100 V, IF 200 mA, trr 4 ns', net: D2 },
  DGE: { cat: 'dio', ar: 'دايود جرمانيوم (نموذج تعليمي عام)', en: 'Germanium diode (generic)', pins: ['A', 'K'], p: { IS: 6e-8, N: 1.2, RS: 1, BV: 60, IBV: 1e-4, Imax: 0.05 }, sym: 'D', src: 'GEN', ds: 'VF ≈ 0.3 V, higher leakage than Si', net: D2 },
  DZ: { cat: 'dio', ar: 'دايود زينر', en: 'Zener diode', pins: ['A', 'K'], p: { IS: 1e-14, N: 1, RS: 1, BV: 5.1, IBV: 1e-3, Imax: 0.1, P: 0.5 }, edit: ['BV'], sym: 'Z', src: 'GEN', ds: 'Vz selectable, 0.5 W', net: D2 },
  DAA118: { cat: 'dio', ar: 'دايود جرمانيوم AA118', en: 'Germanium diode AA118', pins: ['A', 'K'], p: { IS: 2e-7, N: 1.3, RS: 8, BV: 90, IBV: 1e-4, Imax: 0.05 }, sym: 'D', src: 'GEN',
    ds: 'Ge gold-bonded, DO-7: VRRM 90 V, IF(AV) 50 mA (Siemens/Leybold data); model fitted for a 0.2–0.3 V knee (≈0.29 V at 1 mA, ≈0.44 V at 10 mA) — no maker SPICE model published', net: D2 },
  DZ4735: { cat: 'dio', ar: 'دايود زينر 1N4735A ‏(6.2V/1W)', en: 'Zener 1N4735A (6.2 V, 1 W)', pins: ['A', 'K'], p: { IS: 1e-14, N: 1, RS: 2, BV: 6.2, IBV: 0.041, Imax: 0.146, P: 1 }, sym: 'Z', src: 'DS',
    ds: 'datasheet 1N4728A–1N4764A: VZ 6.2 V at IZT 41 mA, ZZT 2 Ω, IZM 146 mA, PD 1 W, VF ≤ 1.2 V at 200 mA; model parameters fitted to these figures', net: D2 },
  DSCH: { cat: 'dio', ar: 'دايود شوتكي', en: 'Schottky diode', pins: ['A', 'K'], p: { IS: 1e-5, N: 1.05, RS: 0.05, BV: 40, IBV: 1e-3, Imax: 1 }, sym: 'D', src: 'GEN', ds: 'VF ≈ 0.3–0.45 V, 40 V', net: D2 },
  DFR: { cat: 'dio', ar: 'دايود استرداد سريع FR107', en: 'Fast-recovery diode FR107', pins: ['A', 'K'], p: { ...D400x, BV: 1000, IBV: 5e-6, Imax: 1 }, sym: 'D', src: 'GEN', ds: 'trr 500 ns (recovery not modelled)', net: D2 },
  LED: { cat: 'dio', ar: 'LED أحمر', en: 'LED red', pins: ['A', 'K'], p: LEDP(1.9, '#ff3b30'), sym: 'LED', src: 'GEN', ds: 'VF ≈ 1.9 V @ 10 mA, IF max 20 mA', net: D2 },
  LEDG: { cat: 'dio', ar: 'LED أخضر', en: 'LED green', pins: ['A', 'K'], p: LEDP(2.1, '#30d158'), sym: 'LED', src: 'GEN', ds: 'VF ≈ 2.1 V', net: D2 },
  LEDY: { cat: 'dio', ar: 'LED أصفر', en: 'LED yellow', pins: ['A', 'K'], p: LEDP(2.0, '#ffd60a'), sym: 'LED', src: 'GEN', ds: 'VF ≈ 2.0 V', net: D2 },
  LEDB: { cat: 'dio', ar: 'LED أزرق', en: 'LED blue', pins: ['A', 'K'], p: LEDP(3.0, '#0a84ff'), sym: 'LED', src: 'GEN', ds: 'VF ≈ 3.0 V', net: D2 },
  IRLED: { cat: 'dio', ar: 'دايود أشعة تحت حمراء IR', en: 'Infrared LED', pins: ['A', 'K'], p: { ...LEDP(1.2, '#a24'), Imax: 0.1 }, sym: 'LED', src: 'GEN', ds: 'VF ≈ 1.2 V, 940 nm', net: D2 },
  PD: { cat: 'dio', ar: 'ثنائي ضوئي Photodiode', en: 'Photodiode', pins: ['A', 'K'], p: { IS: 1e-12, N: 1, RS: 10, BV: 30, IBV: 1e-6, lux: 500, S: 5e-8, Imax: 0.01 }, edit: ['lux'], sym: 'PD', src: 'GEN', ds: 'Iph ≈ 0.05 µA/lux',
    net: (c, n) => [{ id: c.id, type: 'D', n, p: c.p }, { id: c.id + '_ph', type: 'IS', n: [n[1], n[0]], p: { I: c.p.S * c.p.lux } }] },
  BR: { cat: 'dio', ar: 'قنطرة توحيد (مقوم جسر)', en: 'Bridge rectifier', pins: ['~', '+', '−', '~'], p: { ...D400x, BV: 1000, IBV: 5e-6, Imax: 1 }, sym: 'BR', src: 'GEN', ds: '4 × 1N4007-class diodes',
    net: (c, n) => [[n[0], n[1]], [n[3], n[1]], [n[2], n[0]], [n[2], n[3]]].map((pr, i) => ({ id: c.id + '_d' + i, type: 'D', n: pr, p: c.p })) },
  TVS: { cat: 'dio', ar: 'دايود حماية TVS ثنائي الاتجاه', en: 'Bidirectional TVS diode', pins: ['1', '2'], p: { IS: 1e-14, N: 1, RS: 0.5, BV: 6.8, IBV: 1e-3, Imax: 5 }, edit: ['BV'], sym: 'Z', src: 'GEN',
    net: (c, n, nn) => { const m = nn(); return [{ id: c.id, type: 'D', n: [m, n[0]], p: c.p }, { id: c.id + '_b', type: 'D', n: [m, n[1]], p: c.p }]; } },
  VREF: { cat: 'dio', ar: 'مرجع جهد 2.5V', en: 'Voltage reference 2.5 V', pins: ['+', '−'], p: { IS: 1e-14, N: 1, RS: 0.6, BV: 2.5, IBV: 1e-4, Imax: 0.02 }, sym: 'Z', src: 'GEN', ds: 'shunt reference, operate 0.1–20 mA (K = +)',
    net: (c, n) => [{ id: c.id, type: 'D', n: [n[1], n[0]], p: c.p }] },
  // ---- bipolar transistors ----
  BC547: { cat: 'trn', ar: 'ترانزستور BC547 (NPN)', en: 'BC547 (NPN)', pins: ['C', 'B', 'E'], p: { pol: 1, IS: 1e-14, BF: 290, BR: 5, Icmax: 0.1, Pmax: 0.5, Rth: 250 }, sym: 'NPN', src: 'GEN', ds: 'TO-92 C-B-E, IC 100 mA, VCEO 45 V', net: Q3 },
  BC557: { cat: 'trn', ar: 'ترانزستور BC557 (PNP)', en: 'BC557 (PNP)', pins: ['C', 'B', 'E'], p: { pol: -1, IS: 1e-14, BF: 290, BR: 5, Icmax: 0.1, Pmax: 0.5, Rth: 250 }, sym: 'PNP', src: 'GEN', ds: 'TO-92 C-B-E, IC 100 mA', net: Q3 },
  N2222: { cat: 'trn', ar: 'ترانزستور 2N2222 (NPN)', en: '2N2222 (NPN)', pins: ['E', 'B', 'C'], p: { pol: 1, IS: 1e-14, BF: 200, BR: 5, Icmax: 0.6, Pmax: 0.5, Rth: 200 }, sym: 'NPN', src: 'GEN', ds: 'E-B-C, IC 600 mA', net: Q3 },
  N3904: { cat: 'trn', ar: 'ترانزستور 2N3904 (NPN)', en: '2N3904 (NPN)', pins: ['E', 'B', 'C'], p: { pol: 1, IS: 1e-14, BF: 200, BR: 5, Icmax: 0.2, Pmax: 0.625, Rth: 200 }, sym: 'NPN', src: 'GEN', ds: 'TO-92 E-B-C, IC 200 mA', net: Q3 },
  N3906: { cat: 'trn', ar: 'ترانزستور 2N3906 (PNP)', en: '2N3906 (PNP)', pins: ['E', 'B', 'C'], p: { pol: -1, IS: 1e-14, BF: 200, BR: 5, Icmax: 0.2, Pmax: 0.625, Rth: 200 }, sym: 'PNP', src: 'GEN', ds: 'TO-92 E-B-C, IC 200 mA', net: Q3 },
  BC140: { cat: 'trn', ar: 'ترانزستور BC140 ‏(NPN، TO-39)', en: 'BC140 (NPN, TO-39)', pins: ['E', 'B', 'C'], p: { pol: 1, IS: 1.02e-13, BF: 130, BR: 4, VAF: 114, Icmax: 1, Pmax: 0.8, Rth: 190 }, sym: 'NPN', src: 'COM',
    ds: 'TO-39 E-B-C, VCEO 40 V, IC 1 A, 0.8 W free air; SPICE «BC140-10» (Motorola Small-Signal Databook Q4/94): IS=102f BF=130 BR=4 VAF=114 — the lab engine uses IS, BF, BR, VAF (Ebers-Moll + Early)', net: Q3 },
  TIP31: { cat: 'trn', ar: 'ترانزستور قدرة TIP31 (NPN)', en: 'TIP31 power (NPN)', pins: ['B', 'C', 'E'], p: { pol: 1, IS: 1e-12, BF: 50, BR: 3, Icmax: 3, Pmax: 40, Rth: 62.5 }, sym: 'NPN', src: 'GEN', ds: 'TO-220 B-C-E, IC 3 A, hFE ≥ 25', net: Q3 },
  TIP32: { cat: 'trn', ar: 'ترانزستور قدرة TIP32 (PNP)', en: 'TIP32 power (PNP)', pins: ['B', 'C', 'E'], p: { pol: -1, IS: 1e-12, BF: 50, BR: 3, Icmax: 3, Pmax: 40, Rth: 62.5 }, sym: 'PNP', src: 'GEN', ds: 'TO-220 B-C-E, IC 3 A', net: Q3 },
  TIP120: { cat: 'trn', ar: 'ترانزستور دارلنجتون TIP120', en: 'Darlington TIP120 (NPN)', pins: ['B', 'C', 'E'], p: { pol: 1, IS: 1e-13, BF: 40, BR: 3, Icmax: 5, Pmax: 65, Rth: 62.5 }, sym: 'NPN', src: 'GEN', ds: 'TO-220 B-C-E, hFE ≈ 1000, VCE(sat) ≈ 1 V',
    net: (c, n, nn) => { const m = nn(), [B, C, E] = n; return [{ id: c.id + '_q1', type: 'Q', n: [C, B, m], p: c.p }, { id: c.id, type: 'Q', n: [C, m, E], p: c.p }]; } },
  // ---- field-effect transistors ----
  IRFZ44N: { cat: 'fet', ar: 'موسفت N قناة IRFZ44N', en: 'N-MOSFET IRFZ44N', pins: ['G', 'D', 'S'], p: { pol: 1, Vth: 3, K: 8.2, lam: 0.01, body: true, Icmax: 49, Pmax: 94, Rth: 62 }, sym: 'NMOS', src: 'GEN', ds: 'TO-220 G-D-S, RDS(on) 17.5 mΩ @10 V, VGS(th) 2–4 V', net: M3 },
  N7000: { cat: 'fet', ar: 'موسفت N قناة 2N7000', en: 'N-MOSFET 2N7000', pins: ['S', 'G', 'D'], p: { pol: 1, Vth: 2.1, K: 0.025, lam: 0.01, body: true, Icmax: 0.2, Pmax: 0.4, Rth: 312 }, sym: 'NMOS', src: 'GEN', ds: 'TO-92 S-G-D, RDS(on) 5 Ω @10 V, VGS(th) 0.8–3 V', net: M3 },
  IRF9540: { cat: 'fet', ar: 'موسفت P قناة IRF9540', en: 'P-MOSFET IRF9540', pins: ['G', 'D', 'S'], p: { pol: -1, Vth: 3, K: 0.7, lam: 0.01, body: true, Icmax: 19, Pmax: 140, Rth: 62 }, sym: 'PMOS', src: 'GEN', ds: 'TO-220 G-D-S, RDS(on) 0.2 Ω', net: M3 },
  J5457: { cat: 'fet', ar: 'ترانزستور JFET قناة N 2N5457', en: 'N-JFET 2N5457', pins: ['D', 'S', 'G'], p: { pol: 1, Idss: 3e-3, Vp: -2, lam: 0.01, Icmax: 0.01 }, sym: 'JFET', src: 'GEN', ds: 'TO-92 D-S-G, IDSS 1–5 mA, VGS(off) −0.5…−6 V',
    net: (c, n) => [{ id: c.id, type: 'J', n: [n[0], n[2], n[1]], p: c.p }] },
  IGBT: { cat: 'fet', ar: 'ترانزستور IGBT (نموذج عام)', en: 'IGBT (generic)', pins: ['G', 'C', 'E'], p: { pol: 1, Vth: 5.5, K: 5, lam: 0.005, Icmax: 20 }, sym: 'IGBT', src: 'GEN', ds: 'TO-220 G-C-E, VCE(sat) ≈ 1.5–2 V',
    net: (c, n, nn) => { const m = nn(); return [{ id: c.id + '_j', type: 'D', n: [n[1], m], p: { ...D400x, BV: 0 } }, { id: c.id, type: 'M', n: [m, n[0], n[2]], p: c.p }]; } },
  // ---- integrated circuits ----
  LM741: { cat: 'ic', ar: 'مضخم عمليات LM741', en: 'Op-amp LM741', pins: ['IN+', 'IN−', 'OUT', 'V+', 'V−'], p: { dev: 'opamp', Ao: 2e5, GBW: 1e6, Rin: 2e6, Rout: 75, hrp: 1.5, hrn: 1.5, SR: 0.5e6, Rq: 1e4 }, sym: 'OA', src: 'GEN', ds: 'DIP-8: 2 IN−, 3 IN+, 4 V−, 6 OUT, 7 V+; GBW 1 MHz, SR 0.5 V/µs', net: null },
  LM358: { cat: 'ic', ar: 'مضخم عمليات LM358', en: 'Op-amp LM358', pins: ['IN+', 'IN−', 'OUT', 'V+', 'V−'], p: { dev: 'opamp', Ao: 1e5, GBW: 1e6, Rin: 1e8, Rout: 50, hrp: 1.5, hrn: 0.02, SR: 0.3e6, Rq: 3e4 }, sym: 'OA', src: 'GEN', ds: 'single supply, output swings to V−', net: null },
  TL081: { cat: 'ic', ar: 'مضخم عمليات TL081', en: 'Op-amp TL081 (JFET input)', pins: ['IN+', 'IN−', 'OUT', 'V+', 'V−'], p: { dev: 'opamp', Ao: 2e5, GBW: 3e6, Rin: 1e12, Rout: 50, hrp: 1.5, hrn: 1.5, SR: 13e6, Rq: 1.2e4 }, sym: 'OA', src: 'GEN', ds: 'GBW 3 MHz, SR 13 V/µs', net: null },
  LM393: { cat: 'ic', ar: 'مقارن جهد LM393', en: 'Comparator LM393', pins: ['IN+', 'IN−', 'OUT', 'VCC', 'GND'], p: { dev: 'comparator', Ron: 50, Rq: 12e3 }, sym: 'CMP', src: 'GEN', ds: 'open-collector output — needs a pull-up resistor', net: null },
  NE555: { cat: 'ic', ar: 'مؤقت 555', en: '555 timer', pins: ['GND', 'TRIG', 'OUT', 'RESET', 'CTRL', 'THR', 'DIS', 'VCC'], p: { dev: 'timer555', Rq: 3e3 }, sym: 'IC', src: 'GEN', ds: 'DIP-8 pin order 1–8; astable f = 1.44/((R1+2R2)C)', net: null },
  U7805: { cat: 'ic', ar: 'منظم جهد 7805', en: '7805 regulator', pins: ['IN', 'GND', 'OUT'], p: { dev: 'reg', Vref: 5, Vdo: 2, Ilim: 1.5, Iq: 5e-3, P: 15 }, sym: 'REG', src: 'GEN', ds: 'TO-220 IN-GND-OUT, dropout ≈ 2 V', net: null },
  U7812: { cat: 'ic', ar: 'منظم جهد 7812', en: '7812 regulator', pins: ['IN', 'GND', 'OUT'], p: { dev: 'reg', Vref: 12, Vdo: 2, Ilim: 1.5, Iq: 5e-3, P: 15 }, sym: 'REG', src: 'GEN', ds: 'TO-220 IN-GND-OUT', net: null },
  LM317: { cat: 'ic', ar: 'منظم جهد متغير LM317', en: 'LM317 adjustable regulator', pins: ['ADJ', 'OUT', 'IN'], p: { dev: 'reg', adj: true, Vref: 1.25, Vdo: 1.8, Ilim: 1.5, Iq: 50e-6, P: 15 }, sym: 'REG', src: 'GEN', ds: 'TO-220 ADJ-OUT-IN; Vout = 1.25(1+R2/R1)', net: null },
  LM35: { cat: 'sens', ar: 'حساس حرارة LM35', en: 'Temperature sensor LM35', pins: ['+VS', 'VOUT', 'GND'], p: { dev: 'lm35', T: 25 }, edit: ['T'], sym: 'IC', src: 'GEN', ds: '10 mV/°C, supply 4–30 V', net: null },
  XO: { cat: 'ic', ar: 'مذبذب بلوري (وحدة)', en: 'Crystal oscillator module', pins: ['VCC', 'OUT', 'GND'], p: { dev: 'xo', f: 1000 }, edit: ['f'], sym: 'IC', src: 'GEN', ds: 'CMOS square output', net: null },
  XTAL: { cat: 'ic', ar: 'بلورة كوارتز 4MHz', en: 'Quartz crystal 4 MHz', pins: ['1', '2'], p: { R1: 40, L1: 0.10553, C1: 15e-15, C0: 5e-12 }, sym: 'XT', src: 'GEN', ds: 'Butterworth–Van Dyke model',
    net: (c, n, nn) => { const a = nn(), b = nn(); return [{ id: c.id + '_r', type: 'R', n: [n[0], a], p: { R: c.p.R1 } }, { id: c.id, type: 'L', n: [a, b], p: { L: c.p.L1 } }, { id: c.id + '_c1', type: 'C', n: [b, n[1]], p: { C: c.p.C1 } }, { id: c.id + '_c0', type: 'C', n: [n[0], n[1]], p: { C: c.p.C0 } }]; } },
  // ---- logic (74HC CMOS, behavioural) ----
  G08: { cat: 'dig', ar: 'بوابة AND (74HC08)', en: 'AND gate (74HC08)', pins: ['A', 'B', 'Y', 'VCC', 'GND'], p: {}, sym: 'AND', src: 'GEN', ds: '2–6 V CMOS', net: DIGP('AND') },
  G32: { cat: 'dig', ar: 'بوابة OR (74HC32)', en: 'OR gate (74HC32)', pins: ['A', 'B', 'Y', 'VCC', 'GND'], p: {}, sym: 'OR', src: 'GEN', net: DIGP('OR') },
  G04: { cat: 'dig', ar: 'بوابة NOT (74HC04)', en: 'NOT gate (74HC04)', pins: ['A', 'Y', 'VCC', 'GND'], p: {}, sym: 'NOT', src: 'GEN', net: DIGP('NOT') },
  G00: { cat: 'dig', ar: 'بوابة NAND (74HC00)', en: 'NAND gate (74HC00)', pins: ['A', 'B', 'Y', 'VCC', 'GND'], p: {}, sym: 'NAND', src: 'GEN', net: DIGP('NAND') },
  G02: { cat: 'dig', ar: 'بوابة NOR (74HC02)', en: 'NOR gate (74HC02)', pins: ['A', 'B', 'Y', 'VCC', 'GND'], p: {}, sym: 'NOR', src: 'GEN', net: DIGP('NOR') },
  G86: { cat: 'dig', ar: 'بوابة XOR (74HC86)', en: 'XOR gate (74HC86)', pins: ['A', 'B', 'Y', 'VCC', 'GND'], p: {}, sym: 'XOR', src: 'GEN', net: DIGP('XOR') },
  G266: { cat: 'dig', ar: 'بوابة XNOR', en: 'XNOR gate', pins: ['A', 'B', 'Y', 'VCC', 'GND'], p: {}, sym: 'XNOR', src: 'GEN', net: DIGP('XNOR') },
  DFF: { cat: 'dig', ar: 'قلاب D (74HC74)', en: 'D flip-flop (74HC74)', pins: ['D', 'CLK', 'Q', 'Q̅', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', ds: 'rising-edge', net: DIGP('DFF') },
  JKFF: { cat: 'dig', ar: 'قلاب JK', en: 'JK flip-flop', pins: ['J', 'K', 'CLK', 'Q', 'Q̅', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', ds: 'rising-edge, behavioural', net: DIGP('JKFF') },
  CNT4: { cat: 'dig', ar: 'عداد ثنائي 4 بت (74HC161)', en: '4-bit counter (74HC161)', pins: ['CLK', 'CLR̅', 'Q0', 'Q1', 'Q2', 'Q3', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', ds: 'rising-edge, active-low clear', net: DIGP('CNT4') },
  ENC83: { cat: 'dig', ar: 'مرمّز أولوية 8→3', en: '8-to-3 priority encoder', pins: ['I0', 'I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'A0', 'A1', 'A2', 'GS', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', ds: 'active-high, behavioural: highest active input → A2A1A0, GS = any input active', net: DIGP('ENC83') },
  MUX4: { cat: 'dig', ar: 'مازج 4×1 (74HC153)', en: '4:1 multiplexer (74HC153)', pins: ['I0', 'I1', 'I2', 'I3', 'S0', 'S1', 'Y', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', net: DIGP('MUX4') },
  DEC24: { cat: 'dig', ar: 'مفكك 2×4 (74HC139)', en: '2-to-4 decoder (74HC139)', pins: ['A0', 'A1', 'E̅', 'Y0̅', 'Y1̅', 'Y2̅', 'Y3̅', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', ds: 'active-low outputs', net: DIGP('DEC24') },
  SR4: { cat: 'dig', ar: 'سجل إزاحة 4 بت (74HC164)', en: '4-bit shift register (74HC164)', pins: ['DS', 'CLK', 'CLR̅', 'Q0', 'Q1', 'Q2', 'Q3', 'VCC', 'GND'], p: {}, sym: 'IC', src: 'GEN', net: DIGP('SR4') },
  // ---- switching / protection ----
  SW: { cat: 'sw', ar: 'مفتاح تشغيل/فصل', en: 'Switch (SPST)', pins: ['1', '2'], p: { closed: false }, sym: 'SW', src: 'GEN', net: (c, n) => [{ id: c.id, type: 'SW', n, p: { closed: !!c.p.closed } }] },
  SPDT: { cat: 'sw', ar: 'مفتاح تحويل SPDT', en: 'Change-over switch (SPDT)', pins: ['COM', 'A', 'B'], p: { closed: false }, sym: 'SPDT', src: 'GEN',
    net: (c, n) => [{ id: c.id, type: 'SW', n: [n[0], n[1]], p: { closed: !c.p.closed } }, { id: c.id + '_b', type: 'SW', n: [n[0], n[2]], p: { closed: !!c.p.closed } }] },
  PB: { cat: 'sw', ar: 'زر ضغط لحظي', en: 'Push button (momentary)', pins: ['1', '2'], p: { closed: false }, sym: 'PB', src: 'GEN', ds: 'closed while held', net: (c, n) => [{ id: c.id, type: 'SW', n, p: { closed: !!c.p.closed } }] },
  SCR: { cat: 'dio', ar: 'ثايرستور SCR (C106D)', en: 'Thyristor SCR (C106D)', pins: ['A', 'K', 'G'], p: { dev: 'thy', bi: false, Igt: 2e-4, Vgt: 0.8, Rg: 100, Ih: 3e-3, Vt: 1.0, Ron: 0.15 }, sym: 'IC', src: 'GEN', ds: 'IGT 200 µA, VGT 0.8 V, IH 3 mA, 400 V 4 A — behavioural: fires on gate current, holds above IH', net: null },
  TRIAC: { cat: 'dio', ar: 'ترياك TRIAC (BT136)', en: 'TRIAC (BT136)', pins: ['MT2', 'MT1', 'G'], p: { dev: 'thy', bi: true, Igt: 5e-3, Vgt: 0.8, Rg: 50, Ih: 5e-3, Vt: 1.2, Ron: 0.1 }, sym: 'IC', src: 'GEN', ds: 'IGT ≈ 5 mA (either gate polarity), IH ≈ 5 mA, 600 V 4 A — behavioural, both directions', net: null },
  RELAY: { cat: 'sw', ar: 'مرحل (ريليه) 12V', en: 'Relay 12 V', pins: ['C1', 'C2', 'COM', 'NO', 'NC'], p: { dev: 'relay', Rcoil: 400, L: 0.1, Ipull: 0.0225, Idrop: 0.006 }, sym: 'IC', src: 'GEN', ds: 'coil 400 Ω, pull-in 75 %', net: null },
  FUSE: { cat: 'sw', ar: 'فيوز', en: 'Fuse', pins: ['1', '2'], p: { In: 1, blown: false }, edit: ['In'], sym: 'FUSE', src: 'GEN', ds: 'blows at > 2·In (rms) or > 10·In peak', net: (c, n) => [{ id: c.id, type: 'R', n, p: { R: c.p.blown ? 1e9 : 0.05 } }] },
  CB: { cat: 'sw', ar: 'قاطع دائرة', en: 'Circuit breaker', pins: ['1', '2'], p: { In: 2, blown: false }, edit: ['In'], sym: 'CB', src: 'GEN', ds: 'trips at > 1.3·In (rms) or > 5·In peak; resettable', net: (c, n) => [{ id: c.id, type: 'R', n, p: { R: c.p.blown ? 1e9 : 0.02 } }] },
  JMP: { cat: 'sw', ar: 'قطعة توصيل (جسر بين نقطتين)', en: 'Bridging plug (jumper)', pins: ['1', '2'], p: {}, sym: 'J', src: 'GEN', net: [] },
  TB3: { cat: 'sw', ar: 'كتلة أطراف (3 مخارج)', en: 'Terminal block (3-way)', pins: ['1', '2', '3'], p: {}, sym: 'J', src: 'GEN', net: [] },
  CON2: { cat: 'sw', ar: 'موصّل ثنائي', en: 'Connector (2-pin)', pins: ['1', '2'], p: {}, sym: 'J', src: 'GEN', net: [] },
  // ---- sensors / opto ----
  PT: { cat: 'sens', ar: 'ترانزستور ضوئي', en: 'Phototransistor', pins: ['C', 'E'], p: { pol: 1, IS: 1e-14, BF: 500, BR: 5, lux: 500, S: 2e-8, Icmax: 0.05 }, edit: ['lux'], sym: 'PT', src: 'GEN', ds: 'IC ≈ β·0.02 µA/lux',
    net: (c, n, nn) => { const b = nn(); return [{ id: c.id, type: 'Q', n: [n[0], b, n[1]], p: c.p }, { id: c.id + '_ph', type: 'IS', n: [n[0], b], p: { I: c.p.S * c.p.lux } }]; } },
  OPTO: { cat: 'sens', ar: 'رابط ضوئي PC817', en: 'Optocoupler PC817', pins: ['A', 'K', 'C', 'E'], p: { CTR: 1, Imax: 0.05 }, sym: 'OPTO', src: 'GEN', ds: 'CTR 50–600 % (100 % used), isolation 5 kV',
    net: (c, n, nn) => { const b = nn(); return [{ id: c.id + '_led', type: 'D', n: [n[0], n[1]], p: LEDP(1.2, '#a24') }, { id: c.id, type: 'Q', n: [n[2], b, n[3]], p: { pol: 1, IS: 1e-14, BF: 200, BR: 5 } }, { id: c.id + '_ph', type: 'IS', n: [0, b], p: { ref: c.id + '_led', gain: c.p.CTR / 200 } }]; } },
  // ---- electromechanical / loads ----
  MOTOR: { cat: 'misc', ar: 'محرك تيار مستمر 12V', en: 'DC motor 12 V', pins: ['+', '−'], p: { dev: 'motor', Ra: 2, La: 1e-3, Ke: 0.02, Kt: 0.02, J: 1e-5, b: 1e-5 }, sym: 'MOT', src: 'GEN', ds: 'Ra 2 Ω, Ke = Kt = 0.02', net: null },
  LAMP: { cat: 'misc', ar: 'مصباح 12V 0.1A', en: 'Lamp 12 V 0.1 A', pins: ['1', '2'], p: { dev: 'lamp', Rc: 12, Rh: 120, Prated: 1.2, tau: 0.05 }, sym: 'LAMP', src: 'GEN', ds: 'cold R ≈ R_hot/10', net: null }
};
// device-backed parts share one generic net builder
for (const k of Object.keys(PARTS)) if (PARTS[k].net === null) {
  const d = PARTS[k];
  if (d.cat === 'ind') d.net = (c, n, nn) => { const L = c.p.L != null ? c.p.L : c.p.Lmax * Math.max(c.p.pos, 0.01); if (c.p.Rdc > 0) { const m = nn(); return [{ id: c.id, type: 'L', n: [n[0], m], p: { L } }, { id: c.id + '_r', type: 'R', n: [m, n[1]], p: { R: c.p.Rdc } }]; } return [{ id: c.id, type: 'L', n, p: { L } }]; };
  else d.net = (c, n) => [{ id: c.id, type: 'DEV', n, p: c.p }];
}
const UNION_PARTS = { JMP: 1, TB3: 1, CON2: 1 };
const CATS = { res: { ar: 'المقاومات', en: 'Resistors' }, cap: { ar: 'المكثفات', en: 'Capacitors' }, ind: { ar: 'الملفات والمحولات', en: 'Inductors & transformers' }, dio: { ar: 'الدايودات', en: 'Diodes' }, trn: { ar: 'الترانزستورات ثنائية القطبية', en: 'Bipolar transistors' }, fet: { ar: 'ترانزستورات تأثير المجال', en: 'Field-effect transistors' }, ic: { ar: 'الدوائر المتكاملة', en: 'Integrated circuits' }, dig: { ar: 'البوابات والدوائر الرقمية', en: 'Logic & digital ICs' }, sw: { ar: 'المفاتيح والحماية والتوصيل', en: 'Switching, protection, connectors' }, sens: { ar: 'الحساسات والإلكترونيات الضوئية', en: 'Sensors & opto' }, misc: { ar: 'الأحمال الكهروميكانيكية', en: 'Electromechanical loads' } };
const PNAME = { R: 'R (Ω)', P: 'P (W)', pos: 'Position 0…1', C: 'C (F)', Vmax: 'Vmax (V)', L: 'L (H)', Rdc: 'Rdc (Ω)', BV: 'Vz (V)', R1: 'R1 (Ω)', R2: 'R2 (Ω)', Rmax: 'Rmax (Ω)', T: 'T (°C)', lux: 'lux', Cmax: 'Cmax (F)', Lmax: 'Lmax (H)', ratio: 'Np:Ns', In: 'In (A)', f: 'f (Hz)' };

// SI parsing / formatting
function parseSI(s) {
  if (typeof s === 'number') return s;
  s = String(s).trim().replace(/[ΩFHVAW]/g, '').replace(',', '.');
  const m = s.match(/^([-+]?[0-9]*\.?[0-9]+(?:e[-+]?\d+)?)\s*([pnuµmkKM]?)$/);
  if (!m) return NaN;
  const mul = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, '': 1 }[m[2]];
  return parseFloat(m[1]) * mul;
}
function fmtSI(v, unit = '', dig = 3) {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v);
  const pre = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
  if (a === 0) return '0 ' + unit;
  for (const [f, p] of pre) if (a >= f * 0.9995) return +(v / f).toPrecision(dig) + ' ' + p + unit;
  return v.toExponential(2) + ' ' + unit;
}
// 4-band resistor colour code (E-series value, 5% gold)
const BANDS = ['#000', '#7b3f00', '#d00', '#f80', '#ff0', '#0a0', '#00c', '#80c', '#888', '#fff'];
const BAND_NAMES = { ar: ['أسود', 'بني', 'أحمر', 'برتقالي', 'أصفر', 'أخضر', 'أزرق', 'بنفسجي', 'رمادي', 'أبيض'], en: ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'] };
function bandDigits(R) {
  if (!(R >= 1)) return null;
  const e = Math.floor(Math.log10(R)) - 1, d = Math.round(R / Math.pow(10, e));
  const dd = d >= 100 ? [1, 0, e + 1] : [Math.floor(d / 10), d % 10, e];
  return dd[2] < 0 || dd[2] > 9 ? null : dd;
}
function colorBands(R) { const d = bandDigits(R); return d ? [BANDS[d[0]], BANDS[d[1]], BANDS[d[2]], '#c9a227'] : null; }
