// ===== Practical tests: an experiment with its own resistor/capacitor values (E12, different for each attempt), built on
// Board 4. The trainee works out each expected quantity, measures it with the instruments, and submits; the lab grades
// the calculation against the theory for the test's values and the reading against the running simulation.
// While a test is open, "Compare results" and the AI assistant are closed for that project.
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const TEST_TOL = { calc: 0.02, meas: 0.03 };            // ±2 % on a calculation, ±3 % on a reading (+ the meter's resolution)
// experiments whose working point would leave the region their theory describes if part values changed: same values as
// on the experiment page, so the test grades the measurements only (decided by e2e/experiments.py, which checks every variant)
const TEST_FIXED = new Set(['logicAnd']);          // gate output: a lower LED resistor meets the gate's current limit

const e12 = v => { const d = Math.pow(10, Math.floor(Math.log10(v))); return E12.reduce((b, x) => Math.abs(Math.log(x * d / v)) < Math.abs(Math.log(b / v)) ? x * d : b, d); };
function testVariant(E, seed) {                       // part id → new value, from a seeded sequence
  let s = seed >>> 0; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  if (TEST_FIXED.has(E.id) || E.cat === 'course') return {};   // course experiments keep the manual's printed values
  const out = {};
  for (const [id, type, p] of E.parts) {
    const k = type === 'R' ? 'R' : type === 'CC' ? 'C' : null; if (!k) continue;
    const base = p[k] != null ? p[k] : PARTS[type].p[k];
    out[id] = { [k]: +e12(base * [0.68, 0.82, 1.2, 1.5][Math.floor(rnd() * 4)]).toPrecision(3) };
  }
  return out;
}
const testOpen = () => S.board === 'B4' && S.P.test && S.P.test.score == null;
function testBlocked() {
  if (!testOpen()) return false;
  toast(S.lang === 'ar' ? 'هذا غير متاح أثناء الاختبار العملي. سلّم الاختبار أولًا.' : 'Not available during a practical test. Submit it first.');
  return true;
}
function testStart(id) {
  const E = expById(id); if (!E) return;
  const seed = Math.floor(Math.random() * 2 ** 31), vary = testVariant(E, seed);
  expLoad(id, vary, true);
  S.P.test = { exp: id, seed, t0: Date.now(), vals: Object.fromEntries(S.P.comps.map(c => [c.id, { ...c.p }])), ans: {}, score: null };
  saveNow(); testSheet();
}
function testCtx(T) {                                  // the theory of the test is computed from the values the test set
  const b = S.P.bench;
  return { P: T.vals, c: { V: b.ps[0].v, V2: b.ps[1].v, f: b.fg.f, Vs: b.fg.vpp / 2 / Math.SQRT2, Vac: b.ac.v, fac: b.ac.f } };
}
function testSheet() {
  const T = S.P.test; if (!T) return;
  const E = expById(T.exp), ar = S.lang === 'ar', done = T.score != null;
  const vals = Object.entries(T.vals).filter(([id]) => S.P.comps.some(c => c.id === id)).map(([id, p]) => { const c = S.P.comps.find(x => x.id === id); return `<tr><td>${esc(id)}</td><td>${L(PARTS[c.type])}</td><td dir="ltr">${esc(valueLabel({ ...c, p }) || '')}</td></tr>`; }).join('');
  const rows = E.expect.map((x, i) => {
    const r = done && T.res && T.res[i], mark = ok => r ? (ok ? '<b class="ok">✓</b>' : '<b class="bad">✗</b>') : '';
    return `<tr><td>${L(x.l)} <span class="hint" dir="ltr">(${x.u || ''})</span></td>
      <td><input dir="ltr" data-k="c${i}" value="${esc(T.ans['c' + i] || '')}" ${done ? 'disabled' : ''} oninput="testAns(this)" placeholder="${ar ? 'محسوب' : 'calculated'}" style="width:7.5em"> ${mark(r && r.okC)}${r ? `<br><small dir="ltr">${fmtQ(r.th, x.u)}</small>` : ''}</td>
      <td><input dir="ltr" data-k="m${i}" value="${esc(T.ans['m' + i] || '')}" ${done ? 'disabled' : ''} oninput="testAns(this)" placeholder="${ar ? 'مقاس' : 'measured'}" style="width:7.5em"> ${mark(r && r.okM)}${r ? `<br><small dir="ltr">${fmtQ(r.sim, x.u)}</small>` : ''}</td></tr>`;
  }).join('');
  modal((ar ? 'اختبار عملي: ' : 'Practical test: ') + L(E.t), `
    ${done ? `<p class="score">${ar ? 'الدرجة' : 'Score'}: <b>${T.score} / 100</b> · ${ar ? 'المدة' : 'Time'}: ${Math.max(1, Math.round((T.t1 - T.t0) / 60000))} ${ar ? 'دقيقة' : 'min'}${T.saved ? ` · ${ar ? 'حُفظت في حسابك' : 'saved to your account'}` : ''}</p>${T.note ? `<p class="note">${esc(T.note)}</p>` : ''}`
      : `<p class="hint">${ar ? `رُكّبت الدائرة على Board 4 بقيم خاصة بهذا الاختبار. لكل كمية: اكتب قيمتها المحسوبة من القوانين، ثم شغّل المحاكاة واكتب ما تقرؤه أجهزة القياس. تُقبل البادئات مثل 4.7m أو 2.2k. الحساب صحيح ضمن ±${TEST_TOL.calc * 100}%، والقراءة ضمن ±${TEST_TOL.meas * 100}% من قيمة الدائرة مع خانة العرض الأخيرة للجهاز (وخطأ الجهاز المنشور إذا كانت واقعية القياس مفعّلة). «قارن النتائج» والمتدرب الآلي مغلقان حتى التسليم.` : `The circuit is on Board 4 with values of its own for this test. For each quantity: write the value you calculate, then run the simulation and write what the instruments read. Prefixes like 4.7m or 2.2k are accepted. A calculation counts within ±${TEST_TOL.calc * 100} %, a reading within ±${TEST_TOL.meas * 100} % of the circuit's value plus the meter's last displayed digit (and its published accuracy when realism is on). “Compare results” and the AI assistant stay closed until you submit.`}</p>`}
    <h4>${ar ? 'قيم العناصر في هذا الاختبار' : 'Part values in this test'}</h4><table class="st">${vals}</table>
    <h4>${ar ? 'المطلوب' : 'Tasks'}</h4><table class="st"><tr><th>${ar ? 'الكمية' : 'Quantity'}</th><th>${ar ? 'المحسوب' : 'Calculated'}</th><th>${ar ? 'المقاس' : 'Measured'}</th></tr>${rows}</table>
    <div class="row">${done ? `<button class="on" onclick="testStart('${T.exp}')">${ic('plus')}${ar ? 'محاولة جديدة بقيم أخرى' : 'New attempt, other values'}</button>` : `<button class="on" onclick="testSubmit()">${ic('check')}${ar ? 'تسليم' : 'Submit'}</button><button onclick="closeModal()">${ar ? 'العودة إلى البورد' : 'Back to the board'}</button>`}<button onclick="testHistory()">${ar ? 'نتائجي السابقة' : 'My results'}</button></div>`);
}
function testAns(el) {                                // numbers, prefixes and units only, so the answer survives saving
  const v = el.value.replace(/[^0-9A-Za-z .,+\-−µΩ]/g, '').slice(0, 30);
  if (v !== el.value) { el.value = v; toast(S.lang === 'ar' ? 'اكتب رقمًا مع بادئة أو وحدة فقط، مثل 6.67m أو 4.7k أو 2.2e-3' : 'Type a number with a prefix or unit only, e.g. 6.67m, 4.7k or 2.2e-3'); }
  S.P.test.ans[el.dataset.k] = v; scheduleSave();
}
const testNum = s => parseSI(String(s).replace(/−/g, '-').replace(/\s+/g, ''));
function testMeasTol(sim, u) {                         // ±3 % plus the last-digit step of the meter showing this quantity,
  let tol = TEST_TOL.meas * Math.abs(sim), best = null;  // plus its published accuracy when realism is on
  for (const M of ['M1', 'M2', 'M3']) {
    const r = meterReading(M); if (!u || !(r.u || '').endsWith(u) || !/^-?\d+(\.\d+)?$/.test(r.v)) continue;
    const pre = parseSI('1' + r.u.slice(0, -u.length)), v = parseFloat(r.v) * pre, step = pre * Math.pow(10, -((r.v.split('.')[1] || '').length));
    if (Math.abs(v - sim) <= 0.1 * Math.abs(sim) + step && (!best || Math.abs(v - sim) < Math.abs(best.v - sim))) best = { M, r, v, step };
  }
  if (best) { tol += best.step; const sp = REAL.on && realSpec(best.M, best.r); if (sp) tol += sp[0] / 100 * Math.abs(sim) + sp[1] * best.step; }
  return tol;
}
function testChanged(T) {                              // the circuit must still be the test's circuit when it is measured
  return Object.entries(T.vals).some(([id, p]) => { const c = S.P.comps.find(x => x.id === id); return !c || Object.keys(p).some(k => c.p[k] !== p[k]); });
}
async function testSubmit() {
  const T = S.P.test, E = expById(T.exp), ar = S.lang === 'ar';
  if (!S.running || !S.last) { toast(ar ? 'شغّل المحاكاة أولًا: القراءات تُقارن بالدائرة وهي تعمل.' : 'Run the simulation first: readings are compared with the running circuit.'); return; }
  const missing = E.expect.some((_, i) => !(T.ans['c' + i] || '').trim() || !(T.ans['m' + i] || '').trim());
  if (missing && !confirm(ar ? 'بعض الخانات فارغة وستُحسب خاطئة. تسليم الآن؟' : 'Some boxes are empty and count as wrong. Submit now?')) return;
  const { P, c } = testCtx(T), changed = testChanged(T), el = S.last.el, ok = (a, b, d) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= d;
  T.res = E.expect.map((x, i) => {
    let th = null, sim = null; try { th = x.v(P, c); } catch (e) { th = null; }
    const s = el && el[x.el]; if (s && !changed) sim = typeof x.f === 'function' ? x.f(s, c) : s[x.f];
    const calc = testNum(T.ans['c' + i] || ''), meas = testNum(T.ans['m' + i] || '');
    return { th, sim, okC: ok(calc, th, TEST_TOL.calc * Math.max(Math.abs(th), 1e-12)), okM: !changed && Number.isFinite(sim) && ok(meas, sim, testMeasTol(sim, x.u)) };
  });
  T.t1 = Date.now(); T.score = Math.round(100 * T.res.reduce((a, r) => a + r.okC + r.okM, 0) / (2 * T.res.length));
  T.note = changed ? (ar ? 'تغيّرت قيم العناصر أو حُذف عنصر بعد بدء الاختبار، فلم تُحتسب القراءات.' : 'Part values changed or a part was removed after the test began, so the readings were not counted.') : '';
  const items = E.expect.map((x, i) => ({ l: L(x.l), u: x.u || '', th: T.res[i].th, sim: T.res[i].sim, calc: T.ans['c' + i] || '', meas: T.ans['m' + i] || '', okC: T.res[i].okC, okM: T.res[i].okM }));
  const hist = store.get('tests', []); hist.unshift({ exp: T.exp, score: T.score, t: T.t1, started: T.t0, items }); store.set('tests', hist.slice(0, 50));
  if (CAP.api) { try { await api('/api/tests', { method: 'POST', body: JSON.stringify({ exp: T.exp, score: T.score, started: T.t0, items }) }); T.saved = true; } catch (e) { toast(ar ? 'لم تُحفظ النتيجة في الخادم؛ بقيت في هذا المتصفح.' : 'The result was not saved on the server; it is kept in this browser.'); } }
  saveNow(); testSheet();
}
async function testHistory() {
  const ar = S.lang === 'ar';
  let items = store.get('tests', []);
  if (CAP.api) { try { items = (await api('/api/tests/mine')).items.map(x => ({ ...x, started: x.started_at })); } catch (e) { /* keep the browser's copy */ } }
  modal(ar ? 'نتائج اختباراتي العملية' : 'My practical-test results', items.length ? `<table class="st"><tr><th>${ar ? 'التاريخ' : 'Date'}</th><th>${ar ? 'التجربة' : 'Experiment'}</th><th>${ar ? 'الدرجة' : 'Score'}</th></tr>${items.map(x => `<tr><td>${new Date(x.t).toLocaleString()}</td><td>${esc(expById(x.exp) ? L(expById(x.exp).t) : x.exp)}</td><td><b>${x.score}</b> / 100</td></tr>`).join('')}</table>`
    : `<p class="hint">${ar ? 'لا توجد نتائج بعد. ابدأ اختبارًا من صفحة أي تجربة.' : 'No results yet. Start a test from any experiment page.'}</p>`);
}
async function testResults() {                         // supervisors, admins and owners: every trainee's attempts
  const ar = S.lang === 'ar';
  let items = [];
  try { items = (await api('/api/staff/tests')).items; } catch (e) { toast(e.text || 'error'); return; }
  testResults.items = items;
  const q = (testResults.q || '').toLowerCase(), list = items.filter(x => !q || (x.username + ' ' + (x.name || '') + ' ' + x.exp).toLowerCase().includes(q));
  modal(ar ? 'نتائج الاختبارات العملية' : 'Practical-test results', `<div class="row"><input placeholder="${ar ? 'بحث بالاسم أو التجربة' : 'Search by name or experiment'}" value="${esc(testResults.q || '')}" onchange="testResults.q=this.value;testResults()" style="flex:1"><button onclick="testCSV()">${ic('down')}CSV</button></div>
    <table class="st"><tr><th>${ar ? 'التاريخ' : 'Date'}</th><th>${ar ? 'المتدرب' : 'Trainee'}</th><th>${ar ? 'التجربة' : 'Experiment'}</th><th>${ar ? 'الدرجة' : 'Score'}</th><th>${ar ? 'المدة' : 'Time'}</th></tr>
    ${list.map(x => `<tr><td>${new Date(x.t).toLocaleString()}</td><td>${esc(x.name || '')} <span dir="ltr">${esc(x.username)}</span></td><td>${esc(expById(x.exp) ? L(expById(x.exp).t) : x.exp)}</td><td><details><summary><b>${x.score}</b> / 100</summary>${x.items.map(it => `<div class="hint">${esc(it.l)}: ${ar ? 'محسوب' : 'calc'} <span dir="ltr">${esc(it.calc)}</span> ${it.okC ? '✓' : '✗'} (<span dir="ltr">${fmtQ(it.th, it.u)}</span>) · ${ar ? 'مقاس' : 'meas'} <span dir="ltr">${esc(it.meas)}</span> ${it.okM ? '✓' : '✗'} (<span dir="ltr">${fmtQ(it.sim, it.u)}</span>)</div>`).join('')}</details></td><td>${Math.max(1, Math.round((x.t - x.started_at) / 60000))} ${ar ? 'د' : 'min'}</td></tr>`).join('')}</table>
    <p class="hint">${ar ? 'التصحيح يتم في متصفح المتدرب لأنه يحمل المحاكي. للاختبارات الرسمية: نفّذها تحت إشراف.' : 'Grading runs in the trainee’s browser, which holds the simulator. For formal exams, run them under supervision.'}</p>`);
}
function testCSV() {
  const q = v => `"${String(v == null ? '' : v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;   // no spreadsheet formulas
  const rows = testResults.items.map(x => [new Date(x.t).toISOString(), x.username, x.name || '', x.exp, x.score, Math.round((x.t - x.started_at) / 1000), x.items.map(i => `${i.l}: ${i.calc}${i.okC ? '✓' : '✗'} / ${i.meas}${i.okM ? '✓' : '✗'}`).join(' | ')].map(q).join(','));
  saveFile('test_results.csv', '﻿date,username,name,experiment,score,seconds,answers\n' + rows.join('\n'), 'CSV');
}
