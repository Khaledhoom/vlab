// ===== Analysis center: DC operating point, DC sweep, AC sweep (Bode), transient plot, characteristic-curve tracer =====
const AN = { tab: 'op', a: null, b: null, src: '', el: '', f1: 10, f2: 1e5, ppd: 20, T: 0.02, from: 0, to: 10, steps: 50, part: 'D4007', res: null, busy: false };
function anSources() {
  const n = buildNet(); S.netInfo = n;
  return n.elements.filter(e => e.type === 'VS').map(e => ({ id: e.id, label: e.id.replace(/^S_/, '') }));
}
function pickPoint(which) { S.mode = { k: 'pick', which }; closeModal(); closeDrawers(); renderDyn(); }
function plotXY(cv, series, o = {}) {
  const g = cv.getContext('2d'), Wd = cv.width, H = cv.height, m = { l: 62, r: 14, t: 14, b: 34 };
  g.direction = 'ltr'; g.fillStyle = '#0d1117'; g.fillRect(0, 0, Wd, H);
  const xs = series.flatMap(s => s.xs).filter(isFinite), ys = series.flatMap(s => s.ys).filter(isFinite);
  if (!xs.length) { g.fillStyle = '#889'; g.fillText('—', Wd / 2, H / 2); return; }
  const tx = v => o.logx ? Math.log10(v) : v;
  let x0 = Math.min(...xs.map(tx)), x1 = Math.max(...xs.map(tx)), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y1 - y0 < 1e-12) { y0 -= 1; y1 += 1; } const pad = (y1 - y0) * 0.08; y0 -= pad; y1 += pad; if (x1 === x0) x1 = x0 + 1;
  const X = v => m.l + (tx(v) - x0) / (x1 - x0) * (Wd - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.fillStyle = '#8b98a8'; g.font = '11px monospace'; g.lineWidth = 1;
  for (let k = 0; k <= 5; k++) { const yv = y0 + (y1 - y0) * k / 5, py = Y(yv); g.beginPath(); g.moveTo(m.l, py); g.lineTo(Wd - m.r, py); g.stroke(); g.fillText(fmtSI(yv, o.yu || '', 3), 4, py + 4); }
  if (o.logx) for (let d = Math.ceil(x0); d <= Math.floor(x1); d++) { const px = X(Math.pow(10, d)); g.beginPath(); g.moveTo(px, m.t); g.lineTo(px, H - m.b); g.stroke(); g.fillText(fmtSI(Math.pow(10, d), o.xu || ''), px - 14, H - 12); }
  else for (let k = 0; k <= 5; k++) { const xv = x0 + (x1 - x0) * k / 5, px = X(xv); g.beginPath(); g.moveTo(px, m.t); g.lineTo(px, H - m.b); g.stroke(); g.fillText(fmtSI(xv, o.xu || '', 3), px - 18, H - 12); }
  const cols = ['#4b8dff', '#ffb020', '#30d158', '#ff6b6b', '#c084fc', '#2dd4bf', '#f472b6'];
  series.forEach((s, i) => { g.strokeStyle = s.color || cols[i % cols.length]; g.lineWidth = 2; g.beginPath(); let st = false; s.xs.forEach((xv, k) => { const yv = s.ys[k]; if (!isFinite(yv)) return; const px = X(xv), py = Y(yv); st ? g.lineTo(px, py) : g.moveTo(px, py); st = true; }); g.stroke();
    if (s.label) { g.fillStyle = s.color || cols[i % cols.length]; g.fillText(s.label, Wd - m.r - 150, m.t + 14 + i * 14); } });
  if (o.xl) { g.fillStyle = '#8b98a8'; g.fillText(o.xl, Wd / 2 - 30, H - 1); }
}
function analysisCenter() {
  if (faultBlocked()) return;
  const ar = S.lang === 'ar', tabs = { op: ar ? 'نقطة التشغيل DC' : 'DC operating point', dc: ar ? 'مسح DC' : 'DC sweep', ac: ar ? 'تحليل AC / بودي' : 'AC sweep / Bode', tran: ar ? 'تحليل زمني' : 'Transient', curve: ar ? 'متتبع المنحنيات' : 'Curve tracer' };
  const srcs = anSources(), pt = sid => sid ? `<b dir="ltr">${sid}</b>` : (ar ? 'لم تُحدد' : 'not set');
  let body = `<div class="seg wide">${Object.entries(tabs).map(([k, v]) => `<button class="${AN.tab === k ? 'on' : ''}" onclick="AN.tab='${k}';AN.res=null;analysisCenter()">${v}</button>`).join('')}</div>`;
  const pickRow = `<div class="row"><button onclick="pickPoint('a')">${ic('gauge')}${ar ? 'نقطة القياس' : 'Measure point'}: ${pt(AN.a)}</button><button onclick="pickPoint('b')">${ar ? 'المرجع' : 'Reference'}: ${AN.b ? pt(AN.b) : (ar ? 'أرضي البورد' : 'board ground')}</button></div>`;
  const srcSel = `<label>${ar ? 'المصدر' : 'Source'}<select onchange="AN.src=this.value">${srcs.map(s => `<option value="${s.id}" ${AN.src === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}</select></label>`;
  if (!AN.src && srcs.length) AN.src = srcs[0].id;
  if (AN.tab === 'op') body += `<p class="hint">${ar ? 'يحسب الجهود والتيارات المستمرة عند الاستقرار (المكثفات مفتوحة، الملفات قصر، المصادر المترددة بقيمتها المستمرة).' : 'Steady DC state: capacitors open, inductors shorted, AC sources at their DC value.'}</p>`;
  if (AN.tab === 'dc') body += srcSel + `<div class="g3"><label>${ar ? 'من' : 'From'} (V)<input type="number" value="${AN.from}" onchange="AN.from=+this.value"></label><label>${ar ? 'إلى' : 'To'} (V)<input type="number" value="${AN.to}" onchange="AN.to=+this.value"></label><label>${ar ? 'خطوات' : 'Steps'}<input type="number" value="${AN.steps}" onchange="AN.steps=Math.min(400,Math.max(2,+this.value))"></label></div>` + pickRow;
  if (AN.tab === 'ac') body += srcSel + `<div class="g3"><label>f ${ar ? 'من' : 'from'} (Hz)<input type="number" value="${AN.f1}" onchange="AN.f1=+this.value"></label><label>f ${ar ? 'إلى' : 'to'} (Hz)<input type="number" value="${AN.f2}" onchange="AN.f2=+this.value"></label><label>${ar ? 'نقاط/عقد' : 'pts/decade'}<input type="number" value="${AN.ppd}" onchange="AN.ppd=Math.min(100,Math.max(2,+this.value))"></label></div>` + pickRow + `<p class="hint">${ar ? 'يُثار المصدر المختار بإشارة صغيرة 1 V حول نقطة التشغيل.' : 'The chosen source is driven with a 1 V small signal around the operating point.'}</p>`;
  if (AN.tab === 'tran') body += `<div class="g3"><label>${ar ? 'المدة' : 'Duration'} (s)<input type="number" step="any" value="${AN.T}" onchange="AN.T=+this.value"></label></div>` + pickRow;
  if (AN.tab === 'curve') body += `<label>${ar ? 'العنصر' : 'Device'}<select onchange="AN.part=this.value">${Object.entries(PARTS).filter(([k, d]) => ['dio', 'trn', 'fet'].includes(d.cat) && !['BR', 'TVS', 'VREF', 'PD', 'TIP120', 'IGBT'].includes(k)).map(([k, d]) => `<option value="${k}" ${AN.part === k ? 'selected' : ''}>${L(d)}</option>`).join('')}</select></label><p class="hint">${ar ? 'دايود: منحنى I-V. ترانزستور: IC مقابل VCE لعدة تيارات قاعدة. موسفت/JFET: ID مقابل VDS لعدة جهود بوابة.' : 'Diode: I-V. BJT: IC vs VCE for several IB. FET: ID vs VDS for several VGS.'}</p>`;
  body += `<div class="row"><button class="on" onclick="runAN()">${ic('play')}${ar ? 'تشغيل التحليل' : 'Run analysis'}</button>${AN.busy ? `<span class="hint">${ar ? 'جارٍ الحساب…' : 'computing…'}</span>` : ''}</div><canvas id="anCv" width="640" height="320" class="ancv" ${AN.tab === 'op' ? 'style="display:none"' : ''}></canvas><canvas id="anCv2" width="640" height="200" class="ancv" style="display:${AN.tab === 'ac' ? 'block' : 'none'}"></canvas><div id="anOut"></div>`;
  modal(ar ? 'مركز التحليل الهندسي' : 'Analysis center', body);
  if (AN.res) showAN();
}
async function runAN() {
  const ar = S.lang === 'ar', n = buildNet(), keyOf = id => S.sockMap[id] && S.sockMap[id].key, a = AN.a ? n.nodeOf(keyOf(AN.a)) : null, b = AN.b ? n.nodeOf(keyOf(AN.b)) : 0;
  const net = { N: n.N, elements: n.elements }; AN.busy = true; analysisCenter();
  let r;
  if (AN.tab === 'op') r = await runAnalysis('op', net, {});
  else if (AN.tab === 'curve') r = await curveTrace(AN.part);
  else {
    if (a == null) { AN.busy = false; toast(ar ? 'حدد نقطة القياس أولًا' : 'Pick the measurement point first'); analysisCenter(); return; }
    if (AN.tab === 'dc') r = await runAnalysis('dc', net, { src: AN.src, from: AN.from, to: AN.to, steps: AN.steps, outs: [{ k: 'V', a, b }] });
    if (AN.tab === 'ac') r = await runAnalysis('ac', net, { src: AN.src, f1: AN.f1, f2: AN.f2, ppd: AN.ppd, outs: [[a, b]] });
    if (AN.tab === 'tran') r = await runAnalysis('tran', net, { T: AN.T, dt: Math.min(AN.T / 4000, n.fmax ? 1 / (n.fmax * 100) : 1), outs: [{ k: 'V', a, b }] });
  }
  AN.busy = false; AN.res = { kind: AN.tab, r, n }; analysisCenter();
}
function showAN() {
  const { kind, r, n } = AN.res, ar = S.lang === 'ar', out = $('#anOut'); if (!out) return;
  if (!r || r.error) { out.innerHTML = `<p class="note">${ar ? 'تعذّر الحل' : 'No solution'}: ${esc(r && r.error || '')}</p>`; return; }
  if (kind === 'op') {
    const rows = S.P.comps.map(c => { const els = n.elements.filter(e => e.id === c.id); if (!els.length) return ''; const e = els[0], v = e.n.length >= 2 ? r.v[e.n[0]] - r.v[e.n[e.type === 'Q' || e.type === 'M' || e.type === 'J' ? 2 : 1]] : 0, i = r.cur[c.id] || 0;
      return `<tr><td>${c.id}</td><td>${L(PARTS[c.type])}</td><td dir="ltr">${fmtSI(v, 'V')}</td><td dir="ltr">${fmtSI(i, 'A')}</td><td dir="ltr">${fmtSI(Math.abs(v * i), 'W')}</td></tr>`; }).join('');
    const pv = AN.a ? `<p>${ar ? 'جهد نقطة القياس' : 'Measure point voltage'}: <b dir="ltr">${fmtSI(r.v[n.nodeOf(S.sockMap[AN.a].key)] - (AN.b ? r.v[n.nodeOf(S.sockMap[AN.b].key)] : 0), 'V', 5)}</b></p>` : '';
    out.innerHTML = pv + `<table class="st"><tr><th>ID</th><th>${ar ? 'العنصر' : 'Part'}</th><th>V</th><th>I</th><th>P</th></tr>${rows}</table><p class="hint">${ar ? 'للترانزستور: V = VCE / VDS، I = IC / ID' : 'Transistors: V = VCE / VDS, I = IC / ID'}</p>`;
  } else if (kind === 'dc') { plotXY($('#anCv'), [{ xs: r.xs, ys: r.ys[0], label: 'V(out)' }], { xu: 'V', yu: 'V', xl: AN.src }); out.innerHTML = csvBtn(['x', 'V'], r.xs.map((x, i) => [x, r.ys[0][i]])); }
  else if (kind === 'ac') {
    const H = r.H[0], mag = H.map(([a, b]) => 20 * Math.log10(Math.hypot(a, b) + 1e-300)), ph = H.map(([a, b]) => Math.atan2(b, a) * 180 / Math.PI);
    plotXY($('#anCv'), [{ xs: r.fs, ys: mag, label: '|H| dB' }], { logx: true, xu: 'Hz', yu: 'dB' }); plotXY($('#anCv2'), [{ xs: r.fs, ys: ph, label: 'phase °', color: '#ffb020' }], { logx: true, xu: 'Hz', yu: '°' });
    const pk = Math.max(...mag), i3 = mag.findIndex((m, i) => i > 0 && (mag[i - 1] - (pk - 3)) * (m - (pk - 3)) <= 0);
    out.innerHTML = `<p>${ar ? 'أقصى كسب' : 'Peak gain'}: <b>${pk.toFixed(2)} dB</b> @ ${fmtSI(r.fs[mag.indexOf(pk)], 'Hz')}${i3 > 0 ? ` · −3 dB @ <b>${fmtSI(r.fs[i3], 'Hz')}</b>` : ''}</p>` + csvBtn(['f', 'dB', 'deg'], r.fs.map((f, i) => [f, mag[i], ph[i]]));
  } else if (kind === 'tran') { plotXY($('#anCv'), [{ xs: r.xs, ys: r.ys[0], label: 'V(t)' }], { xu: 's', yu: 'V' }); out.innerHTML = csvBtn(['t', 'V'], r.xs.map((x, i) => [x, r.ys[0][i]])); }
  else if (kind === 'curve') {
    const unit = r.xu || 'V'; plotXY($('#anCv'), r.fam.map(f => ({ xs: f.xs, ys: f.ys, label: f.label })), { xu: unit, yu: 'A', xl: r.xl });
    out.innerHTML = `<p class="hint">${r.note}</p>`;
  }
}
function csvBtn(head, rows) { window._csv = head.join(',') + '\n' + rows.map(r => r.join(',')).join('\n'); return `<button onclick="saveFile('analysis.csv', window._csv, 'CSV')">${ic('down')}CSV</button>`; }
async function curveTrace(type) {
  const D = PARTS[type], c = { id: 'u', type, p: JSON.parse(JSON.stringify(D.p)), pins: D.pins }, ar = S.lang === 'ar';
  let N = 3; const nn = () => N++;
  if (D.cat === 'dio') {
    const zen = D.p.BV && D.p.BV < 60, from = zen ? -(D.p.BV + 1) : -5, to = D.sym === 'LED' ? 3.2 : 1.1;
    const els = [{ id: 'v', type: 'VS', n: [1, 0], p: { wave: { kind: 'dc', offs: 0 }, Rint: 1e-3, Ilim: Infinity } }, ...D.net(c, [1, 0], nn)];
    const r = await runAnalysis('dc', { N, elements: els }, { src: 'v', from, to, steps: 300, outs: [{ k: 'I', el: els[1].id }] }); if (r.error) return r;
    const cap = 1.2 * (D.p.Imax || 1); return { fam: [{ xs: r.xs, ys: r.ys[0].map(i => Math.max(-cap, Math.min(cap, i))), label: 'I(V)' }], xl: 'V', note: ar ? 'التيار مقصوص عند 1.2 × التيار الأقصى للعرض' : 'current clipped at 1.2 × rated for display' };
  }
  if (D.cat === 'trn') {
    const pol = D.p.pol, o = D.pins, pins = o.map(p => p === 'C' ? 1 : p === 'B' ? 2 : 0);
    const els = [{ id: 'vce', type: 'VS', n: [1, 0], p: { wave: { kind: 'dc', offs: 0 }, Rint: 1e-3, Ilim: Infinity } }, { id: 'ib', type: 'IS', n: [0, 2], p: { I: 0 } }, ...D.net(c, pins, nn)];
    const ibs = D.p.Icmax > 1 ? [2e-3, 4e-3, 6e-3, 8e-3, 10e-3] : [10e-6, 20e-6, 30e-6, 40e-6, 50e-6];
    const r = await runAnalysis('curves', { N, elements: els }, { src: 'vce', from: 0, to: pol * 10, steps: 80, param: 'ib', values: ibs.map(x => pol * x), out: 'vce' }); if (r.error) return r;
    return { fam: r.fam.map(f => ({ xs: f.xs.map(x => Math.abs(x)), ys: f.ys.map(y => Math.abs(y)), label: 'IB = ' + fmtSI(Math.abs(f.val), 'A') })), xl: '|VCE|', note: ar ? 'منحنيات الخرج: المنطقة الفعالة (أفقية) ومنطقة التشبع (قرب الصفر)' : 'Output curves: active (flat) and saturation (near 0)' };
  }
  const pol = D.p.pol, o = D.pins, jf = type === 'J5457';
  const pins = jf ? o.map(p => p === 'D' ? 1 : p === 'G' ? 2 : 0) : o.map(p => p === 'D' ? 1 : p === 'G' ? 2 : 0);
  const els = [{ id: 'vds', type: 'VS', n: [1, 0], p: { wave: { kind: 'dc', offs: 0 }, Rint: 1e-3, Ilim: Infinity } }, { id: 'vgs', type: 'VS', n: [2, 0], p: { wave: { kind: 'dc', offs: 0 }, Rint: 1e-3, Ilim: Infinity } }, ...D.net(c, pins, nn)];
  const vgs = jf ? [0, -0.4, -0.8, -1.2, -1.6] : D.p.K > 1 ? [3.5, 4, 4.5, 5, 6].map(v => pol * v) : [2.5, 3, 3.5, 4, 5].map(v => pol * v);
  const r = await runAnalysis('curves', { N, elements: els }, { src: 'vds', from: 0, to: pol * 10, steps: 80, param: 'vgs', values: vgs, out: 'vds' }); if (r.error) return r;
  return { fam: r.fam.map(f => ({ xs: f.xs.map(x => Math.abs(x)), ys: f.ys.map(y => Math.abs(y)), label: 'VGS = ' + f.val + ' V' })), xl: '|VDS|', note: ar ? 'منطقة الأومية (خطية) ثم منطقة التشبع' : 'Ohmic (linear) then saturation region' };
}
