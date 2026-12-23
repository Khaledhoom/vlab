// ===== Netlist construction and drawing of parts, wires and probes =====
// Wire types: every lead is a real conductor (resistance from length), so its current can be measured and checked.
const WIRE_TYPES = {
  banana: { ar: 'سلك موز 4mm (Banana)', en: '4 mm banana lead', R: 0.01, Imax: 10, w: 5.5 },
  patch: { ar: 'سلك توصيل Patch cord', en: 'Patch cord', R: 0.015, Imax: 5, w: 4.5 },
  jumper: { ar: 'سلك قفز Jumper', en: 'Jumper wire', R: 0.03, Imax: 1, w: 3, onlyGrid: true },
  ground: { ar: 'سلك أرضي Ground lead', en: 'Ground lead', R: 0.01, Imax: 10, w: 5.5, color: '#1b1b1b' },
  power: { ar: 'سلك قدرة Power lead', en: 'Power lead', R: 0.005, Imax: 20, w: 7 }
};
const WIRE_LEN = { s: { ar: 'قصير 25 سم', en: 'short 25 cm', k: 0.5, sag: 0.1 }, m: { ar: 'متوسط 50 سم', en: 'medium 50 cm', k: 1, sag: 0.18 }, l: { ar: 'طويل 100 سم', en: 'long 100 cm', k: 2, sag: 0.3 } };
function buildNet() {
  const P = S.P, B = BOARDS[S.board], keyOf = id => S.sockMap[id] ? S.sockMap[id].key : null;
  const par = {}, f = k => { if (par[k] == null) par[k] = k; return par[k] === k ? k : (par[k] = f(par[k])); }, uni = (a, b) => { if (a && b) par[f(a)] = f(b); };
  for (const c of P.comps) if (UNION_PARTS[c.type]) for (let k = 1; k < c.pins.length; k++) uni(keyOf(c.pins[0]), keyOf(c.pins[k]));
  const sc = P.inst.SC; const clips = sc.ch.map(c => keyOf(c.clip)).filter(Boolean);
  if (clips.length === 2) uni(clips[0], clips[1]);                 // both probe grounds share the scope chassis
  const idx = {}; let N = 1; idx[f(B.gnd)] = 0;
  const nodeOf = k => { if (k == null) return null; const r = f(k); if (idx[r] == null) idx[r] = N++; return idx[r]; }, nn = () => N++;
  const F = faultActive(), els = [], add = e => { if (e.n.every(x => x != null)) els.push(e); }, obs = [];
  for (const w of P.wires) { const T = WIRE_TYPES[w.type || 'banana'], Lk = WIRE_LEN[w.len || 'm']; add({ id: w.id, type: 'R', n: [nodeOf(keyOf(w.a)), nodeOf(keyOf(w.b))], p: { R: F && F.target === w.id ? FAULT_R : T.R * Lk.k } }); }
  for (const c of P.comps) {
    const D = PARTS[c.type]; if (!D || UNION_PARTS[c.type]) continue;
    const n = c.pins.map(p => nodeOf(keyOf(p)));
    for (const e of faultPartNet(F, c, D, n, nn)) add(e);
  }
  sourceElems(P, B, nodeOf, add);
  const fclk = B.logic ? d5Elems(P, keyOf, nodeOf, add, obs) : 0;
  benchElems(P, nodeOf, add);
  for (const M of ['M1', 'M2', 'M3']) {
    const m = P.inst[M], D = METERS[m.model]; if (m.dial === 'OFF' || !m.red || !m.black) continue;
    const a = nodeOf(keyOf(m.red)), b = nodeOf(keyOf(m.black));
    if (m.jack === 'V') {
      const z = D.zin[m.dial]; if (z) add({ id: M + '_z', type: 'R', n: [a, b], p: { R: z } });
      if (m.dial === 'OHM' || m.dial === 'CONT' || m.dial === 'DIODE') {
        const diode = m.dial === 'DIODE' || (m.model === 'UT139A' && m.sel === 2);
        add({ id: M + '_o', type: 'VS', n: [a, b], p: { wave: { kind: 'dc', offs: OHM_VOC }, Rint: diode ? DIODE_RS : OHM_RS, Ilim: Infinity } });
        obs.push({ key: M + '_O', k: 'I', el: M + '_o' });
      }
      obs.push({ key: M + '_V', k: 'V', a, b });
    } else if (m.fuseOK[m.jack]) {
      add({ id: M + '_sh', type: 'R', n: [a, b], p: { R: ammeterR(m.jack) } });
      obs.push({ key: M + '_I', k: 'I', el: M + '_sh' });
    }
  }
  sc.ch.forEach((c, i) => {        // input loading seen at the probe tip: 1X probe = scope's 1 MΩ, 10X probe = 10 MΩ
    if (!c.tip || !c.clip) return; const a = nodeOf(keyOf(c.tip)), b = nodeOf(keyOf(c.clip));
    add({ id: 'SC' + i, type: 'R', n: [a, b], p: { R: c.probe === 1 ? 1e6 : 10e6 } }); obs.push({ key: 'CH' + i, k: 'V', a, b, full: true });
  });
  const fr = benchFreqs(P);
  if (P.mains) for (const s of B.sources) { if (s.kind === 'ac') fr.push(s.f); if (s.kind === '3ph' && P.src.tp.V > 0) fr.push(P.src.tp.f); if (s.kind === 'gen') fr.push(P.src.gen.fixed1k ? 1000 : P.src.gen.f); }
  for (const c of P.comps) if (c.type === 'XO') fr.push(c.p.f);
  instrBuild(P, keyOf, nodeOf, add, obs, nn, fr.length ? Math.min(...fr) : 50);
  return { N, elements: els, observe: obs, fmax: fr.length ? Math.max(...fr) : 0, fmin: fr.length ? Math.min(...fr) : 0, logic: B.logic ? Math.max(fclk, 1) : 0, nodeOf, keyRoot: f, idx };
}

// ---------- drawing ----------
function compGeom(c) { return c.pins.map(p => S.sockMap[p]).filter(Boolean); }
const MOD_FILL = { D: 'url(#gModT)', Z: 'url(#gModT)', PD: 'url(#gModT)', J: '#8e949b', FUSE: '#f5f0dc', CB: '#3b4048' };
function glyph(D, c, k, st) {
  switch (D.sym) {
    case 'R': { const bands = c && (c.type === 'R' || c.type === 'RMF') ? colorBands(c.p.R) : null;
      if (bands) return `<rect x="${-k * 0.7}" y="-7" width="${k * 1.4}" height="14" rx="5" fill="${c.type === 'RMF' ? '#8fb8d8' : '#d9c8a4'}" stroke="#776"/>` + bands.map((col, i) => `<rect x="${-k * 0.55 + i * k * 0.32}" y="-7" width="${k * 0.14}" height="14" fill="${col}"/>`).join('');
      return `<path d="M${-k} 0H${-k * 0.55}M${k * 0.55} 0H${k}" ${st}/><rect x="${-k * 0.55}" y="-6" width="${k * 1.1}" height="12" ${st}/>`; }
    case 'RV': return `<path d="M${-k} 0H${-k * 0.55}M${k * 0.55} 0H${k}" ${st}/><rect x="${-k * 0.55}" y="-6" width="${k * 1.1}" height="12" ${st}/><path d="M-12 10L12 -12M7 -12h5v5" ${st}/>`;
    case 'TH': return `<path d="M${-k} 0H${-k * 0.55}M${k * 0.55} 0H${k}" ${st}/><rect x="${-k * 0.55}" y="-6" width="${k * 1.1}" height="12" ${st}/><path d="M-14 10l6 0 16 -20" ${st}/>`;
    case 'LDR': return `<path d="M${-k} 0H${-k * 0.55}M${k * 0.55} 0H${k}" ${st}/><rect x="${-k * 0.55}" y="-6" width="${k * 1.1}" height="12" ${st}/><path d="M-10 -18l6 8M0 -18l6 8" stroke="#e0a000" stroke-width="1.8"/>`;
    case 'C': return `<path d="M${-k} 0H-4M-4 -9V9M4 -9V9M4 0H${k}" ${st}/>`;
    case 'CV': return `<path d="M${-k} 0H-4M-4 -9V9M4 -9V9M4 0H${k}M-12 10L12 -12M7 -12h5v5" ${st}/>`;
    case 'CE': return `<path d="M${-k} 0H-4M-4 -9V9M7 -9Q2 0 7 9M3 0H${k}" ${st}/><text x="-14" y="-6" font-size="11" fill="#111">+</text>`;
    case 'L': return `<path d="M${-k} 0H-12a4 4 0 0 1 8 0a4 4 0 0 1 8 0a4 4 0 0 1 8 0H${k}" ${st}/>`;
    case 'LFE': return `<path d="M${-k} 0H-12a4 4 0 0 1 8 0a4 4 0 0 1 8 0a4 4 0 0 1 8 0H${k}M-12 -7H12M-12 -10H12" ${st}/>`;
    case 'D': case 'Z': case 'LED': case 'PD': return `<path d="M${-k} 0H${k}M-6 -8L6 0L-6 8Z" ${st}/><path d="${D.sym === 'Z' ? 'M4 -10L6 -8V8L8 10' : 'M6 -9V9'}" ${st}/>` + (D.sym === 'LED' ? `<path d="M0 -10l6 -7M5 -10l6 -7" stroke="${(c && c.p.col) || D.p.col || '#d00'}" stroke-width="1.8"/>` : D.sym === 'PD' ? `<path d="M8 -18l-6 7M14 -18l-6 7" stroke="#e0a000" stroke-width="1.8"/>` : '');
    case 'SW': case 'PB': { const cl = c && c.p.closed; return (cl ? `<path d="M${-k} 0H${k}" ${st}/>` : `<path d="M${-k} 0H-8L7 -9M8 0H${k}" ${st}/>`) + `<circle cx="-8" r="2.5" fill="#111"/><circle cx="8" r="2.5" fill="#111"/>` + (D.sym === 'PB' ? `<path d="M0 -6V-14M-5 -14H5" ${st}/>` : ''); }
    case 'FUSE': return `<rect x="${-k * 0.6}" y="-6" width="${k * 1.2}" height="12" rx="6" ${st}/><path d="M${-k} 0H${k}" stroke="${c && c.p.blown ? '#c62828' : '#111'}" stroke-width="1.6" ${c && c.p.blown ? 'stroke-dasharray="3 3"' : ''}/>`;
    case 'CB': return `<path d="M${-k} 0H-8M8 0H${k}M-8 0L6 -8" stroke="#fff" stroke-width="2.2" fill="none"/><text y="12" font-size="8" fill="#fff" text-anchor="middle">${c && c.p.blown ? 'TRIP' : 'ON'}</text>`;
    case 'J': return '';
  }
  return '';
}
// parts as they look in the owners' photos, drawn along the lead (x) axis, centred: used on the breadboard of Board 4
function realBody(c, D, len, p, sel) {
  const t = c.type, S2 = sel.includes('#00e5ff') ? sel : 'stroke="rgba(0,0,0,.55)" stroke-width="1"';
  if (t === 'R' || t === 'RMF') {
    const L = Math.min(len * 0.72, p * 2.6), H = p * 0.62, bands = colorBands(c.p.R); if (!bands) return '';
    return `<rect x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="${H / 2}" fill="${t === 'RMF' ? '#8fb8d8' : '#e3cfa4'}" ${S2} filter="url(#fSh)"/><rect x="${-L / 2 + 3}" y="${-H / 2 + 1.5}" width="${L - 6}" height="${H * 0.28}" rx="${H * 0.14}" fill="#fff" opacity=".35"/>` +
      bands.map((col, i) => `<rect x="${-L * 0.36 + i * L * 0.2 + (i === bands.length - 1 ? L * 0.08 : 0)}" y="${-H / 2}" width="${L * 0.08}" height="${H}" fill="${col}"/>`).join('');
  }
  if (t === 'CE' || t === 'CT') {                    // radial part standing up: seen from above, with the − stripe on the − lead's side
    const r = p * (t === 'CT' ? 0.55 : 0.9), id = 'rb' + c.id.replace(/\W/g, '');
    return `<clipPath id="${id}"><circle r="${r}"/></clipPath><circle r="${r}" fill="${t === 'CT' ? '#d9a400' : '#22408f'}" ${S2} filter="url(#fSh)"/>` +
      `<rect x="${r * 0.35}" y="${-r}" width="${r}" height="${2 * r}" fill="${t === 'CT' ? '#7a5a00' : '#9aa3b5'}" clip-path="url(#${id})"/><text x="${r * 0.68}" y="4" font-size="${r * 0.7}" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">−</text>` +
      (t === 'CE' ? `<path d="M${-r * 0.45} 0H${r * 0.1}M${-r * 0.17} ${-r * 0.28}V${r * 0.28}" stroke="#c9d1e6" stroke-width="1.2"/>` : '');
  }
  if (t === 'CC' || t === 'CM') return `<ellipse rx="${p * 0.62}" ry="${p * 0.5}" fill="${t === 'CM' ? '#a06a3a' : '#d9822b'}" ${S2} filter="url(#fSh)"/><text y="3" font-size="${p * 0.42}" text-anchor="middle" fill="#3a1d00" font-family="Arial" font-weight="700">${capCode(c.p.C)}</text>`;
  if (t === 'CF') return `<rect x="${-p * 0.75}" y="${-p * 0.45}" width="${p * 1.5}" height="${p * 0.9}" rx="3" fill="#c8a21b" ${S2} filter="url(#fSh)"/><text y="3" font-size="${p * 0.4}" text-anchor="middle" fill="#3a2a00" font-family="Arial" font-weight="700">${capCode(c.p.C)}</text>`;
  if (D.sym === 'D' || D.sym === 'Z') {                // axial: black epoxy with a silver band, or orange glass with a black band, band at the cathode (K, +x)
    const glass = D.sym === 'Z' || t === 'D4148' || t === 'DAA118' || t === 'DGE', L = Math.min(len * 0.5, p * (glass ? 1.2 : 1.5)), H = p * (glass ? 0.42 : 0.55);
    return `<rect x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="${H * 0.35}" fill="${glass ? '#e8743b' : '#1c1c1c'}" ${S2} filter="url(#fSh)"/>` + (glass ? `<rect x="${-L / 2 + 2}" y="${-H / 2 + 1}" width="${L - 4}" height="${H * 0.3}" rx="1" fill="#fff" opacity=".4"/>` : '') +
      `<rect x="${L / 2 - L * 0.22}" y="${-H / 2}" width="${L * 0.12}" height="${H}" fill="${glass ? '#111' : '#cfcfcf'}"/>`;
  }
  return '';
}
function capCode(C) { const pf = Math.round(C * 1e12); if (pf < 100) return String(pf); const e = String(pf).length - 2; return String(pf).slice(0, 2) + Math.min(e, 9); }   // 100 nF → 104
function to220(c, pts, p, sel) {                     // TO-220 regulator standing in the breadboard: body and metal tab behind the leads
  const a = pts[0], b = pts[pts.length - 1], ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, span = Math.hypot(b.x - a.x, b.y - a.y);
  const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, w = Math.max(span + p * 0.9, p * 2.6), S2 = sel.includes('#00e5ff') ? sel : 'stroke="#000" stroke-width="1"';
  const name = c.type.replace(/^U/, '');
  return `<g transform="translate(${cx} ${cy}) rotate(${ang})"><rect x="${-w / 2}" y="${-p * 1.95}" width="${w}" height="${p * 0.95}" rx="2" fill="#c3c7cc" ${S2}/><circle cy="${-p * 1.5}" r="${p * 0.24}" fill="#555"/>` +
    `<rect x="${-w / 2}" y="${-p * 1.05}" width="${w}" height="${p * 0.95}" rx="2" fill="#1b1b1b" ${S2} filter="url(#fSh)"/><text y="${-p * 0.42}" font-size="${p * 0.5}" text-anchor="middle" fill="#ddd" font-family="Arial" font-weight="700">${name}</text></g>`;
}
function drawPart(c, pts, selected, opts = {}) {
  const D = PARTS[c.type], pitch = opts.pitch || BOARDS[S.board].pitch, sel = selected ? `stroke="#00e5ff" stroke-width="4"` : `stroke="#222" stroke-width="1.5"`;
  const lead = (a, b) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#7a6320" stroke-width="6"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#e1bf5a" stroke-width="2.5"/>`;
  const seat = p => { if (p.kind === 'bb') return `<circle cx="${p.x}" cy="${p.y}" r="3.1" fill="#2a2208" stroke="#7a6320" stroke-width="1"/><circle cx="${p.x}" cy="${p.y}" r="1.3" fill="#f3d77a"/>`;   // a lead going down into a breadboard hole
    const r = holeR(p) * 0.8;   // a jack takes the part's 4 mm plug, seated inside the socket ring
    return `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#9aa0a8" stroke="rgba(0,0,0,.6)" stroke-width="1.2"/><circle cx="${p.x}" cy="${p.y}" r="${r}" fill="url(#gPlug)"/><circle cx="${p.x}" cy="${p.y}" r="${r * 0.36}" fill="rgba(0,0,0,.45)"/>`; };
  const live = !opts.preview && S.last && S.last.el[c.id], dark = BOARDS[S.board].theme === 'blue';
  let h = '';
  if (pts.length === 2) {
    const [a, b] = pts, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, bw = Math.min(len * 0.78, pitch * 2.6), bh = pitch * 0.62;
    const fill = MOD_FILL[D.sym] || (c.type === 'R2W' || c.type === 'RWW' ? 'url(#gModK)' : D.sym === 'LED' ? '#fde7e7' : 'url(#gMod)');
    const real = a.kind === 'bb' && b.kind === 'bb' ? realBody(c, D, len, pitch, sel) : '';   // on the breadboard: the part itself, as in the owners' photos
    if (real) h += lead(a, b) + `<g transform="translate(${mx} ${my}) rotate(${ang})">${real}</g>`;
    else h += lead(a, b) + `<g transform="translate(${mx} ${my}) rotate(${ang})"><rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" rx="6" fill="${fill}" ${sel} filter="url(#fSh)"/><rect x="${-bw / 2 + 3}" y="${-bh / 2 + 2}" width="${bw - 6}" height="${bh * 0.28}" rx="4" fill="#fff" opacity=".35"/>`;
    const k = Math.min(bw, pitch * 1.6) / 2, ink = fill === 'url(#gModK)' ? '#fff' : '#111';
    if (!real) h += glyph(D, c, k, `stroke="${ink}" stroke-width="2.2" fill="none"`) + '</g>';
    if (D.sym === 'LED' && live && live.Imean > 1e-4) { const br = Math.min(1, live.Imean / 0.012); h += `<circle cx="${mx}" cy="${my}" r="${pitch * (0.5 + 0.6 * br)}" fill="${c.p.col}" opacity="${0.25 + 0.5 * br}" filter="url(#fGlow)"/>`; }
    const lbl = valueLabel(c); if (lbl) h += `<text x="${mx}" y="${my - bh / 2 - 5}" font-size="11" text-anchor="middle" fill="${dark ? '#fff' : '#111'}" font-family="Arial" paint-order="stroke" stroke="${dark ? '#2f63b5' : '#fff'}" stroke-width="3">${lbl}</text>`;
    pts.forEach((p, i) => { if (D.pins[i] !== '1' && D.pins[i] !== '2') h += `<text x="${p.x + 9}" y="${p.y + 20}" font-size="11" font-weight="700" font-family="Arial" fill="#ffb300" paint-order="stroke" stroke="#000" stroke-width="3">${D.pins[i]}</text>`; });
  } else if (D.sym === 'REG' && pts.length === 3 && pts.every(p => p.kind === 'bb')) {
    h += to220(c, pts, pitch, sel);
    pts.forEach((p, i) => h += `<text x="${p.x + 8}" y="${p.y + 16}" font-size="10" font-weight="700" font-family="Arial" fill="#ffb300" paint-order="stroke" stroke="#000" stroke-width="3">${D.pins[i]}</text>`);
  } else {
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), cx = xs.reduce((a, b) => a + b) / pts.length, cy = ys.reduce((a, b) => a + b) / pts.length;
    const big = pts.length > 3, w = big ? Math.max(Math.max(...xs) - Math.min(...xs) - pitch * 0.4, pitch * 1.6) : pitch * 1.1, hh = big ? Math.max(Math.max(...ys) - Math.min(...ys) - pitch * 0.9, pitch * 1.0) : pitch * 0.85;
    pts.forEach(p => h += lead({ x: cx + Math.max(-w / 2, Math.min(w / 2, p.x - cx)), y: cy + Math.max(-hh / 2, Math.min(hh / 2, p.y - cy)) }, p));
    const body = D.sym === 'NPN' || D.sym === 'PNP' || D.sym === 'NMOS' || D.sym === 'PMOS' || D.sym === 'JFET' || D.sym === 'IGBT' || D.sym === 'PT';
    h += `<rect x="${cx - w / 2}" y="${cy - hh / 2}" width="${w}" height="${hh}" rx="7" fill="${big ? 'url(#gModK)' : 'url(#gMod)'}" ${sel} filter="url(#fSh)"/>`;
    if (body) h += `<path d="M${cx - w * 0.3} ${cy - hh * 0.32}h${w * 0.6}a${hh * 0.32} ${hh * 0.32} 0 0 1 0 ${hh * 0.64}h-${w * 0.6}z" fill="#202327"/>`;
    if (big) h += `<circle cx="${cx - w / 2 + 8}" cy="${cy - hh / 2 + 8}" r="3" fill="#555"/>`;
    const name = { POT: 'POT', RDIV: 'DIV' }[c.type] || c.type.replace(/^N(\d)/, '2N$1').replace(/^U/, '').replace(/^G(\d+)$/, '74HC$1');
    h += `<text x="${cx}" y="${cy + (body ? hh * 0.5 + 11 : 4)}" font-size="${big ? 11 : 9}" text-anchor="middle" font-family="Arial" font-weight="700" fill="${big ? '#eee' : '#111'}">${name}</text>`;
    if (big && D.sym !== 'IC') h += `<text x="${cx}" y="${cy + 18}" font-size="9" text-anchor="middle" font-family="Arial" fill="#bbb">${D.sym}</text>`;
    pts.forEach((p, i) => h += `<text x="${p.x + 8}" y="${p.y - 9}" font-size="11" font-weight="700" font-family="Arial" fill="#ffb300" paint-order="stroke" stroke="#000" stroke-width="3">${D.pins[i]}</text>`);
    const lbl = valueLabel(c); if (lbl) h += `<text x="${cx}" y="${cy - hh / 2 - 6}" font-size="11" text-anchor="middle" fill="${dark ? '#fff' : '#111'}" font-family="Arial" paint-order="stroke" stroke="${dark ? '#2f63b5' : '#fff'}" stroke-width="3">${lbl}</text>`;
    if (c.type === 'MOTOR' && live && live.rpm) h += `<text x="${cx}" y="${cy + hh / 2 + 16}" font-size="11" text-anchor="middle" fill="#ffd166" font-family="Arial" paint-order="stroke" stroke="#000" stroke-width="3">${Math.round(live.rpm)} rpm</text>`;
  }
  if (!opts.preview) pts.forEach(p => { if (p.kind) h += seat(p); });
  if (c.type === 'LAMP' && live && live.th > 0.02) { const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length; h += `<circle cx="${cx}" cy="${cy}" r="${pitch * (0.6 + 0.8 * Math.min(live.th, 1))}" fill="#ffd35a" opacity="${0.2 + 0.6 * Math.min(live.th, 1)}" filter="url(#fGlow)"/>`; }
  return h;
}
function compSVG(c, selected) { const pts = compGeom(c); return pts.length === c.pins.length ? `<g class="comp" data-id="${c.id}">${drawPart(c, pts, selected)}</g>` : ''; }
function defaultOffsets(n, pitch) {
  if (n === 2) return [[0, 0], [pitch * 2, 0]];
  if (n === 3) return [[0, 0], [pitch, pitch], [pitch * 2, 0]];
  const top = Math.ceil(n / 2); return Array.from({ length: n }, (_, i) => i < top ? [i * pitch, 0] : [(i - top) * pitch, pitch * 2]);
}
function partPreview(type) {
  const D = PARTS[type], n = D.pins.length, pitch = n > 3 ? 26 : 40, off = defaultOffsets(n, pitch), w = Math.max(...off.map(o => o[0])), h = Math.max(...off.map(o => o[1]));
  const pts = off.map(([x, y]) => ({ x: x - w / 2, y: y - h / 2 }));
  return drawPart({ id: 'pv', type, pins: D.pins, p: D.p }, pts, false, { preview: true, pitch });
}
function valueLabel(c) {
  const p = c.p;
  switch (PARTS[c.type].sym) {
    case 'R': return fmtSI(p.R, 'Ω'); case 'POT': return c.type === 'RDIV' ? `${fmtSI(p.R1, 'Ω')}/${fmtSI(p.R2, 'Ω')}` : fmtSI(p.R, 'Ω'); case 'RV': return fmtSI(p.Rmax * p.pos, 'Ω');
    case 'TH': return `${fmtSI(sensorR(c), 'Ω')} @${p.T}°C`; case 'LDR': return `${fmtSI(sensorR(c), 'Ω')} @${p.lux} lx`;
    case 'C': case 'CE': return fmtSI(p.C, 'F'); case 'CV': return fmtSI(p.Cmin + (p.Cmax - p.Cmin) * p.pos, 'F'); case 'L': case 'LFE': return fmtSI(p.L != null ? p.L : p.Lmax * p.pos, 'H');
    case 'Z': return (c.type === 'VREF' ? '' : 'Vz ') + p.BV + 'V'; case 'D': return c.type.startsWith('D4') && c.type !== 'D4148' ? '1N' + c.type.slice(1) : { D4148: '1N4148', DGE: 'Ge', DSCH: 'SS', DFR: 'FR107' }[c.type] || '';
    case 'SW': case 'PB': return p.closed ? 'ON' : 'OFF'; case 'SPDT': return p.closed ? '→B' : '→A'; case 'FUSE': case 'CB': return (p.blown ? '✖ ' : '') + p.In + 'A';
    case 'XF': return p.ratio + ':1'; case 'PT': return p.lux + ' lx'; case 'IC': return c.type === 'LM35' ? p.T + '°C' : c.type === 'XO' ? fmtSI(p.f, 'Hz') : '';
  }
  return '';
}
function wirePath(w, rev) {                        // the lead's curve from end a to end b (or back)
  const a = S.sockMap[w.a], b = S.sockMap[w.b], Lk = WIRE_LEN[w.len || 'm'];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, sag = Math.min(90, Lk.sag * len) + (w.bend || 0);
  const cx = (a.x + b.x) / 2 - dy / len * sag, cy = (a.y + b.y) / 2 + dx / len * sag;
  return rev ? `M${b.x} ${b.y} Q${cx} ${cy} ${a.x} ${a.y}` : `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`;
}
function wireSVG(w, selected) {
  const a = S.sockMap[w.a], b = S.sockMap[w.b]; if (!a || !b) return '';
  const T = WIRE_TYPES[w.type || 'banana'], d = wirePath(w);
  // each end fits its hole: a pin in a breadboard hole, a plug no wider than the jack it sits in
  const plug = p => { const r = Math.min(T.w * 2, holeR(p) * 11 / 9.5); return w.type === 'jumper' || p.kind === 'bb' ? `<rect x="${p.x - 3.5}" y="${p.y - 3.5}" width="7" height="7" rx="1" fill="#222" stroke="${w.color}" stroke-width="1.2"/>` : `<g><circle cx="${p.x}" cy="${p.y + 2}" r="${r + 1}" fill="#000" opacity=".35"/><circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${w.color}" stroke="rgba(0,0,0,.65)" stroke-width="1.5"/><circle cx="${p.x}" cy="${p.y}" r="${r}" fill="url(#gPlug)"/><circle cx="${p.x}" cy="${p.y}" r="${r * 0.36}" fill="rgba(0,0,0,.45)"/></g>`; };
  const tw = a.kind === 'bb' || b.kind === 'bb' ? Math.min(T.w, 3) : T.w;   // a breadboard takes thin hook-up wire
  return `<g class="wire" data-id="${w.id}"><path d="${d}" transform="translate(1 2)" stroke="#000" stroke-width="${tw + 2}" fill="none" opacity=".22" stroke-linecap="round"/><path d="${d}" stroke="${selected ? '#4b8dff' : 'rgba(0,0,0,.55)'}" stroke-width="${selected ? tw + 4.5 : tw + 2}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${w.color}" stroke-width="${tw}" fill="none" stroke-linecap="round"/><path d="${d}" transform="translate(-1 -1.5)" stroke="#fff" stroke-width="1.4" fill="none" opacity=".28" stroke-linecap="round"/>`
    + plug(a) + plug(b) + `<path d="${d}" stroke="transparent" stroke-width="18" fill="none"/></g>`;
}
// Current flow while the simulation runs: dots move along each lead and two-lead part in the direction of conventional
// current (+ to −), faster for larger currents; with AC (no steady direction) they swing back and forth. From the
// simulated currents of the latest window; nothing is drawn below 10 µA.
function flowUpdate() {
  const g = document.getElementById('gFlow'); if (!g) return;
  const d = S.last; if (!S.running || !d || !store.get('flow', true) || faultActive()) { g.innerHTML = ''; return; }
  const one = (path, st) => {
    if (!st) return '';
    const I = Math.abs(st.Imean), ac = st.Irms > 1e-5 && I < 0.3 * st.Irms, mag = ac ? st.Irms : I; if (mag < 1e-5) return '';
    const dur = Math.max(0.25, Math.min(2.4, 1.2 - 0.35 * Math.log10(mag / 1e-3)));
    return `<path class="flow${ac ? ' ac' : ''}" style="--d:${dur.toFixed(2)}s" d="${path(!ac && st.Imean < 0)}"/>`;
  };
  let h = '';
  for (const w of S.P.wires) if (S.sockMap[w.a] && S.sockMap[w.b]) h += one(r => wirePath(w, r), d.el[w.id]);
  for (const c of S.P.comps) { const p = compGeom(c); if (p.length === 2) h += one(r => { const [a, b] = r ? [p[1], p[0]] : p; return `M${a.x} ${a.y} L${b.x} ${b.y}`; }, d.el[c.id]); }
  g.innerHTML = h;
}
function toggleFlow() { store.set('flow', !store.get('flow', true)); renderFlowBtn(); flowUpdate(); }
function renderFlowBtn() { const b = document.getElementById('bFlow'); if (!b) return; const on = store.get('flow', true); b.classList.toggle('on', on); b.textContent = (S.lang === 'ar' ? 'مسار التيار' : 'Current flow') + (on ? ' ✓' : ''); b.title = S.lang === 'ar' ? 'نقاط تتحرك باتجاه التيار الاصطلاحي (من + إلى −)، أسرع كلما زاد التيار؛ وتتأرجح مع التيار المتردد' : 'Dots move with conventional current (+ to −), faster for larger currents; they swing with AC'; }
function probesSVG() {
  const I = S.P.inst, out = [];
  const mk = (sid, col, tag) => { const s = S.sockMap[sid]; if (!s) return; out.push(`<g class="probe"><path d="M${s.x} ${s.y} l-6 -22 h12 z" fill="${col}" stroke="#000"/><rect x="${s.x - 19}" y="${s.y - 40}" width="38" height="16" rx="4" fill="${col}" stroke="#000"/><text x="${s.x}" y="${s.y - 28}" font-size="9.5" text-anchor="middle" fill="${col === '#111' || col === '#212121' ? '#fff' : '#000'}" font-family="Arial" font-weight="700">${tag}</text></g>`); };
  ['M1', 'M2', 'M3'].forEach(M => { mk(I[M].red, '#e53935', M + '+'); mk(I[M].black, '#111', M + ' COM'); });
  I.SC.ch.forEach((c, i) => { mk(c.tip, i ? '#29b6f6' : '#fdd835', 'CH' + (i + 1)); mk(c.clip, '#111', '⏚' + (i + 1)); });
  for (const x of (I.X || [])) { const D = INSTR[x.kind]; D.probes.forEach(([k, l, c]) => mk(x.pr[k], c, `${x.id} ${l}`));
    if (x.kind === 'clamp' && x.target) { const c = S.P.comps.find(c => c.id === x.target), w = S.P.wires.find(w => w.id === x.target), pts = c ? compGeom(c) : w ? [S.sockMap[w.a], S.sockMap[w.b]] : [];
      if (pts.length) { const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length; out.push(`<g class="probe"><circle cx="${cx}" cy="${cy}" r="16" fill="none" stroke="#ff9800" stroke-width="5"/><text x="${cx}" y="${cy - 22}" font-size="10" text-anchor="middle" fill="#ff9800" font-family="Arial" font-weight="700" paint-order="stroke" stroke="#000" stroke-width="3">${x.id}</text></g>`); } } }
  return out.join('');
}
