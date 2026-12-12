// ===== Bench instruments drawn with every board (independent per board project) + Board 4: free-prototyping station =====
// Bench function generator, dual-channel bench DC supply (CV/CC, OVP, OCP), isolated variable AC supply.
// Board 4 follows the owners' photo of the lab's solderless station: a black base, four binding posts along the top
// (black, red, blue, green), two horizontal distribution strips, and four vertical terminal strips of 64 rows × (a–e | f–j)
// with a vertical distribution strip (− +) on each side. Hole names stay strip-row based (1-a12, 1TP3 …) so saved
// projects and the experiment layouts keep working: on strip m, "column c" is row c, and a–e / f–j run across it.
const BB = { p: 16, y0: 284, top: 124, posts: [['GNDP', '#1b1b1b', 'GND'], ['V1', '#d32f2f', 'V+'], ['V2', '#1d5fd1', 'V−'], ['V3', '#1f9d3a', 'AUX']], postX: [760, 900, 1040, 1180], postY: 68 };
const BB_ROWS = 'abcdefghij';
const BB_RAILS = [['1TN', '1TP'], ['1BN', '1BP'], ['2BN', '2BP'], ['3BN', '3BP'], ['4BN', '4BP']];   // the five vertical rail strips, left → right (− then +)
function bbStripX(m) { return 104 + (m - 1) * 304; }                            // left edge of terminal strip m (1–4)
function bbRailStripX(k) { return 40 + k * 304; }                                // left edge of rail strip k (0–4)
function bbHoleX(m, r) { return bbStripX(m) + 24 + (r < 5 ? r : r + 2) * BB.p; }  // a–e, a 3-pitch channel, f–j
function bbRowY(n) { return BB.y0 + (n - 1) * BB.p; }
function bbRailY(k) { return BB.y0 + (2 + k + Math.floor(k / 5)) * BB.p; }     // 50 holes in groups of five, beside rows 3–61
function bbHRailX(k) { return 112 + (k + Math.floor(k / 5)) * BB.p; }            // 60 holes along each top rail
BOARDS.B4 = {
  name: { ar: 'Board 4 — محطة التجارب الحرة', en: 'Board 4 — free prototyping station' },
  short: 'Board 4', W: 1344, H: 1360, pitch: 16, theme: 'bb', gnd: 'GNDP', open: true, vertical: true, limits: { I: 1, V: 36 },
  build() {
    const s = [];
    for (let m = 1; m <= 4; m++) for (let n = 1; n <= 64; n++) for (let r = 0; r < 10; r++)
      s.push({ id: `${m}-${BB_ROWS[r]}${n}`, x: bbHoleX(m, r), y: bbRowY(n), key: `m${m}c${n}${r < 5 ? 'U' : 'D'}`, kind: 'bb' });
    BB_RAILS.forEach((pair, k) => pair.forEach((rail, j) => {
      for (let i = 0; i < 50; i++) s.push({ id: `${rail}${i + 1}`, x: bbRailStripX(k) + 16 + j * BB.p, y: bbRailY(i), key: 'm' + rail.toLowerCase(), kind: 'bb' });
    }));
    [['H1P', 140], ['H1N', 156], ['H2P', 196], ['H2N', 212]].forEach(([rail, y]) => { for (let i = 0; i < 60; i++) s.push({ id: `${rail}${i + 1}`, x: bbHRailX(i), y, key: rail.toLowerCase(), kind: 'bb' }); });
    BB.posts.forEach(([k, c], i) => s.push({ id: 'p' + k, x: BB.postX[i], y: BB.postY, key: k, kind: 'post', post: c }));
    return s;
  },
  sources: [],
  unverified: {
    ar: ['مرسوم من صورة محطة المعمل: قاعدة سوداء، وأربعة أطراف ربط في الأعلى (أسود، أحمر، أزرق، أخضر)، وشريطا توزيع أفقيان، وأربع شرائح عمودية كل منها 64 صفًا × (a–e | f–j) بينها خمسة أشرطة توزيع عمودية. المجموع 3300 نقطة توصيل.', 'كل صف من خمسة ثقوب (a–e أو f–j) عقدة واحدة، والقناة الوسطى تفصل النصفين لتركيب الدوائر المتكاملة. خطوط التوزيع في المحاكاة متصلة على طولها؛ الخط المطبوع على بعض الألواح الحقيقية ينقطع في المنتصف، فتأكد بجهاز القياس على لوحتك قبل الاعتماد على اتصال النصفين.', 'أطراف الربط غير موصولة داخليًا بأي شيء: وصّل إليها مصدر التغذية المكتبي ثم وصّلها بخطوط التوزيع بأسلاك. مرجع المحاكاة (0 V) هو الطرف الأسود GND.', 'حد التشغيل المعتمد في المعمل: 1 A لكل تلامس و36 V — عتبة تحذير تصميمية وليست بيانات مصنّع.'],
    en: ["Drawn from the photo of the lab's station: a black base, four binding posts along the top (black, red, blue, green), two horizontal distribution strips, and four vertical terminal strips of 64 rows × (a–e | f–j) with five vertical distribution strips between them. 3300 tie-points.", 'Each 5-hole row (a–e or f–j) is one node; the centre channel separates the halves for DIP ICs. The simulated rails run their full length; the printed line on some real boards breaks in the middle, so check your board with a meter before relying on the two halves being joined.', 'Binding posts are not connected internally: wire the bench supply to them, then jumper to the rails. Simulation reference (0 V) is the black GND post.', 'Lab operating limit: 1 A per contact and 36 V — a design warning threshold, not manufacturer data.']
  }
};
function breadboardArt() {
  const B = BOARDS.B4, p = BB.p, ar = S.lang === 'ar';
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 9}" fill="${o.c || '#7a7f86'}" text-anchor="${o.a || 'middle'}" font-family="${o.mono ? "'IBM Plex Mono',monospace" : 'Arial'}"${o.w ? ' font-weight="700"' : ''}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}>${s}</text>`;
  const strip = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="url(#gBbMod)" stroke="#cfccc1"/>`;
  let g = `<defs><linearGradient id="gBbBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26292e"/><stop offset="1" stop-color="#16181b"/></linearGradient><linearGradient id="gBbMod" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f3ee"/><stop offset=".5" stop-color="#fbfaf6"/><stop offset="1" stop-color="#ecebe5"/></linearGradient><radialGradient id="gPostCap" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  g += `<rect width="${B.W}" height="${B.H}" rx="16" fill="url(#gBbBase)" filter="url(#fBoard)"/><rect x="6" y="6" width="${B.W - 12}" height="${B.H - 12}" rx="12" fill="none" stroke="#33373d"/>`;
  g += T(40, 62, 'BOARD 4', { fs: 22, c: '#f1f3f5', a: 'start', w: 1 }) + T(40, 88, ar ? 'محطة التجارب الحرة' : 'Free prototyping station', { fs: 15, c: '#c9d1da', a: 'start' });
  g += T(40, 108, ar ? '3300 نقطة · كل صف a–e أو f–j عقدة واحدة · الأطراف معزولة · المرجع 0 V = الأسود' : '3300 TIE-POINTS · each a–e / f–j row is one node · posts isolated · 0 V = black', { fs: 11, c: '#8b95a1', a: 'start' });
  BB.posts.forEach(([, c, l], i) => { const x = BB.postX[i], y = BB.postY; g += `<circle cx="${x}" cy="${y + 4}" r="27" fill="#000" opacity=".45"/><circle cx="${x}" cy="${y}" r="25" fill="${c}" stroke="#000" stroke-opacity=".5"/><circle cx="${x}" cy="${y}" r="25" fill="url(#gPostCap)"/>` + T(x, y + 44, l, { fs: 12, c: '#dfe6ee', w: 1 }); });
  // two horizontal distribution strips (+ above −)
  [[124, 140], [180, 196]].forEach(([y0, yp]) => {
    g += strip(56, y0, B.W - 112, 48);
    g += `<path d="M${bbHRailX(0) - 8} ${yp - 10}H${bbHRailX(59) + 8}" stroke="#d33" stroke-width="1.6"/><path d="M${bbHRailX(0) - 8} ${yp + 26}H${bbHRailX(59) + 8}" stroke="#2a5bd7" stroke-width="1.6"/>`;
    g += T(66, yp + 4, '+', { c: '#d33', fs: 13, w: 1 }) + T(66, yp + 20, '−', { c: '#2a5bd7', fs: 13, w: 1 }) + T(B.W - 66, yp + 4, '+', { c: '#d33', fs: 13, w: 1 }) + T(B.W - 66, yp + 20, '−', { c: '#2a5bd7', fs: 13, w: 1 });
  });
  const yT = BB.y0 - 24, hT = 63 * p + 48;
  for (let k = 0; k < 5; k++) {                     // vertical distribution strips: − (blue) then + (red)
    const x = bbRailStripX(k);
    g += strip(x + 2, yT, 44, hT) + `<path d="M${x + 7} ${bbRailY(0) - 8}V${bbRailY(49) + 8}" stroke="#2a5bd7" stroke-width="1.6"/><path d="M${x + 41} ${bbRailY(0) - 8}V${bbRailY(49) + 8}" stroke="#d33" stroke-width="1.6"/>`;
    g += T(x + 16, yT + 14, '−', { c: '#2a5bd7', fs: 13, w: 1 }) + T(x + 32, yT + 14, '+', { c: '#d33', fs: 13, w: 1 }) + T(x + 16, yT + hT - 6, '−', { c: '#2a5bd7', fs: 13, w: 1 }) + T(x + 32, yT + hT - 6, '+', { c: '#d33', fs: 13, w: 1 });
  }
  for (let m = 1; m <= 4; m++) {                    // terminal strips: a–e | channel | f–j, rows 1–64
    const x = bbStripX(m);
    g += strip(x, yT, 224, hT) + `<rect x="${bbHoleX(m, 4) + 6}" y="${yT + 4}" width="${2 * p - 12}" height="${hT - 8}" fill="#dedad0"/>`;
    for (let r = 0; r < 10; r++) g += T(bbHoleX(m, r), yT + 14, BB_ROWS[r].toUpperCase()) + T(bbHoleX(m, r), yT + hT - 6, BB_ROWS[r].toUpperCase());
    for (const n of [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 64]) g += T(x + 10, bbRowY(n) + 3, n, { fs: 8 }) + T(x + 214, bbRowY(n) + 3, n, { fs: 8 });
    g += T(x + 112, yT - 6, 'S' + m, { fs: 10, c: '#9aa3ad', w: 1, mono: 1 });
  }
  return g;
}
// ---- bench strip: a row of bench instruments below every board ----
const BENCH = { h: 220 };
function benchPos(B) {                              // below a wide board; beside a tall one (Board 4), stacked
  if (B.vertical) { const x = B.W + 40; return { fg: [x, 0], ps: [x, BENCH.h + 30], ac: [x, 2 * BENCH.h + 60] }; }
  const y = B.H + 40; return { fg: [0, y], ps: [450, y], ac: [940, y] };
}
function benchExtent(B) { const P = benchPos(B); return B.vertical ? { x1: P.fg[0] + 470, y1: Math.max(B.H, P.ac[1] + BENCH.h) } : { x1: Math.max(B.W, P.ac[0] + 250), y1: P.fg[1] + BENCH.h }; }
function benchSockets(B) {
  const P = benchPos(B), s = [];
  const add = (id, [x, y], dx, label, color) => s.push({ id, x: x + dx, y: y + 176, key: id, kind: 'bench', label, color });
  add('bFGo', P.fg, 340, 'OUT', 'red'); add('bFGc', P.fg, 392, 'COM');
  add('bP1p', P.ps, 90, '+', 'red'); add('bP1m', P.ps, 138, '−', 'blue'); add('bP2p', P.ps, 310, '+', 'red'); add('bP2m', P.ps, 358, '−', 'blue');
  add('bACa', P.ac, 70, '~'); add('bACb', P.ac, 122, '~');
  return s;
}
function defaultBench() { return { fg: { on: false, kind: 'sine', f: 1000, vpp: 2, offs: 0, duty: 0.5, phase: 0 }, ps: [{ on: false, v: 5, i: 0.5, ovp: 31, ocp: false, trip: '' }, { on: false, v: 5, i: 0.5, ovp: 31, ocp: false, trip: '' }], ac: { on: false, v: 12, f: 60, blown: false, mains: false } }; }
function benchArt(B) {
  const Pp = benchPos(B), b = S.P.bench || defaultBench();
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 11}" fill="${o.c || '#dfe6ee'}" text-anchor="${o.a || 'start'}" font-family="Arial"${o.w ? ' font-weight="700"' : ''}>${s}</text>`;
  const box = ([x, y], w, title) => `<rect x="${x}" y="${y}" width="${w}" height="${BENCH.h}" rx="12" fill="#2b3139" stroke="#14181d" stroke-width="2" filter="url(#fBoard)"/><rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${BENCH.h - 12}" rx="9" fill="none" stroke="#424a55"/>` + T(x + 18, y + 26, title, { w: 1, fs: 12 });
  const disp = (x, y, w, id, id2) => `<rect x="${x}" y="${y}" width="${w}" height="52" rx="4" fill="#0a0f0a" stroke="#000"/><text id="${id}" x="${x + w - 10}" y="${y + 26}" font-size="22" text-anchor="end" fill="#6dff8f" font-family="'Share Tech Mono',monospace"></text>` + (id2 ? `<text id="${id2}" x="${x + w - 10}" y="${y + 46}" font-size="15" text-anchor="end" fill="#ffd166" font-family="'Share Tech Mono',monospace"></text>` : '');
  const led = (x, y, on, c = '#30d158') => `<circle cx="${x}" cy="${y}" r="5" fill="${on ? c : '#333'}"/>`;
  const [fx, fy] = Pp.fg, [px, py] = Pp.ps, [ax, ay] = Pp.ac, ar = S.lang === 'ar';
  let g = box(Pp.fg, 430, ar ? 'مولد إشارات مكتبي' : 'Bench function generator') + disp(fx + 18, fy + 40, 290, 'bfgD1', 'bfgD2') + led(fx + 330, fy + 60, b.fg.on) + T(fx + 342, fy + 64, 'OUTPUT', { fs: 10 });
  g += ['sine', 'square', 'tri', 'saw', 'pulse'].map((k, i) => `<rect x="${fx + 18 + i * 58}" y="${fy + 108}" width="52" height="24" rx="5" fill="${b.fg.kind === k ? '#3f7bd9' : '#3a424d'}"/>` + T(fx + 44 + i * 58, fy + 124, k, { a: 'middle', fs: 10 })).join('');
  g += T(fx + 18, fy + 158, 'Rout 50 Ω', { fs: 10, c: '#9aa' }) + T(fx + 366, fy + 158, 'OUT     COM', { fs: 10, a: 'middle' });
  g += box(Pp.ps, 470, ar ? 'مصدر تغذية مستمر مكتبي — قناتان معزولتان' : 'Bench DC supply — 2 isolated channels');
  [0, 1].forEach(k => { const x = px + 18 + k * 220, c = b.ps[k]; g += disp(x, py + 40, 200, `bps${k}V`, `bps${k}A`) + T(x, py + 112, `CH${k + 1}`, { w: 1 }) + led(x + 50, py + 108, c.on && !c.trip) + T(x + 62, py + 112, c.trip ? c.trip : 'ON', { fs: 10, c: c.trip ? '#ff6b6b' : '#dfe6ee' }) + `<text id="bps${k}M" x="${x + 200}" y="${py + 112}" font-size="11" text-anchor="end" fill="#ffd166" font-family="Arial"></text>` + T(x + 96, py + 158, '+          −', { a: 'middle', fs: 12 }); });
  g += box(Pp.ac, 250, ar ? 'مصدر متردد متغير معزول' : 'Isolated variable AC supply') + disp(ax + 18, ay + 40, 214, 'bacD1', 'bacD2') + led(ax + 30, ay + 108, b.ac.on && !b.ac.blown) + T(ax + 42, ay + 112, b.ac.blown ? 'FUSE' : 'ON', { fs: 10, c: b.ac.blown ? '#ff6b6b' : '#dfe6ee' }) + T(ax + 96, ay + 158, '~          ~', { a: 'middle', fs: 12 });
  return g;
}
function benchElems(P, nodeOf, add) {
  const b = P.bench; if (!b) return;
  const fg = b.fg;
  if (fg.on) add({ id: 'S_bfg', type: 'VS', n: [nodeOf('bFGo'), nodeOf('bFGc')], p: { wave: { kind: fg.kind, amp: fg.kind === 'pulse' ? fg.vpp : fg.vpp / 2, freq: fg.f, offs: fg.offs, duty: fg.duty, phase: fg.phase }, Rint: 50, Ilim: Infinity } });
  b.ps.forEach((c, k) => { if (c.on && !c.trip) add({ id: 'S_bps' + k, type: 'VS', n: [nodeOf(k ? 'bP2p' : 'bP1p'), nodeOf(k ? 'bP2m' : 'bP1m')], p: { wave: { kind: 'dc', offs: c.v }, Rint: 0.01, Ilim: c.i } }); });
  if (b.ac.on && !b.ac.blown) add({ id: 'S_bac', type: 'VS', n: [nodeOf('bACa'), nodeOf('bACb')], p: { wave: { kind: 'sine', amp: b.ac.v * Math.SQRT2, freq: b.ac.f }, Rint: 0.2, Ilim: Infinity } });
}
function benchFreqs(P) { const b = P.bench, f = []; if (b && b.fg.on) f.push(b.fg.f); if (b && b.ac.on) f.push(b.ac.f); return f; }
function benchProtect() {           // OCP / OVP trips and AC fuse, evaluated on each simulated window
  const b = S.P.bench, d = S.last; if (!b || !d) return;
  let changed = false;
  b.ps.forEach((c, k) => { const st = d.el['S_bps' + k]; if (!c.on || c.trip) return;
    if (c.v > c.ovp) { c.trip = 'OVP'; changed = true; } else if (c.ocp && st && Math.abs(st.Imean) > 0.97 * c.i) { c.trip = 'OCP'; changed = true; } });
  const a = d.el.S_bac; if (b.ac.on && a && a.Irms > 2) { b.ac.blown = true; changed = true; }
  if (changed) { scheduleSave(); sendNet(); renderBoard(); renderLib(); toast(S.lang === 'ar' ? 'تم فصل مخرج بسبب الحماية (OVP/OCP/فيوز)' : 'An output was shut down by protection (OVP/OCP/fuse)'); }
}
function benchDisplays() {
  const b = S.P.bench, d = S.last, set = (id, s) => { const e = document.getElementById(id); if (e) e.textContent = s; };
  if (!b) return;
  const fg = b.fg; set('bfgD1', fg.on ? fmtSI(fg.f, 'Hz', 5) : 'OFF'); set('bfgD2', fg.on ? `${fg.vpp.toFixed(2)} Vpp  ${fg.offs >= 0 ? '+' : ''}${fg.offs.toFixed(2)} V` : '');
  b.ps.forEach((c, k) => { const st = d && d.el['S_bps' + k], on = c.on && !c.trip, I = st ? Math.abs(st.Imean) : 0;
    set(`bps${k}V`, on ? `${(st ? Math.max(0, c.v - I * 0.01) : c.v).toFixed(2)} V` : `${c.v.toFixed(2)} V`); set(`bps${k}A`, on ? `${I.toFixed(3)} A` : `${c.i.toFixed(3)} A`);
    set(`bps${k}M`, on && st ? (I > 0.97 * c.i ? 'CC' : 'CV') : ''); });
  const a = d && d.el.S_bac; set('bacD1', b.ac.on && !b.ac.blown ? `${b.ac.v.toFixed(1)} V~${b.ac.mains ? ' MAINS' : ''}` : 'OFF'); set('bacD2', b.ac.on && !b.ac.blown ? `${b.ac.f} Hz  ${a ? a.Irms.toFixed(3) : '0.000'} A` : '');
}
function benchPanel() {
  const ar = S.lang === 'ar', b = S.P.bench, fg = b.fg, sw = (on, js) => `<button class="mains ${on ? 'on' : ''}" onclick="${js}">${on ? 'I  ' + t('on') : 'O  ' + t('off')}</button>`;
  let h = `<h4 class="sec">${ar ? 'أجهزة الطاولة' : 'Bench instruments'}</h4>`;
  h += `<div class="pw"><div class="pwh"><b>${ar ? 'مولد الإشارات المكتبي' : 'Bench function generator'}</b><span class="sp"></span>${sw(fg.on, "setBench('fg','on',!S.P.bench.fg.on)")}</div>
    <div class="row">${['sine', 'square', 'tri', 'saw', 'pulse'].map(k => `<button class="${fg.kind === k ? 'on' : ''}" onclick="setBench('fg','kind','${k}')">${k}</button>`).join('')}</div>
    <label>f = ${fmtSI(fg.f, 'Hz')} <input type="range" min="-1" max="6" step="0.01" value="${Math.log10(fg.f)}" oninput="setBench('fg','f',+Math.pow(10,this.value).toPrecision(3),1)"></label>
    <label>${fg.kind === 'pulse' ? 'High' : 'Vpp'} = ${fg.vpp.toFixed(2)} V <input type="range" min="0" max="20" step="0.05" value="${fg.vpp}" oninput="setBench('fg','vpp',+this.value,1)"></label>
    <label>Offset = ${fg.offs.toFixed(2)} V <input type="range" min="-10" max="10" step="0.05" value="${fg.offs}" oninput="setBench('fg','offs',+this.value,1)"></label>
    <label>Duty = ${(fg.duty * 100).toFixed(0)} % <input type="range" min="0.01" max="0.99" step="0.01" value="${fg.duty}" oninput="setBench('fg','duty',+this.value,1)"></label>
    <label>${ar ? 'الطور' : 'Phase'} = ${fg.phase}° <input type="range" min="0" max="360" step="1" value="${fg.phase}" oninput="setBench('fg','phase',+this.value,1)"></label><small>Rout 50 Ω · 0.1 Hz – 1 MHz</small></div>`;
  b.ps.forEach((c, k) => {
    h += `<div class="pw"><div class="pwh"><b>${ar ? 'مصدر التغذية' : 'DC supply'} CH${k + 1}</b><span class="sp"></span>${sw(c.on, `setPS(${k},'on',!S.P.bench.ps[${k}].on)`)}</div>
    <label>V set = ${c.v.toFixed(2)} V <input type="range" min="0" max="30" step="0.01" value="${c.v}" oninput="setPS(${k},'v',+this.value,1)"></label>
    <label>I limit = ${c.i.toFixed(3)} A <input type="range" min="0.001" max="3" step="0.001" value="${c.i}" oninput="setPS(${k},'i',+this.value,1)"></label>
    <label>OVP = ${c.ovp.toFixed(1)} V <input type="range" min="1" max="32" step="0.1" value="${c.ovp}" oninput="setPS(${k},'ovp',+this.value,1)"></label>
    <label class="chk"><input type="checkbox" ${c.ocp ? 'checked' : ''} onchange="setPS(${k},'ocp',this.checked)"> OCP — ${ar ? 'فصل المخرج عند بلوغ حد التيار بدل التيار الثابت CC' : 'switch off at the current limit instead of CC'}</label>
    ${c.trip ? `<button onclick="setPS(${k},'trip','')">${ar ? 'إعادة تمكين المخرج' : 'Re-enable output'} (${c.trip})</button>` : ''}<small>${ar ? 'حماية القصر: التيار الثابت CC أو الفصل OCP' : 'Short-circuit protection: CC or OCP shutdown'}</small></div>`;
  });
  h += `<div class="pw"><div class="pwh"><b>${ar ? 'المصدر المتردد المتغير' : 'Variable AC supply'}</b><span class="sp"></span>${sw(b.ac.on, "setBench('ac','on',!S.P.bench.ac.on)")}</div>
    <label class="chk"><input type="checkbox" ${b.ac.mains ? 'checked' : ''} onchange="setMains(this.checked)"> ${ar ? 'مأخذ الشبكة 220V 60Hz — لابتدائي المحول فقط' : 'Mains outlet 220 V 60 Hz — transformer primary only'}</label>
    ${b.ac.mains ? '' : `<label>V = ${b.ac.v.toFixed(1)} Vrms <input type="range" min="0" max="30" step="0.1" value="${b.ac.v}" oninput="setBench('ac','v',+this.value,1)"></label>
    <div class="row"><button class="${b.ac.f === 50 ? 'on' : ''}" onclick="setBench('ac','f',50)">50 Hz</button><button class="${b.ac.f === 60 ? 'on' : ''}" onclick="setBench('ac','f',60)">60 Hz</button></div>`}
    ${b.ac.blown ? `<button onclick="setBench('ac','blown',false)">${ar ? 'استبدال الفيوز 2A' : 'Replace 2 A fuse'}</button>` : ''}<small>${ar ? 'مخرج معزول، فيوز 2A' : 'isolated output, 2 A fuse'}</small></div>`;
  return h;
}
function setMains(on) { Object.assign(S.P.bench.ac, on ? { mains: true, v: 220, f: 60 } : { mains: false, v: 12 }); scheduleSave(); sendNet(); refreshBench(); }   // 220 V outlet: feeds a transformer primary only
function setBench(dev, k, v, light) { S.P.bench[dev][k] = v; scheduleSave(); sendNet(); refreshBench(light); }
function setPS(i, k, v, light) { S.P.bench.ps[i][k] = v; if (k === 'on' && v) S.P.bench.ps[i].trip = ''; scheduleSave(); sendNet(); refreshBench(light); }
function refreshBench(light) { if (!light) { renderBoard(); renderLib(); } else { clearTimeout(refreshBench._t); refreshBench._t = setTimeout(() => { renderLib(); }, 300); } benchDisplays(); }
