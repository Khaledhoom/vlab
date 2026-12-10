// ===== Board 5 — Digital Trainer Board (33 000): fixed logic blocks wired with 2 mm / 4 mm patch cords =====
// Layout and block list read from the owners' photo (Dec 2026). Every jack is a socket; every block is a built-in
// behavioural logic device powered from the board's +5 V. Tags: C = read from the photo, I = engineering judgement,
// U = not legible / not verified on the real board.
const B5 = (() => {
  const S = [], blocks = [], art = [], used = {};
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 10}" fill="${o.c || '#1d2b3a'}" text-anchor="${o.a || 'middle'}" font-family="Arial,Helvetica,sans-serif"${o.w ? ' font-weight="700"' : ''}${o.it ? ' font-style="italic"' : ''}>${s}</text>`;
  const R = (x, y, w, h, f = 'none', s = '#1d2b3a', o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx || 0}" fill="${f}" stroke="${s}" stroke-width="${o.sw || 1.6}"${o.dash ? ' stroke-dasharray="4 3"' : ''}/>`;
  const Ln = (x1, y1, x2, y2, c = '#1d2b3a', w = 1.6) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}"/>`;
  const jack = (key, x, y) => { used[key] = (used[key] || 0) + 1; S.push({ id: `j${key}_${used[key]}`, x, y, key, kind: 'jack' }); return key; };
  const pin = (key, x, y, x2, label, side = 'l', lx = x2) => {   // a jack, its lead to the block, and the pin name inside the block (at lx)
    art.push(Ln(x, y, x2, y)); if (label) art.push(T(side === 'l' ? lx + 4 : lx - 4, y + 3.5, label, { fs: 8.5, a: side === 'l' ? 'start' : 'end' }));
    return jack(key, x, y);
  };
  const bubble = (x, y) => `<circle cx="${x + 3}" cy="${y}" r="3" fill="#f3f0e6" stroke="#1d2b3a" stroke-width="1.4"/>`;
  const add = (id, fn, ins, outs, up = []) => blocks.push({ id, fn, ins, outs, up });

  // ---------- panel ----------
  art.push(`<rect width="1590" height="800" rx="12" fill="#f3f0e6" filter="url(#fBoard)"/><rect x="0" y="766" width="1590" height="34" rx="10" fill="#26476e"/>`);
  art.push(T(30, 32, 'DIGITAL TRAINER BOARD', { fs: 17, a: 'start', w: 1, it: 1, c: '#2a7fbf' }), T(40, 788, '33 000', { fs: 11, a: 'start', c: '#dfe7f2' }), T(1550, 788, '33 000', { fs: 11, a: 'end', c: '#dfe7f2' }));
  // mains, power indicator
  art.push(R(28, 48, 150, 92, '#c9ced6', 'none', { rx: 4 }), T(103, 62, '110–240V 50/60Hz', { fs: 10, w: 1 }), T(70, 76, 'MAINS', { fs: 10, w: 1 }));
  art.push(`<rect x="40" y="82" width="62" height="46" rx="5" fill="#1b1b1b"/><rect id="d5mains" x="48" y="92" width="14" height="24" rx="2" fill="#c62828"/><rect x="70" y="90" width="26" height="28" rx="3" fill="#0c0c0c" stroke="#444"/>`);
  art.push(R(110, 80, 60, 50, '#dde2ea', '#1d2b3a', { rx: 2 }), Ln(110, 130, 170, 80), T(124, 100, '~', { fs: 16 }), T(156, 122, '⎓', { fs: 14 }));
  art.push(`<circle id="d5pwr" cx="205" cy="96" r="8" fill="#20313b" stroke="#0b1418" stroke-width="2"/>`, T(205, 80, 'POWER', { fs: 10, w: 1 }), T(205, 120, '5V DC', { fs: 10, w: 1 }));
  art.push(`<rect class="d5ctl" tabindex="0" role="switch" aria-label="MAINS" onclick="d5Mains()" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();d5Mains()}" x="40" y="82" width="62" height="46" rx="5" fill="transparent" style="cursor:pointer"/>`);
  art.push(R(28, 146, 196, 32, '#f0a64b', '#b86a12', { rx: 4 }), T(126, 160, 'Setting-up by authorized', { fs: 9 }), T(126, 172, 'persons only!', { fs: 9 }));
  // function tables printed on the left (standard 2-input truth tables)
  const tt = (x, y, title, f) => {
    art.push(R(x, y, 150, 118, '#a9b3c4', 'none', { rx: 3 }), T(x + 40, y + 18, `'${title}'`, { fs: 12, w: 1, c: '#fff' }));
    art.push(T(x + 100, y + 18, 'B  A | Q', { fs: 10, w: 1 }));
    [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(([b, a], i) => art.push(T(x + 100, y + 36 + i * 16, `${b}  ${a} | ${f(a, b) ? 1 : 0}`, { fs: 10 })));
  };
  tt(28, 190, 'AND', (a, b) => a && b); tt(28, 316, 'OR', (a, b) => a || b); tt(28, 442, 'XOR', (a, b) => a !== b);
  art.push(R(28, 568, 150, 70, '#a9b3c4', 'none', { rx: 3 }), T(70, 586, "'NOT'", { fs: 12, w: 1, c: '#fff' }), T(128, 586, 'A | Q', { fs: 10, w: 1 }), T(128, 604, '0 | 1', { fs: 10 }), T(128, 620, '1 | 0', { fs: 10 }));

  // ---------- digital inputs: 8 toggle switches, 2 debounced pulse keys ----------
  art.push(R(196, 190, 70, 312, '#a9b3c4', 'none', { rx: 4 }), T(231, 205, 'Digital Input', { fs: 10, w: 1 }));
  for (let i = 0; i < 8; i++) {
    const y = 226 + i * 30;
    art.push(T(214, y + 4, 'L', { fs: 8 }), T(250, y + 4, 'H', { fs: 8 }), `<rect class="d5ctl" onclick="d5Toggle(${i})" x="211" y="${y - 12}" width="42" height="24" rx="6" fill="transparent" style="cursor:pointer"/><rect x="219" y="${y - 6}" width="26" height="12" rx="6" fill="#3a4048" pointer-events="none"/>`,
      `<circle id="d5sw${i}" class="d5ctl" tabindex="0" role="switch" aria-label="SW${i}" onclick="d5Toggle(${i})" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();d5Toggle(${i})}" cx="225" cy="${y}" r="7" fill="#e9edf2" stroke="#222" stroke-width="1.5" style="cursor:pointer"/>`);
    art.push(Ln(266, y, 288, y)); jack('SW' + i, 292, y);
  }
  for (let i = 0; i < 2; i++) {
    const y = 470 + i * 26;
    art.push(`<rect id="d5key${i}" class="d5ctl" tabindex="0" role="button" aria-label="KEY${i}" onkeydown="if(!event.repeat&&(event.key===' '||event.key==='Enter')){event.preventDefault();d5Key(${i},1)}" onkeyup="d5Key(${i},0)" onpointerdown="d5Key(${i},1)" onpointerup="d5Key(${i},0)" onpointerleave="d5Key(${i},0)" x="218" y="${y - 9}" width="28" height="18" rx="4" fill="#e9edf2" stroke="#222" stroke-width="1.5" style="cursor:pointer"/>`,
      T(232, y + 4, i ? '⎍̅' : '⎍', { fs: 10 }), Ln(266, y, 288, y));
    jack('KEY' + i, 292, y);
  }
  // clock generator: one frequency, outputs F … F/16
  art.push(R(196, 514, 70, 150, '#a9b3c4', 'none', { rx: 4 }), T(231, 530, 'F = 1…10k Hz', { fs: 8.5, w: 1 }));
  art.push(`<circle cx="226" cy="600" r="20" fill="#1c1d1f"/><circle cx="226" cy="600" r="14" fill="#f4f4f2" stroke="#bbb"/>`, T(212, 636, '0', { fs: 8 }), T(244, 636, 'F', { fs: 8 }));
  ['F', 'F/2', 'F/4', 'F/8', 'F/16'].forEach((l, k) => { const y = 548 + k * 26; art.push(T(262, y - 5, l, { fs: 8, a: 'end' }), Ln(266, y, 288, y)); jack('CLK' + k, 292, y); });

  // ---------- gates: AND / NAND, OR / NOR (4 × 2-input, 4 × 4-input), 8 × XOR, 4 × NOT ----------
  const gate = (col, x, y, h, nin, sym, dual, fn, id) => {
    art.push(R(x, y, 40, h, '#fff'), T(x + 20, y + 13, sym, { fs: 10, w: 1 }));
    const ins = [], step = nin === 1 ? 0 : (h - 14) / (nin - 1);
    for (let k = 0; k < nin; k++) ins.push(pin(`${id}I${k}`, x - 34, nin === 1 ? y + h / 2 : y + 7 + step * k, x));
    const outs = [];
    if (dual || nin === 1) { const yo = nin === 1 ? y + h / 2 : y + 7; if (nin === 1) art.push(bubble(x + 40, yo)); outs.push(pin(`${id}Q`, x + 74, yo, x + 40 + (nin === 1 ? 6 : 0))); }
    if (dual) { const yo = y + h - 7; art.push(bubble(x + 40, yo)); outs.push(pin(`${id}N`, x + 74, yo, x + 46)); }
    if (!dual && nin > 1) outs.push(pin(`${id}Q`, x + 74, y + h / 2, x + 40));
    add(id, fn, ins, outs);
  };
  for (let r = 0; r < 4; r++) {
    gate(0, 370, 52 + r * 46, 34, 2, '&', true, 'AND2N', `A2${r}`);
    gate(1, 520, 52 + r * 46, 34, 2, '≥1', true, 'OR2N', `O2${r}`);
    gate(0, 370, 240 + r * 112, 92, 4, '&', true, 'AND4N', `A4${r}`);
    gate(1, 520, 240 + r * 112, 92, 4, '≥1', true, 'OR4N', `O4${r}`);
  }
  for (let r = 0; r < 8; r++) gate(2, 652, 52 + r * 46, 34, 2, '=1', false, 'XOR', `X${r}`);
  for (let r = 0; r < 4; r++) gate(2, 652, 432 + r * 62, 30, 1, '1', false, 'NOT', `N${r}`);
  // +5V / GND jacks on the grey blocks; three strips of five jacks joined inside (I)
  [52, 214, 376, 538].forEach((y, k) => {
    art.push(R(744, y, 66, 150, '#c3c8d0', '#7c8594', { rx: 2, dash: 1 }));
    for (const yy of [y + 14, y + 136]) { const ty = yy === y + 14 ? yy + 17 : yy - 8; art.push(T(762, ty, '+5V', { fs: 8 }), T(796, ty, 'GND', { fs: 8 })); jack('P5', 762, yy); jack('GND', 796, yy); }
    if (k < 3) { art.push(R(818, y + 40, 18, 112, '#98a1ae', 'none', { rx: 2 })); for (let i = 0; i < 5; i++) jack('BUS' + k, 827, y + 50 + i * 23); }
  });

  // ---------- flip-flops ----------
  const ff = (id, x, y, ins, outs, fn, up, title) => {
    const h = Math.max(ins.length, outs.length) * 19 + 8;
    art.push(R(x, y, 44, h, '#fff')); if (title) art.push(T(x + 22, y - 5, title, { fs: 8.5, w: 1 }));
    const I = ins.map((l, k) => { const yy = y + 10 + k * 19; if (l === 'C') art.push(`<path d="M${x} ${yy - 4}l6 4l-6 4" fill="none" stroke="#1d2b3a" stroke-width="1.4"/>`); return pin(`${id}${l.replace(/\W/g, '')}`, x - 34, yy, x, l === 'C' ? '' : l); });
    const O = outs.map((l, k) => { const yy = y + 10 + (outs.length === 2 && ins.length > 2 ? [1, ins.length - 2][k] : k) * 19; if (/̅/.test(l)) art.push(bubble(x + 44, yy)); return pin(`${id}${l.replace(/\W/g, '') + (/̅/.test(l) ? 'N' : '')}`, x + 78, yy, x + 44 + (/̅/.test(l) ? 6 : 0), l, 'r', x + 44); });   // Q̅'s name stays inside the box, clear of its bubble
    add(id, fn, I, O, up);
  };
  [[910, 52], [1040, 52], [910, 166], [1040, 166]].forEach(([x, y], k) => ff(`JS${k}`, x, y, ['S', 'J', 'C', 'K', 'R'], ['Q', 'Q̅'], 'JKSR', [0, 4]));
  [[910, 284], [1040, 284], [910, 382], [1040, 382], [910, 480], [1040, 480]].forEach(([x, y], k) => ff(`JR${k}`, x, y, ['J', 'C', 'K', 'R'], ['Q', 'Q̅'], 'JKR', [3]));
  [[1180, 292], [1180, 404]].forEach(([x, y], k) => {
    ff(`D${2 * k}`, x, y, ['1D', 'C1'], ['Q1', 'Q̅1'], 'DFF', []); ff(`D${2 * k + 1}`, x, y + 52, ['2D', 'C2'], ['Q2', 'Q̅2'], 'DFF', []);
  });
  // presettable up/down counter (EN, U/D, C, LD, A–D → Max/Min, RCO, QA–QD)
  art.push(R(1180, 52, 60, 214, '#fff'), T(1210, 46, 'Up/Down counter', { fs: 8.5, w: 1 }));
  const ucIn = ['EN', 'UD', 'C', 'LD', 'A', 'B', 'CC', 'D'], ucLbl = ['EN̅', 'U̅/D', '', 'LD̅', 'A', 'B', 'C', 'D'];
  const ucI = ucIn.map((k, i) => { const y = 64 + i * 26; if (k === 'C') art.push(`<path d="M1180 ${y - 4}l6 4l-6 4" fill="none" stroke="#1d2b3a" stroke-width="1.4"/>`); return pin('UC' + k, 1146, y, 1180, ucLbl[i]); });
  const ucO = [['MM', 'Max/Min', 64], ['RCO', 'RCO̅', 90], ['QA', 'QA', 168], ['QB', 'QB', 194], ['QC', 'QC', 220], ['QD', 'QD', 246]].map(([k, l, y]) => pin('UC' + k, 1274, y, 1240, l, 'r'));
  add('UC', 'UDC', ucI, ucO, [3]);
  // 4-bit adder
  art.push(R(1180, 528, 60, 206, '#fff'), T(1210, 522, '4-bit adder', { fs: 8.5, w: 1 }), T(1210, 640, 'Σ', { fs: 16 }));
  const adI = ['X0', 'X1', 'X2', 'X3', 'Y0', 'Y1', 'Y2', 'Y3', 'CI'].map((k, i) => pin('AD' + k, 1146, 538 + i * 23, 1180, k === 'CI' ? 'Cin' : k));
  const adO = ['S0', 'S1', 'S2', 'S3', 'CO'].map((k, i) => pin('AD' + k, 1274, k === 'CO' ? 722 : 582 + i * 23, 1240, k === 'CO' ? 'Cout' : k, 'r'));
  add('AD', 'ADD4', adI, adO);
  // monoflop (trigger ↑ / ↓, time set by the knob) and BCD counter (C, EN → Q0–Q3, with LEDs)
  art.push(R(910, 584, 50, 70, '#fff'), T(935, 578, 'Monoflop', { fs: 8.5, w: 1 }), T(935, 624, '1⎍', { fs: 10 }));
  const moI = [pin('MOA', 876, 596, 910, '↑'), pin('MOB', 876, 640, 910, '↓')];
  art.push(bubble(960, 640)); const moO = [pin('MOQ', 982, 596, 960, 'Q', 'r'), pin('MON', 982, 640, 966, '', 'r')];
  art.push(`<circle cx="935" cy="690" r="17" fill="#1c1d1f"/><circle cx="935" cy="690" r="12" fill="#f4f4f2" stroke="#bbb"/>`, T(906, 712, 't min', { fs: 7.5 }), T(966, 712, 't max', { fs: 7.5 }));
  add('MO', 'MONO', moI, moO);
  art.push(R(1040, 584, 50, 110, '#fff'), T(1065, 578, 'BCD Counter', { fs: 8.5, w: 1 }), `<path d="M1040 592l6 4l-6 4" fill="none" stroke="#1d2b3a" stroke-width="1.4"/>`);
  const bcI = [pin('BCC', 1006, 596, 1040, ''), pin('BCEN', 1006, 640, 1040, 'EN')];
  const bcO = [0, 1, 2, 3].map(i => { art.push(`<circle id="d5bcl${i}" cx="1110" cy="${596 + i * 26}" r="4.5" fill="#5a1c1c"/>`); return pin('BCQ' + i, 1124, 596 + i * 26, 1090, 'Q' + i, 'r'); });
  add('BC', 'BCD', bcI, bcO, [1]);

  // ---------- digital outputs (8 LED indicators) and two-digit 7-segment display ----------
  art.push(R(1306, 46, 56, 300, '#a9b3c4', 'none', { rx: 4 }), T(1334, 362, 'Digital Output', { fs: 10, w: 1 }));
  for (let i = 0; i < 8; i++) { const y = 66 + i * 34; art.push(R(1320, y - 10, 22, 20, '#fff'), T(1331, y + 4, '1', { fs: 9 }), `<circle id="d5led${i}" cx="1352" cy="${y}" r="6" fill="#3b1212" stroke="#111"/>`, Ln(1300, y, 1320, y)); jack('LED' + i, 1296, y); }
  art.push(R(1286, 470, 96, 232, '#a9b3c4', 'none', { rx: 4 }), `<rect x="1296" y="478" width="76" height="46" rx="3" fill="#1a1414"/>`);
  art.push(T(1315, 516, '', { fs: 34 }).replace('<text', '<text id="d5seg0" fill="#ff3b30"'), T(1351, 516, '', { fs: 34 }).replace('<text', '<text id="d5seg1" fill="#ff3b30"'));
  ['A', 'B', 'C', 'D'].forEach((l, i) => { const y = 544 + i * 22; art.push(T(1304, y + 3, l, { fs: 9 }), T(1342, y + 3, l, { fs: 9 })); jack('SG1' + l, 1320, y); jack('SG0' + l, 1358, y); });
  art.push(T(1306, 640, 'EN', { fs: 9 }), T(1366, 640, 'CLR', { fs: 9 })); jack('SGEN', 1324, 636); jack('SGCLR', 1346, 636);
  art.push(`<g class="d5ctl" tabindex="0" role="switch" aria-label="Hex" onclick="d5Hex()" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();d5Hex()}" style="cursor:pointer"><rect x="1312" y="656" width="44" height="16" rx="8" fill="#3a4048"/><circle id="d5hex" cx="1320" cy="664" r="7" fill="#e9edf2" stroke="#222"/></g>`, T(1306, 690, 'Hex', { fs: 9 }), T(1364, 690, 'Dec', { fs: 9 }), T(1334, 712, '7 Segment Display', { fs: 9.5, w: 1 }));

  // ---------- function tables on the right (titles as printed; contents follow the modelled behaviour) ----------
  [['JK flip-flops with set and reset', ['S̅ R̅ → Q', '0 1 → 1 (set)', '1 0 → 0 (reset)', 'J K on C↓: 00 hold, 10 set, 01 reset, 11 toggle']],
    ['JK flip-flops with reset', ['R̅ = 0 → Q = 0', 'J K on C↓: hold / set / reset / toggle']],
    ['D flip-flops', ['on C↑: Q = D']],
    ['4-bit BCD counter', ['C↓ with EN = 1: count 0…9 → 0']],
    ['4-bit binary counter (up/down)', ['LD̅ = 0: Q = DCBA', 'C↑, EN̅ = 0: U̅/D = 0 up, 1 down', 'EN̅ = 1: hold', 'Max/Min at 15 (up) or 0 (down)']],
    ['4-bit binary adder', ['S = X + Y + Cin, carry → Cout']]].forEach(([t, rows], k) => {
    const y = 46 + k * 116;
    art.push(R(1398, y, 168, 108, '#a9b3c4', 'none', { rx: 3 }), T(1406, y + 15, 'Function table', { fs: 9, a: 'start', c: '#fff' }), T(1406, y + 29, t, { fs: 9, a: 'start', w: 1, c: '#fff' }));
    rows.forEach((r, i) => art.push(T(1406, y + 48 + i * 15, r, { fs: 8.5, a: 'start' })));
  });

  // ---------- supply rails along the bottom ----------
  art.push(Ln(330, 750, 840, 750, '#d33', 2.5), T(790, 742, '+5V DC', { fs: 11, w: 1 }), Ln(880, 750, 1290, 750, '#333', 2.5), T(1260, 742, 'GND', { fs: 11, w: 1 }));
  for (let x = 338; x <= 832; x += 26) jack('P5', x, 750);
  for (let x = 888; x <= 1282; x += 26) jack('GND', x, 750);
  return { sockets: S, blocks, art: art.join('') };
})();

BOARDS.B5 = {
  name: { ar: 'Board 5 — لوحة التدريب الرقمية (Digital Trainer Board 33 000)', en: 'Board 5 — Digital Trainer Board 33 000' },
  short: 'Board 5', W: 1590, H: 800, pitch: 23, theme: 'white2', gnd: 'GND', logic: true,
  build() { return B5.sockets.map(s => ({ ...s })); },
  sources: [
    { id: 'p5', key: ['P5', 'GND'], kind: 'dc', V: 5, Ilim: 1, tag: 'C', label: '+5V DC (internal supply)', note: { ar: 'الحد 1A افتراض؛ الجهد مطبوع على اللوحة', en: 'The 1 A limit is an assumption; 5 V is printed on the board' } },
    { id: 'd5in', kind: 'd5in', key: ['SW0…SW7', 'KEY0', 'KEY1'], tag: 'C', get label() { return L({ ar: 'مدخلات رقمية: 8 مفاتيح ومفتاحا نبضة', en: 'Digital Input: 8 switches, 2 pulse keys' }); } },
    { id: 'd5clk', kind: 'd5clk', key: ['F', 'F/2', 'F/4', 'F/8', 'F/16'], tag: 'U', get label() { return L({ ar: 'مولد الساعة', en: 'Clock generator' }); }, note: { ar: 'مدى التردد غير مقروء في الصورة؛ نُمذج 1Hz–10kHz', en: 'Frequency range not legible; modelled 1 Hz–10 kHz' } },
    { id: 'd5logic', kind: 'd5logic', key: ['gates, flip-flops, counters, adder, monoflop'], tag: 'I', get label() { return L({ ar: 'الكتل المنطقية (5 V، نموذج سلوكي)', en: 'Logic blocks (5 V, behavioural)' }); }, note: { ar: 'السلوك من الرموز وجداول الدوال المطبوعة؛ عائلة الدوائر (TTL/CMOS) غير مكتوبة', en: 'Behaviour from the symbols and printed tables; logic family (TTL/CMOS) not printed' } }
  ],
  unverified: {
    ar: ['المدخل غير الموصول يُقرأ L (منخفض)، عدا S̅ وR̅ وLD̅ فتُقرأ H (فالعداد الثنائي غير الموصول يعدّ صعودًا). على اللوحة الحقيقية قد يختلف حسب عائلة الدوائر.',
      'القلابات JK تنقلب على الحافة الهابطة وD على الحافة الصاعدة، وS̅/R̅ فعّالة عند المنخفض — مستنتج من الجداول المطبوعة غير المقروءة بالكامل.',
      'مدى مولد النبضات ومدى زمن المونوفلوب (نُمذج 0.05–5 ثانية) غير مقروءين.',
      'شرائط المقابس الخمسة على الجوانب الرمادية افتُرض أنها موصولة داخليًا كل خمسة معًا.',
      'وظيفة EN وCLR في شاشة 7 مقاطع: EN=1 تعرض (غير الموصول = 1)، CLR=1 تطفئ — افتراض.',
      'مفتاحا النبضة: في الصورة 5 مقابس (غالبًا Q وQ̅)، والنموذج مقبس واحد لكل مفتاح.',
      'مخارج تقسيم الساعة F/2…F/16 نُمذجت عدادًا متتابعًا يتغير مع الحافة الهابطة لـ F (افتراض)؛ وقد تكون مفاتيح الإدخال ثلاثية الوضع (H L H).'],
    en: ['An unconnected input reads L, except S̅, R̅ and LD̅, which read H (so an unconnected binary counter counts up). The real board may differ with its logic family.',
      'JK flip-flops toggle on the falling edge, D on the rising edge, S̅/R̅ active low — inferred from printed tables not fully legible.',
      'Clock range and monoflop time range (modelled 0.05–5 s) not legible.',
      'The five-jack strips beside the grey blocks are assumed joined in fives.',
      '7-segment EN / CLR: EN = 1 shows (unconnected = 1), CLR = 1 blanks — assumption.',
      'Pulse keys: the photo shows 5 jacks (probably Q and Q̅); the model has one jack per key.',
      'Clock outputs F/2…F/16 are modelled as a ripple divider switching on F\'s falling edge (assumption). The input switches may be three-position (H L H).']
  }
};

// ---------- controls and live indicators ----------
function d5Mains() { sfx('click'); mutate(P => { P.mains = !P.mains; }); if (S.P.mains && !S.running) setRun(true); d5Live(); }   // the board's own power switch: on starts the simulation
function d5Toggle(i) {
  sfx('click');
  mutate(P => { P.src.d5.sw[i] = P.src.d5.sw[i] ? 0 : 1; }); d5Live();
  const ar = S.lang === 'ar';
  if (!S.P.mains || !S.running) toast(ar ? 'اللوحة مطفأة: اضغط مفتاح MAINS أعلى يسار اللوحة لتعمل المخارج' : 'The board is off: press the MAINS switch at its top left');
  else if (S.P.comps.some(c => c.type === 'LAMP')) toast(ar ? 'مخرج البوابة 5 V بتيار محدود لا يضيء مصباح 12 V — صِل المخرج بمؤشرات Digital Output أو عبر ترانزستور' : 'A 5 V gate output cannot light a 12 V lamp — use the Digital Output indicators or a transistor driver');
}
function d5Key(i, on) { const k = S.P.src.d5.key; if (!!k[i] === !!on) return; if (on) sfx('click'); k[i] = on ? 1 : 0; sendNet(true); d5Live(); }   // no debounce: a quick press must not merge with its release
function d5Set(k, v) { S.P.src.d5[k] = v; scheduleSave(); sendNet(); }
function d5Hex() { mutate(P => { P.src.d5.hex = !P.src.d5.hex; }); d5Live(); }
const D5_SEG = '0123456789AbCdEF';
function d5Live() {
  if (S.board !== 'B5') return;
  const P = S.P, d = P.src.d5, on = P.mains, o = S.last && S.last.obs, hi = k => !!(o && o[k] && o[k].mean > 2.5);
  const set = (id, a, v) => { const e = document.getElementById(id); if (e) e.setAttribute(a, v); };
  set('d5pwr', 'fill', on ? '#38e07b' : '#20313b');
  set('d5mains', 'fill', on ? '#ff5252' : '#7a1d1d'); set('d5mains', 'y', on ? 92 : 98);
  for (let i = 0; i < 8; i++) { set('d5sw' + i, 'cx', d.sw[i] ? 239 : 225); set('d5sw' + i, 'aria-checked', d.sw[i] ? 'true' : 'false'); set('d5led' + i, 'fill', on && hi('D5L' + i) ? '#ff3030' : '#3b1212'); }
  for (let i = 0; i < 2; i++) set('d5key' + i, 'fill', d.key[i] ? '#9fd3ff' : '#e9edf2');
  for (let i = 0; i < 4; i++) set('d5bcl' + i, 'fill', on && hi('D5B' + i) ? '#ff3030' : '#5a1c1c');
  set('d5hex', 'cx', d.hex ? 1320 : 1348);
  for (const dg of [0, 1]) {
    const e = document.getElementById('d5seg' + dg); if (!e) continue;
    const v = ['A', 'B', 'C', 'D'].reduce((a, l, k) => a + (hi(`D5S${dg}${l}`) ? 1 << k : 0), 0);
    const show = on && S.running && (!o || !o.D5SEN || o.D5SEN.mean > 2.5) && !hi('D5SCLR');
    e.textContent = !show ? '' : d.hex || v < 10 ? D5_SEG[v] : '-';
  }
}
// circuit elements of the board. Only blocks with at least one jack in use enter the circuit (an untouched board would be
// hundreds of idle nodes); returns the highest clock frequency in use, which sets the simulation step.
function d5Elems(P, keyOf, nodeOf, add, obs) {
  const d = P.src.d5, gnd = nodeOf('GND'), p5 = nodeOf('P5'), dc = v => ({ kind: 'dc', offs: v }), used = new Set();
  for (const w of P.wires) used.add(keyOf(w.a)).add(keyOf(w.b));
  for (const M of ['M1', 'M2', 'M3']) used.add(keyOf(P.inst[M].red)).add(keyOf(P.inst[M].black));
  P.inst.SC.ch.forEach(c => used.add(keyOf(c.tip)).add(keyOf(c.clip)));
  let fclk = 0;
  if (P.mains) {
    for (let i = 0; i < 8; i++) if (used.has('SW' + i)) add({ id: 'S_d5sw' + i, type: 'VS', n: [nodeOf('SW' + i), gnd], p: { wave: dc(d.sw[i] ? 5 : 0), Rint: 50, Ilim: 0.05 } });
    for (let i = 0; i < 2; i++) if (used.has('KEY' + i)) add({ id: 'S_d5key' + i, type: 'VS', n: [nodeOf('KEY' + i), gnd], p: { wave: dc(d.key[i] ? 5 : 0), Rint: 50, Ilim: 0.05 } });
    for (let k = 0; k < 5; k++) if (used.has('CLK' + k)) { fclk = d.clk; add({ id: 'S_d5clk' + k, type: 'VS', n: [nodeOf('CLK' + k), gnd], p: { wave: { kind: 'square', amp: 2.5, offs: 2.5, freq: d.clk / 2 ** k, phase: -360 * (2 ** k - 1) / 2 ** (k + 1) }, Rint: 50, Ilim: 0.05 } }); }   // ripple divider: F/2…F/16 change on F's falling edge, never with its rising edge
  }
  for (const b of B5.blocks) {
    if (!b.ins.concat(b.outs).some(k => used.has(k))) continue;
    const ins = b.ins.map(nodeOf), outs = b.outs.map(nodeOf);
    add({ id: 'S_d5' + b.id, type: 'DEV', n: [...ins, ...outs, p5, gnd], p: { dev: 'dig', fn: b.fn, Rout: 50, T: d.mono } });
    ins.forEach((n, k) => add({ id: `S_d5${b.id}_p${k}`, type: 'R', n: [n, b.up.includes(k) ? p5 : gnd], p: { R: b.up.includes(k) ? 10e3 : 100e3 } }));
  }
  const watch = (key, jack, pullUp) => { if (!used.has(jack)) return; add({ id: 'S_d5in' + jack, type: 'R', n: [nodeOf(jack), pullUp ? p5 : gnd], p: { R: pullUp ? 10e3 : 100e3 } }); obs.push({ key, k: 'V', a: nodeOf(jack), b: gnd }); };
  for (let i = 0; i < 8; i++) watch('D5L' + i, 'LED' + i);
  for (let i = 0; i < 4; i++) if (used.has('BCQ' + i)) obs.push({ key: 'D5B' + i, k: 'V', a: nodeOf('BCQ' + i), b: gnd });
  for (const dg of [0, 1]) for (const l of ['A', 'B', 'C', 'D']) watch(`D5S${dg}${l}`, `SG${dg}${l}`);
  watch('D5SEN', 'SGEN', true); watch('D5SCLR', 'SGCLR');
  return fclk;
}
