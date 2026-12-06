// ===== Oscilloscope — Tektronix TDS 2002B-style 2-channel digital storage scope (simulated) =====
// Front panel as on the TDS2000 series: soft menus with five bezel buttons (CH1, CH2, MATH, MEASURE, CURSOR,
// ACQUIRE, DISPLAY, TRIGGER), VOLTS/DIV & POSITION per channel, SEC/DIV & horizontal position, trigger LEVEL,
// SET TO 50 %, FORCE TRIG, SINGLE SEQ, RUN/STOP, AUTOSET, DEFAULT SETUP. Waveforms come from the live simulation.
const VDIV1 = [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];          // 1X probe: 2 mV … 5 V/div
const TDIVS = [1e-6, 2.5e-6, 5e-6, 10e-6, 25e-6, 50e-6, 100e-6, 250e-6, 500e-6, 1e-3, 2.5e-3, 5e-3, 10e-3, 25e-3, 50e-3, 100e-3, 250e-3, 500e-3, 1];
const MEAS_TYPES = ['freq', 'period', 'mean', 'pp', 'cycrms', 'min', 'max', 'rise', 'fall', 'pwid', 'nwid', 'none'];
const MEAS_NAME = { freq: 'Freq', period: 'Period', mean: 'Mean', pp: 'Pk-Pk', cycrms: 'Cyc RMS', min: 'Min', max: 'Max', rise: 'Rise Time', fall: 'Fall Time', pwid: 'Pos Width', nwid: 'Neg Width', none: 'None' };
const SC_COL = ['#f5d10a', '#19c3e6', '#e2363c'];
const PERSIST = [0, 1, 2, 5, Infinity];
function scDefault() {
  const ch = () => ({ tip: null, clip: null, vdiv: 1, pos: 0, cpl: 'DC', on: true, probe: 10, inv: false });
  return { ch: [ch(), ch()], tdiv: 1e-3, hpos: 0, trig: { src: 0, level: 0, slope: 'r', mode: 'auto' }, run: true,
    math: { op: 'off', src: 0, zoom: 1 }, fmt: 'YT', disp: { dots: false, persist: 0 }, acq: { mode: 'sample', n: 16 },
    meas: [{ src: 0, type: 'freq' }, { src: 0, type: 'pp' }, { src: 0, type: 'cycrms' }, { src: 1, type: 'freq' }, { src: 1, type: 'pp' }],
    cur: { type: 'off', src: 0, a: -2, b: 2 } };
}
const SCR = { frame: null, fid: 0, status: 'Stop', menu: null, single: false, force: false, avg: [null, null], avgK: 0, layers: new WeakMap(), full: false };
const scVdivs = c => VDIV1.map(v => v * (c.probe === 10 ? 10 : 1));
function scCfg() { const sc = S.P.inst.SC; if (W) W.postMessage({ type: 'cfg', cfg: { tdiv: sc.tdiv, hpos: sc.hpos } }); }
function scChanged(resetAcq) { if (resetAcq) { SCR.avg = [null, null]; SCR.avgK = 0; SCR.layers = new WeakMap(); } scheduleSave(); scSync(); drawScope(true); }

// ---------- acquisition: pick a triggered window out of the latest simulated batch ----------
function scProc(x, c) {
  if (!x) return null; let y = Array.from(x);
  if (c.cpl === 'GND') return y.map(() => 0);
  if (c.cpl === 'AC') { const m = sigStats(y).mean; y = y.map(v => v - m); }
  return c.inv ? y.map(v => -v) : y;
}
function scAcquire() {
  const d = S.last, sc = S.P.inst.SC; if (!d || !d.ch) return null;
  const raw = [d.ch.CH0, d.ch.CH1], src = raw[sc.trig.src]; if (!raw[0] && !raw[1]) return null;
  const len = (raw[0] || raw[1]).length, n = Math.min(len, Math.round(10 * sc.tdiv / d.dt)), off = Math.round(sc.hpos / d.dt), half = Math.floor(n / 2);
  let i0 = null, trig = false;           // the window starts (5 div − M Pos) before the trigger point
  if (src && !SCR.force) {
    const x = scProc(src, { ...sc.ch[sc.trig.src], inv: false }), lv = sc.trig.level, up = sc.trig.slope === 'r';
    for (let i = Math.min(len - 1, len - n + half - off); i >= Math.max(1, half - off); i--) {
      const a = x[i - 1], b = x[i];
      if (up ? (a < lv && b >= lv) : (a > lv && b <= lv)) { i0 = i - half + off; trig = true; break; }
    }
  }
  if (i0 == null) { if (sc.trig.mode === 'normal' && !SCR.force && !SCR.single) return { hold: true }; if (SCR.single && !SCR.force) return { hold: true }; i0 = len - n; }
  SCR.force = false; i0 = Math.max(0, Math.min(len - n, i0));
  const chs = raw.map((x, k) => x ? realScope(scProc(x.subarray(i0, i0 + n), sc.ch[k]), k, sc.ch[k]) : null), rec = raw.map((x, k) => x ? realScope(scProc(x, sc.ch[k]), k, sc.ch[k]) : null);
  return { chs, rec, dt: d.dt, trig, n };
}
function drawScope(repaintOnly) {
  const sc = S.P.inst.SC;
  if (!repaintOnly) {
    if (!S.running) { SCR.status = 'Stop'; SCR.frame = null; }
    else if (!sc.run) SCR.status = 'Stop';
    else {
      const a = scAcquire();
      if (a && a.hold) SCR.status = 'Ready';
      else if (a) {
        if (sc.acq.mode === 'avg' && a.trig) {
          const fresh = !SCR.avg[0] && !SCR.avg[1] || a.chs.some((x, k) => x && (!SCR.avg[k] || SCR.avg[k].length !== x.length));
          if (fresh) { SCR.avg = a.chs.map(x => x && x.slice()); SCR.avgK = 1; }
          else { SCR.avgK = Math.min(SCR.avgK + 1, sc.acq.n); const k = SCR.avgK; SCR.avg = SCR.avg.map((m, j) => m && a.chs[j] ? m.map((v, i) => v + (a.chs[j][i] - v) / k) : m); }
          a.chs = SCR.avg.map(x => x && x.slice());
        }
        SCR.frame = { ...a, tdiv: sc.tdiv }; SCR.fid++; SCR.status = a.trig ? "Trig'd" : 'Auto';
        if (SCR.single && a.trig) { SCR.single = false; sc.run = false; SCR.status = 'Stop'; scSync(); }
      }
    }
  }
  document.querySelectorAll('canvas.scopeCv').forEach(cv => scPaint(cv, cv.dataset.menu === '1'));
  scMeasPanel();
}

// ---------- automatic measurements (TDS2000-series set) ----------
function scMeasure(x, dt, type) {
  if (!x || x.length < 4 || type === 'none') return null;
  const st = sigStats(x), mid = (st.max + st.min) / 2, amp = st.max - st.min, hy = amp * 0.05;
  if (type === 'mean') return st.mean; if (type === 'pp') return amp; if (type === 'min') return st.min; if (type === 'max') return st.max;
  const ups = [], dns = []; let s = x[0] > mid;
  const at = (i, lv) => { let k = i; while (k > 1 && (x[k - 1] - lv) * (x[i] - lv) > 0) k--; const a = x[k - 1], b = x[k]; return k - 1 + (b !== a ? (lv - a) / (b - a) : 0); };   // sub-sample crossing
  if (amp > 1e-9) for (let i = 1; i < x.length; i++) { if (!s && x[i] > mid + hy) { s = true; ups.push(at(i, mid)); } else if (s && x[i] < mid - hy) { s = false; dns.push(at(i, mid)); } }
  const per = e => e.length > 1 ? (e[e.length - 1] - e[0]) * dt / (e.length - 1) : null;
  const T = ups.length > 1 && ups.length >= dns.length ? per(ups) : per(dns) || per(ups);   // falling edges when only one rising edge is on screen
  if (type === 'freq') return T ? 1 / T : null; if (type === 'period') return T;
  if (type === 'cycrms') { if (ups.length < 2) return st.rms; return sigStats(x.slice(Math.ceil(ups[0]), Math.ceil(ups[ups.length - 1]))).rms; }
  if (type === 'pwid' || type === 'nwid') { const a = type === 'pwid' ? ups : dns, b = type === 'pwid' ? dns : ups; for (const i of a) { const j = b.find(k => k > i); if (j != null) return (j - i) * dt; } return null; }
  const lo = st.min + 0.1 * amp, hi = st.min + 0.9 * amp, up = type === 'rise';
  for (let i = 1; i < x.length; i++) if (up ? (x[i - 1] <= lo && x[i] > lo) : (x[i - 1] >= hi && x[i] < hi)) {
    const t0 = i - 1 + (up ? (lo - x[i - 1]) / (x[i] - x[i - 1]) : (x[i - 1] - hi) / (x[i - 1] - x[i]));
    for (let j = i; j < x.length; j++) if (up ? x[j] >= hi : x[j] <= lo) { const lv = up ? hi : lo; return (j - 1 + (x[j] !== x[j - 1] ? (lv - x[j - 1]) / (x[j] - x[j - 1]) : 0) - t0) * dt; }
    return null; }
  return null;
}
const scUnit = t => ['freq'].includes(t) ? 'Hz' : ['period', 'rise', 'fall', 'pwid', 'nwid'].includes(t) ? 's' : 'V';
function scMeasText(m) {
  const f = SCR.frame, x = f && f.chs[m.src], v = x ? scMeasure(x, f.dt, m.type) : null;
  return m.type === 'none' ? '' : x == null ? '—' : v == null ? '?' : fmtSI(v, scUnit(m.type), 4);
}
function scPhase() {
  const f = SCR.frame; if (!f || !f.chs[0] || !f.chs[1]) return null;
  const fr = scMeasure(f.chs[0], f.dt, 'freq'); if (!fr) return null;
  const cross = x => { const st = sigStats(x), m = (st.max + st.min) / 2; for (let i = 1; i < x.length; i++) if (x[i - 1] < m && x[i] >= m) return i; return null; };
  const ia = cross(f.chs[0]), ib = cross(f.chs[1]); if (ia == null || ib == null) return null;
  let ph = ((ib - ia) * f.dt * fr * 360) % 360; if (ph > 180) ph -= 360; if (ph < -180) ph += 360; return ph;
}
function scMeasPanel() {
  const sc = S.P.inst.SC, ar = S.lang === 'ar', f = SCR.frame;
  const html = f ? sc.meas.filter(m => m.type !== 'none').map(m => `<span style="color:${SC_COL[m.src]}">CH${m.src + 1} ${MEAS_NAME[m.type]} <b>${scMeasText(m)}</b></span>`).join('') + (() => { const p = scPhase(); return p == null ? '' : `<span>${ar ? 'فرق الطور' : 'Phase'} CH1→CH2 <b>${p.toFixed(1)}°</b></span>`; })()
    : `<small>${ar ? 'لا توجد إشارة — وصّل طرف المجس ومشبك الأرضي ثم شغّل المحاكاة' : 'No signal — connect the probe tip and ground clip, then run'}</small>`;
  document.querySelectorAll('.scmeas').forEach(e => { e.innerHTML = html; });
}

// ---------- FFT (radix-2, Hanning window, dBV rms) ----------
function scFFT(x, dt) {                 // whole acquisition record, zero-padded ×4 for a smooth spectrum
  let N = 1; while (N < x.length && N < 8192) N <<= 1; const n = Math.min(x.length, N); N = Math.min(N * 4, 32768); const re = new Float64Array(N), im = new Float64Array(N); let ws = 0;
  for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); re[i] = x[i] * w; ws += w; }
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= N; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
      re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  const db = new Float64Array(N / 2 + 1); for (let k = 0; k <= N / 2; k++) { const m = Math.hypot(re[k], im[k]) * (k ? 2 : 1) / ws / (k ? Math.SQRT2 : 1); db[k] = 20 * Math.log10(Math.max(m, 1e-9)); }
  return { db, df: 1 / (N * dt) };
}

function scPeak(F) {                     // strongest non-DC bin, refined by a parabola through its neighbours
  let k = 3; for (let i = 3; i < F.db.length - 1; i++) if (F.db[i] > F.db[k]) k = i;
  const a = F.db[k - 1], b = F.db[k], c = F.db[k + 1], den = a - 2 * b + c, d = den ? 0.5 * (a - c) / den : 0;
  return { f: (k + d) * F.df, db: b - 0.25 * (a - c) * d };
}
// ---------- screen ----------
function scPaint(cv, withMenu) {
  const g = cv.getContext('2d'), W0 = cv.width, sc = S.P.inst.SC, ar = S.lang === 'ar';
  const MW = withMenu ? Math.round(W0 * 0.2) : 0, GW = W0 - MW, GH = Math.round(GW * 0.8), fs = Math.max(11, Math.round(W0 / 50)), top = fs + 10, H0 = GH + top + 2 * fs + 16;
  if (cv.height !== H0) cv.height = H0;
  const dx = GW / 10, dy = GH / 8, f = SCR.frame;
  g.fillStyle = '#000'; g.fillRect(0, 0, W0, H0);
  // graticule: dotted grid, centre axes with minor ticks
  g.save(); g.translate(0, top); g.strokeStyle = 'rgba(150,150,150,.45)'; g.setLineDash([1, 4]);
  for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(i * dx + .5, 0); g.lineTo(i * dx + .5, GH); g.stroke(); }
  for (let j = 1; j < 8; j++) { g.beginPath(); g.moveTo(0, j * dy + .5); g.lineTo(GW, j * dy + .5); g.stroke(); }
  g.setLineDash([]); g.strokeStyle = 'rgba(190,190,190,.8)'; g.strokeRect(.5, .5, GW - 1, GH - 1);
  for (let i = 0; i <= 50; i++) { const x = i * dx / 5; g.beginPath(); g.moveTo(x, GH / 2 - 3); g.lineTo(x, GH / 2 + 3); g.stroke(); }
  for (let j = 0; j <= 40; j++) { const y = j * dy / 5; g.beginPath(); g.moveTo(GW / 2 - 3, y); g.lineTo(GW / 2 + 3, y); g.stroke(); }
  // traces (optionally through a persistence layer)
  const fft = sc.math.op === 'fft', xy = sc.fmt === 'XY' && !fft;
  const traces = (q) => {
    q.lineWidth = Math.max(1.5, W0 / 450); q.lineJoin = 'round';
    const plot = (pts, col) => { q.strokeStyle = q.fillStyle = col; if (sc.disp.dots) { for (const [x, y] of pts) q.fillRect(x - 1, y - 1, 2, 2); return; } q.beginPath(); pts.forEach(([x, y], k) => k ? q.lineTo(x, y) : q.moveTo(x, y)); q.stroke(); };
    const yOf = (v, c) => GH / 2 - (v / c.vdiv + c.pos) * dy;
    if (!f) return;
    if (fft) { const x = f.rec[sc.math.src]; if (!x) return; const F = scFFT(x, f.dt), span = (F.db.length - 1) / sc.math.zoom, pts = [];
      for (let k = 0; k <= span; k++) pts.push([k / span * GW, (20 - F.db[k]) / 10 * dy]); plot(pts, SC_COL[2]); return; }
    if (xy) { const a = f.chs[0], b = f.chs[1]; if (!a || !b) return; const c0 = sc.ch[0], c1 = sc.ch[1];
      plot(a.map((v, k) => [GW / 2 + (v / c0.vdiv + c0.pos) * dx, yOf(b[k], c1)]), SC_COL[0]); return; }
    f.chs.forEach((x, i) => { const c = sc.ch[i]; if (!x || !c.on) return; plot(x.map((v, k) => [k / (x.length - 1) * GW, Math.max(-4, Math.min(GH + 4, yOf(v, c)))]), SC_COL[i]); });
    if (sc.math.op === 'add' || sc.math.op === 'sub') { const a = f.chs[0], b = f.chs[1]; if (a && b) { const c = { vdiv: sc.ch[0].vdiv, pos: 0 }, s = sc.math.op === 'add' ? 1 : -1;
      plot(a.map((v, k) => [k / (a.length - 1) * GW, Math.max(-4, Math.min(GH + 4, yOf(v + s * b[k], c)))]), SC_COL[2]); } }
  };
  g.beginPath(); g.rect(0, 0, GW, GH); g.clip();
  const per = PERSIST[sc.disp.persist];
  if (per) {
    let L = SCR.layers.get(cv); if (!L || L.c.width !== GW || L.c.height !== GH) { const c = document.createElement('canvas'); c.width = GW; c.height = GH; L = { c, t: performance.now(), fid: -1 }; SCR.layers.set(cv, L); }
    const lg = L.c.getContext('2d');
    if (L.fid !== SCR.fid) { const now = performance.now(), a = per === Infinity ? 0 : Math.min(1, (now - L.t) / 1000 / per); L.t = now; L.fid = SCR.fid;
      lg.globalCompositeOperation = 'destination-out'; lg.fillStyle = `rgba(0,0,0,${a})`; lg.fillRect(0, 0, GW, GH); lg.globalCompositeOperation = 'source-over'; traces(lg); }
    g.drawImage(L.c, 0, 0);
  } else traces(g);
  // cursors
  const cur = sc.cur;
  if (cur.type !== 'off' && !xy) { g.strokeStyle = '#ddd'; g.setLineDash([5, 4]); g.lineWidth = 1;
    [cur.a, cur.b].forEach(p => { g.beginPath(); if (cur.type === 'v') { const y = GH / 2 - p * dy; g.moveTo(0, y); g.lineTo(GW, y); } else { const x = GW / 2 + p * dx; g.moveTo(x, 0); g.lineTo(x, GH); } g.stroke(); }); g.setLineDash([]); }
  g.restore();
  // markers: channel ground levels, trigger level and trigger position
  g.font = `bold ${fs}px monospace`;
  if (!fft && !xy) sc.ch.forEach((c, i) => { if (!c.on) return; const y = top + GH / 2 - c.pos * dy; g.fillStyle = SC_COL[i]; g.fillText(`${i + 1}▸`, 2, Math.max(top + fs, Math.min(top + GH - 2, y + fs / 3))); });
  if (!fft && !xy) { const tc = sc.ch[sc.trig.src], y = top + GH / 2 - (sc.trig.level / tc.vdiv + tc.pos) * dy; g.fillStyle = SC_COL[sc.trig.src]; g.fillText('◀', GW - fs, Math.max(top + fs, Math.min(top + GH, y + fs / 3)));
    const tx = GW / 2 - sc.hpos / sc.tdiv * dx; if (tx >= 0 && tx <= GW) { g.fillStyle = '#ff9f1a'; g.fillText('▼', tx - fs / 3, top - 4); } }
  // readouts
  const stc = { "Trig'd": '#3ddc84', Auto: '#f5d10a', Ready: '#19c3e6', Stop: '#ff5252' }[SCR.status] || '#ccc';
  g.fillStyle = '#fff'; g.fillText('Tek', 6, fs + 4); g.fillStyle = stc; g.fillText(SCR.status === "Trig'd" ? "⏵ Trig'd" : SCR.status === 'Stop' ? '■ Stop' : SCR.status === 'Ready' ? 'R Ready' : '⏵ Auto', 6 + fs * 2.6, fs + 4);
  g.fillStyle = '#ddd'; g.textAlign = 'right'; g.fillText(`M Pos: ${fmtSI(sc.hpos, 's')}`, GW - 6, fs + 4); g.textAlign = 'left';
  const cplS = c => c.cpl === 'AC' ? '∿' : c.cpl === 'GND' ? '⏚' : '⎓', yb = top + GH + fs + 6;
  let x = 6; sc.ch.forEach((c, i) => { if (!c.on) return; g.fillStyle = SC_COL[i]; const s = `CH${i + 1} ${fmtSI(c.vdiv, 'V')}${cplS(c)}${c.inv ? ' ↕' : ''}`; g.fillText(s, x, yb); x += g.measureText(s).width + 16; });
  g.fillStyle = '#ddd';
  if (fft) { const xs = f && f.rec[sc.math.src], F = xs ? scFFT(xs, f.dt) : null, P = F && scPeak(F);
    g.fillStyle = SC_COL[2]; g.fillText(`FFT CH${sc.math.src + 1}  10 dB/div  ${F ? fmtSI((F.db.length - 1) * F.df / sc.math.zoom / 10, 'Hz') + '/div' : ''}`, x, yb);
    if (P) g.fillText(`peak ${fmtSI(P.f, 'Hz', 4)}  ${P.db.toFixed(2)} dBV`, 6, yb + fs + 4); }
  else { g.fillText(`M ${fmtSI(sc.tdiv, 's')}`, x, yb); x += g.measureText(`M ${fmtSI(sc.tdiv, 's')}`).width + 16;
    g.fillStyle = SC_COL[sc.trig.src]; g.fillText(`CH${sc.trig.src + 1} ${sc.trig.slope === 'r' ? '↗' : '↘'} ${fmtSI(sc.trig.level, 'V')}`, x, yb);
    const tf = f && f.chs[sc.trig.src] ? scMeasure(f.chs[sc.trig.src], f.dt, 'freq') : null;
    g.fillStyle = '#ddd'; g.fillText(`CH${sc.trig.src + 1} f = ${tf ? fmtSI(tf, 'Hz', 4) : '< 10 Hz'}`, 6, yb + fs + 4);
    if (sc.math.op === 'add' || sc.math.op === 'sub') { g.fillStyle = SC_COL[2]; g.fillText(`MATH CH1${sc.math.op === 'add' ? '+' : '−'}CH2 ${fmtSI(sc.ch[0].vdiv, 'V')}`, GW / 2, yb + fs + 4); }
    if (xy) { g.fillStyle = '#ddd'; g.fillText('XY: CH1 → X, CH2 → Y', GW / 2, yb + fs + 4); } }
  const cr = scCursorRead(); if (cr && !withMenu) { g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(GW - 170, top + 4, 166, fs * 3.6); g.fillStyle = '#eee'; cr.forEach((l, k) => g.fillText(l, GW - 164, top + 6 + fs * (k + 1))); }
  // soft-menu column
  if (withMenu) {
    const M = scMenu(), bh = H0 / 6; g.fillStyle = '#10131a'; g.fillRect(GW, 0, MW, H0);
    g.fillStyle = '#1f4f8f'; g.fillRect(GW + 3, 3, MW - 6, bh - 6); g.fillStyle = '#fff'; g.font = `bold ${fs}px sans-serif`; g.textAlign = 'center'; g.fillText(M ? M.title : 'TDS 2002B', GW + MW / 2, bh / 2 + fs / 3);
    if (M) M.items.forEach((it, k) => { if (!it) return; const y = bh * (k + 1); g.fillStyle = '#2a2f3a'; g.fillRect(GW + 3, y + 3, MW - 6, bh - 6); g.fillStyle = '#9fb3c8'; g.font = `${fs - 1}px sans-serif`; g.fillText(it.t, GW + MW / 2, y + bh * 0.4);
      g.fillStyle = '#fff'; g.font = `bold ${fs}px sans-serif`; g.fillText(typeof it.v === 'function' ? it.v() : it.v || '', GW + MW / 2, y + bh * 0.72); });
    else { g.fillStyle = '#9fb3c8'; g.font = `${fs - 1}px sans-serif`; (ar ? ['اختر قائمة', 'من الأزرار', 'CH1 / CH2 / MATH', 'MEASURE / CURSOR', 'ACQUIRE / DISPLAY / TRIG'] : ['Press a menu', 'button', 'CH1 / CH2 / MATH', 'MEASURE / CURSOR', 'ACQUIRE / DISPLAY / TRIG']).forEach((s, k) => g.fillText(s, GW + MW / 2, bh * (k + 1) + bh / 2)); }
    g.textAlign = 'left';
  }
}
function scCursorRead() {
  const sc = S.P.inst.SC, c = sc.cur; if (c.type === 'off' || sc.fmt === 'XY' || sc.math.op === 'fft') return null;
  if (c.type === 'v') { const ch = sc.ch[c.src], va = (c.a - ch.pos) * ch.vdiv, vb = (c.b - ch.pos) * ch.vdiv; return [`ΔV ${fmtSI(vb - va, 'V', 4)}`, `C1 ${fmtSI(va, 'V', 4)}`, `C2 ${fmtSI(vb, 'V', 4)}`]; }
  const ta = c.a * sc.tdiv + sc.hpos, tb = c.b * sc.tdiv + sc.hpos, d = tb - ta; return [`Δt ${fmtSI(d, 's', 4)}`, `1/Δt ${d ? fmtSI(1 / Math.abs(d), 'Hz', 4) : '—'}`, `C1 ${fmtSI(ta, 's', 4)}  C2 ${fmtSI(tb, 's', 4)}`];
}

// ---------- soft menus (five bezel buttons) ----------
const cyc = (arr, v) => arr[(arr.indexOf(v) + 1) % arr.length];
function scMenu() {
  const sc = S.P.inst.SC, m = SCR.menu, ar = S.lang === 'ar'; if (!m) return null;
  const onoff = v => v ? 'On' : 'Off';
  if (m === 'ch0' || m === 'ch1') { const i = +m[2], c = sc.ch[i]; return { title: `CH${i + 1}`, items: [
    { t: 'Coupling', v: c.cpl, a: () => { c.cpl = cyc(['DC', 'AC', 'GND'], c.cpl); } },
    { t: 'Probe', v: c.probe === 10 ? '10X' : '1X', a: () => { const k = scVdivs(c).indexOf(c.vdiv); c.probe = c.probe === 10 ? 1 : 10; c.vdiv = scVdivs(c)[Math.max(0, k)]; sendNet(); } },
    { t: 'Invert', v: onoff(c.inv), a: () => { c.inv = !c.inv; } },
    { t: ar ? 'العرض' : 'Display', v: onoff(c.on), a: () => { c.on = !c.on; } }, null] }; }
  if (m === 'math') return { title: 'MATH', items: [
    { t: 'Operation', v: { off: 'Off', add: 'CH1+CH2', sub: 'CH1−CH2', fft: 'FFT' }[sc.math.op], a: () => { sc.math.op = cyc(['off', 'add', 'sub', 'fft'], sc.math.op); } },
    sc.math.op === 'fft' ? { t: 'Source', v: `CH${sc.math.src + 1}`, a: () => { sc.math.src = 1 - sc.math.src; } } : null,
    sc.math.op === 'fft' ? { t: 'Window', v: 'Hanning' } : null,
    sc.math.op === 'fft' ? { t: 'FFT Zoom', v: `X${sc.math.zoom}`, a: () => { sc.math.zoom = cyc([1, 2, 5, 10, 20, 50], sc.math.zoom); } } : null, null] };
  if (m === 'meas') return { title: 'MEASURE', items: sc.meas.map((q, k) => ({ t: `CH${q.src + 1} ${MEAS_NAME[q.type]}`, v: () => scMeasText(q), a: () => { SCR.menu = 'meas' + k; } })) };
  if (/^meas\d$/.test(m)) { const q = sc.meas[+m[4]]; return { title: `MEASURE ${+m[4] + 1}`, items: [
    { t: 'Source', v: `CH${q.src + 1}`, a: () => { q.src = 1 - q.src; } }, { t: 'Type', v: MEAS_NAME[q.type], a: () => { q.type = cyc(MEAS_TYPES, q.type); } },
    { t: ar ? 'القيمة' : 'Value', v: () => scMeasText(q) }, null, { t: '', v: 'Back', a: () => { SCR.menu = 'meas'; } }] }; }
  if (m === 'cur') { const r = scCursorRead() || ['', '', '']; return { title: 'CURSOR', items: [
    { t: 'Type', v: { off: 'Off', v: 'Amplitude', t: 'Time' }[sc.cur.type], a: () => { sc.cur.type = cyc(['off', 'v', 't'], sc.cur.type); } },
    { t: 'Source', v: `CH${sc.cur.src + 1}`, a: () => { sc.cur.src = 1 - sc.cur.src; } },
    { t: 'Delta', v: r[0] }, { t: 'Cursor 1', v: r[1] }, { t: 'Cursor 2', v: r[2] }] }; }
  if (m === 'acq') return { title: 'ACQUIRE', items: [
    { t: 'Mode', v: sc.acq.mode === 'avg' ? 'Average' : 'Sample', a: () => { sc.acq.mode = sc.acq.mode === 'avg' ? 'sample' : 'avg'; } },
    sc.acq.mode === 'avg' ? { t: 'Averages', v: String(sc.acq.n), a: () => { sc.acq.n = cyc([4, 16, 64, 128], sc.acq.n); } } : null, null, null, null] };
  if (m === 'disp') return { title: 'DISPLAY', items: [
    { t: 'Type', v: sc.disp.dots ? 'Dots' : 'Vectors', a: () => { sc.disp.dots = !sc.disp.dots; } },
    { t: 'Persist', v: ['Off', '1 s', '2 s', '5 s', 'Infinite'][sc.disp.persist], a: () => { sc.disp.persist = (sc.disp.persist + 1) % PERSIST.length; } },
    { t: 'Format', v: sc.fmt, a: () => { sc.fmt = sc.fmt === 'YT' ? 'XY' : 'YT'; } }, null, null] };
  if (m === 'trig') return { title: 'TRIGGER', items: [
    { t: 'Type', v: 'Edge' }, { t: 'Source', v: `CH${sc.trig.src + 1}`, a: () => { sc.trig.src = 1 - sc.trig.src; } },
    { t: 'Slope', v: sc.trig.slope === 'r' ? 'Rising' : 'Falling', a: () => { sc.trig.slope = sc.trig.slope === 'r' ? 'f' : 'r'; } },
    { t: 'Mode', v: sc.trig.mode === 'auto' ? 'Auto' : 'Normal', a: () => { sc.trig.mode = sc.trig.mode === 'auto' ? 'normal' : 'auto'; } }, null] };
  return null;
}
function scOpenMenu(m) { SCR.menu = SCR.menu === m ? null : m; scSync(); drawScope(true); }
function scBezel(k) { const M = scMenu(); const it = M && M.items[k]; if (!it || !it.a) return; it.a(); scChanged(true); }

// ---------- knobs and buttons ----------
function scKnob(k, steps) {
  const sc = S.P.inst.SC, curOn = SCR.menu === 'cur' && sc.cur.type !== 'off';
  const stepIn = (arr, v, d) => arr[Math.min(Math.max(arr.indexOf(v) + d, 0), arr.length - 1)];
  if (k === 'vdiv0' || k === 'vdiv1') { const c = sc.ch[+k[4]], arr = scVdivs(c); c.vdiv = stepIn(arr, arr.includes(c.vdiv) ? c.vdiv : arr[8], -steps); }
  else if (k === 'pos0' || k === 'pos1') { if (curOn) { const key = k === 'pos0' ? 'a' : 'b', lim = sc.cur.type === 'v' ? 4 : 5; sc.cur[key] = Math.max(-lim, Math.min(lim, +(sc.cur[key] + steps * 0.04).toFixed(3))); }
    else { const c = sc.ch[+k[3]]; c.pos = Math.max(-5, Math.min(5, +(c.pos + steps * 0.04).toFixed(2))); } }
  else if (k === 'tdiv') { sc.tdiv = stepIn(TDIVS, sc.tdiv, -steps); scCfg(); }
  else if (k === 'hpos') { sc.hpos = +(sc.hpos + steps * 0.1 * sc.tdiv).toPrecision(6); if (Math.abs(sc.hpos) < sc.tdiv * 1e-3) sc.hpos = 0; sc.hpos = Math.max(-5 * sc.tdiv, Math.min(5 * sc.tdiv, sc.hpos)); scCfg(); }
  else if (k === 'level') { const c = sc.ch[sc.trig.src]; sc.trig.level = +(sc.trig.level + steps * c.vdiv * 0.04).toPrecision(4); }
  scChanged(k === 'tdiv' || k === 'hpos' || k === 'vdiv0' || k === 'vdiv1');
}
function scButton(b) {
  const sc = S.P.inst.SC;
  if (b === 'run') { sc.run = !sc.run; SCR.single = false; }
  else if (b === 'single') { SCR.single = true; sc.run = true; SCR.avg = [null, null]; }
  else if (b === 'force') SCR.force = true;
  else if (b === 'half') { const f = SCR.frame, x = f && f.chs[sc.trig.src]; if (x) { const st = sigStats(x); sc.trig.level = +((st.max + st.min) / 2).toPrecision(4); } }
  else if (b === 'hzero') { sc.hpos = 0; scCfg(); }
  else if (b === 'default') { const keep = sc.ch.map(c => ({ tip: c.tip, clip: c.clip })); Object.assign(sc, scDefault()); sc.ch.forEach((c, i) => Object.assign(c, keep[i])); SCR.menu = null; scCfg(); sendNet(); }
  else if (b === 'autoset') return autoset();
  scChanged(true);
}
function autoset() {
  const d = S.last, sc = S.P.inst.SC; if (!d || !d.ch) { toast(S.lang === 'ar' ? 'شغّل المحاكاة أولًا ثم اضغط AUTOSET' : 'Run the simulation first, then AUTOSET'); return; }
  let fmax = 0;
  [d.ch.CH0, d.ch.CH1].forEach((x, i) => { if (!x) return; const a = Array.from(x), st = sigStats(a), c = sc.ch[i], f = scMeasure(a, d.dt, 'freq') || 0;
    const need = Math.max(st.max - st.min, Math.abs(st.mean) * 2, 1e-3) / 6; c.vdiv = scVdivs(c).find(v => v >= need) || scVdivs(c).at(-1); c.pos = 0; c.cpl = 'DC'; c.on = true;
    if (f > fmax) fmax = f; if (i === sc.trig.src) sc.trig.level = +((st.max + st.min) / 2).toPrecision(4); });
  if (fmax) sc.tdiv = TDIVS.find(v => v >= 2.5 / fmax / 10) || 1;
  sc.hpos = 0; sc.trig.mode = 'auto'; sc.fmt = 'YT'; if (sc.math.op === 'fft') sc.math.op = 'off'; scCfg(); scChanged(true);
}
// knob widget: drag (up/right = clockwise), mouse wheel, or tap the left/right half for one step
function knobHTML(k, label, big) {
  return `<div class="kn${big ? ' big' : ''}" data-k="${k}" onpointerdown="knobDown(event)" onwheel="knobWheel(event)"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill="url(#gKnob)" stroke="#1b1f24" stroke-width="2"/>${Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12; return `<path d="M${30 + 22 * Math.cos(a)} ${30 + 22 * Math.sin(a)}L${30 + 26 * Math.cos(a)} ${30 + 26 * Math.sin(a)}" stroke="rgba(0,0,0,.35)" stroke-width="2"/>`; }).join('')}<g class="kr"><path d="M30 8v12" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></g></svg><span>${label}</span></div>`;
}
let KN = null;
function knobDown(e) {
  const el = e.currentTarget; el.setPointerCapture(e.pointerId); e.preventDefault();
  KN = { el, k: el.dataset.k, x: e.clientX, y: e.clientY, acc: 0, moved: false, rect: el.getBoundingClientRect() };
  el.onpointermove = ev => { const d = (ev.clientX - KN.x) - (ev.clientY - KN.y); KN.x = ev.clientX; KN.y = ev.clientY; KN.acc += d; if (Math.abs(KN.acc) > 3) KN.moved = true; while (Math.abs(KN.acc) >= 12) { const s = Math.sign(KN.acc); KN.acc -= s * 12; knobTurn(KN.el, s); } };
  el.onpointerup = ev => { el.onpointermove = el.onpointerup = null; if (!KN.moved) knobTurn(el, ev.clientX < KN.rect.left + KN.rect.width / 2 ? -1 : 1); KN = null; };
}
function knobWheel(e) { e.preventDefault(); knobTurn(e.currentTarget, e.deltaY < 0 ? 1 : -1); }
function knobTurn(el, s) { const r = el.querySelector('.kr'), a = (+(el.dataset.a || 0) + s * 15) % 360; el.dataset.a = a; r.setAttribute('transform', `rotate(${a} 30 30)`); scKnob(el.dataset.k, s); }

// ---------- compact card (instrument panel) and the full-size instrument ----------
function scopeCard() {
  const sc = S.P.inst.SC, ar = S.lang === 'ar';
  const chUI = (c, i) => `<div class="sch c${i}"><b>CH${i + 1}</b>
    <button onclick="scKnob('vdiv${i}',1)">−</button><span class="val" data-sc="vdiv${i}"></span><button onclick="scKnob('vdiv${i}',-1)">+</button>
    <select onchange="S.P.inst.SC.ch[${i}].cpl=this.value;scChanged(true)">${['DC', 'AC', 'GND'].map(x => `<option ${c.cpl === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <button onclick="scKnob('pos${i}',-5)">▼</button><button onclick="scKnob('pos${i}',5)">▲</button>
    <div class="row"><button onclick="scProbe(${i},'tip')">${t('tip')}${c.tip ? ' ✓' : ''}</button><button onclick="scProbe(${i},'clip')">⏚ ${t('clip')}${c.clip ? ' ✓' : ''}</button><button onclick="mutate(P=>{P.inst.SC.ch[${i}].tip=null;P.inst.SC.ch[${i}].clip=null});renderInst()">✕</button></div></div>`;
  return `<div class="scope"><div class="mtitle"><span><b>Tektronix</b> TDS 2002B · ${ar ? 'محاكاة' : 'simulated'}</span><button class="scfull" onclick="scOpenFull()">⤢ ${ar ? 'الجهاز كاملًا' : 'Full instrument'}</button></div>
    <div class="screen"><canvas id="scopeCv" class="scopeCv" width="560" height="512"></canvas><div id="scMeas" class="scmeas"></div></div>
    <div class="scrow"><span class="lbl">SEC/DIV</span><button onclick="scKnob('tdiv',1)">−</button><span class="val" data-sc="tdiv"></span><button onclick="scKnob('tdiv',-1)">+</button>
    <select onchange="S.P.inst.SC.trig.src=+this.value;scChanged()"><option value="0" ${sc.trig.src ? '' : 'selected'}>TRIG CH1</option><option value="1" ${sc.trig.src ? 'selected' : ''}>TRIG CH2</option></select>
    <button onclick="scKnob('level',-5)">LEVEL ▼</button><button onclick="scKnob('level',5)">LEVEL ▲</button><button onclick="scButton('half')">50%</button></div>
    <div class="scrow"><button data-scb="run" onclick="scButton('run')">RUN/STOP</button><button onclick="scButton('single')">SINGLE</button><button onclick="scButton('autoset')">AUTOSET</button><button onclick="saveScope()">${ic('image')}${t('save')}</button><button onclick="scopeCSV()">${t('csv')}</button></div>
    ${sc.ch.map(chUI).join('')}</div>`;
}
function scProbe(i, which) { scCloseFull(true); startProbe('SC', `${i}:${which}`); }
function scOpenFull() {
  const ar = S.lang === 'ar'; SCR.full = true; SCR.reopen = false;
  let o = $('#scopeFull'); if (!o) { o = document.createElement('div'); o.id = 'scopeFull'; document.body.appendChild(o); }
  const B = (b, label, cls = '') => `<button class="tb ${cls}" data-scb="${b}" onclick="scButton('${b}')">${label}</button>`, Mn = (m, label) => `<button class="tb" data-scm="${m}" onclick="scOpenMenu('${m}')">${label}</button>`;
  const bnc = i => `<div class="bnc" onclick="scProbe(${i},'tip')" title="${ar ? 'اضغط لتوصيل طرف المجس على البورد' : 'Tap to place the probe tip on the board'}"><i style="border-color:${SC_COL[i]}"></i><span>CH ${i + 1}</span><small data-sc="probe${i}"></small></div>`;
  o.innerHTML = `<div class="tds"><div class="tdsHead"><span><b>Tektronix</b> TDS 2002B</span><span class="tdsSpec">60 MHz · 1 GS/s · 2 CH · ${ar ? 'جهاز محاكى' : 'simulated'}</span><button class="tdsX" onclick="scCloseFull()">✕</button></div>
    <div class="tdsBody"><div class="tdsScreen"><canvas class="scopeCv" data-menu="1" width="${innerWidth < 700 ? 600 : 1000}" height="600" onpointerdown="scCurDown(event)"></canvas>
      <div class="bezel">${[0, 1, 2, 3, 4].map(k => `<button onclick="scBezel(${k})" aria-label="menu ${k + 1}"></button>`).join('')}</div></div>
    <div class="tdsPanel">
      <div class="tdsRow"><button class="tb" onclick="saveScope()">${ar ? 'حفظ صورة' : 'SAVE IMAGE'}</button><button class="tb" onclick="scopeCSV()">CSV</button>${Mn('meas', 'MEASURE')}${Mn('acq', 'ACQUIRE')}${B('default', 'DEFAULT SETUP')}</div>
      <div class="tdsRow">${Mn('cur', 'CURSOR')}${Mn('disp', 'DISPLAY')}${B('autoset', 'AUTOSET', 'hl')}${B('single', 'SINGLE SEQ')}${B('run', 'RUN/STOP', 'run')}</div>
      <div class="tdsSec"><h5>VERTICAL</h5><div class="tdsV">
        <div class="tdsCh">${knobHTML('pos0', 'POSITION')}${Mn('ch0', 'CH 1 MENU').replace('class="tb"', 'class="tb c0"')}${knobHTML('vdiv0', 'VOLTS/DIV', 1)}<b class="val" data-sc="vdiv0"></b></div>
        <div class="tdsCh mid">${Mn('math', 'MATH MENU')}</div>
        <div class="tdsCh">${knobHTML('pos1', 'POSITION')}${Mn('ch1', 'CH 2 MENU').replace('class="tb"', 'class="tb c1"')}${knobHTML('vdiv1', 'VOLTS/DIV', 1)}<b class="val" data-sc="vdiv1"></b></div></div></div>
      <div class="tdsSec"><h5>HORIZONTAL</h5><div class="tdsCh">${knobHTML('hpos', 'POSITION')}${B('hzero', 'SET TO ZERO')}${knobHTML('tdiv', 'SEC/DIV', 1)}<b class="val" data-sc="tdiv"></b></div></div>
      <div class="tdsSec"><h5>TRIGGER</h5><div class="tdsCh">${knobHTML('level', 'LEVEL')}${Mn('trig', 'TRIG MENU')}${B('half', 'SET TO 50%')}${B('force', 'FORCE TRIG')}<b class="val" data-sc="level"></b></div></div>
      <div class="tdsBnc">${bnc(0)}${bnc(1)}</div>
      <div class="scmeas"></div>
      <p class="hint">${ar ? 'الأقراص: اسحب للأعلى/اليمين للزيادة، أو استخدم عجلة الفأرة، أو انقر على نصف القرص الأيسر/الأيمن لخطوة واحدة. في قائمة CURSOR تحرّك مقابض POSITION المؤشرين، ويمكن سحبهما على الشاشة.' : 'Knobs: drag up/right to increase, use the mouse wheel, or tap the left/right half for one step. In the CURSOR menu the POSITION knobs move the cursors; you can also drag them on the screen.'}</p>
    </div></div></div>`;
  o.classList.add('show'); scSync(); drawScope(true);
}
function scCloseFull(keep) { const o = $('#scopeFull'); if (o) o.classList.remove('show'); SCR.full = false; SCR.reopen = !!keep; }
function scCurDown(e) {                 // drag a cursor directly on the screen
  const sc = S.P.inst.SC, c = sc.cur; if (c.type === 'off') return;
  const cv = e.currentTarget, r = cv.getBoundingClientRect(), k = cv.width / r.width, GW = cv.width - Math.round(cv.width * 0.2), GH = Math.round(GW * 0.8), top = Math.max(11, Math.round(cv.width / 50)) + 10;
  const pos = ev => { const x = (ev.clientX - r.left) * k, y = (ev.clientY - r.top) * k - top; return c.type === 'v' ? (GH / 2 - y) / (GH / 8) : (x - GW / 2) / (GW / 10); };
  const p0 = pos(e), key = Math.abs(p0 - c.a) <= Math.abs(p0 - c.b) ? 'a' : 'b'; cv.setPointerCapture(e.pointerId);
  cv.onpointermove = ev => { const lim = c.type === 'v' ? 4 : 5; c[key] = Math.max(-lim, Math.min(lim, +pos(ev).toFixed(3))); drawScope(true); };
  cv.onpointerup = () => { cv.onpointermove = cv.onpointerup = null; scheduleSave(); };
}
function scSync() {                     // refresh every live label without re-rendering (keeps knob drags intact)
  const sc = S.P.inst.SC, set = (k, s) => document.querySelectorAll(`[data-sc="${k}"]`).forEach(e => { e.textContent = s; });
  sc.ch.forEach((c, i) => { set('vdiv' + i, `${fmtSI(c.vdiv, 'V')}/div`); set('probe' + i, `${c.probe}X · ${c.tip && c.clip ? '✓' : '—'}`); });
  set('tdiv', `${fmtSI(sc.tdiv, 's')}/div`); set('level', `${fmtSI(sc.trig.level, 'V')}`);
  document.querySelectorAll('[data-scb="run"]').forEach(e => e.classList.toggle('on', sc.run));
  document.querySelectorAll('[data-scm]').forEach(e => e.classList.toggle('on', SCR.menu === e.dataset.scm || (e.dataset.scm === 'meas' && /^meas\d$/.test(SCR.menu || ''))));
}
function saveScope() { const cv = (SCR.full && $('#scopeFull canvas')) || $('#scopeCv'); if (!cv) return; if (CAP.dl) cv.toBlob(b => saveFile('scope.png', b)); else modal(t('save'), `<img src="${cv.toDataURL('image/png')}" style="width:100%"><p class="hint">${S.lang === 'ar' ? 'اضغط مطولًا أو بالزر الأيمن على الصورة لحفظها.' : 'Long-press or right-click the image to save it.'}</p>`); }
function scopeCSV() {
  const f = SCR.frame, sc = S.P.inst.SC; if (!f) { toast(S.lang === 'ar' ? 'لا توجد موجة لحفظها' : 'No waveform to save'); return; }
  const n = f.n, t0 = -5 * sc.tdiv + sc.hpos; let s = 't_s,CH1_V,CH2_V\n';
  for (let i = 0; i < n; i++) s += `${(t0 + i * f.dt).toExponential(6)},${f.chs[0] ? f.chs[0][i] : ''},${f.chs[1] ? f.chs[1][i] : ''}\n`;
  saveFile('scope.csv', s, 'CSV');
}
