// ===== SPICE netlist export: the circuit currently on the board as an ngspice/LTspice deck =====
// Built from the same element list the lab engine solves (buildNet), so both simulators see one circuit.
// Exact for R, C, L, coupled windings, sources, diodes, BJTs (Ebers-Moll, plus the Early voltage VAF where a part has one = SPICE Gummel-Poon with defaults);
// FETs map to level-1 / Shichman-Hodges (the lab smooths the threshold corner); behavioural ICs are listed, not exported.
// Instrument loading (ammeter shunts, voltmeter and scope input resistance, ohmmeter source) is exported: it is part of the measured circuit.
function spiceNum(x) { return Number(x).toPrecision(7).replace(/(\.\d*?)0+(e|$)/, '$1$2').replace(/\.(e|$)/, '$1'); }   // trailing zeros only after a decimal point (1e6 → 1000000)
function spiceWave(w) {
  const f = w.freq || 1, T = 1 / f, ph = ((w.phase || 0) % 360 + 360) % 360, td = ph ? (1 - ph / 360) * T : 0, o = w.offs || 0, A = w.amp || 0, d = w.duty == null ? 0.5 : w.duty, e = T * 1e-4;
  switch (w.kind) {
    case 'dc': return `DC ${spiceNum(o)}`;
    case 'sine': return `DC ${spiceNum(o)} SIN(${spiceNum(o)} ${spiceNum(A)} ${spiceNum(f)} 0 0 ${spiceNum(ph)})`;
    case 'square': return `PULSE(${spiceNum(o - A)} ${spiceNum(o + A)} ${spiceNum(td)} ${spiceNum(e)} ${spiceNum(e)} ${spiceNum(d * T - e)} ${spiceNum(T)})`;
    case 'pulse': return `PULSE(${spiceNum(o)} ${spiceNum(o + A)} ${spiceNum(td)} ${spiceNum(e)} ${spiceNum(e)} ${spiceNum(d * T - e)} ${spiceNum(T)})`;
    case 'ttl': return `PULSE(0 5 ${spiceNum(td)} ${spiceNum(e)} ${spiceNum(e)} ${spiceNum(d * T - e)} ${spiceNum(T)})`;
    case 'tri': return `PWL(0 ${spiceNum(o)} ${spiceNum(T / 4)} ${spiceNum(o + A)} ${spiceNum(3 * T / 4)} ${spiceNum(o - A)} ${spiceNum(T)} ${spiceNum(o)}) r=0 td=${spiceNum(td)}`;
    case 'saw': return `PWL(0 ${spiceNum(o - A)} ${spiceNum(T - e)} ${spiceNum(o + A)} ${spiceNum(T)} ${spiceNum(o - A)}) r=0 td=${spiceNum(td)}`;
  }
  return 'DC 0';
}
function spiceDeck() {
  const net = buildNet(), node = i => (i === 0 ? '0' : 'N' + i), name = id => String(id).replace(/[^\w]/g, '_');
  const L = [], models = new Map(), skipped = [], freqs = [];
  const model = (kind, params) => { const body = Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => `${k}=${spiceNum(v)}`).join(' '), key = kind + body;
    if (!models.has(key)) models.set(key, { n: `${kind === 'D' ? 'DM' : kind}${models.size + 1}`, line: `${kind}(${body})` }); return models.get(key).n; };
  for (const e of net.elements) {
    const p = e.p, n = e.n.map(node), id = name(e.id);
    switch (e.type) {
      case 'R': L.push(`R${id} ${n[0]} ${n[1]} ${spiceNum(Math.max(p.R, 1e-6))}`); break;
      case 'SW': L.push(`R${id} ${n[0]} ${n[1]} ${p.closed ? '1m' : '1T'} ; switch ${p.closed ? 'closed' : 'open'}`); break;
      case 'POT': { const R = Math.max(p.R, 1e-3), x = Math.min(Math.max(p.pos, 0), 1); L.push(`R${id}_a ${n[0]} ${n[1]} ${spiceNum(Math.max(R * x, 1e-3))}`, `R${id}_b ${n[1]} ${n[2]} ${spiceNum(Math.max(R * (1 - x), 1e-3))}`); break; }
      case 'C': L.push(`C${id} ${n[0]} ${n[1]} ${spiceNum(p.C)}`); break;
      case 'L': L.push(`L${id} ${n[0]} ${n[1]} ${spiceNum(p.L)}`); break;
      case 'K': L.push(`L${id}_p ${n[0]} ${n[1]} ${spiceNum(p.L1)}`, `L${id}_s ${n[2]} ${n[3]} ${spiceNum(p.L2)}`, `K${id} L${id}_p L${id}_s ${spiceNum(p.k)}`); break;
      case 'VS': { const w = p.wave || { kind: 'dc', offs: 0 }; if (w.kind !== 'dc' && w.freq) freqs.push(w.freq);
        L.push(`V${id} ${id}_i ${n[1]} ${spiceWave(w)}`, `R${id}_int ${n[0]} ${id}_i ${spiceNum(p.Rint)}`);
        if (Number.isFinite(p.Ilim)) L.push(`* note: V${id} has a ${spiceNum(p.Ilim)} A current limit (CC mode) in the lab; SPICE source above is unlimited`); break; }
      case 'IS': if (p.ref) skipped.push(`${e.id} (controlled source)`); else L.push(`I${id} ${n[0]} ${n[1]} DC ${spiceNum(p.I)}`); break;
      case 'D': L.push(`D${id} ${n[0]} ${n[1]} ${model('D', { IS: p.IS, N: p.N || 1, RS: p.RS || null, BV: p.BV || null, IBV: p.BV ? (p.IBV || 1e-3) : null })}`); break;
      case 'Q': L.push(`Q${id} ${n[0]} ${n[1]} ${n[2]} ${model(p.pol > 0 ? 'NPN' : 'PNP', { IS: p.IS, BF: p.BF, BR: p.BR, VAF: p.VAF || null })}`); break;
      case 'M': L.push(`M${id} ${n[0]} ${n[1]} ${n[2]} ${n[2]} ${model(p.pol > 0 ? 'NMOS' : 'PMOS', { LEVEL: 1, VTO: p.pol * p.Vth, KP: p.K, LAMBDA: p.lam || 0 })} W=1 L=1`); break;
      case 'J': L.push(`J${id} ${n[0]} ${n[1]} ${n[2]} ${model(p.pol > 0 ? 'NJF' : 'PJF', { VTO: -Math.abs(p.Vp), BETA: p.Idss / (p.Vp * p.Vp), LAMBDA: p.lam || 0 })}`); break;
      default: skipped.push(`${e.id} (${e.type === 'DEV' ? p.dev : e.type})`);
    }
  }
  const fmin = freqs.length ? Math.min(...freqs) : 0, fmax = freqs.length ? Math.max(...freqs) : 0;
  const tstop = fmin ? 5 / fmin : 10e-3, tstep = fmax ? 1 / (fmax * 200) : tstop / 1000;
  const head = [`* ${IDENT.en.app} — SPICE export`, `* board ${S.board} · project "${String(S.names[S.board]).replace(/[^\w؀-ۿ -]/g, '')}" · ${new Date().toISOString()}`,
    '* node 0 = board ground reference; wires are kept as their lead resistance', '.options temp=26.85 tnom=26.85'];
  const tail = [...[...models.values()].map(m => `.model ${m.n} ${m.line}`), '.op', `.tran ${spiceNum(tstep)} ${spiceNum(tstop)} 0 ${spiceNum(tstep)}`,
    '* for a frequency sweep add "AC 1" to the input source line and use: .ac dec 50 1 1Meg', '.end'];
  if (skipped.length) head.push('* not exported (behavioural lab models — use a vendor SPICE model): ' + skipped.join(', '));
  return { text: [...head, ...L, ...tail].join('\n') + '\n', skipped, nodes: net.N };
}
function exportSpice() {
  if (faultBlocked()) return;
  if (!S.P.comps.length && !S.P.wires.length) { toast(S.lang === 'ar' ? 'البورد فارغ — لا توجد دائرة للتصدير' : 'Board is empty — nothing to export'); return; }
  const d = spiceDeck(), ar = S.lang === 'ar';
  saveFile(`${S.board}_${String(S.names[S.board]).replace(/[^\w؀-ۿ -]/g, '')}.cir`, d.text,
    (ar ? 'Netlist SPICE — يُفتح في ngspice أو LTspice للتحقق المستقل' : 'SPICE netlist — open in ngspice or LTspice for independent verification') + (d.skipped.length ? (ar ? ' · عناصر سلوكية غير مُصدّرة: ' : ' · behavioural parts not exported: ') + d.skipped.length : ''));
}
