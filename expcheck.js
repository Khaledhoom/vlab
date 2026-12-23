// ===== "Check my circuit": compares what the trainee built, on any board, with the experiment's circuit =====
// The comparison is by electrical node (the board's own connection map, S.netInfo), not by hole position, so a circuit
// built anywhere on Boards 1–4 is accepted when it is the same circuit. Supply nets must reach the bench terminals
// the experiment uses. A best match is searched; what differs is reported per part pin.
const EXP_ANCHOR = { VCC: 'bP1p', V2: 'bP2p', VEE: 'bP2m', FG: 'bFGo', ACa: 'bACa', ACb: 'bACb' };
function expGndAnchor(E) {                                // the source terminal the circuit's ground must reach; none when it floats (a transformer secondary)
  const used = new Set(E.parts.flatMap(p => p[3]));
  return E.ps ? 'bP1m' : E.fg ? 'bFGc' : E.ac && !used.has('ACb') ? 'bACb' : null;
}
const expSwap = type => PARTS[type].pins.length === 2 && PARTS[type].pins.join() === '1,2';   // a part with no polarity
function expNetName(net) {
  const ar = S.lang === 'ar';
  return { VCC: ar ? 'الطرف + للقناة 1' : 'CH1 +', GND: ar ? 'الأرضي (−)' : 'ground (−)', V2: ar ? 'الطرف + للقناة 2' : 'CH2 +', VEE: ar ? 'الطرف − للقناة 2' : 'CH2 −',
    FG: ar ? 'مخرج مولد الإشارات' : 'generator output', ACa: ar ? 'المصدر المتردد' : 'AC source', ACb: ar ? 'المصدر المتردد' : 'AC source' }[net] || (ar ? `النقطة ${net}` : `node ${net}`);
}
function expCheckCircuit(E) {                             // → { missing, extra, values, problems, ok }
  const ni = S.netInfo; if (!ni || !ni.nodeOf) return null;
  const up = {}, root = n => { while (up[n] != null && up[n] !== n) n = up[n] = up[up[n]] ?? up[n]; return n; };   // wires join strips
  const strip = sid => { const s = S.sockMap[sid]; return s ? ni.nodeOf(s.key) : null; };
  for (const w of S.P.wires) { const a = strip(w.a), b = strip(w.b); if (a != null && b != null) up[root(a)] = root(b); }
  const node = sid => { const n = strip(sid); return n == null ? null : root(n); };
  const want = E.parts.map(([id, type, p, nets]) => ({ id, type, p, nets })), have = S.P.comps.map(c => ({ c, nodes: c.pins.map(node) }));
  const count = (xs, f) => xs.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {});
  const cw = count(want, x => x.type), ch = count(have, x => x.c.type);
  const missing = Object.entries(cw).filter(([t, n]) => (ch[t] || 0) < n).map(([t, n]) => [t, n - (ch[t] || 0)]);
  const extra = Object.entries(ch).filter(([t, n]) => (cw[t] || 0) < n).map(([t, n]) => [t, n - (cw[t] || 0)]);
  const fixed = {}; for (const [net, s] of Object.entries(EXP_ANCHOR)) fixed[net] = node(s); const g = expGndAnchor(E); fixed.GND = g ? node(g) : undefined;
  // search: each wanted part → a distinct built part of its type (and pin order, when it has no polarity); maximise agreeing pins
  let best = { score: -1 }, budget = 30000;
  const total = want.reduce((s, w) => s + w.nets.length, 0);
  (function go(i, used, n2t, t2n, score, pick) {
    if (best.score === total || --budget < 0) return;
    if (score + want.slice(i).reduce((s, w) => s + w.nets.length, 0) <= best.score) return;
    if (i === want.length) { best = { score, pick: pick.slice() }; return; }
    const w = want[i], cands = have.map((h, k) => k).filter(k => !used.has(k) && have[k].c.type === w.type);
    const orders = expSwap(w.type) ? [[0, 1], [1, 0]] : [w.nets.map((_, k) => k)];
    for (const k of cands) for (const ord of orders) {
      const n2 = { ...n2t }, t2 = { ...t2n }; let s = 0;
      w.nets.forEach((net, j) => {
        const t = have[k].nodes[ord[j]], exp = net in n2 ? n2[net] : fixed[net];
        if (t == null) return;
        if (exp === undefined && !(t in t2)) { n2[net] = t; t2[t] = net; s++; }
        else if (exp === t && (t2[t] === undefined || t2[t] === net)) { n2[net] = t; t2[t] = net; s++; }
      });
      used.add(k); pick.push([w, k, ord]); go(i + 1, used, n2, t2, score + s, pick); pick.pop(); used.delete(k);
    }
    if (!cands.length) go(i + 1, used, n2t, t2n, score, pick);   // a missing part: its pins are reported elsewhere
  })(0, new Set(), {}, {}, 0, []);
  const problems = [], values = [];
  if (best.pick) {
    const byNet = {}, byNode = {};
    for (const [w, k, ord] of best.pick) {
      const h = have[k];
      w.nets.forEach((net, j) => { const t = h.nodes[ord[j]], pin = `${h.c.id} (${PARTS[w.type].pins[ord[j]]})`; (byNet[net] = byNet[net] || []).push([t, pin]); if (t != null) (byNode[t] = byNode[t] || new Set()).add(net); });
      for (const key of PARTS[w.type].edit || []) if (w.p && key in w.p && typeof w.p[key] === 'number' && Math.abs((h.c.p[key] - w.p[key]) / (w.p[key] || 1)) > 0.01) values.push([h.c.id, key, h.c.p[key], w.p[key]]);
    }
    const ar = S.lang === 'ar';
    for (const [net, pins] of Object.entries(byNet)) {
      const nodes = [...new Set(pins.map(p => p[0]))];
      if (fixed[net] != null && !nodes.includes(fixed[net])) problems.push(ar ? `${expNetName(net)} غير موصول بـ: ${pins.map(p => p[1]).join('، ')}` : `${expNetName(net)} is not connected to: ${pins.map(p => p[1]).join(', ')}`);
      else if (nodes.length > 1) problems.push(ar ? `${expNetName(net)} مقطوعة: هذه الأطراف يجب أن تتصل معًا: ${pins.map(p => p[1]).join('، ')}` : `${expNetName(net)} is open: these pins must be joined: ${pins.map(p => p[1]).join(', ')}`);
    }
    for (const nets of Object.values(byNode)) if (nets.size > 1) problems.push(ar ? `قصر: ${[...nets].map(expNetName).join(' و')} متصلة ببعضها ولا يجب ذلك` : `Short: ${[...nets].map(expNetName).join(' and ')} are joined but must not be`);
  }
  return { missing, extra, values, problems, ok: !missing.length && !extra.length && !problems.length && best.score === total };
}
function expVerify(id) {
  const E = expById(id), ar = S.lang === 'ar', box = $('#expChk'); if (!E || !box || faultBlocked()) return;
  const r = expCheckCircuit(E);
  if (!r) { box.innerHTML = `<p class="note">${ar ? 'افتح البورد وشغّل المحاكاة مرة واحدة ليُقرأ التوصيل.' : 'Open the board and run the simulation once so the wiring can be read.'}</p>`; return; }
  const part = ([t, n]) => `${L(PARTS[t])} ×${n}`, li = xs => `<ul>${xs.map(x => `<li>${x}</li>`).join('')}</ul>`;
  let h = '';
  if (r.missing.length) h += `<p><b>${ar ? 'عناصر ناقصة' : 'Missing parts'}:</b></p>${li(r.missing.map(part))}`;
  if (r.extra.length) h += `<p><b>${ar ? 'عناصر زائدة' : 'Extra parts'}:</b></p>${li(r.extra.map(part))}`;
  if (r.problems.length) h += `<p><b>${ar ? 'التوصيل' : 'Wiring'}:</b></p>${li(r.problems)}`;
  if (r.values.length) h += `<p><b>${ar ? 'قيم مختلفة عن التجربة' : 'Values differ from the experiment'}:</b></p>${li(r.values.map(([c, k, v, w]) => `${esc(c)}: ${k} = <span dir="ltr">${fmtSI(v, '')}</span> ${ar ? 'والمطلوب' : 'wanted'} <span dir="ltr">${fmtSI(w, '')}</span>`))}`;
  box.innerHTML = r.ok ? `<p class="hint">✓ ${ar ? `الدائرة على ${BOARDS[S.board].short} مطابقة لدائرة التجربة${r.values.length ? '، مع اختلاف القيم أدناه' : ''}. شغّل المحاكاة وقارن النتائج.` : `The circuit on ${BOARDS[S.board].short} matches the experiment${r.values.length ? ', with the value differences below' : ''}. Run the simulation and compare.`}</p>${r.values.length ? h : ''}`
    : `<p class="note">${ar ? 'الدائرة لا تطابق التجربة بعد:' : 'The circuit does not match yet:'}</p>${h}`;
}
