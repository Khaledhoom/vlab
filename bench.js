// ===== Bench instruments drawn with every board (independent per board project) + Board 4: free-prototyping station =====
// Bench function generator, dual-channel bench DC supply (CV/CC, OVP, OCP), isolated variable AC supply.
// Board 4 is the lab's own design (not a replica of a commercial product): two horizontal solderless modules,
// each 64 columns × (a–e | f–j) with two distribution rails above and below, plus an isolated binding-post panel.
const BB = { p: 16, x0: 262, my: [128, 488], postX: 112, postY: [214, 344, 474, 604] };
const BB_ROWS = 'abcdefghij';
function bbRowY(m, r) { const y = BB.my[m - 1], p = BB.p; return r < 5 ? y + (3 + r) * p : y + (5 + r) * p; }       // a–e then f–j after a 3p channel
function bbRailY(m, which) { const y = BB.my[m - 1], p = BB.p; return { tp: y, tn: y + p, bn: y + 16 * p, bp: y + 17 * p }[which]; }
function bbRailX(k) { return BB.x0 + (2 + k + Math.floor(k / 5)) * BB.p; }
BOARDS.B4 = {
  name: { ar: 'Board 4 — محطة التجارب الحرة (تصميم المعمل)', en: 'Board 4 — free prototyping station (lab design)' },
  short: 'Board 4', W: 1330, H: 830, pitch: 16, theme: 'bb', gnd: 'GNDP', open: true, limits: { I: 1, V: 36 },
  build() {
    const s = [], p = BB.p;
    [1, 2].forEach(m => {
      for (let c = 1; c <= 64; c++) for (let r = 0; r < 10; r++)
        s.push({ id: `${m}-${BB_ROWS[r]}${c}`, x: BB.x0 + (c - 1) * p, y: bbRowY(m, r), key: `m${m}c${c}${r < 5 ? 'U' : 'D'}`, kind: 'bb' });
      ['tp', 'tn', 'bn', 'bp'].forEach(w => { for (let k = 0; k < 50; k++) s.push({ id: `${m}${w.toUpperCase()}${k + 1}`, x: bbRailX(k), y: bbRailY(m, w), key: `m${m}${w}`, kind: 'bb' }); });
    });
    [['V1', '#d32f2f'], ['V2', '#1d5fd1'], ['V3', '#f2c200'], ['GNDP', '#1f9d3a']].forEach(([k, c], i) => s.push({ id: 'p' + k, x: BB.postX, y: BB.postY[i], key: k, kind: 'post', post: c }));
    return s;
  },
  sources: [],
  unverified: {
    ar: ['تصميم أصلي للمعمل وليس نسخة من لوحة تجارية: وحدتان أفقيتان، كل وحدة 64 عمودًا × (a–e | f–j) مع خطّي توزيع أعلى وأسفل. المجموع 1680 نقطة توصيل + 4 أطراف ربط.', 'كل عمود من خمسة ثقوب (a–e أو f–j) عقدة واحدة، والقناة الوسطى تفصل النصفين لتركيب الدوائر المتكاملة. خطوط التوزيع متصلة على طولها كاملًا بالتصميم.', 'أطراف الربط V+ وV− وAUX والأرضي غير موصولة داخليًا بأي شيء: وصّل إليها مصدر التغذية المكتبي ثم وصّلها بخطوط التوزيع بأسلاك. مرجع المحاكاة (0 V) هو الطرف الأخضر.', 'حد التشغيل المعتمد في المعمل: 1 A لكل تلامس و36 V، وهو حد تصميمي تحذيري وليس بيانات مُصنّع.'],
    en: ['Original lab design, not a replica of a commercial board: two horizontal modules, each 64 columns × (a–e | f–j) with two distribution rails above and below. 1680 tie-points + 4 binding posts.', 'Each 5-hole column (a–e or f–j) is one node; the centre channel separates the halves for DIP ICs. Rails run continuously along their full length by design.', 'Binding posts V+, V−, AUX and ground are not connected internally: wire the bench supply to them, then jumper to the rails. Simulation reference (0 V) is the green post.', 'Lab operating limit: 1 A per contact and 36 V — a design warning threshold, not manufacturer data.']
  }
};
function breadboardArt() {
  const B = BOARDS.B4, p = BB.p, ar = S.lang === 'ar', xL = BB.x0 + 63 * p;
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 9}" fill="${o.c || '#7a7f86'}" text-anchor="${o.a || 'middle'}" font-family="${o.mono ? "'IBM Plex Mono',monospace" : 'Arial'}"${o.w ? ' font-weight="700"' : ''}>${s}</text>`;
  let g = `<defs><linearGradient id="gBbBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c323a"/><stop offset="1" stop-color="#1c2026"/></linearGradient><linearGradient id="gBbMod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#ecebe4"/></linearGradient></defs>`;
  g += `<rect width="${B.W}" height="${B.H}" rx="18" fill="url(#gBbBase)" filter="url(#fBoard)"/><rect x="7" y="7" width="${B.W - 14}" height="${B.H - 14}" rx="13" fill="none" stroke="#3b424c"/>`;
  [[24, 24], [B.W - 24, 24], [24, B.H - 24], [B.W - 24, B.H - 24]].forEach(([x, y]) => g += `<circle cx="${x}" cy="${y}" r="7" fill="#9aa3ad" stroke="#555"/><path d="M${x - 4} ${y}h8M${x} ${y - 4}v8" stroke="#555" stroke-width="1.4"/>`);
  g += T(BB.x0 - 6, 70, 'BOARD 4', { fs: 22, c: '#f1f3f5', a: 'start', w: 1 }) + T(BB.x0 + 118, 70, ar ? 'محطة التجارب الحرة' : 'Free prototyping station', { fs: 15, c: '#c9d1da', a: 'start' });
  g += T(xL, 64, '1680 TIE-POINTS · 2 × 64 COL · 1 A / 36 V', { fs: 11, c: '#8b95a1', a: 'end', mono: 1 }) + T(xL, 84, ar ? 'كل عمود a–e أو f–j عقدة واحدة · الخطوط متصلة بطولها' : 'each a–e / f–j column is one node · rails run full length', { fs: 11, c: '#8b95a1', a: 'end' });
  // binding-post panel
  g += `<rect x="40" y="128" width="146" height="${BB.my[1] + 272 - 128}" rx="10" fill="#15191e" stroke="#3b424c"/>` + T(113, 156, ar ? 'أطراف التغذية' : 'POWER INPUT', { fs: 12, c: '#dfe6ee', w: 1 });
  [['V+', '#ff6b6b'], ['V−', '#6aa8ff'], ['AUX', '#ffd166'], ['⏚ GND', '#5fd38a']].forEach(([l, c], i) => g += T(113, BB.postY[i] + 50, l, { fs: 14, c, w: 1 }));
  g += T(113, 700, ar ? 'معزولة — لا توصيل داخلي' : 'isolated — no internal link', { fs: 10, c: '#8b95a1' }) + T(113, 718, ar ? 'المرجع 0 V = الأخضر' : '0 V reference = green', { fs: 10, c: '#8b95a1' });
  [1, 2].forEach(m => {
    const y = BB.my[m - 1], yA = bbRowY(m, 0), yE = bbRowY(m, 4), yF = bbRowY(m, 5), yJ = bbRowY(m, 9);
    g += `<rect x="${BB.x0 - 36}" y="${y - 26}" width="${63 * p + 72}" height="${17 * p + 52}" rx="8" fill="url(#gBbMod)" stroke="#cfccc1"/>`;
    g += `<rect x="${BB.x0 - 30}" y="${yE + p * 0.9}" width="${63 * p + 60}" height="${p * 1.2}" fill="#dedad0"/>`;
    [['tp', '#d33', '+'], ['tn', '#2a5bd7', '−'], ['bn', '#2a5bd7', '−'], ['bp', '#d33', '+']].forEach(([w, c, l]) => {
      const ry = bbRailY(m, w), off = w === 'tp' ? -11 : w === 'tn' ? 11 : w === 'bn' ? -11 : 11;
      g += `<path d="M${bbRailX(0) - 10} ${ry + off}H${bbRailX(49) + 10}" stroke="${c}" stroke-width="1.6"/>` + T(BB.x0 - 18, ry + 3, l, { c, fs: 13, w: 1 }) + T(xL + 18, ry + 3, l, { c, fs: 13, w: 1 });
    });
    for (let r = 0; r < 10; r++) { const ry = bbRowY(m, r) + 3; g += T(BB.x0 - 18, ry, BB_ROWS[r]) + T(xL + 18, ry, BB_ROWS[r]); }
    for (const c of [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 64]) { const x = BB.x0 + (c - 1) * p; g += T(x, yA - 11, c, { fs: 8 }) + T(x, yJ + 17, c, { fs: 8 }); }
    g += T(BB.x0 - 30, y - 10, 'M' + m, { fs: 10, a: 'start', c: '#9a9890', w: 1, mono: 1 });
  });
  return g;
}
// ---- bench strip: a row of bench instruments below every board ----
const BENCH = { h: 220 };
function benchPos(B) { const y = B.H + 40; return { fg: [0, y], ps: [450, y], ac: [940, y] }; }
function benchExtent(B) { const P = benchPos(B); return { x1: Math.max(B.W, P.ac[0] + 250), y1: P.fg[1] + BENCH.h }; }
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
