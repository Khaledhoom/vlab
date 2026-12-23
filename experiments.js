// ===== Experiments library: each experiment builds itself on the board the trainee picks (Boards 1–4), states its theory and is checked against the simulator =====
// An experiment lists its parts as [id, type, params, nets-per-pin]. expLayout() places them on the breadboard: every
// named net gets a 5-hole column, rails carry VCC / GND / V2 / VEE, DIP ICs straddle the centre channel, and jumpers join
// a net that spans several columns. Expected values are functions of the parts' actual parameters, so a trainee who edits
// a value after loading still gets the right theory to compare with.
// An expectation marked scope: true is read on the oscilloscope, calc: true is calculated from other readings: no meter shows it.
const RS_FG = 50;                                    // bench generator output resistance (bench.js)
const EXP_RAIL = { VCC: '1TP', GND: '1TN', V2: '1BP', VEE: '1BN' };
const EXP_CAT = { d5: { ar: 'المنطق الرقمي — Board 5', en: 'Digital logic — Board 5' }, dc: { ar: 'التيار المستمر', en: 'DC circuits' }, ac: { ar: 'التيار المتردد', en: 'AC circuits' }, semi: { ar: 'أشباه الموصلات', en: 'Semiconductors' },
  ic: { ar: 'الدوائر المتكاملة والرقمية', en: 'ICs and digital' }, app: { ar: 'التطبيقات', en: 'Applications' }, course: { ar: 'تجارب المقرر', en: 'Course experiments' } };
const EXP_LVL = { 1: { ar: 'مبتدئ', en: 'Beginner' }, 2: { ar: 'متوسط', en: 'Intermediate' }, 3: { ar: 'متقدم', en: 'Advanced' } };
const fq = (f, C) => 1 / (2 * Math.PI * f * C), fl = (f, L) => 2 * Math.PI * f * L;
const VT_DIODE = 0.75;                               // forward drop of a 1N400x at ~15 mA, for rectifier estimates

function expLayout(E, start = 8) {                    // start: first breadboard column used by the circuit
  const comps = [], wires = [], nodes = {}, railUsed = new Set();
  let col = start, wn = 0;
  const wire = (a, b, color) => wires.push({ id: 'w' + (++wn), color, a, b, type: /^[pb]/.test(a) || /^[pb]/.test(b) ? 'banana' : 'jumper' });
  const colour = net => ({ VCC: '#d32f2f', V2: '#f07c00', VEE: '#1d5fd1', GND: '#1b1b1b' }[net] || '#2e7d32');
  const column = (c, top) => ({ free: [...(top ? 'abcd' : 'ghij')].map(r => `1-${r}${c}`), spare: `1-${top ? 'e' : 'f'}${c}` });
  const colOf = hole => +(/^1-[a-j](\d+)$/.exec(hole) || [0, 1])[1];
  function railTake(net, c) {                        // the free rail hole nearest to column c, so leads stay short
    let best = 0, d = Infinity;
    for (let k = 0; k < 50; k++) { const id = `${EXP_RAIL[net]}${k + 1}`, dx = Math.abs((2 + k + Math.floor(k / 5)) - (c - 1)); if (!railUsed.has(id) && dx < d) { d = dx; best = id; } }
    railUsed.add(best); return best;
  }
  function take(net, near = 1, probe = false) {      // probe: the column's last free hole, so its flag does not hide the parts
    if (EXP_RAIL[net]) return railTake(net, near);
    let n = nodes[net];
    if (!n) { n = nodes[net] = column(col, true); col += 5; }
    if (!n.free.length) {                           // column full: continue on a new column joined by a jumper
      const m = column(col, true); col += 5; wire(n.spare, m.spare, colour(net)); nodes[net] = n = m; n.spare = n.free.pop();
    }
    if (probe && n.spare) { const h = n.spare; n.spare = null; return h; }   // probes come last: the 5th hole is free by then
    return probe ? n.free.pop() : n.free.shift();
  }
  const pinNode = (net, node, hole) => {             // an IC pin sits on its own half-column: join it to the net
    const h = node.free.shift();
    if (EXP_RAIL[net]) wire(h, take(net, colOf(h)), colour(net));
    else if (!nodes[net]) { node.free.unshift(h); nodes[net] = node; }
    else wire(h, take(net), colour(net));
    return hole;
  };
  const used = new Set(E.parts.flatMap(p => p[3]));
  for (const [id, type, p, nets] of E.parts.filter(x => PARTS[x[1]].cat === 'ic' || PARTS[x[1]].cat === 'dig')) {
    const n = nets.length, half = Math.ceil(n / 2), cb = col; col += half + 5;
    const pins = nets.map((net, i) => {
      const c = i < half ? cb + i : cb + (n - 1 - i), top = i >= half, hole = `1-${top ? 'e' : 'f'}${c}`, node = column(c, top);
      node.spare = node.free.pop();                  // the pin itself sits on the 5th hole; keep one free hole for a join
      return pinNode(net, node, hole);
    });
    comps.push({ id, type, pins, p: { ...JSON.parse(JSON.stringify(PARTS[type].p)), ...p } });
  }
  const railCols = {};                               // a supply rail reaches the parts through its own column and one jumper,
  function partHole(net) {                           // so every part lies flat across the board, where it can be seen
    if (!EXP_RAIL[net]) return take(net);
    let n = railCols[net];
    if (!n || !n.free.length) { n = railCols[net] = column(col, true); col += 5; wire(n.spare, railTake(net, colOf(n.spare)), colour(net)); }
    return n.free.shift();
  }
  for (const [id, type, p, nets] of E.parts.filter(x => PARTS[x[1]].cat !== 'ic' && PARTS[x[1]].cat !== 'dig'))
    comps.push({ id, type, pins: nets.map(partHole), p: { ...JSON.parse(JSON.stringify(PARTS[type].p)), ...p } });
  const b = defaultBench(), inst = defaultInst();
  if (used.has('GND') || E.ps || E.fg || E.ac) wire('pGNDP', take('GND', 1), colour('GND'));
  if (E.ps) { Object.assign(b.ps[0], { on: true, v: E.ps[0], i: E.ps[1] }); wire('bP1p', 'pV1', '#d32f2f'); wire('bP1m', 'pGNDP', '#1b1b1b'); wire('pV1', take('VCC'), '#d32f2f'); }
  if (E.ps2) {                                       // second channel: a positive V2 rail, or a negative VEE rail
    Object.assign(b.ps[1], { on: true, v: E.ps2[0], i: E.ps2[1] });
    if (used.has('VEE')) { wire('bP2p', 'pGNDP', '#1b1b1b'); wire('bP2m', 'pV3', '#1d5fd1'); wire('pV3', take('VEE'), '#1d5fd1'); }
    else { wire('bP2p', 'pV2', '#f07c00'); wire('bP2m', 'pGNDP', '#1b1b1b'); wire('pV2', take('V2'), '#f07c00'); }
  }
  if (E.fg) { Object.assign(b.fg, { on: true, duty: 0.5, offs: 0, att: false, ...E.fg }); wire('bFGo', take('FG'), '#f2c200'); wire('bFGc', take('GND'), '#1b1b1b'); }
  if (E.ac) { Object.assign(b.ac, { on: true, ...E.ac }); wire('bACa', take('ACa'), '#8e24aa'); wire('bACb', take(used.has('ACb') ? 'ACb' : 'GND'), '#8e24aa'); }
  const mid = colOf(comps.flatMap(c => c.pins).find(h => /^1-[a-j]\d+$/.test(h)) || `1-a${start}`);   // probes on rails go next to the circuit
  for (const [M, [dial, jack, red, black, model]] of Object.entries(E.meters || {})) Object.assign(inst[M], { dial, jack, red: take(red, mid, true), black: take(black, mid, true) }, model ? { model } : {});
  if (E.scope) {
    const sc = inst.SC; sc.tdiv = E.scope.tdiv;
    E.scope.ch.forEach((c, i) => Object.assign(sc.ch[i], { tip: take(c[0], mid, true), clip: take('GND', mid, true), vdiv: c[1], probe: 1, on: true }));
    sc.trig.src = 0;
  }
  return { comps, wires, bench: b, inst, end: col };
}
function expLayoutCentred(E) {                        // the same layout, moved to the middle of Board 4's 64 columns
  const span = expLayout(E).end - 8;
  return expLayout(E, Math.max(8, Math.floor((64 - span) / 2)));
}

// operating point of a series source–resistor–diode loop from the Shockley equation with series resistance (theory for the diode experiments)
function diodeOP(Vs, R, d) {
  const vt = 0.025852 * (d.N || 1), is = d.IS, rs = d.RS || 0; let lo = 0, hi = Vs;
  for (let k = 0; k < 200; k++) { const v = (lo + hi) / 2, i = is * (Math.exp(v / vt) - 1), f = Vs - i * (R + rs) - v; f > 0 ? lo = v : hi = v; }
  const vj = (lo + hi) / 2, i = is * (Math.exp(vj / vt) - 1); return { v: vj + i * rs, i };
}

// ---------- theory helpers for the course experiments (independent closed-form / bisection solutions of the same circuit) ----------
const C_VT = 0.025852;
const cAm = () => ammeterR('mA');                   // series resistance of a mA/µA meter in the circuit (draw.js)
const cObs = (k, f) => { const o = S.last && S.last.obs && S.last.obs[k]; return o ? (f ? o[f] : o) : null; };
function cDio(p, Vs, d, Rser) {                      // pot P1 (Thevenin of its wiper) → Rser → forward diode
  const x = p.P1.pos, Vth = Vs * x, Rth = p.P1.R * x * (1 - x); return diodeOP(Vth, Rth + Rser, d);
}
function cRevI(vr, d) { const nvt = (d.N || 1) * C_VT; return d.IS * (1 - Math.exp(-vr / nvt)) + (d.BV ? (d.IBV || 1e-3) * Math.exp(Math.min((vr - d.BV) / nvt, 700)) : 0); }
function cBranch(V, d, Rx) {                         // reverse diode with series Rx (+ its RS): current for a branch voltage V
  const rs = (d.RS || 0) + Rx; let lo = 0, hi = Math.max(V, 0);
  for (let k = 0; k < 200; k++) { const vr = (lo + hi) / 2; (vr + cRevI(vr, d) * rs > V) ? hi = vr : lo = vr; }
  return cRevI((lo + hi) / 2, d);
}
function cRev(Vs, R, d) {                            // source → R → reverse diode: returns { i, v } (R includes the µA meter)
  let lo = 0, hi = Vs; for (let k = 0; k < 200; k++) { const V = (lo + hi) / 2; (Vs - V) / R > cBranch(V, d, 0) ? lo = V : hi = V; }
  const V = (lo + hi) / 2; return { i: (Vs - V) / R, v: V };
}
function cReg(Vth, Rth, R, z, RL, ilMeter) {        // Zener regulator: Vth/Rth source → R → node N; Zener branch through a mA meter; load RL (+ a mA meter if ilMeter)
  const Rl = RL + (ilMeter ? cAm() : 0); let lo = 0, hi = Vth;
  for (let k = 0; k < 200; k++) { const V = (lo + hi) / 2; (Vth - V) / (Rth + R) > cBranch(V, z, cAm()) + V / Rl ? lo = V : hi = V; }
  const V = (lo + hi) / 2, Is = (Vth - V) / (Rth + R), IL = V / Rl; return { V, Is, IL, Iz: Is - IL, VL: IL * RL };
}
function cVp(p, c, nD) {                             // rectifier output peak: secondary peak − diode drop(s) at the peak charging current
  const vp = Math.SQRT2 * c.Vac / p.T1.ratio, ipk = 6 * vp / p.RL.R;   // capacitor-input: peak current ≈ several × the load current
  const d = p.D1, vf = diodeOP(vp, vp / ipk, d).v; return vp - nD * vf;
}
function cBjt(p, c, exp) {                           // Exp 8/9: base from pot P1 via 33 k and the µA meter; collector from pot P2 via 100 Ω (and the mA meter in Exp 9)
  const q = p.Q1, V = c.V, x1 = p.P1.pos, x2 = p.P2.pos, Vth1 = V * x1, Rth1 = p.P1.R * x1 * (1 - x1) + p.RB.R + cAm(), Vth2 = V * x2, Rc = p.P2.R * x2 * (1 - x2) + p.RC.R + (exp === 2 ? cAm() : 0);
  let lo = 0, hi = Vth1; for (let k = 0; k < 200; k++) { const vbe = (lo + hi) / 2; (Vth1 - vbe) / Rth1 > q.IS / q.BF * (Math.exp(vbe / C_VT) - 1) ? lo = vbe : hi = vbe; }
  const VBE = (lo + hi) / 2, If = q.IS * (Math.exp(VBE / C_VT) - 1), IB = If / q.BF, A = q.VAF || Infinity;
  const IC = If * (1 + (Vth2 - VBE) / A) / (1 + If * Rc / A), VCE = Vth2 - IC * Rc; return { VBE, IB, IC, VCE };
}
function cAmp(p, c, kind) {                          // Exp 10/11 bias (Ebers-Moll + Early, solved jointly) and small-signal gain (scope probe 1X = 1 MΩ on the output)
  const q = p.Q1, V = c.V, Vth = V * p.R2.R / (p.R1.R + p.R2.R), Rth = p.R1.R * p.R2.R / (p.R1.R + p.R2.R), RE = p.RE.R, A = q.VAF || Infinity;
  let VC = V / 2, VBE = 0.6, If = 0, IC = 0;
  for (let it = 0; it < 60; it++) {
    let lo = 0, hi = Vth;
    for (let k = 0; k < 200; k++) {                  // base loop: Vth − IB·Rth − VBE − (IB + IC)·RE = 0 with IC = If·(1 − vbc/VAF)
      const vbe = (lo + hi) / 2, f = q.IS * (Math.exp(vbe / C_VT) - 1), IB = f / q.BF, VB = Vth - IB * Rth, ic = f * (1 - (VB - VC) / A);
      (Vth - IB * Rth - vbe - (IB + ic) * RE > 0) ? lo = vbe : hi = vbe;
    }
    VBE = (lo + hi) / 2; If = q.IS * (Math.exp(VBE / C_VT) - 1); const VB = Vth - If / q.BF * Rth; IC = If * (1 - (VB - VC) / A); VC = V - IC * p.RC.R;
  }
  const gm = IC / C_VT, ro = (A + (VC - (Vth - If / q.BF * Rth) + VBE)) / IC, Rl = 1 / (1 / p.RC.R + 1 / ro + 1 / 1e6), vs = c.Vs;    // c.Vs = generator EMF rms
  if (kind === 'CE') { const rpi = q.BF * C_VT / If, rin = 1 / (1 / p.R1.R + 1 / p.R2.R + 1 / rpi); return { VC, IC, vout: gm * Rl * vs * rin / (rin + RS_FG) }; }
  const re = 1 / (gm + If / q.BF / C_VT), rin = 1 / (1 / re + 1 / RE); return { VC, IC, vout: gm * Rl * vs * rin / (rin + RS_FG) };
}

// ---------- the library ----------
const T2 = (ar, en) => ({ ar, en });
const EXP_LIB = [
  // ===================== تجارب المقرر — Course experiments (exact circuits and values of the trainees' lab manual, pages p01–p15) =====================
  // Values printed in the manual are used as printed. Values the manual does not print are marked «قيمة مقترحة — غير مذكورة في المقرر» and are editable.
  { id: 'c01f', cat: 'course', lvl: 1, t: T2('تجربة 1 (أ): خواص ثنائي السليكون 1N4007 — الانحياز الأمامي', 'Exp 1 (a): Si diode 1N4007 — forward bias'),
    goal: T2('رسم منحنى If–Vf لثنائي السليكون: مصدر 2V على مقسم جهد (مقاومة متغيرة 1k أو 4.7k أو 10k)، ثم 220Ω وأميتر mA والثنائي، والفولتميتر يقرأ Vf.', 'Plot If–Vf of the silicon diode: 2 V across a potentiometer (1k, 4.7k or 10k), then 220 Ω, a mA meter and the diode; the voltmeter reads Vf.'),
    ps: [2, 0.5], parts: [['P1', 'POT', { R: 1000, pos: 0.8 }, ['GND', 'S', 'VCC']], ['R1', 'R', { R: 220 }, ['S', 'N']], ['D1', 'D4007', {}, ['DA', 'GND']]],
    meters: { M1: ['VDC', 'V', 'N', 'GND'], M3: ['MA', 'mA', 'N', 'DA'] },
    steps: T2(['اضبط مصدر الجهد المستمر على 2V.', 'المقاومة المتغيرة بين +2V (الطرف E) والأرضي (A)، والطرف المتحرك S إلى 220Ω.', 'من 220Ω إلى الأميتر mA (M3) ثم أنود 1N4007، والكاثود إلى 0V.', 'الفولتميتر (M1) من نقطة اتصال 220Ω والأميتر إلى 0V يقرأ Vf.', 'حرّك المقاومة المتغيرة لتأخذ قيم Vf في الجدول (1) وسجّل If لكل قيمة.'],
      ['Set the DC supply to 2 V.', 'Pot between +2 V (end E) and ground (A); its wiper S to the 220 Ω.', 'From the 220 Ω to the mA meter (M3), then the 1N4007 anode; cathode to 0 V.', 'Voltmeter (M1) from the 220 Ω/ammeter junction to 0 V reads Vf.', 'Turn the pot to each Vf of table (1) and record If.']),
    measure: T2('M1 = Vf، M3 = If (mA). مقاومة الأميتر الداخلية مأخوذة في الحساب.', 'M1 = Vf, M3 = If (mA). The ammeter’s internal resistance is included in the theory.'), laws: ['Vth = 2·x , Rth = R·x(1−x)', 'If = IS·(e^(Vd/(N·VT)) − 1)', 'Vth = If·(Rth + 220 + R_A) + Vd'],
    expect: [{ l: T2('جهد الثنائي Vd', 'Diode voltage Vd'), u: 'V', el: 'D1', f: 'Vmean', v: p => cDio(p, 2, p.D1, 220 + cAm()).v, tol: 0.02 }, { l: T2('تيار الثنائي If', 'Diode current If'), u: 'A', el: 'D1', f: 'Imean', v: p => cDio(p, 2, p.D1, 220 + cAm()).i, tol: 0.03 }],
    mistakes: T2(['توصيل الفولتميتر بعد الأميتر أو وضع الأميتر على التوازي.', 'نسيان أن الطرف المتحرك S هو الخرج.'], ['Placing the ammeter in parallel.', 'Forgetting that the wiper S is the output.']),
    qs: [{ q: T2('لماذا يبقى Vf قرب 0.6–0.7V رغم زيادة التيار؟', 'Why does Vf stay near 0.6–0.7 V as the current grows?'), a: T2('لأن التيار يتغير أُسّيًا مع الجهد.', 'Because the current varies exponentially with the voltage.') }] },
  { id: 'c01r', cat: 'course', lvl: 1, t: T2('تجربة 1 (ب): خواص ثنائي السليكون 1N4007 — الانحياز العكسي', 'Exp 1 (b): Si diode 1N4007 — reverse bias'),
    goal: T2('قياس تيار التسرب العكسي Ir لثنائي السليكون: مصدر 0–30V، مقاومة 330Ω، أميتر µA، الثنائي معكوس.', 'Measure the reverse leakage Ir of the Si diode: 0–30 V supply, 330 Ω, µA meter, diode reversed.'),
    ps: [20, 0.5], parts: [['R1', 'R', { R: 330 }, ['VCC', 'N']], ['D1', 'D4007', {}, ['GND', 'DK']]],
    meters: { M1: ['VDC', 'V', 'N', 'GND'], M3: ['UA', 'mA', 'N', 'DK'] },
    steps: T2(['المصدر 0–30V (ابدأ من 0 ثم 20V).', '330Ω من + إلى نقطة N، ثم أميتر µA (M3) إلى كاثود الثنائي، والأنود إلى 0V.', 'الفولتميتر (M1) من N إلى 0V يقرأ Vr.', 'غيّر الجهد حسب الجدول (2) وسجّل Ir.'], ['0–30 V supply (start at 0, then 20 V).', '330 Ω from + to N, then the µA meter (M3) to the diode cathode; anode to 0 V.', 'Voltmeter (M1) from N to 0 V reads Vr.', 'Step the voltage per table (2) and record Ir.']),
    measure: T2('M1 = Vr، M3 = Ir (µA): تيار السليكون العكسي نانو أمبير فيظهر 0.0 µA على جهاز دقته 0.1 µA.', 'M1 = Vr, M3 = Ir (µA): silicon leakage is nano-amps, so a 0.1 µA meter shows 0.0.'), laws: ['Ir ≈ IS (أقل من مدى µA)', 'Vr ≈ Vs'],
    expect: [{ l: T2('الجهد العكسي Vr', 'Reverse voltage Vr'), u: 'V', el: 'D1', f: s => -s.Vmean, v: (p, c) => cRev(c.V, 330 + cAm(), p.D1).v, tol: 0.01 }, { l: T2('التيار العكسي Ir', 'Reverse current Ir'), u: 'A', el: 'D1', f: s => -s.Imean, v: (p, c) => cRev(c.V, 330 + cAm(), p.D1).i, tol: 0.05 }],
    mistakes: T2(['تركيب الثنائي أماميًا فيمر تيار كبير يتلف أميتر µA.'], ['Fitting the diode forward: a large current blows the µA meter fuse.']),
    qs: [{ q: T2('لماذا التيار العكسي للسليكون أصغر بكثير من الجرمانيوم؟', 'Why is Si leakage far below Ge?'), a: T2('لأن فجوة الطاقة أكبر (1.12eV مقابل 0.66eV) فتقل الحاملات الأقلية.', 'Its larger band gap (1.12 eV vs 0.66 eV) gives far fewer minority carriers.') }] },
  { id: 'c02f', cat: 'course', lvl: 1, t: T2('تجربة 2 (أ): خواص ثنائي الجرمانيوم AA118 — الانحياز الأمامي', 'Exp 2 (a): Ge diode AA118 — forward bias'),
    goal: T2('نفس دائرة التجربة 1 (أ) بثنائي الجرمانيوم AA118، ومقارنة جهد الركبة (0.2–0.3V) بالسليكون.', 'Same circuit as Exp 1 (a) with the AA118 germanium diode; compare its 0.2–0.3 V knee with silicon.'),
    ps: [2, 0.5], parts: [['P1', 'POT', { R: 1000, pos: 0.8 }, ['GND', 'S', 'VCC']], ['R1', 'R', { R: 220 }, ['S', 'N']], ['D1', 'DAA118', {}, ['DA', 'GND']]],
    meters: { M1: ['VDC', 'V', 'N', 'GND'], M3: ['MA', 'mA', 'N', 'DA'] },
    steps: T2(['ابنِ دائرة الشكل (1) كما في التجربة 1 مع AA118.', 'سجّل If عند قيم Vf في الجدول (1).', 'قارن المنحنى بمنحنى 1N4007.'], ['Build figure (1) as in Exp 1 with the AA118.', 'Record If at the Vf values of table (1).', 'Compare with the 1N4007 curve.']),
    measure: T2('M1 = Vf، M3 = If.', 'M1 = Vf, M3 = If.'), laws: ['If = IS·(e^(Vd/(N·VT)) − 1) + If·RS', 'Ge: knee ≈ 0.2–0.3 V'],
    expect: [{ l: T2('جهد الثنائي Vd', 'Diode voltage Vd'), u: 'V', el: 'D1', f: 'Vmean', v: p => cDio(p, 2, p.D1, 220 + cAm()).v, tol: 0.02 }, { l: T2('تيار الثنائي If', 'Diode current If'), u: 'A', el: 'D1', f: 'Imean', v: p => cDio(p, 2, p.D1, 220 + cAm()).i, tol: 0.03 }],
    mistakes: T2(['تجاوز 50mA (أقصى تيار للـAA118).'], ['Exceeding 50 mA (AA118 maximum).']),
    qs: [{ q: T2('ما الفرق بين السليكون والجرمانيوم؟', 'Silicon vs germanium?'), a: T2('الجرمانيوم يوصل من نحو 0.2–0.3V وتسربه العكسي أكبر؛ السليكون من نحو 0.6–0.7V وتسربه أصغر بكثير.', 'Ge conducts from ≈0.2–0.3 V with more leakage; Si from ≈0.6–0.7 V with far less.') }] },
  { id: 'c02r', cat: 'course', lvl: 1, t: T2('تجربة 2 (ب): خواص ثنائي الجرمانيوم AA118 — الانحياز العكسي', 'Exp 2 (b): Ge diode AA118 — reverse bias'),
    goal: T2('قياس التيار العكسي لثنائي الجرمانيوم بنفس دائرة التجربة 1 (ب).', 'Measure the Ge reverse current with the circuit of Exp 1 (b).'),
    ps: [20, 0.5], parts: [['R1', 'R', { R: 330 }, ['VCC', 'N']], ['D1', 'DAA118', {}, ['GND', 'DK']]],
    meters: { M1: ['VDC', 'V', 'N', 'GND'], M3: ['UA', 'mA', 'N', 'DK'] },
    steps: T2(['ابنِ الشكل (2) مع AA118 معكوسًا.', 'غيّر الجهد من 0 إلى 30V وسجّل Ir.'], ['Build figure (2) with the AA118 reversed.', 'Step 0–30 V and record Ir.']),
    measure: T2('M1 = Vr، M3 = Ir (µA).', 'M1 = Vr, M3 = Ir (µA).'), laws: ['Ir ≈ IS (Ge ≫ Si)'],
    expect: [{ l: T2('الجهد العكسي Vr', 'Reverse voltage Vr'), u: 'V', el: 'D1', f: s => -s.Vmean, v: (p, c) => cRev(c.V, 330 + cAm(), p.D1).v, tol: 0.01 }, { l: T2('التيار العكسي Ir', 'Reverse current Ir'), u: 'A', el: 'D1', f: s => -s.Imean, v: (p, c) => cRev(c.V, 330 + cAm(), p.D1).i, tol: 0.05 }],
    mistakes: T2(['تجاوز 90V (أقصى جهد عكسي).'], ['Exceeding 90 V reverse.']),
    qs: [{ q: T2('لماذا يزيد تسرب الجرمانيوم مع الحرارة بسرعة؟', 'Why does Ge leakage rise fast with temperature?'), a: T2('الحاملات الأقلية تتضاعف تقريبًا كل 10°C.', 'Minority carriers roughly double every 10 °C.') }] },
  { id: 'c03', cat: 'course', lvl: 2, t: T2('تجربة 3: دائرة توحيد نصف الموجة', 'Exp 3: Half-wave rectifier'),
    goal: T2('محول 220V 60Hz، فولتميتر Vin على الثانوي، ثنائي 1N4007، مكثف تنعيم C، وحمل 330Ω. ارسم الخرج مع المكثف وبدونه وأوجد التموج وتردده. قيم مقترحة — غير مذكورة في المقرر: جهد الثانوي 12V (نسبة 220:12)، C = 470µF.', 'Transformer 220 V 60 Hz, Vin meter on the secondary, 1N4007, smoothing C, 330 Ω load. Plot the output with and without C; find the ripple and its frequency. Suggested values — not printed in the manual: 12 V secondary (220:12), C = 470 µF.'),
    ac: { v: 220, f: 60, mains: true }, parts: [['T1', 'XFMR', { ratio: 220 / 12 }, ['ACa', 'ACb', 'SA', 'GND']], ['D1', 'D4007', {}, ['SA', 'OUT']], ['C1', 'CE', { C: 470e-6 }, ['OUT', 'GND']], ['RL', 'R2W', { R: 330 }, ['OUT', 'GND']]],
    meters: { M2: ['VAC', 'V', 'SA', 'GND'], M1: ['VDC', 'V', 'OUT', 'GND'] }, scope: { tdiv: 5e-3, ch: [['SA', 5], ['OUT', 5]] },
    steps: T2(['ابتدائي المحول على 220V 60Hz فقط (لا تلمس الابتدائي).', 'M2 على V~ عبر الثانوي يقرأ Vin.', '1N4007: الأنود من الثانوي والكاثود إلى Vout.', 'C (الموجب على Vout) و330Ω موازيان للخرج؛ M1 على V⎓ يقرأ Vout.', 'احذف C ولاحظ الخرج النبضي (60Hz) ثم أعده وقس التموج Pk-Pk بقرن AC.'], ['Primary on 220 V 60 Hz only (never touch the primary).', 'M2 on V~ across the secondary reads Vin.', '1N4007: anode from the secondary, cathode to Vout.', 'C (+ on Vout) and 330 Ω across the output; M1 on V⎓ reads Vout.', 'Remove C to see the 60 Hz pulses, refit it and read the ripple Pk-Pk with AC coupling.']),
    measure: T2('CH1 = الثانوي، CH2 = الخرج؛ M1 = Vdc.', 'CH1 = secondary, CH2 = output; M1 = Vdc.'), laws: ['Vs(p) = √2·Vac/n', 'Vp(out) ≈ Vs(p) − VF', 'Vr(pp) ≈ Vp(out)/(f·RL·C)', 'Vdc ≈ Vp(out) − Vr/2 ; بلا C: Vdc ≈ Vp/π', 'f_ripple = f = 60 Hz'],
    expect: [{ l: T2('جهد الثانوي Vin (rms)', 'Secondary Vin (rms)'), u: 'V', el: 'D1', f: () => cObs('M2_V', 'rms'), v: (p, c) => c.Vac / p.T1.ratio, tol: 0.03 },
      { l: T2('أقصى جهد خرج', 'Output peak'), u: 'V', el: 'RL', f: 'Vmax', v: (p, c) => cVp(p, c, 1), tol: 0.04, scope: true },
      { l: T2('جهد التموج Pk-Pk', 'Ripple Pk-Pk'), u: 'V', el: 'RL', f: s => s.Vmax - s.Vmin, v: (p, c) => cVp(p, c, 1) / (c.fac * p.RL.R * p.C1.C), tol: 0.25, scope: true },
      { l: T2('الجهد المستمر Vdc', 'DC output Vdc'), u: 'V', el: 'RL', f: 'Vmean', v: (p, c) => { const v = cVp(p, c, 1); return v - v / (2 * c.fac * p.RL.R * p.C1.C); }, tol: 0.05 }],
    mistakes: T2(['عكس قطبية المكثف الإلكتروليتي.', 'قياس Vdc على V~.'], ['Reversing the electrolytic.', 'Reading Vdc on V~.']),
    qs: [{ q: T2('ما تردد التموج في نصف الموجة؟', 'Ripple frequency of half-wave?'), a: T2('60Hz مثل المصدر.', '60 Hz, like the supply.') }] },
  { id: 'c04', cat: 'course', lvl: 2, t: T2('تجربة 4: دائرة توحيد الموجة الكاملة (القنطرة)', 'Exp 4: Full-wave bridge rectifier'),
    goal: T2('محول 220V 60Hz، فولتميتر V1 على الثانوي، قنطرة من أربعة 1N4007، مكثف C، وحمل RL = 330Ω، وفولتميتر V2 على الخرج. قيم مقترحة — غير مذكورة في المقرر: الثانوي 12V، C = 470µF.', 'Transformer 220 V 60 Hz, V1 on the secondary, bridge of four 1N4007, C, RL = 330 Ω, V2 on the output. Suggested values — not in the manual: 12 V secondary, C = 470 µF.'),
    ac: { v: 220, f: 60, mains: true }, parts: [['T1', 'XFMR', { ratio: 220 / 12 }, ['ACa', 'ACb', 'SA', 'SB']], ['D1', 'D4007', {}, ['SA', 'OUT']], ['D2', 'D4007', {}, ['SB', 'OUT']], ['D3', 'D4007', {}, ['GND', 'SA']], ['D4', 'D4007', {}, ['GND', 'SB']],
      ['C1', 'CE', { C: 470e-6 }, ['OUT', 'GND']], ['RL', 'R2W', { R: 330 }, ['OUT', 'GND']]],
    meters: { M2: ['VAC', 'V', 'SA', 'SB'], M1: ['VDC', 'V', 'OUT', 'GND'] }, scope: { tdiv: 5e-3, ch: [['OUT', 5]] },
    steps: T2(['ابتدائي المحول على 220V 60Hz.', 'الثانوي على طرفي ~ للقنطرة (الثانوي معزول — لا تؤرضه).', 'M2 (V1) على V~ عبر الثانوي.', 'الخرج + إلى C وRL، والخرج − هو 0V؛ M1 (V2) على V⎓.', 'احذف C ولاحظ النبضات بتردد 120Hz، ثم أعده وقس التموج.'], ['Primary on 220 V 60 Hz.', 'Secondary to the bridge ~ terminals (floating — do not ground it).', 'M2 (V1) on V~ across the secondary.', 'Bridge + to C and RL, bridge − is 0 V; M1 (V2) on V⎓.', 'Remove C to see 120 Hz humps, refit it and read the ripple.']),
    measure: T2('M2 = V1، M1 = V2، CH1 على الخرج.', 'M2 = V1, M1 = V2, CH1 on the output.'), laws: ['Vp(out) ≈ √2·Vac/n − 2VF', 'Vr ≈ Vp/(2·f·RL·C)', 'بلا C: Vdc ≈ 2Vp/π', 'f_ripple = 2f = 120 Hz'],
    expect: [{ l: T2('جهد الثانوي V1 (rms)', 'Secondary V1 (rms)'), u: 'V', el: 'D1', f: () => cObs('M2_V', 'rms'), v: (p, c) => c.Vac / p.T1.ratio, tol: 0.03 },
      { l: T2('أقصى جهد خرج', 'Output peak'), u: 'V', el: 'RL', f: 'Vmax', v: (p, c) => cVp(p, c, 2), tol: 0.04, scope: true },
      { l: T2('جهد التموج Pk-Pk', 'Ripple Pk-Pk'), u: 'V', el: 'RL', f: s => s.Vmax - s.Vmin, v: (p, c) => cVp(p, c, 2) / (2 * c.fac * p.RL.R * p.C1.C), tol: 0.25, scope: true },
      { l: T2('الجهد المستمر V2', 'DC output V2'), u: 'V', el: 'RL', f: 'Vmean', v: (p, c) => { const v = cVp(p, c, 2); return v - v / (4 * c.fac * p.RL.R * p.C1.C); }, tol: 0.05 }],
    mistakes: T2(['تأريض أحد طرفي الثانوي فيقصر ثنائيًا.', 'عكس ثنائي في القنطرة.'], ['Grounding a secondary end shorts a diode.', 'A reversed bridge diode.']),
    qs: [{ q: T2('لماذا يقل الجهد الأقصى بمقدار 2VF؟', 'Why is the peak 2VF lower?'), a: T2('يمر التيار في ثنائيين في كل نصف دورة.', 'Current passes two diodes each half cycle.') }] },
  { id: 'c05', cat: 'course', lvl: 2, t: T2('تجربة 5: مضاعف الجهد لنصف الموجة', 'Exp 5: Half-wave voltage doubler'),
    goal: T2('محول 220V 60Hz، Vin على الثانوي، C1 على التوالي، ثنائي 1N4007 على التوازي (الأنود عند C1 والكاثود إلى 0V)، ثنائي 1N4007 على التوالي (الكاثود عند C1)، C2 وVout، وRL اختيارية (منقطة). باتجاه الثنائيين كما في المخطط يكون الخرج سالبًا بالنسبة إلى 0V ومقداره ≈ 2Vp. قيم مقترحة — غير مذكورة في المقرر: الثانوي 12V، C1 = C2 = 100µF، RL = 10kΩ عند إضافتها.', 'Transformer 220 V 60 Hz, Vin on the secondary, series C1, shunt 1N4007 (anode at C1, cathode to 0 V), series 1N4007 (cathode at C1), C2 and Vout, optional dashed RL. With the diodes as drawn the output is negative with respect to 0 V, magnitude ≈ 2Vp. Suggested values — not in the manual: 12 V secondary, C1 = C2 = 100 µF, RL = 10 kΩ when added.'),
    ac: { v: 220, f: 60, mains: true }, parts: [['T1', 'XFMR', { ratio: 220 / 12 }, ['ACa', 'ACb', 'SA', 'GND']], ['C1', 'CE', { C: 100e-6 }, ['SA', 'J']], ['D1', 'D4007', {}, ['J', 'GND']], ['D2', 'D4007', {}, ['OUT', 'J']], ['C2', 'CE', { C: 100e-6 }, ['GND', 'OUT']]],
    meters: { M2: ['VAC', 'V', 'SA', 'GND'], M1: ['VDC', 'V', 'OUT', 'GND'] }, scope: { tdiv: 5e-3, ch: [['SA', 10], ['J', 10]] },
    steps: T2(['ابتدائي المحول على 220V 60Hz؛ M2 على V~ عبر الثانوي (Vin).', 'C1 من الثانوي إلى النقطة J (الموجب نحو المحول).', 'ثنائي على التوازي: الأنود على J والكاثود إلى 0V.', 'ثنائي على التوالي: الكاثود على J والأنود إلى Vout.', 'C2 بين Vout و0V (الموجب على 0V لأن الخرج سالب)؛ M1 على V⎓ يقرأ Vout.', 'أضف RL = 10kΩ (المنقطة) ولاحظ هبوط الخرج والتموج.'], ['Primary on 220 V 60 Hz; M2 on V~ across the secondary (Vin).', 'C1 from the secondary to point J (+ toward the transformer).', 'Shunt diode: anode on J, cathode to 0 V.', 'Series diode: cathode on J, anode to Vout.', 'C2 between Vout and 0 V (+ on 0 V, the output is negative); M1 on V⎓ reads Vout.', 'Add RL = 10 kΩ (dashed) and watch the output drop and ripple.']),
    measure: T2('M1 = Vout (سالب)، CH1 = الثانوي، CH2 = النقطة J (موجة مُزاحة).', 'M1 = Vout (negative), CH1 = secondary, CH2 = point J (shifted wave).'), laws: ['|Vout| ≈ 2·Vs(p) − 2·VF (بلا حمل)', 'VF عند تيار جهاز القياس (≈3µA) ≈ 0.3V'],
    expect: [{ l: T2('جهد الخرج Vout (بلا حمل)', 'Output Vout (no load)'), u: 'V', el: 'C2', f: s => s.Vmean, v: (p, c) => { const vp = Math.SQRT2 * c.Vac / p.T1.ratio, i = 2 * vp / 10e6, vf = (p.D1.N || 1) * 0.025852 * Math.log(i / p.D1.IS); return 2 * vp - 2 * vf; }, tol: 0.03 }],
    mistakes: T2(['قراءة الخرج موجبة: باتجاه الثنائيين في المخطط الخرج سالب.', 'قطبية C2 معكوسة.'], ['Expecting a positive output: with the diodes as drawn it is negative.', 'C2 polarity reversed.']),
    qs: [{ q: T2('لماذا يقترب الخرج من ضعف القيمة القصوى؟', 'Why does the output approach twice the peak?'), a: T2('C1 يشحن إلى Vp فيُزاح الجهد عند J إلى قمة −2Vp تقريبًا، وC2 يشحن إليها.', 'C1 charges to Vp, shifting J to about −2Vp at its peak; C2 charges to that.') }] },
  { id: 'c06f', cat: 'course', lvl: 1, t: T2('تجربة 6 (أ): خواص ثنائي زينر 6.2V/1W — الانحياز الأمامي', 'Exp 6 (a): Zener 6.2 V/1 W — forward bias'),
    goal: T2('دائرة الشكل (1): 2V، مقاومة متغيرة، 220Ω، أميتر mA، وزينر 1N4735A (6.2V/1W) أماميًا.', 'Figure (1): 2 V, pot, 220 Ω, mA meter, 1N4735A (6.2 V/1 W) forward.'),
    ps: [2, 0.5], parts: [['P1', 'POT', { R: 1000, pos: 0.8 }, ['GND', 'S', 'VCC']], ['R1', 'R', { R: 220 }, ['S', 'N']], ['Z1', 'DZ4735', {}, ['ZA', 'GND']]],
    meters: { M1: ['VDC', 'V', 'N', 'GND'], M3: ['MA', 'mA', 'N', 'ZA'] },
    steps: T2(['ابنِ الشكل (1) والزينر أماميًا (الأنود نحو الأميتر).', 'سجّل If عند قيم Vf في الجدول (1).'], ['Build figure (1) with the Zener forward (anode toward the ammeter).', 'Record If at the Vf values of table (1).']),
    measure: T2('M1 = Vf، M3 = If.', 'M1 = Vf, M3 = If.'), laws: ['الزينر في الأمامي يشبه ثنائي السليكون'],
    expect: [{ l: T2('جهد الزينر الأمامي', 'Zener forward voltage'), u: 'V', el: 'Z1', f: 'Vmean', v: p => cDio(p, 2, p.Z1, 220 + cAm()).v, tol: 0.02 }, { l: T2('التيار الأمامي', 'Forward current'), u: 'A', el: 'Z1', f: 'Imean', v: p => cDio(p, 2, p.Z1, 220 + cAm()).i, tol: 0.03 }],
    mistakes: T2(['الخلط بين طرفي الزينر.'], ['Mixing up the Zener ends.']), qs: [{ q: T2('هل يختلف الزينر عن الثنائي العادي في الأمامي؟', 'Does a Zener differ from a diode in forward bias?'), a: T2('لا تقريبًا: يوصل من نحو 0.7V.', 'Hardly: it conducts from about 0.7 V.') }] },
  { id: 'c06r', cat: 'course', lvl: 2, t: T2('تجربة 6 (ب): خواص ثنائي زينر 6.2V/1W — الانحياز العكسي', 'Exp 6 (b): Zener 6.2 V/1 W — reverse bias'),
    goal: T2('دائرة الشكل (2): 0–30V، 330Ω، أميتر µA، والزينر معكوسًا؛ لاحظ الانهيار عند 6.2V.', 'Figure (2): 0–30 V, 330 Ω, µA meter, Zener reversed; observe breakdown at 6.2 V.'),
    ps: [6, 0.5], parts: [['R1', 'R', { R: 330 }, ['VCC', 'N']], ['Z1', 'DZ4735', {}, ['GND', 'ZK']]],
    meters: { M1: ['VDC', 'V', 'N', 'GND'], M3: ['UA', 'mA', 'N', 'ZK'] },
    steps: T2(['ابنِ الشكل (2): 330Ω ثم أميتر µA ثم كاثود الزينر، والأنود إلى 0V.', 'ارفع الجهد تدريجيًا من 0؛ قرب 6V يبدأ التيار بالظهور (6V تعطي عشرات µA).', 'بعد الانهيار يتجاوز التيار مدى µA: انقل القرص إلى mA.'], ['Build figure (2): 330 Ω, the µA meter, the Zener cathode; anode to 0 V.', 'Raise the voltage from 0; near 6 V current appears (6 V gives tens of µA).', 'Past breakdown the current exceeds the µA range: turn the dial to mA.']),
    measure: T2('M1 = Vr، M3 = Ir.', 'M1 = Vr, M3 = Ir.'), laws: ['Iz = IBV·e^((Vr − BV)/(N·VT))', 'بعد الانهيار: Vr ≈ 6.2V + Iz·Zz'],
    expect: [{ l: T2('الجهد العكسي Vr', 'Reverse voltage Vr'), u: 'V', el: 'Z1', f: s => -s.Vmean, v: (p, c) => cRev(c.V, 330 + cAm(), p.Z1).v, tol: 0.01 }, { l: T2('التيار العكسي Ir', 'Reverse current Ir'), u: 'A', el: 'Z1', f: s => -s.Imean, v: (p, c) => cRev(c.V, 330 + cAm(), p.Z1).i, tol: 0.05 }],
    mistakes: T2(['ترك القرص على µA بعد الانهيار فيظهر OL.'], ['Leaving the dial on µA after breakdown: OL.']), qs: [{ q: T2('ما قدرة الزينر عند 20V؟', 'Zener power at 20 V?'), a: T2('Iz ≈ (20−6.2)/331 ≈ 42mA و P ≈ 0.26W.', 'Iz ≈ 42 mA, P ≈ 0.26 W.') }] },
  { id: 'c07a', cat: 'course', lvl: 2, t: T2('تجربة 7 (أ): منظم زينر مع تغير الحمل', 'Exp 7 (a): Zener regulator with a variable load'),
    goal: T2('الشكل (1): 12V، 220Ω، زينر 6.2V/1W مع أميتر mA (Iz)، أميتر mA في فرع الحمل (IL)، الحمل RL مقاومة متغيرة 10kΩ موصولة كريوستات، وفولتميتر على الحمل.', 'Figure (1): 12 V, 220 Ω, 6.2 V/1 W Zener with a mA meter (Iz), a mA meter in the load branch (IL), RL a 10 kΩ pot wired as a rheostat, voltmeter across the load.'),
    ps: [12, 0.5], parts: [['R1', 'R', { R: 220 }, ['VCC', 'N']], ['Z1', 'DZ4735', {}, ['GND', 'ZK']], ['RL', 'POT', { R: 10000, pos: 0.5 }, ['LD', 'GND', 'GND']]],
    meters: { M3: ['MA', 'mA', 'N', 'ZK'], M2: ['MA', 'mA', 'N', 'LD', 'UT139A'], M1: ['VDC', 'V', 'LD', 'GND'] },
    steps: T2(['12V ثم 220Ω إلى النقطة N.', 'من N: أميتر mA (M3) ثم كاثود الزينر، والأنود إلى 0V.', 'من N: أميتر mA (M2) ثم الحمل RL (10kΩ متغيرة، الطرف المتحرك مع الطرف السفلي).', 'M1 على الحمل يقرأ VL.', 'غيّر RL وسجّل VL وIz وIL؛ Is = Iz + IL.'], ['12 V then 220 Ω to N.', 'From N: mA meter (M3) then the Zener cathode; anode to 0 V.', 'From N: mA meter (M2) then RL (10 kΩ pot, wiper tied to the lower end).', 'M1 across the load reads VL.', 'Vary RL; record VL, Iz, IL; Is = Iz + IL.']),
    measure: T2('M1 = VL، M2 = IL، M3 = Iz (مقاومة جهازي mA الداخلية مأخوذة في الحساب).', 'M1 = VL, M2 = IL, M3 = Iz (both mA meters’ internal resistance included).'), laws: ['Is = (Vin − VZ)/R', 'IL = VL/RL', 'Iz = Is − IL'],
    expect: [{ l: T2('جهد الحمل VL', 'Load voltage VL'), u: 'V', el: 'R1', f: () => cObs('M1_V', 'mean'), v: (p, c) => cReg(c.V, 0, 220, p.Z1, p.RL.R * p.RL.pos, true).VL, tol: 0.02 },
      { l: T2('تيار الزينر Iz', 'Zener current Iz'), u: 'A', el: 'Z1', f: s => -s.Imean, v: (p, c) => cReg(c.V, 0, 220, p.Z1, p.RL.R * p.RL.pos, true).Iz, tol: 0.04 },
      { l: T2('تيار المصدر Is', 'Source current Is'), u: 'A', el: 'R1', f: 'Imean', v: (p, c) => cReg(c.V, 0, 220, p.Z1, p.RL.R * p.RL.pos, true).Is, tol: 0.03, calc: true }],
    mistakes: T2(['تقليل RL كثيرًا فيخرج الزينر من التنظيم (Iz ≈ 0).'], ['Too small an RL drops the Zener out of regulation (Iz ≈ 0).']), qs: [{ q: T2('ما أقل RL يبقى عنده التنظيم؟', 'Smallest RL that still regulates?'), a: T2('عندما Iz ≈ 0: RL ≈ VZ/Is ≈ 6.2/((12−6.2)/220) ≈ 235Ω.', 'When Iz ≈ 0: RL ≈ VZ/Is ≈ 235 Ω.') }] },
  { id: 'c07b', cat: 'course', lvl: 2, t: T2('تجربة 7 (ب): منظم زينر مع تغير جهد الدخل', 'Exp 7 (b): Zener regulator with a varying input voltage'),
    goal: T2('الشكل (2): مصدر 20V على مقاومة متغيرة تعطي جهد الدخل Vs (فولتميتر)، 220Ω، أميتر Is، زينر 6.2V مع أميتر Iz، وحمل 1kΩ مع فولتميتر VL. قيمة مقترحة — غير مذكورة في المقرر: المقاومة المتغيرة 1kΩ.', 'Figure (2): 20 V across a pot giving the input Vs (voltmeter), 220 Ω, Is meter, 6.2 V Zener with an Iz meter, 1 kΩ load with a VL meter. Suggested value — not in the manual: 1 kΩ pot.'),
    ps: [20, 0.5], parts: [['P1', 'POT', { R: 1000, pos: 0.75 }, ['GND', 'S', 'VCC']], ['R1', 'R', { R: 220 }, ['S', 'NA']], ['Z1', 'DZ4735', {}, ['GND', 'ZK']], ['RL', 'R', { R: 1000 }, ['N', 'GND']]],
    meters: { M2: ['MA', 'mA', 'NA', 'N', 'UT139A'], M3: ['MA', 'mA', 'N', 'ZK'], M1: ['VDC', 'V', 'N', 'GND'] },
    steps: T2(['20V على طرفي المقاومة المتغيرة؛ الطرف المتحرك يعطي Vs.', '220Ω ثم أميتر Is (M2) إلى النقطة N.', 'من N: أميتر Iz (M3) ثم كاثود الزينر؛ والحمل 1kΩ من N إلى 0V.', 'M1 على الحمل (VL)؛ انقله إلى الطرف المتحرك لقراءة Vs (الدائرة لها 4 أجهزة والمعمل يوفر 3).', 'غيّر Vs وسجّل VL وIs وIz.'], ['20 V across the pot; the wiper gives Vs.', '220 Ω then the Is meter (M2) to N.', 'From N: Iz meter (M3) then the Zener cathode; 1 kΩ load from N to 0 V.', 'M1 across the load (VL); move it to the wiper to read Vs (the figure has 4 meters, the bench 3).', 'Vary Vs; record VL, Is, Iz.']),
    measure: T2('M1 = VL، M2 = Is، M3 = Iz.', 'M1 = VL, M2 = Is, M3 = Iz.'), laws: ['Is = (Vs − VZ)/220', 'IL = VZ/1k', 'Iz = Is − IL'],
    expect: [{ l: T2('جهد الحمل VL', 'Load voltage VL'), u: 'V', el: 'RL', f: 'Vmean', v: (p, c) => cReg(c.V * p.P1.pos, p.P1.R * p.P1.pos * (1 - p.P1.pos), 220 + cAm(), p.Z1, p.RL.R, false).VL, tol: 0.02 },
      { l: T2('تيار الزينر Iz', 'Zener current Iz'), u: 'A', el: 'Z1', f: s => -s.Imean, v: (p, c) => cReg(c.V * p.P1.pos, p.P1.R * p.P1.pos * (1 - p.P1.pos), 220 + cAm(), p.Z1, p.RL.R, false).Iz, tol: 0.04 },
      { l: T2('تيار المصدر Is', 'Source current Is'), u: 'A', el: 'R1', f: 'Imean', v: (p, c) => cReg(c.V * p.P1.pos, p.P1.R * p.P1.pos * (1 - p.P1.pos), 220 + cAm(), p.Z1, p.RL.R, false).Is, tol: 0.03 }],
    mistakes: T2(['خفض Vs تحت نحو 7.6V فيخرج الزينر من التنظيم.'], ['Lowering Vs below ≈ 7.6 V leaves regulation.']), qs: [{ q: T2('ما أقل Vs للتنظيم؟', 'Minimum Vs for regulation?'), a: T2('Vs ≈ VZ + (VZ/1k)·220 ≈ 7.6V.', 'Vs ≈ VZ + (VZ/1k)·220 ≈ 7.6 V.') }] },
  { id: 'c08', cat: 'course', lvl: 2, t: T2('تجربة 8: خواص الدخل للترانزستور NPN ‏(BC140)', 'Exp 8: NPN input characteristics (BC140)'),
    goal: T2('رسم IB مقابل VBE عند VCE ثابت: +15V، مقاومة متغيرة 10kΩ ← 33kΩ ← أميتر µA ← القاعدة؛ فولتميتر VBE؛ المجمع عبر 100Ω من الطرف المتحرك لمقاومة متغيرة 1kΩ على 15V، وفولتميتر VCE.', 'Plot IB against VBE at constant VCE: +15 V, 10 kΩ pot → 33 kΩ → µA meter → base; VBE meter; collector through 100 Ω from the wiper of a 1 kΩ pot across 15 V; VCE meter.'),
    ps: [15, 0.5], parts: [['P1', 'POT', { R: 10000, pos: 0.2 }, ['GND', 'W1', 'VCC']], ['RB', 'R', { R: 33000 }, ['W1', 'NB']], ['Q1', 'BC140', {}, ['GND', 'B', 'C']], ['RC', 'R', { R: 100 }, ['C', 'W2']], ['P2', 'POT', { R: 1000, pos: 0.6 }, ['GND', 'W2', 'VCC']]],
    meters: { M3: ['UA', 'mA', 'NB', 'B'], M1: ['VDC', 'V', 'B', 'GND'], M2: ['VDC', 'V', 'C', 'GND'] },
    steps: T2(['+15V و0V على طرفي المقاومتين المتغيرتين 10kΩ و1kΩ.', 'الطرف المتحرك لـ10kΩ ← 33kΩ ← أميتر µA (M3) ← قاعدة BC140 (الأطراف E-B-C).', 'M1 بين القاعدة و0V يقرأ VBE.', 'المجمع ← 100Ω ← الطرف المتحرك لـ1kΩ؛ M2 بين المجمع و0V يقرأ VCE (اضبطه ثابتًا).', 'غيّر 10kΩ وسجّل IB وVBE.'], ['+15 V and 0 V across both pots (10 kΩ and 1 kΩ).', '10 kΩ wiper → 33 kΩ → µA meter (M3) → BC140 base (pins E-B-C).', 'M1 base to 0 V reads VBE.', 'Collector → 100 Ω → 1 kΩ wiper; M2 collector to 0 V reads VCE (keep it constant).', 'Turn the 10 kΩ pot; record IB and VBE.']),
    measure: T2('M3 = IB، M1 = VBE، M2 = VCE.', 'M3 = IB, M1 = VBE, M2 = VCE.'), laws: ['IB = (IS/β)·(e^(VBE/VT) − 1)', 'Vth = 15·x , Rth = R·x(1−x)', 'IB = (Vth − VBE)/(Rth + 33k)'],
    expect: [{ l: T2('تيار القاعدة IB', 'Base current IB'), u: 'A', el: 'Q1', f: 'Ib', v: (p, c) => cBjt(p, c, 1).IB, tol: 0.02 }, { l: T2('جهد القاعدة VBE', 'Base voltage VBE'), u: 'V', el: 'Q1', f: 'Vbe', v: (p, c) => cBjt(p, c, 1).VBE, tol: 0.01 }, { l: T2('جهد المجمع VCE', 'Collector voltage VCE'), u: 'V', el: 'Q1', f: 'Vce', v: (p, c) => cBjt(p, c, 1).VCE, tol: 0.03 }],
    mistakes: T2(['الخلط بين أطراف TO-39 (E-B-C).', 'وضع أميتر µA بلا مقاومة 33kΩ.'], ['Mixing up the TO-39 pins (E-B-C).', 'The µA meter without the 33 kΩ.']), qs: [{ q: T2('لماذا يشبه منحنى الدخل منحنى الثنائي؟', 'Why does the input curve look like a diode curve?'), a: T2('لأن وصلة القاعدة–الباعث ثنائي أمامي.', 'The base–emitter junction is a forward diode.') }] },
  { id: 'c09', cat: 'course', lvl: 2, t: T2('تجربة 9: خواص الخرج للترانزستور NPN ‏(BC140)', 'Exp 9: NPN output characteristics (BC140)'),
    goal: T2('رسم IC مقابل VCE عند IB ثابت: نفس دائرة التجربة 8 مع أميتر mA في المجمع.', 'Plot IC against VCE at constant IB: the circuit of Exp 8 with a mA meter in the collector.'),
    ps: [15, 0.5], parts: [['P1', 'POT', { R: 10000, pos: 0.2 }, ['GND', 'W1', 'VCC']], ['RB', 'R', { R: 33000 }, ['W1', 'NB']], ['Q1', 'BC140', {}, ['GND', 'B', 'C']], ['RC', 'R', { R: 100 }, ['NC', 'W2']], ['P2', 'POT', { R: 1000, pos: 0.6 }, ['GND', 'W2', 'VCC']]],
    meters: { M3: ['UA', 'mA', 'NB', 'B'], M2: ['MA', 'mA', 'NC', 'C', 'UT139A'], M1: ['VDC', 'V', 'NC', 'GND'] },
    steps: T2(['ابنِ دائرة التجربة 8 وأضف أميتر mA (M2) بين المجمع والنقطة NC.', 'M1 من NC إلى 0V يقرأ VCE.', 'ثبّت IB (مثلًا 70µA) وغيّر 1kΩ لتأخذ قيم VCE وسجّل IC.', 'كرر لقيم IB أخرى.'], ['Build Exp 8 and add a mA meter (M2) between the collector and NC.', 'M1 from NC to 0 V reads VCE.', 'Hold IB (e.g. 70 µA), turn the 1 kΩ pot through the VCE values and record IC.', 'Repeat for other IB.']),
    measure: T2('M3 = IB، M2 = IC، M1 = VCE.', 'M3 = IB, M2 = IC, M1 = VCE.'), laws: ['IC = β·IB·(1 + VCE/VAF) في المنطقة الفعالة', 'β ≈ IC/IB'],
    expect: [{ l: T2('تيار المجمع IC', 'Collector current IC'), u: 'A', el: 'Q1', f: 'Imean', v: (p, c) => cBjt(p, c, 2).IC, tol: 0.03 }, { l: T2('تيار القاعدة IB', 'Base current IB'), u: 'A', el: 'Q1', f: 'Ib', v: (p, c) => cBjt(p, c, 2).IB, tol: 0.02 }, { l: T2('جهد المجمع VCE', 'VCE'), u: 'V', el: 'Q1', f: 'Vce', v: (p, c) => cBjt(p, c, 2).VCE, tol: 0.03 }],
    mistakes: T2(['تجاوز 40V أو 0.8W للترانزستور.'], ['Exceeding 40 V or 0.8 W.']), qs: [{ q: T2('لماذا يميل منحنى IC قليلًا مع VCE؟', 'Why does IC rise slightly with VCE?'), a: T2('تأثير إيرلي: VAF ≈ 114V لهذا الترانزستور.', 'Early effect: VAF ≈ 114 V here.') }] },
  { id: 'c10', cat: 'course', lvl: 3, t: T2('تجربة 10: مكبر الباعث المشترك (CE)', 'Exp 10: Common-emitter amplifier'),
    goal: T2('VCC = 15V، مقسم القاعدة R1/R2، RC، RE مع مكثف تجاوز Ce، C1 للدخل وC2 للخرج؛ قياس نقطة التشغيل والكسب وفرق الطور 180°. الدخل من مولد الإشارات. قيم مقترحة — غير مذكورة في المقرر (قابلة للتعديل): R1 = 47kΩ، R2 = 10kΩ، RC = 2.2kΩ، RE = 1kΩ، Ce = 100µF، C1 = C2 = 10µF، ترانزستور BC140.', 'VCC = 15 V, base divider R1/R2, RC, RE bypassed by Ce, C1 in, C2 out; measure the Q-point, gain and the 180° phase. Input from the function generator. Suggested values — not printed in the manual (editable): R1 47 kΩ, R2 10 kΩ, RC 2.2 kΩ, RE 1 kΩ, Ce 100 µF, C1 = C2 = 10 µF, BC140.'),
    ps: [15, 0.5], fg: { kind: 'sine', f: 1000, vpp: 0.02 },
    parts: [['R1', 'R', { R: 47000 }, ['VCC', 'B']], ['R2', 'R', { R: 10000 }, ['B', 'GND']], ['RC', 'R', { R: 2200 }, ['VCC', 'C']], ['RE', 'R', { R: 1000 }, ['E', 'GND']], ['CEb', 'CE', { C: 100e-6 }, ['E', 'GND']],
      ['C1', 'CE', { C: 10e-6 }, ['B', 'FG']], ['C2', 'CE', { C: 10e-6 }, ['C', 'OUT']], ['Q1', 'BC140', {}, ['E', 'B', 'C']]],
    meters: { M1: ['VDC', 'V', 'C', 'GND'] }, scope: { tdiv: 250e-6, ch: [['FG', 0.005], ['OUT', 0.5]] },
    steps: T2(['VCC = 15V؛ R1 من VCC إلى القاعدة وR2 من القاعدة إلى 0V.', 'RC من VCC إلى المجمع؛ RE من الباعث إلى 0V وCe موازٍ لها (الموجب على الباعث).', 'C1 من المولد إلى القاعدة (الموجب نحو القاعدة كما في المخطط)، وC2 من المجمع إلى الخرج والموجب نحو المجمع — تنبيه: المخطط في المقرر يرسم قطبية C2 معكوسة، والمجمع عند نحو +10V فيجب أن يكون الموجب نحوه.', 'مولد الإشارات: جيبية 1kHz و20mVpp.', 'CH1 على الدخل وCH2 على الخرج: الكسب = Vout/Vin وفرق الطور 180°؛ M1 يقرأ VC (نقطة التشغيل).'], ['VCC = 15 V; R1 from VCC to the base, R2 from the base to 0 V.', 'RC from VCC to the collector; RE emitter to 0 V with Ce across it (+ on the emitter).', 'C1 from the generator to the base (+ toward the base as drawn), C2 from the collector to the output with + toward the collector — note: the manual draws C2 reversed; the collector sits near +10 V, so + must face it.', 'Function generator: sine 1 kHz, 20 mVpp.', 'CH1 input, CH2 output: gain = Vout/Vin and 180° phase; M1 reads VC (Q-point).']),
    measure: T2('CH1/CH2 والطور CH1→CH2؛ M1 = VC.', 'CH1/CH2 and the CH1→CH2 phase; M1 = VC.'), laws: ['VTh = VCC·R2/(R1+R2), RTh = R1‖R2', 'IC ≈ β(VTh − VBE)/(RTh + (β+1)RE)', 'gm = IC/VT , Av = −gm·(RC‖ro‖Rprobe)', 'الطور 180°'],
    expect: [{ l: T2('جهد المجمع VC (نقطة التشغيل)', 'Collector voltage VC (Q-point)'), u: 'V', el: 'RC', f: (s, c) => c.V - s.Vmean, v: (p, c) => cAmp(p, c, 'CE').VC, tol: 0.03 },
      { l: T2('جهد الخرج المتردد (rms)', 'Output ac (rms)'), u: 'V', el: 'Q1', f: () => { const o = cObs('CH1', null); return o ? Math.sqrt(Math.max(o.rms ** 2 - o.mean ** 2, 0)) : null; }, v: (p, c) => cAmp(p, c, 'CE').vout, tol: 0.08 }],
    mistakes: T2(['نسيان Ce فيقل الكسب إلى نحو RC/RE ≈ 2.', 'دخل كبير فيُقص الخرج.'], ['Forgetting Ce drops the gain to about RC/RE ≈ 2.', 'Too large an input clips the output.']), qs: [{ q: T2('لماذا الخرج معكوس الطور؟', 'Why is the output inverted?'), a: T2('زيادة IB تزيد IC فيزيد الهبوط على RC فينخفض VC.', 'More IB → more IC → more drop on RC → VC falls.') }] },
  { id: 'c11', cat: 'course', lvl: 3, t: T2('تجربة 11: مكبر القاعدة المشتركة (CB)', 'Exp 11: Common-base amplifier'),
    goal: T2('VCC = 15V، مقسم R1/R2 والقاعدة مؤرضة متردديًا بالمكثف C1، RC، RE، الدخل عبر C3 إلى الباعث والخرج عبر C2 من المجمع؛ الكسب وفرق الطور 0°. قيم مقترحة — غير مذكورة في المقرر: R1 = 47kΩ، R2 = 10kΩ، RC = 2.2kΩ، RE = 1kΩ، C1 = 10µF، C3 = 100µF، C2 = 10µF، BC140.', 'VCC = 15 V, R1/R2 divider with the base ac-grounded by C1, RC, RE, input through C3 to the emitter, output through C2 from the collector; gain and 0° phase. Suggested values — not in the manual: R1 47 kΩ, R2 10 kΩ, RC 2.2 kΩ, RE 1 kΩ, C1 = 10 µF, C3 = 100 µF, C2 = 10 µF, BC140.'),
    ps: [15, 0.5], fg: { kind: 'sine', f: 1000, vpp: 0.04 },
    parts: [['R1', 'R', { R: 47000 }, ['VCC', 'B']], ['R2', 'R', { R: 10000 }, ['B', 'GND']], ['RC', 'R', { R: 2200 }, ['VCC', 'C']], ['RE', 'R', { R: 1000 }, ['E', 'GND']], ['C1', 'CE', { C: 10e-6 }, ['B', 'GND']],
      ['C3', 'CE', { C: 100e-6 }, ['E', 'FG']], ['C2', 'CE', { C: 10e-6 }, ['C', 'OUT']], ['Q1', 'BC140', {}, ['E', 'B', 'C']]],
    meters: { M1: ['VDC', 'V', 'C', 'GND'] }, scope: { tdiv: 250e-6, ch: [['FG', 0.01], ['OUT', 0.2]] },
    steps: T2(['VCC = 15V؛ R1/R2 للقاعدة، وC1 من القاعدة إلى 0V (تأريض متردد).', 'RC للمجمع وRE للباعث.', 'المولد ← C3 ← الباعث (الدخل)، والمجمع ← C2 ← الخرج.', 'مولد الإشارات: جيبية 1kHz و40mVpp.', 'CH1 على الدخل وCH2 على الخرج: الطور 0° تقريبًا.'], ['VCC = 15 V; R1/R2 to the base, C1 from base to 0 V (ac ground).', 'RC to the collector, RE to the emitter.', 'Generator → C3 → emitter (input); collector → C2 → output.', 'Function generator: sine 1 kHz, 40 mVpp.', 'CH1 input, CH2 output: about 0° phase.']),
    measure: T2('CH1/CH2؛ M1 = VC.', 'CH1/CH2; M1 = VC.'), laws: ['r_in ≈ re‖RE , re = VT/IE', 'vin(e) = Vs·r_in/(r_in + 50)', 'Av(e→c) = gm·(RC‖ro‖Rprobe)', 'الطور 0°'],
    expect: [{ l: T2('جهد المجمع VC (نقطة التشغيل)', 'Collector voltage VC (Q-point)'), u: 'V', el: 'RC', f: (s, c) => c.V - s.Vmean, v: (p, c) => cAmp(p, c, 'CB').VC, tol: 0.03 },
      { l: T2('جهد الخرج المتردد (rms)', 'Output ac (rms)'), u: 'V', el: 'Q1', f: () => { const o = cObs('CH1', null); return o ? Math.sqrt(Math.max(o.rms ** 2 - o.mean ** 2, 0)) : null; }, v: (p, c) => cAmp(p, c, 'CB').vout, tol: 0.08 }],
    mistakes: T2(['إدخال الإشارة على القاعدة بدل الباعث.', 'نسيان C1 فلا تكون القاعدة أرضًا متردديًا.'], ['Feeding the base instead of the emitter.', 'No C1: the base is not at ac ground.']), qs: [{ q: T2('ما ميزة القاعدة المشتركة؟', 'What is common-base good for?'), a: T2('مقاومة دخل صغيرة جدًا وكسب جهد كبير بلا انعكاس طور، ومناسب للترددات العالية.', 'Very low input resistance, high non-inverting voltage gain, good at high frequency.') }] },

  { id: 'ohm', cat: 'dc', lvl: 1, t: T2('قانون أوم', "Ohm's law"), goal: T2('التحقق من العلاقة V = I·R بقياس الجهد والتيار معًا.', 'Verify V = I·R by measuring voltage and current together.'),
    ps: [10, 0.5], parts: [['R1', 'R', { R: 1000 }, ['A', 'GND']]], meters: { M1: ['VDC', 'V', 'A', 'GND'], M3: ['MA', 'mA', 'VCC', 'A'] },
    steps: T2(['ثبّت مقاومة 1kΩ بين عمودين على الشبكة، وصِل طرفها الثاني بخط الأرضي.', 'صِل الملتيميتر M3 (UT139A) على التوالي بين خط +V وطرف المقاومة الأول (منفذ mAµA، القرص على mA، تيار مستمر).', 'صِل M1 على التوازي مع المقاومة (منفذ V، القرص على V⎓).', 'شغّل مصدر المنضدة على 10V ثم المحاكاة، وسجّل V وI.', 'غيّر جهد المصدر (5، 15 V) وكرر، ثم ارسم V مقابل I.'],
      ['Place a 1 kΩ resistor between two columns; return its far end to the ground rail.', 'Insert meter M3 (UT139A) in series between the +V rail and the resistor (mAµA jack, dial on mA, DC).', 'Put M1 across the resistor (V jack, V⎓).', 'Set the bench supply to 10 V, run, record V and I.', 'Repeat at 5 and 15 V and plot V against I.']),
    measure: T2('M1 يقرأ الجهد على المقاومة وM3 التيار المار فيها بدقة 0.01 mA. الميل V/I يساوي R.', 'M1 reads the resistor voltage, M3 its current to 0.01 mA; the slope V/I equals R.'), laws: ['V = I · R', 'I = V / R', 'P = V · I'],
    expect: [{ l: T2('التيار في R1', 'Current in R1'), u: 'A', el: 'R1', f: 'Imean', v: (p, c) => c.V / p.R1.R, tol: 0.02 }, { l: T2('الجهد على R1', 'Voltage across R1'), u: 'V', el: 'R1', f: 'Vmean', v: (p, c) => c.V, tol: 0.02 }],
    mistakes: T2(['توصيل جهاز قياس التيار على التوازي فيُحدث قصرًا ويحرق فيوزه.', 'نسيان نقل المجس الأحمر إلى منفذ التيار (mAµA) قبل قياس التيار.'], ['Connecting the ammeter in parallel: a short circuit that blows its fuse.', 'Forgetting to move the red lead to the current jack (mAµA) before measuring current.']),
    qs: [{ q: T2('إذا ضاعفنا الجهد على مقاومة ثابتة، ماذا يحدث للتيار؟', 'If the voltage across a fixed resistor doubles, what happens to the current?'), a: T2('يتضاعف التيار لأن I = V/R والمقاومة ثابتة.', 'It doubles, since I = V/R with R constant.') },
      { q: T2('ما القدرة المستهلكة في 1kΩ عند 10V؟', 'Power in 1 kΩ at 10 V?'), a: T2('P = V²/R = 100/1000 = 0.1 W.', 'P = V²/R = 100/1000 = 0.1 W.') }],
    sch: () => ring({ t: 'BAT', l: '10 V' }, [{ t: 'A', l: 'M3' }], { t: 'R', l: 'R1 1kΩ' }) },

  { id: 'series', cat: 'dc', lvl: 1, t: T2('دائرة التوالي', 'Series circuit'), goal: T2('التحقق من أن التيار واحد في كل العناصر وأن مجموع الجهود يساوي جهد المصدر.', 'Show that the current is common and the voltages add up to the source (KVL).'),
    ps: [12, 0.5], parts: [['R1', 'R', { R: 1000 }, ['VCC', 'A']], ['R2', 'R', { R: 2200 }, ['A', 'B']], ['R3', 'R', { R: 3300 }, ['B', 'GND']]], meters: { M1: ['VDC', 'V', 'A', 'B'] },
    steps: T2(['ركّب R1=1kΩ وR2=2.2kΩ وR3=3.3kΩ متتالية بين +12V والأرضي.', 'قِس الجهد على كل مقاومة بنقل مجسي M1 إلى طرفيها.', 'اجمع الجهود الثلاثة وقارن المجموع بجهد المصدر.'], ['Chain R1 = 1 kΩ, R2 = 2.2 kΩ and R3 = 3.3 kΩ between +12 V and ground.', 'Measure each resistor voltage by moving M1 across it.', 'Add the three voltages and compare with the supply.']),
    measure: T2('M1 موصول على R2؛ انقله إلى R1 ثم R3.', 'M1 starts across R2; move it to R1 then R3.'), laws: ['R_T = R1 + R2 + R3', 'I = V / R_T', 'V_S = V1 + V2 + V3 (KVL)', 'Vn = I · Rn'],
    expect: [{ l: T2('التيار المشترك', 'Common current'), u: 'A', el: 'R1', f: 'Imean', v: (p, c) => c.V / (p.R1.R + p.R2.R + p.R3.R), tol: 0.02 },
      { l: T2('الجهد على R2', 'Voltage on R2'), u: 'V', el: 'R2', f: 'Vmean', v: (p, c) => c.V * p.R2.R / (p.R1.R + p.R2.R + p.R3.R), tol: 0.02 },
      { l: T2('الجهد على R3', 'Voltage on R3'), u: 'V', el: 'R3', f: 'Vmean', v: (p, c) => c.V * p.R3.R / (p.R1.R + p.R2.R + p.R3.R), tol: 0.02 }],
    mistakes: T2(['قياس الجهد بين طرف المقاومة والأرضي بدل طرفيها.', 'توقع أن المقاومة الأكبر يمر بها تيار أقل في التوالي.'], ['Measuring from one end to ground instead of across the resistor.', 'Expecting the larger resistor to carry less current in series.']),
    qs: [{ q: T2('أي المقاومات عليها أكبر جهد؟ ولماذا؟', 'Which resistor has the largest voltage, and why?'), a: T2('R3=3.3kΩ، لأن الجهد يتناسب مع المقاومة والتيار واحد.', 'R3 = 3.3 kΩ: voltage is proportional to resistance when current is common.') }],
    sch: () => ring({ t: 'BAT', l: '12 V' }, [{ t: 'R', l: 'R1 1k' }, { t: 'R', l: 'R2 2.2k' }], { t: 'R', l: 'R3 3.3k' }) },

  { id: 'parallel', cat: 'dc', lvl: 1, t: T2('دائرة التوازي', 'Parallel circuit'), goal: T2('التحقق من أن الجهد واحد على الفروع وأن التيار الكلي مجموع تيارات الفروع.', 'Show that the voltage is common and branch currents add up (KCL).'),
    ps: [12, 0.5], parts: [['R1', 'R', { R: 1000 }, ['N', 'GND']], ['R2', 'R', { R: 2200 }, ['N', 'GND']], ['R3', 'R', { R: 4700 }, ['N', 'GND']]], meters: { M3: ['MA', 'mA', 'VCC', 'N'], M1: ['VDC', 'V', 'N', 'GND'] },
    steps: T2(['ركّب ثلاث مقاومات 1k و2.2k و4.7k بين نقطة مشتركة N والأرضي.', 'صِل M3 (UT139A على mA، منفذ mAµA) على التوالي بين +12V والنقطة N لقياس التيار الكلي.', 'قِس الجهد على الفروع بـ M1، ثم احسب تيار كل فرع.'], ['Place 1 k, 2.2 k and 4.7 k between a common node N and ground.', 'Insert M3 (UT139A on mA, mAµA jack) between +12 V and N for the total current.', 'Measure the branch voltage with M1 and compute each branch current.']),
    measure: T2('M3 يقرأ التيار الكلي، وM1 جهد الفروع.', 'M3 reads the total current, M1 the branch voltage.'), laws: ['1/R_T = 1/R1 + 1/R2 + 1/R3', 'I_T = I1 + I2 + I3 (KCL)', 'In = V / Rn'],
    expect: [{ l: T2('تيار R1', 'I(R1)'), u: 'A', el: 'R1', f: 'Imean', v: (p, c) => c.V / p.R1.R, tol: 0.02 }, { l: T2('تيار R2', 'I(R2)'), u: 'A', el: 'R2', f: 'Imean', v: (p, c) => c.V / p.R2.R, tol: 0.02 },
      { l: T2('تيار R3', 'I(R3)'), u: 'A', el: 'R3', f: 'Imean', v: (p, c) => c.V / p.R3.R, tol: 0.02 }],
    mistakes: T2(['ظن أن المقاومة الكلية أكبر من أصغر فرع؛ هي دائمًا أصغر منه.', 'فصل فرع والقراءة لم تتغير لأن المقياس على الفرع الخطأ.'], ['Thinking the total resistance exceeds the smallest branch — it is always smaller.', 'Removing a branch and reading the wrong one.']),
    qs: [{ q: T2('احسب المقاومة الكلية.', 'Compute the total resistance.'), a: T2('1/(1/1000+1/2200+1/4700) ≈ 599 Ω.', '1/(1/1000+1/2200+1/4700) ≈ 599 Ω.') }],
    sch: () => par({ t: 'BAT', l: '12 V' }, [{ t: 'R', l: 'R1 1k' }, { t: 'R', l: 'R2 2.2k' }, { t: 'R', l: 'R3 4.7k' }]) },

  { id: 'seriesParallel', cat: 'dc', lvl: 2, t: T2('دائرة التوالي والتوازي', 'Series–parallel circuit'), goal: T2('تبسيط دائرة مركبة وحساب التيارات والجهود فيها.', 'Reduce a combined circuit and find its currents and voltages.'),
    ps: [12, 0.5], parts: [['R1', 'R', { R: 1000 }, ['VCC', 'A']], ['R2', 'R', { R: 2200 }, ['A', 'GND']], ['R3', 'R', { R: 3300 }, ['A', 'GND']]], meters: { M1: ['VDC', 'V', 'A', 'GND'] },
    steps: T2(['ركّب R1=1kΩ من +12V إلى النقطة A.', 'ركّب R2=2.2kΩ وR3=3.3kΩ على التوازي من A إلى الأرضي.', 'قِس جهد A ثم احسب التيارات.'], ['R1 = 1 kΩ from +12 V to node A.', 'R2 = 2.2 kΩ and R3 = 3.3 kΩ in parallel from A to ground.', 'Measure V(A) and compute the currents.']),
    measure: T2('M1 يقيس جهد العقدة A.', 'M1 measures node A.'), laws: ['R23 = R2·R3/(R2+R3)', 'R_T = R1 + R23', 'V_A = V · R23 / R_T'],
    expect: [{ l: T2('جهد العقدة A', 'Node A voltage'), u: 'V', el: 'R2', f: 'Vmean', v: (p, c) => { const r = p.R2.R * p.R3.R / (p.R2.R + p.R3.R); return c.V * r / (p.R1.R + r); }, tol: 0.02 },
      { l: T2('التيار الكلي', 'Total current'), u: 'A', el: 'R1', f: 'Imean', v: (p, c) => c.V / (p.R1.R + p.R2.R * p.R3.R / (p.R2.R + p.R3.R)), tol: 0.02 }],
    mistakes: T2(['جمع R1 مع R2 مباشرة متجاهلًا R3 الموازية لها.'], ['Adding R1 and R2 directly, ignoring R3 in parallel.']),
    qs: [{ q: T2('ما المقاومة المكافئة للدائرة؟', 'Equivalent resistance?'), a: T2('1k + (2.2k‖3.3k) = 1k + 1.32k = 2.32 kΩ.', '1 k + (2.2 k ‖ 3.3 k) = 2.32 kΩ.') }] },

  { id: 'vdiv', cat: 'dc', lvl: 1, t: T2('دائرة تقسيم الجهد', 'Voltage divider'), goal: T2('قياس جهد الخرج ومقارنته بقانون مقسم الجهد.', 'Measure the output and compare with the divider rule.'),
    ps: [15, 0.5], parts: [['R1', 'R', { R: 1000 }, ['VCC', 'OUT']], ['R2', 'R', { R: 2200 }, ['OUT', 'GND']]], meters: { M1: ['VDC', 'V', 'OUT', 'GND'] },
    steps: T2(['ركّب R1=1kΩ وR2=2.2kΩ على التوالي بين +15V والأرضي.', 'قِس الجهد على R2 (نقطة الخرج).', 'جرّب قيمًا أخرى لـ R2 ولاحظ تغير الخرج.'], ['Series R1 = 1 kΩ and R2 = 2.2 kΩ between +15 V and ground.', 'Measure across R2 (the output).', 'Try other R2 values and watch the output.']),
    measure: T2('M1 على R2.', 'M1 across R2.'), laws: ['Vout = Vin · R2 / (R1 + R2)'],
    expect: [{ l: T2('جهد الخرج', 'Output voltage'), u: 'V', el: 'R2', f: 'Vmean', v: (p, c) => c.V * p.R2.R / (p.R1.R + p.R2.R), tol: 0.02 }],
    mistakes: T2(['تحميل الخرج بحمل صغير المقاومة فينخفض الجهد عن المحسوب.'], ['Loading the output with a low resistance, pulling it below the computed value.']),
    qs: [{ q: T2('ما قيمة R2 التي تعطي 5V من 15V مع R1=1k؟', 'Which R2 gives 5 V from 15 V with R1 = 1 k?'), a: T2('500Ω، لأن 15·R2/(1000+R2)=5.', '500 Ω, since 15·R2/(1000+R2) = 5.') }],
    sch: () => ring({ t: 'BAT', l: '15 V' }, [{ t: 'R', l: 'R1 1k' }], { t: 'R', l: 'R2 2.2k' }) },

  { id: 'cdiv', cat: 'dc', lvl: 2, t: T2('دائرة تقسيم التيار', 'Current divider'), goal: T2('توزيع التيار بين فرعين متوازيين بنسبة عكسية لمقاومتيهما.', 'Split a current between two branches in inverse proportion to resistance.'),
    ps: [10, 0.5], parts: [['R1', 'R', { R: 1000 }, ['VCC', 'A']], ['R2', 'R', { R: 1000 }, ['A', 'GND']], ['R3', 'R', { R: 3300 }, ['A', 'GND']]],
    steps: T2(['ركّب R1=1kΩ من +10V إلى A، ثم R2=1kΩ وR3=3.3kΩ متوازيتين من A إلى الأرضي.', 'قِس تيار كل فرع بإدخال الملتيميتر على التوالي معه.'], ['R1 = 1 kΩ from +10 V to A; R2 = 1 kΩ and R3 = 3.3 kΩ in parallel from A to ground.', 'Measure each branch current with the meter in series.']),
    measure: T2('اختر المقاومة لترى تيارها في الخصائص، أو أدخل M2 على التوالي.', 'Select a resistor to read its current, or insert M2 in series.'), laws: ['I2 = I_T · R3 / (R2 + R3)', 'I3 = I_T · R2 / (R2 + R3)'],
    expect: [{ l: T2('تيار R2', 'I(R2)'), u: 'A', el: 'R2', f: 'Imean', v: (p, c) => { const rp = p.R2.R * p.R3.R / (p.R2.R + p.R3.R), it = c.V / (p.R1.R + rp); return it * p.R3.R / (p.R2.R + p.R3.R); }, tol: 0.02 },
      { l: T2('تيار R3', 'I(R3)'), u: 'A', el: 'R3', f: 'Imean', v: (p, c) => { const rp = p.R2.R * p.R3.R / (p.R2.R + p.R3.R), it = c.V / (p.R1.R + rp); return it * p.R2.R / (p.R2.R + p.R3.R); }, tol: 0.02 }],
    mistakes: T2(['عكس النسبة: الفرع ذو المقاومة الأصغر يأخذ التيار الأكبر.'], ['Inverting the ratio: the smaller resistance takes the larger current.']),
    qs: [{ q: T2('أي الفرعين يمر به تيار أكبر؟', 'Which branch carries more current?'), a: T2('R2=1kΩ لأنها الأصغر.', 'R2 = 1 kΩ, the smaller one.') }] },

  { id: 'kirchhoff', cat: 'dc', lvl: 2, t: T2('قوانين كيرشوف (مصدران)', "Kirchhoff's laws (two sources)"), goal: T2('تطبيق KCL وKVL على دائرة بمصدرين وحساب جهد العقدة.', 'Apply KCL and KVL to a two-source circuit and find the node voltage.'),
    ps: [12, 0.5], ps2: [5, 0.5], parts: [['R1', 'R', { R: 1000 }, ['VCC', 'X']], ['R2', 'R', { R: 2200 }, ['V2', 'X']], ['R3', 'R', { R: 3300 }, ['X', 'GND']]], meters: { M1: ['VDC', 'V', 'X', 'GND'] },
    steps: T2(['القناة 1 على 12V والقناة 2 على 5V، والطرفان السالبان على الأرضي.', 'R1=1kΩ من 12V إلى X، وR2=2.2kΩ من 5V إلى X، وR3=3.3kΩ من X إلى الأرضي.', 'قِس جهد X وتيار كل مقاومة، وتحقق أن مجموع التيارات الداخلة إلى X صفر.'], ['Channel 1 at 12 V, channel 2 at 5 V, negatives to ground.', 'R1 = 1 kΩ from 12 V to X, R2 = 2.2 kΩ from 5 V to X, R3 = 3.3 kΩ from X to ground.', 'Measure V(X) and each current; check that the currents into X sum to zero.']),
    measure: T2('M1 يقيس جهد العقدة X.', 'M1 measures node X.'), laws: ['ΣI(عقدة) = 0  (KCL)', 'ΣV(حلقة) = 0  (KVL)', 'Vx = (V1/R1 + V2/R2) / (1/R1 + 1/R2 + 1/R3)'],
    expect: [{ l: T2('جهد العقدة X', 'Node X'), u: 'V', el: 'R3', f: 'Vmean', v: (p, c) => (c.V / p.R1.R + c.V2 / p.R2.R) / (1 / p.R1.R + 1 / p.R2.R + 1 / p.R3.R), tol: 0.02 },
      { l: T2('تيار R2 (سالب: يخرج من X نحو المصدر 5V)', 'I(R2) (negative: flows from X into the 5 V source)'), u: 'A', el: 'R2', f: 'Imean', v: (p, c) => (c.V2 - (c.V / p.R1.R + c.V2 / p.R2.R) / (1 / p.R1.R + 1 / p.R2.R + 1 / p.R3.R)) / p.R2.R, tol: 0.03 }],
    mistakes: T2(['تجاهل إشارة التيار: التيار في R2 يعكس اتجاهه لأن جهد X أعلى من 5V.'], ['Ignoring sign: the R2 current reverses because V(X) exceeds 5 V.']),
    qs: [{ q: T2('لماذا يدخل تيار إلى المصدر 5V؟', 'Why does current flow into the 5 V source?'), a: T2('لأن جهد X (≈8.1V) أعلى من 5V فيتجه التيار من X نحو المصدر، وهو هنا يُشحن ولا يغذي.', 'V(X) ≈ 8.1 V exceeds 5 V, so current flows from X into that source — it absorbs power.') }] },

  { id: 'power', cat: 'dc', lvl: 1, t: T2('دائرة قياس القدرة', 'Measuring power'), goal: T2('حساب القدرة من الجهد والتيار والتأكد من القدرة المقننة للمقاومة.', 'Find power from V and I and check the resistor rating.'),
    ps: [12, 0.5], parts: [['R1', 'R2W', { R: 100 }, ['A', 'GND']]], meters: { M3: ['MA', 'mA', 'VCC', 'A'], M1: ['VDC', 'V', 'A', 'GND'] },
    steps: T2(['ركّب مقاومة قدرة 100Ω/2W بين النقطة A والأرضي.', 'M3 (UT139A على mA) على التوالي من +12V إلى A، وM1 على المقاومة.', 'احسب P = V·I وقارنها بالقدرة المقننة 2W.'], ['A 100 Ω / 2 W resistor from A to ground.', 'M3 (UT139A on mA) in series from +12 V to A, M1 across the resistor.', 'Compute P = V·I and compare with the 2 W rating.']),
    measure: T2('القدرة = قراءة M1 × قراءة M3.', 'Power = M1 reading × M3 reading.'), laws: ['P = V · I', 'P = I² · R', 'P = V² / R'],
    expect: [{ l: T2('القدرة في R1', 'Power in R1'), u: 'W', el: 'R1', f: 'P', v: (p, c) => c.V * c.V / p.R1.R, tol: 0.03 }],
    mistakes: T2(['استخدام مقاومة 0.25W هنا: تُستهلك 1.44W فتحترق.'], ['Using a 0.25 W resistor here: 1.44 W would burn it.']),
    qs: [{ q: T2('ما أقل قدرة مقننة آمنة لهذه المقاومة؟', 'Smallest safe rating?'), a: T2('ضعف القدرة المحسوبة على الأقل: نحو 3W، و2W هنا على الحد.', 'At least twice the computed power, about 3 W; 2 W is marginal.') }],
    sch: () => ring({ t: 'BAT', l: '12 V' }, [{ t: 'A', l: 'M3' }], { t: 'R', l: 'R1 100Ω 2W' }) },

  { id: 'rc', cat: 'ac', lvl: 2, t: T2('دائرة RC (مرشح تمرير منخفض)', 'RC circuit (low-pass)'), goal: T2('قياس جهد المكثف مع التردد ومقارنته بالممانعة السعوية.', 'Measure the capacitor voltage against frequency and compare with reactance.'),
    fg: { kind: 'sine', f: 1000, vpp: 4 }, parts: [['R1', 'R', { R: 1000 }, ['FG', 'OUT']], ['C1', 'CC', { C: 100e-9 }, ['OUT', 'GND']]], scope: { tdiv: 250e-6, ch: [['FG', 1], ['OUT', 1]] },
    steps: T2(['مولد الإشارات: جيبية 1kHz و4Vpp.', 'R1=1kΩ من المولد إلى OUT، وC1=100nF من OUT إلى الأرضي.', 'CH1 على الدخل وCH2 على المكثف؛ قِس Pk-Pk وفرق الطور.', 'غيّر التردد (100Hz، 1.6kHz، 10kHz) ولاحظ انخفاض الخرج.'], ['Generator: sine 1 kHz, 4 Vpp.', 'R1 = 1 kΩ from the generator to OUT, C1 = 100 nF from OUT to ground.', 'CH1 on the input, CH2 on the capacitor; read Pk-Pk and phase.', 'Change the frequency (100 Hz, 1.6 kHz, 10 kHz) and watch the output fall.']),
    measure: T2('الأوسيلسكوب: الدخل على CH1 والخرج على CH2.', 'Scope: input on CH1, output on CH2.'), laws: ['Xc = 1 / (2πfC)', 'fc = 1 / (2πRC)', 'Vc = Vs · Xc / √(R² + Xc²)'],
    expect: [{ l: T2('جهد المكثف (فعال)', 'Capacitor voltage (rms)'), u: 'V', el: 'C1', f: 'Vrms', v: (p, c) => { const X = fq(c.f, p.C1.C), R = p.R1.R + RS_FG; return c.Vs * X / Math.hypot(R, X); }, tol: 0.04 }],
    mistakes: T2(['نسيان مقاومة خرج المولد (50Ω) في الحساب الدقيق.', 'قراءة الجهد بالملتيميتر على تردد عالٍ خارج نطاقه.'], ['Forgetting the generator\'s 50 Ω output resistance.', 'Reading high-frequency AC with a multimeter outside its band.']),
    qs: [{ q: T2('ما تردد القطع؟', 'Cut-off frequency?'), a: T2('fc = 1/(2π·1k·100n) ≈ 1.59 kHz (نحو 1.52 kHz مع 50Ω المولد).', 'fc = 1/(2π·1 k·100 n) ≈ 1.59 kHz (about 1.52 kHz with the 50 Ω source).') }],
    sch: () => ring({ t: 'AC', l: '1 kHz 4Vpp' }, [{ t: 'R', l: 'R1 1k' }], { t: 'C', l: 'C1 100n' }) },

  { id: 'rl', cat: 'ac', lvl: 2, t: T2('دائرة RL', 'RL circuit'), goal: T2('قياس جهدي المقاومة والملف ومقارنتهما بالممانعة الحثية.', 'Measure the resistor and inductor voltages against inductive reactance.'),
    fg: { kind: 'sine', f: 10000, vpp: 4 }, parts: [['R1', 'R', { R: 1000 }, ['FG', 'A']], ['L1', 'L', { L: 10e-3, Rdc: 0 }, ['A', 'GND']]], scope: { tdiv: 25e-6, ch: [['FG', 1], ['A', 1]] },
    steps: T2(['مولد الإشارات: جيبية 10kHz و4Vpp.', 'R1=1kΩ من المولد إلى A، والملف L1=10mH من A إلى الأرضي.', 'قِس جهد الملف على CH2 وفرق الطور مع الدخل.'], ['Generator: sine 10 kHz, 4 Vpp.', 'R1 = 1 kΩ from the generator to A, L1 = 10 mH from A to ground.', 'Read the inductor voltage on CH2 and its phase lead.']),
    measure: T2('الأوسيلسكوب CH1 الدخل، CH2 الملف.', 'Scope CH1 input, CH2 inductor.'), laws: ['XL = 2πfL', 'Z = √(R² + XL²)', 'φ = atan(XL / R)'],
    expect: [{ l: T2('جهد الملف (فعال)', 'Inductor voltage (rms)'), u: 'V', el: 'L1', f: 'Vrms', v: (p, c) => { const X = fl(c.f, p.L1.L), R = p.R1.R + RS_FG; return c.Vs * X / Math.hypot(R, X); }, tol: 0.04 },
      { l: T2('جهد المقاومة (فعال)', 'Resistor voltage (rms)'), u: 'V', el: 'R1', f: 'Vrms', v: (p, c) => { const X = fl(c.f, p.L1.L), R = p.R1.R + RS_FG; return c.Vs * p.R1.R / Math.hypot(R, X); }, tol: 0.04 }],
    mistakes: T2(['جمع جهدي R وL جمعًا جبريًا؛ الجمع اتجاهي لأن بينهما 90°.'], ['Adding VR and VL arithmetically — they are 90° apart, so add as vectors.']),
    qs: [{ q: T2('لماذا مجموع VR وVL أكبر من جهد المصدر؟', 'Why does VR + VL exceed the source?'), a: T2('لأنهما متعامدان؛ المصدر = √(VR² + VL²).', 'They are in quadrature: Vs = √(VR² + VL²).') }],
    sch: () => ring({ t: 'AC', l: '10 kHz' }, [{ t: 'R', l: 'R1 1k' }], { t: 'L', l: 'L1 10mH' }) },

  { id: 'rlc', cat: 'ac', lvl: 3, t: T2('دائرة RLC على التوالي', 'Series RLC circuit'), goal: T2('حساب الممانعة الكلية وجهود العناصر خارج الرنين.', 'Find the impedance and element voltages away from resonance.'),
    fg: { kind: 'sine', f: 2000, vpp: 2 }, parts: [['R1', 'R', { R: 100 }, ['FG', 'A']], ['L1', 'L', { L: 10e-3, Rdc: 0 }, ['A', 'B']], ['C1', 'CC', { C: 100e-9 }, ['B', 'GND']]], scope: { tdiv: 1e-4, ch: [['FG', 0.5], ['B', 0.5]] },
    steps: T2(['مولد الإشارات: جيبية 2kHz و2Vpp.', 'على التوالي: R1=100Ω ثم L1=10mH ثم C1=100nF إلى الأرضي.', 'قِس جهد المكثف وجهد المقاومة واحسب التيار.'], ['Generator: sine 2 kHz, 2 Vpp.', 'In series: R1 = 100 Ω, L1 = 10 mH, C1 = 100 nF to ground.', 'Measure the capacitor and resistor voltages; compute the current.']),
    measure: T2('CH2 على المكثف.', 'CH2 across the capacitor.'), laws: ['Z = √(R² + (XL − XC)²)', 'I = V / Z', 'f0 = 1 / (2π√(LC))'],
    expect: [{ l: T2('جهد المكثف (فعال)', 'Capacitor voltage (rms)'), u: 'V', el: 'C1', f: 'Vrms', v: (p, c) => { const X = fl(c.f, p.L1.L) - fq(c.f, p.C1.C); return c.Vs / Math.hypot(p.R1.R + RS_FG, X) * fq(c.f, p.C1.C); }, tol: 0.05 },
      { l: T2('جهد المقاومة (فعال)', 'Resistor voltage (rms)'), u: 'V', el: 'R1', f: 'Vrms', v: (p, c) => { const X = fl(c.f, p.L1.L) - fq(c.f, p.C1.C); return c.Vs / Math.hypot(p.R1.R + RS_FG, X) * p.R1.R; }, tol: 0.05 }],
    mistakes: T2(['استخدام XL + XC بدل الفرق بينهما.'], ['Using XL + XC instead of their difference.']),
    qs: [{ q: T2('هل الدائرة حثية أم سعوية عند 2kHz؟', 'Inductive or capacitive at 2 kHz?'), a: T2('سعوية، لأن XC≈796Ω أكبر من XL≈126Ω.', 'Capacitive: XC ≈ 796 Ω exceeds XL ≈ 126 Ω.') }],
    sch: () => ring({ t: 'AC', l: '2 kHz' }, [{ t: 'R', l: 'R1 100Ω' }, { t: 'L', l: 'L1 10mH' }], { t: 'C', l: 'C1 100n' }) },

  { id: 'rcCharge', cat: 'ac', lvl: 2, t: T2('شحن وتفريغ المكثف', 'Capacitor charge and discharge'), goal: T2('مشاهدة منحنى الشحن الأسي وقياس ثابت الزمن τ = RC.', 'Watch the exponential charge and measure τ = RC.'),
    fg: { kind: 'square', f: 10, vpp: 5, offs: 2.5 }, parts: [['R1', 'R', { R: 1000 }, ['FG', 'OUT']], ['C1', 'CE', { C: 10e-6 }, ['OUT', 'GND']]], scope: { tdiv: 0.01, ch: [['FG', 1], ['OUT', 1]] },
    steps: T2(['مولد الإشارات: موجة مربعة 10Hz بين 0 و5V (5Vpp وإزاحة 2.5V).', 'R1=1kΩ من المولد إلى OUT، وC1=10µF (الموجب على OUT) إلى الأرضي.', 'CH2 على المكثف؛ استخدم المؤشرات لقياس الزمن حتى 63% من 5V.'], ['Generator: 10 Hz square between 0 and 5 V (5 Vpp, 2.5 V offset).', 'R1 = 1 kΩ from the generator to OUT, C1 = 10 µF (+ on OUT) to ground.', 'CH2 on the capacitor; use cursors for the time to 63 % of 5 V.']),
    measure: T2('المؤشرات الزمنية على CH2.', 'Time cursors on CH2.'), laws: ['τ = R · C', 'v(t) = V(1 − e^(−t/τ))  شحن/charge', 'v(t) = V·e^(−t/τ)  تفريغ/discharge'],
    expect: [{ l: T2('أعلى جهد للمكثف', 'Capacitor peak'), u: 'V', el: 'C1', f: 'Vmax', v: (p, c) => { const x = (0.5 / c.f) / ((p.R1.R + RS_FG) * p.C1.C); return 5 / (1 + Math.exp(-x)); }, tol: 0.03 }],
    mistakes: T2(['عكس قطبية المكثف الإلكتروليتي.', 'نصف دورة أقصر من 5τ فلا يكتمل الشحن.'], ['Reversing the electrolytic\'s polarity.', 'A half period shorter than 5τ, so the charge never completes.']),
    qs: [{ q: T2('كم τ هنا؟ وبعد كم يكتمل الشحن عمليًا؟', 'What is τ, and when is the charge practically complete?'), a: T2('τ = 1k × 10µ = 10ms، ويكتمل بعد نحو 5τ = 50ms.', 'τ = 1 k × 10 µ = 10 ms; practically complete after 5τ = 50 ms.') }],
    sch: () => ring({ t: 'SQ', l: '10 Hz 0–5V' }, [{ t: 'R', l: 'R1 1k' }], { t: 'CE', l: 'C1 10µ' }) },

  { id: 'halfwave', cat: 'semi', lvl: 2, t: T2('تقويم نصف الموجة', 'Half-wave rectifier'), goal: T2('مشاهدة الخرج المقوّم وقياس قيمته القصوى والمتوسطة.', 'Observe the rectified output; measure its peak and average.'),
    ac: { v: 12, f: 60 }, parts: [['D1', 'D4007', {}, ['ACa', 'OUT']], ['R1', 'R', { R: 1000 }, ['OUT', 'GND']]], scope: { tdiv: 5e-3, ch: [['ACa', 5], ['OUT', 5]] },
    steps: T2(['المصدر المتردد المعزول على 12V 60Hz، وطرفه الثاني على الأرضي.', 'دايود 1N4007 (الأنود من المصدر) ثم حمل 1kΩ إلى الأرضي.', 'CH1 على الدخل وCH2 على الحمل؛ لاحظ اختفاء النصف السالب.'], ['Isolated AC supply at 12 V 60 Hz, second terminal to ground.', '1N4007 (anode from the supply) then a 1 kΩ load to ground.', 'CH1 on the input, CH2 on the load; the negative half disappears.']),
    measure: T2('CH2 على الحمل؛ M1 على V⎓ يقرأ المتوسط.', 'CH2 on the load; M1 on V⎓ reads the average.'), laws: ['Vp(out) ≈ √2·Vrms − VF', 'Vdc ≈ Vp(out) / π'],
    expect: [{ l: T2('الجهد الأقصى على الحمل', 'Load peak'), u: 'V', el: 'R1', f: 'Vmax', v: (p, c) => c.Vac * Math.SQRT2 - VT_DIODE, tol: 0.03 }, { l: T2('الجهد المتوسط', 'Average'), u: 'V', el: 'R1', f: 'Vmean', v: (p, c) => (c.Vac * Math.SQRT2 - VT_DIODE) / Math.PI, tol: 0.06 }],
    mistakes: T2(['عكس الدايود فيظهر النصف السالب بدل الموجب.', 'قياس المتوسط بوضع V~ بدل V⎓.'], ['Reversing the diode: the negative half appears instead.', 'Reading the average on V~ instead of V⎓.']),
    qs: [{ q: T2('ما تردد التموج في نصف الموجة؟', 'Ripple frequency of a half-wave rectifier?'), a: T2('مثل تردد المصدر: 60Hz.', 'Same as the supply: 60 Hz.') }],
    sch: () => ring({ t: 'AC', l: '12 V 60 Hz' }, [{ t: 'D', l: 'D1 1N4007' }], { t: 'R', l: 'R1 1k' }) },

  { id: 'fullwave', cat: 'semi', lvl: 2, t: T2('تقويم الموجة الكاملة (القنطرة)', 'Full-wave bridge rectifier'), goal: T2('تقويم نصفي الموجة بقنطرة ومقارنة المتوسط بنصف الموجة.', 'Rectify both halves with a bridge; compare the average with half-wave.'),
    ac: { v: 12, f: 60 }, parts: [['B1', 'BR', {}, ['ACa', 'OUT', 'GND', 'ACb']], ['R1', 'R', { R: 1000 }, ['OUT', 'GND']]], scope: { tdiv: 5e-3, ch: [['OUT', 5]] },
    steps: T2(['صِل طرفي المصدر المتردد المعزول (12V) بطرفي ~ في القنطرة.', 'الحمل 1kΩ بين + و− للقنطرة، والطرف − هو الأرضي.', 'CH1 على الحمل: موجة موجبة بتردد 120Hz.'], ['Connect the isolated 12 V AC supply to the bridge ~ terminals.', '1 kΩ load between bridge + and −; − is ground.', 'CH1 on the load: positive humps at 120 Hz.']),
    measure: T2('CH1 على الحمل، وM1 على V⎓.', 'CH1 on the load, M1 on V⎓.'), laws: ['Vp(out) ≈ √2·Vrms − 2VF', 'Vdc ≈ 2·Vp(out) / π', 'f_ripple = 2·f'],
    expect: [{ l: T2('الجهد الأقصى على الحمل', 'Load peak'), u: 'V', el: 'R1', f: 'Vmax', v: (p, c) => c.Vac * Math.SQRT2 - 2 * VT_DIODE, tol: 0.04 }, { l: T2('الجهد المتوسط', 'Average'), u: 'V', el: 'R1', f: 'Vmean', v: (p, c) => 2 * (c.Vac * Math.SQRT2 - 2 * VT_DIODE) / Math.PI, tol: 0.06 }],
    mistakes: T2(['تأريض طرف من المصدر غير المعزول مع القنطرة يقصر دايودًا.', 'توصيل الحمل بين طرفي ~.'], ['Grounding one side of a non-isolated source with the bridge shorts a diode.', 'Connecting the load across the ~ terminals.']),
    qs: [{ q: T2('لماذا ينخفض الجهد الأقصى بمقدار 2VF؟', 'Why is the peak 2VF lower?'), a: T2('لأن التيار يمر في دايودين في كل نصف دورة.', 'Current passes through two diodes in each half cycle.') }] },

  { id: 'capFilter', cat: 'semi', lvl: 2, t: T2('مرشح المكثف وقياس التموج', 'Capacitor filter and ripple'), goal: T2('تنعيم خرج القنطرة بمكثف وقياس جهد التموج.', 'Smooth the bridge output with a capacitor and measure the ripple.'),
    ac: { v: 12, f: 60 }, parts: [['B1', 'BR', {}, ['ACa', 'OUT', 'GND', 'ACb']], ['C1', 'CE', { C: 100e-6 }, ['OUT', 'GND']], ['R1', 'R', { R: 1000 }, ['OUT', 'GND']]], scope: { tdiv: 5e-3, ch: [['OUT', 5]] },
    steps: T2(['ابنِ القنطرة والحمل كما في التجربة السابقة.', 'أضف مكثفًا 100µF موازيًا للحمل (الموجب على +).', 'اجعل CH1 بقرن AC و0.5V/div لرؤية التموج وقِس Pk-Pk.'], ['Build the bridge and load as before.', 'Add 100 µF across the load (+ to +).', 'Set CH1 to AC coupling, 0.5 V/div, and read Pk-Pk.']),
    measure: T2('Pk-Pk على CH1 بقرن AC.', 'Pk-Pk on CH1 with AC coupling.'), laws: ['Vr(pp) ≈ I_load / (2·f·C)', 'Vdc ≈ Vp − Vr/2'],
    expect: [{ l: T2('جهد التموج Pk-Pk', 'Ripple Pk-Pk'), u: 'V', el: 'R1', f: s => s.Vmax - s.Vmin, v: (p, c) => (c.Vac * Math.SQRT2 - 2 * VT_DIODE) / (2 * c.fac * p.R1.R * p.C1.C), tol: 0.3 },
      { l: T2('الجهد المتوسط', 'Average'), u: 'V', el: 'R1', f: 'Vmean', v: (p, c) => { const vp = c.Vac * Math.SQRT2 - 2 * VT_DIODE; return vp - vp / (4 * c.fac * p.R1.R * p.C1.C); }, tol: 0.05 }],
    mistakes: T2(['عكس قطبية المكثف الإلكتروليتي.', 'مكثف صغير فيبقى التموج كبيرًا.'], ['Reversing the electrolytic\'s polarity.', 'Too small a capacitor, leaving large ripple.']),
    qs: [{ q: T2('كيف يتغير التموج إذا ضاعفنا C؟', 'What happens to the ripple if C doubles?'), a: T2('ينخفض إلى النصف تقريبًا.', 'It roughly halves.') }] },

  { id: 'zener', cat: 'semi', lvl: 2, t: T2('منظم جهد بالزينر', 'Zener regulator'), goal: T2('تثبيت جهد الخرج عند Vz رغم تغير الدخل.', 'Hold the output at Vz while the input changes.'),
    ps: [12, 0.5], parts: [['R1', 'R', { R: 470 }, ['VCC', 'OUT']], ['Z1', 'DZ', { BV: 5.1 }, ['GND', 'OUT']]], meters: { M1: ['VDC', 'V', 'OUT', 'GND'] },
    steps: T2(['مقاومة 470Ω من +12V إلى OUT.', 'زينر 5.1V: الكاثود على OUT والأنود على الأرضي (انحياز عكسي).', 'غيّر الجهد من 6 إلى 15V وراقب M1.'], ['470 Ω from +12 V to OUT.', '5.1 V Zener: cathode on OUT, anode to ground (reverse bias).', 'Vary the supply from 6 to 15 V and watch M1.']),
    measure: T2('M1 على الزينر.', 'M1 across the Zener.'), laws: ['Vout ≈ Vz', 'I_R = (Vin − Vz) / R', 'P_Z = Vz · I_Z'],
    expect: [{ l: T2('جهد الخرج Vout', 'Output voltage'), u: 'V', el: 'R1', f: (s, c) => c.V - s.Vmean, v: (p) => p.Z1.BV, tol: 0.04 }],
    mistakes: T2(['تركيب الزينر بانحياز أمامي فيعطي 0.7V فقط.', 'غياب مقاومة التحديد فيحترق الزينر.'], ['Forward-biasing the Zener gives only 0.7 V.', 'No series resistor: the Zener burns.']),
    qs: [{ q: T2('ما قدرة الزينر عند 12V؟', 'Zener power at 12 V?'), a: T2('I = (12−5.1)/470 ≈ 14.7mA، P ≈ 5.1 × 14.7mA ≈ 75mW.', 'I = (12 − 5.1)/470 ≈ 14.7 mA, P ≈ 75 mW.') }],
    sch: () => ring({ t: 'BAT', l: '12 V' }, [{ t: 'R', l: 'R1 470Ω' }], { t: 'Z', l: 'Z1 5.1V' }) },

  { id: 'diodeFwd', cat: 'semi', lvl: 1, t: T2('الدايود في الانحياز الأمامي', 'Diode in forward bias'), goal: T2('قياس جهد الدايود الأمامي وتياره ومقارنتهما بمعادلة شوكلي.', 'Measure a diode\'s forward voltage and current and compare them with the Shockley equation.'),
    ps: [5, 0.5], parts: [['R1', 'R', { R: 1000 }, ['VCC', 'A']], ['D1', 'D4007', {}, ['A', 'GND']]], meters: { M1: ['VDC', 'V', 'A', 'GND'] },
    steps: T2(['مقاومة 1kΩ من +5V إلى نقطة A.', 'دايود 1N4007: الأنود على A والكاثود (الحلقة) على الأرضي.', 'قِس جهد الدايود بـ M1، ثم غيّر جهد المصدر من 1 إلى 10V وسجّل الجهد والتيار.', 'اعكس الدايود ولاحظ أن التيار يكاد ينعدم.'], ['1 kΩ from +5 V to point A.', '1N4007: anode on A, cathode (band) to ground.', 'Measure the diode voltage on M1, then vary the supply from 1 to 10 V and record voltage and current.', 'Reverse the diode: the current almost vanishes.']),
    measure: T2('M1 على الدايود؛ اختر D1 لترى تياره.', 'M1 across the diode; select D1 for its current.'), laws: ['I = IS·(e^(V/(N·VT)) − 1)', 'V_S = I·R + V_D', 'VT = kT/q ≈ 25.85 mV'],
    expect: [{ l: T2('الجهد الأمامي للدايود', 'Diode forward voltage'), u: 'V', el: 'D1', f: 'Vmean', v: (p, c) => diodeOP(c.V, p.R1.R, p.D1).v, tol: 0.02 }, { l: T2('تيار الدايود', 'Diode current'), u: 'A', el: 'D1', f: 'Imean', v: (p, c) => diodeOP(c.V, p.R1.R, p.D1).i, tol: 0.02 }],
    mistakes: T2(['عكس الدايود فلا يمر تيار.', 'غياب المقاومة فيمر تيار كبير يتلف الدايود.'], ['Reversing the diode: no current.', 'No series resistor: a large current destroys the diode.']),
    qs: [{ q: T2('لماذا لا يتضاعف جهد الدايود عندما يتضاعف التيار؟', 'Why does the diode voltage not double when the current doubles?'), a: T2('لأن العلاقة لوغاريتمية: مضاعفة التيار تزيد الجهد بمقدار N·VT·ln2 ≈ 32mV تقريبًا.', 'The relation is logarithmic: doubling the current adds only N·VT·ln 2 ≈ 32 mV.') }],
    sch: () => ring({ t: 'BAT', l: '5 V' }, [{ t: 'R', l: 'R1 1k' }], { t: 'D', l: 'D1 1N4007' }) },

  { id: 'ledBasic', cat: 'semi', lvl: 1, t: T2('تشغيل LED بمقاومة تحديد', 'Driving an LED with a series resistor'), goal: T2('حساب مقاومة التحديد وقياس تيار الـLED وجهده.', 'Size the series resistor and measure the LED current and voltage.'),
    ps: [9, 0.5], parts: [['R1', 'R', { R: 470 }, ['VCC', 'A']], ['LED1', 'LED', {}, ['A', 'GND']]], meters: { M1: ['VDC', 'V', 'A', 'GND'] },
    steps: T2(['مقاومة 470Ω من +9V إلى نقطة A.', 'LED أحمر: الرجل الطويلة (الأنود) على A والقصيرة (الكاثود) على الأرضي.', 'قِس جهد الـLED بـ M1، واختر LED1 لترى تياره.'], ['470 Ω from +9 V to point A.', 'Red LED: long leg (anode) on A, short leg (cathode) to ground.', 'Measure the LED voltage on M1 and select LED1 for its current.']),
    measure: T2('M1 على الـLED.', 'M1 across the LED.'), laws: ['I = (V − VF) / R', 'R = (V − VF) / I_desired', 'P_R = I²·R'],
    expect: [{ l: T2('تيار الـLED', 'LED current'), u: 'A', el: 'LED1', f: 'Imean', v: (p, c) => diodeOP(c.V, p.R1.R, p.LED1).i, tol: 0.02 }, { l: T2('جهد الـLED', 'LED voltage'), u: 'V', el: 'LED1', f: 'Vmean', v: (p, c) => diodeOP(c.V, p.R1.R, p.LED1).v, tol: 0.02 }],
    mistakes: T2(['توصيل الـLED مباشرة بالمصدر بلا مقاومة فيحترق.', 'عكس الأرجل فلا يضيء.'], ['LED straight across the supply without a resistor: it burns out.', 'Legs reversed: it does not light.']),
    qs: [{ q: T2('ما المقاومة اللازمة لتيار 10mA من 9V وVF = 1.9V؟', 'Resistor for 10 mA from 9 V with VF = 1.9 V?'), a: T2('R = (9 − 1.9)/0.01 = 710Ω، فنختار 680Ω أو 750Ω.', 'R = (9 − 1.9)/0.01 = 710 Ω; pick 680 Ω or 750 Ω.') }],
    sch: () => ring({ t: 'BAT', l: '9 V' }, [{ t: 'R', l: 'R1 470Ω' }], { t: 'D', l: 'LED1' }) },

  { id: 'fusedLed', cat: 'app', lvl: 1, t: T2('حماية دائرة بفيوز', 'Protecting a circuit with a fuse'), goal: T2('قياس جهد الفيوز السليم، ومعرفة كيف يُكشف الفيوز المحروق.', 'Measure the drop on a good fuse and learn how a blown one is found.'),
    ps: [9, 0.5], parts: [['F1', 'FUSE', { In: 0.1 }, ['VCC', 'IN']], ['R1', 'R', { R: 470 }, ['IN', 'A']], ['LED1', 'LED', {}, ['A', 'GND']]], meters: { M1: ['VDC', 'V', 'A', 'GND'] },
    steps: T2(['الفيوز أول الخط: من +9V إلى نقطة IN.', 'مقاومة 470Ω من IN إلى A، ثم LED من A إلى الأرضي.', 'قِس جهد الـLED، ثم انقل المجسين إلى طرفي الفيوز: القراءة قريبة من الصفر لأنه سليم.'], ['The fuse comes first: from +9 V to point IN.', '470 Ω from IN to A, then the LED from A to ground.', 'Measure the LED voltage, then move the probes across the fuse: close to zero, because it is good.']),
    measure: T2('M1 على الـLED، ثم على الفيوز.', 'M1 across the LED, then across the fuse.'), laws: ['V_F = I · R_F ≈ 0', 'I = (V − VF) / R', 'I_n > I'],
    expect: [{ l: T2('تيار الدائرة', 'Circuit current'), u: 'A', el: 'LED1', f: 'Imean', v: (p, c) => diodeOP(c.V, p.R1.R + 0.05, p.LED1).i, tol: 0.02 }, { l: T2('جهد الـLED', 'LED voltage'), u: 'V', el: 'LED1', f: 'Vmean', v: (p, c) => diodeOP(c.V, p.R1.R + 0.05, p.LED1).v, tol: 0.02 }],
    mistakes: T2(['وضع الفيوز بعد الحمل: لا يحمي ما قبله من القصر.', 'اختيار فيوز تياره أقل من تيار الدائرة فينصهر في العمل العادي.'], ['Fuse placed after the load: a short before it is not protected.', 'A rating below the circuit current: it melts in normal use.']),
    qs: [{ q: T2('كم يقرأ الفولتميتر على فيوز محروق والمصدر 9V؟', 'What does a voltmeter read across a blown fuse on 9 V?'), a: T2('قريبًا من جهد المصدر، لأن التيار صفر فلا يهبط جهد على بقية العناصر.', 'Close to the supply voltage: with no current, nothing drops on the other parts.') }] },

  { id: 'clipper', cat: 'semi', lvl: 2, t: T2('دائرة القص بالدايود', 'Diode clipper'), goal: T2('قص النصف الموجب من موجة جيبية عند جهد الدايود الأمامي.', 'Clip the positive half of a sine at the diode forward voltage.'),
    ac: { v: 12, f: 60 }, parts: [['R1', 'R', { R: 1000 }, ['ACa', 'OUT']], ['D1', 'D4007', {}, ['OUT', 'GND']]], scope: { tdiv: 5e-3, ch: [['ACa', 5], ['OUT', 5]] },
    steps: T2(['المصدر المتردد المعزول على 12V 60Hz، وطرفه الثاني على الأرضي.', 'مقاومة 1kΩ من المصدر إلى OUT.', 'دايود 1N4007 من OUT إلى الأرضي (الأنود على OUT).', 'CH1 على الدخل وCH2 على OUT؛ لاحظ قص القمة الموجبة.'], ['Isolated AC supply at 12 V 60 Hz, second terminal to ground.', '1 kΩ from the supply to OUT.', '1N4007 from OUT to ground (anode on OUT).', 'CH1 on the input, CH2 on OUT; the positive peak is clipped.']),
    measure: T2('CH2 على OUT: اقرأ Max وMin من MEASURE.', 'CH2 on OUT: read Max and Min from MEASURE.'), laws: ['Vout(max) ≈ VF عند I = (Vp − VF)/R', 'Vout(min) ≈ −Vp', 'Vp = √2 · Vrms'],
    expect: [{ l: T2('أعلى جهد على الخرج', 'Output maximum'), u: 'V', el: 'D1', f: 'Vmax', v: (p, c) => diodeOP(c.Vac * Math.SQRT2, p.R1.R, p.D1).v, tol: 0.03 }, { l: T2('أدنى جهد على الخرج', 'Output minimum'), u: 'V', el: 'D1', f: 'Vmin', v: (p, c) => -c.Vac * Math.SQRT2, tol: 0.03 }],
    mistakes: T2(['عكس الدايود فيُقص النصف السالب بدلًا من الموجب.', 'نسيان مقاومة التوالي فيمر تيار كبير في الدايود.'], ['Reversed diode: the negative half is clipped instead.', 'No series resistor: a large diode current.']),
    qs: [{ q: T2('كيف تقص النصفين معًا؟', 'How do you clip both halves?'), a: T2('بدايودين متعاكسين على التوازي (أو زينرين متعاكسين لمستوى أعلى).', 'With two anti-parallel diodes (or back-to-back Zeners for a higher level).') }],
    sch: () => ring({ t: 'AC', l: '12 V 60 Hz' }, [{ t: 'R', l: 'R1 1k' }], { t: 'D', l: 'D1 1N4007' }) },

  { id: 'bjtSwitch', cat: 'semi', lvl: 2, t: T2('الترانزستور كمفتاح', 'Transistor as a switch'), goal: T2('تشغيل LED بالترانزستور بين القطع والتشبع.', 'Drive an LED with a BJT between cut-off and saturation.'),
    ps: [12, 0.5], parts: [['S1', 'SW', { closed: true }, ['VCC', 'X']], ['RB', 'R', { R: 10000 }, ['X', 'B']], ['Q1', 'BC547', {}, ['C', 'B', 'GND']], ['RC', 'R', { R: 1000 }, ['VCC', 'K']], ['LED1', 'LED', {}, ['K', 'C']]],
    steps: T2(['BC547: الباعث على الأرضي.', 'من +12V: مفتاح S1 ثم مقاومة 10kΩ إلى القاعدة.', 'من +12V: مقاومة 1kΩ ثم LED (الأنود من المقاومة) إلى المجمع.', 'افتح المفتاح وأغلقه ولاحظ الـLED، وقِس VCE في الحالتين.'], ['BC547 emitter to ground.', 'From +12 V: switch S1 then 10 kΩ to the base.', 'From +12 V: 1 kΩ then an LED (anode from the resistor) to the collector.', 'Toggle the switch, watch the LED and measure VCE in both states.']),
    measure: T2('اختر LED1 لترى تياره، وقِس VCE بـ M1.', 'Select LED1 for its current; measure VCE with M1.'), laws: ['IB = (V − VBE) / RB', 'IC(sat) ≈ (V − VF − VCE(sat)) / RC', 'IB > IC(sat) / β  → تشبع/saturation'],
    expect: [{ l: T2('تيار الـLED والمفتاح مغلق', 'LED current, switch closed'), u: 'A', el: 'LED1', f: 'Imean', v: (p, c) => (c.V - 1.95 - 0.1) / p.RC.R, tol: 0.08 }],
    mistakes: T2(['توصيل القاعدة مباشرة بالجهد بلا مقاومة فيحترق الترانزستور.', 'خلط أطراف C-B-E.'], ['Base straight to the supply without a resistor burns the transistor.', 'Mixing up the C-B-E pins.']),
    qs: [{ q: T2('ما أقل β يكفي للتشبع هنا؟', 'Minimum β for saturation here?'), a: T2('IB ≈ 1.13mA وIC ≈ 10mA، فيكفي β > 9.', 'IB ≈ 1.13 mA and IC ≈ 10 mA, so β > 9 suffices.') }] },

  { id: 'bjtBias', cat: 'semi', lvl: 3, t: T2('انحياز الترانزستور (الباعث المشترك)', 'BJT bias (common emitter)'), goal: T2('حساب نقطة التشغيل بمقسم جهد ومقاومة باعث.', 'Find the operating point with a divider and emitter resistor.'),
    ps: [12, 0.5], parts: [['R1', 'R', { R: 47000 }, ['VCC', 'B']], ['R2', 'R', { R: 10000 }, ['B', 'GND']], ['RC', 'R', { R: 2200 }, ['VCC', 'C']], ['RE', 'R', { R: 1000 }, ['E', 'GND']], ['Q1', 'BC547', {}, ['C', 'B', 'E']]], meters: { M1: ['VDC', 'V', 'C', 'GND'] },
    steps: T2(['مقسم الجهد R1=47k وR2=10k يغذي القاعدة.', 'RC=2.2k من +12V إلى المجمع، وRE=1k من الباعث إلى الأرضي.', 'قِس VB وVE وVC، واحسب IC وVCE.'], ['Divider R1 = 47 k, R2 = 10 k feeds the base.', 'RC = 2.2 k from +12 V to the collector, RE = 1 k emitter to ground.', 'Measure VB, VE, VC; compute IC and VCE.']),
    measure: T2('M1 على المجمع؛ انقله للقاعدة والباعث.', 'M1 on the collector; move it to base and emitter.'), laws: ['VTh = V·R2/(R1+R2) ,  RTh = R1‖R2', 'IE = (VTh − VBE) / (RE + RTh/(β+1))', 'VC = V − IC·RC'],
    expect: [{ l: T2('جهد الباعث VE', 'Emitter voltage'), u: 'V', el: 'RE', f: 'Vmean', v: (p, c) => { const vt = c.V * p.R2.R / (p.R1.R + p.R2.R), rt = p.R1.R * p.R2.R / (p.R1.R + p.R2.R), b = p.Q1.BF; return (vt - 0.66) / (p.RE.R + rt / (b + 1)) * p.RE.R; }, tol: 0.05 },
      { l: T2('الجهد على RC', 'Voltage across RC'), u: 'V', el: 'RC', f: 'Vmean', v: (p, c) => { const vt = c.V * p.R2.R / (p.R1.R + p.R2.R), rt = p.R1.R * p.R2.R / (p.R1.R + p.R2.R), b = p.Q1.BF; return (vt - 0.66) / (p.RE.R + rt / (b + 1)) * b / (b + 1) * p.RC.R; }, tol: 0.05 }],
    mistakes: T2(['تجاهل RE في الحساب.', 'اختيار مقاومات تُدخل الترانزستور في التشبع فلا يعمل كمضخم.'], ['Ignoring RE.', 'Choosing values that saturate the transistor, so it cannot amplify.']),
    qs: [{ q: T2('لماذا تجعل RE نقطة التشغيل مستقرة؟', 'Why does RE stabilise the operating point?'), a: T2('لأنها تغذية عكسية: زيادة IC ترفع VE فتنقص VBE والتيار.', 'Negative feedback: more IC raises VE, reducing VBE and the current.') }] },

  { id: 'clamper', cat: 'semi', lvl: 2, t: T2('دائرة التثبيت (الرفع) بالدايود', 'Diode clamper (DC restorer)'), goal: T2('رفع موجة جيبية كاملة فوق الصفر بمكثف ودايود دون تغيير شكلها.', 'Shift a whole sine wave above zero with a capacitor and a diode, without changing its shape.'),
    fg: { kind: 'sine', f: 1000, vpp: 10 }, parts: [['C1', 'CC', { C: 1e-6 }, ['FG', 'OUT']], ['D1', 'D4148', {}, ['GND', 'OUT']], ['RL', 'R', { R: 100000 }, ['OUT', 'GND']]], scope: { tdiv: 250e-6, ch: [['FG', 5], ['OUT', 5]] },
    steps: T2(['مولد الإشارات: جيبية 1kHz و10Vpp (قمة 5V).', 'مكثف 1µF من خرج المولد إلى النقطة OUT.', 'دايود 1N4148 من الأرضي إلى OUT (الأنود على الأرضي والكاثود — الحلقة — على OUT).', 'حمل 100kΩ من OUT إلى الأرضي.', 'CH1 على الدخل وCH2 على OUT بنفس Volt/Div واقتران DC؛ لاحظ أن الموجة نفسها ارتفعت حتى صار أدناها ≈ −VF.'], ['Function generator: 1 kHz sine, 10 Vpp (5 V peak).', '1 µF from the generator output to point OUT.', '1N4148 from ground to OUT (anode on ground, cathode — the band — on OUT).', '100 kΩ load from OUT to ground.', 'CH1 on the input, CH2 on OUT, same V/div and DC coupling; the same wave is lifted until its bottom sits at about −VF.']),
    measure: T2('CH2 على OUT: اقرأ Max وMean من MEASURE (اقتران DC).', 'CH2 on OUT: read Max and Mean from MEASURE (DC coupling).'), laws: ['Vout(max) = 2·Vp − VF', 'Vout(dc) ≈ Vp − VF', 'VF = N·VT·ln(I/IS),  I ≈ 20·Vp/RL (نبضة توصيل ≈ 5% من الدورة)', 'RL·C ≫ T  (100k·1µ = 100 ms ≫ 1 ms)'],
    expect: [{ l: T2('أعلى جهد على الخرج', 'Output maximum'), u: 'V', el: 'RL', f: 'Vmax', v: (p, c) => { const vp = c.Vs * Math.SQRT2, vf = p.D1.N * 0.025852 * Math.log(20 * (vp / p.RL.R) / p.D1.IS); return 2 * vp - vf; }, tol: 0.04 },
      { l: T2('المركّبة المستمرة على الخرج', 'Output DC level'), u: 'V', el: 'RL', f: 'Vmean', v: (p, c) => { const vp = c.Vs * Math.SQRT2, vf = p.D1.N * 0.025852 * Math.log(20 * (vp / p.RL.R) / p.D1.IS); return vp - vf; }, tol: 0.05 }],
    mistakes: T2(['عكس الدايود فتنزل الموجة تحت الصفر بدل أن ترتفع (مثبّت سالب).', 'حمل صغير (RL·C قريب من الزمن الدوري) فيتفرغ المكثف وتتشوه الموجة.', 'قياس الخرج باقتران AC فلا يظهر الرفع أبدًا.'], ['Reversed diode: the wave is pushed below zero instead (negative clamper).', 'A small load (RL·C near the period) discharges the capacitor and distorts the wave.', 'Viewing the output with AC coupling hides the shift completely.']),
    qs: [{ q: T2('ما الفرق بين دائرة القص ودائرة التثبيت؟', 'Clipper versus clamper?'), a: T2('القص يحذف جزءًا من الموجة، أما التثبيت فيُبقي شكلها كاملًا ويُزيحها بمركّبة مستمرة يخزنها المكثف.', 'A clipper removes part of the wave; a clamper keeps the whole shape and shifts it by a DC level stored on the capacitor.') }, { q: T2('لماذا Vpp على الخرج يساوي Vpp على الدخل؟', 'Why is the output Vpp equal to the input Vpp?'), a: T2('لأن المكثف المشحون يعمل كبطارية على التوالي: يضيف جهدًا ثابتًا ولا يغير الفرق بين القمتين.', 'The charged capacitor acts as a series battery: it adds a constant and leaves the peak-to-peak unchanged.') }],
    sch: () => ring({ t: 'AC', l: 'FG 10 Vpp 1 kHz' }, [{ t: 'C', l: 'C1 1µF' }], { t: 'D', l: 'D1 1N4148 ↑ + RL 100k' }) },

  { id: 'ceAmp', cat: 'semi', lvl: 3, t: T2('مكبر الترانزستور بباعث مشترك', 'BJT common-emitter amplifier'), goal: T2('تكبير إشارة صغيرة بترانزستور منحاز بمقسم جهد، وقياس الكسب وانعكاس الطور.', 'Amplify a small signal with a divider-biased BJT; measure the gain and the phase inversion.'),
    ps: [12, 0.5], fg: { kind: 'sine', f: 1000, vpp: 0.2 },
    parts: [['R1', 'R', { R: 47000 }, ['VCC', 'B']], ['R2', 'R', { R: 10000 }, ['B', 'GND']], ['RC', 'R', { R: 2200 }, ['VCC', 'C']], ['RE1', 'R', { R: 220 }, ['E', 'X']], ['RE2', 'R', { R: 820 }, ['X', 'GND']], ['CEb', 'CE', { C: 100e-6, Vmax: 25 }, ['X', 'GND']],
      ['Cin', 'CCPL', { C: 10e-6 }, ['B', 'FG']], ['Cout', 'CE', { C: 1e-6, Vmax: 50 }, ['C', 'OUT']], ['RL', 'R', { R: 10000 }, ['OUT', 'GND']], ['Q1', 'BC547', {}, ['C', 'B', 'E']]],
    scope: { tdiv: 250e-6, ch: [['FG', 0.1], ['OUT', 0.5]] }, meters: { M1: ['VDC', 'V', 'C', 'GND'] },
    steps: T2(['الانحياز كما في تجربة «انحياز الترانزستور»: R1=47k وR2=10k للقاعدة، RC=2.2k للمجمع.', 'مقاومة الباعث مقسومة: RE1=220Ω بلا تجاوز ثم RE2=820Ω مجاوزة بمكثف 100µF (الطرف + على النقطة X).', 'مكثف دخل 10µF من المولد إلى القاعدة (الطرف + على القاعدة)، ومكثف خرج 1µF من المجمع إلى OUT (الطرف + على المجمع).', 'حمل RL=10k من OUT إلى الأرضي، والمولد جيبية 1kHz و200mVpp.', 'CH1 على الدخل وCH2 على OUT: احسب الكسب Vout/Vin ولاحظ انعكاس الطور 180°، وتحقق من نقطة التشغيل بـ M1 على المجمع.'], ['Bias as in “BJT bias”: R1 = 47 k and R2 = 10 k to the base, RC = 2.2 k to the collector.', 'Split emitter resistor: RE1 = 220 Ω unbypassed, then RE2 = 820 Ω bypassed by 100 µF (+ on node X).', '10 µF input capacitor from the generator to the base (+ on the base), 1 µF output capacitor from the collector to OUT (+ on the collector).', 'Load RL = 10 k from OUT to ground; generator 1 kHz sine, 200 mVpp.', 'CH1 on the input, CH2 on OUT: compute the gain Vout/Vin, note the 180° inversion, and check the Q-point with M1 on the collector.']),
    measure: T2('CH1 وCH2: Pk-Pk لكل قناة، والكسب = Vpp(OUT)/Vpp(IN). M1 على المجمع لنقطة التشغيل.', 'CH1 and CH2 Pk-Pk; gain = Vpp(OUT)/Vpp(IN). M1 on the collector for the Q-point.'),
    laws: ['IE = (VTh − VBE) / (RE1 + RE2 + RTh/(β+1))', 're = VT / IE', 'Av = −(RC ‖ RL) / (re + RE1)', 'Rin = R1 ‖ R2 ‖ (β+1)(re + RE1)'],
    expect: [{ l: T2('القيمة الفعالة على الحمل', 'Output rms on the load'), u: 'V', el: 'RL', f: s => Math.sqrt(Math.max(s.Vrms * s.Vrms - s.Vmean * s.Vmean, 0)), v: (p, c) => { const vt = c.V * p.R2.R / (p.R1.R + p.R2.R), rt = p.R1.R * p.R2.R / (p.R1.R + p.R2.R), b = p.Q1.BF, ie = (vt - 0.66) / (p.RE1.R + p.RE2.R + rt / (b + 1)), re = 0.025852 / ie, rin = 1 / (1 / rt + 1 / ((b + 1) * (re + p.RE1.R))), av = (p.RC.R * p.RL.R / (p.RC.R + p.RL.R)) / (re + p.RE1.R); return av * c.Vs * rin / (rin + 50); }, tol: 0.08 },
      { l: T2('جهد المجمع (نقطة التشغيل)', 'Collector voltage (Q-point)'), u: 'V', el: 'RC', f: (s, c) => c.V - s.Vmean, v: (p, c) => { const vt = c.V * p.R2.R / (p.R1.R + p.R2.R), rt = p.R1.R * p.R2.R / (p.R1.R + p.R2.R), b = p.Q1.BF, ie = (vt - 0.66) / (p.RE1.R + p.RE2.R + rt / (b + 1)); return c.V - ie * b / (b + 1) * p.RC.R; }, tol: 0.05 }],
    mistakes: T2(['عكس قطبية المكثفات الكيميائية (الطرف + يجب أن يكون نحو الجهد المستمر الأعلى).', 'تجاوز RE كاملة فيصبح الكسب كبيرًا جدًا وغير مستقر ويتشوه الخرج.', 'إشارة دخل كبيرة تدفع الترانزستور للقطع أو التشبع فتُقص القمم.'], ['Reversed electrolytics (+ must face the higher DC voltage).', 'Bypassing all of RE: the gain becomes very large, unstable and distorted.', 'Too large an input drives the transistor into cut-off or saturation and clips the peaks.']),
    qs: [{ q: T2('لماذا تُترك RE1 بلا مكثف تجاوز؟', 'Why is RE1 left unbypassed?'), a: T2('لأنها تغذية عكسية للإشارة: تجعل الكسب ≈ RC‖RL / RE1 مستقلًا تقريبًا عن β ودرجة الحرارة وتقلل التشوه.', 'It is signal feedback: the gain becomes ≈ RC‖RL / RE1, nearly independent of β and temperature, with less distortion.') }, { q: T2('ما زاوية الطور بين الدخل والخرج؟', 'Phase between input and output?'), a: T2('180°: ارتفاع جهد القاعدة يزيد تيار المجمع فينخفض جهد المجمع.', '180°: a rising base voltage increases the collector current, so the collector voltage falls.') }],
    sch: () => ring({ t: 'AC', l: 'FG 200 mVpp' }, [{ t: 'C', l: 'Cin 10µF' }, { t: 'R', l: 'Q1 BC547 · RC 2.2k' }, { t: 'C', l: 'Cout 1µF' }], { t: 'R', l: 'RL 10k' }) },

  { id: 'measFC', cat: 'ac', lvl: 1, t: T2('قياس السعة والتردد بالأجهزة', 'Measuring capacitance and frequency'), goal: T2('قياس سعة مكثف بالملتيميتر قبل التغذية، ثم قياس التردد والزمن الدوري بالأوسيلوسكوب والملتيميتر، والتحقق من مفاعلة المكثف.', 'Measure a capacitor with the multimeter before powering, then measure frequency and period with the scope and the meter, and check the capacitor reactance.'),
    fg: { kind: 'sine', f: 1000, vpp: 4 }, parts: [['R1', 'R', { R: 1000 }, ['FG', 'OUT']], ['C1', 'CC', { C: 100e-9 }, ['OUT', 'GND']]], scope: { tdiv: 200e-6, ch: [['FG', 1], ['OUT', 1]] }, meters: { M1: ['VAC', 'V', 'OUT', 'GND'] },
    steps: T2(['قبل التشغيل: ضع الملتيميتر على وضع السعة (⊣⊢) والمجسين على طرفي C1 والمولد مطفأ — القراءة ≈ 100nF ضمن دقة الجهاز (1.9% + 2).', 'مولد الإشارات: جيبية 1kHz و4Vpp إلى R1=1kΩ ثم C1 إلى الأرضي.', 'شغّل المحاكاة: اقرأ Freq وPeriod من MEASURE على CH1، وانقل الملتيميتر إلى V~ ثم Hz إن توفر.', 'قِس الجهد الفعال على C1 بالملتيميتر وقارنه بالحساب من المفاعلة Xc.'], ['Before powering: set the multimeter to capacitance (⊣⊢) with the probes across C1 and the generator off — about 100 nF within the meter accuracy (1.9 % + 2).', 'Generator: 1 kHz sine, 4 Vpp, into R1 = 1 kΩ then C1 to ground.', 'Run: read Freq and Period from MEASURE on CH1; move the meter to V~ (and Hz where available).', 'Measure the rms voltage on C1 with the meter and compare with the value from the reactance Xc.']),
    measure: T2('CH1: Freq وPeriod. M1: V~ على C1 (وقبل التشغيل: السعة).', 'CH1: Freq and Period. M1: V~ on C1 (and, before powering, capacitance).'), laws: ['T = 1/f', 'Xc = 1/(2πfC)', 'Vc = Vs · Xc / √(R² + Xc²)'],
    expect: [{ l: T2('الجهد الفعال على المكثف', 'rms voltage on C1'), u: 'V', el: 'C1', f: 'Vrms', v: (p, c) => { const xc = fq(c.f, p.C1.C), r = p.R1.R + 50; return c.Vs * xc / Math.hypot(r, xc); }, tol: 0.02 },
      { l: T2('الجهد الفعال على المقاومة', 'rms voltage on R1'), u: 'V', el: 'R1', f: 'Vrms', v: (p, c) => { const xc = fq(c.f, p.C1.C), r = p.R1.R + 50; return c.Vs * p.R1.R / Math.hypot(r, xc); }, tol: 0.02 }],
    mistakes: T2(['قياس السعة والدائرة مغذاة: القراءة خاطئة وقد يتلف الجهاز.', 'الخلط بين الزمن الدوري والتردد (T = 1/f).', 'جمع جهدي R وC حسابيًا بدل الجمع الاتجاهي (فرق طور 90°).'], ['Measuring capacitance on a powered circuit: wrong reading, possible damage.', 'Mixing up period and frequency (T = 1/f).', 'Adding the R and C voltages arithmetically instead of as phasors (90° apart).']),
    qs: [{ q: T2('ما الزمن الدوري عند 1kHz؟', 'Period at 1 kHz?'), a: T2('T = 1/1000 = 1ms، أي خمس خانات أفقية عند 200µs/div.', 'T = 1/1000 = 1 ms: five divisions at 200 µs/div.') }, { q: T2('لماذا لا يساوي VR + VC جهد المصدر؟', 'Why is VR + VC not equal to the source voltage?'), a: T2('لأنهما متعامدان في الطور: Vs² = VR² + VC².', 'They are 90° apart: Vs² = VR² + VC².') }],
    sch: () => ring({ t: 'AC', l: 'FG 4 Vpp 1 kHz' }, [{ t: 'R', l: 'R1 1k' }], { t: 'C', l: 'C1 100nF' }) },

  { id: 'opamp', cat: 'ic', lvl: 3, t: T2('المضخم العاكس بالمضخم التشغيلي', 'Inverting op-amp amplifier'), goal: T2('تكبير إشارة بكسب −Rf/Rin ومشاهدة انعكاس الطور.', 'Amplify with gain −Rf/Rin and see the phase inversion.'),
    ps: [12, 0.5], ps2: [12, 0.5], fg: { kind: 'sine', f: 1000, vpp: 0.4 },
    parts: [['U1', 'LM741', {}, ['GND', 'N', 'OUT', 'VCC', 'VEE']], ['R1', 'R', { R: 10000 }, ['FG', 'N']], ['R2', 'R', { R: 100000 }, ['N', 'OUT']], ['RL', 'R', { R: 10000 }, ['OUT', 'GND']]], scope: { tdiv: 250e-6, ch: [['FG', 0.1], ['OUT', 1]] },
    steps: T2(['تغذية مزدوجة ±12V: القناة 1 للموجب، والقناة 2 معكوسة للسالب.', 'LM741: IN+ على الأرضي، Rin=10k من المولد إلى IN−، Rf=100k من IN− إلى OUT.', 'مولد 1kHz و0.4Vpp؛ CH1 الدخل وCH2 الخرج، وقِس الكسب والطور.'], ['Dual ±12 V: channel 1 positive, channel 2 reversed for negative.', 'LM741: IN+ to ground, Rin = 10 k from the generator to IN−, Rf = 100 k from IN− to OUT.', 'Generator 1 kHz 0.4 Vpp; CH1 input, CH2 output; read gain and phase.']),
    measure: T2('نسبة Pk-Pk بين CH2 وCH1 = الكسب.', 'CH2/CH1 Pk-Pk ratio = gain.'), laws: ['Av = −Rf / Rin', 'Vout = −(Rf/Rin) · Vin'],
    expect: [{ l: T2('جهد الخرج (فعال)', 'Output (rms)'), u: 'V', el: 'RL', f: 'Vrms', v: (p, c) => c.Vs * p.R2.R / (p.R1.R + RS_FG), tol: 0.04 }],
    mistakes: T2(['نسيان التغذية السالبة فيُقص النصف السالب.', 'إشارة دخل كبيرة تُشبع الخرج عند ±10.5V.'], ['Forgetting the negative supply clips the negative half.', 'Too large an input saturates the output near ±10.5 V.']),
    qs: [{ q: T2('ما أقصى دخل قبل التشبع؟', 'Largest input before saturation?'), a: T2('الخرج يصل نحو ±10.5V، فالدخل الأقصى ≈ 1.05V قمة.', 'The output reaches about ±10.5 V, so about 1.05 V peak in.') }] },

  { id: 'timer555', cat: 'ic', lvl: 3, t: T2('المؤقت 555 كهزاز لا مستقر', '555 astable oscillator'), goal: T2('توليد نبضات وحساب التردد ونسبة التشغيل.', 'Generate pulses; compute frequency and duty cycle.'),
    ps: [9, 0.5], parts: [['U1', 'NE555', {}, ['GND', 'CT', 'OUT', 'VCC', 'CV', 'CT', 'DS', 'VCC']], ['RA', 'R', { R: 1000 }, ['VCC', 'DS']], ['RB', 'R', { R: 10000 }, ['DS', 'CT']], ['C1', 'CC', { C: 100e-9 }, ['CT', 'GND']], ['C2', 'CC', { C: 10e-9 }, ['CV', 'GND']], ['RL', 'R', { R: 1000 }, ['OUT', 'GND']]],
    scope: { tdiv: 5e-4, ch: [['OUT', 2], ['CT', 2]] },
    steps: T2(['NE555: الطرف 1 على الأرضي، و4 و8 على +9V.', 'RA=1k بين +9V والطرف 7، وRB=10k بين 7 و6، والطرفان 2 و6 معًا.', 'C1=100nF من 6 إلى الأرضي، وC2=10nF من الطرف 5 إلى الأرضي.', 'CH1 على الخرج (3) وCH2 على المكثف؛ قِس التردد ونسبة التشغيل.'], ['NE555: pin 1 to ground, pins 4 and 8 to +9 V.', 'RA = 1 k from +9 V to pin 7, RB = 10 k from 7 to 6, pins 2 and 6 together.', 'C1 = 100 nF from 6 to ground, C2 = 10 nF from pin 5 to ground.', 'CH1 on the output (3), CH2 on the capacitor; read frequency and duty.']),
    measure: T2('MEASURE: Freq وPos Width على CH1.', 'MEASURE: Freq and Pos Width on CH1.'), laws: ['f = 1.44 / ((RA + 2RB)·C)', 'D = (RA + RB) / (RA + 2RB)'],
    expect: [{ l: T2('نسبة التشغيل', 'Duty cycle'), u: '', el: 'RL', f: s => s.Vmean / s.Vmax, v: p => (p.RA.R + p.RB.R) / (p.RA.R + 2 * p.RB.R), tol: 0.1 }],
    mistakes: T2(['ترك الطرف 4 (RESET) غير موصول.', 'نسيان وصل الطرفين 2 و6.'], ['Leaving pin 4 (RESET) unconnected.', 'Forgetting to join pins 2 and 6.']),
    qs: [{ q: T2('احسب التردد.', 'Compute the frequency.'), a: T2('f = 1.44/(21k × 100n) ≈ 686 Hz.', 'f = 1.44/(21 k × 100 n) ≈ 686 Hz.') }] },

  { id: 'logicAnd', cat: 'ic', lvl: 1, t: T2('البوابات المنطقية (AND)', 'Logic gates (AND)'), goal: T2('التحقق من جدول الحقيقة لبوابة AND بمفتاحين وLED.', 'Verify the AND truth table with two switches and an LED.'),
    ps: [5, 0.5], parts: [['U1', 'G08', {}, ['IA', 'IB', 'Y', 'VCC', 'GND']], ['S1', 'SW', { closed: true }, ['VCC', 'IA']], ['S2', 'SW', { closed: true }, ['VCC', 'IB']], ['RA', 'R', { R: 10000 }, ['IA', 'GND']], ['RB', 'R', { R: 10000 }, ['IB', 'GND']], ['R3', 'R', { R: 330 }, ['Y', 'LA']], ['LED1', 'LED', {}, ['LA', 'GND']]],
    steps: T2(['البوابة على 5V وأرضيها.', 'كل مدخل: مفتاح إلى 5V ومقاومة 10k إلى الأرضي (pull-down).', 'الخرج: مقاومة 330Ω ثم LED إلى الأرضي.', 'جرّب الحالات الأربع للمفتاحين وسجّل جدول الحقيقة.'], ['Gate on 5 V and ground.', 'Each input: switch to 5 V and 10 k to ground (pull-down).', 'Output: 330 Ω then an LED to ground.', 'Try the four switch states and record the truth table.']),
    measure: T2('الـLED يضيء عند Y=1.', 'The LED lights when Y = 1.'), laws: ['Y = A · B', 'A=1, B=1 → Y=1 ; غير ذلك / otherwise Y=0'],
    expect: [{ l: T2('تيار الـLED (المفتاحان مغلقان)', 'LED current (both switches closed)'), u: 'A', el: 'LED1', f: 'Imean', v: (p, c) => (c.V - 1.9) / p.R3.R, tol: 0.15 }],
    mistakes: T2(['ترك المدخل عائمًا بلا مقاومة خفض فتكون الحالة غير محددة.'], ['Leaving an input floating without a pull-down, so its state is undefined.']),
    qs: [{ q: T2('ما الخرج إذا فُتح S1 فقط؟', 'Output with only S1 open?'), a: T2('0، لأن AND تحتاج المدخلين 1.', '0 — AND needs both inputs high.') }] },

  { id: 'acBasics', cat: 'ac', lvl: 1, t: T2('دوائر التيار المتردد: القيمة الفعالة والتردد', 'AC basics: rms and frequency'), goal: T2('قياس القيمة الفعالة والقصوى والتردد لإشارة جيبية.', 'Measure rms, peak and frequency of a sine.'),
    ac: { v: 12, f: 60 }, parts: [['R1', 'R', { R: 1000 }, ['ACa', 'GND']]], scope: { tdiv: 5e-3, ch: [['ACa', 5]] },
    steps: T2(['المصدر المتردد على 12V 60Hz، وطرفه الثاني على الأرضي.', 'حمل 1kΩ على المصدر.', 'قِس Cyc RMS وPk-Pk وFreq على الأوسيلسكوب، وV~ على الملتيميتر.'], ['AC supply 12 V 60 Hz, second terminal to ground.', '1 kΩ load across it.', 'Read Cyc RMS, Pk-Pk and Freq on the scope, V~ on a meter.']),
    measure: T2('MEASURE على CH1.', 'MEASURE on CH1.'), laws: ['Vp = √2 · Vrms', 'Vpp = 2·Vp', 'T = 1/f'],
    expect: [{ l: T2('القيمة الفعالة', 'rms'), u: 'V', el: 'R1', f: 'Vrms', v: (p, c) => c.Vac, tol: 0.01 }, { l: T2('القيمة القصوى', 'Peak'), u: 'V', el: 'R1', f: 'Vmax', v: (p, c) => c.Vac * Math.SQRT2, tol: 0.01 }],
    mistakes: T2(['الخلط بين Vpp وVrms عند المقارنة مع الملتيميتر.'], ['Confusing Vpp with Vrms when comparing with a meter.']),
    qs: [{ q: T2('ما زمن الدورة عند 60Hz؟', 'Period at 60 Hz?'), a: T2('T = 1/60 ≈ 16.7ms.', 'T = 1/60 ≈ 16.7 ms.') }],
    sch: () => ring({ t: 'AC', l: '12 V 60 Hz' }, [], { t: 'R', l: 'R1 1k' }) },

  { id: 'resonance', cat: 'ac', lvl: 3, t: T2('دائرة الرنين', 'Series resonance'), goal: T2('إيجاد تردد الرنين حيث تكون الممانعة أصغر ما يمكن.', 'Find the resonant frequency where impedance is minimum.'),
    fg: { kind: 'sine', f: 5033, vpp: 2 }, parts: [['R1', 'R', { R: 100 }, ['FG', 'A']], ['L1', 'L', { L: 10e-3, Rdc: 0 }, ['A', 'B']], ['C1', 'CC', { C: 100e-9 }, ['B', 'GND']]], scope: { tdiv: 5e-5, ch: [['FG', 0.5], ['B', 0.5]] },
    steps: T2(['نفس دائرة RLC: R1=100Ω وL1=10mH وC1=100nF.', 'اضبط المولد على f0 ≈ 5.03kHz.', 'لاحظ أن جهد المكثف أكبر من جهد المصدر (تضخيم الجهد Q).', 'غيّر التردد يمينًا ويسارًا ولاحظ انخفاض التيار.'], ['Same RLC: R1 = 100 Ω, L1 = 10 mH, C1 = 100 nF.', 'Set the generator to f0 ≈ 5.03 kHz.', 'The capacitor voltage exceeds the source (Q magnification).', 'Detune either way and watch the current fall.']),
    measure: T2('CH2 على المكثف، وجهد R1 يمثل التيار.', 'CH2 on the capacitor; R1 voltage tracks the current.'), laws: ['f0 = 1 / (2π√(LC))', 'Z(f0) = R', 'Q = (1/R)·√(L/C)'],
    expect: [{ l: T2('جهد المقاومة عند الرنين', 'Resistor voltage at resonance'), u: 'V', el: 'R1', f: 'Vrms', v: (p, c) => { const X = fl(c.f, p.L1.L) - fq(c.f, p.C1.C); return c.Vs * p.R1.R / Math.hypot(p.R1.R + RS_FG, X); }, tol: 0.05 },
      { l: T2('جهد المكثف عند الرنين', 'Capacitor voltage at resonance'), u: 'V', el: 'C1', f: 'Vrms', v: (p, c) => { const X = fl(c.f, p.L1.L) - fq(c.f, p.C1.C); return c.Vs / Math.hypot(p.R1.R + RS_FG, X) * fq(c.f, p.C1.C); }, tol: 0.06 }],
    mistakes: T2(['البحث عن الرنين بقياس جهد المكثف فقط؛ قمته تنزاح قليلًا عن f0 عند Q منخفض.'], ['Locating resonance from the capacitor voltage alone; its peak shifts slightly when Q is low.']),
    qs: [{ q: T2('لماذا جهد المكثف أكبر من المصدر؟', 'Why does VC exceed the source?'), a: T2('لأن XL وXC يلغي أحدهما الآخر فيكبر التيار، وجهد كل منهما = I·X.', 'XL and XC cancel, the current grows, and each voltage is I·X.') }],
    sch: () => ring({ t: 'AC', l: 'f0 ≈ 5 kHz' }, [{ t: 'R', l: 'R1 100Ω' }, { t: 'L', l: 'L1 10mH' }], { t: 'C', l: 'C1 100n' }) },

  { id: 'highpass', cat: 'ac', lvl: 2, t: T2('دوائر الفلاتر: تمرير عالٍ RC', 'Filters: RC high-pass'), goal: T2('قياس الخرج عند تردد القطع (≈ 0.707 من الدخل).', 'Measure the output at cut-off (≈ 0.707 of the input).'),
    fg: { kind: 'sine', f: 1592, vpp: 4 }, parts: [['C1', 'CC', { C: 100e-9 }, ['FG', 'OUT']], ['R1', 'R', { R: 1000 }, ['OUT', 'GND']]], scope: { tdiv: 250e-6, ch: [['FG', 1], ['OUT', 1]] },
    steps: T2(['C1=100nF من المولد إلى OUT، وR1=1kΩ من OUT إلى الأرضي.', 'المولد عند fc ≈ 1.59kHz و4Vpp.', 'قارن Pk-Pk الخرج بالدخل، ثم ارسم الاستجابة من 100Hz إلى 20kHz.'], ['C1 = 100 nF from the generator to OUT, R1 = 1 kΩ to ground.', 'Generator at fc ≈ 1.59 kHz, 4 Vpp.', 'Compare output and input Pk-Pk, then sweep 100 Hz – 20 kHz.']),
    measure: T2('CH1 الدخل وCH2 الخرج.', 'CH1 input, CH2 output.'), laws: ['fc = 1/(2πRC)', 'Vout/Vin = R / √(R² + Xc²)'],
    expect: [{ l: T2('جهد الخرج (فعال)', 'Output (rms)'), u: 'V', el: 'R1', f: 'Vrms', v: (p, c) => { const X = fq(c.f, p.C1.C); return c.Vs * p.R1.R / Math.hypot(p.R1.R + RS_FG, X); }, tol: 0.04 }],
    mistakes: T2(['تبديل R وC فيتحول المرشح إلى تمرير منخفض.'], ['Swapping R and C turns it into a low-pass.']),
    qs: [{ q: T2('ما الخرج عند 100Hz تقريبًا؟', 'Output at 100 Hz roughly?'), a: T2('Xc≈15.9kΩ فيكون الخرج نحو 6% من الدخل.', 'Xc ≈ 15.9 kΩ, so about 6 % of the input.') }],
    sch: () => ring({ t: 'AC', l: '1.6 kHz' }, [{ t: 'C', l: 'C1 100n' }], { t: 'R', l: 'R1 1k' }) },

  { id: 'ldrSensor', cat: 'app', lvl: 2, t: T2('دوائر الحساسات: حساس الضوء LDR', 'Sensor circuits: LDR light sensor'), goal: T2('تحويل شدة الإضاءة إلى جهد بمقسم جهد.', 'Turn light intensity into a voltage with a divider.'),
    ps: [5, 0.5], parts: [['R1', 'R', { R: 10000 }, ['VCC', 'OUT']], ['LDR1', 'LDR', { lux: 100 }, ['OUT', 'GND']]], meters: { M1: ['VDC', 'V', 'OUT', 'GND'] },
    steps: T2(['R1=10kΩ من +5V إلى OUT، والـLDR من OUT إلى الأرضي.', 'قِس جهد OUT.', 'غيّر الإضاءة من خصائص الـLDR (10 ثم 100 ثم 1000 lux) وسجّل الجهد.'], ['R1 = 10 kΩ from +5 V to OUT, the LDR from OUT to ground.', 'Measure OUT.', 'Change the light in the LDR properties (10, 100, 1000 lux) and record.']),
    measure: T2('M1 على الـLDR.', 'M1 across the LDR.'), laws: ['R_LDR = R10 · (lux/10)^(−γ)', 'Vout = V · R_LDR / (R1 + R_LDR)'],
    expect: [{ l: T2('جهد الخرج عند الإضاءة الحالية', 'Output at the present light level'), u: 'V', el: 'LDR1', f: 'Vmean', v: (p, c) => { const r = p.LDR1.R10 * Math.pow(p.LDR1.lux / 10, -p.LDR1.g); return c.V * r / (p.R1.R + r); }, tol: 0.03 }],
    mistakes: T2(['توقع زيادة الجهد مع الضوء: هنا ينخفض لأن الـLDR في الجهة السفلى.'], ['Expecting the voltage to rise with light — here it falls, the LDR being the lower leg.']),
    qs: [{ q: T2('كيف تجعل الجهد يرتفع مع الضوء؟', 'How do you make the voltage rise with light?'), a: T2('بتبديل موضعي الـLDR وR1.', 'Swap the LDR and R1.') }],
    sch: () => ring({ t: 'BAT', l: '5 V' }, [{ t: 'R', l: 'R1 10k' }], { t: 'LDR', l: 'LDR1' }) },

  { id: 'motorDrive', cat: 'app', lvl: 3, t: T2('دوائر التحكم بالمحركات (موسفت)', 'Motor control (MOSFET)'), goal: T2('تشغيل محرك تيار مستمر بموسفت مع دايود حماية.', 'Run a DC motor from a MOSFET with a flyback diode.'),
    ps: [12, 1], parts: [['S1', 'SW', { closed: true }, ['VCC', 'GS']], ['RG', 'R', { R: 1000 }, ['GS', 'G']], ['RGD', 'R', { R: 10000 }, ['G', 'GND']], ['Q1', 'IRFZ44N', {}, ['G', 'MN', 'SN']], ['RS', 'R', { R: 1 }, ['SN', 'GND']], ['MOT1', 'MOTOR', {}, ['VCC', 'MN']], ['D1', 'D4007', {}, ['MN', 'VCC']]],
    steps: T2(['المحرك بين +12V والمصرف (D) للموسفت.', 'دايود 1N4007 على المحرك: الكاثود على +12V (حماية من الجهد العكسي).', 'المنبع (S) إلى الأرضي عبر مقاومة قياس 1Ω.', 'البوابة: مفتاح ومقاومة 1k من +12V، ومقاومة 10k إلى الأرضي لإطفائه عند الفتح.'], ['Motor between +12 V and the MOSFET drain.', '1N4007 across the motor, cathode to +12 V (flyback protection).', 'Source to ground through a 1 Ω sense resistor.', 'Gate: switch + 1 k from +12 V, and 10 k to ground to switch it off when open.']),
    measure: T2('تيار المحرك = جهد مقاومة القياس 1Ω.', 'Motor current = voltage on the 1 Ω sense resistor.'), laws: ['ω = V / (Ke + Ra·b/Kt)  بلا حمل/no load', 'I ≈ b·ω / Kt', 'V_RS = I · RS'],
    expect: [{ l: T2('تيار المحرك بلا حمل', 'No-load motor current'), u: 'A', el: 'RS', f: 'Imean', v: (p, c) => { const m = p.MOT1, w = c.V / (m.Ke + (m.Ra + p.RS.R) * m.b / m.Kt); return m.b * w / m.Kt; }, tol: 0.15 }],
    mistakes: T2(['حذف دايود الحماية فيتلف الموسفت عند الإطفاء.', 'ترك البوابة عائمة فيبقى المحرك يعمل.'], ['Omitting the flyback diode destroys the MOSFET at switch-off.', 'A floating gate keeps the motor running.']),
    qs: [{ q: T2('لماذا يكون تيار البدء أكبر بكثير؟', 'Why is the starting current much larger?'), a: T2('لأن القوة الدافعة العكسية Ke·ω صفر عند السكون، فيحد Ra وحده التيار.', 'Back-EMF Ke·ω is zero at standstill, so only Ra limits the current.') }] }
];
const expById = id => EXP_LIB.find(e => e.id === id);
// course schematics (Exp 1–11): the manual's circuits with the same parts, values and meter positions the pages build
const COURSE_SCH = (() => {
  const W = (...p) => ({ w: p }), D = at => ({ t: 'DOT', at }), G = at => ({ t: 'GND', at }), X = (at, l, fs) => ({ t: 'TXT', at, l, fs: fs || 12 });
  const diode = (v, r, dt, dl, rev, pot) => {
    if (pot) return [{ t: 'BAT', a: [1, 1], b: [1, 7], l: `${v} V` }, W([1, 1], [3, 1]), { t: 'POT', a: [3, 1], b: [3, 7], l: 'P1 1kΩ' }, W([3.65, 4], [4, 4]),
      { t: 'R', a: [4, 4], b: [6, 4], l: `R1 ${r}Ω` }, D([6, 4]), { t: 'V', a: [6, 4], b: [6, 7], l: 'M1 V⎓' }, { t: 'A', a: [6, 4], b: [8, 4], l: 'M3 mA' }, W([8, 4], [9.5, 4]),
      { t: dt, a: [9.5, 4], b: [9.5, 7], l: dl }, W([1, 7], [9.5, 7]), D([3, 7]), D([6, 7]), G([1, 7])];
    return [{ t: 'BAT', a: [1, 1], b: [1, 7], l: `${v} V` }, W([1, 1], [2, 1]), { t: 'R', a: [2, 1], b: [4, 1], l: `R1 ${r}Ω` }, D([4, 1]), { t: 'V', a: [4, 1], b: [4, 7], l: 'M1 V⎓' },
      { t: 'A', a: [4, 1], b: [6, 1], l: 'M3 µA' }, W([6, 1], [7.5, 1]), { t: dt, a: [7.5, 7], b: [7.5, 1], l: dl }, W([1, 7], [7.5, 7]), D([4, 7]), G([1, 7])];
  };
  const mains = () => [{ t: 'AC', a: [1, 1], b: [1, 5], l: '220V 60Hz' }, W([1, 1], [2.7, 1], [2.7, 2]), W([1, 5], [2.7, 5], [2.7, 4]), { t: 'XF', at: [3, 3], l: 'T1 220/12V*' }];
  const note = (x, y) => X([x, y], L(T2('* جهد الثانوي مفترض وغير مذكور في المقرر', '* secondary voltage assumed, not printed in the manual')), 11);
  const bjt = c09 => [{ t: 'BAT', a: [1, 1], b: [1, 8], l: '15 V' }, W([1, 1], [15.5, 1]), { t: 'POT', a: [3, 1], b: [3, 8], l: 'P1 10k' }, W([3.65, 4.5], [4, 4.5]),
    { t: 'R', a: [4, 4.5], b: [6, 4.5], l: 'RB 33k' }, { t: 'A', a: [6, 4.5], b: [8, 4.5], l: 'M3 µA' }, W([8, 4.5], [8.5, 4.5]), D([8.25, 4.5]), W([8.25, 4.5], [8.25, 6]), { t: 'V', a: [8.25, 6], b: [8.25, 8], l: 'M1 VBE' },
    { t: 'NPN', at: [9.5, 4.5], l: 'Q1 BC140' }, W([10, 5.5], [10, 8]), W([10, 3.5], [10, 2.5]),
    c09 ? { t: 'A', a: [10, 2.5], b: [12, 2.5], l: 'M2 mA' } : W([10, 2.5], [12, 2.5]), { t: 'R', a: [12, 2.5], b: [14, 2.5], l: 'RC 100Ω' }, W([14, 2.5], [16.6, 2.5], [16.6, 4.5], [16.15, 4.5]),
    { t: 'POT', a: [15.5, 1], b: [15.5, 8], l: 'P2 1k' }, c09 ? D([12, 2.5]) : D([10, 3.5]), c09 ? { t: 'V', a: [12, 2.5], b: [12, 8], l: 'M1 VCE' } : W([10, 3.5], [11, 3.5]), c09 ? null : { t: 'V', a: [11, 3.5], b: [11, 8], l: 'M2 VCE' },
    W([1, 8], [15.5, 8]), D([3, 1]), D([3, 8]), D([10, 8]), G([1, 8])].filter(Boolean);
  const amp = cb => [{ t: 'BAT', a: [1, 1], b: [1, 9], l: '15 V' }, W([1, 1], [8.5, 1]), { t: 'R', a: [6, 1], b: [6, 4.5], l: 'R1 47k' }, { t: 'R', a: [6, 4.5], b: [6, 9], l: 'R2 10k' }, D([6, 4.5]), D([6, 1]),
    W([6, 4.5], [7, 4.5]), { t: 'NPN', at: [8, 4.5], l: 'Q1 BC140' }, { t: 'R', a: [8.5, 1], b: [8.5, 3.5], l: 'RC 2.2k' }, D([8.5, 3.5]), W([8.5, 3.5], [11, 3.5]),
    { t: 'CE', a: [11, 3.5], b: [13, 3.5], l: 'C2 10µF' }, { t: 'PRB', at: [13, 3.5], l: 'CH2' }, X([13.4, 4.6], 'OUT'),
    ...(cb ? [W([6, 4.5], [4.5, 4.5]), { t: 'CE', a: [4.5, 4.5], b: [4.5, 9], l: 'C1 10µF' }, D([4.5, 9]), W([8.5, 5.5], [8.5, 6]), { t: 'R', a: [8.5, 6], b: [8.5, 9], l: 'RE 1k' }, D([8.5, 6]),
      { t: 'CE', a: [8.5, 6], b: [10.5, 6], l: 'C3 100µF' }, { t: 'AC', a: [10.5, 6], b: [10.5, 9], l: 'FG 40mVpp' }, { t: 'PRB', at: [10.5, 6], l: 'CH1' }, W([1, 9], [10.5, 9])]
      : [{ t: 'AC', a: [3, 5], b: [3, 9], l: 'FG' }, X([3, 10.2], '1kHz 20mVpp'), W([3, 5], [3, 4.5], [3.5, 4.5]), { t: 'CE', a: [5.5, 4.5], b: [3.5, 4.5], l: 'C1 10µF' }, W([5.5, 4.5], [6, 4.5]), { t: 'PRB', at: [3.3, 4.5], l: 'CH1' },
        { t: 'R', a: [8.5, 5.5], b: [8.5, 9], l: 'RE 1k' }, D([8.5, 5.5]), W([8.5, 5.5], [10, 5.5]), { t: 'CE', a: [10, 5.5], b: [10, 9], l: 'Ce 100µF' }, W([1, 9], [13, 9]), D([3, 9])]),
    D([6, 9]), D([8.5, 9]), G([1, 9]), X([7.5, 11], L(T2('قيم مقترحة غير مذكورة في المقرر', 'suggested values, not printed in the manual')), 11)];
  return {
    c01f: () => diode(2, 220, 'D', 'D1 1N4007', false, true), c01r: () => diode(20, 330, 'D', 'D1 1N4007', true, false),
    c02f: () => diode(2, 220, 'D', 'D1 AA118', false, true), c02r: () => diode(20, 330, 'D', 'D1 AA118', true, false),
    c06f: () => diode(2, 220, 'Z', 'Z1 1N4735A', false, true), c06r: () => diode(6, 330, 'Z', 'Z1 1N4735A', true, false),
    c03: () => [...mains(), W([3.3, 2], [3.3, 1], [4, 1]), { t: 'D', a: [4, 1], b: [6, 1], l: 'D1 1N4007' }, W([6, 1], [11, 1]), { t: 'CE', a: [7, 1], b: [7, 5], l: 'C1 470µF' },
      { t: 'R', a: [9, 1], b: [9, 5], l: 'RL 330Ω' }, { t: 'V', a: [11, 1], b: [11, 5], l: 'M1 V⎓' }, W([3.3, 4], [3.3, 5], [11, 5]), D([7, 1]), D([9, 1]), D([7, 5]), D([9, 5]), G([5, 5]),
      { t: 'PRB', at: [3.6, 1], l: 'CH1' }, { t: 'PRB', at: [10, 1], l: 'CH2' }, note(6, 6.8)],
    c04: () => [...mains(), W([3.3, 2], [4, 2], [4, 3], [5, 3]), W([3.3, 4], [3.3, 6.2], [8, 6.2], [8, 3], [7, 3]), { t: 'D', a: [5, 3], b: [6, 1], l: 'D1' }, { t: 'D', a: [7, 3], b: [6, 1], l: 'D2' },
      { t: 'D', a: [6, 5], b: [5, 3], l: 'D3' }, { t: 'D', a: [6, 5], b: [7, 3], l: 'D4' }, W([6, 1], [13, 1]), { t: 'CE', a: [9, 1], b: [9, 5], l: 'C1 470µF' }, { t: 'R', a: [11, 1], b: [11, 5], l: 'RL 330Ω' },
      { t: 'V', a: [13, 1], b: [13, 5], l: 'M1 V⎓' }, W([6, 5], [13, 5]), D([9, 1]), D([11, 1]), D([9, 5]), D([11, 5]), G([9, 5]), { t: 'PRB', at: [12, 1], l: 'CH1' }, X([6, 3.1], '4×1N4007', 10), note(7, 7.4)],
    c05: () => [...mains(), W([3.3, 2], [3.3, 1], [4, 1]), { t: 'CE', a: [4, 1], b: [6, 1], l: 'C1 100µF' }, D([6, 1]), { t: 'D', a: [6, 1], b: [6, 5], l: 'D1' }, { t: 'D', a: [8, 1], b: [6, 1], l: 'D2' },
      { t: 'CE', a: [8, 5], b: [8, 1], l: 'C2 100µF' }, W([8, 1], [10, 1]), { t: 'V', a: [10, 1], b: [10, 5], l: 'M1 V⎓' }, W([3.3, 4], [3.3, 5], [10, 5]), D([6, 5]), D([8, 5]), D([8, 1]), G([4.5, 5]),
      X([10.6, 0.4], 'Vout ≈ −2Vp', 11), note(6.5, 6.6)],
    c07a: () => [{ t: 'BAT', a: [1, 1], b: [1, 7], l: '12 V' }, W([1, 1], [2, 1]), { t: 'R', a: [2, 1], b: [4, 1], l: 'R1 220Ω' }, D([4, 1]), { t: 'A', a: [4, 1], b: [4, 3.6], l: 'M3 mA (Iz)' },
      { t: 'Z', a: [4, 7], b: [4, 3.6], l: 'Z1 1N4735A' }, { t: 'A', a: [4, 1], b: [7, 1], l: 'M2 mA (IL)' }, W([7, 1], [10, 1]), { t: 'POT', a: [8, 1], b: [8, 7], l: 'RL 10k' }, D([8, 1]),
      { t: 'V', a: [10, 1], b: [10, 7], l: 'M1 V⎓' }, W([1, 7], [10, 7]), D([4, 7]), D([8, 7]), G([1, 7])],
    c07b: () => [{ t: 'BAT', a: [1, 1], b: [1, 8], l: '20 V' }, W([1, 1], [3, 1]), { t: 'POT', a: [3, 1], b: [3, 8], l: 'P1 1k' }, W([3.65, 4.5], [4, 4.5]), { t: 'R', a: [4, 4.5], b: [6, 4.5], l: 'R1 220Ω' },
      { t: 'A', a: [6, 4.5], b: [8, 4.5], l: 'M2 mA (Is)' }, D([8, 4.5]), { t: 'A', a: [8, 4.5], b: [8, 6.3], l: 'M3 mA (Iz)' }, { t: 'Z', a: [8, 8], b: [8, 6.3], l: 'Z1' }, W([8, 4.5], [12, 4.5]),
      { t: 'R', a: [10, 4.5], b: [10, 8], l: 'RL 1k' }, D([10, 4.5]), { t: 'V', a: [12, 4.5], b: [12, 8], l: 'M1 V⎓' }, W([1, 8], [12, 8]), D([3, 8]), D([8, 8]), D([10, 8]), G([1, 8])],
    c08: () => bjt(false), c09: () => bjt(true), c10: () => amp(false), c11: () => amp(true)
  };
})();
Object.entries(COURSE_SCH).forEach(([id, f]) => { expById(id).sch = f; });

// ---------- context used by the expectations: present supply settings and the parts' actual values ----------
function expCtx() {
  const b = S.P.bench, P = {}; S.P.comps.forEach(c => { P[c.id] = c.p; });
  return { P, c: { V: b.ps[0].v, V2: b.ps[1].v, f: b.fg.f, Vs: b.fg.vpp / 2 / Math.SQRT2, Vac: b.ac.v, fac: b.ac.f } };
}
function expResults(id) {                            // theory vs simulation for the loaded experiment
  const E = expById(id), { P, c } = expCtx(), el = S.last && S.last.el;
  return E.expect.map(x => {
    let th = null, sim = null;
    try { th = x.v(P, c); } catch (e) { th = null; }
    const s = el && el[x.el];
    if (s) sim = typeof x.f === 'function' ? x.f(s, c) : s[x.f];
    const ok = th != null && sim != null && Number.isFinite(sim) && Math.abs(sim - th) <= x.tol * Math.max(Math.abs(th), 1e-9);
    return { l: x.l, u: x.u, th, sim, ok, tol: x.tol, missing: !P[x.el] };
  });
}
function expLoad(id, vary = {}, test = false, board = 'B4') {   // a new project on the board the trainee picked; the open project is kept
  const E = expById(id); if (!E) return;
  if (!BOARDS[board] || BOARDS[board].logic) board = 'B4';   // the digital trainer has no analog bench: build on Board 4
  if (S.running) setRun(false);
  if (board !== 'B4') {
    if (expBuildOn(E, board, vary)) return;
    toast(S.lang === 'ar' ? `الدائرة أكبر من شبكة ${BOARDS[board].short}؛ رُكّبت على Board 4.` : `The circuit is larger than ${BOARDS[board].short}'s grid; it was built on Board 4.`);
  }
  saveNow(); if (S.board !== 'B4') switchBoard('B4');
  const base = (S.lang === 'ar' ? (test ? 'اختبار: ' : 'تجربة: ') : (test ? 'Test: ' : 'Exp: ')) + L(E.t), list = store.get('B4:list', []);
  let n = base.slice(0, 40), k = 2; while (list.includes(n)) n = `${base.slice(0, 36)} (${k++})`;
  const P = emptyProject('B4'), Lt = expLayoutCentred(E);
  Lt.comps.forEach(c => { if (vary[c.id]) Object.assign(c.p, vary[c.id]); });
  Object.assign(P, { comps: Lt.comps, wires: Lt.wires, bench: Lt.bench, inst: Lt.inst, seq: 1, exp: id });
  S.names.B4 = n; S.P = sanitizeProject(P, 'B4') || P; S.P.exp = id; S.undo = []; S.redo = []; S.sel = null;
  saveNow(); closeModal(); renderBoard(); renderAll(); renderInst(); sendNet();   // renderBoard redraws the bench with the experiment's settings
  if (!test) toast(S.lang === 'ar' ? `✓ رُكّبت «${L(E.t)}» على Board 4 في مشروع جديد — شغّل المحاكاة ثم «قارن النتائج»` : `✓ “${L(E.t)}” built on Board 4 as a new project — run, then “Compare results”`);
}

// Boards 1–3: every 4 mm socket of the grid is its own node (the boards join points only through leads), so an
// experiment is built by plugging each part module into free sockets and joining the pins of each net with leads;
// the bench supply, generator and AC source are led to their nets, the board's ground terminal to GND, and the
// meters and scope clip onto a socket of their net. Returns null when the circuit does not fit the grid.
function expGridLayout(E, board) {
  const B = BOARDS[board], socks = B.build().filter(s => s.kind === 'grid');
  const ys = [...new Set(socks.map(s => Math.round(s.y)))].sort((a, b) => a - b), xs = [...new Set(socks.map(s => Math.round(s.x)))].sort((a, b) => a - b);
  const at = {}; socks.forEach(s => at[ys.indexOf(Math.round(s.y)) + ',' + xs.indexOf(Math.round(s.x))] = s.id);
  const gnd = B.build().find(s => s.key === B.gnd && s.kind === 'term');
  const offs = n => n === 2 ? [[0, 0], [2, 0]] : n === 3 ? [[0, 0], [1, 1], [2, 0]] : Array.from({ length: n }, (_, i) => { const t = Math.ceil(n / 2); return i < t ? [i, 0] : [i - t, 2]; });
  const comps = [], holes = {}, wires = []; let r = 0, c = 0, wn = 0;
  for (const [id, type, p, nets] of E.parts) {
    const o = offs(nets.length), w = Math.max(...o.map(x => x[0])) + 1;
    if (c + w > xs.length) { r += 3; c = 0; }
    if (r + 2 >= ys.length) return null;
    const pins = o.map(([dx, dy]) => at[(r + dy) + ',' + (c + dx)]);
    if (pins.some(x => !x)) return null;
    comps.push({ id, type, pins, p: { ...JSON.parse(JSON.stringify(PARTS[type].p)), ...p } });
    nets.forEach((net, i) => (holes[net] = holes[net] || []).push(pins[i]));
    c += w + 1;
  }
  const colour = net => ({ VCC: '#d32f2f', V2: '#f07c00', VEE: '#1d5fd1', GND: '#1b1b1b' }[net] || '#2e7d32');
  const wire = (a, b, color) => { if (a && b && a !== b) wires.push({ id: 'w' + (++wn), color, a, b, type: 'banana' }); };
  for (const [net, hs] of Object.entries(holes)) for (let i = 1; i < hs.length; i++) wire(hs[i - 1], hs[i], colour(net));
  const first = net => (holes[net] || [])[0];
  const used = new Set(E.parts.flatMap(x => x[3])), b = defaultBench(), inst = defaultInst();
  if (gnd && first('GND')) wire(gnd.id, first('GND'), colour('GND'));
  const term = { VCC: 'bP1p' };
  if (E.ps) { Object.assign(b.ps[0], { on: true, v: E.ps[0], i: E.ps[1] }); wire('bP1p', first('VCC'), '#d32f2f'); wire('bP1m', first('GND'), '#1b1b1b'); }
  if (E.ps2) {
    Object.assign(b.ps[1], { on: true, v: E.ps2[0], i: E.ps2[1] });
    if (used.has('VEE')) { wire('bP2p', first('GND'), '#1b1b1b'); wire('bP2m', first('VEE'), '#1d5fd1'); term.VEE = 'bP2m'; }
    else { wire('bP2p', first('V2'), '#f07c00'); wire('bP2m', first('GND'), '#1b1b1b'); term.V2 = 'bP2p'; }
  }
  if (E.fg) { Object.assign(b.fg, { on: true, duty: 0.5, offs: 0, att: false, ...E.fg }); wire('bFGo', first('FG'), '#f2c200'); wire('bFGc', first('GND'), '#1b1b1b'); term.FG = 'bFGo'; }
  if (E.ac) { Object.assign(b.ac, { on: true, ...E.ac }); wire('bACa', first('ACa'), '#8e24aa'); wire('bACb', first(used.has('ACb') ? 'ACb' : 'GND'), '#8e24aa'); term.ACa = 'bACa'; term.ACb = 'bACb'; }
  const probe = net => first(net) || term[net] || (net === 'GND' && gnd ? gnd.id : null);
  for (const [M, [dial, jack, red, black, model]] of Object.entries(E.meters || {})) Object.assign(inst[M], { dial, jack, red: probe(red), black: probe(black) }, model ? { model } : {});
  if (E.scope) { const sc = inst.SC; sc.tdiv = E.scope.tdiv; E.scope.ch.forEach((x, i) => Object.assign(sc.ch[i], { tip: probe(x[0]), clip: probe('GND'), vdiv: x[1], probe: 1, on: true })); sc.trig.src = 0; }
  return { comps, wires, bench: b, inst };
}
function expBuildOn(E, board, vary = {}) {               // an experiment as a new project on Board 1, 2 or 3; false if it cannot be placed
  const Lt = expGridLayout(E, board); if (!Lt) return false;
  saveNow(); if (S.board !== board) switchBoard(board);
  const ar = S.lang === 'ar', base = (ar ? 'تجربة: ' : 'Exp: ') + L(E.t), list = store.get(`${board}:list`, []);
  let n = base.slice(0, 40), k = 2; while (list.includes(n)) n = `${base.slice(0, 36)} (${k++})`;
  Lt.comps.forEach(c => { if (vary[c.id]) Object.assign(c.p, vary[c.id]); });
  const P = emptyProject(board); Object.assign(P, { comps: Lt.comps, wires: Lt.wires, bench: Lt.bench, inst: Lt.inst, seq: 1, exp: E.id });
  S.names[board] = n; S.P = sanitizeProject(P, board) || P; S.P.exp = E.id; S.undo = []; S.redo = []; S.sel = null;
  saveNow(); closeModal(); renderBoard(); renderAll(); renderInst(); sendNet();
  toast(ar ? `✓ رُكّبت «${L(E.t)}» على ${BOARDS[board].short} في مشروع جديد — شغّل المحاكاة ثم «قارن النتائج»` : `✓ “${L(E.t)}” built on ${BOARDS[board].short} as a new project — run, then “Compare results”`);
  return true;
}
// ---------- experiment pages ----------
const CONTENT = { videos: {}, hidden_parts: [], hidden_exps: [], custom: [], announcement: { on: false, text: '' }, courses: [], media: [], notices: [] };   // filled from the server on the project website
function expDefaultsCtx(E, Lt) {
  const P = {}; Lt.comps.forEach(c => { P[c.id] = c.p; });
  return { P, c: { V: E.ps ? E.ps[0] : 0, V2: E.ps2 ? E.ps2[0] : 0, f: E.fg ? E.fg.f : 0, Vs: E.fg ? E.fg.vpp / 2 / Math.SQRT2 : 0, Vac: E.ac ? E.ac.v : 0, fac: E.ac ? E.ac.f : 0 } };
}
const fmtQ = (v, u) => v == null || !Number.isFinite(v) ? '—' : u ? fmtSI(v, u) : v.toFixed(3);
function expTools(E) {
  const ar = S.lang === 'ar', t = [];
  if (E.ps) t.push(ar ? `مصدر المنضدة القناة 1: ${E.ps[0]} V (حد ${E.ps[1]} A)` : `Bench supply CH1: ${E.ps[0]} V (limit ${E.ps[1]} A)`);
  if (E.ps2) t.push(ar ? `القناة 2: ${E.ps2[0]} V ${E.parts.some(p => p[3].includes('VEE')) ? '(موصولة معكوسة لجهد سالب)' : ''}` : `CH2: ${E.ps2[0]} V ${E.parts.some(p => p[3].includes('VEE')) ? '(reversed for a negative rail)' : ''}`);
  if (E.fg) t.push(ar ? `مولد الإشارات: ${E.fg.kind === 'sine' ? 'جيبية' : 'مربعة'} ${fmtSI(E.fg.f, 'Hz')} و${E.fg.vpp} Vpp${E.fg.offs ? ` وإزاحة ${E.fg.offs} V` : ''}` : `Function generator: ${E.fg.kind} ${fmtSI(E.fg.f, 'Hz')}, ${E.fg.vpp} Vpp${E.fg.offs ? `, offset ${E.fg.offs} V` : ''}`);
  if (E.ac) t.push(E.ac.mains ? (ar ? 'مأخذ الشبكة 220 V و60 Hz (لابتدائي المحول فقط)' : 'Mains outlet 220 V, 60 Hz (transformer primary only)') : ar ? `المصدر المتردد المعزول: ${E.ac.v} V و${E.ac.f} Hz` : `Isolated AC supply: ${E.ac.v} V, ${E.ac.f} Hz`);
  Object.entries(E.meters || {}).forEach(([M, m]) => t.push((ar ? 'ملتيميتر ' : 'Multimeter ') + M + (m[4] ? ` (${m[4]})` : '')));
  if (E.scope) t.push(ar ? 'أوسيلسكوب TDS 2002B' : 'Oscilloscope TDS 2002B');
  t.push(ar ? 'البورد المختار (1 أو 2 أو 3 أو 4) وأسلاك توصيل' : 'The chosen board (1, 2, 3 or 4) and connecting leads');
  return t;
}
// The owners' recorded lessons shipped with the lab (site/videos: MP4 + Arabic captions). An owner can replace any of
// them from the dashboard; those entries win. Lessons whose narration no longer matches the lab are left out.
const LAB_VIDEOS = {
  'use:boards': ['boards'], 'use:meters': ['dmm', 'ohmm'], 'use:scope': ['scope', 'waves'], 'use:power': ['psu'], 'use:parts': ['parts'], 'use:check': ['safety'],
  'exp:ohm': ['ohmlaw', 'vcr'], 'exp:vdiv': ['vmeter'], 'exp:bjtBias': ['bias', 'ampc'], 'exp:bjtSwitch': ['bjtc', 'regions'], 'exp:rc': ['capf'], 'exp:rcCharge': ['caps'],
  'exp:acBasics': ['dcac', 'period', 'pkavg', 'rms'], 'exp:rl': ['induc'], 'exp:halfwave': ['rectc'], 'exp:ceAmp': ['cecbcc'], 'part:XFMR': ['emind'], 'part:D4007': ['diodec'], 'part:DAA118': ['sige'],
  'exp:c01f': ['c01'], 'exp:c01r': ['c01'], 'exp:c02f': ['c02'], 'exp:c02r': ['c02'], 'exp:c03': ['c03'], 'exp:c04': ['c04'], 'exp:c05': ['c05'], 'exp:c06f': ['c06'], 'exp:c06r': ['c06'],
  'exp:c07a': ['c07'], 'exp:c07b': ['c07'], 'exp:c08': ['c08'], 'exp:c09': ['c09'], 'exp:c10': ['c10'], 'exp:c11': ['c11']
};
const videosFor = key => CONTENT.videos[key] ? [CONTENT.videos[key]]
  : (LAB_VIDEOS[key] || []).map(f => ({ url: `videos/${f}.mp4`, captions: LAB_VTT[f] ? 'data:text/vtt;charset=utf-8,' + encodeURIComponent(LAB_VTT[f]) : '', source: '', name: f }));
function expVideo(key) {
  const vs = videosFor(key), ar = S.lang === 'ar';
  if (!vs.length) return `<p class="hint">🎬 ${ar ? 'لا يوجد مقطع فيديو لهذا الموضوع بعد؛ الشرح التفاعلي المصوّر أدناه كامل.' : 'No video for this topic yet; the illustrated explanation below is complete.'}</p>`;
  return vs.map((v, i) => /\.(mp4|webm|ogg)(\?|$)/i.test(v.url)
    ? `<video controls preload="metadata" aria-label="${ar ? 'فيديو الدرس' : 'Lesson video'} ${i + 1}"${/^https?:/.test(v.url) ? ' crossorigin="anonymous"' : ''} src="${esc(v.url)}" style="width:100%;max-height:360px;border-radius:10px;background:#000;margin-bottom:8px">${v.captions ? `<track kind="subtitles" srclang="ar" label="العربية" src="${esc(v.captions)}"${ar ? ' default' : ''}>` : ''}<p class="hint">${ar ? 'يُعرض الفيديو على موقع المعمل، أو إذا كان مجلد videos بجانب هذا الملف.' : 'The video plays on the lab website, or when the videos folder sits beside this file.'}</p></video>${v.source ? `<p class="hint">${ar ? 'المصدر' : 'Source'}: ${esc(v.source)}</p>` : ''}`
    : `<p><a class="btnlink" href="${esc(v.url)}" target="_blank" rel="noopener">▶ ${ar ? 'مشاهدة الفيديو' : 'Watch the video'}</a>${v.source ? ` <span class="hint">${esc(v.source)}</span>` : ''}</p>`).join('');
}
function expPage(id) {
  const E = expById(id); if (!E) return; const ar = S.lang === 'ar', Lt = expLayout(E), { P, c } = expDefaultsCtx(E, Lt);
  const parts = Lt.comps.map(x => `<tr><td>${esc(x.id)}</td><td>${L(PARTS[x.type])}</td><td dir="ltr">${esc(valueLabel(x) || '')}</td></tr>`).join('');
  const pinTxt = x => x.pins.map((s, i) => `${esc(PARTS[x.type].pins[i])}→<b>${esc(s)}</b>`).join(' · ');
  const conn = Lt.comps.map(x => `<tr><td>${esc(x.id)}</td><td dir="ltr">${pinTxt(x)}</td></tr>`).join('') + Lt.wires.map(w => `<tr><td>${ar ? 'سلك' : 'wire'}</td><td dir="ltr">${esc(w.a)} ↔ ${esc(w.b)}</td></tr>`).join('')
    + Object.entries(Lt.inst).filter(([k, m]) => /^M\d$/.test(k) && m.red).map(([k, m]) => `<tr><td>${k}</td><td dir="ltr">${m.dial} · ${ar ? 'أحمر' : 'red'} ${m.red} · ${ar ? 'أسود' : 'black'} ${m.black}</td></tr>`).join('')
    + Lt.inst.SC.ch.filter(x => x.tip).map((x, i) => `<tr><td>CH${i + 1}</td><td dir="ltr">tip ${x.tip} · clip ${x.clip} · ${fmtSI(x.vdiv, 'V')}/div</td></tr>`).join('');
  const th = E.expect.map(x => `<tr><td>${L(x.l)}</td><td dir="ltr">${fmtQ(x.v(P, c), x.u)}</td><td dir="ltr">±${Math.round(x.tol * 100)}%</td></tr>`).join('');
  const loaded = !BOARDS[S.board].logic && S.P.exp === id;
  modal(L(E.t), `<p><span class="chip2">${L(EXP_CAT[E.cat])}</span> <span class="chip2">${L(EXP_LVL[E.lvl])}</span></p>${expVideo('exp:' + id)}
    <p><b>${ar ? 'الهدف' : 'Goal'}:</b> ${L(E.goal)}</p>
    <div class="row"><label class="row" style="gap:6px">${ar ? 'البورد' : 'Board'} <select id="expBoard">${Object.keys(BOARDS).filter(b => !BOARDS[b].logic).map(b => `<option value="${b}" ${b === (BOARDS[S.board].logic ? 'B4' : S.board) ? 'selected' : ''}>${BOARDS[b].short}${b === 'B4' ? '' : (ar ? ' (تركيب يدوي)' : ' (manual build)')}</option>`).join('')}</select></label><button class="on" onclick="expLoad('${id}',{},false,$('#expBoard').value)">${ic('plus')}${ar ? 'تركيب على البورد المختار' : 'Build on the chosen board'}</button><button onclick="testStart('${id}')">${ic('check')}${ar ? 'اختبار عملي على Board 4 (قيم خاصة ودرجة)' : 'Practical test on Board 4 (own values, graded)'}</button>${loaded ? `<button onclick="expCompare('${id}')">${ic('check')}${ar ? 'قارن النتائج' : 'Compare results'}</button>` : ''}${CAP.sample ? `<button onclick="aiOpenWith('${ar ? 'علمني كيف أنفذ تجربة' : 'Teach me how to do the experiment'}: ${esc(L(E.t))}')">${ic('spark')}${ar ? 'اشرحها لي' : 'Explain it to me'}</button>` : `<button disabled title="${ar ? 'المتدرب الآلي يحتاج خادم المعمل' : 'The AI assistant needs the lab server'}">${ic('spark')}${ar ? 'اشرحها لي (غير متاح هنا)' : 'Explain it to me (not available here)'}</button>`}</div>
    ${E.sch ? `<h4>${ar ? 'مخطط الدائرة' : 'Circuit diagram'}</h4><div class="schwrap">${schSVG(E.sch())}</div>` : ''}
    <h4>${ar ? 'الأدوات المطلوبة' : 'Equipment'}</h4><ul>${expTools(E).map(x => `<li>${x}</li>`).join('')}</ul>
    <h4>${ar ? 'العناصر المطلوبة' : 'Components'}</h4><table class="st">${parts}</table>
    <h4>${ar ? 'خطوات التنفيذ' : 'Procedure'}</h4><ol>${L(E.steps).map(s => `<li>${s}</li>`).join('')}</ol>
    <div class="row"><button onclick="expVerify('${id}')">${ar ? 'افحص دائرتي' : 'Check my circuit'}</button><small class="hint">${ar ? 'يقارن ما ركّبته على البورد المفتوح بدائرة التجربة، عقدةً بعقدة.' : 'Compares what you built on the open board with the experiment circuit, node by node.'}</small></div><div id="expChk"></div>
    <details><summary>${ar ? 'جدول التوصيل على Board 4 (للتركيب اليدوي)' : 'Board 4 wiring table (to build by hand)'}</summary><table class="st">${conn}</table></details>
    <h4>${ar ? 'طريقة القياس' : 'How to measure'}</h4><p>${L(E.measure)}</p>
    <h4>${ar ? 'النتائج المتوقعة (محسوبة نظريًا)' : 'Expected results (theory)'}</h4><table class="st"><tr><th>${ar ? 'الكمية' : 'Quantity'}</th><th>${ar ? 'القيمة' : 'Value'}</th><th>${ar ? 'السماحية' : 'Tolerance'}</th></tr>${th}</table><div id="expCmp"></div>
    <h4>${ar ? 'القوانين المستخدمة' : 'Laws used'}</h4>${E.laws.map(l => `<code>${esc(l)}</code>`).join(' ')}
    <h4>${ar ? 'أخطاء شائعة' : 'Common mistakes'}</h4><ul>${L(E.mistakes).map(m => `<li>${m}</li>`).join('')}</ul>
    <h4>${ar ? 'أسئلة تدريبية' : 'Practice questions'}</h4>${E.qs.map(q => `<details class="qa"><summary>${L(q.q)}</summary><p>${L(q.a)}</p></details>`).join('')}
    ${CAP.owner ? contentEditor('exp:' + id) : ''}`);
}
function expCompare(id) {
  const ar = S.lang === 'ar', box = $('#expCmp'); if (!box || testBlocked() || faultBlocked()) return;
  if (!S.running || !S.last) { box.innerHTML = `<p class="note">${ar ? 'شغّل المحاكاة أولًا (زر التشغيل)، ثم اضغط «قارن النتائج».' : 'Run the simulation first, then press “Compare results”.'}</p>`; return; }
  const r = expResults(id);
  box.innerHTML = `<h4>${ar ? 'النظرية مقابل المحاكاة' : 'Theory vs simulation'}</h4><table class="st"><tr><th>${ar ? 'الكمية' : 'Quantity'}</th><th>${ar ? 'محسوب' : 'Theory'}</th><th>${ar ? 'من المحاكاة' : 'Simulated'}</th><th></th></tr>${r.map(x => `<tr><td>${L(x.l)}</td><td dir="ltr">${fmtQ(x.th, x.u)}</td><td dir="ltr">${fmtQ(x.sim, x.u)}</td><td>${x.missing ? (ar ? 'العنصر حُذف' : 'part removed') : x.ok ? '✔' : '✖'}</td></tr>`).join('')}</table>
    <p class="hint">${r.every(x => x.ok) ? (ar ? 'النتائج ضمن السماحية. القيم المحسوبة تستخدم قيم العناصر الحالية، فإن غيّرت قيمة يتغير الحساب معها.' : 'Within tolerance. The theory uses the parts\' present values, so it follows your edits.') : (ar ? 'فرق خارج السماحية: راجع «فحص الدائرة»، وتأكد من التوصيل وإعدادات المصادر، أو انتظر استقرار المحاكاة ثانيتين.' : 'Outside tolerance: run “Check circuit”, verify wiring and source settings, or let the simulation settle for two seconds.')}</p>`;
}
function expPanel() {
  const ar = S.lang === 'ar', q = (expPanel.q || '').toLowerCase(), cat = expPanel.cat || '';
  const list = EXP_LIB.filter(e => !CONTENT.hidden_exps.includes(e.id) && (!cat || e.cat === cat) && (!q || (e.t.ar + ' ' + e.t.en).toLowerCase().includes(q)));
  return `<p class="hint">${ar ? `${EXP_LIB.length + D5EXP.length} تجربة؛ تجارب الدوائر تُركّب نفسها على البورد الذي تختاره (1 أو 2 أو 3 أو 4)، وتجارب المنطق الرقمي على Board 5، وكلها تُفحص بالمحاكاة.` : `${EXP_LIB.length + D5EXP.length} experiments; circuit experiments build themselves on the board you pick (1, 2, 3 or 4), digital ones run on Board 5, and all are checked by the simulation.`}</p>
    <input placeholder="${ar ? 'بحث في التجارب' : 'Search experiments'}" value="${esc(expPanel.q || '')}" oninput="expPanel.q=this.value;renderLib()" style="width:100%">
    <div class="row" style="margin:6px 0">${[['', ar ? 'الكل' : 'All'], ...Object.entries(EXP_CAT).map(([k, v]) => [k, L(v)])].map(([k, v]) => `<button class="mini ${cat === k ? 'on' : ''}" onclick="expPanel.cat='${k}';renderLib()">${v}</button>`).join('')}</div>`
    + list.map(e => `<button class="lst" onclick="expPage('${e.id}')"><b>${L(e.t)}</b><br><small>${L(EXP_CAT[e.cat])} · ${L(EXP_LVL[e.lvl])}</small></button>`).join('')
    + (!cat || cat === 'd5' ? D5EXP.filter(e => !CONTENT.hidden_exps.includes(e.id) && (!q || (e.t.ar + ' ' + e.t.en).toLowerCase().includes(q))).map(e => `<button class="lst" onclick="d5ExpPage('${e.id}')"><b>${L(e.t)}</b><br><small>${L(EXP_CAT.d5)} · ${L(EXP_LVL[e.lvl])}</small></button>`).join('') : '')
    + (CONTENT.custom.length ? `<div class="cat">${ar ? 'محتوى أضافه المالكون' : 'Added by the owners'}</div>` + CONTENT.custom.map((x, i) => `<button class="lst" onclick="customPage(${i})"><b>${esc(x.title)}</b></button>`).join('') : '');
}
