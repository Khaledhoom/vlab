// ===== Additional bench instruments (any number, added from the instrument rack) =====
// Every reading is computed from the simulator: live windows (observe) or on-demand AC analysis (LCR / capacitance).
const INSTR = {
  avm: { ar: 'فولتميتر تماثلي متعدد المديات', en: 'Analog multi-range voltmeter', probes: [['p', '+', '#e53935'], ['n', '−', '#111']], def: { range: 10, ac: false }, ranges: [3, 10, 30, 100, 300], unit: 'V',
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.p, N.n], p: { R: 20000 * x.range } }); obs.push({ key: x.id, k: 'V', a: N.p, b: N.n }); },
    value: (x, o) => o && (x.ac ? 1.111 * meanAbs(o) : o.mean), note: { ar: 'حساسية 20 kΩ/V — في وضع AC يقرأ القيمة المتوسطة المقومة × 1.11', en: '20 kΩ/V; AC is average-responding × 1.11' } },
  aam: { ar: 'أميتر تماثلي متعدد المديات', en: 'Analog multi-range ammeter', probes: [['p', '+', '#e53935'], ['n', '−', '#111']], def: { range: 0.1, ac: false }, ranges: [1e-3, 10e-3, 0.1, 1], unit: 'A',
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.p, N.n], p: { R: 0.1 / x.range } }); obs.push({ key: x.id, k: 'I', el: x.id + '_r' }); },
    value: (x, o) => o && (x.ac ? 1.111 * meanAbs(o) : o.mean), note: { ar: 'يوصل على التوالي — هبوط جهد 100 mV عند كامل التدريج', en: 'Series connection — 100 mV burden at full scale' } },
  gal: { ar: 'جلفانومتر (صفر في المنتصف)', en: 'Galvanometer (centre zero)', probes: [['p', '+', '#e53935'], ['n', '−', '#111']], def: { range: 50e-6 }, ranges: [50e-6], unit: 'A', center: true,
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.p, N.n], p: { R: 1000 } }); obs.push({ key: x.id, k: 'I', el: x.id + '_r' }); },
    value: (x, o) => o && o.mean, note: { ar: '±50 µA، مقاومة داخلية 1 kΩ — لموازنة القناطر', en: '±50 µA, 1 kΩ — bridge balancing' } },
  dvm: { ar: 'فولتميتر رقمي', en: 'Digital voltmeter', probes: [['p', 'V', '#e53935'], ['n', 'COM', '#111']], def: { ac: false }, digital: 'V',
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.p, N.n], p: { R: 10e6 } }); obs.push({ key: x.id, k: 'V', a: N.p, b: N.n }); }, value: (x, o) => o && (x.ac ? o.acrms : o.mean) },
  dam: { ar: 'أميتر رقمي', en: 'Digital ammeter', probes: [['p', 'A', '#e53935'], ['n', 'COM', '#111']], def: { ac: false }, digital: 'A',
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.p, N.n], p: { R: 0.1 } }); obs.push({ key: x.id, k: 'I', el: x.id + '_r' }); }, value: (x, o) => o && (x.ac ? o.acrms : o.mean) },
  ohm: { ar: 'أوميتر رقمي', en: 'Digital ohmmeter', probes: [['p', 'Ω', '#e53935'], ['n', 'COM', '#111']], def: {}, digital: 'Ω',
    build: (x, N, add, obs) => { add({ id: x.id + '_s', type: 'VS', n: [N.p, N.n], p: { wave: { kind: 'dc', offs: OHM_VOC }, Rint: OHM_RS, Ilim: Infinity } }); obs.push({ key: x.id, k: 'V', a: N.p, b: N.n }, { key: x.id + '_I', k: 'I', el: x.id + '_s' }); },
    value: (x, o, d) => { const I = d.obs[x.id + '_I']; return o && I && I.mean > 1e-12 ? o.mean / I.mean : Infinity; }, note: { ar: 'افصل التغذية قبل قياس المقاومة', en: 'Remove power before measuring resistance' } },
  watt: { ar: 'واتميتر / مقياس قدرة', en: 'Wattmeter / power meter', probes: [['ai', 'A±', '#e53935'], ['ao', 'A', '#ff8a65'], ['vp', 'V±', '#ffd54f'], ['vn', 'V', '#111']], def: {},
    build: (x, N, add, obs) => { add({ id: x.id + '_sh', type: 'R', n: [N.ai, N.ao], p: { R: 0.01 } }); add({ id: x.id + '_v', type: 'R', n: [N.vp, N.vn], p: { R: 1e6 } }); obs.push({ key: x.id + '_P', k: 'P', a: N.vp, b: N.vn, el: x.id + '_sh' }, { key: x.id + '_V', k: 'V', a: N.vp, b: N.vn }, { key: x.id + '_I', k: 'I', el: x.id + '_sh' }); },
    note: { ar: 'ملف التيار (A±→A) على التوالي، وملف الجهد (V±→V) على التوازي', en: 'Current coil (A±→A) in series, voltage coil (V±→V) in parallel' } },
  fc: { ar: 'عداد تردد', en: 'Frequency counter', probes: [['p', 'IN', '#e53935'], ['n', 'COM', '#111']], def: {},
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.p, N.n], p: { R: 1e6 } }); obs.push({ key: x.id, k: 'V', a: N.p, b: N.n }); } },
  lcr: { ar: 'مقياس LCR', en: 'LCR meter', probes: [['p', 'H', '#e53935'], ['n', 'L', '#111']], def: { f: 1000 }, ac: true, build: () => {},
    note: { ar: 'يقيس العنصر غير المغذى بإشارة اختبار 1 V عبر 100 Ω (تحليل AC)', en: 'Measures an unpowered part with a 1 V test signal via 100 Ω (AC analysis)' } },
  clamp: { ar: 'أميتر كلّاب', en: 'Clamp ammeter', probes: [], def: { ac: true, target: null }, digital: 'A',
    build: (x, N, add, obs) => { if (x.target) obs.push({ key: x.id, k: 'I', el: x.target }); }, value: (x, o) => o && (x.ac ? o.acrms : o.mean), note: { ar: 'اضغط «اختر الموصل» ثم اضغط على سلك أو عنصر — دون فصل الدائرة', en: 'Press “Select conductor”, then tap a wire or part — no need to break the circuit' } },
  ins: { ar: 'جهاز قياس العزل (ميجر)', en: 'Insulation tester (megger)', probes: [['p', 'LINE', '#e53935'], ['n', 'EARTH', '#111']], def: { vt: 500, test: false },
    build: (x, N, add, obs) => { if (x.test) add({ id: x.id + '_s', type: 'VS', n: [N.p, N.n], p: { wave: { kind: 'dc', offs: x.vt }, Rint: 1e5, Ilim: 1e-3 } }); obs.push({ key: x.id, k: 'V', a: N.p, b: N.n }, { key: x.id + '_I', k: 'I', el: x.id + '_s' }); },
    note: { ar: 'يطبق جهدًا عاليًا — على دوائر مفصولة فقط', en: 'Applies high voltage — de-energised circuits only' } },
  psm: { ar: 'مقياس تتابع الأطوار', en: 'Phase sequence meter', probes: [['a', 'L1', '#a1887f'], ['b', 'L2', '#212121'], ['c', 'L3', '#9e9e9e']], def: {},
    build: (x, N, add, obs, nn, f) => { const m = nn(); ['a', 'b', 'c'].forEach(k => { add({ id: x.id + '_' + k, type: 'R', n: [N[k], m], p: { R: 1e6 } }); obs.push({ key: x.id + '_' + k, k: 'V', a: N[k], b: m, f: f || 50 }); }); } },
  lp: { ar: 'مجس منطقي', en: 'Logic probe', probes: [['t', 'TIP', '#e53935'], ['v', 'VCC', '#ff8a65'], ['g', 'GND', '#111']], def: {},
    build: (x, N, add, obs) => { add({ id: x.id + '_r', type: 'R', n: [N.t, N.g], p: { R: 1e6 } }); obs.push({ key: x.id, k: 'V', a: N.t, b: N.g }, { key: x.id + '_S', k: 'V', a: N.v, b: N.g }); } },
  la: { ar: 'محلل منطقي 8 قنوات', en: '8-channel logic analyzer', probes: [...[0, 1, 2, 3, 4, 5, 6, 7].map(k => ['d' + k, 'D' + k, ['#8d6e63', '#e53935', '#ff9800', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#9e9e9e'][k]]), ['g', 'GND', '#111']], def: { th: 1.4 },
    build: (x, N, add, obs) => { for (let k = 0; k < 8; k++) if (N['d' + k] != null) { add({ id: `${x.id}_r${k}`, type: 'R', n: [N['d' + k], N.g], p: { R: 1e6 } }); obs.push({ key: `${x.id}_${k}`, k: 'V', a: N['d' + k], b: N.g, full: true }); } } }
};
function meanAbs(o) { return o.mean >= 0 ? Math.max(o.mean, (2 * Math.SQRT2 / Math.PI) * o.acrms) : (2 * Math.SQRT2 / Math.PI) * o.acrms; }
function instrBuild(P, keyOf, nodeOf, add, obs, nn, f) {
  for (const x of (P.inst.X || [])) {
    const D = INSTR[x.kind]; if (!D) continue;
    const N = {}; let ok = true;
    for (const [k] of D.probes) { const sid = x.pr[k]; N[k] = sid ? nodeOf(keyOf(sid)) : null; if (N[k] == null && x.kind !== 'la') ok = false; }
    if (x.kind === 'la') ok = N.g != null;
    if (ok || x.kind === 'clamp') D.build(x, N, add, obs, nn, f);
  }
}
function addInstrument(kind) {
  const D = INSTR[kind]; if (!D) return;
  mutate(P => { P.inst.X = P.inst.X || []; P.inst.xseq = (P.inst.xseq || 0) + 1; P.inst.X.push({ id: 'X' + P.inst.xseq, kind, pr: {}, ...JSON.parse(JSON.stringify(D.def)) }); });
  closeModal(); renderInst();
}
function addInstrumentDlg() {
  modal(S.lang === 'ar' ? 'إضافة جهاز قياس' : 'Add an instrument', Object.entries(INSTR).map(([k, d]) => `<button class="lst" onclick="addInstrument('${k}')">${ic('gauge')}${L(d)}</button>`).join(''));
}
function xOf(id) { return (S.P.inst.X || []).find(x => x.id === id); }
function setX(id, k, v) { const x = xOf(id); if (!x) return; x[k] = v; scheduleSave(); sendNet(); renderInst(); }
function removeX(id) { mutate(P => { P.inst.X = P.inst.X.filter(x => x.id !== id); }); renderInst(); }
function needleSVG(id, D) {
  const marks = D.center ? [-1, -0.5, 0, 0.5, 1] : [0, 0.2, 0.4, 0.6, 0.8, 1];
  return `<svg viewBox="0 0 200 110" class="needle"><path d="M20 95 A80 80 0 0 1 180 95" fill="none" stroke="#333" stroke-width="1.5"/>` + marks.map(m => { const a = (D.center ? m * 50 : -50 + m * 100) * Math.PI / 180; return `<path d="M${100 + 74 * Math.sin(a)} ${95 - 74 * Math.cos(a)}L${100 + 82 * Math.sin(a)} ${95 - 82 * Math.cos(a)}" stroke="#222" stroke-width="1.5"/>`; }).join('')
    + `<path d="M28 101h144" stroke="#bbb" stroke-width="5"/><g id="${id}_n" style="transition:transform .3s"><path d="M100 95L100 20" stroke="#c62828" stroke-width="2"/></g><circle cx="100" cy="95" r="5" fill="#222"/><text id="${id}_s" x="100" y="70" text-anchor="middle" font-size="9" fill="#444" font-family="Arial"></text></svg>`;
}
function instrCard(x) {
  const D = INSTR[x.kind], ar = S.lang === 'ar';
  const probes = D.probes.map(([k, l, c]) => `<button onclick="startProbe('${x.id}','${k}')" title="${l}"><span class="pdot" style="background:${c}"></span>${l}${x.pr[k] ? ' ✓' : ''}</button>`).join('');
  let ctl = '';
  if (D.ranges && D.ranges.length > 1) ctl += `<select onchange="setX('${x.id}','range',+this.value)">${D.ranges.map(r => `<option value="${r}" ${x.range === r ? 'selected' : ''}>${fmtSI(r, D.unit)}</option>`).join('')}</select>`;
  if ('ac' in D.def) ctl += `<button class="${x.ac ? 'on' : ''}" onclick="setX('${x.id}','ac',!xOf('${x.id}').ac)">${x.ac ? 'AC' : 'DC'}</button>`;
  if (x.kind === 'lcr') ctl += [100, 1000, 10000].map(f => `<button class="${x.f === f ? 'on' : ''}" onclick="setX('${x.id}','f',${f})">${fmtSI(f, 'Hz')}</button>`).join('');
  if (x.kind === 'clamp') ctl += `<button onclick="S.mode={k:'clamp',inst:'${x.id}'};closeDrawers();renderDyn()">${ar ? 'اختر الموصل' : 'Select conductor'}${x.target ? ' ✓' : ''}</button>`;
  if (x.kind === 'ins') ctl += [250, 500, 1000].map(v => `<button class="${x.vt === v ? 'on' : ''}" onclick="setX('${x.id}','vt',${v})">${v} V</button>`).join('') + `<button class="${x.test ? 'on' : ''}" onclick="setX('${x.id}','test',!xOf('${x.id}').test)">TEST</button>`;
  if (x.kind === 'la') ctl += `<select onchange="setX('${x.id}','th',+this.value)">${[[1.4, 'TTL 1.4 V'], [2.5, 'CMOS 2.5 V'], [1.65, '3.3 V']].map(([v, l]) => `<option value="${v}" ${x.th === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const disp = D.ranges ? needleSVG(x.id, D) + `<div class="xd" id="${x.id}_d"></div>` : x.kind === 'la' ? `<canvas id="${x.id}_cv" width="460" height="230" class="lacv"></canvas>` : `<div class="xlcd" id="${x.id}_d">—</div>`;
  return `<div class="xin"><div class="xh"><b>${L(D)}</b><small>${x.id}</small><span class="sp"></span><button class="ghost" onclick="removeX('${x.id}')">${ic('x')}</button></div>${disp}<div class="row">${ctl}</div><div class="row probes">${probes}${D.probes.length ? `<button onclick="clearX('${x.id}')">${ic('x')}${t('detach')}</button>` : ''}</div>${D.note ? `<small class="hint">${L(D.note)}</small>` : ''}</div>`;
}
function clearX(id) { const x = xOf(id); if (!x) return; mutate(() => { x.pr = {}; x.target = null; x.test = false; }); renderInst(); }
function updateInstruments() {
  const d = S.last, ar = S.lang === 'ar', set = (id, s) => { const e = document.getElementById(id); if (e) e.textContent = s; };
  for (const x of (S.P.inst.X || [])) {
    const D = INSTR[x.kind], o = d && d.obs[x.id];
    if (D.ranges) {
      const v = d ? D.value(x, o, d) : 0, val = isFinite(v) ? v : 0, fr = Math.max(-1.08, Math.min(1.08, val / x.range));
      const a = D.center ? fr * 50 : -50 + Math.max(-0.04, fr) * 100, n = document.getElementById(x.id + '_n'); if (n) n.setAttribute('transform', `rotate(${a} 100 95)`);
      set(x.id + '_s', `${fmtSI(x.range, D.unit)} ${x.ac ? 'AC' : 'DC'}`); set(x.id + '_d', `${fmtSI(val, D.unit, 3)}${Math.abs(val) > x.range * 1.05 ? (ar ? '  — تجاوز المدى!' : '  — over range!') : ''}`);
    } else if (D.digital) { const v = d ? D.value(x, o, d) : null; set(x.id + '_d', v == null ? '—' : !isFinite(v) ? 'OL' : D.digital === 'Ω' && v > 40e6 ? 'OL' : fmtSI(v, D.digital, 4) + (x.ac ? ' AC' : D.digital !== 'Ω' ? ' DC' : '')); }
    else if (x.kind === 'watt') { const Pw = d && d.obs[x.id + '_P'], V = d && d.obs[x.id + '_V'], I = d && d.obs[x.id + '_I'];
      if (Pw && V && I) { const P = Pw.mean, Sa = V.rms * I.rms, pf = Sa > 1e-12 ? P / Sa : 0, Q = Math.sqrt(Math.max(Sa * Sa - P * P, 0)); set(x.id + '_d', `P ${fmtSI(P, 'W')} · S ${fmtSI(Sa, 'VA')} · Q ${fmtSI(Q, 'var')} · PF ${pf.toFixed(3)} · ${fmtSI(V.rms, 'V')} · ${fmtSI(I.rms, 'A')}${V.freq ? ' · ' + fmtSI(V.freq, 'Hz') : ''}`); } else set(x.id + '_d', '—'); }
    else if (x.kind === 'fc') set(x.id + '_d', o && o.freq ? `${fmtSI(o.freq, 'Hz', 6)} · T ${fmtSI(1 / o.freq, 's', 5)}` : '0.00000 Hz');
    else if (x.kind === 'ins') { const I = d && d.obs[x.id + '_I']; set(x.id + '_d', !x.test ? (ar ? 'اضغط TEST' : 'press TEST') : I && o ? (Math.abs(I.mean) < o.mean / 2e9 ? '> 2000 MΩ' : fmtSI(o.mean / Math.abs(I.mean), 'Ω', 4)) + ` @ ${fmtSI(o.mean, 'V')}` : '—'); }
    else if (x.kind === 'psm') { const ph = ['a', 'b', 'c'].map(k => d && d.obs[x.id + '_' + k]); if (ph.every(p => p && p.inph != null)) {
        const amp = ph.map(p => Math.hypot(p.inph, p.quad)), ang = ph.map(p => Math.atan2(p.quad, p.inph) * 180 / Math.PI), miss = amp.map(a => a < 0.1 * Math.max(...amp));
        let dlt = ((ang[1] - ang[0]) % 360 + 360) % 360; const seq = miss.some(Boolean) ? (ar ? 'طور مفقود: ' : 'missing phase: ') + miss.map((m, i) => m ? 'L' + (i + 1) : '').join(' ') : dlt > 180 ? (ar ? 'L1-L2-L3 تتابع موجب (مع عقارب الساعة)' : 'L1-L2-L3 positive (clockwise)') : (ar ? 'L1-L3-L2 تتابع معكوس' : 'L1-L3-L2 reversed');
        set(x.id + '_d', `${seq} · ${amp.map(a => (a / Math.SQRT2).toFixed(1) + ' V').join(' / ')}`); } else set(x.id + '_d', '—'); }
    else if (x.kind === 'lp') { const sup = d && d.obs[x.id + '_S']; if (o && sup && sup.mean > 1) { const hi = o.max > 0.7 * sup.mean, lo = o.min < 0.3 * sup.mean; set(x.id + '_d', `${hi ? '● HIGH' : '○ HIGH'}   ${lo ? '● LOW' : '○ LOW'}   ${hi && lo && o.freq ? '● PULSE ' + fmtSI(o.freq, 'Hz') : '○ PULSE'}`); } else set(x.id + '_d', ar ? 'وصّل VCC و GND' : 'connect VCC and GND'); }
    else if (x.kind === 'la') drawLA(x);
    else if (x.kind === 'lcr') set(x.id + '_d', x._res || '—');
  }
}
function drawLA(x) {
  const cv = document.getElementById(x.id + '_cv'), d = S.last; if (!cv) return;
  const g = cv.getContext('2d'), Wd = cv.width, H = cv.height, rh = H / 8;
  g.fillStyle = '#0b0f14'; g.fillRect(0, 0, Wd, H); g.font = '11px monospace';
  for (let k = 0; k < 8; k++) {
    const y0 = k * rh, arr = d && d.ch[`${x.id}_${k}`]; g.fillStyle = '#6b7785'; g.fillText('D' + k, 4, y0 + rh / 2 + 4);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(0, y0 + rh); g.lineTo(Wd, y0 + rh); g.stroke();
    if (!arr) continue;
    const n = Math.min(arr.length, Math.round(10 * S.P.inst.SC.tdiv / d.dt)), st = arr.length - n;
    g.strokeStyle = INSTR.la.probes[k][2]; g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i < n; i++) { const px = 30 + (Wd - 34) * i / (n - 1), py = y0 + (arr[st + i] > x.th ? rh * 0.2 : rh * 0.8); i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
  }
  g.fillStyle = '#6b7785'; g.fillText(`${fmtSI(S.P.inst.SC.tdiv, 's')}/div (SEC/DIV)`, Wd - 150, H - 4);
}
// ---- on-demand AC measurements: LCR meter and Fluke capacitance ----
let anaSeq = 0; const anaWait = {};
function runAnalysis(kind, net, params) { return new Promise(res => { const id = ++anaSeq; anaWait[id] = res; W.postMessage({ type: 'analysis', id, kind, net, params }); setTimeout(() => { if (anaWait[id]) { delete anaWait[id]; res({ error: 'timeout' }); } }, 15000); }); }
function cdiv(a, b) { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
async function impedanceAt(redSid, blackSid, f) {
  const n = buildNet(), keyOf = id => S.sockMap[id] && S.sockMap[id].key, a = n.nodeOf(keyOf(redSid)), b = n.nodeOf(keyOf(blackSid));
  if (a == null || b == null || a === b) return null;
  const els = n.elements.filter(e => !/^M[123]_|^S_/.test(e.id)).concat([{ id: 'T_lcr', type: 'VS', n: [a, b], p: { wave: { kind: 'dc', offs: 0 }, Rint: 100, Ilim: Infinity } }]);
  const r = await runAnalysis('ac', { N: n.N, elements: els }, { src: 'T_lcr', f1: f, f2: f * 1.0001, ppd: 1, outs: [[a, b]] });
  if (r.error || !r.H) return null;
  const V = r.H[0][0], I = cdiv([1 - V[0], -V[1]], [100, 0]);
  return Math.hypot(I[0], I[1]) < 1e-15 ? { open: true } : { Z: cdiv(V, I) };
}
function fmtZ(Z, f) {
  const R = Z[0], X = Z[1], w = 2 * Math.PI * f, mag = Math.hypot(R, X), th = Math.atan2(X, R) * 180 / Math.PI;
  const kind = Math.abs(th) < 10 ? 'R' : th > 0 ? 'L' : 'C', main = kind === 'R' ? fmtSI(R, 'Ω', 4) : kind === 'L' ? fmtSI(X / w, 'H', 4) : fmtSI(-1 / (w * X), 'F', 4);
  return { kind, main, txt: `${main} · |Z| ${fmtSI(mag, 'Ω', 4)} ∠${th.toFixed(1)}° · ESR ${Math.abs(R) < 1e-6 ? '≈ 0 Ω' : fmtSI(R, 'Ω', 3)} · Q ${Math.abs(X) / Math.max(Math.abs(R), 1e-30) > 1e4 ? '> 10⁴' : (Math.abs(X) / Math.abs(R)).toFixed(2)} @ ${fmtSI(f, 'Hz')}` };
}
let acBusy = false;
async function acMeasureTick() {
  if (acBusy || !S.P) return; acBusy = true;
  try {
    for (const x of (S.P.inst.X || []).filter(x => x.kind === 'lcr')) {
      if (!x.pr.p || !x.pr.n) { x._res = S.lang === 'ar' ? 'وصّل H و L' : 'connect H and L'; continue; }
      const r = await impedanceAt(x.pr.p, x.pr.n, x.f);
      x._res = !r ? '—' : r.open ? 'OL (open)' : fmtZ(r.Z, x.f).txt + (S.P.mains ? (S.lang === 'ar' ? ' — تنبيه: افصل التغذية' : ' — warning: remove power') : '');
    }
    for (const M of ['M1', 'M2']) {
      const m = S.P.inst[M]; if (m.dial !== 'CAP' || !m.red || !m.black || m.jack !== 'V') { m._cap = null; continue; }
      let r = await impedanceAt(m.red, m.black, 1000);
      if (r && r.Z && Math.hypot(...r.Z) < 2) r = await impedanceAt(m.red, m.black, 10);
      const fq = r && r.Z && Math.hypot(...r.Z) < 2 ? 10 : 1000;
      m._cap = !r || r.open ? Infinity : r.Z[1] < 0 ? -1 / (2 * Math.PI * fq * r.Z[1]) : 0;
    }
  } finally { acBusy = false; }
  updateInstruments(); updateMeters();
}
