// ===== Experiments library: each experiment builds itself on Board 4, states its theory and is checked against the simulator =====
// An experiment lists its parts as [id, type, params, nets-per-pin]. expLayout() places them on the breadboard: every
// named net gets a 5-hole column, rails carry VCC / GND / V2 / VEE, DIP ICs straddle the centre channel, and jumpers join
// a net that spans several columns. Expected values are functions of the parts' actual parameters, so a trainee who edits
// a value after loading still gets the right theory to compare with.
const RS_FG = 50;                                    // bench generator output resistance (bench.js)
const EXP_RAIL = { VCC: '1TP', GND: '1TN', V2: '1BP', VEE: '1BN' };
const EXP_CAT = { dc: { ar: 'التيار المستمر', en: 'DC circuits' }, ac: { ar: 'التيار المتردد', en: 'AC circuits' }, semi: { ar: 'أشباه الموصلات', en: 'Semiconductors' },
  ic: { ar: 'الدوائر المتكاملة والرقمية', en: 'ICs and digital' }, app: { ar: 'التطبيقات', en: 'Applications' } };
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
  if (E.fg) { Object.assign(b.fg, { on: true, duty: 0.5, phase: 0, offs: 0, ...E.fg }); wire('bFGo', take('FG'), '#f2c200'); wire('bFGc', take('GND'), '#1b1b1b'); }
  if (E.ac) { Object.assign(b.ac, { on: true, ...E.ac }); wire('bACa', take('ACa'), '#8e24aa'); wire('bACb', take(used.has('ACb') ? 'ACb' : 'GND'), '#8e24aa'); }
  const mid = colOf(comps.flatMap(c => c.pins).find(h => /^1-[a-j]\d+$/.test(h)) || `1-a${start}`);   // probes on rails go next to the circuit
  for (const [M, [dial, jack, red, black]] of Object.entries(E.meters || {})) Object.assign(inst[M], { dial, jack, red: take(red, mid, true), black: take(black, mid, true) });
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

// ---------- the library ----------
const T2 = (ar, en) => ({ ar, en });
const EXP_LIB = [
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
  if (S.running) setRun(false);
  if (board !== 'B4') return expPrepare(E, board);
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

function expPrepare(E, board) {                        // Boards 1–3: the bench and meter settings, and the trainee builds the circuit.
  saveNow(); if (S.board !== board) switchBoard(board);  // Automatic placement needs Board 4, whose socket connections are known.
  const ar = S.lang === 'ar', base = (ar ? 'تجربة: ' : 'Exp: ') + L(E.t), list = store.get(`${board}:list`, []);
  let n = base.slice(0, 40), k = 2; while (list.includes(n)) n = `${base.slice(0, 36)} (${k++})`;
  const P = emptyProject(board), Lt = expLayout(E);
  for (const M of ['M1', 'M2', 'M3']) Object.assign(Lt.inst[M], { red: null, black: null });
  Lt.inst.SC.ch.forEach(c => Object.assign(c, { tip: null, clip: null }));
  Object.assign(P, { bench: Lt.bench, inst: Lt.inst, exp: E.id });
  S.names[board] = n; S.P = sanitizeProject(P, board) || P; S.P.exp = E.id; S.undo = []; S.redo = []; S.sel = null;
  saveNow(); closeModal(); renderBoard(); renderAll(); renderInst(); sendNet();
  toast(ar ? `✓ جُهّزت «${L(E.t)}» على ${BOARDS[board].short}: ضُبطت مصادر المنضدة وأجهزة القياس، وركّب الدائرة بنفسك حسب الخطوات. التركيب التلقائي على Board 4 فقط لأن توصيلات ثقوب Board 1–3 غير مؤكدة.`
    : `✓ “${L(E.t)}” prepared on ${BOARDS[board].short}: bench and meters are set; build the circuit yourself from the steps. Automatic placement is on Board 4 only, as Boards 1–3 socket connections are unverified.`);
}

// ---------- experiment pages ----------
const CONTENT = { videos: {}, hidden_parts: [], hidden_exps: [], custom: [], announcement: { on: false, text: '' } };   // filled from the server on the project website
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
  if (E.ac) t.push(ar ? `المصدر المتردد المعزول: ${E.ac.v} V و${E.ac.f} Hz` : `Isolated AC supply: ${E.ac.v} V, ${E.ac.f} Hz`);
  Object.keys(E.meters || {}).forEach(M => t.push((ar ? 'ملتيميتر ' : 'Multimeter ') + M));
  if (E.scope) t.push(ar ? 'أوسيلسكوب TDS 2002B' : 'Oscilloscope TDS 2002B');
  t.push(ar ? 'Board 4 (محطة التجارب الحرة) وأسلاك توصيل' : 'Board 4 (free prototyping station) and jumper wires');
  return t;
}
function expVideo(key) {
  const v = CONTENT.videos[key], ar = S.lang === 'ar';
  if (!v || !v.url) return `<p class="hint">🎬 ${ar ? 'لا يوجد مقطع فيديو أصلي لهذا الموضوع بعد؛ الشرح التفاعلي المصوّر أدناه كامل ويغني عنه.' : 'No original video for this topic yet; the illustrated interactive explanation below is complete.'}</p>`;
  const media = /\.(mp4|webm|ogg)(\?|$)/i.test(v.url);
  return media ? `<video controls preload="metadata" src="${esc(v.url)}" style="width:100%;max-height:360px;border-radius:10px;background:#000">${v.captions ? `<track kind="subtitles" src="${esc(v.captions)}" srclang="ar" label="العربية" default>` : ''}</video>${v.source ? `<p class="hint">${ar ? 'المصدر' : 'Source'}: ${esc(v.source)}</p>` : ''}`
    : `<p><a class="btnlink" href="${esc(v.url)}" target="_blank" rel="noopener">▶ ${ar ? 'مشاهدة الفيديو' : 'Watch the video'}</a>${v.source ? ` <span class="hint">${esc(v.source)}</span>` : ''}</p>`;
}
function expPage(id) {
  const E = expById(id); if (!E) return; const ar = S.lang === 'ar', Lt = expLayout(E), { P, c } = expDefaultsCtx(E, Lt);
  const parts = Lt.comps.map(x => `<tr><td>${esc(x.id)}</td><td>${L(PARTS[x.type])}</td><td dir="ltr">${esc(valueLabel(x) || '')}</td></tr>`).join('');
  const pinTxt = x => x.pins.map((s, i) => `${esc(PARTS[x.type].pins[i])}→<b>${esc(s)}</b>`).join(' · ');
  const conn = Lt.comps.map(x => `<tr><td>${esc(x.id)}</td><td dir="ltr">${pinTxt(x)}</td></tr>`).join('') + Lt.wires.map(w => `<tr><td>${ar ? 'سلك' : 'wire'}</td><td dir="ltr">${esc(w.a)} ↔ ${esc(w.b)}</td></tr>`).join('')
    + Object.entries(Lt.inst).filter(([k, m]) => /^M\d$/.test(k) && m.red).map(([k, m]) => `<tr><td>${k}</td><td dir="ltr">${m.dial} · ${ar ? 'أحمر' : 'red'} ${m.red} · ${ar ? 'أسود' : 'black'} ${m.black}</td></tr>`).join('')
    + Lt.inst.SC.ch.filter(x => x.tip).map((x, i) => `<tr><td>CH${i + 1}</td><td dir="ltr">tip ${x.tip} · clip ${x.clip} · ${fmtSI(x.vdiv, 'V')}/div</td></tr>`).join('');
  const th = E.expect.map(x => `<tr><td>${L(x.l)}</td><td dir="ltr">${fmtQ(x.v(P, c), x.u)}</td><td dir="ltr">±${Math.round(x.tol * 100)}%</td></tr>`).join('');
  const loaded = S.board === 'B4' && S.P.exp === id;
  modal(L(E.t), `<p><span class="chip2">${L(EXP_CAT[E.cat])}</span> <span class="chip2">${L(EXP_LVL[E.lvl])}</span></p>${expVideo('exp:' + id)}
    <p><b>${ar ? 'الهدف' : 'Goal'}:</b> ${L(E.goal)}</p>
    <div class="row"><label class="row" style="gap:6px">${ar ? 'البورد' : 'Board'} <select id="expBoard">${Object.keys(BOARDS).map(b => `<option value="${b}" ${b === S.board ? 'selected' : ''}>${BOARDS[b].short}${b === 'B4' ? '' : (ar ? ' (تركيب يدوي)' : ' (manual build)')}</option>`).join('')}</select></label><button class="on" onclick="expLoad('${id}',{},false,$('#expBoard').value)">${ic('plus')}${ar ? 'تركيب على البورد المختار' : 'Build on the chosen board'}</button><button onclick="testStart('${id}')">${ic('check')}${ar ? 'اختبار عملي على Board 4 (قيم خاصة ودرجة)' : 'Practical test on Board 4 (own values, graded)'}</button>${loaded ? `<button onclick="expCompare('${id}')">${ic('check')}${ar ? 'قارن النتائج' : 'Compare results'}</button>` : ''}${CAP.sample ? `<button onclick="aiOpenWith('${ar ? 'علمني كيف أنفذ تجربة' : 'Teach me how to do the experiment'}: ${esc(L(E.t))}')">${ic('spark')}${ar ? 'اشرحها لي' : 'Explain it to me'}</button>` : `<button disabled title="${ar ? 'المتدرب الآلي يحتاج خادم المعمل' : 'The AI assistant needs the lab server'}">${ic('spark')}${ar ? 'اشرحها لي (غير متاح هنا)' : 'Explain it to me (not available here)'}</button>`}</div>
    ${E.sch ? `<h4>${ar ? 'مخطط الدائرة' : 'Circuit diagram'}</h4><div class="schwrap">${schSVG(E.sch())}</div>` : ''}
    <h4>${ar ? 'الأدوات المطلوبة' : 'Equipment'}</h4><ul>${expTools(E).map(x => `<li>${x}</li>`).join('')}</ul>
    <h4>${ar ? 'العناصر المطلوبة' : 'Components'}</h4><table class="st">${parts}</table>
    <h4>${ar ? 'خطوات التنفيذ' : 'Procedure'}</h4><ol>${L(E.steps).map(s => `<li>${s}</li>`).join('')}</ol>
    <details><summary>${ar ? 'جدول التوصيل على Board 4 (للتركيب اليدوي)' : 'Board 4 wiring table (to build by hand)'}</summary><table class="st">${conn}</table></details>
    <h4>${ar ? 'طريقة القياس' : 'How to measure'}</h4><p>${L(E.measure)}</p>
    <h4>${ar ? 'النتائج المتوقعة (محسوبة نظريًا)' : 'Expected results (theory)'}</h4><table class="st"><tr><th>${ar ? 'الكمية' : 'Quantity'}</th><th>${ar ? 'القيمة' : 'Value'}</th><th>${ar ? 'السماحية' : 'Tolerance'}</th></tr>${th}</table><div id="expCmp"></div>
    <h4>${ar ? 'القوانين المستخدمة' : 'Laws used'}</h4>${E.laws.map(l => `<code>${esc(l)}</code>`).join(' ')}
    <h4>${ar ? 'أخطاء شائعة' : 'Common mistakes'}</h4><ul>${L(E.mistakes).map(m => `<li>${m}</li>`).join('')}</ul>
    <h4>${ar ? 'أسئلة تدريبية' : 'Practice questions'}</h4>${E.qs.map(q => `<details class="qa"><summary>${L(q.q)}</summary><p>${L(q.a)}</p></details>`).join('')}
    ${CAP.owner ? contentEditor('exp:' + id) : ''}`);
}
function expCompare(id) {
  const ar = S.lang === 'ar', box = $('#expCmp'); if (!box || testBlocked()) return;
  if (!S.running || !S.last) { box.innerHTML = `<p class="note">${ar ? 'شغّل المحاكاة أولًا (زر التشغيل)، ثم اضغط «قارن النتائج».' : 'Run the simulation first, then press “Compare results”.'}</p>`; return; }
  const r = expResults(id);
  box.innerHTML = `<h4>${ar ? 'النظرية مقابل المحاكاة' : 'Theory vs simulation'}</h4><table class="st"><tr><th>${ar ? 'الكمية' : 'Quantity'}</th><th>${ar ? 'محسوب' : 'Theory'}</th><th>${ar ? 'من المحاكاة' : 'Simulated'}</th><th></th></tr>${r.map(x => `<tr><td>${L(x.l)}</td><td dir="ltr">${fmtQ(x.th, x.u)}</td><td dir="ltr">${fmtQ(x.sim, x.u)}</td><td>${x.missing ? (ar ? 'العنصر حُذف' : 'part removed') : x.ok ? '✔' : '✖'}</td></tr>`).join('')}</table>
    <p class="hint">${r.every(x => x.ok) ? (ar ? 'النتائج ضمن السماحية. القيم المحسوبة تستخدم قيم العناصر الحالية، فإن غيّرت قيمة يتغير الحساب معها.' : 'Within tolerance. The theory uses the parts\' present values, so it follows your edits.') : (ar ? 'فرق خارج السماحية: راجع «فحص الدائرة»، وتأكد من التوصيل وإعدادات المصادر، أو انتظر استقرار المحاكاة ثانيتين.' : 'Outside tolerance: run “Check circuit”, verify wiring and source settings, or let the simulation settle for two seconds.')}</p>`;
}
function expPanel() {
  const ar = S.lang === 'ar', q = (expPanel.q || '').toLowerCase(), cat = expPanel.cat || '';
  const list = EXP_LIB.filter(e => !CONTENT.hidden_exps.includes(e.id) && (!cat || e.cat === cat) && (!q || (e.t.ar + ' ' + e.t.en).toLowerCase().includes(q)));
  return `<p class="hint">${ar ? `${EXP_LIB.length} تجربة؛ كل تجربة تُركّب نفسها على Board 4 في مشروع جديد وتُقارن نتائجها بالحساب النظري.` : `${EXP_LIB.length} experiments; each builds itself on Board 4 as a new project and compares its results with theory.`}</p>
    <input placeholder="${ar ? 'بحث في التجارب' : 'Search experiments'}" value="${esc(expPanel.q || '')}" oninput="expPanel.q=this.value;renderLib()" style="width:100%">
    <div class="row" style="margin:6px 0">${[['', ar ? 'الكل' : 'All'], ...Object.entries(EXP_CAT).map(([k, v]) => [k, L(v)])].map(([k, v]) => `<button class="mini ${cat === k ? 'on' : ''}" onclick="expPanel.cat='${k}';renderLib()">${v}</button>`).join('')}</div>`
    + list.map(e => `<button class="lst" onclick="expPage('${e.id}')"><b>${L(e.t)}</b><br><small>${L(EXP_CAT[e.cat])} · ${L(EXP_LVL[e.lvl])}</small></button>`).join('')
    + (CONTENT.custom.length ? `<div class="cat">${ar ? 'محتوى أضافه المالكون' : 'Added by the owners'}</div>` + CONTENT.custom.map((x, i) => `<button class="lst" onclick="customPage(${i})"><b>${esc(x.title)}</b></button>`).join('') : '');
}
