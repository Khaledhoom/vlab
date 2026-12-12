// ===== Simulation worker: live transient loop (paced to real time where possible) + on-demand analyses =====
let sim = null, net = null, running = false, cfg = { tdiv: 1e-3, hpos: 0 }, timer = null;
onmessage = e => {
  const m = e.data;
  if (m.type === 'net') {
    net = m.net; const carry = sim && running ? sim.carry() : null; sim = new Sim(net, carry);
    if (net.logic && running) for (let k = 0; k < 5; k++) sim.step(1e-4);   // a key level is simulated before the next change can replace it
  }
  else if (m.type === 'cfg') cfg = { ...cfg, ...m.cfg };
  else if (m.type === 'run') { running = m.run; clearTimeout(timer); if (running) { if (net) sim = new Sim(net); loop(); } }
  else if (m.type === 'analysis') { let res; try { res = analysis(m); } catch (err) { res = { error: String(err && err.message || err) }; } postMessage({ analysis: m.id, ...res }); }
};
function timing() {
  const Wd = 10 * cfg.tdiv;                       // one screen; the batch holds two screens plus the horizontal offset
  let D = Math.max(2 * Wd + 2 * Math.abs(cfg.hpos || 0), net.fmin ? 3 / net.fmin : 0.02);
  let dt = Wd / 1000; if (net.fmax) dt = Math.min(dt, 1 / (net.fmax * 100));
  if (net.logic) dt = Math.min(Math.max(dt, 2e-4), 1 / (net.logic * 40), net.fmax ? 1 / (net.fmax * 40) : Infinity);   // logic trainer: coarse steps, but 40 per clock period and per period of the generator
  if (D / dt > 40000) { if (net.logic) D = 40000 * dt; else dt = D / 40000; }   // logic keeps its step and shows a shorter window
  return { D, dt, n: Math.max(10, Math.round(D / dt)) };
}
function sample(o, s, byId) {
  const v = s.v;
  if (o.k === 'V') return v[o.a] - v[o.b];
  if (o.k === 'I') return byId[o.el] ? s.cur(byId[o.el]) : 0;
  if (o.k === 'P') return (v[o.a] - v[o.b]) * (byId[o.el] ? s.cur(byId[o.el]) : 0);
  return 0;
}
function loop() {
  if (!running || !sim) return;
  const t0 = Date.now(), { D, dt, n } = timing();
  const obs = net.observe, byId = sim.byId;
  const bufs = obs.map(() => new Float32Array(n));
  const tracked = sim.el.filter(e => e.type !== 'POT'), acc = tracked.map(() => ({ sv: 0, sv2: 0, si: 0, si2: 0, sp: 0, vmin: Infinity, vmax: -Infinity, imax: 0, sib: 0, svce: 0, svbe: 0 }));
  let fails = 0, done = 0;
  for (let k = 0; k < n; k++) {
    const r = sim.step(dt); if (!r.ok) { fails++; if (fails > 20) break; continue; }
    done++;
    const v = sim.v;
    for (let j = 0; j < obs.length; j++) bufs[j][k] = sample(obs[j], sim, byId);
    for (let j = 0; j < tracked.length; j++) {
      const e = tracked[j], a = acc[j], vv = e.type === 'Q' ? v[e.n[0]] - v[e.n[2]] : e.type === 'M' || e.type === 'J' ? v[e.n[0]] - v[e.n[2]] : v[e.n[0]] - v[e.n[1]], i = sim.cur(e);
      a.sv += vv; a.sv2 += vv * vv; a.si += i; a.si2 += i * i; a.sp += vv * i; if (vv < a.vmin) a.vmin = vv; if (vv > a.vmax) a.vmax = vv; if (Math.abs(i) > a.imax) a.imax = Math.abs(i);
      if (e.type === 'Q') { a.sib += sim.qbase(e); a.svce += vv; a.svbe += v[e.n[1]] - v[e.n[2]]; }
    }
  }
  if (fails > 20 && done < n / 2) { postMessage({ err: 'noconv' }); running = false; return; }
  const N = Math.max(done, 1), el = {};
  tracked.forEach((e, j) => {
    const a = acc[j], st = { Vmean: a.sv / N, Vrms: Math.sqrt(a.sv2 / N), Imean: a.si / N, Irms: Math.sqrt(a.si2 / N), Ipk: a.imax, P: Math.abs(a.sp / N), Vmin: a.vmin, Vmax: a.vmax };
    if (e.type === 'Q') { st.Ib = a.sib / N; st.Vce = a.svce / N; st.Vbe = a.svbe / N; }
    if (e.type === 'DEV') { const s = e.s; if (s.w != null && e.p.dev === 'motor') st.rpm = s.w * 60 / (2 * Math.PI); if (s.th != null) st.th = s.th; if (s.on != null) st.on = s.on; if (s.q != null) st.q = s.q; if (s.out) st.out = s.out.map(Boolean); }
    el[e.id] = st;
  });
  const ob = {}, ch = {}, tr = [];
  obs.forEach((o, j) => { const st = sigStats(bufs[j]); st.freq = sigFreq(bufs[j], dt); if (o.f) { const li = lockin(bufs[j], dt, o.f); if (li) { st.inph = li[0]; st.quad = li[1]; } } ob[o.key] = st; if (o.full) { ch[o.key] = bufs[j]; tr.push(bufs[j].buffer); } });
  postMessage({ t: sim.t, dt, el, obs: ob, ch }, tr);
  timer = setTimeout(loop, Math.max(15, D * 1000 - (Date.now() - t0)));
}
// ----- analyses run on their own simulator instance -----
function analysis(m) {
  const s = new Sim(m.net), p = m.params || {};
  if (m.kind === 'op') {
    const x = s.op(); if (!x) return { error: 'noconv' };
    const cur = {}; s.el.forEach(e => { cur[e.id] = s.cur(e); });
    return { v: Array.from(x), cur };
  }
  if (m.kind === 'dc') {
    const xs = [], ys = p.outs.map(() => []);
    for (let k = 0; k <= p.steps; k++) {
      const val = p.from + (p.to - p.from) * k / p.steps; s.override[p.src] = val;
      const x = s.op(); if (!x) { continue; }
      s.v = x; xs.push(val); p.outs.forEach((o, j) => ys[j].push(o.k === 'V' ? x[o.a] - x[o.b] : s.cur(s.byId[o.el])));
    }
    return { xs, ys };
  }
  if (m.kind === 'ac') {
    const fs = []; const dec = Math.log10(p.f2 / p.f1), n = Math.max(2, Math.round(dec * p.ppd));
    for (let k = 0; k <= n; k++) fs.push(p.f1 * Math.pow(10, dec * k / n));
    const r = s.ac(p.src, fs, p.outs); if (!r) return { error: 'noconv' };
    return { fs, H: r };
  }
  if (m.kind === 'tran') {
    const n = Math.round(p.T / p.dt), xs = [], ys = p.outs.map(() => []), every = Math.max(1, Math.floor(n / 2000));
    for (let k = 0; k < n; k++) { const r = s.step(p.dt); if (!r.ok) return { error: r.err }; if (k % every === 0) { xs.push(s.t); p.outs.forEach((o, j) => ys[j].push(sample(o, s, s.byId))); } }
    return { xs, ys };
  }
  if (m.kind === 'curves') {     // family of DC sweeps: p.param = id of a stepped source, p.values list
    const fam = [];
    for (const val of p.values) {
      s.override[p.param] = val; const xs = [], ys = [];
      for (let k = 0; k <= p.steps; k++) { const v = p.from + (p.to - p.from) * k / p.steps; s.override[p.src] = v; const x = s.op(); if (!x) continue; s.v = x; xs.push(v); ys.push(s.cur(s.byId[p.out])); }
      fam.push({ val, xs, ys });
    }
    return { fam };
  }
  return { error: 'unknown analysis' };
}
