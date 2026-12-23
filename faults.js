// ===== Fault finding: the lab hides one electrical fault in a working circuit; the trainee finds it with the instruments =====
// The fault exists only in memory (FAULT.cur) and in the element list given to the simulator: the board looks unchanged,
// and nothing about it is written to the project, its versions, an export or this browser's storage. On the website the
// server records the fault at the start, and marks the answer with its own clock (worker/src/faults.js, faultgrade.js).
const FAULT_TYPES = {
  open_part: { ar: 'عنصر مفتوح من الداخل', en: 'Open component', tip: T2('العنصر المفتوح: التيار فيه صفر، ويظهر عليه جهد لا يظهر عادة. افصل التغذية وقس مقاومته.', 'An open part carries no current and shows a voltage it should not. With the power off, measure its resistance.') },
  reversed_diode: { ar: 'دايود أو LED مقلوب', en: 'Reversed diode or LED', tip: T2('قِس الدايود بوضع فحص الدايود في الاتجاهين والتغذية مفصولة.', 'Test it both ways on the diode range with the power off.') },
  blown_fuse: { ar: 'فيوز محروق', en: 'Blown fuse', tip: T2('الفيوز السليم جهده قريب من الصفر ومقاومته أقل من 1Ω؛ المحروق يظهر عليه جهد المصدر ويقرأ OL.', 'A good fuse drops almost nothing and reads under 1 Ω; a blown one shows the supply voltage and reads OL.') },
  open_wire: { ar: 'سلك مقطوع', en: 'Broken lead', tip: T2('السلك السليم الجهد بين طرفيه قريب من الصفر؛ المقطوع يظهر بين طرفيه فرق جهد أو يقرأ OL.', 'A good lead has almost no voltage between its ends; a broken one shows a difference, or reads OL.') }
};
const FAULT_R = 1e9;                                   // an open part or lead
const FAULT = { cur: null, busy: false };

// ---------- the fault inside the simulated circuit ----------
const faultHere = () => { const c = FAULT.cur; return c && c.board === S.board && c.project === S.names[S.board].trim() ? c : null; };
function faultActive() { const c = faultHere(); return c && !c.result ? c : null; }
function faultPartNet(F, c, D, n, nn) {                // the elements of a part, with the hidden fault when it is the faulty one
  if (!F || F.target !== c.id) return D.net(c, n, nn);
  return F.kind === 'reversed_diode' ? D.net(c, [n[1], n[0]], nn) : [{ id: c.id, type: 'R', n, p: { R: FAULT_R } }];
}
function faultBlocked() {
  if (!faultActive()) return false;
  toast(S.lang === 'ar' ? 'هذا غير متاح أثناء تحدي الأعطال. شخّص العطل بأجهزة القياس ثم سلّم.' : 'Not available during a fault challenge. Diagnose with the instruments, then submit.');
  return true;
}
function faultCandidates() {
  const out = [];
  for (const c of S.P.comps) {
    const D = PARTS[c.type]; if (c.pins.length !== 2 || UNION_PARTS[c.type]) continue;
    if (c.type === 'FUSE') { if (!c.p.blown) out.push({ kind: 'blown_fuse', target: c.id }); continue; }
    if (['res', 'cap', 'ind', 'dio'].includes(D.cat)) out.push({ kind: 'open_part', target: c.id });
    if (D.cat === 'dio') out.push({ kind: 'reversed_diode', target: c.id });
  }
  return out.concat(S.P.wires.map(w => ({ kind: 'open_wire', target: w.id })));
}
function faultLabel(id) {
  const ar = S.lang === 'ar', w = S.P.wires.find(x => x.id === id), at = sid => S.board === 'B5' ? S.sockMap[sid].key : sid;
  if (w) return `${ar ? 'سلك' : 'Lead'} ${at(w.a)} ↔ ${at(w.b)}`;
  const c = S.P.comps.find(x => x.id === id); return c ? `${c.id} — ${L(PARTS[c.type])}` : id;
}

// ---------- choosing a fault that can be found ----------
// Opening a lead that carries nothing changes no reading, so nobody could find it: each candidate is simulated, and only
// one that changes the voltage at some point of the circuit is used.
const FAULT_D5 = [[0, 0], [255, 1], [0x55, 0], [0xAA, 1]];   // Board 5: switch patterns and pulse-key level a trainee can set, since a fault may show in only some
function faultVoltages() {                             // the nets are built before this returns; the promise waits for the simulator
  const d5 = S.P.src.d5, keep = [d5.sw, d5.key], runs = [];
  for (const [bits, key] of BOARDS[S.board].logic ? FAULT_D5 : [[]]) {
    if (key != null) { d5.sw = keep[0].map((_, i) => (bits >> i) & 1); d5.key = [key, key]; }
    const n = buildNet(), node = sid => n.nodeOf(S.sockMap[sid].key), sids = [...new Set([...S.P.comps.flatMap(c => c.pins), ...S.P.wires.flatMap(w => [w.a, w.b])])];
    const T = n.fmin ? 3 / n.fmin : 0.05, dt = Math.max(T / 5000, n.fmax ? 1 / (n.fmax * 60) : T / 1000);
    runs.push(runAnalysis('tran', { N: n.N, elements: n.elements, observe: n.observe, fmax: n.fmax, fmin: n.fmin, logic: n.logic }, { T, dt, outs: sids.map(s => ({ k: 'V', a: node(s), b: 0 })) }));
  }
  [d5.sw, d5.key] = keep;
  return Promise.all(runs).then(rs => rs.some(r => !r.ys) ? null : rs.flatMap(r => r.ys.map(y => {
    const h = y.slice(y.length >> 1), m = h.reduce((a, v) => a + v, 0) / h.length; return [m, Math.sqrt(h.reduce((a, v) => a + (v - m) ** 2, 0) / h.length)]; })));
}
function faultOrder(list, seed) {                      // the same challenge number on the same circuit gives the same fault
  let s = seed; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296), a = list.slice();
  rnd(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
async function faultFind(kind, seed) {
  const good = await faultVoltages(); if (!good) return null;
  const here = { board: S.board, project: S.names[S.board].trim() }, before = FAULT.cur;
  try {
    for (const x of faultOrder(faultCandidates().filter(c => kind === 'any' || c.kind === kind), seed)) {
      FAULT.cur = { ...here, ...x }; const job = faultVoltages(); FAULT.cur = before;
      const bad = await job;
      if (bad && bad.some((v, i) => v.some((q, k) => Math.abs(q - good[i][k]) > Math.max(5e-3, 0.02 * Math.abs(good[i][k]))))) return x;
    }
  } finally { FAULT.cur = before; }
  return null;
}

// ---------- readings that count ----------
// A reading counts once per range and pair of points, only while the simulation runs and the instrument shows a value, and
// not when it was already connected before the challenge. "on": taken directly across the faulty element.
function faultReadings() {
  const n = S.netInfo; if (!S.running || !S.last || !n) return [];
  const node = sid => n.nodeOf(S.sockMap[sid].key), out = [];
  for (const M of ['M1', 'M2', 'M3']) {
    const m = S.P.inst[M]; if (m.dial === 'OFF' || !m.red || !m.black) continue;
    const a = node(m.red), b = node(m.black); if (a === b || !/\d|OL/.test(meterReading(M).v)) continue;
    if (m.jack === 'V' ? S.last.obs[M + '_V'] : S.last.obs[M + '_I']) out.push({ key: `${m.dial}|${Math.min(a, b)}|${Math.max(a, b)}`, pair: m.jack === 'V' ? [a, b] : null });
  }
  S.P.inst.SC.ch.forEach(c => { if (c.tip && c.clip && node(c.tip) !== node(c.clip)) out.push({ key: `SC|${node(c.tip)}`, pair: null }); });
  return out;
}
function faultMeasure() {
  const F = faultActive(); if (!F) return;
  const w = S.P.wires.find(x => x.id === F.target), c = S.P.comps.find(x => x.id === F.target), ends = w ? [w.a, w.b] : c ? c.pins : null;
  const at = ends && ends.map(sid => S.netInfo.nodeOf(S.sockMap[sid].key)), list = faultReadings();
  if (!F.skip) { F.skip = new Set(list.map(x => x.key)); return; }
  for (const x of list) if (!F.skip.has(x.key)) { F.seen.add(x.key); if (at && x.pair && x.pair.includes(at[0]) && x.pair.includes(at[1])) F.on = true; }
}

// ---------- starting, answering, results ----------
const faultWith = r => ({ ...r, t0: r.started_at, seen: new Set(), skip: null, on: false, result: null, guess: null });
async function faultRestore() {                       // after a reload: the server still holds the open challenge
  try { const r = (await api('/api/faults/open')).open; if (r) { FAULT.cur = faultWith(r); sendNet(); renderStatus(); } } catch (e) { /* the trainee can start another */ }
}
function faultPanel() {
  const ar = S.lang === 'ar', c = FAULT.cur;
  if (c && !c.result) {
    if (faultActive()) { faultSheet(); return; }
    modal(ar ? 'تحدي الأعطال' : 'Fault challenge', `<p>${ar ? 'لديك تحدٍ مفتوح في المشروع' : 'You have an open challenge in project'} «${esc(c.project)}» (${BOARDS[c.board].short}).</p>
      <div class="row"><button class="on" onclick="faultGo()">${ar ? 'افتحه' : 'Open it'}</button><button onclick="faultCancel()">${ic('trash')}${ar ? 'ألغِه' : 'Cancel it'}</button></div>`);
    return;
  }
  const exps = EXP_LIB.filter(e => !CONTENT.hidden_exps.includes(e.id)), d5 = D5EXP.filter(e => !CONTENT.hidden_exps.includes(e.id)), has = faultCandidates().length > 0;
  const opt = (v, l) => `<option value="${v}">${esc(l)}</option>`, bd = BOARDS[S.board].logic ? 'B4' : S.board, staff = CAP.admin || !CAP.api;
  modal(ar ? 'تحدي الأعطال' : 'Fault challenge', `<p class="hint">${ar ? 'يخفي المعمل عطلًا كهربائيًا واحدًا في دائرة سليمة دون أن يتغير شكلها. اعثر عليه بأجهزة القياس، ثم سلّم العنصر ونوع العطل.' : 'The lab hides one electrical fault in a working circuit without changing how it looks. Find it with the instruments, then submit the element and the kind of fault.'}</p>
    <label>${ar ? 'الدائرة' : 'Circuit'}<select id="flCircuit">${has ? opt('', ar ? `الدائرة المفتوحة الآن على ${BOARDS[S.board].short}` : `The circuit now open on ${BOARDS[S.board].short}`) : ''}
      <optgroup label="${ar ? 'تجارب الدوائر (Boards 1–4)' : 'Circuit experiments (Boards 1–4)'}">${exps.map(e => opt(e.id, L(e.t))).join('')}</optgroup><optgroup label="${ar ? 'المنطق الرقمي (Board 5)' : 'Digital logic (Board 5)'}">${d5.map(e => opt(e.id, L(e.t))).join('')}</optgroup></select></label>
    <label>${ar ? 'تُركّب التجربة على' : 'Build the experiment on'}<select id="flBoard">${['B1', 'B2', 'B3', 'B4'].map(b => `<option value="${b}" ${b === bd ? 'selected' : ''}>${BOARDS[b].short}</option>`).join('')}</select></label>
    ${staff ? `<label>${ar ? 'نوع العطل (للمدرب)' : 'Kind of fault (instructor)'}<select id="flKind">${opt('any', ar ? 'عشوائي' : 'Random')}${Object.entries(FAULT_TYPES).map(([k, v]) => opt(k, L(v))).join('')}</select></label>` : ''}
    <label>${ar ? 'رقم التحدي (الرقم نفسه يعطي العطل نفسه)' : 'Challenge number (the same number gives the same fault)'}<input id="flSeed" type="number" min="1" max="999999" dir="ltr" value="${1 + Math.floor(Math.random() * 999999)}"></label>
    <div class="row"><button class="on" id="flGo" onclick="faultStartForm()">${ic('play')}${ar ? 'ابدأ التحدي' : 'Start'}</button><button onclick="faultHistory()">${ic('clock')}${ar ? 'نتائجي' : 'My results'}</button>
      ${CAP.api && CAP.admin ? `<button onclick="faultResults()">${ic('doc')}${ar ? 'نتائج المتدربين' : 'Trainees’ results'}</button>` : ''}</div>`);
}
function faultStartForm() {
  const v = id => ($(id) || {}).value; $('#flGo').disabled = true;
  return faultStart({ exp: v('#flCircuit'), board: v('#flBoard'), kind: v('#flKind') || 'any', seed: Math.min(999999, Math.max(1, Math.floor(+v('#flSeed')) || 1)) });
}
async function faultStart({ exp = '', board = 'B4', kind = 'any', seed }) {
  const ar = S.lang === 'ar'; if (FAULT.busy) return false;
  FAULT.busy = true;
  try {
    if (exp) { if (d5Exp(exp)) d5ExpBuild(exp, true); else expLoad(exp, {}, false, board); }
    if (testBlocked()) return false;
    if (S.running) setRun(false);
    toast(ar ? 'جارٍ تجهيز التحدي…' : 'Preparing the challenge…');
    const here = { board: S.board, project: S.names[S.board].trim() }, x = await faultFind(kind, seed);
    if (here.board !== S.board || here.project !== S.names[S.board].trim()) return false;   // another project was opened meanwhile
    if (!x) { toast(ar ? 'لا يوجد في هذه الدائرة عطل من هذا النوع يظهر أثره. تأكد أن المصدر مشغّل، أو اختر نوعًا أو دائرة أخرى.' : 'No fault of this kind would show in this circuit. Check that its supply is on, or choose another kind or circuit.'); return false; }
    const row = { ...here, ...x, seed, label: `${L(FAULT_TYPES[x.kind])}: ${faultLabel(x.target)}`.slice(0, 160), options: [...new Set(faultCandidates().map(c => c.target))].map(id => [id, faultLabel(id).slice(0, 160)]) };
    saveNow();
    FAULT.cur = faultWith(CAP.api ? (await api('/api/faults/start', { method: 'POST', body: JSON.stringify(row) })).open : { ...row, started_at: Date.now() });
    closeModal(); S.sel = null; renderDyn(); renderAll(); sendNet(); setRun(true);
    toast(ar ? 'في الدائرة عطل مخفي الآن. قِس وشخّص، ثم اضغط «سلّم التشخيص».' : 'The circuit now has a hidden fault. Measure, diagnose, then press “Submit diagnosis”.');
    return true;
  } catch (e) { toast(e.text || (ar ? 'تعذّر بدء التحدي' : 'Could not start the challenge')); return false; }
  finally { FAULT.busy = false; const b = $('#flGo'); if (b) b.disabled = false; }
}
function faultGo() { const c = FAULT.cur; closeModal(); if (S.board !== c.board) switchBoard(c.board); if (S.names[c.board].trim() !== c.project) openNamed(store.get(`${c.board}:list`, []).find(n => n.trim() === c.project) || c.project); }
function faultSheet() {
  const F = faultHere(), ar = S.lang === 'ar'; if (!F) return;
  const R = F.result, name = id => (F.options.find(o => o[0] === id) || [0, id])[1], mark = ok => `<b class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'}</b>`;
  if (R) {
    const row = (l, got, max) => `<tr><td>${l}</td><td dir="ltr"><b>${got}</b> / ${max}</td></tr>`;
    modal(ar ? 'نتيجة التشخيص' : 'Diagnosis result', `<p class="score">${ar ? 'الدرجة' : 'Score'}: <b>${R.score} / 100</b></p>
      <table class="st"><tr><th></th><th>${ar ? 'العنصر' : 'Element'}</th><th>${ar ? 'نوع العطل' : 'Kind'}</th></tr>
        <tr><td>${ar ? 'إجابتك' : 'Your answer'}</td><td>${esc(name(F.guess.target))} ${mark(R.target)}</td><td>${L(FAULT_TYPES[F.guess.kind])} ${mark(R.kind)}</td></tr>
        <tr><td>${ar ? 'العطل' : 'The fault'}</td><td>${esc(name(F.target))}</td><td>${L(FAULT_TYPES[F.kind])}</td></tr></table>
      <table class="st" style="margin-top:10px">${row(ar ? 'العنصر ونوع العطل' : 'Element and kind', R.id, 70)}${row(ar ? `القياسات (${R.n} قراءة${R.on ? '، منها على العنصر العاطل' : ''})` : `Readings (${R.n}${R.on ? ', one across the faulty element' : ''})`, R.steps, 15)}${row(ar ? `الوقت (${R.seconds} ث)` : `Time (${R.seconds} s)`, R.time, 15)}</table>
      <p class="note">${L(FAULT_TYPES[F.kind].tip)}</p><p class="hint">${ar ? 'عادت الدائرة سليمة الآن.' : 'The circuit is healthy again.'}</p>
      <div class="row"><button class="on" onclick="faultPanel()">${ar ? 'تحدٍ جديد' : 'New challenge'}</button><button onclick="faultShow()">${ar ? 'أرني العنصر على البورد' : 'Show it on the board'}</button><button onclick="faultHistory()">${ar ? 'نتائجي' : 'My results'}</button></div>`);
    return;
  }
  const sel = S.sel && S.sel.id;
  modal(ar ? 'تسليم التشخيص' : 'Submit the diagnosis', `<p class="hint">${ar ? `القراءات المحتسبة حتى الآن: ${F.seen.size}. اضغط العنصر أو السلك على البورد قبل فتح هذه النافذة فيُختار هنا تلقائيًا.` : `Readings counted so far: ${F.seen.size}. Tap the part or lead on the board before opening this window and it is chosen here.`}</p>
    <label>${ar ? 'العنصر أو السلك العاطل' : 'Faulty part or lead'}<select id="flTarget"><option value="">—</option>${F.options.map(([id, l]) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <label>${ar ? 'نوع العطل' : 'Kind of fault'}<select id="flGuess"><option value="">—</option>${Object.entries(FAULT_TYPES).map(([k, v]) => `<option value="${k}">${L(v)}</option>`).join('')}</select></label>
    <div class="row"><button class="on" onclick="faultSubmit()">${ic('check')}${ar ? 'سلّم' : 'Submit'}</button><button onclick="closeModal()">${ar ? 'أكمل القياس' : 'Keep measuring'}</button><button onclick="faultCancel()">${ic('trash')}${ar ? 'ألغِ التحدي' : 'Cancel the challenge'}</button></div>`);
}
async function faultSubmit() {
  const F = faultActive(), ar = S.lang === 'ar', guess = { target: $('#flTarget').value, kind: $('#flGuess').value }; if (!F || FAULT.busy) return;
  if (!guess.target || !guess.kind) { toast(ar ? 'اختر العنصر ونوع العطل أولًا.' : 'Choose the element and the kind of fault first.'); return; }
  const meas = { n: F.seen.size, on: F.on }; FAULT.busy = true;
  try {
    const R = CAP.api ? (await api('/api/faults/submit', { method: 'POST', body: JSON.stringify({ id: F.id, ...guess, ...meas }) })).result : faultGrade(F, guess, meas, Math.max(1, Math.round((Date.now() - F.t0) / 1000)));
    Object.assign(F, { guess, result: R });
    if (!CAP.api) store.set('faults', [{ project: F.project, kind: F.kind, label: `${L(FAULT_TYPES[F.kind])}: ${faultLabel(F.target)}`, score: R.score, submitted_at: Date.now() }, ...store.get('faults', [])].slice(0, 50));
    sendNet(); renderStatus(); renderSide(); faultSheet();
  } catch (e) { toast(e.text || (ar ? 'لم يصل التسليم إلى الخادم. حاول مرة أخرى.' : 'The answer did not reach the server. Try again.')); }
  finally { FAULT.busy = false; }
}
async function faultCancel() {
  if (CAP.api) { try { await api('/api/faults/cancel', { method: 'POST', body: '{}' }); } catch (e) { toast(e.text || 'error'); return; } }
  FAULT.cur = null; closeModal(); sendNet(); renderStatus(); renderSide();
  toast(S.lang === 'ar' ? 'أُلغي التحدي وعادت الدائرة سليمة.' : 'Challenge cancelled; the circuit is healthy again.');
}
function faultShow() {
  const F = faultHere(); closeModal(); if (!F) return;
  S.sel = { t: S.P.wires.some(w => w.id === F.target) ? 'w' : 'c', id: F.target }; renderDyn(); renderSide();
  const e = gDyn.querySelector(`[data-id="${F.target}"]`); if (e) { e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 2400); }
}
async function faultHistory() {
  const ar = S.lang === 'ar'; let items = store.get('faults', []);
  if (CAP.api) { try { items = (await api('/api/faults/mine')).items; } catch (e) { toast(e.text || 'error'); return; } }
  modal(ar ? 'نتائجي في تحدي الأعطال' : 'My fault-challenge results', items.length ? `<table class="st"><tr><th>${ar ? 'التاريخ' : 'Date'}</th><th>${ar ? 'الدائرة' : 'Circuit'}</th><th>${ar ? 'العطل' : 'Fault'}</th><th>${ar ? 'الدرجة' : 'Score'}</th></tr>${items.map(x => `<tr><td>${new Date(x.submitted_at).toLocaleString()}</td><td>${esc(x.project)}</td><td>${esc(x.label)}</td><td><b>${x.score}</b> / 100</td></tr>`).join('')}</table>`
    : `<p class="hint">${ar ? 'لا توجد نتائج بعد.' : 'No results yet.'}</p>`);
}
async function faultResults() {                        // supervisors, admins and owners
  const ar = S.lang === 'ar'; let items; try { items = (await api('/api/staff/faults')).items; } catch (e) { toast(e.text || 'error'); return; }
  faultResults.items = items;
  modal(ar ? 'نتائج المتدربين في تحدي الأعطال' : 'Trainees’ fault-challenge results', `<div class="row"><button onclick="faultCSV()">${ic('down')}CSV</button></div>
    <table class="st"><tr><th>${ar ? 'التاريخ' : 'Date'}</th><th>${ar ? 'المتدرب' : 'Trainee'}</th><th>${ar ? 'الدائرة' : 'Circuit'}</th><th>${ar ? 'العطل' : 'Fault'}</th><th>${ar ? 'رقم التحدي' : 'Number'}</th><th>${ar ? 'القراءات' : 'Readings'}</th><th>${ar ? 'المدة' : 'Time'}</th><th>${ar ? 'الدرجة' : 'Score'}</th></tr>
    ${items.map(x => `<tr><td>${new Date(x.submitted_at).toLocaleString()}</td><td>${esc(x.name || '')} <span dir="ltr">${esc(x.username)}</span></td><td>${esc(x.project)} (${esc(x.board)})</td><td>${esc(x.label)}</td><td>${x.seed}</td><td>${x.result.n}</td><td>${x.result.seconds} ${ar ? 'ث' : 's'}</td><td><b>${x.score}</b> / 100</td></tr>`).join('')}</table>
    <p class="hint">${ar ? 'التصحيح والتوقيت في الخادم. المحاكاة تعمل في متصفح المتدرب، فمن يفحص ذاكرة المتصفح بأدوات المطورين يستطيع معرفة العطل؛ للتقييم الرسمي نفّذ التحدي تحت إشراف.' : 'Marks and time come from the server. The simulation runs in the trainee’s browser, so someone inspecting it with developer tools could learn the fault; for formal assessment run it under supervision.'}</p>`);
}
function faultCSV() {
  const q = v => `"${String(v == null ? '' : v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;   // no spreadsheet formulas
  saveFile('fault_results.csv', '\uFEFFdate,username,name,board,circuit,number,fault,readings,seconds,score\n' + faultResults.items.map(x => [new Date(x.submitted_at).toISOString(), x.username, x.name || '', x.board, x.project, x.seed, x.label, x.result.n, x.result.seconds, x.score].map(q).join(',')).join('\n'), 'CSV');
}
