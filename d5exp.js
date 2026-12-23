// ===== Board 5 experiments: digital logic on the Digital Trainer Board's own blocks =====
// Every connection names a jack printed on the board (B5 in board5.js). The check drives the real switches and pulse key
// of the simulated board and reads the Digital Output lamps from the simulation; nothing is filled in by hand.
const T5 = (ar, en) => ({ ar, en });
const D5EXP = [
  { id: 'd5and', t: T5('بوابة AND وبوابة NAND', 'AND and NAND gates'), lvl: 1,
    goal: T5('التحقق من جدول الحقيقة لبوابة AND ذات مدخلين ومخرجها المعكوس NAND.', 'Verify the truth table of a 2-input AND gate and its inverted output, NAND.'),
    theory: T5('مخرج AND يكون 1 فقط عندما يكون المدخلان 1 معًا: Q = A·B. ومخرج NAND هو عكسه: Q̅ = (A·B)̅.', 'AND is 1 only when both inputs are 1: Q = A·B. NAND is its inverse.'),
    wires: [['SW0', 'A20I0'], ['SW1', 'A20I1'], ['A20Q', 'LED0'], ['A20N', 'LED1']],
    ins: ['SW0', 'SW1'], outs: [['LED0', 'A·B (AND)'], ['LED1', '(A·B)̅ (NAND)']], f: (a, b) => [a & b, 1 - (a & b)],
    qs: [[T5('كم صفًا في جدول الحقيقة لبوابة بثلاثة مداخل؟', 'How many rows has the truth table of a 3-input gate?'), T5('2³ = 8 صفوف.', '2³ = 8 rows.')],
      [T5('لماذا تُسمى NAND بالبوابة الشاملة؟', 'Why is NAND called universal?'), T5('لأن أي دالة منطقية يمكن بناؤها من بوابات NAND وحدها.', 'Any logic function can be built from NAND gates alone.')]] },
  { id: 'd5or', t: T5('بوابة OR وبوابة NOR', 'OR and NOR gates'), lvl: 1,
    goal: T5('التحقق من جدول الحقيقة لبوابة OR ذات مدخلين ومخرجها المعكوس NOR.', 'Verify the truth table of a 2-input OR gate and its inverted output, NOR.'),
    theory: T5('مخرج OR يكون 1 إذا كان أي مدخل 1: Q = A + B. ومخرج NOR عكسه.', 'OR is 1 when any input is 1: Q = A + B. NOR is its inverse.'),
    wires: [['SW0', 'O20I0'], ['SW1', 'O20I1'], ['O20Q', 'LED0'], ['O20N', 'LED1']],
    ins: ['SW0', 'SW1'], outs: [['LED0', 'A+B (OR)'], ['LED1', '(A+B)̅ (NOR)']], f: (a, b) => [a | b, 1 - (a | b)],
    qs: [[T5('متى يكون مخرج NOR واحدًا؟', 'When is a NOR output 1?'), T5('فقط عندما تكون كل المداخل صفرًا.', 'Only when every input is 0.')]] },
  { id: 'd5not', t: T5('بوابة NOT (العاكس)', 'NOT gate (inverter)'), lvl: 1,
    goal: T5('التحقق من أن العاكس يعطي عكس مدخله.', 'Verify that the inverter outputs the opposite of its input.'),
    theory: T5('Q = A̅: المدخل 0 يعطي 1، والمدخل 1 يعطي 0.', 'Q = NOT A: 0 gives 1 and 1 gives 0.'),
    wires: [['SW0', 'N0I0'], ['N0Q', 'LED0']], ins: ['SW0'], outs: [['LED0', 'A̅']], f: a => [1 - a],
    qs: [[T5('ماذا ينتج عن عاكسين متتاليين؟', 'What do two inverters in series give?'), T5('الإشارة الأصلية نفسها: A̅̅ = A.', 'The original signal: NOT NOT A = A.')]] },
  { id: 'd5xor', t: T5('بوابة XOR وبناء XNOR', 'XOR gate and building XNOR'), lvl: 2,
    goal: T5('التحقق من XOR، ثم بناء XNOR بإضافة عاكس على مخرجها.', 'Verify XOR, then build XNOR by inverting its output.'),
    theory: T5('XOR يعطي 1 عندما يختلف المدخلان: Q = A⊕B. وXNOR يعطي 1 عندما يتساويان (مقارن المساواة).', 'XOR is 1 when the inputs differ: Q = A⊕B. XNOR is 1 when they are equal (equality comparator).'),
    wires: [['SW0', 'X0I0'], ['SW1', 'X0I1'], ['X0Q', 'LED0'], ['X0Q', 'N0I0'], ['N0Q', 'LED1']],
    ins: ['SW0', 'SW1'], outs: [['LED0', 'A⊕B (XOR)'], ['LED1', '(A⊕B)̅ (XNOR)']], f: (a, b) => [a ^ b, 1 - (a ^ b)],
    qs: [[T5('أين تُستخدم XOR عمليًا؟', 'Where is XOR used in practice?'), T5('في الجامع النصفي، ومولد التماثل (Parity)، ومقارنة البتات.', 'In the half adder, parity generators and bit comparison.')]] },
  { id: 'd5and4', t: T5('بوابة AND بأربعة مداخل', '4-input AND gate'), lvl: 1,
    goal: T5('التحقق من أن مخرج AND الرباعية يكون 1 فقط عند الحالة 1111.', 'Verify that a 4-input AND is 1 only at 1111.'),
    theory: T5('Q = A·B·C·D، وجدول الحقيقة 16 صفًا فيه صف واحد مخرجه 1.', 'Q = A·B·C·D: 16 rows, only one of them gives 1.'),
    wires: [['SW0', 'A40I0'], ['SW1', 'A40I1'], ['SW2', 'A40I2'], ['SW3', 'A40I3'], ['A40Q', 'LED0']],
    ins: ['SW0', 'SW1', 'SW2', 'SW3'], outs: [['LED0', 'A·B·C·D']], f: (a, b, c, d) => [a & b & c & d],
    qs: [[T5('كيف تبني AND رباعية من بوابات ثنائية؟', 'How do you build a 4-input AND from 2-input gates?'), T5('ثلاث بوابات: (A·B)·(C·D).', 'Three gates: (A·B)·(C·D).')]] },
  { id: 'd5demorgan', t: T5('نظرية دي مورغان', 'De Morgan’s theorem'), lvl: 2,
    goal: T5('إثبات أن (A·B)̅ = A̅ + B̅ عمليًا: المؤشران يتطابقان في كل الحالات.', 'Show that NOT(A·B) = NOT A + NOT B: both lamps agree in every case.'),
    theory: T5('الطرف الأيسر من مخرج NAND، والطرف الأيمن من عاكسين يغذيان بوابة OR. التطابق في الصفوف الأربعة يثبت النظرية.', 'The left side comes from a NAND output, the right side from two inverters feeding an OR gate. Agreement on all four rows proves it.'),
    wires: [['SW0', 'A20I0'], ['SW1', 'A20I1'], ['A20N', 'LED0'], ['SW0', 'N0I0'], ['SW1', 'N1I0'], ['N0Q', 'O20I0'], ['N1Q', 'O20I1'], ['O20Q', 'LED1']],
    ins: ['SW0', 'SW1'], outs: [['LED0', '(A·B)̅'], ['LED1', 'A̅ + B̅']], f: (a, b) => [1 - (a & b), 1 - (a & b)],
    qs: [[T5('اكتب الصيغة الثانية لنظرية دي مورغان.', 'Write the second form of De Morgan’s theorem.'), T5('(A+B)̅ = A̅·B̅.', 'NOT(A+B) = NOT A · NOT B.')]] },
  { id: 'd5half', t: T5('الجامع النصفي', 'Half adder'), lvl: 2,
    goal: T5('بناء جامع نصفي من XOR وAND والتحقق من المجموع والحمل.', 'Build a half adder from XOR and AND and check sum and carry.'),
    theory: T5('المجموع S = A⊕B، والحمل C = A·B. مثال: 1 + 1 = 10 بالثنائي، أي S = 0 وC = 1.', 'Sum S = A⊕B, carry C = A·B. Example: 1 + 1 = 10 in binary, so S = 0 and C = 1.'),
    wires: [['SW0', 'X0I0'], ['SW1', 'X0I1'], ['SW0', 'A20I0'], ['SW1', 'A20I1'], ['X0Q', 'LED0'], ['A20Q', 'LED1']],
    ins: ['SW0', 'SW1'], outs: [['LED0', 'S (sum)'], ['LED1', 'C (carry)']], f: (a, b) => [a ^ b, a & b],
    qs: [[T5('ما الذي ينقص الجامع النصفي ليصبح جامعًا كاملًا؟', 'What does a half adder lack to be a full adder?'), T5('مدخل الحمل القادم من الخانة السابقة (Cin).', 'A carry input from the previous bit (Cin).')]] },
  { id: 'd5full', t: T5('الجامع الكامل بالجامع الرباعي', 'Full adder with the 4-bit adder'), lvl: 2,
    goal: T5('استخدام الخانة الأولى من الجامع الرباعي كجامع كامل لثلاثة بتات.', 'Use bit 0 of the 4-bit adder as a full adder of three bits.'),
    theory: T5('X0 + Y0 + Cin: المجموع في S0 والحمل يظهر في S1 لأن بقية المداخل صفر. مثال: 1 + 1 + 1 = 11 بالثنائي.', 'X0 + Y0 + Cin: the sum is on S0 and the carry shows on S1, as the other inputs are 0. Example: 1 + 1 + 1 = 11 in binary.'),
    wires: [['SW0', 'ADX0'], ['SW1', 'ADY0'], ['SW2', 'ADCI'], ['ADS0', 'LED0'], ['ADS1', 'LED1']],
    ins: ['SW0', 'SW1', 'SW2'], outs: [['LED0', 'S0'], ['LED1', 'S1 (carry)']], f: (a, b, c) => [(a + b + c) & 1, (a + b + c) >> 1],
    qs: [[T5('كم جامعًا كاملًا يلزم لجمع عددين من 8 بتات؟', 'How many full adders add two 8-bit numbers?'), T5('ثمانية، يمرّ الحمل من كل خانة إلى التالية.', 'Eight, with the carry rippling from each bit to the next.')]] },
  { id: 'd5jk', t: T5('القلاب JK', 'JK flip-flop'), lvl: 3,
    goal: T5('دراسة حالات القلاب JK الأربع: تثبيت، ضبط، مسح، انقلاب، مع نبضة الساعة اليدوية.', 'Study the four JK states (hold, set, reset, toggle) with a manual clock pulse.'),
    theory: T5('يتغير المخرج عند الحافة الهابطة لنبضة الساعة: JK = 00 يثبت، 10 يضبط Q = 1، 01 يمسح Q = 0، 11 يعكس الحالة. المدخلان S̅ وR̅ غير الموصولين يبقيان مرتفعين (غير فعّالين).', 'Q changes on the falling clock edge: JK = 00 holds, 10 sets, 01 resets, 11 toggles. Unconnected S̅ and R̅ stay high (inactive).'),
    wires: [['SW0', 'JS0J'], ['SW1', 'JS0K'], ['KEY0', 'JS0C'], ['JS0Q', 'LED0'], ['JS0QN', 'LED1']],
    outs: [['LED0', 'Q'], ['LED1', 'Q̅']],
    seq: [[{ SW0: 1, SW1: 0 }, 'KEY0', [1, 0], T5('J=1، K=0 ثم نبضة: ضبط', 'J=1, K=0, pulse: set')], [{ SW0: 0, SW1: 0 }, 'KEY0', [1, 0], T5('J=0، K=0 ثم نبضة: تثبيت', 'J=0, K=0, pulse: hold')],
      [{ SW0: 0, SW1: 1 }, 'KEY0', [0, 1], T5('J=0، K=1 ثم نبضة: مسح', 'J=0, K=1, pulse: reset')], [{ SW0: 1, SW1: 1 }, 'KEY0', [1, 0], T5('J=1، K=1 ثم نبضة: انقلاب', 'J=1, K=1, pulse: toggle')],
      [{ SW0: 1, SW1: 1 }, 'KEY0', [0, 1], T5('نبضة أخرى: انقلاب', 'another pulse: toggle')]],
    qs: [[T5('ما الفرق بين القلاب JK وSR؟', 'How does JK differ from SR?'), T5('حالة JK = 11 مسموحة وتعكس المخرج، بينما SR = 11 حالة ممنوعة.', 'JK = 11 is allowed and toggles; SR = 11 is forbidden.')]] },
  { id: 'd5bcd', t: T5('العداد العشري BCD وشاشة 7 مقاطع', 'BCD counter and 7-segment display'), lvl: 3,
    goal: T5('عدّ النبضات من 0 إلى 9 وعرضها على شاشة 7 مقاطع وعلى المؤشرات بالثنائي.', 'Count pulses 0 to 9, shown on the 7-segment display and in binary on the lamps.'),
    theory: T5('يتقدم العداد عند الحافة الهابطة لكل نبضة ما دام EN = 1 (غير الموصول مرتفع)، وبعد 9 يعود إلى 0. المخارج Q0…Q3 تمثل الرقم بالثنائي (Q0 أقل خانة).', 'The counter advances on each falling edge while EN = 1 (unconnected is high) and returns to 0 after 9. Q0…Q3 give the digit in binary (Q0 least significant).'),
    wires: [['KEY0', 'BCC'], ['BCQ0', 'SG0A'], ['BCQ1', 'SG0B'], ['BCQ2', 'SG0C'], ['BCQ3', 'SG0D'], ['BCQ0', 'LED0'], ['BCQ1', 'LED1'], ['BCQ2', 'LED2'], ['BCQ3', 'LED3']],
    outs: [['LED0', 'Q0'], ['LED1', 'Q1'], ['LED2', 'Q2'], ['LED3', 'Q3']],
    seq: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => [{}, 'KEY0', [n & 1, (n >> 1) & 1, (n >> 2) & 1, (n >> 3) & 1], T5(`نبضة ← ${n}`, `pulse → ${n}`)]),
    qs: [[T5('لماذا يعود العداد BCD إلى الصفر بعد 9 لا بعد 15؟', 'Why does a BCD counter wrap after 9 rather than 15?'), T5('لأنه يمثل خانة عشرية واحدة؛ الحالات 1010…1111 غير مستخدمة.', 'It holds one decimal digit; states 1010…1111 are unused.')]] }
];

function d5Name(k) {                                     // a jack as printed, in words
  const ar = S.lang === 'ar', m = /^(A2|O2|A4|O4|X|N|JS|JR)(\d)(I\d|Q|N|J|K|C|S|R|QN)$/.exec(k);
  const kind = { A2: 'AND/NAND', O2: 'OR/NOR', A4: ar ? 'AND/NAND الرباعية' : '4-input AND/NAND', O4: ar ? 'OR/NOR الرباعية' : '4-input OR/NOR', X: 'XOR', N: 'NOT', JS: 'JK (S/R)', JR: 'JK (R)' };
  if (/^SW\d$/.test(k)) return ar ? `المفتاح ${k}` : `switch ${k}`;
  if (/^KEY\d$/.test(k)) return ar ? `مفتاح النبضة ${k}` : `pulse key ${k}`;
  if (/^LED\d$/.test(k)) return ar ? `المؤشر ${k.slice(3)} في Digital Output` : `Digital Output lamp ${k.slice(3)}`;
  if (/^SG0[A-D]$/.test(k)) return ar ? `المدخل ${k[3]} لخانة الآحاد في شاشة 7 مقاطع` : `7-segment units digit input ${k[3]}`;
  if (m) {
    const n = `${kind[m[1]]} ${ar ? 'رقم' : 'no.'} ${+m[2] + 1}`, p = m[3];
    if (p[0] === 'I') return ar ? `المدخل ${+p[1] + 1} لبوابة ${n}` : `input ${+p[1] + 1} of ${n}`;
    const out = { Q: ar ? 'المخرج Q' : 'output Q', N: ar ? 'المخرج المعكوس' : 'inverted output', QN: ar ? 'المخرج Q̅' : 'output Q̅', J: 'J', K: 'K', C: ar ? 'مدخل الساعة C' : 'clock input C', S: 'S̅', R: 'R̅' }[p];
    return `${out} ${ar ? 'في' : 'of'} ${n}`;
  }
  const fixed = { BCC: ar ? 'مدخل الساعة للعداد BCD' : 'BCD counter clock', ADCI: ar ? 'مدخل الحمل Cin للجامع' : 'adder carry-in Cin' };
  if (fixed[k]) return fixed[k];
  if (/^BCQ\d$/.test(k)) return ar ? `المخرج Q${k[3]} للعداد BCD` : `BCD counter output Q${k[3]}`;
  if (/^AD[XYS]\d$/.test(k)) return ar ? `الطرف ${k.slice(2)} للجامع الرباعي` : `4-bit adder ${k.slice(2)}`;
  return k;
}
const d5Exp = id => D5EXP.find(e => e.id === id);
function d5Rows(E) {                                     // the expected table: every input combination, or the pulse sequence
  if (E.seq) return E.seq.map(([set, key, exp, l]) => ({ label: L(l), set, key, exp }));
  const n = E.ins.length;
  return [...Array(1 << n)].map((_, r) => { const bits = E.ins.map((_, i) => (r >> (n - 1 - i)) & 1); return { label: bits.join(' '), set: Object.fromEntries(E.ins.map((k, i) => [k, bits[i]])), exp: E.f(...bits) }; });
}
function d5ExpPage(id) {
  const E = d5Exp(id); if (!E) return; const ar = S.lang === 'ar';
  const head = E.seq ? (ar ? 'الخطوة' : 'Step') : E.ins.join(' ');
  const rows = d5Rows(E).map(r => `<tr><td dir="ltr">${esc(r.label)}</td>${r.exp.map(v => `<td>${v}</td>`).join('')}<td class="d5r"></td></tr>`).join('');
  modal(L(E.t), `<p><span class="chip2">${ar ? 'المنطق الرقمي — Board 5' : 'Digital logic — Board 5'}</span> <span class="chip2">${L(EXP_LVL[E.lvl])}</span></p>${expVideo('exp:' + id)}
    <p><b>${ar ? 'الهدف' : 'Goal'}:</b> ${L(E.goal)}</p><p>${L(E.theory)}</p>
    <div class="row"><button class="primary" onclick="d5ExpBuild('${id}', true)">${ar ? 'ركّب التوصيلات على Board 5' : 'Wire it on Board 5'}</button>
      <button onclick="d5ExpBuild('${id}', false)">${ar ? 'جهّز البورد وأركّب بيدي' : 'Prepare the board, I wire it'}</button>
      <button onclick="d5ExpCheck('${id}')">${ar ? 'افحص التوصيل بالمحاكاة' : 'Check with the simulation'}</button></div>
    <h4>${ar ? 'الأدوات' : 'Equipment'}</h4><ul><li>${ar ? 'Board 5 — لوحة التدريب الرقمية، بمصدرها الداخلي +5 V (مفتاح MAINS)' : 'Board 5 — Digital Trainer, internal +5 V supply (MAINS switch)'}</li><li>${ar ? `${E.wires.length} أسلاك توصيل` : `${E.wires.length} patch leads`}</li></ul>
    <h4>${ar ? 'خطوات التوصيل' : 'Wiring steps'}</h4><ol>${E.wires.map(([a, b]) => `<li>${esc(d5Name(a))} ← ${esc(d5Name(b))} <small dir="ltr">(${a} → ${b})</small></li>`).join('')}
      <li>${ar ? 'شغّل مفتاح MAINS أعلى يسار اللوحة.' : 'Switch MAINS on (top left of the board).'}</li>
      <li>${E.seq ? (ar ? 'نفّذ الخطوات في الجدول بالترتيب: اضبط المفاتيح ثم اضغط مفتاح النبضة وأفلته، وسجّل المؤشرات.' : 'Follow the table in order: set the switches, press and release the pulse key, read the lamps.')
        : (ar ? 'غيّر المفاتيح حسب كل صف في الجدول وسجّل حالة المؤشرات (مضيء = 1).' : 'Set the switches for each row and record the lamps (lit = 1).')}</li></ol>
    <h4>${ar ? 'النتائج المتوقعة' : 'Expected results'}</h4>
    <table class="st" id="d5tab"><tr><th>${head}</th>${E.outs.map(o => `<th dir="ltr">${esc(o[1])}<br><small>${o[0]}</small></th>`).join('')}<th>${ar ? 'المحاكاة' : 'Simulated'}</th></tr>${rows}</table><div id="d5msg"></div>
    <h4>${ar ? 'أسئلة تدريبية' : 'Practice questions'}</h4>${E.qs.map(([q, a]) => `<details class="qa"><summary>${L(q)}</summary><p>${L(a)}</p></details>`).join('')}
    ${CAP.owner ? contentEditor('exp:' + id) : ''}`);
}
function d5ExpBuild(id, wired) {                          // a new project on Board 5: powered, running, switches at 0
  const E = d5Exp(id), ar = S.lang === 'ar'; saveNow(); if (S.board !== 'B5') switchBoard('B5');
  const base = (ar ? 'تجربة: ' : 'Exp: ') + L(E.t), list = store.get('B5:list', []);
  let n = base.slice(0, 40), k = 2; while (list.includes(n)) n = `${base.slice(0, 36)} (${k++})`;
  const P = emptyProject('B5'), taken = new Set(), sock = key => { const s = S.sockets.find(x => x.key === key && !taken.has(x.id)) || S.sockets.find(x => x.key === key); taken.add(s.id); return s.id; };
  const colour = (a, b) => /^LED|^SG/.test(b) ? '#d32f2f' : /^SW|^KEY/.test(a) ? '#f2c200' : '#1d5fd1';
  if (wired) P.wires = E.wires.map(([a, b], i) => ({ id: 'w' + (i + 1), a: sock(a), b: sock(b), color: colour(a, b), type: 'banana', len: 'm' }));
  P.mains = true; P.exp = id;
  S.names.B5 = n; S.P = sanitizeProject(P, 'B5') || P; S.P.exp = id; S.undo = []; S.redo = []; S.sel = null;
  saveNow(); closeModal(); renderBoard(); renderAll(); renderInst(); sendNet(); setRun(true); d5Live();
  toast(wired ? (ar ? `✓ رُكّبت «${L(E.t)}» على Board 5 واللوحة تعمل. غيّر المفاتيح وراقب المؤشرات.` : `✓ “${L(E.t)}” is wired on Board 5 and powered. Flip the switches and watch the lamps.`)
    : (ar ? `✓ جُهّز Board 5 وهو يعمل. صِل الأسلاك حسب الخطوات ثم افحص بالمحاكاة من صفحة التجربة.` : `✓ Board 5 is ready and powered. Wire it from the steps, then check from the experiment page.`));
}
const d5Wait = ms => new Promise(r => setTimeout(r, ms));
async function d5Fresh() { for (let n = 0; n < 2; n++) { const t0 = S.last; for (let i = 0; i < 60 && S.last === t0; i++) await d5Wait(25); } await d5Wait(60); }   // two new results: the second was computed after the change
async function d5ExpCheck(id) {                           // drive the switches and key, read the lamps from the simulation
  const E = d5Exp(id), ar = S.lang === 'ar', box = $('#d5msg'); if (!box || faultBlocked()) return;
  if (S.board !== 'B5' || !S.P.mains) { box.innerHTML = `<p class="note">${ar ? 'افتح Board 5 وشغّل مفتاح MAINS أولًا (أو اضغط «ركّب التوصيلات»).' : 'Open Board 5 and switch MAINS on first (or press “Wire it”).'}</p>`; return; }
  if (!S.running) setRun(true);
  const rows = d5Rows(E), cells = [...document.querySelectorAll('#d5tab .d5r')], lit = o => !!(S.last && S.last.obs['D5L' + o[0].slice(3)] && S.last.obs['D5L' + o[0].slice(3)].mean > 2.5);
  const keyOf = k => +k.slice(3); let bad = 0;
  box.innerHTML = `<p class="hint">${ar ? 'جارٍ الفحص…' : 'Checking…'}</p>`;
  if (E.seq) { mutate(P => { P.src.d5.sw = P.src.d5.sw.map(() => 0); }); sendNet(true); await d5Fresh();   // start from Q = 0: two resets with J=0, K=1 where a flip-flop is used
    if (E.wires.some(w => /JS|JR/.test(w[1]))) { mutate(P => { P.src.d5.sw[1] = 1; }); sendNet(true); await d5Fresh(); d5Key(0, 1); await d5Fresh(); d5Key(0, 0); await d5Fresh(); mutate(P => { P.src.d5.sw[1] = 0; }); sendNet(true); await d5Fresh(); }
    else { const n = [0, 1, 2, 3].reduce((s, i) => s + (lit(E.outs[i] || ['LED9']) ? 1 << i : 0), 0); for (let i = 0; i < (10 - n) % 10; i++) { d5Key(0, 1); await d5Fresh(); d5Key(0, 0); await d5Fresh(); } } }
  for (const [i, r] of rows.entries()) {
    mutate(P => { for (const [k, v] of Object.entries(r.set)) P.src.d5.sw[+k.slice(2)] = v; }); sendNet(true); d5Live(); await d5Fresh();
    if (r.key) { d5Key(keyOf(r.key), 1); await d5Fresh(); d5Key(keyOf(r.key), 0); await d5Fresh(); }
    const got = E.outs.map(o => lit(o) ? 1 : 0), ok = got.every((v, j) => v === r.exp[j]);
    if (!ok) bad++;
    if (cells[i]) cells[i].innerHTML = `<span dir="ltr">${got.join(' ')}</span> ${ok ? '✓' : '✗'}`;
  }
  d5Live();
  box.innerHTML = `<p class="${bad ? 'note' : 'hint'}">${bad ? (ar ? `${bad} من ${rows.length} صفوف لا تطابق المتوقع: راجع التوصيل خطوة بخطوة (مدخل أو مخرج في غير مكانه، أو سلك ناقص).` : `${bad} of ${rows.length} rows differ: check the wiring step by step (a misplaced input or output, or a missing lead).`)
    : (ar ? 'كل الصفوف تطابق المتوقع — التوصيل صحيح. القيم مقروءة من مؤشرات اللوحة في المحاكاة.' : 'Every row matches — the wiring is right. Values are read from the board’s lamps in the simulation.')}</p>`;
}
