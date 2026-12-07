// ===== Schematic renderer (IEC-style symbols on a 40 px grid). Elements carry an optional step index s for the walkthrough =====
const U = 40;
function schSVG(els, upto = Infinity, opts = {}) {
  const pts = []; els.forEach(e => { ['a', 'b', 'at'].forEach(k => e[k] && pts.push(e[k])); (e.w || []).forEach(p => pts.push(p)); });
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs) - 1.6, y0 = Math.min(...ys) - 1.4, x1 = Math.max(...xs) + 1.6, y1 = Math.max(...ys) + 1.4;
  const ink = opts.ink || '#1d2733', act = '#1f6feb';
  const shown = els.filter(e => (e.s || 0) <= upto), cur = upto === Infinity ? -1 : upto;
  const body = shown.map(e => schEl(e, (e.s || 0) === cur ? act : ink)).join('');
  return `<svg viewBox="${x0 * U} ${y0 * U} ${(x1 - x0) * U} ${(y1 - y0) * U}" class="sch" xmlns="http://www.w3.org/2000/svg"><rect x="${x0 * U}" y="${y0 * U}" width="${(x1 - x0) * U}" height="${(y1 - y0) * U}" fill="#fff"/>${body}</svg>`;
}
function schEl(e, c) {
  const st = `stroke="${c}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"`, T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 13}" fill="${o.c || c}" text-anchor="${o.a || 'middle'}" font-family="Arial" font-weight="${o.w || 600}">${s}</text>`;
  if (e.w) return `<path d="${e.w.map((p, i) => (i ? 'L' : 'M') + p[0] * U + ' ' + p[1] * U).join('')}" ${st}/>`;
  if (e.t === 'DOT') return `<circle cx="${e.at[0] * U}" cy="${e.at[1] * U}" r="4.5" fill="${c}"/>`;
  if (e.t === 'GND') { const [x, y] = e.at.map(v => v * U); return `<path d="M${x} ${y}v10M${x - 13} ${y + 10}h26M${x - 8} ${y + 16}h16M${x - 3} ${y + 22}h6" ${st}/>`; }
  if (e.t === 'TXT') return T(e.at[0] * U, e.at[1] * U, e.l, { a: e.al || 'middle', fs: e.fs || 13 });
  if (e.t === 'PRB') { const [x, y] = e.at.map(v => v * U), col = e.l === 'CH2' ? '#0288d1' : '#c79a00'; return `<circle cx="${x}" cy="${y}" r="5" fill="${col}"/><path d="M${x} ${y}l14 -14h34" stroke="${col}" stroke-width="2" fill="none"/><text x="${x + 50}" y="${y - 10}" font-size="12" fill="${col}" font-family="Arial" font-weight="700">${e.l}</text>`; }
  if (e.t === 'NPN' || e.t === 'PNP' || e.t === 'NMOS') {
    const [x, y] = e.at.map(v => v * U), h = U;
    let g = `<circle cx="${x + 6}" cy="${y}" r="${h * 0.62}" ${st}/>`;
    if (e.t === 'NMOS') g += `<path d="M${x - h} ${y}H${x - 12}M${x - 12} ${y - 14}V${y + 14}M${x - 5} ${y - 18}V${y + 18}M${x - 5} ${y - 12}H${x + h * 0.5}V${y - h}M${x - 5} ${y + 12}H${x + h * 0.5}V${y + h}M${x - 5} ${y + 12}l10 -5v10z" ${st}/>` + T(x - h, y - 8, 'G', { fs: 11, a: 'start' }) + T(x + h * 0.5 + 6, y - h + 12, 'D', { fs: 11, a: 'start' }) + T(x + h * 0.5 + 6, y + h - 4, 'S', { fs: 11, a: 'start' });
    else { const pnp = e.t === 'PNP'; g += `<path d="M${x - h} ${y}H${x - 8}M${x - 8} ${y - 16}V${y + 16}M${x - 8} ${y - 7}L${x + h * 0.5} ${y - h * 0.6}V${y - h}M${x - 8} ${y + 7}L${x + h * 0.5} ${y + h * 0.6}V${y + h}" ${st}/>`;
      g += pnp ? `<path d="M${x - 6} ${y + 9}l9 -1l-4 8z" fill="${c}"/>` : `<path d="M${x + h * 0.5} ${y + h * 0.6}l-11 -2l5 -7z" fill="${c}"/>`;
      g += T(x - h, y - 8, 'B', { fs: 11, a: 'start' }) + T(x + h * 0.5 + 6, y - h + 12, pnp ? 'E' : 'C', { fs: 11, a: 'start' }) + T(x + h * 0.5 + 6, y + h - 4, pnp ? 'C' : 'E', { fs: 11, a: 'start' }); }
    return g + (e.l ? T(x - h * 0.2, y - h * 0.8, e.l, { fs: 12 }) : '');
  }
  if (e.t === 'OA') { const [x, y] = e.at.map(v => v * U); return `<path d="M${x - U * 0.7} ${y - U}L${x + U * 0.8} ${y}L${x - U * 0.7} ${y + U}Z M${x - U} ${y - U * 0.5}H${x - U * 0.7}M${x - U} ${y + U * 0.5}H${x - U * 0.7}M${x + U * 0.8} ${y}H${x + U}" ${st}/>` + T(x - U * 0.52, y - U * 0.38, '−', { fs: 16 }) + T(x - U * 0.52, y + U * 0.62, '+', { fs: 14 }) + (e.l ? T(x, y + U * 1.35, e.l, { fs: 12 }) : ''); }
  if (e.t === 'GATE') {
    const [x, y] = e.at.map(v => v * U), g = e.g, inv = /^N|XNOR/.test(g) && g !== 'NOT' ? true : g === 'NOT', base = g.replace(/^N(?!OT)/, '').replace('XNOR', 'XOR');
    let s = '';
    if (g === 'NOT') s = `<path d="M${x - U * 0.6} ${y - U * 0.55}L${x + U * 0.5} ${y}L${x - U * 0.6} ${y + U * 0.55}Z M${x - U} ${y}H${x - U * 0.6}" ${st}/>`;
    else if (base === 'AND') s = `<path d="M${x - U * 0.6} ${y - U * 0.6}H${x}A${U * 0.6} ${U * 0.6} 0 0 1 ${x} ${y + U * 0.6}H${x - U * 0.6}Z" ${st}/>`;
    else s = `<path d="M${x - U * 0.6} ${y - U * 0.6}Q${x + U * 0.2} ${y - U * 0.6} ${x + U * 0.6} ${y}Q${x + U * 0.2} ${y + U * 0.6} ${x - U * 0.6} ${y + U * 0.6}Q${x - U * 0.35} ${y} ${x - U * 0.6} ${y - U * 0.6}Z" ${st}/>` + (base === 'XOR' ? `<path d="M${x - U * 0.75} ${y - U * 0.6}Q${x - U * 0.5} ${y} ${x - U * 0.75} ${y + U * 0.6}" ${st}/>` : '');
    if (g !== 'NOT') s += `<path d="M${x - U} ${y - U * 0.35}H${x - U * 0.5}M${x - U} ${y + U * 0.35}H${x - U * 0.5}" ${st}/>`;
    const ox = g === 'NOT' ? x + U * 0.5 : base === 'AND' ? x + U * 0.6 : x + U * 0.6;
    s += inv ? `<circle cx="${ox + 5}" cy="${y}" r="5" ${st}/><path d="M${ox + 10} ${y}H${x + U}" ${st}/>` : `<path d="M${ox} ${y}H${x + U}" ${st}/>`;
    return s + T(x, y + U * 0.95, g, { fs: 11 });
  }
  if (e.t === 'BLK') {
    const [x, y] = e.at.map(v => v * U), w = e.wd * U, h = e.ht * U;
    let s = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" ${st}/>` + T(x, y + 4, e.l, { fs: 12 });
    (e.pins || []).forEach(p => { const [px, py] = p.at.map(v => v * U), ins = px < x - w / 2 + 1 ? 1 : px > x + w / 2 - 1 ? -1 : 0, vy = py < y - h / 2 + 1 ? 1 : py > y + h / 2 - 1 ? -1 : 0;
      s += T(px + ins * 6 + (vy ? 0 : ins * 10), py + 4 + vy * 12, p.l, { fs: 10, a: ins > 0 ? 'start' : ins < 0 ? 'end' : 'middle' }); });
    return s;
  }
  if (e.t === 'XF') { const [x, y] = e.at.map(v => v * U); const coil = (cx, d) => `<path d="M${cx} ${y - U}${[0, 1, 2, 3].map(() => `a${U * 0.25} ${U * 0.25} 0 0 ${d} 0 ${U * 0.5}`).join('')}" ${st}/>`; return coil(x - 12, 1) + coil(x + 12, 0) + `<path d="M${x - 3} ${y - U}V${y + U}M${x + 3} ${y - U}V${y + U}" ${st}/>` + (e.l ? T(x, y - U - 8, e.l, { fs: 12 }) : ''); }
  // two-terminal symbol between a and b
  const [ax, ay] = e.a.map(v => v * U), [bx, by] = e.b.map(v => v * U), L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI, hl = 22;
  const lead = `<path d="M${-L / 2} 0H${-hl}M${hl} 0H${L / 2}" ${st}/>`;
  let g = '';
  switch (e.t) {
    case 'R': case 'LDR': case 'NTC': g = `<path d="M${-hl} 0l4 -8l7 16l7 -16l7 16l7 -16l7 16l5 -8" ${st}/>` + (e.t === 'LDR' ? `<path d="M-14 -24l8 10M0 -24l8 10" ${st}/>` : e.t === 'NTC' ? `<path d="M-16 14L16 -14H24" ${st}/>` : ''); break;
    case 'POT': g = `<path d="M${-hl} 0l4 -8l7 16l7 -16l7 16l7 -16l7 16l5 -8M0 -26V-12M-5 -17l5 5 5 -5" ${st}/>`; break;
    case 'C': g = `<path d="M${-hl} 0H-5M-5 -14V14M5 -14V14M5 0H${hl}" ${st}/>`; break;
    case 'CE': g = `<path d="M${-hl} 0H-5M-5 -14V14M9 -14Q2 0 9 14M5 0H${hl}" ${st}/>` + `<text x="-16" y="-8" font-size="12" fill="${c}" transform="rotate(${-ang} -16 -12)">+</text>`; break;
    case 'L': g = `<path d="M${-hl} 0${[0, 1, 2, 3].map(() => 'a5.5 5.5 0 0 1 11 0').join('')}" ${st}/>`; break;
    case 'D': case 'Z': case 'LED': g = `<path d="M${-hl} 0H-9M-9 -10L9 0L-9 10Z" ${st}/><path d="${e.t === 'Z' ? 'M5 -12L9 -10V10L13 12' : 'M9 -11V11'}M9 0H${hl}" ${st}/>` + (e.t === 'LED' ? `<path d="M0 -14l7 -9M7 -14l7 -9" ${st}/>` : ''); break;
    case 'SW': g = `<path d="M${-hl} 0H-12M-12 0L12 -12M12 0H${hl}" ${st}/><circle cx="-12" r="3" fill="${c}"/><circle cx="12" r="3" fill="${c}"/>`; break;
    case 'FUSE': g = `<rect x="-16" y="-7" width="32" height="14" ${st}/><path d="M${-hl} 0H${hl}" ${st}/>`; break;
    case 'LAMP': g = `<circle r="14" ${st}/><path d="M-10 -10L10 10M-10 10L10 -10" ${st}/>`; break;
    case 'M': case 'V': case 'A': case 'AC': case 'SQ': case 'G': g = `<circle r="16" ${st}/>` + (e.t === 'AC' ? `<path d="M-9 0q4.5 -9 9 0t9 0" ${st}/>` : e.t === 'SQ' ? `<path d="M-9 5v-10h9v10h9v-10" ${st}/>` : `<text y="5" font-size="15" fill="${c}" text-anchor="middle" font-family="Arial" font-weight="700" transform="rotate(${-ang})">${e.t === 'G' ? 'G' : e.t}</text>`); break;
    case 'BAT': g = `<path d="M${-hl} 0H-4M-4 -16V16M5 -9V9M5 0H${hl}" ${st}/>` + `<text x="-14" y="-12" font-size="13" fill="${c}" transform="rotate(${-ang} -14 -16)">+</text>`; break;
  }
  const mx = (ax + bx) / 2, my = (ay + by) / 2, vert = Math.abs(by - ay) > Math.abs(bx - ax);
  const pot = vert && e.t === 'POT';   // the wiper leaves on the right at mid-height: its label sits below it
  const lbl = e.l ? T(mx + (vert ? (pot ? 14 : 26) : 0), my + (vert ? (pot ? 22 : 5) : -22), e.l, { a: vert ? 'start' : 'middle', fs: 12 }) : '';
  return `<g transform="translate(${mx} ${my}) rotate(${ang})">${lead}${g}</g>` + lbl;
}
// ---- layout helpers ----
// ring: source on the left (+ at top), parts along the top, one part down the right side, return along the bottom (grounded)
function ring(src, top, right, extra = []) {
  const els = [{ ...src, a: [1, 1], b: [1, 4] }], n = top.length; let x = 1.5;
  els.push({ w: [[1, 1], [x, 1]], s: src.s || 0 });
  top.forEach(p => { els.push({ ...p, a: [x, 1], b: [x + 2, 1] }); x += 2; });
  const xr = x + 0.5; els.push({ w: [[x, 1], [xr, 1]], s: (top[n - 1] || src).s || 0 });
  if (right) els.push({ ...right, a: [xr, 1], b: [xr, 4] }); else els.push({ w: [[xr, 1], [xr, 4]] });
  els.push({ w: [[xr, 4], [1, 4]], s: right ? right.s || 0 : 0 }, { t: 'GND', at: [1, 4], s: src.s || 0 });
  return els.concat(extra.map(f => typeof f === 'function' ? f(xr) : f));
}
// parallel: source on the left, branches between the top and bottom rails
function par(src, branches, extra = []) {
  const els = [{ ...src, a: [1, 1], b: [1, 4] }], xs = branches.map((_, i) => 3 + 2 * i), xe = xs[xs.length - 1];
  els.push({ w: [[1, 1], [xe, 1]] }, { w: [[1, 4], [xe, 4]] }, { t: 'GND', at: [1, 4] });
  branches.forEach((b, i) => { els.push({ ...b, a: [xs[i], 1], b: [xs[i], 4] }); if (i < branches.length - 1) els.push({ t: 'DOT', at: [xs[i], 1] }, { t: 'DOT', at: [xs[i], 4] }); });
  return els.concat(extra);
}
