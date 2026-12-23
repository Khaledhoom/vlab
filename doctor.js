// ===== Circuit doctor: finds wiring and measurement mistakes, explains why, and proposes fixes =====
// Static checks read the topology (sockets joined by the board's strips and by wires); live checks read the last
// simulated window. Every issue: { sev: 'err'|'warn'|'tip', title, why, fix: [..], at: {t:'c'|'w', id} }.
const DOC = { last: '', seen: new Set(), open: false };
function doctorNets() {                    // sockets → electrical nets through board strips, jumper parts and wires (not the scope chassis, which is checked on its own)
  const up = {}, keyOf = id => S.sockMap[id] ? S.sockMap[id].key : id;
  const find = x => { while (up[x] != null && up[x] !== x) x = up[x]; return x; };
  const join = (a, b) => { a = find(String(a)); b = find(String(b)); if (a !== b) up[a] = b; };
  for (const c of S.P.comps) if (UNION_PARTS[c.type]) for (let k = 1; k < c.pins.length; k++) join(keyOf(c.pins[0]), keyOf(c.pins[k]));
  for (const w of S.P.wires) join(keyOf(w.a), keyOf(w.b));
  return { net: id => find(String(keyOf(id))) };
}
function activeSources() {                 // energised outputs with their two terminals (socket ids or board keys)
  const b = S.P.bench, out = [], ar = S.lang === 'ar';
  if (b) {
    b.ps.forEach((c, k) => { if (c.on && !c.trip) out.push({ id: 'S_bps' + k, name: `${ar ? 'مصدر الطاولة' : 'Bench supply'} CH${k + 1}`, a: k ? 'bP2p' : 'bP1p', b: k ? 'bP2m' : 'bP1m', V: c.v, kind: 'bench', ch: k }); });
    if (b.fg.on) out.push({ id: 'S_bfg', name: ar ? 'مولد الإشارات' : 'Function generator', a: 'bFGo', b: 'bFGc', V: b.fg.vpp / 2 + Math.abs(b.fg.offs || 0), kind: 'fg' });
    if (b.ac.on && !b.ac.blown) out.push({ id: 'S_bac', name: ar ? 'المصدر المتردد' : 'AC supply', a: 'bACa', b: 'bACb', V: b.ac.v * Math.SQRT2, kind: 'ac' });
  }
  if (S.P.mains) for (const s of BOARDS[S.board].sources) if (Array.isArray(s.key) && typeof s.key[0] === 'string' && s.key.length === 2 && s.kind !== 'gen' && s.kind !== '3ph')
    out.push({ id: 'S_' + s.id, name: s.label, a: s.key[0], b: s.key[1], V: Math.abs(s.V || s.max || 0), kind: 'board', keys: true });
  return out;
}
function doctor() {
  const ar = S.lang === 'ar', P = S.P, d = S.last, I = [], { net } = doctorNets(), T = (a, e) => ar ? a : e;
  const add = (sev, title, why, fix, at) => I.push({ sev, title, why, fix, at });
  const name = c => `${c.id} ${L(PARTS[c.type])}`, netK = k => net(k);
  const srcs = activeSources(), deg = {};
  const touch = id => { const r = net(id); deg[r] = (deg[r] || 0) + 1; };
  P.comps.forEach(c => c.pins.forEach(touch));
  for (const s of srcs) { touch(s.a); touch(s.b); }
  const instPins = [];
  ['M1', 'M2', 'M3'].forEach(M => { const m = P.inst[M]; if (m && m.red && m.black) instPins.push(m.red, m.black); });
  P.inst.SC.ch.forEach(c => { if (c.tip) instPins.push(c.tip); if (c.clip) instPins.push(c.clip); });

  // --- nothing to simulate yet
  if (!P.comps.length) { add('tip', T('البورد فارغ', 'The board is empty'), T('لا توجد عناصر لتكوين دائرة.', 'There are no parts to form a circuit.'), [T('ركّب العناصر من تبويب «العناصر» ثم وصّلها بالأسلاك.', 'Place parts from the Components tab and wire them.'), T('افتح «دليل الاستخدام ← البدء السريع».', 'Open the User guide → Quick start.')]); return I; }
  // --- power
  const benchOffWired = P.bench && P.bench.ps.some((c, k) => !c.on && P.wires.some(w => [w.a, w.b].some(x => x === (k ? 'bP2p' : 'bP1p') || x === (k ? 'bP2m' : 'bP1m'))));
  if (!srcs.length) add('err', T('لا يوجد مصدر تغذية مُشغّل', 'No power source is switched on'), T('الدائرة بلا طاقة، لذلك كل الجهود والتيارات صفر.', 'The circuit has no energy, so every voltage and current is zero.'),
    [benchOffWired ? T('مصدر الطاولة موصول لكنه مطفأ: افتح تبويب «التغذية» واضغط I/O للقناة.', 'The bench supply is wired but off: open Power and press I/O for the channel.') : T('شغّل مصدر الطاولة من تبويب «التغذية» ووصّل طرفيه + و − بالدائرة.', 'Switch on the bench supply in Power and wire its + and − to the circuit.'),
      BOARDS[S.board].sources.length ? T('في لوحات التدريب شغّل مفتاح MAINS أولًا.', 'On a trainer board switch MAINS on first.') : T('في Board 4 وصّل المصدر بأطراف V+ و⏚ ثم وصّل الأطراف بخطوط + و− بأسلاك.', 'On Board 4 wire the supply to V+ and ⏚, then jumper the posts to the + and − rails.')]);
  for (const s of srcs) {
    const ra = net(s.a), rb = net(s.b), used = (deg[ra] || 0) > 1 || (deg[rb] || 0) > 1 || instPins.some(p => net(p) === ra || net(p) === rb);
    if (ra === rb) add('err', T(`قصر مباشر على ${s.name}`, `Direct short across ${s.name}`), T('طرفا المصدر متصلان ببعض بسلك أو بنفس عمود التوصيل، فيمر أقصى تيار دون حمل.', 'The two terminals are joined by a wire or the same strip, so maximum current flows with no load.'),
      [T('افصل السلك الذي يربط الطرف + بالطرف − مباشرة.', 'Remove the wire joining + directly to −.'), T('ضع الحمل (مقاومة، LED مع مقاومة…) بين الطرفين.', 'Put the load (resistor, LED with resistor…) between the terminals.'), T('في Board 4 تأكد أن + و − ليسا في نفس العمود a–e.', 'On Board 4 make sure + and − are not in the same a–e column.')]);
    else if (!used && s.kind !== 'board') add('warn', T(`${s.name} مُشغّل لكنه غير موصول بالدائرة`, `${s.name} is on but not connected to the circuit`), T('لا يصل أي سلك من طرفي المصدر إلى عناصر الدائرة.', 'No wire runs from its terminals to the circuit.'),
      [T('اختر سلك «موز» ثم اضغط طرف المصدر ثم نقطة في الدائرة (أو طرف V+ في Board 4).', 'Pick a banana wire, tap the supply terminal, then a point in the circuit (or V+ on Board 4).')]);
  }
  // --- 220 V mains outlet: it may feed only a transformer primary
  if (P.bench && P.bench.ac.on && P.bench.ac.mains) {
    const outlet = [net('bACa'), net('bACb')], bad = P.comps.filter(c => c.pins.some((pp, i) => outlet.includes(net(pp)) && (c.type !== 'XFMR' || i > 1)));   // any pin but a primary P1/P2
    if (bad.length) add('err', T('جهد الشبكة 220V موصول بغير ابتدائي المحول', '220 V mains is connected to something other than a transformer primary'), T('مأخذ 220V خطر على الحياة ويجب أن يغذي ابتدائي المحول فقط؛ الدائرة تُبنى على الثانوي المعزول.', '220 V is lethal and must feed only the transformer primary; the circuit is built on the isolated secondary.'),
      [T('وصّل طرفي المأخذ بطرفي P1 وP2 للمحول فقط.', 'Wire the outlet only to the transformer P1 and P2.')], { t: 'c', id: bad[0].id });
  }
  // --- part topology
  for (const c of P.comps) {
    const D = PARTS[c.type], rs = c.pins.map(net);
    // shorted: a 2-pin part with both pins on one node, a pot with its A and B ends tied (wiper to an end is a rheostat), any other part with every pin on one node
    const shorted = c.type !== 'JMP' && rs.length >= 2 && (c.type === 'POT' ? rs[0] === rs[2] : new Set(rs).size === 1);
    if (shorted)
      add('warn', T(`${name(c)}: الطرفان على نفس النقطة`, `${name(c)}: pins on the same node`), T('العنصر مقصور: التيار يمر حوله لا خلاله، فلا يعمل ولا يقاس عليه جهد.', 'The part is shorted: current bypasses it, so it does nothing and shows no voltage.'),
        [T('انقل أحد الطرفين إلى عمود آخر — في Board 4 كل عمود من 5 ثقوب (a–e) نقطة واحدة.', 'Move one pin to another column — on Board 4 each 5-hole column (a–e) is one node.'), T('افحص أن السلك لا يربط طرفي العنصر ببعضهما.', 'Check no wire joins the two pins.')], { t: 'c', id: c.id });
    c.pins.forEach((p, i) => { if ((deg[net(p)] || 0) <= 1 && !instPins.some(q => net(q) === net(p)) && !P.wires.some(w => net(w.a) === net(p) || net(w.b) === net(p)))
      add('warn', T(`${name(c)}: الطرف ${D.pins[i]} غير موصول`, `${name(c)}: pin ${D.pins[i]} is not connected`), T('طرف حر يعني أن الدائرة مفتوحة عنده فلا يمر تيار في هذا الفرع.', 'A free pin leaves the circuit open there, so no current flows in that branch.'),
        [T(`وصّل الطرف (${p}) بسلك إلى النقطة المطلوبة، أو ضع طرف عنصر آخر في نفس العمود.`, `Wire pin (${p}) to where it belongs, or put another part's lead in the same column.`)], { t: 'c', id: c.id }); });
  }
  // --- instruments wiring
  ['M1', 'M2', 'M3'].forEach(M => {
    const m = P.inst[M]; if (!m) return; const nm = `${M} ${m.model}`, cur = ['AAC', 'ADC', 'UA', 'MA', 'AA'].includes(m.dial);
    if ((m.red || m.black) && m.dial === 'OFF') add('tip', T(`${nm}: القرص على OFF`, `${nm}: dial is OFF`), T('المجسات موصولة لكن الجهاز مطفأ فلا تظهر أرقام.', 'Probes are connected but the meter is off, so no digits appear.'), [T('أدر القرص إلى V⎓ للجهد المستمر، V~ للمتردد، Ω للمقاومة، A للتيار.', 'Turn the dial to V⎓ (DC volts), V~ (AC), Ω (resistance) or A (current).')]);
    if (m.dial !== 'OFF' && (!m.red || !m.black)) add('tip', T(`${nm}: مجس غير موصول`, `${nm}: a probe is not connected`), T('القياس يحتاج المجسين الأحمر والأسود على نقطتين.', 'A measurement needs both red and black probes on two points.'), [T('اضغط «المجس الأحمر» ثم ثقبًا، ثم «المجس الأسود» ثم ثقبًا آخر.', 'Press “Red probe”, tap a socket, then “Black probe” and another socket.')]);
    if (m.red && m.black && net(m.red) === net(m.black) && !cur) add('warn', T(`${nm}: المجسان على نفس النقطة`, `${nm}: both probes on the same node`), T('الجهد بين نقطة ونفسها صفر دائمًا.', 'The voltage between a node and itself is always zero.'), [T('ضع الأحمر على طرف العنصر والأسود على طرفه الآخر (أو على الأرضي).', 'Put red on one side of the part and black on the other side (or ground).')]);
    if (m.jack !== 'V' && !cur && m.dial !== 'OFF') add('err', T(`${nm}: المجس الأحمر في منفذ التيار والقرص على ${m.dial}`, `${nm}: red lead in the current jack with the dial on ${m.dial}`), T('منفذ A مقاومته شبه صفرية؛ وضعه على نقطتين بينهما جهد يسبب قصرًا ويصهر الفيوز.', 'The A jack is almost zero ohms; across a voltage it is a short and blows the fuse.'), [T('أعد المجس الأحمر إلى منفذ VΩ لقياس الجهد أو المقاومة.', 'Move the red lead back to VΩ for voltage or resistance.'), T('لقياس التيار أدر القرص إلى A وضع الجهاز على التوالي.', 'For current turn the dial to A and put the meter in series.')]);
    if (cur && m.red && m.black && srcs.some(s => { const a = net(s.a), b = net(s.b); return (net(m.red) === a && net(m.black) === b) || (net(m.red) === b && net(m.black) === a); }))
      add('err', T(`${nm}: الأميتر على التوازي مع المصدر`, `${nm}: ammeter connected across the source`), T('الأميتر يُوضع على التوالي؛ وضعه على طرفي المصدر قصر يصهر فيوز الجهاز.', 'An ammeter goes in series; across the source it is a short that blows the meter fuse.'), [T('افتح الدائرة في نقطة واحدة، وضع الجهاز بين طرفي الفتحة (الأحمر نحو +).', 'Break the circuit at one point and place the meter across the gap (red towards +).'), T('بعد الإصلاح استبدل الفيوز من بطاقة الجهاز إن ظهر OL.', 'After fixing, replace the fuse from the meter card if it shows OL.')]);
    if (['OHM', 'CONT', 'DIODE'].includes(m.dial) && m.red && m.black && d && d.obs[M + '_V'] && srcs.length && P.comps.some(c => { const r = c.pins.map(net); return r.includes(net(m.red)) || r.includes(net(m.black)); }) && srcs.some(s => deg[net(s.a)] > 1))
      add('warn', T(`${nm}: قياس المقاومة والدائرة مغذّاة`, `${nm}: measuring resistance in a powered circuit`), T('الأوميتر يحقن تيارًا صغيرًا ويقيس الجهد؛ وجود مصدر شغّال يفسد القراءة وقد يضر الجهاز.', 'An ohmmeter injects a small current; a live source corrupts the reading and can damage the meter.'), [T('أطفئ المصدر أو افصله، ويُفضّل فصل أحد طرفي العنصر المقاس عن الدائرة.', 'Switch the source off or disconnect it, preferably lift one lead of the part being measured.')]);
  });
  const chs = P.inst.SC.ch;
  chs.forEach((c, i) => { if (c.tip && !c.clip) add('warn', T(`الأوسيلسكوب CH${i + 1}: مشبك الأرضي غير موصول`, `Scope CH${i + 1}: ground clip not connected`), T('القناة تقيس فرق الجهد بين الطرف والمشبك؛ بلا مشبك لا توجد قراءة صحيحة.', 'The channel measures tip versus clip; without the clip there is no valid reading.'), [T('ضع مشبك الأرضي على أرضي الدائرة (الطرف − للمصدر أو COM للمولد).', 'Clip ground to the circuit ground (supply − or generator COM).')]); });
  if (chs[0].clip && chs[1].clip && net(chs[0].clip) !== net(chs[1].clip))
    add('err', T('مشبكا الأرضي للقناتين على نقطتين مختلفتين', 'The two ground clips are on different nodes'), T('مشبكا القناتين متصلان داخل الجهاز بالهيكل نفسه، فوضعهما على نقطتين مختلفتين يقصر الجزء بينهما.', 'Both clips share the scope chassis, so placing them on two nodes shorts whatever is between them.'), [T('ضع المشبكين على نفس نقطة الأرضي.', 'Put both clips on the same ground node.'), T('لقياس جهد عنصر غير مؤرض استخدم القناتين ثم MATH: CH1−CH2.', 'To see a floating part use both tips and MATH: CH1−CH2.')]);
  if (chs.some(c => c.tip && c.clip) && !srcs.length) add('tip', T('الأوسيلسكوب موصول ولا توجد إشارة', 'Scope connected but there is no signal'), T('المصادر كلها مطفأة.', 'All sources are off.'), [T('شغّل مولد الإشارات (OUTPUT) ثم اضغط AUTOSET.', 'Switch the generator OUTPUT on, then press AUTOSET.')]);

  // --- live checks from the last simulated window
  if (S.simErr) add('err', T('تعذّر حل الدائرة (عدم تقارب)', 'The circuit could not be solved (no convergence)'), T('غالبًا يوجد قصر مباشر على مصدر، أو قيم غير منطقية (0 Ω، سعة ضخمة جدًا)، أو مصدرا جهد على التوازي بقيمتين مختلفتين.', 'Usually a direct short across a source, unrealistic values (0 Ω, huge capacitance) or two voltage sources in parallel with different values.'), [T('افحص القصر بين + و −.', 'Check for a short between + and −.'), T('راجع القيم التي عدّلتها أخيرًا وتراجع عنها بـ ↶ إن لزم.', 'Review the values you edited last and undo with ↶ if needed.')]);
  if (d) {
    const maxV = Math.max(0, ...srcs.map(s => s.V));
    for (const c of P.comps) {
      const st = d.el[c.id], D = PARTS[c.type], p = c.p; if (!st) continue;
      const isLED = D.sym === 'LED' || /LED/.test(c.type);
      if (isLED && Math.abs(st.Imean) > (p.Imax || 0.02)) { const Rn = Math.max(10, (maxV - 2) / 0.015);
        add('err', T(`${name(c)}: تيار زائد ${fmtSI(st.Imean, 'A')} — سيحترق`, `${name(c)}: overcurrent ${fmtSI(st.Imean, 'A')} — it will burn`), T(`أقصى تيار للـ LED هو ${fmtSI(p.Imax || 0.02, 'A')}. الـ LED يحتاج مقاومة على التوالي تحدّ التيار.`, `The LED is rated ${fmtSI(p.Imax || 0.02, 'A')}. It needs a series resistor to limit the current.`),
          [T(`أضف مقاومة على التوالي: R = (Vs − Vf) / I ≈ (${maxV.toFixed(1)} − 2) / 0.015 ≈ ${fmtSI(Rn, 'Ω')} (أقرب قيمة قياسية أكبر).`, `Add a series resistor: R = (Vs − Vf) / I ≈ (${maxV.toFixed(1)} − 2) / 0.015 ≈ ${fmtSI(Rn, 'Ω')} (next standard value up).`), T('أو اخفض جهد المصدر.', 'Or lower the supply voltage.')], { t: 'c', id: c.id }); }
      else if (isLED && st.Vmean < -(p.BV || 5) * 0.9) add('err', T(`${name(c)}: الـ LED معكوس وفي الانهيار العكسي`, `${name(c)}: LED reversed and in reverse breakdown`), T(`الجهد العكسي ${fmtSI(-st.Vmean, 'V')} أكبر من تحمّل الـ LED (${p.BV || 5} V)، فيمر تيار عكسي يتلفه.`, `The reverse voltage ${fmtSI(-st.Vmean, 'V')} exceeds the LED rating (${p.BV || 5} V), so a damaging reverse current flows.`), [T('اقلب الـ LED: الأنود (A، الرجل الأطول) نحو الموجب والكاثود (K) نحو السالب.', 'Turn the LED round: anode (A, longer leg) to +, cathode (K) to −.'), T('في الدوائر المترددة ضع دايود حماية عكسي على التوازي مع الـ LED.', 'In AC circuits add a reverse protection diode across the LED.')], { t: 'c', id: c.id });
      else if (isLED && st.Vmean < -0.6 && Math.abs(st.Imean) < 1e-5) add('warn', T(`${name(c)}: الـ LED معكوس ولا يضيء`, `${name(c)}: LED reversed — it does not light`), T('الأنود (A، الرجل الأطول) يجب أن يكون نحو الموجب، والكاثود (K، الحافة المسطحة) نحو السالب.', 'The anode (A, longer leg) must face +, the cathode (K, flat edge) must face −.'), [T('احذف الـ LED وركّبه بالترتيب المعاكس، أو بدّل سلكي الطرفين.', 'Delete the LED and place it the other way round, or swap the two wires.')], { t: 'c', id: c.id });
      if (c.type === 'CE' && st.Vmin < -0.5) add('err', T(`${name(c)}: مكثف كيميائي بقطبية معكوسة`, `${name(c)}: electrolytic capacitor reversed`), T('المكثف الكيميائي قطبي؛ الجهد العكسي يتلفه وقد ينفجر في الواقع.', 'Electrolytics are polarised; reverse voltage damages them and can make them burst.'), [T('ضع الطرف + نحو الجهد الأعلى والطرف − نحو الأرضي.', 'Put + towards the higher voltage and − towards ground.'), T('للإشارات المترددة استخدم مكثفًا غير قطبي (سيراميك/فيلم).', 'For AC signals use a non-polar (ceramic/film) capacitor.')], { t: 'c', id: c.id });
      if (p.P && st.P > p.P) add('err', T(`${name(c)}: قدرة ${fmtSI(st.P, 'W')} أكبر من تحمّلها ${p.P} W`, `${name(c)}: dissipates ${fmtSI(st.P, 'W')}, rated ${p.P} W`), T('العنصر يسخن فوق حده وقد يحترق.', 'The part overheats and may burn.'), [T(`استخدم مقاومة قدرتها ≥ ${fmtSI(st.P * 2, 'W')} (ضعف القدرة المحسوبة للأمان).`, `Use a resistor rated ≥ ${fmtSI(st.P * 2, 'W')} (twice the computed power).`), T('أو زد قيمة المقاومة / اخفض الجهد لتقليل P = V²/R.', 'Or raise R / lower the voltage to reduce P = V²/R.')], { t: 'c', id: c.id });
      if (D.cat === 'trn' && st.Ib != null && Math.abs(st.Ib) > 0.05) add('err', T(`${name(c)}: تيار قاعدة ${fmtSI(st.Ib, 'A')} — لا توجد مقاومة قاعدة`, `${name(c)}: base current ${fmtSI(st.Ib, 'A')} — no base resistor`), T('القاعدة وصلة دايود؛ توصيلها بالمصدر مباشرة يمرر تيارًا كبيرًا يتلف الترانزستور.', 'The base is a diode junction; tying it straight to a supply drives a large current that destroys the transistor.'), [T('ضع مقاومة على التوالي مع القاعدة، مثلًا RB = (Vin − 0.7) / (IC/β×5) — قيم شائعة 1k–10k.', 'Put a resistor in series with the base, e.g. RB = (Vin − 0.7)/(IC/β×5) — typically 1k–10k.')], { t: 'c', id: c.id });
      if (p.Icmax && Math.abs(st.Imean) > p.Icmax) add('err', T(`${name(c)}: تيار المجمع/المصرف أكبر من الحد ${fmtSI(p.Icmax, 'A')}`, `${name(c)}: collector/drain current above ${fmtSI(p.Icmax, 'A')}`), T('الحمل يسحب تيارًا أكبر مما يتحمله العنصر.', 'The load draws more current than the part allows.'), [T('زد مقاومة الحمل أو استخدم ترانزستور قدرة أكبر.', 'Increase the load resistance or use a higher-current transistor.')], { t: 'c', id: c.id });
      if (p.Rth && 25 + st.P * p.Rth > 150) add('err', T(`${name(c)}: حرارة الوصلة ≈ ${(25 + st.P * p.Rth).toFixed(0)} °C`, `${name(c)}: junction ≈ ${(25 + st.P * p.Rth).toFixed(0)} °C`), T('فوق 150 °C يتلف شبه الموصل.', 'Above 150 °C the semiconductor fails.'), [T('قلّل القدرة المبددة أو استخدم مشتتًا حراريًا/عنصرًا أكبر.', 'Reduce dissipation or use a heatsink / larger device.')], { t: 'c', id: c.id });
      if (p.Vmax && Math.max(Math.abs(st.Vmax), Math.abs(st.Vmin)) > p.Vmax) add('err', T(`${name(c)}: جهد أعلى من ${p.Vmax} V`, `${name(c)}: voltage above ${p.Vmax} V`), T('تجاوز جهد العنصر المقنن يتلفه.', 'Exceeding the rated voltage damages the part.'), [T('استخدم عنصرًا بجهد مقنن أعلى أو اخفض جهد المصدر.', 'Use a higher-rated part or lower the supply.')], { t: 'c', id: c.id });
      if ((c.type === 'FUSE' || c.type === 'CB') && p.blown) add('err', T(`${name(c)}: ${c.type === 'FUSE' ? 'الفيوز منصهر' : 'القاطع فاصل'}`, `${name(c)}: ${c.type === 'FUSE' ? 'fuse blown' : 'breaker tripped'}`), T('مر تيار أكبر من المقنن بسبب حمل زائد أو قصر.', 'A current above its rating flowed — overload or short.'), [T('أصلح سبب القصر أولًا، ثم اضغط «استبدال الفيوز / إعادة القاطع» في خصائصه.', 'Fix the cause first, then press “Replace fuse / Reset breaker” in its inspector.')], { t: 'c', id: c.id });
    }
    for (const s of srcs) { const st = d.el[s.id], lim = s.kind === 'bench' ? P.bench.ps[s.ch].i : null;
      if (st && lim && Math.abs(st.Imean) > 0.97 * lim) add('warn', T(`${s.name} وصل حد التيار (CC)`, `${s.name} is in current limit (CC)`), T(`الدائرة تطلب أكثر من ${fmtSI(lim, 'A')}، فينخفض الجهد. السبب حمل زائد أو قصر.`, `The circuit asks for more than ${fmtSI(lim, 'A')}, so the voltage drops — overload or a short.`), [T('افحص القصر بين + و −.', 'Check for a short between + and −.'), T('إن كان الحمل صحيحًا فارفع حد التيار I limit تدريجيًا.', 'If the load is right, raise I limit gradually.')]); }
    if (P.bench) P.bench.ps.forEach((c, k) => { if (c.trip) add('err', T(`مصدر الطاولة CH${k + 1} فصل بالحماية ${c.trip}`, `Bench CH${k + 1} shut down by ${c.trip}`), c.trip === 'OVP' ? T('الجهد المضبوط أعلى من حد OVP.', 'The set voltage is above the OVP limit.') : T('التيار وصل الحد مع تفعيل OCP — قصر أو حمل زائد.', 'Current hit the limit with OCP on — short or overload.'), [T('أصلح السبب، ثم أطفئ القناة وشغّلها من تبويب «التغذية» لإعادة الضبط.', 'Fix the cause, then switch the channel off and on in Power to reset.')]); });
    for (const w of P.wires) { const st = d.el[w.id], Tw = WIRE_TYPES[w.type || 'banana']; if (st && st.Irms > Tw.Imax) add('err', T(`سلك ${L(Tw)} يحمل ${fmtSI(st.Irms, 'A')} > ${Tw.Imax} A`, `${L(Tw)} wire carries ${fmtSI(st.Irms, 'A')} > ${Tw.Imax} A`), T('السلك أرفع من التيار المار فيه ويسخن.', 'The wire is too thin for this current and heats up.'), [T('استخدم سلك «موز» أو «تغذية»، أو قلّل التيار.', 'Use a banana or power wire, or reduce the current.')], { t: 'w', id: w.id }); }
    ['M1', 'M2', 'M3'].forEach(M => { const m = P.inst[M]; if (m && m.fuseOK && Object.values(m.fuseOK).includes(false)) add('err', T(`${M}: فيوز الجهاز منصهر`, `${M}: meter fuse blown`), T('مر تيار كبير عبر منفذ التيار — غالبًا الجهاز وُضع على التوازي.', 'A large current went through the current jack — usually the meter was placed in parallel.'), [T('ضع الجهاز على التوالي ثم اضغط «استبدال الفيوز» في بطاقته.', 'Put the meter in series, then press “Replace fuse” on its card.')]); });
  }
  return I;
}
const SEV = { err: { ar: 'خطأ', en: 'Error', c: '#ff5c5c', i: '⛔' }, warn: { ar: 'تنبيه', en: 'Warning', c: '#ffb020', i: '⚠' }, tip: { ar: 'نصيحة', en: 'Tip', c: '#5aa9ff', i: '💡' } };
function doctorRun(silent) {              // refresh the issue list, status line, board marks; toast newly appeared errors
  const iss = faultActive() ? [] : doctor(), ar = S.lang === 'ar';   // silent during a fault challenge
  S.issues = iss; const errs = iss.filter(x => x.sev === 'err'), warns = iss.filter(x => x.sev === 'warn');
  const el = $('#stWarn');
  if (el) el.innerHTML = errs.length || warns.length ? `<button class="stdoc ${errs.length ? 'e' : 'w'}" onclick="doctorPanel()">${errs.length ? `⛔ ${errs.length} ${ar ? 'خطأ' : 'error(s)'}` : ''} ${warns.length ? `⚠ ${warns.length} ${ar ? 'تنبيه' : 'warning(s)'}` : ''} — ${esc((errs[0] || warns[0]).title)} · ${ar ? 'اضغط للحلول' : 'tap for fixes'}</button>` : '';
  if (!silent) for (const x of errs) { const k = x.title; if (!DOC.seen.has(k)) { DOC.seen.add(k); toast('⛔ ' + x.title); } }
  for (const k of [...DOC.seen]) if (!errs.some(x => x.title === k)) DOC.seen.delete(k);
  document.querySelectorAll('#board .bad').forEach(e => e.classList.remove('bad'));
  for (const x of iss) if (x.at && x.sev !== 'tip') { const e = document.querySelector(`#board [data-id="${x.at.id}"]`); if (e) e.classList.add('bad'); }
  if (DOC.open && $('#modal').classList.contains('show') && $('#docList')) $('#docList').innerHTML = doctorHTML(iss);
}
function doctorHTML(iss) {
  const ar = S.lang === 'ar'; if (!iss.length) return `<p class="okmsg">✓ ${ar ? 'لا توجد أخطاء توصيل أو قياس ظاهرة.' : 'No wiring or measurement problems found.'}</p>`;
  return ['err', 'warn', 'tip'].flatMap(s => iss.filter(x => x.sev === s)).map(x => `<div class="doc ${x.sev}"><div class="dh"><b>${SEV[x.sev].i} ${SEV[x.sev][ar ? 'ar' : 'en']}:</b> ${esc(x.title)}</div><p>${esc(x.why)}</p>
    <div class="df"><b>${ar ? 'الحلول المقترحة' : 'Suggested fixes'}:</b><ol>${x.fix.map(f => `<li>${esc(f)}</li>`).join('')}</ol></div>${x.at ? `<button onclick="docShow('${x.at.t}','${x.at.id}')">${ar ? 'أرني على البورد' : 'Show me on the board'}</button>` : ''}</div>`).join('');
}
function doctorPanel() {
  if (faultBlocked()) return;
  const ar = S.lang === 'ar'; DOC.open = true; const iss = doctor(); S.issues = iss;
  modal(ar ? 'مرشد الأخطاء — فحص الدائرة' : 'Circuit doctor — check', `<div id="docList">${doctorHTML(iss)}</div><p class="hint">${ar ? 'يتحدث هذا الفحص تلقائيًا أثناء المحاكاة. للشرح النظري اسأل المتدرب الآلي.' : 'This check updates live while simulating. Ask the AI Engineering Assistant for theory.'}</p>`);
}
function docShow(t, id) { closeModal(); DOC.open = false; S.sel = { t, id }; renderDyn(); renderSide(); const e = document.querySelector(`#board [data-id="${id}"]`); if (e) { e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 2400); } }
