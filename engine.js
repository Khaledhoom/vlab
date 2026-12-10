// ===== Simulation engine: Modified Nodal Analysis, Newton-Raphson, trapezoidal integration =====
// Node 0 = ground reference. Sources carry an internal resistance (Norton form), so the system is purely
// nodal. Analyses: transient (live), DC operating point, DC sweep, AC small-signal sweep.
// Every number shown in the UI comes from this solver.
const VT = 0.025852;          // thermal voltage at 300 K
const GMIN = 1e-12;           // tiny conductance from every node to ground (keeps floating nodes solvable)
const EMAX = 80, GON = 1e2, GOFF = 1e-9;

function sexp(x) { return x > EMAX ? Math.exp(EMAX) * (1 + x - EMAX) : Math.exp(x); }
function dsexp(x) { return x > EMAX ? Math.exp(EMAX) : Math.exp(x); }
function pnjlim(vnew, vold, vt, vcrit) {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) { const a = 1 + (vnew - vold) / vt; vnew = a > 0 ? vold + vt * Math.log(a) : vcrit; }
    else vnew = vt * Math.log(vnew / vt);
  }
  return vnew;
}
function waveVal(w, t) {
  if (!w || w.kind === 'dc') return w ? (w.offs || 0) : 0;
  if (w.on === false) return 0;
  const ph = (((t * w.freq + (w.phase || 0) / 360) % 1) + 1) % 1, d = w.duty == null ? 0.5 : w.duty;
  let y;
  switch (w.kind) {
    case 'sine': y = Math.sin(2 * Math.PI * ph); break;
    case 'square': y = ph < d ? 1 : -1; break;
    case 'pulse': y = ph < d ? 1 : 0; break;
    case 'tri': y = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4; break;
    case 'saw': y = 2 * ph - 1; break;
    case 'ttl': return ph < d ? 5 : 0;
    default: y = 0;
  }
  return w.amp * y + (w.offs || 0);
}
const waveDC = w => (!w ? 0 : w.kind === 'ttl' ? 0 : w.kind === 'pulse' ? (w.offs || 0) : (w.offs || 0));

// ----- behavioural devices: each may own internal nodes and keeps its state in e.s -----
const bit = (v, lo, hi) => v - lo > 0.5 * (hi - lo);
function digOut(sim, e, pin, high, vccN, gndN, Rout) {      // CMOS push-pull output: switch to VCC or GND
  const n = e.n, powered = sim.v[n[vccN]] - sim.v[n[gndN]] > 2;
  sim.G(n[pin], n[vccN], powered && high ? 1 / Rout : GOFF);
  sim.G(n[pin], n[gndN], powered && !high ? 1 / Rout : GOFF);
}
const DIG = {   // pins: inputs first, then outputs, then VCC, GND
  AND: { ins: 2, outs: 1, f: (i) => [i[0] && i[1]] }, OR: { ins: 2, outs: 1, f: i => [i[0] || i[1]] }, NOT: { ins: 1, outs: 1, f: i => [!i[0]] },
  NAND: { ins: 2, outs: 1, f: i => [!(i[0] && i[1])] }, NOR: { ins: 2, outs: 1, f: i => [!(i[0] || i[1])] }, XOR: { ins: 2, outs: 1, f: i => [i[0] !== i[1]] }, XNOR: { ins: 2, outs: 1, f: i => [i[0] === i[1]] },
  DFF: { ins: 2, outs: 2, clk: 1, f: (i, s, edge) => { if (edge[1]) s.q = i[0]; return [!!s.q, !s.q]; } },
  JKFF: { ins: 3, outs: 2, clk: 2, f: (i, s, edge) => { if (edge[2]) s.q = i[0] && i[1] ? !s.q : i[0] ? true : i[1] ? false : !!s.q; return [!!s.q, !s.q]; } },
  CNT4: { ins: 2, outs: 4, clk: 0, f: (i, s, edge) => { if (!i[1]) s.c = 0; else if (edge[0]) s.c = ((s.c || 0) + 1) & 15; const c = s.c || 0; return [c & 1, c & 2, c & 4, c & 8].map(Boolean); } },
  MUX4: { ins: 6, outs: 1, f: i => [i[(i[4] ? 1 : 0) + (i[5] ? 2 : 0)]] },
  ENC83: { ins: 8, outs: 4, f: i => { let k = -1; i.forEach((b, j) => { if (b) k = j; }); return k < 0 ? [false, false, false, false] : [!!(k & 1), !!(k & 2), !!(k & 4), true]; } },   // priority: the highest active input wins; GS = any input
  DEC24: { ins: 3, outs: 4, f: i => { const k = (i[0] ? 1 : 0) + (i[1] ? 2 : 0); return [0, 1, 2, 3].map(j => !(!i[2] && j === k)); } },
  SR4: { ins: 3, outs: 4, clk: 1, f: (i, s, edge) => { if (!i[2]) s.r = [0, 0, 0, 0]; else if (edge[1]) s.r = [i[0] ? 1 : 0, ...(s.r || [0, 0, 0, 0]).slice(0, 3)]; return (s.r || [0, 0, 0, 0]).map(Boolean); } },
  // Board 5 (digital trainer) blocks: gates with true and inverted outputs, flip-flops, counters, adder, monoflop
  AND2N: { ins: 2, outs: 2, f: i => { const y = i[0] && i[1]; return [y, !y]; } }, AND4N: { ins: 4, outs: 2, f: i => { const y = i.every(Boolean); return [y, !y]; } },
  OR2N: { ins: 2, outs: 2, f: i => { const y = i[0] || i[1]; return [y, !y]; } }, OR4N: { ins: 4, outs: 2, f: i => { const y = i.some(Boolean); return [y, !y]; } },
  JKSR: { ins: 5, outs: 2, f: (i, s, edge, fall) => {           // S̅ J C K R̅: asynchronous set/reset (active low), J/K taken on the falling clock edge
    const [S, J, , K, R] = i;
    if (!S && !R) return [true, true];
    if (!S) s.q = true; else if (!R) s.q = false; else if (fall[2]) s.q = J && K ? !s.q : J ? true : K ? false : !!s.q;
    return [!!s.q, !s.q];
  } },
  JKR: { ins: 4, outs: 2, f: (i, s, edge, fall) => {            // J C K R̅
    const [J, , K, R] = i;
    if (!R) s.q = false; else if (fall[1]) s.q = J && K ? !s.q : J ? true : K ? false : !!s.q;
    return [!!s.q, !s.q];
  } },
  UDC: { ins: 8, outs: 6, f: (i, s, edge) => {                   // 74191: EN̅ U̅/D C LD̅ A B C D → Max/Min, RCO̅, QA–QD; load is asynchronous
    const [ENn, DN, CK, LD] = i, run = !ENn, up = !DN; let c = s.c || 0;
    if (!LD) c = (i[4] ? 1 : 0) + (i[5] ? 2 : 0) + (i[6] ? 4 : 0) + (i[7] ? 8 : 0);
    else if (run && edge[2]) c = (c + (up ? 1 : 15)) & 15;
    s.c = c; const mm = up ? c === 15 : c === 0;
    return [mm, !(mm && run && !CK), c & 1, c & 2, c & 4, c & 8].map(Boolean);   // RCO̅: a low pulse while the clock is low
  } },
  BCD: { ins: 2, outs: 4, f: (i, s, edge, fall) => { if (i[1] && fall[0]) s.c = ((s.c || 0) + 1) % 10; const c = s.c || 0; return [c & 1, c & 2, c & 4, c & 8].map(Boolean); } },
  ADD4: { ins: 9, outs: 5, f: i => {
    const x = i.slice(0, 4).reduce((a, b, k) => a + (b ? 1 << k : 0), 0), y = i.slice(4, 8).reduce((a, b, k) => a + (b ? 1 << k : 0), 0), r = x + y + (i[8] ? 1 : 0);
    return [r & 1, r & 2, r & 4, r & 8, r & 16].map(Boolean);
  } },
  MONO: { ins: 2, outs: 2, f: (i, s, edge, fall, t, p) => {       // retriggerable monoflop: ↑ on A or ↓ on B starts a pulse of p.T seconds
    if (edge[0] || fall[1]) s.until = t + p.T;
    const q = s.until != null && t < s.until; return [q, !q];
  } }
};
const DEVICES = {
  // single-pole op-amp macro-model: input resistance, slew-limited transconductance into an RC (sets A0 and GBW),
  // output buffer clamped to the supply rails minus headroom, output resistance; output current drawn from the rails
  opamp: {
    internal: 1, nonlinear: true,
    stamp(sim, e, c) {
      const [P, N, O, VC, VE] = e.n, X = e.ni[0], p = e.p, v = c.v, s = e.s;
      sim.G(P, N, 1 / p.Rin); sim.G(VC, VE, 1 / p.Rq); sim.G(X, 0, 1 / 1e3);
      const gm = p.Ao / 1e3, C1 = 1 / (2 * Math.PI * (p.GBW / p.Ao) * 1e3), Imax = p.SR * C1;
      if (c.mode === 'tran') { const g = c.BE ? C1 / c.dt : 2 * C1 / c.dt, ieq = c.BE ? g * (s.vc || 0) : g * (s.vc || 0) + (s.ic || 0); s._g = g; s._ieq = ieq; sim.G(X, 0, g); sim.I(X, ieq); }
      const vd = v[P] - v[N], u = gm * vd / Imax, th = Math.tanh(u), I = Imax * th, gI = gm * (1 - th * th);
      sim.nl([X, P, N], [-I, 0, 0], [[0, -gI, gI], [0, 0, 0], [0, 0, 0]], [v[X], v[P], v[N]]);
      const hi = v[VC] - p.hrp, lo = v[VE] + p.hrn, mid = (hi + lo) / 2, half = Math.max((hi - lo) / 2, 1e-3), uu = (v[X] - mid) / half;
      const t2 = Math.tanh(uu), se = 1 - t2 * t2, f = mid + half * t2, dmid = 1 - se, dhalf = t2 - uu * se;
      const dfx = se, dfc = 0.5 * dmid + 0.5 * dhalf, dfe = 0.5 * dmid - 0.5 * dhalf, Io = (f - v[O]) / p.Rout, w = s.w == null ? 0.5 : s.w;
      const d = [-1 / p.Rout, dfc / p.Rout, dfe / p.Rout, dfx / p.Rout];      // dIo/d[O,VC,VE,X]
      sim.nl([O, VC, VE, X], [-Io, w * Io, (1 - w) * Io, 0], [d.map(x => -x), d.map(x => w * x), d.map(x => (1 - w) * x), [0, 0, 0, 0]], [v[O], v[VC], v[VE], v[X]]);
      s._Io = Io; s._C1 = C1;
    },
    accept(sim, e, x) { const s = e.s, X = e.ni[0]; if (s._g) { s.ic = s._g * x[X] - s._ieq; s.vc = x[X]; } s.w = 0.5 * (1 + Math.tanh((s._Io || 0) / 1e-4)); },
    ac(sim, e, w, B) { B(e.ni[0], 0, w * e.s._C1); }
  },
  // open-collector comparator (LM393 style): output transistor on when V+ < V-; small hysteresis; evaluated on the last step
  comparator: {
    stamp(sim, e) {
      const [P, N, O, VC, G] = e.n, v = sim.v, s = e.s, vd = v[P] - v[N], powered = v[VC] - v[G] > 2;
      if (vd < -0.5e-3) s.low = true; else if (vd > 0.5e-3) s.low = false;
      sim.G(O, G, powered && s.low ? 1 / e.p.Ron : GOFF); sim.G(VC, G, 1 / e.p.Rq); sim.G(P, N, 1e-9);
    }
  },
  dig: {
    stamp(sim, e) {
      const D = DIG[e.p.fn], n = e.n, s = e.s, v = sim.v, vcc = n.length - 2, gnd = n.length - 1, lo = v[n[gnd]], hi = v[n[vcc]];
      const ins = Array.from({ length: D.ins }, (_, k) => bit(v[n[k]], lo, hi));
      const edge = ins.map((b, k) => b && !(s.prev || [])[k]), fall = ins.map((b, k) => !b && !!(s.prev || [])[k]);
      // the first step after a rebuild starts from zero node voltages: keep the carried outputs and edge memory until a real solution exists
      if (!s.out || (s._t !== sim.t && !(sim.first && s.prev))) { s.out = D.f(ins, s, edge, fall, sim.t, e.p); s.prev = ins; s._t = sim.t; }
      s.out.forEach((o, k) => digOut(sim, e, D.ins + k, o, vcc, gnd, e.p.Rout));
      sim.G(n[vcc], n[gnd], 1e-6);
    }
  },
  // NE555 behavioural: internal 5k/5k/5k divider, trigger (1/3) and threshold (2/3) comparators, latch, discharge transistor
  timer555: {
    internal: 1,
    stamp(sim, e) {
      const [GN, TR, OUT, RS, CV, TH, DI, VC] = e.n, L3 = e.ni[0], v = sim.v, s = e.s;
      sim.G(VC, CV, 1 / 5e3); sim.G(CV, L3, 1 / 5e3); sim.G(L3, GN, 1 / 5e3); sim.G(VC, GN, 1 / e.p.Rq);
      if (s._t !== sim.t) {
        const powered = v[VC] - v[GN] > 3;
        if (!powered || v[RS] - v[GN] < 0.7) s.q = false; else if (v[TR] < v[L3]) s.q = true; else if (v[TH] > v[CV]) s.q = false;
        s._t = sim.t; s.pw = powered;
      }
      const E = s.q && s.pw ? Math.max(v[VC] - v[GN] - 1.4, 0) : 0.05;
      sim.G(OUT, GN, 1 / 10); sim.I(OUT, E / 10); sim.I(GN, -E / 10);
      sim.G(DI, GN, !s.q && s.pw ? 1 / 10 : GOFF);
    }
  },
  // linear regulator (78xx / LM317): series pass element IN->OUT holding OUT-REF at Vref, limited by dropout and current limit
  reg: {
    stamp(sim, e) {
      const p = e.p, [IN, REF, OUT] = p.adj ? [e.n[2], e.n[0], e.n[1]] : [e.n[0], e.n[1], e.n[2]], v = sim.v, s = e.s;
      if (s._t !== sim.t) { s.vt = Math.max(0, Math.min(p.Vref, v[IN] - v[REF] - p.Vdo)); s.cl = (s.I || 0) > p.Ilim; s._t = sim.t; }
      const R = 0.02, M = sim.M, A = sim.A, add = (r, c, g) => { if (r && c) A[(r - 1) * M + c - 1] += g; };
      if (s.cl) { sim.I(IN, -p.Ilim); sim.I(OUT, p.Ilim); }
      else {       // I(IN->OUT) = (vt - (vOUT - vREF)) / R : leaves IN, enters OUT
        add(IN, OUT, -1 / R); add(IN, REF, 1 / R); sim.I(IN, -s.vt / R);
        add(OUT, OUT, 1 / R); add(OUT, REF, -1 / R); sim.I(OUT, s.vt / R);
      }
      if (p.adj) { sim.I(IN, -p.Iq); sim.I(REF, p.Iq); } else { sim.G(IN, REF, p.Iq / 5); }
    },
    accept(sim, e, x) { const p = e.p, [IN, REF, OUT] = p.adj ? [e.n[2], e.n[0], e.n[1]] : [e.n[0], e.n[1], e.n[2]]; e.s.I = e.s.cl ? p.Ilim : Math.max(0, (e.s.vt - (x[OUT] - x[REF])) / 0.02); }
  },
  // relay: coil R + L, contacts COM-NO / COM-NC switched by coil current with pull-in / drop-out hysteresis
  relay: {
    internal: 1,
    stamp(sim, e, c) {
      const [C1, C2, COM, NO, NC] = e.n, m = e.ni[0], p = e.p, s = e.s;
      sim.G(C1, m, 1 / p.Rcoil);
      if (c.mode === 'tran') { const g = c.BE ? c.dt / p.L : c.dt / (2 * p.L), ieq = c.BE ? (s.i || 0) : (s.i || 0) + g * (s.vl || 0); s._g = g; s._ieq = ieq; sim.G(m, C2, g); sim.I(m, -ieq); sim.I(C2, ieq); }
      else sim.G(m, C2, 1e3);
      const I = Math.abs(s.i || 0); if (I > p.Ipull) s.on = true; else if (I < p.Idrop) s.on = false;
      sim.G(COM, NO, s.on ? GON : GOFF); sim.G(COM, NC, s.on ? GOFF : GON);
    },
    accept(sim, e, x) { const s = e.s, m = e.ni[0], C2 = e.n[1]; if (s._g) { const vl = x[m] - x[C2]; s.i = s._ieq + s._g * vl; s.vl = vl; } },
    acceptOp(sim, e, x) { e.s.i = (x[e.ni[0]] - x[e.n[1]]) * 1e3; }
  },
  // permanent-magnet DC motor: Ra, La, back-EMF Ke*w; mechanics J dw/dt = Kt*i - b*w
  motor: {
    internal: 2,
    stamp(sim, e, c) {
      const [P, N] = e.n, [m, k] = e.ni, p = e.p, s = e.s;
      sim.G(P, m, 1 / p.Ra);
      if (c.mode === 'tran') { const g = c.BE ? c.dt / p.La : c.dt / (2 * p.La), ieq = c.BE ? (s.i || 0) : (s.i || 0) + g * (s.vl || 0); s._g = g; s._ieq = ieq; sim.G(m, k, g); sim.I(m, -ieq); sim.I(k, ieq); }
      else sim.G(m, k, 1e3);
      const E = p.Ke * (s.w || 0); sim.G(k, N, 1e3); sim.I(k, E * 1e3); sim.I(N, -E * 1e3);
    },
    accept(sim, e, x, dt) { const s = e.s, p = e.p, [m, k] = e.ni; if (s._g) { const vl = x[m] - x[k]; s.i = s._ieq + s._g * vl; s.vl = vl; } s.w = (s.w || 0) + dt * (p.Kt * (s.i || 0) - p.b * (s.w || 0)) / p.J; },
    acceptOp(sim, e, x) { const s = e.s, p = e.p; s.i = (x[e.ni[0]] - x[e.ni[1]]) * 1e3; s.w = p.Kt * s.i / p.b; }
  },
  // thyristor (SCR) and TRIAC (bi): the gate fires the main path A→K, which then holds itself while |I| stays above IH.
  // Gate and main path are decided once per time step from the last solution: on-state = Vt + Ron, off-state = leakage.
  thy: {
    stamp(sim, e) {
      const p = e.p, [A, K, G] = e.n, v = sim.v, s = e.s;
      if (s._t !== sim.t) {
        const vak = v[A] - v[K], vgk = v[G] - v[K], ig = p.bi ? Math.abs(s.ig || 0) : (s.ig || 0);
        if (!s.on && ig > p.Igt && (p.bi ? Math.abs(vak) : vak) > p.Vt) { s.on = true; s.dir = vak < 0 ? -1 : 1; s.i = undefined; }
        else if (s.on && s.i !== undefined && Math.abs(s.i) < p.Ih && ig <= p.Igt) s.on = false;
        s.gs = (p.bi ? Math.abs(vgk) : vgk) > p.Vgt ? (vgk < 0 ? -1 : 1) : 0;
        s._t = sim.t;
      }
      if (s.on) { const g = 1 / p.Ron, o = s.dir * p.Vt * g; sim.G(A, K, g); sim.I(A, o); sim.I(K, -o); } else sim.G(A, K, GOFF);
      if (s.gs) { const g = 1 / p.Rg, o = s.gs * p.Vgt * g; sim.G(G, K, g); sim.I(G, o); sim.I(K, -o); } else sim.G(G, K, 1e-7);
    },
    accept(sim, e, x) { const p = e.p, [A, K, G] = e.n, s = e.s, vak = x[A] - x[K], vgk = x[G] - x[K];
      s.i = s.on ? (vak - s.dir * p.Vt) / p.Ron : vak * GOFF; s.ig = s.gs ? (vgk - s.gs * p.Vgt) / p.Rg : vgk * 1e-7; },
    acceptOp(sim, e, x) { DEVICES.thy.accept(sim, e, x); }
  },
  // incandescent lamp: hot/cold filament resistance with a thermal time constant
  lamp: {
    stamp(sim, e) { const p = e.p, th = Math.min(Math.max(e.s.th || 0, 0), 1.3); sim.G(e.n[0], e.n[1], 1 / (p.Rc + (p.Rh - p.Rc) * th)); },
    accept(sim, e, x, dt) { const p = e.p, s = e.s, th = Math.min(Math.max(s.th || 0, 0), 1.3), R = p.Rc + (p.Rh - p.Rc) * th, V = x[e.n[0]] - x[e.n[1]], P = V * V / R; s.th = th + dt * (P / p.Prated - th) / p.tau; s.P = P; },
    acceptOp(sim, e, x) { const p = e.p, s = e.s, th = Math.min(Math.max(s.th || 0, 0), 1.3), R = p.Rc + (p.Rh - p.Rc) * th, V = x[e.n[0]] - x[e.n[1]]; s.th = 0.5 * th + 0.5 * Math.min(V * V / R / p.Prated, 1.3); }
  },
  // LM35: Vout = 10 mV/degC referenced to GND when supplied with >= 4 V
  lm35: {
    stamp(sim, e) { const [VS, O, G] = e.n, v = sim.v, E = v[VS] - v[G] >= 4 ? 0.01 * e.p.T : 0; sim.G(O, G, 1 / 0.5); sim.I(O, E / 0.5); sim.I(G, -E / 0.5); sim.G(VS, G, 60e-6 / 5); }
  },
  // crystal-oscillator module: square output at f, CMOS output stage
  xo: {
    stamp(sim, e) { const [VC, O, G] = e.n, high = (sim.t * e.p.f) % 1 < 0.5; digOut(sim, e, 1, high, 0, 2, 50); sim.G(VC, G, 1e-4); }
  }
};

class Sim {
  // net = { N: number of nodes incl. ground, elements: [{id,type,n:[..],p:{..}}] }
  constructor(net, carry) {
    this.el = net.elements.map(e => ({ ...e, n: e.n.slice(), s: {} }));
    let N = net.N;
    for (const e of this.el) {                       // internal nodes
      if (e.type === 'D' && e.p.RS > 0) e.ni = [N++];
      if (e.type === 'DEV' && DEVICES[e.p.dev].internal) e.ni = Array.from({ length: DEVICES[e.p.dev].internal }, () => N++);
    }
    this.N = N; this.M = N - 1; this.byId = {}; this.el.forEach(e => { this.byId[e.id] = e; });
    // galvanically isolated sub-circuits (e.g. transformer windings) get one 1 MOhm reference path to
    // ground, as real isolated windings have; without it their common-mode voltage is undefined.
    const par = Array.from({ length: N }, (_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
    for (const e of this.el) { const ns = e.ni ? [...e.n, ...e.ni] : e.n; for (let k = 1; k < ns.length; k++) par[f(ns[k])] = f(ns[0]); }
    this.anchors = [];
    const seen = new Set([f(0)]);
    for (let i = 1; i < N; i++) { const r = f(i); if (!seen.has(r)) { seen.add(r); this.anchors.push(i); } }
    this.v = new Float64Array(N);
    this.A = new Float64Array(this.M * this.M); this.b = new Float64Array(this.M);
    this.t = 0; this.first = true; this.override = {};
    this.nonlinear = this.el.some(e => e.type === 'D' || e.type === 'Q' || e.type === 'M' || e.type === 'J' || (e.type === 'DEV' && DEVICES[e.p.dev].nonlinear));
    this.limited = this.el.filter(e => e.type === 'VS' && isFinite(e.p.Ilim));
    if (carry) for (const e of this.el) if (carry[e.id]) e.s = { ...carry[e.id] };
    if (carry && carry.__t) this.t = carry.__t;
    this.iter = 0;
  }
  carry() { const c = { __t: this.t }; for (const e of this.el) c[e.id] = e.s; return c; }
  G(a, b, g) {
    const M = this.M, A = this.A;
    if (a) A[(a - 1) * M + a - 1] += g;
    if (b) A[(b - 1) * M + b - 1] += g;
    if (a && b) { A[(a - 1) * M + b - 1] -= g; A[(b - 1) * M + a - 1] -= g; }
  }
  I(a, i) { if (a) this.b[a - 1] += i; }            // current injected INTO node a
  nl(nodes, I0, J, V0) {                             // generic linearised nonlinear stamp (I0 = current INTO device at each terminal)
    const M = this.M;
    for (let k = 0; k < nodes.length; k++) {
      const nk = nodes[k]; if (!nk) continue;
      let c = I0[k];
      for (let j = 0; j < nodes.length; j++) {
        const nj = nodes[j]; c -= J[k][j] * V0[j];
        if (nj) this.A[(nk - 1) * M + nj - 1] += J[k][j];
      }
      this.b[nk - 1] -= c;
    }
  }
  solve() {
    const M = this.M, A = this.A, b = this.b, x = new Float64Array(M);
    for (let k = 0; k < M; k++) {
      let p = k, mx = Math.abs(A[k * M + k]);
      for (let i = k + 1; i < M; i++) { const v = Math.abs(A[i * M + k]); if (v > mx) { mx = v; p = i; } }
      if (mx < 1e-300) return null;
      if (p !== k) { for (let j = 0; j < M; j++) { const t = A[k * M + j]; A[k * M + j] = A[p * M + j]; A[p * M + j] = t; } const t = b[k]; b[k] = b[p]; b[p] = t; }
      const piv = A[k * M + k];
      for (let i = k + 1; i < M; i++) {
        const f = A[i * M + k] / piv; if (f === 0) continue;
        for (let j = k; j < M; j++) A[i * M + j] -= f * A[k * M + j];
        b[i] -= f * b[k];
      }
    }
    for (let i = M - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < M; j++) s -= A[i * M + j] * x[j]; x[i] = s / A[i * M + i]; }
    for (let i = 0; i < M; i++) if (!isFinite(x[i])) return null;
    return x;
  }
  srcE(e, t, mode) { const o = this.override[e.id]; if (o != null) return o; return mode === 'tran' ? waveVal(e.p.wave, t) : waveDC(e.p.wave); }
  // mode: 'tran' (companion models), 'op' (DC: C open, L short), 'ac0' (small-signal base: C and L omitted, added as admittances)
  stamp(dt, t, guess, mode = 'tran', gmin = GMIN) {
    this.A.fill(0); this.b.fill(0); this.lim = false;     // lim: a junction voltage was limited this pass → not converged (SPICE 'noncon')
    const v = guess, BE = this.first, M = this.M, ctx = { dt, t, v, BE, mode };
    for (let i = 1; i < this.N; i++) this.A[(i - 1) * M + i - 1] += gmin;
    for (const i of this.anchors) this.A[(i - 1) * M + i - 1] += 1e-6;
    for (const e of this.el) {
      const p = e.p, s = e.s, [a, b, c] = e.n;
      switch (e.type) {
        case 'R': this.G(a, b, 1 / Math.max(p.R, 1e-6)); break;
        case 'SW': this.G(a, b, p.closed ? GON * 10 : GOFF * 1e-3); break;
        case 'POT': { const R = Math.max(p.R, 1e-3), x = Math.min(Math.max(p.pos, 0), 1);
          this.G(a, b, 1 / Math.max(R * x, 1e-3)); this.G(b, c, 1 / Math.max(R * (1 - x), 1e-3)); break; }
        case 'C': {
          if (mode !== 'tran') break;
          const vp = s.v || 0, ip = s.i || 0, g = BE ? p.C / dt : 2 * p.C / dt, ieq = BE ? g * vp : g * vp + ip;
          s._g = g; s._ieq = ieq; this.G(a, b, g); this.I(a, ieq); this.I(b, -ieq); break;
        }
        case 'L': {
          if (mode === 'op') { this.G(a, b, 1e3); break; } if (mode === 'ac0') break;
          const ip = s.i || 0, vp = s.v || 0, g = BE ? dt / p.L : dt / (2 * p.L), ieq = BE ? ip : ip + g * vp;
          s._g = g; s._ieq = ieq; this.G(a, b, g); this.I(a, -ieq); this.I(b, ieq); break;
        }
        case 'K': {          // coupled windings (transformer): i = i_n + h*Gamma*(v + v_n)
          const [a1, b1, a2, b2] = e.n;
          if (mode === 'op') { this.G(a1, b1, 1e3); this.G(a2, b2, 1e3); break; } if (mode === 'ac0') break;
          const Mu = p.k * Math.sqrt(p.L1 * p.L2), det = p.L1 * p.L2 - Mu * Mu, Gm = [[p.L2 / det, -Mu / det], [-Mu / det, p.L1 / det]], h = BE ? dt : dt / 2;
          const iv = s.i || [0, 0], vv = s.vw || [0, 0], ports = [[a1, b1], [a2, b2]], cc = [0, 1].map(q => iv[q] + (BE ? 0 : h * (Gm[q][0] * vv[0] + Gm[q][1] * vv[1])));
          for (let q = 0; q < 2; q++) for (let r = 0; r < 2; r++) {
            const g = h * Gm[q][r], [pa, pb] = ports[q], [ra, rb] = ports[r], ad = (x, y, val) => { if (x && y) this.A[(x - 1) * M + y - 1] += val; };
            ad(pa, ra, g); ad(pa, rb, -g); ad(pb, ra, -g); ad(pb, rb, g);
          }
          ports.forEach(([pa, pb], q) => { this.I(pa, -cc[q]); this.I(pb, cc[q]); });
          s._h = h; s._Gm = Gm; s._cc = cc; break;
        }
        case 'VS': {
          // bench-supply behaviour: constant-voltage (Thevenin E, Rint) or constant-current (|I| = Ilim)
          const E = this.srcE(e, t, mode); s._E = E;
          if (s.cc && mode === 'tran') { const I = s.cc * p.Ilim; this.I(a, I); this.I(b, -I); }
          else { this.G(a, b, 1 / p.Rint); this.I(a, E / p.Rint); this.I(b, -E / p.Rint); }
          break;
        }
        case 'IS': {         // current source a -> b through the source (into node b); optional lagged control by another element's current
          const ov = this.override[e.id], I = ov != null ? ov : p.ref ? p.gain * (this.byId[p.ref] ? this.cur(this.byId[p.ref]) : 0) : p.I;
          this.I(a, -I); this.I(b, I); s._I = I; break;
        }
        case 'D': {
          const an = a, kn = b, mid = e.ni ? e.ni[0] : an;
          if (e.ni) this.G(an, mid, 1 / p.RS);
          const nvt = (p.N || 1) * VT;
          let vd = v[mid] - v[kn]; const vold = s._vd == null ? 0 : s._vd, vraw = vd;
          const vcrit = nvt * Math.log(nvt / (Math.SQRT2 * p.IS));
          vd = pnjlim(vd, vold, nvt, vcrit);
          if (p.BV && vd < -p.BV + 10 * nvt) {
            const vr = -vd - p.BV, vro = -vold - p.BV, vc2 = nvt * Math.log(nvt / (Math.SQRT2 * (p.IBV || 1e-3)));
            vd = -(pnjlim(vr, vro, nvt, vc2) + p.BV);
          }
          s._vd = vd; if (Math.abs(vd - vraw) > 1e-9) this.lim = true;
          let id = p.IS * (sexp(vd / nvt) - 1), gd = p.IS * dsexp(vd / nvt) / nvt;
          if (p.BV) { const x = -(vd + p.BV) / nvt, ib = (p.IBV || 1e-3) * sexp(x); id -= ib; gd += (p.IBV || 1e-3) * dsexp(x) / nvt; }
          id += GMIN * vd; gd += GMIN;
          const ieq = id - gd * vd;
          this.G(mid, kn, gd); this.I(mid, -ieq); this.I(kn, ieq); break;
        }
        case 'Q': {
          const sg = p.pol, C = a, B = b, Em = c;
          let vbe = sg * (v[B] - v[Em]), vbc = sg * (v[B] - v[C]);
          const vcrit = VT * Math.log(VT / (Math.SQRT2 * p.IS));
          const rbe = vbe, rbc = vbc;
          vbe = pnjlim(vbe, s._vbe || 0, VT, vcrit); vbc = pnjlim(vbc, s._vbc || 0, VT, vcrit);
          if (Math.abs(vbe - rbe) > 1e-9 || Math.abs(vbc - rbc) > 1e-9) this.lim = true;
          s._vbe = vbe; s._vbc = vbc;
          const If = p.IS * (sexp(vbe / VT) - 1) + GMIN * vbe, gf = p.IS * dsexp(vbe / VT) / VT + GMIN;
          const Ir = p.IS * (sexp(vbc / VT) - 1) + GMIN * vbc, gr = p.IS * dsexp(vbc / VT) / VT + GMIN;
          // optional forward Early effect (Gummel-Poon with VAF only): Ict = (If − Ir)·(1 − vbc/VAF); parts without VAF are unchanged
          const q = p.VAF ? Math.max(1 - vbc / p.VAF, 0.05) : 1, dq = p.VAF && 1 - vbc / p.VAF > 0.05 ? -1 / p.VAF : 0;
          const Ic = sg * ((If - Ir) * q - Ir / p.BR), Ib = sg * (If / p.BF + Ir / p.BR), Ie = -(Ic + Ib);
          const Vb = v[B], Ve = Vb - sg * vbe, Vc = Vb - sg * vbc;
          const dA = gf * q, dB = -gr * q + (If - Ir) * dq - gr / p.BR;
          const Jc = [-dB, dA + dB, -dA], Jb = [-gr / p.BR, gf / p.BF + gr / p.BR, -gf / p.BF];
          const Je = [-(Jc[0] + Jb[0]), -(Jc[1] + Jb[1]), -(Jc[2] + Jb[2])];
          this.nl([C, B, Em], [Ic, Ib, Ie], [Jc, Jb, Je], [Vc, Vb, Ve]); break;
        }
        case 'M': case 'J': {   // square-law FET (MOSFET level-1; JFET as Shichman-Hodges with Vth = Vp, K = 2*Idss/Vp^2)
          const r = this.fet(e, v), [D, Gt, S] = e.n;
          this.nl([D, Gt, S], r.I, r.J, [v[D], v[Gt], v[S]]); break;
        }
        case 'DEV': DEVICES[p.dev].stamp(this, e, ctx); break;
      }
    }
  }
  fet(e, v) {
    const p = e.p, sg = p.pol, [D, Gt, S] = e.n, Vth = e.type === 'J' ? sg * p.Vp : p.Vth, K = e.type === 'J' ? 2 * p.Idss / (p.Vp * p.Vp) : p.K, lam = p.lam || 0;
    let vd = v[D], vs = v[S], rev = false;
    if (sg * (vd - vs) < 0) { rev = true; [vd, vs] = [vs, vd]; }
    const vgs = sg * (v[Gt] - vs), vds = sg * (vd - vs), sm = 0.02, ov = vgs - Vth;
    const vov = ov > 30 * sm ? ov : sm * Math.log1p(Math.exp(ov / sm)), dov = ov > 30 * sm ? 1 : 1 / (1 + Math.exp(-ov / sm));
    let id, gm, gds; const cl = 1 + lam * vds;
    if (vds < vov) { id = K * (vov * vds - vds * vds / 2) * cl; gm = K * vds * cl * dov; gds = K * (vov - vds) * cl + K * (vov * vds - vds * vds / 2) * lam; }
    else { id = K / 2 * vov * vov * cl; gm = K * vov * cl * dov; gds = K / 2 * vov * vov * lam; }
    gds += GMIN;
    // currents into [effD, G, effS] then mapped back
    const Id = sg * id, rowD = [gds, gm, -(gm + gds)];      // d(Id)/d[vD,vG,vS] in effective orientation
    if (!rev) return { I: [Id, 0, -Id], J: [rowD, [0, 0, 0], rowD.map(x => -x)], id: Id };
    // effective drain is physical S: reorder to physical [D,G,S]
    const rS = [rowD[2], rowD[1], rowD[0]];                   // d(I into physical S)/d[D,G,S]
    return { I: [-Id, 0, Id], J: [rS.map(x => -x), [0, 0, 0], rS], id: -Id };
  }
  step(dt, depth = 0) {
    const r = this.step1(dt);
    if (r.ok || depth >= 8) return r;
    const a = this.step(dt / 2, depth + 1); if (!a.ok) return a;
    return this.step(dt / 2, depth + 1);
  }
  step1(dt) {
    for (let k = 0; k < 4; k++) {
      const r = this.solveStep(dt); if (!r.ok) return r;
      let changed = false;
      for (const e of this.limited) {
        const vd = r.x[e.n[0]] - r.x[e.n[1]], E = e.s._E;
        if (!e.s.cc) { const I = (E - vd) / e.p.Rint; if (Math.abs(I) > e.p.Ilim) { e.s.cc = Math.sign(I); changed = true; } }
        else if ((e.s.cc > 0 && vd > E) || (e.s.cc < 0 && vd < E)) { e.s.cc = 0; changed = true; }
      }
      if (!changed || k === 3) { this.accept(r.x, dt); return { ok: true }; }
    }
    return { ok: false, err: 'mode' };
  }
  newton(dt, t, mode, x0, gmin = GMIN, maxIt) {
    const N = this.N; let x = x0.slice(), it = 0;
    maxIt = maxIt || (this.nonlinear ? 150 : 1);
    for (; it < maxIt; it++) {
      this.stamp(dt, t, x, mode, gmin);
      const sol = this.solve(); if (!sol) return null;
      let conv = true; const nx = new Float64Array(N);
      for (let i = 1; i < N; i++) { nx[i] = sol[i - 1]; if (Math.abs(nx[i] - x[i]) > 1e-6 + 1e-3 * Math.abs(nx[i])) conv = false; }
      x = nx; if (!this.nonlinear || (conv && !this.lim && it > 0)) { this.iter = it; return x; }
    }
    return null;
  }
  solveStep(dt) { const x = this.newton(dt, this.t + dt, 'tran', this.v); return x ? { ok: true, x } : { ok: false, err: 'noconv' }; }
  accept(x, dt) {
    for (const e of this.el) {
      const s = e.s, [a, b] = e.n;
      if (e.type === 'C') { const vn = x[a] - x[b]; s.i = s._g * vn - s._ieq; s.v = vn; }
      else if (e.type === 'L') { const vn = x[a] - x[b]; s.i = s._ieq + s._g * vn; s.v = vn; }
      else if (e.type === 'K') { const [a1, b1, a2, b2] = e.n, vw = [x[a1] - x[b1], x[a2] - x[b2]]; s.i = [0, 1].map(q => s._cc[q] + s._h * (s._Gm[q][0] * vw[0] + s._Gm[q][1] * vw[1])); s.vw = vw; }
      else if (e.type === 'DEV' && DEVICES[e.p.dev].accept) DEVICES[e.p.dev].accept(this, e, x, dt);
    }
    this.v = x; this.t += dt; this.first = false;
  }
  // DC operating point: Newton with gmin stepping and source stepping fallbacks; behavioural devices iterate to a fixed point
  op() {
    let x = new Float64Array(this.N);
    for (let outer = 0; outer < 40; outer++) {
      let r = this.newton(0, 0, 'op', x);
      if (!r) { let g = 1e-2; r = x; while (g >= GMIN && r) { r = this.newton(0, 0, 'op', r, g, 200); g /= 10; } if (r) r = this.newton(0, 0, 'op', r); }
      if (!r) {                       // source stepping
        const saved = { ...this.override }; let y = new Float64Array(this.N);
        for (let k = 1; k <= 10 && y; k++) { for (const e of this.el) if (e.type === 'VS') this.override[e.id] = (saved[e.id] != null ? saved[e.id] : waveDC(e.p.wave)) * k / 10; y = this.newton(0, 0, 'op', y, GMIN, 200); }
        this.override = saved; r = y && this.newton(0, 0, 'op', y);
      }
      if (!r) return null;
      const prev = JSON.stringify(this.el.map(e => e.type === 'DEV' ? [e.s.q, e.s.out, e.s.on, e.s.low, e.s.vt] : 0));
      this.v = r; for (const e of this.el) { if (e.type === 'DEV') { const D = DEVICES[e.p.dev]; e.s._t = -1; if (D.acceptOp) D.acceptOp(this, e, r); } }
      const now = JSON.stringify(this.el.map(e => e.type === 'DEV' ? [e.s.q, e.s.out, e.s.on, e.s.low, e.s.vt] : 0));
      x = r; if (now === prev && outer > 0) break;
    }
    return x;
  }
  // AC small-signal sweep around the operating point. src: id of the VS driven with 1 V; outs: [[nodeA,nodeB],...]
  ac(src, freqs, outs) {
    const x = this.op(); if (!x) return null;
    this.stamp(0, 0, x, 'ac0');
    const M = this.M, A0 = this.A.slice(), res = outs.map(() => []);
    const se = this.byId[src]; if (!se) return null;
    for (const f of freqs) {
      const w = 2 * Math.PI * f, Re = A0.slice(), Im = new Float64Array(M * M), bR = new Float64Array(M), bI = new Float64Array(M);
      const B = (a, b, y) => { if (a) Im[(a - 1) * M + a - 1] += y; if (b) Im[(b - 1) * M + b - 1] += y; if (a && b) { Im[(a - 1) * M + b - 1] -= y; Im[(b - 1) * M + a - 1] -= y; } };
      for (const e of this.el) {
        const p = e.p, [a, b] = e.n;
        if (e.type === 'C') B(a, b, w * p.C);
        else if (e.type === 'L') B(a, b, -1 / (w * p.L));
        else if (e.type === 'K') {
          const [a1, b1, a2, b2] = e.n, Mu = p.k * Math.sqrt(p.L1 * p.L2), det = p.L1 * p.L2 - Mu * Mu, Gm = [[p.L2 / det, -Mu / det], [-Mu / det, p.L1 / det]], ports = [[a1, b1], [a2, b2]];
          for (let q = 0; q < 2; q++) for (let r = 0; r < 2; r++) { const y = -Gm[q][r] / w, [pa, pb] = ports[q], [ra, rb] = ports[r], ad = (i, j, val) => { if (i && j) Im[(i - 1) * M + j - 1] += val; }; ad(pa, ra, y); ad(pa, rb, -y); ad(pb, ra, -y); ad(pb, rb, y); }
        } else if (e.type === 'DEV' && DEVICES[p.dev].ac) DEVICES[p.dev].ac(this, e, w, B);
      }
      const [a, b] = se.n; if (a) bR[a - 1] += 1 / se.p.Rint; if (b) bR[b - 1] -= 1 / se.p.Rint;
      const sol = csolve(M, Re, Im, bR, bI); if (!sol) return null;
      outs.forEach(([p, q], k) => { const vr = (p ? sol[0][p - 1] : 0) - (q ? sol[0][q - 1] : 0), vi = (p ? sol[1][p - 1] : 0) - (q ? sol[1][q - 1] : 0); res[k].push([vr, vi]); });
    }
    return res;
  }
  // current through an element, positive in its reference direction (n[0] -> n[1] inside the part)
  cur(e) {
    const v = this.v, p = e.p, [a, b, c] = e.n;
    switch (e.type) {
      case 'R': return (v[a] - v[b]) / Math.max(p.R, 1e-6);
      case 'SW': return (v[a] - v[b]) * (p.closed ? GON * 10 : GOFF * 1e-3);
      case 'C': case 'L': return e.s.i || 0;
      case 'K': return e.s.i ? e.s.i[0] : 0;
      case 'VS': return e.s.cc ? e.s.cc * p.Ilim : (this.srcE(e, this.t, 'tran') - (v[a] - v[b])) / p.Rint;
      case 'IS': return e.s._I || 0;
      case 'D': { const nvt = (p.N || 1) * VT, vd = v[e.ni ? e.ni[0] : a] - v[b];
        let id = p.IS * (sexp(vd / nvt) - 1); if (p.BV) id -= (p.IBV || 1e-3) * sexp(-(vd + p.BV) / nvt); return id; }
      case 'Q': { const sg = p.pol, vbe = sg * (v[b] - v[c]), vbc = sg * (v[b] - v[a]);
        const If = p.IS * (sexp(vbe / VT) - 1), Ir = p.IS * (sexp(vbc / VT) - 1);
        const q = p.VAF ? Math.max(1 - vbc / p.VAF, 0.05) : 1;
        return sg * ((If - Ir) * q - Ir / p.BR); }  // collector current
      case 'M': case 'J': return this.fet(e, v).id;  // drain current
      case 'DEV': { const s = e.s;
        if (p.dev === 'motor' || p.dev === 'relay') return s.i || 0;
        if (p.dev === 'lamp') { const th = Math.min(Math.max(s.th || 0, 0), 1.3); return (v[a] - v[b]) / (p.Rc + (p.Rh - p.Rc) * th); }
        if (p.dev === 'reg') return s.I || 0;
        if (p.dev === 'thy') return s.i || 0;
        return 0; }
    }
    return 0;
  }
  qbase(e) { const v = this.v, p = e.p, sg = p.pol, vbe = sg * (v[e.n[1]] - v[e.n[2]]), vbc = sg * (v[e.n[1]] - v[e.n[0]]);
    return sg * (p.IS * (sexp(vbe / VT) - 1) / p.BF + p.IS * (sexp(vbc / VT) - 1) / p.BR); }
}
// complex linear solve (Gaussian elimination, partial pivoting) on split real/imag arrays
function csolve(M, Re, Im, bR, bI) {
  for (let k = 0; k < M; k++) {
    let p = k, mx = Math.hypot(Re[k * M + k], Im[k * M + k]);
    for (let i = k + 1; i < M; i++) { const m = Math.hypot(Re[i * M + k], Im[i * M + k]); if (m > mx) { mx = m; p = i; } }
    if (mx < 1e-300) return null;
    if (p !== k) { for (let j = 0; j < M; j++) { let t = Re[k * M + j]; Re[k * M + j] = Re[p * M + j]; Re[p * M + j] = t; t = Im[k * M + j]; Im[k * M + j] = Im[p * M + j]; Im[p * M + j] = t; } let t = bR[k]; bR[k] = bR[p]; bR[p] = t; t = bI[k]; bI[k] = bI[p]; bI[p] = t; }
    const pr = Re[k * M + k], pi = Im[k * M + k], den = pr * pr + pi * pi;
    for (let i = k + 1; i < M; i++) {
      const ar = Re[i * M + k], ai = Im[i * M + k]; if (ar === 0 && ai === 0) continue;
      const fr = (ar * pr + ai * pi) / den, fi = (ai * pr - ar * pi) / den;
      for (let j = k; j < M; j++) { const xr = Re[k * M + j], xi = Im[k * M + j]; Re[i * M + j] -= fr * xr - fi * xi; Im[i * M + j] -= fr * xi + fi * xr; }
      const yr = bR[k], yi = bI[k]; bR[i] -= fr * yr - fi * yi; bI[i] -= fr * yi + fi * yr;
    }
  }
  const xr = new Float64Array(M), xi = new Float64Array(M);
  for (let i = M - 1; i >= 0; i--) {
    let sr = bR[i], si = bI[i];
    for (let j = i + 1; j < M; j++) { const ar = Re[i * M + j], ai = Im[i * M + j]; sr -= ar * xr[j] - ai * xi[j]; si -= ar * xi[j] + ai * xr[j]; }
    const dr = Re[i * M + i], di = Im[i * M + i], den = dr * dr + di * di;
    xr[i] = (sr * dr + si * di) / den; xi[i] = (si * dr - sr * di) / den;
  }
  return [xr, xi];
}

// stats over uniformly sampled signal
function sigStats(x) {
  const n = x.length; if (!n) return null;
  let s = 0, s2 = 0, mn = Infinity, mx = -Infinity;
  for (let i = 0; i < n; i++) { const v = x[i]; s += v; s2 += v * v; if (v < mn) mn = v; if (v > mx) mx = v; }
  const mean = s / n, rms = Math.sqrt(Math.max(s2 / n, 0)), acrms = Math.sqrt(Math.max(s2 / n - mean * mean, 0));
  return { mean, rms, acrms, min: mn, max: mx };
}
function sigFreq(x, dt) {
  const st = sigStats(x); if (!st) return 0;
  const mid = (st.max + st.min) / 2, h = (st.max - st.min) * 0.1; if (st.max - st.min < 1e-6) return 0;
  let state = x[0] > mid, first = -1, last = -1, cnt = 0;
  for (let i = 1; i < x.length; i++) {
    if (!state && x[i] > mid + h) { state = true; if (first < 0) first = i; else cnt++; last = i; }
    else if (state && x[i] < mid - h) state = false;
  }
  return cnt > 0 ? cnt / ((last - first) * dt) : 0;
}
// in-phase / quadrature amplitude of x at frequency f (lock-in), over whole periods
function lockin(x, dt, f) {
  const n = x.length, T = 1 / f, np = Math.floor(n * dt / T); if (np < 1) return null;
  const m = Math.round(np * T / dt); let I = 0, Q = 0;
  for (let k = n - m; k < n; k++) { const ph = 2 * Math.PI * f * k * dt; I += x[k] * Math.sin(ph); Q += x[k] * Math.cos(ph); }
  return [2 * I / m, 2 * Q / m];
}

if (typeof module !== 'undefined') module.exports = { Sim, waveVal, sigStats, sigFreq, lockin, VT, DEVICES, DIG };
