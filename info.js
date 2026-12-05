// ===== Educational pages: one per part, built from category knowledge + part data =====
const PIN_INFO = {
  A: { ar: 'الأنود (الموجب)', en: 'Anode (+)' }, K: { ar: 'الكاثود (السالب، عليه الشريط)', en: 'Cathode (−, banded end)' },
  C: { ar: 'المجمّع Collector', en: 'Collector' }, B: { ar: 'القاعدة Base', en: 'Base' }, E: { ar: 'الباعث Emitter', en: 'Emitter' },
  G: { ar: 'البوابة Gate', en: 'Gate' }, D: { ar: 'المصرف Drain', en: 'Drain' }, S: { ar: 'المنبع Source', en: 'Source' },
  'IN+': { ar: 'الدخل غير العاكس', en: 'Non-inverting input' }, 'IN−': { ar: 'الدخل العاكس', en: 'Inverting input' }, OUT: { ar: 'الخرج', en: 'Output' },
  'V+': { ar: 'التغذية الموجبة', en: 'Positive supply' }, 'V−': { ar: 'التغذية السالبة', en: 'Negative supply' }, VCC: { ar: 'التغذية', en: 'Supply' }, GND: { ar: 'الأرضي', en: 'Ground' },
  IN: { ar: 'الدخل', en: 'Input' }, ADJ: { ar: 'طرف الضبط', en: 'Adjust' }, '+': { ar: 'الطرف الموجب', en: 'Positive terminal' }, '−': { ar: 'الطرف السالب', en: 'Negative terminal' },
  W: { ar: 'المنزلق (الطرف الأوسط)', en: 'Wiper' }, COM: { ar: 'المشترك', en: 'Common' }, NO: { ar: 'مفتوح عادةً', en: 'Normally open' }, NC: { ar: 'مغلق عادةً', en: 'Normally closed' }
};
const CAT_INFO = {
  res: { fn: { ar: 'تحدّ من التيار وتقسّم الجهد وتحوّل الطاقة الكهربائية إلى حرارة.', en: 'Limits current, divides voltage and converts electrical energy to heat.' },
    how: { ar: 'تعتمد مقاومتها على مادة الموصل وطوله ومساحة مقطعه (R = ρL/A). المقاومات الحرارية والضوئية تتغير مع الحرارة أو الإضاءة.', en: 'Resistance depends on material, length and cross-section (R = ρL/A). Thermistors and LDRs change with temperature or light.' },
    laws: ['V = I·R', 'P = V·I = I²R = V²/R', 'R_series = R1 + R2 + …', '1/R_parallel = 1/R1 + 1/R2 + …'],
    uses: { ar: 'تحديد تيار LED، مقسمات الجهد، انحياز الترانزستور، الرفع والخفض في الدوائر الرقمية.', en: 'LED current limiting, voltage dividers, transistor biasing, pull-up/pull-down.' },
    mistakes: { ar: 'تجاوز القدرة المقننة، قياس المقاومة والدائرة مغذاة، قراءة ألوان الحلقات بالاتجاه المعاكس.', en: 'Exceeding the power rating, measuring resistance on a powered circuit, reading colour bands backwards.' },
    connect: { ar: 'لا قطبية لها؛ تُركّب في أي اتجاه. اختر قدرة أكبر من P المحسوبة بمرتين على الأقل.', en: 'Non-polarised. Choose a rating at least twice the computed power.' } },
  cap: { fn: { ar: 'يخزن الطاقة في مجال كهربائي، يمرر المتردد ويمنع المستمر.', en: 'Stores energy in an electric field; passes AC, blocks DC.' },
    how: { ar: 'لوحان موصلان بينهما عازل؛ الشحنة Q = C·V. يشحن ويفرغ أُسّيًا عبر مقاومة بثابت زمن τ = RC.', en: 'Two plates and a dielectric; Q = C·V. Charges and discharges exponentially with τ = RC.' },
    laws: ['Q = C·V', 'i = C·dv/dt', 'Xc = 1/(2πfC)', 'τ = R·C', 'E = ½CV²'],
    uses: { ar: 'ترشيح مخارج المقومات، فك الاقتران، ربط المراحل، المؤقتات والمذبذبات.', en: 'Rectifier filtering, decoupling, coupling stages, timers and oscillators.' },
    mistakes: { ar: 'عكس قطبية الإلكتروليتي، تجاوز الجهد الأقصى، لمس مكثف مشحون.', en: 'Reversing an electrolytic, exceeding voltage rating, touching a charged capacitor.' },
    connect: { ar: 'الإلكتروليتي والتنتالوم: الطرف + إلى الجهد الأعلى دائمًا.', en: 'Electrolytic/tantalum: + to the higher potential.' } },
  ind: { fn: { ar: 'يخزن الطاقة في مجال مغناطيسي ويقاوم تغير التيار.', en: 'Stores energy in a magnetic field and opposes changes in current.' },
    how: { ar: 'سلك ملفوف؛ يولّد جهدًا معاكسًا v = L·di/dt. المحول ينقل الطاقة بالحث المتبادل بنسبة اللفات.', en: 'A coil; induces v = L·di/dt. A transformer transfers energy by mutual induction according to the turns ratio.' },
    laws: ['v = L·di/dt', 'XL = 2πfL', 'τ = L/R', 'E = ½LI²', 'Vs/Vp = Ns/Np'],
    uses: { ar: 'المرشحات، الخانقات، مصادر التغذية التبديلية، المحولات، الرنين.', en: 'Filters, chokes, switching supplies, transformers, resonance.' },
    mistakes: { ar: 'فصل ملف يمر به تيار (جهد ارتدادي عالٍ)، توصيل ابتدائي المحول بجهد مستمر.', en: 'Interrupting inductor current (high kick-back), applying DC to a transformer primary.' },
    connect: { ar: 'لا قطبية للملف؛ في المحول راعِ الابتدائي والثانوي.', en: 'Non-polarised; observe primary and secondary on transformers.' } },
  dio: { fn: { ar: 'يمرر التيار في اتجاه واحد (من الأنود إلى الكاثود).', en: 'Conducts in one direction (anode to cathode).' },
    how: { ar: 'وصلة PN؛ في الانحياز الأمامي يوصل بعد جهد العتبة (≈0.7V للسيليكون، ≈0.3V للجرمانيوم)، وفي العكسي يمرر تيار تسريب صغيرًا حتى جهد الانهيار. الزينر يعمل في منطقة الانهيار لتثبيت الجهد.', en: 'A PN junction; conducts after the knee voltage (≈0.7 V Si, ≈0.3 V Ge); reverse-biased only leakage flows until breakdown. Zeners regulate in breakdown.' },
    laws: ['I = Is·(e^{V/(nVT)} − 1)', 'VT ≈ 25.85 mV @ 300 K', 'Vdc(half-wave) ≈ (Vp−VF)/π', 'Vdc(full-wave) ≈ 2(Vp−VF)/π', 'Vr(pp) ≈ I/(f·C)'],
    uses: { ar: 'التقويم، الحماية من القطبية العكسية، التثبيت (زينر)، الإضاءة (LED)، الاستشعار الضوئي.', en: 'Rectification, reverse-polarity protection, regulation (Zener), lighting (LED), light sensing.' },
    mistakes: { ar: 'عكس الأنود والكاثود، تشغيل LED دون مقاومة تحديد تيار، تجاوز تيار الدايود.', en: 'Swapping anode/cathode, driving an LED without a series resistor, exceeding current rating.' },
    connect: { ar: 'الشريط على الجسم = الكاثود. الزينر يركب بانحياز عكسي (K نحو الموجب).', en: 'Band = cathode. Zener is reverse-biased (K toward positive).' } },
  trn: { fn: { ar: 'يضخم التيار أو يعمل كمفتاح إلكتروني.', en: 'Amplifies current or acts as an electronic switch.' },
    how: { ar: 'تيار قاعدة صغير يتحكم بتيار مجمع أكبر IC = β·IB في المنطقة الفعالة. مناطق التشغيل: القطع، الفعالة، التشبع.', en: 'A small base current controls IC = β·IB in the active region. Regions: cut-off, active, saturation.' },
    laws: ['IC = β·IB', 'IE = IC + IB', 'VBE ≈ 0.6–0.7 V', 'Av ≈ −RC/re (CE), re ≈ 25 mV/IE'],
    uses: { ar: 'المكبرات، التبديل، مصادر التيار، تشغيل الأحمال والمرحلات.', en: 'Amplifiers, switches, current sources, driving loads and relays.' },
    mistakes: { ar: 'الخطأ في ترتيب الأطراف (يختلف بين الطرازات)، نسيان مقاومة القاعدة، تجاوز القدرة.', en: 'Wrong pinout (varies by part), missing base resistor, exceeding power.' },
    connect: { ar: 'تحقق من ترتيب الأطراف في ورقة البيانات. NPN: الباعث للأرضي غالبًا؛ PNP: الباعث للموجب.', en: 'Check the datasheet pinout. NPN emitter usually to ground; PNP emitter to positive.' } },
  fet: { fn: { ar: 'ترانزستور يتحكم فيه الجهد على البوابة.', en: 'A transistor controlled by gate voltage.' },
    how: { ar: 'الموسفت يوصل عند تجاوز VGS لجهد العتبة؛ JFET يوصل عند VGS = 0 ويُطفأ بجهد قطع سالب. IGBT يجمع تحكم الموسفت مع توصيل ثنائي القطبية.', en: 'MOSFETs conduct above the threshold voltage; JFETs conduct at VGS = 0 and pinch off with negative VGS. IGBTs combine MOS control with bipolar conduction.' },
    laws: ['ID = K/2·(VGS − Vth)² (saturation)', 'ID = K·((VGS−Vth)VDS − VDS²/2) (triode)', 'JFET: ID = IDSS·(1 − VGS/VP)²', 'RDS(on) ≈ 1/(K(VGS−Vth))'],
    uses: { ar: 'تبديل القدرة، التحكم بالمحركات، المكبرات عالية المعاوقة.', en: 'Power switching, motor control, high-impedance amplifiers.' },
    mistakes: { ar: 'ترك البوابة عائمة، تجاوز VGS الأقصى، الكهرباء الساكنة.', en: 'Floating gate, exceeding max VGS, electrostatic damage.' },
    connect: { ar: 'ضع مقاومة سحب على البوابة، وراجع ترتيب الأطراف.', en: 'Use a gate pull-down and check the pinout.' } },
  ic: { fn: { ar: 'دوائر متكاملة جاهزة: مضخمات، مقارنات، مؤقتات، منظمات جهد، مذبذبات.', en: 'Ready-made integrated circuits: op-amps, comparators, timers, regulators, oscillators.' },
    how: { ar: 'المضخم العملياتي يضخم فرق الجهد بين دخليه بكسب كبير، ومع التغذية العكسية يُحدَّد الكسب بالمقاومات. المنظم يثبت جهد الخرج. الـ 555 يقارن بـ ⅓ و ⅔ من جهد التغذية.', en: 'Op-amps amplify the input difference with huge gain; feedback sets the gain. Regulators hold the output. The 555 compares against ⅓ and ⅔ of VCC.' },
    laws: ['Inverting: Av = −Rf/Ri', 'Non-inverting: Av = 1 + Rf/Ri', '555 astable: f = 1.44/((R1+2R2)C)', 'LM317: Vout = 1.25(1 + R2/R1)', 'GBW = Av·BW'],
    uses: { ar: 'المكبرات والمرشحات والمقارنات والمؤقتات ومصادر التغذية المنظمة.', en: 'Amplifiers, filters, comparators, timers, regulated supplies.' },
    mistakes: { ar: 'نسيان التغذية أو الأرضي، توصيل خرج مفتوح المجمع دون مقاومة رفع، فرق جهد غير كافٍ للمنظم.', en: 'Missing supply/ground, open-collector output without pull-up, insufficient regulator headroom.' },
    connect: { ar: 'وصّل أطراف التغذية أولًا، ثم الدخل والخرج. ضع مكثف فك اقتران قرب طرف التغذية.', en: 'Connect supplies first, then signals. Add a decoupling capacitor at the supply pin.' } },
  dig: { fn: { ar: 'تنفذ العمليات المنطقية على إشارات ثنائية (0 / 1).', en: 'Perform logic on binary signals (0/1).' },
    how: { ar: 'عائلة CMOS 74HC: المنطق 1 فوق نصف جهد التغذية تقريبًا. القلابات والعدادات تتغير عند الحافة الصاعدة للساعة.', en: '74HC CMOS: logic 1 above about half the supply. Flip-flops and counters change on the clock rising edge.' },
    laws: ['AND: Y = A·B', 'OR: Y = A + B', 'NOT: Y = Ā', 'XOR: Y = A ⊕ B', 'Half adder: S = A⊕B, C = A·B'],
    uses: { ar: 'جداول الحقيقة، الجامعات، العدادات، المازجات، المفككات، الذاكرة البسيطة.', en: 'Truth tables, adders, counters, multiplexers, decoders, simple memory.' },
    mistakes: { ar: 'ترك المداخل عائمة (حالة غير معرّفة في CMOS)، نسيان VCC وGND.', en: 'Floating CMOS inputs (undefined), forgetting VCC and GND.' },
    connect: { ar: 'VCC = 5V وGND إلى الأرضي، وكل مدخل يجب ربطه بـ 0 أو 1.', en: 'VCC = 5 V, GND to ground; tie every input to 0 or 1.' } },
  sw: { fn: { ar: 'تفتح وتغلق المسار الكهربائي أو تحمي الدائرة.', en: 'Open/close a path or protect the circuit.' },
    how: { ar: 'المرحل مفتاح يحركه ملف كهرومغناطيسي. الفيوز ينصهر عند التيار الزائد، والقاطع يفصل ويمكن إعادته.', en: 'A relay is a switch moved by an electromagnet. A fuse melts on overcurrent; a breaker trips and can be reset.' },
    laws: ['I_coil = V/R_coil', 'I²·t (fuse energy)'],
    uses: { ar: 'التحكم، العزل، الحماية من القصر والحمل الزائد.', en: 'Control, isolation, short-circuit and overload protection.' },
    mistakes: { ar: 'تشغيل ملف المرحل من ترانزستور دون دايود حماية، استبدال الفيوز بقيمة أكبر.', en: 'Driving a relay coil without a flyback diode, replacing a fuse with a larger rating.' },
    connect: { ar: 'الفيوز على التوالي في خط التغذية الموجب.', en: 'Place the fuse in series with the positive supply line.' } },
  sens: { fn: { ar: 'تحوّل كمية فيزيائية (حرارة، ضوء) إلى إشارة كهربائية، أو تعزل إشارة ضوئيًا.', en: 'Convert a physical quantity (heat, light) into an electrical signal, or isolate optically.' },
    how: { ar: 'LM35 يعطي 10 mV لكل درجة مئوية. الثنائي والترانزستور الضوئي يولدان تيارًا يتناسب مع الإضاءة. الرابط الضوئي ينقل الإشارة بالضوء مع عزل كهربائي.', en: 'LM35: 10 mV/°C. Photodiodes and phototransistors produce current proportional to light. Optocouplers transfer signals by light with galvanic isolation.' },
    laws: ['V_LM35 = 10 mV × T(°C)', 'I_ph ∝ illuminance', 'CTR = IC / IF'],
    uses: { ar: 'قياس الحرارة، كشف الضوء، العزل بين دوائر التحكم والقدرة.', en: 'Temperature sensing, light detection, isolating control from power.' },
    mistakes: { ar: 'تغذية LM35 بأقل من 4V، توصيل LED الرابط الضوئي دون مقاومة.', en: 'Powering LM35 below 4 V, driving the opto LED without a resistor.' },
    connect: { ar: 'غيّر شدة الإضاءة أو الحرارة من خصائص العنصر وراقب تغير الخرج.', en: 'Change light or temperature in the part properties and watch the output.' } },
  misc: { fn: { ar: 'أحمال تحوّل الطاقة الكهربائية إلى حركة أو ضوء.', en: 'Loads converting electrical energy to motion or light.' },
    how: { ar: 'المحرك يولّد قوة دافعة عكسية تتناسب مع السرعة، فيقل التيار عند الدوران. فتيل المصباح تزداد مقاومته عند السخونة.', en: 'A motor produces back-EMF proportional to speed, so current drops as it spins. A lamp filament resistance rises when hot.' },
    laws: ['V = Ra·I + La·di/dt + Ke·ω', 'T = Kt·I', 'P = V·I'],
    uses: { ar: 'التحكم بالمحركات (PWM، ترانزستور، مرحل)، الإنارة.', en: 'Motor control (PWM, transistor, relay), lighting.' },
    mistakes: { ar: 'تشغيل محرك من خرج منطقي مباشرة، إهمال تيار البدء العالي.', en: 'Driving a motor straight from a logic output, ignoring high inrush current.' },
    connect: { ar: 'استخدم ترانزستور أو موسفت مع دايود حماية للمحرك.', en: 'Use a transistor/MOSFET with a flyback diode for motors.' } }
};
// editable number with SI prefix, 6 significant digits, readable back by parseSI (tiny values in e-notation)
function fmtIn(v) {
  const a = Math.abs(v); if (!a) return '0'; if (a >= 1e9 || a < 1e-12) return String(+v.toPrecision(6));
  for (const [f, p] of [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'u'], [1e-9, 'n'], [1e-12, 'p']]) if (a >= f * 0.9999995) return +(v / f).toPrecision(6) + p;
  return String(v);
}
function placeWith(type) {               // read the edited values on the part page, validate, remember them, start placing
  const D = PARTS[type], p = {}, ar = S.lang === 'ar';
  for (const el of document.querySelectorAll('#modal .ppin')) {
    const k = el.dataset.k;
    if (el.type === 'checkbox') { p[k] = el.checked; continue; }
    const v = parseSI(el.value), signed = ['T', 'Vp', 'offs'].includes(k), zeroOK = ['lux', 'Rdc', 'lam', 'RS', 'BR', 'Vmax'].includes(k) || D.p[k] === 0;
    if (!isFinite(v) || (!signed && (zeroOK ? v < 0 : v <= 0)) || (PARAM_LIM[k] && (v < PARAM_LIM[k][0] || v > PARAM_LIM[k][1]))) { el.focus(); toast(ar ? `قيمة غير صالحة: ${PNAME[k] || k}` : `Invalid value: ${PNAME[k] || k}`); return; }
    p[k] = v;
  }
  PRESET[type] = p; closeModal(); startPlace(type);
}
function partPage(type) {
  const D = PARTS[type], I = CAT_INFO[D.cat], ar = S.lang === 'ar', esc2 = s => String(s).replace(/</g, '&lt;');
  const srcTxt = { GEN: ar ? 'نموذج تعليمي عام تقريبي — يُستبدل بنموذج الشركة المصنعة عند توفره' : 'generic approximate educational model', COM: ar ? 'نموذج SPICE متداول — يُستبدل بنموذج الشركة المصنعة' : 'widely circulated SPICE model — replace with the manufacturer model' }[D.src];
  const cur = partDefaults(type);
  const FIXED = ['pol', 'body', 'adj', 'blown'];       // model-type flags (N/P channel, body diode…): shown, not numbers to set
  const params = Object.entries(D.p).filter(([k, v]) => typeof v === 'number' || typeof v === 'boolean').map(([k, v]) => `<tr><td>${esc2(PNAME[k] || k)}</td><td dir="ltr">${FIXED.includes(k) ? (typeof v === 'number' ? v : String(v)) : typeof v === 'number'
    ? `<input class="ppin" data-k="${k}" inputmode="decimal" value="${fmtIn(cur[k])}" aria-label="${esc2(PNAME[k] || k)}">` : `<input type="checkbox" class="ppin" data-k="${k}" ${cur[k] ? 'checked' : ''}>`}</td></tr>`).join('');
  const prev = `<svg viewBox="-70 -40 140 80" width="220" height="126" style="background:#f4f5f4;border-radius:10px">${partPreview(type)}</svg>`;
  modal(L(D) + ' — ' + (ar ? D.en : D.ar), `<div class="pp">${prev}<div><p><b>${ar ? 'الوظيفة' : 'Function'}:</b> ${L(I.fn)}</p><p class="hint">${esc2(D.ds || '')}</p><p class="hint">${srcTxt}</p></div></div>
    <h4>${ar ? 'طريقة العمل' : 'How it works'}</h4><p>${L(I.how)}</p>
    <h4>${ar ? 'الأطراف' : 'Pins'}</h4><table class="st">${D.pins.map((p, i) => `<tr><td><b>${esc2(p)}</b></td><td>${PIN_INFO[p] ? L(PIN_INFO[p]) : (ar ? 'طرف ' : 'Pin ') + (i + 1)}</td></tr>`).join('')}</table>
    <h4>${ar ? 'طريقة التوصيل' : 'Connection'}</h4><p>${L(I.connect)}</p>
    <h4>${ar ? 'المواصفات المستخدمة في المحاكاة' : 'Specifications used by the simulator'}</h4><p class="hint">${ar ? 'غيّر القيم كما تريد (مثل 2.2k أو 470 أو 100n أو 4.7u) ثم «ضعه على البورد»؛ تُستخدم للعنصر الذي تركّبه وتبقى محفوظة لهذا النوع. ويمكن تعديل أي عنصر بعد تركيبه من «خصائص العنصر».' : 'Edit the values (e.g. 2.2k, 470, 100n, 4.7u), then “Place on board”; they apply to the part you place and are remembered for this type. Placed parts can be edited in the inspector.'}</p><table class="st">${params}</table>
    <div class="row"><button onclick="placeWith('${type}')">${ic('plus')}${ar ? 'ضعه بهذه القيم' : 'Place with these values'}</button><button onclick="delete PRESET['${type}'];partPage('${type}')">${ar ? 'استعادة القيم الافتراضية' : 'Restore defaults'}</button></div>
    <h4>${ar ? 'القوانين' : 'Laws'}</h4>${I.laws.map(l => `<code>${esc2(l)}</code>`).join('')}
    <h4>${ar ? 'الاستخدامات والتطبيقات العملية' : 'Uses & applications'}</h4><p>${L(I.uses)}</p>
    <h4>${ar ? 'أخطاء شائعة' : 'Common mistakes'}</h4><p>${L(I.mistakes)}</p>
    <div class="row"><button class="on" onclick="placeWith('${type}')">${ic('plus')}${ar ? 'ضعه على البورد' : 'Place on board'}</button></div>`);
}
