// ===== Engineering tutorials centre (مركز الشروحات الهندسية): site usage, boards, components, circuits and experiments =====
// Every entry has an illustrated interactive explanation; a video is shown only when the owners attach a real one
// (original or licensed). On the project website the owners edit the content in place (videos, hidden parts and
// experiments, an announcement, and tutorials of their own); everyone else reads it.
const TUT_KINDS = { use: { ar: 'استخدام الموقع', en: 'Using the site' }, board: { ar: 'البوردات', en: 'Boards' }, part: { ar: 'العناصر', en: 'Components' }, exp: { ar: 'الدوائر والتجارب', en: 'Circuits & experiments' }, custom: { ar: 'من المالكين', en: 'From the owners' } };
const BOARD_TUT = {
  B1: T2('لوحة تدريب عامة بشبكة نقاط ومصادر جاهزة مطبوعة عليها. ابدأ بتشغيل MAINS، ثم خذ الجهد من أطراف المصادر المطبوعة (±15V، 0…25V، 5V…) بأسلاك إلى عناصر على الشبكة. كل نقطة شبكة مستقلة، ولا تتصل النقاط المتجاورة إلا بسلك أو بجسر توصيل.', 'A general trainer with a socket grid and printed sources. Switch MAINS on, then take voltages from the printed source terminals (±15 V, 0…25 V, 5 V…) by wire to parts on the grid. Every grid node is separate; neighbours connect only through a wire or a jumper plug.'),
  B2: T2('لوحة تدريب بيضاء بمصادر تيار متردد وثلاثي الطور ومولد إشارات (التردد الرئيسي 60Hz من ملصق اللوحة). استخدم أطراف المولد للإشارات، والمخارج المتناوبة لدوائر التقويم والمحولات، مع التزام تحذيرات الجهد على الملصقات.', 'A white trainer with AC, three-phase and a signal generator (mains 60 Hz from the board label). Use the generator for signals and the AC outputs for rectifiers and transformers, observing the voltage warnings.'),
  B3: T2('لوحة تدريب ثالثة بتخطيط مختلف للمصادر والشبكة؛ راجع «تفاصيل غير مؤكدة» في صفحة اللوحة قبل الاعتماد على أي طرف غير موثّق.', 'A third trainer with a different source and grid layout; check its “unverified details” before relying on any undocumented terminal.'),
  B4: T2('محطة التجارب الحرة (تصميم المعمل): وحدتا لوحة توصيل أفقيتان، كل عمود من خمسة ثقوب (a–e أو f–j) عقدة واحدة، والقناة الوسطى تفصل النصفين لتركيب الدوائر المتكاملة. خطوط التوزيع العلوية والسفلية متصلة بطولها. أطراف الربط V+ وV− وAUX والأرضي معزولة: وصّل إليها مصدر المنضدة ثم وصّلها بالخطوط. كل تجارب المكتبة تُركّب على هذه اللوحة.', 'The free prototyping station (lab design): two horizontal breadboard modules; each 5-hole column (a–e or f–j) is one node and the centre channel separates the halves for DIP ICs. Top and bottom rails run full length. Binding posts V+, V−, AUX and ground are isolated: wire the bench supply to them, then jumper to the rails. Every library experiment builds on this board.')
};
const BOARD_MISTAKES = T2(['ظن أن النقاط المتجاورة متصلة دون سلك.', 'نسيان وصل الأرضي المشترك بين المصدر والدائرة.', 'تشغيل المحاكاة قبل تشغيل MAINS أو مصدر المنضدة.'], ['Assuming neighbouring sockets connect without a wire.', 'Forgetting the common ground between source and circuit.', 'Running before switching MAINS or the bench supply on.']);
const TYPE_NOTE = {
  LED: T2('يحتاج دائمًا مقاومة تحديد: R = (V − VF)/IF. الطرف الأطول هو الأنود.', 'Always needs a series resistor: R = (V − VF)/IF. The longer lead is the anode.'),
  DZ: T2('يعمل بانحياز عكسي (الكاثود نحو الموجب) ويثبت الجهد عند Vz مع مقاومة على التوالي.', 'Works reverse-biased (cathode toward positive), clamping at Vz with a series resistor.'),
  DSCH: T2('هبوط أمامي منخفض (~0.3V) وسرعة عالية، لكن تيار تسرب عكسي أكبر.', 'Low forward drop (~0.3 V) and fast, but higher reverse leakage.'),
  BR: T2('أربعة دايودات في عبوة واحدة: طرفا ~ للمتردد، و+ و− للخرج المقوّم.', 'Four diodes in one package: ~ terminals for AC, + and − for the rectified output.'),
  BC547: T2('NPN صغير الإشارة: يحتاج مقاومة قاعدة، وأطرافه C-B-E بالترتيب المرسوم.', 'Small-signal NPN: needs a base resistor; pins C-B-E as drawn.'),
  BC557: T2('PNP: المشع نحو الموجب، ويعمل عندما تكون القاعدة أخفض من المشع بنحو 0.7V.', 'PNP: emitter toward positive; conducts when the base is about 0.7 V below the emitter.'),
  IRFZ44N: T2('موسفت قناة N للقدرة: يتحكم به جهد البوابة؛ ضع مقاومة سحب للأرضي على البوابة ودايود حماية مع الأحمال الحثية.', 'Power N-MOSFET driven by gate voltage; add a gate pull-down and a flyback diode for inductive loads.'),
  J5457: T2('JFET قناة N: يقل تيار المصرف كلما أصبحت البوابة أكثر سالبية من المنبع.', 'N-channel JFET: drain current falls as the gate goes more negative than the source.'),
  IGBT: T2('يجمع تحكم الموسفت بالجهد مع قدرة الترانزستور على التيارات العالية؛ يُستخدم في محولات القدرة.', 'Combines MOSFET voltage drive with BJT current capability; used in power converters.'),
  OPTO: T2('LED وترانزستور ضوئي في عبوة واحدة: ينقل الإشارة مع عزل كهربائي كامل بين الجانبين.', 'An LED and a phototransistor in one package: passes a signal with full electrical isolation.'),
  NE555: T2('مؤقت يعمل كهزاز لا مستقر أو أحادي الاستقرار؛ الطرف 4 (RESET) يوصل بالموجب، و5 بمكثف 10nF.', 'Timer for astable or monostable use; tie pin 4 (RESET) high and decouple pin 5 with 10 nF.'),
  LM741: T2('مضخم عمليات يحتاج تغذية مزدوجة غالبًا؛ الكسب تحدده المقاومات الخارجية لا الشريحة.', 'Op-amp usually on a dual supply; the external resistors set the gain.'),
  LM358: T2('مضخم عمليات يعمل بتغذية مفردة ويصل خرجه قريبًا من الأرضي.', 'Single-supply op-amp whose output swings close to ground.'),
  LM393: T2('مقارن بخرج مجمع مفتوح: يحتاج مقاومة رفع على الخرج.', 'Comparator with an open-collector output: needs a pull-up resistor.'),
  U7805: T2('منظم ثابت 5V: الدخل أعلى من الخرج بـ 2V على الأقل، مع مكثفات على الدخل والخرج.', 'Fixed 5 V regulator: input at least 2 V above output, with input and output capacitors.'),
  LM317: T2('منظم متغير: Vout = 1.25(1 + R2/R1).', 'Adjustable regulator: Vout = 1.25(1 + R2/R1).'),
  RELAY: T2('ملف يحرك تلامسات معزولة؛ يحتاج دايود حماية عكسي على الملف وترانزستور لتشغيله من دائرة منطقية.', 'A coil moving isolated contacts; needs a reverse diode across the coil and a transistor driver from logic.'),
  DFF: T2('قلاب D: ينسخ D إلى Q عند الحافة الصاعدة للساعة.', 'D flip-flop: copies D to Q on the rising clock edge.'),
  JKFF: T2('قلاب JK: J=K=1 يعكس الخرج عند كل نبضة ساعة.', 'JK flip-flop: J = K = 1 toggles the output on each clock.'),
  CNT4: T2('عداد ثنائي 4 بت يزيد مع كل نبضة ساعة، وCLR̅ يصفّره.', '4-bit binary counter advancing on each clock; CLR̅ resets it.'),
  MUX4: T2('مُختار 4→1: مدخلا الاختيار S1S0 يحددان أي مدخل يظهر على Y.', '4-to-1 multiplexer: S1S0 choose which input reaches Y.'),
  DEC24: T2('مفكك 2→4 بمخارج فعالة منخفضة؛ E̅ يفعّله.', '2-to-4 decoder with active-low outputs; E̅ enables it.'),
  SR4: T2('مسجل إزاحة 4 بت: يدخل DS ويتنقل خانة مع كل نبضة ساعة.', '4-bit shift register: DS shifts in one place per clock.'),
  MOTOR: T2('محرك تيار مستمر: تيار البدء كبير لأن القوة الدافعة العكسية صفر عند السكون؛ شغّله عبر ترانزستور أو موسفت مع دايود حماية.', 'DC motor: large starting current since back-EMF is zero at rest; drive it through a transistor or MOSFET with a flyback diode.'),
  FUSE: T2('يحمي الدائرة بالانصهار عند تجاوز تياره المقنن؛ يوضع أول الخط من جهة المصدر.', 'Protects by melting above its rating; place it first, on the supply side.'),
  XFMR: T2('محول: Vs/Vp = Ns/Np، ويعمل على التيار المتردد فقط.', 'Transformer: Vs/Vp = Ns/Np, AC only.'),
  LDR: T2('مقاومته تقل كلما زادت الإضاءة؛ يوضع في مقسم جهد ليعطي جهدًا يتغير مع الضوء.', 'Its resistance falls as light increases; used in a divider to give a light-dependent voltage.'),
  LM35: T2('حساس حرارة يعطي 10mV لكل درجة مئوية.', 'Temperature sensor giving 10 mV per °C.')
};

function tutorials(kind) {
  const ar = S.lang === 'ar'; tutorials.kind = kind || tutorials.kind || 'use';
  const k = tutorials.kind, q = (tutorials.q || '').toLowerCase();
  const lv = tutorials.lvl || '', items = tutItems().filter(x => x.kind === k && (!lv || x.lvl === +lv) && (!q || x.title.toLowerCase().includes(q) || (x.sub || '').toLowerCase().includes(q)));
  modal(ar ? 'مركز الشروحات الهندسية' : 'Engineering Tutorials', `${CONTENT.announcement.on && CONTENT.announcement.text ? `<p class="okmsg">📢 ${esc(CONTENT.announcement.text)}</p>` : ''}
    <div class="row">${Object.entries(TUT_KINDS).filter(([x]) => x !== 'custom' || CONTENT.custom.length || CAP.owner).map(([x, v]) => `<button class="mini ${x === k ? 'on' : ''}" onclick="tutorials('${x}')">${L(v)}</button>`).join('')}</div>
    <input placeholder="${ar ? 'ابحث باسم العنصر أو التجربة أو القسم' : 'Search by part, experiment or section'}" value="${esc(tutorials.q || '')}" oninput="tutorials.q=this.value;tutorials()" style="width:100%;margin:8px 0">
    ${k === 'exp' ? `<div class="row">${[['', ar ? 'كل المستويات' : 'All levels'], ...Object.entries(EXP_LVL).map(([n, v]) => [n, L(v)])].map(([n, v]) => `<button class="mini ${lv === n ? 'on' : ''}" onclick="tutorials.lvl='${n}';tutorials()">${v}</button>`).join('')}</div>` : ''}
    ${items.map(x => `<button class="lst" onclick="${x.open}"><b>${esc(x.title)}</b>${x.sub ? `<br><small>${esc(x.sub)}</small>` : ''}${videosFor(x.key).length ? ' 🎬' : ''}</button>`).join('') || `<p class="hint">${ar ? 'لا نتائج.' : 'No results.'}</p>`}
    ${k === 'custom' && CAP.owner ? `<button class="on" onclick="customEdit(-1)">${ic('plus')}${ar ? 'إضافة شرح جديد' : 'Add a tutorial'}</button>` : ''}`);
  const inp = document.querySelector('#modal input'); if (inp && tutorials.q) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
}
function tutItems() {
  const out = [];
  GUIDE.forEach(g => out.push({ kind: 'use', key: 'use:' + g.id, title: L({ ar: g.ar[0], en: g.en[0] }), open: `tutUse('${g.id}')` }));
  Object.keys(BOARDS).forEach(b => out.push({ kind: 'board', key: 'board:' + b, title: L(BOARDS[b].name), open: `tutBoard('${b}')` }));
  Object.entries(PARTS).filter(([t]) => !CONTENT.hidden_parts.includes(t)).forEach(([t, d]) => out.push({ kind: 'part', key: 'part:' + t, title: L(d), sub: `${L(CAT_INFO[d.cat].fn)}`, open: `tutPart('${t}')` }));
  EXP_LIB.filter(e => !CONTENT.hidden_exps.includes(e.id)).forEach(e => out.push({ kind: 'exp', key: 'exp:' + e.id, lvl: e.lvl, title: L(e.t), sub: `${L(EXP_CAT[e.cat])} · ${L(EXP_LVL[e.lvl])}`, open: `expPage('${e.id}')` }));
  D5EXP.filter(e => !CONTENT.hidden_exps.includes(e.id)).forEach(e => out.push({ kind: 'exp', key: 'exp:' + e.id, lvl: e.lvl, title: L(e.t), sub: `${L(EXP_CAT.d5)} · ${L(EXP_LVL[e.lvl])}`, open: `d5ExpPage('${e.id}')` }));
  CONTENT.custom.forEach((c, i) => out.push({ kind: 'custom', key: 'custom:' + c.id, title: c.title, sub: c.level || '', open: `customPage(${i})` }));
  return out;
}
const tutBack = () => `<button onclick="tutorials()">${S.lang === 'ar' ? '→ مركز الشروحات' : '← Tutorials'}</button>`;
function tutUse(id) {
  const g = GUIDE.find(x => x.id === id), k = S.lang === 'ar' ? 'ar' : 'en';
  modal(g[k][0], `${expVideo('use:' + id)}${g[k][1]}<div class="row">${tutBack()}<button onclick="guide('${id}')">${S.lang === 'ar' ? 'فتح في دليل الاستخدام' : 'Open in the user guide'}</button></div>${CAP.owner ? contentEditor('use:' + id) : ''}`);
}
function tutBoard(b) {
  const B = BOARDS[b], ar = S.lang === 'ar', socks = B.build(), kinds = {};
  socks.forEach(s => { kinds[s.kind] = (kinds[s.kind] || 0) + 1; });
  modal(L(B.name), `${expVideo('board:' + b)}<p>${L(BOARD_TUT[b])}</p>
    <h4>${ar ? 'مكوناته' : 'What is on it'}</h4><ul><li>${ar ? 'نقاط التوصيل' : 'Connection points'}: ${socks.length}</li>${B.sources.map(s => `<li>${esc(s.label)}${s.note ? ` — ${esc(L(s.note))}` : ''}</li>`).join('')}</ul>
    <h4>${ar ? 'أمثلة تطبيقية' : 'Worked examples'}</h4><p>${b === 'B4' ? (ar ? 'كل تجارب المكتبة؛ افتح «الدوائر والتجارب» واضغط «تركيب على Board 4».' : 'Every library experiment: open “Circuits & experiments” and press “Build on Board 4”.') : (ar ? 'تجارب قانون أوم ومقسم الجهد والتقويم تُنفذ عليها بالخطوات نفسها مع أخذ الجهد من مصادرها المطبوعة.' : 'Ohm’s law, divider and rectifier experiments follow the same steps, taking voltage from the printed sources.')}</p>
    <h4>${ar ? 'تفاصيل غير مؤكدة' : 'Unverified details'}</h4><ul>${L(B.unverified).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h4>${ar ? 'أخطاء التوصيل الشائعة' : 'Common wiring mistakes'}</h4><ul>${L(BOARD_MISTAKES).map(x => `<li>${x}</li>`).join('')}</ul>
    <div class="row">${tutBack()}<button class="on" onclick="closeModal();switchBoard('${b}')">${ar ? 'افتح هذا البورد' : 'Open this board'}</button></div>${CAP.owner ? contentEditor('board:' + b) : ''}`);
}
function tutPart(t) {
  partPage(t);
  const box = $('#modalB'), note = TYPE_NOTE[t];
  const extra = `${expVideo('part:' + t)}${note ? `<p class="okmsg">${L(note)}</p>` : ''}`;
  const first = box.querySelector('.pp'); if (first) first.insertAdjacentHTML('beforebegin', extra);
  box.insertAdjacentHTML('beforeend', `<div class="row">${tutBack()}</div>${CAP.owner ? contentEditor('part:' + t) : ''}`);
}
function customPage(i) {
  const c = CONTENT.custom[i]; if (!c) return; const ar = S.lang === 'ar';
  modal(c.title, `${videosFor('custom:' + c.id).length ? expVideo('custom:' + c.id) : ''}${c.level ? `<p><span class="chip2">${esc(c.level)}</span></p>` : ''}<div style="white-space:pre-wrap">${esc(c.body)}</div>
    ${(c.steps || []).length ? `<h4>${ar ? 'الخطوات' : 'Steps'}</h4><ol>${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    <div class="row">${tutBack()}${CAP.owner ? `<button onclick="customEdit(${i})">${ar ? 'تعديل' : 'Edit'}</button><button style="background:#5a1d20;border-color:#8b2c30" onclick="customDelete(${i})">${ar ? 'حذف' : 'Delete'}</button>` : ''}</div>${CAP.owner ? contentEditor('custom:' + c.id) : ''}`);
}

// ---------- owners: edit the content in place (saved on the server; every change is audited) ----------
function contentEditor(key) {
  if (!CAP.api) return ''; const ar = S.lang === 'ar', v = CONTENT.videos[key] || {}, [kind, id] = key.split(':');
  const hide = kind === 'part' ? CONTENT.hidden_parts.includes(id) : kind === 'exp' ? CONTENT.hidden_exps.includes(id) : null;
  return `<details class="owned"><summary>${ar ? '🛠 أدوات المالكين لهذا العنصر' : '🛠 Owners\' tools for this entry'}</summary>
    <label>${ar ? 'رابط الفيديو (https: ملف mp4/webm يُعرض داخل الصفحة، أو صفحة فيديو تُفتح في نافذة)' : 'Video URL (https: an mp4/webm file plays inline; another page opens in a new tab)'}<input id="cvUrl" dir="ltr" value="${esc(v.url || '')}"></label>
    <label>${ar ? 'ملف الترجمة (اختياري، https بصيغة VTT)' : 'Captions file (optional, https VTT)'}<input id="cvCap" dir="ltr" value="${esc(v.captions || '')}"></label>
    <label>${ar ? 'المصدر والترخيص (إلزامي لأي مادة خارجية)' : 'Source and licence (required for outside material)'}<input id="cvSrc" value="${esc(v.source || '')}"></label>
    <div class="row"><button class="on" onclick="contentSaveVideo('${key}')">${ar ? 'حفظ الفيديو' : 'Save video'}</button>${v.url ? `<button onclick="contentSaveVideo('${key}',true)">${ar ? 'إزالة الفيديو' : 'Remove video'}</button>` : ''}
    ${hide !== null ? `<button onclick="contentToggleHidden('${kind}','${id}')">${hide ? (ar ? 'إظهار للمستخدمين' : 'Show to users') : (ar ? 'إخفاء عن المستخدمين' : 'Hide from users')}</button>` : ''}</div></details>`;
}
async function contentPut(key, value) {
  const ar = S.lang === 'ar';
  try { await api('/api/owner/content', { method: 'POST', body: JSON.stringify({ key, value }) }); CONTENT[key] = value; toast(ar ? '✓ حُفظ وسُجّل في سجل التدقيق' : '✓ Saved and audited'); return true; }
  catch (e) { toast((e.text || 'error').split(' — ')[ar ? 0 : 1] || e.text); return false; }
}
async function contentSaveVideo(key, remove) {
  const v = { ...CONTENT.videos };
  if (remove) delete v[key]; else {
    const url = $('#cvUrl').value.trim(), captions = $('#cvCap').value.trim(), source = $('#cvSrc').value.trim();
    if (!/^https:\/\/\S{4,}$/.test(url)) return toast(S.lang === 'ar' ? 'الرابط يجب أن يبدأ بـ https://' : 'The link must start with https://');
    if (!source) return toast(S.lang === 'ar' ? 'اكتب المصدر والترخيص' : 'Fill in the source and licence');
    v[key] = { url, source, ...(captions ? { captions } : {}) };
  }
  if (await contentPut('videos', v)) closeModal();
}
async function contentToggleHidden(kind, id) {
  const k = kind === 'part' ? 'hidden_parts' : 'hidden_exps', cur = CONTENT[k];
  if (await contentPut(k, cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id])) { closeModal(); renderLib(); }
}
function customEdit(i) {
  const ar = S.lang === 'ar', c = CONTENT.custom[i] || { title: '', level: '', body: '', steps: [] };
  modal(ar ? 'شرح من المالكين' : 'Owners\' tutorial', `<label>${ar ? 'العنوان' : 'Title'}<input id="ceT" maxlength="120" value="${esc(c.title)}"></label><label>${ar ? 'المستوى أو التصنيف' : 'Level or category'}<input id="ceL" maxlength="60" value="${esc(c.level || '')}"></label>
    <label>${ar ? 'الشرح' : 'Explanation'}<textarea id="ceB" rows="8" maxlength="8000">${esc(c.body)}</textarea></label><label>${ar ? 'الخطوات (سطر لكل خطوة)' : 'Steps (one per line)'}<textarea id="ceS" rows="5" maxlength="4000">${esc((c.steps || []).join('\n'))}</textarea></label>
    <div class="row"><button class="on" onclick="customSave(${i})">${ar ? 'حفظ' : 'Save'}</button><button onclick="tutorials('custom')">${ar ? 'إلغاء' : 'Cancel'}</button></div>`);
}
async function customSave(i) {
  const title = $('#ceT').value.trim(), body = $('#ceB').value.trim(); if (!title || !body) return toast(S.lang === 'ar' ? 'العنوان والشرح مطلوبان' : 'Title and text are required');
  const item = { id: (CONTENT.custom[i] || {}).id || ('c' + Date.now().toString(36)), title, level: $('#ceL').value.trim(), body, steps: $('#ceS').value.split('\n').map(s => s.trim()).filter(Boolean) };
  const list = CONTENT.custom.slice(); if (i >= 0) list[i] = item; else list.push(item);
  if (await contentPut('custom', list)) tutorials('custom');
}
async function customDelete(i) {
  if (!confirm(S.lang === 'ar' ? 'حذف هذا الشرح؟' : 'Delete this tutorial?')) return;
  if (await contentPut('custom', CONTENT.custom.filter((_, k) => k !== i))) tutorials('custom');
}
async function contentAnnounce() {
  const ar = S.lang === 'ar', a = CONTENT.announcement;
  modal(ar ? 'إعلان داخلي' : 'Announcement', `<label>${ar ? 'النص' : 'Text'}<textarea id="anT" rows="3" maxlength="500">${esc(a.text || '')}</textarea></label><label class="chk"><input type="checkbox" id="anOn" ${a.on ? 'checked' : ''}> ${ar ? 'يظهر لجميع المستخدمين' : 'Shown to everyone'}</label>
    <button class="on" onclick="contentPut('announcement',{on:$('#anOn').checked,text:$('#anT').value.trim()}).then(ok=>{if(ok){closeModal();renderHeader()}})">${ar ? 'حفظ' : 'Save'}</button>`);
}
async function loadContent() {                          // website mode: everyone reads the owners' content
  try { const r = await api('/api/content'); Object.keys(CONTENT).forEach(k => { if (r[k] !== undefined) CONTENT[k] = r[k]; }); renderLib(); renderHeader(); renderHubBtn(); announceNotices(); watchNotices(); } catch (e) {}
}
