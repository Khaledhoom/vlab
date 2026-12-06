// ===== Board definitions: geometry follows the reference photos (photo pixel coordinates) =====
// tag: C = confirmed from photo, I = inferred (engineering judgement), U = unverified / needs field check
const MAINS_HZ = 60; // sticker on Board 2 photo reads "220V 60Hz"

function gridSockets(list, o) {
  for (let j = 0; j < o.rows; j++) for (let i = 0; i < o.cols; i++)
    list.push({ id: `g${j}_${i}`, x: o.x0 + o.dx * i, y: o.y0 + o.dy * j, key: `g${j}_${i}`, kind: 'grid' });
}

const BOARDS = {
  B1: {
    name: { ar: 'Board 1 — اللوحة الزرقاء (Electronic Board)', en: 'Board 1 — Blue board (Electronic Board)' },
    short: 'Board 1', W: 1430, H: 787, pitch: 50.9, theme: 'blue', gnd: 'GND',
    build() {
      const s = [];
      gridSockets(s, { rows: 12, cols: 15, x0: 658.7, y0: 63.3 + 52.5, dx: 50.9, dy: 52.5 });
      s.forEach(o => { const [j, i] = o.id.slice(1).split('_').map(Number); o.id = o.key = `g${j + 1}_${i}`; });
      for (let i = 0; i <= 14; i += 2) {
        s.push({ id: `bt${i}`, x: 658.7 + 50.9 * i, y: 63.3, key: 'busT', kind: 'bus' });
        s.push({ id: `bb${i}`, x: 658.7 + 50.9 * i, y: 63.3 + 52.5 * 13, key: 'busB', kind: 'bus' });
      }
      const T = [[0, 'P15', '+15V / 0,8A'], [2, 'M15', '-15V / 0,8A'], [4, 'VAR', '0…25V / 0,4A'], [6, 'GEN1', '0…25Vpp / 0,1A'],
        [7, 'GEN2', '0…25Vpp / 0,1A'], [8, '5VP', '+'], [9, '5VM', '−'], [10, 'L1', 'L1'], [11, 'L2', 'L2'], [12, 'L3', 'L3'], [13, 'GND', 'N / 0V']];
      for (const [j, k, l] of T) s.push({ id: 't' + k, x: 606.7, y: 63.3 + 52.5 * j, key: k, kind: 'term', label: l });
      s.push({ id: 'tAC1a', x: 330, y: 68, key: 'AC1a', kind: 'term' }, { id: 'tAC1b', x: 330, y: 100, key: 'AC1b', kind: 'term' });
      return s;
    },
    sources: [
      { id: 'p15', key: ['P15', 'GND'], kind: 'dc', V: 15, Ilim: 0.8, tag: 'C', label: '+15V / 0.8A' },
      { id: 'm15', key: ['M15', 'GND'], kind: 'dc', V: -15, Ilim: 0.8, tag: 'C', label: '−15V / 0.8A' },
      { id: 'var', key: ['VAR', 'GND'], kind: 'vdc', min: 0, max: 25, Ilim: 0.4, tag: 'C', label: 'DC 0…25V / 0.4A' },
      { id: 'gen', key: [['GEN1', 'GND'], ['GEN2', 'GND']], kind: 'gen', ampMode: 'pp', ampMax: 25, Ilim: 0.1, Rout: 50, waves: ['sine', 'tri', 'square', 'ttl'],
        fmin: 0.1, fmax: 100000, offset: 12.5, duty: true, tag: 'C', label: 'DDS + DC + PWM Waveform Generator',
        note: { ar: 'نوع المخرجين (مكبّر / مباشر) ومقاومة الخرج 50Ω غير مؤكدة', en: 'Exact difference between the two outputs and 50 Ω output resistance are unverified' } },
      { id: 'v5', key: ['5VP', '5VM'], kind: 'dc', V: 5, Ilim: 0.1, floating: true, tag: 'U', label: '5VDC / 0.1A',
        note: { ar: 'هل الطرف (−) متصل بـ 0V داخليًا؟ غير مؤكد — نُمذج كمصدر معزول', en: 'Is (−) tied to 0V internally? Unverified — modelled floating' } },
      { id: 'ac1', key: ['AC1a', 'AC1b'], kind: 'ac', Vrms: 24, f: MAINS_HZ, floating: true, Rint: 0.5, tag: 'C', label: 'AC SUPPLY 24V~' },
      { id: 'tp', key: ['L1', 'L2', 'L3', 'GND'], kind: '3ph', Vph: 7, f: MAINS_HZ, Rint: 0.5, tag: 'C', label: 'G (3~) 7/12 Vrms',
        note: { ar: 'التردد (60Hz من الشبكة) غير مكتوب على اللوحة', en: 'Frequency (60 Hz from mains) not printed on board' } }
    ],
    unverified: {
      ar: ['هل طرف التغذية الجانبي متصل بأول ثقب في الصف؟ نُمذجه منفصلًا (يحتاج سلكًا).', 'الصف العلوي والسفلي: الخطوط البيضاء تدل على ناقل (Bus) — مؤكد بصريًا، يُنصح بقياس استمرارية.', 'مداخل القياس USB ومدخل الأوسيلسكوب ISO لا تُحاكى (أجهزة حاسوب خارجية).', 'مقاومة خرج مولد الإشارات.'],
      en: ['Is each side terminal tied to the first socket of its row? Modelled separate (needs a wire).', 'Top/bottom rows: white printed lines indicate a bus — visually confirmed; continuity check advised.', 'USB measuring inputs and ISO scope input are not simulated (external PC instruments).', 'Generator output resistance.']
    }
  },
  B2: {
    name: { ar: 'Board 2 — ETS Electronic Circuits Board', en: 'Board 2 — ETS Electronic Circuits Board' },   // model number not legible in the photos
    short: 'Board 2', W: 1400, H: 760, pitch: 47, theme: 'white', gnd: 'GND',
    build() {
      const s = [];
      gridSockets(s, { rows: 13, cols: 14, x0: 730, y0: 70, dx: 47, dy: 50 });
      const T = [['P15', '+DC ?'], ['M15', '−DC ?'], ['GND', 'GND'], ['VAR', '0–30V max 1A'], ['GND', 'GND'], ['GEN1', 'Output'], ['GND', 'GND'], ['L1', 'L1'], ['L2', 'L2'], ['L3', 'L3'], ['GND', 'N (GND)']];
      T.forEach(([k, l], i) => s.push({ id: 't' + k + i, x: 668, y: 70 + 60 * i, key: k, kind: 'term', label: l }));
      s.push({ id: 'tAC1a', x: 470, y: 300, key: 'AC1a', kind: 'term' }, { id: 'tAC1b', x: 520, y: 300, key: 'AC1b', kind: 'term' },
        { id: 'tAC2a', x: 580, y: 300, key: 'AC2a', kind: 'term' }, { id: 'tAC2b', x: 630, y: 300, key: 'AC2b', kind: 'term' });
      return s;
    },
    sources: [
      { id: 'p15', key: ['P15', 'GND'], kind: 'dc', V: 15, Ilim: 1, tag: 'U', label: 'Fixed +DC (assumed +15V / 1A)', note: { ar: 'القيمة غير مقروءة في الصور؛ +15V افتراض للمحاكاة حتى تُقاس على البورد', en: 'Not legible in the photos; +15 V is an assumption until measured on the board' } },
      { id: 'm15', key: ['M15', 'GND'], kind: 'dc', V: -15, Ilim: 1, tag: 'U', label: 'Fixed −DC (assumed −15V / 1A)', note: { ar: 'القيمة غير مقروءة في الصور؛ −15V افتراض للمحاكاة', en: 'Not legible in the photos; −15 V is an assumption' } },
      { id: 'var', key: ['VAR', 'GND'], kind: 'vdc', min: 0, max: 30, Ilim: 1, tag: 'I', label: 'Variable DC 0–30V, max 1A', note: { ar: 'الحد الأعلى 30V مقروء جزئيًا من الصورة', en: '30 V upper limit partially legible in photo' } },
      { id: 'gen', key: [['GEN1', 'GND']], kind: 'gen', ampMode: 'pk', ampMax: 10, Ilim: 0.2, Rout: 50, waves: ['sine', 'tri', 'square'], fmin: 1, fmax: 100000, fixed1k: true, tag: 'U', label: 'Function Generator',
        note: { ar: 'مدى السعة والتردد ومقاومة الخرج غير مقروءة في الصورة', en: 'Amplitude/frequency range and output impedance not legible in photo' } },
      { id: 'ac1', key: ['AC1a', 'AC1b'], kind: 'ac', Vrms: 24, f: MAINS_HZ, floating: true, Rint: 0.5, tag: 'C', label: 'AC 24V~' },
      { id: 'ac2', key: ['AC2a', 'AC2b'], kind: 'ac', Vrms: 12, f: MAINS_HZ, floating: true, Rint: 1, tag: 'U', label: 'AC 2 (assumed 12V~)', note: { ar: 'جهد المخرج الثاني وتياره غير مقروءين؛ 12V~ افتراض للمحاكاة', en: 'Second output voltage and current not legible; 12 V~ is an assumption' } },
      { id: 'tp', key: ['L1', 'L2', 'L3', 'GND'], kind: '3ph', Vph: null, f: MAINS_HZ, Rint: 0.5, tag: 'U', label: 'Three-phase source', note: { ar: 'جهد المصدر ثلاثي الطور غير مكتوب في الصورة — أدخل القيمة المقاسة لتفعيله', en: 'Three-phase voltage not visible — enter the measured value to enable it' } }
    ],
    unverified: {
      ar: ['قيم المصدر الثابت ±DC والمخرج المتردد الثاني (يُفترض 12V~) ورقم الطراز غير مقروءة في الصور — القيم المستخدمة افتراضات.', 'عدد أعمدة وصفوف الشبكة (14×13) تقدير من صورة مائلة — نحتاج صورة علوية مستقيمة.', 'الخطوط الزرقاء على حواف الشبكة: هل هي نواقل؟ لم تُعتبر متصلة.', 'أطراف GND المتعددة نفترض أنها عقدة واحدة (استنتاج من التسمية).', 'مدى مولد الإشارات ومقاومة خرجه.', 'جهد المصدر ثلاثي الطور.'],
      en: ['Fixed ±DC values, the second AC output (assumed 12 V~) and the model number are not legible in the photos — values used are assumptions.', 'Grid count (14×13) estimated from an angled photo — need a straight top-down photo.', 'Blue lines along grid edges: buses? Not treated as connected.', 'Multiple GND terminals assumed to be one node (inferred from label).', 'Generator range and output impedance.', 'Three-phase voltage.']
    }
  },
  B3: {
    name: { ar: 'Board 3 — ETS 32200 Electronic Circuits Board II', en: 'Board 3 — ETS 32200 Electronic Circuits Board II' },
    short: 'Board 3', W: 1398, H: 746, pitch: 48.46, theme: 'white2', gnd: 'GND',
    build() {
      const s = [];
      gridSockets(s, { rows: 12, cols: 14, x0: 707, y0: 100, dx: 48.46, dy: 48.7 });
      for (let i = 0; i < 14; i++) {
        s.push({ id: `bt${i}`, x: 707 + 48.46 * i, y: 50, key: 'busT', kind: 'bus', red: i === 0 || i === 13 });
        s.push({ id: `bb${i}`, x: 707 + 48.46 * i, y: 685, key: 'busB', kind: 'bus' });
      }
      const T = [[51, 'FDCP', '+', 'red'], [100, 'FDCM', '−', 'blue'], [197, 'VARP', '+', 'red'], [246, 'VARM', '−', 'blue'], [342, 'GEN1', 'Output'], [487, 'L1', 'L1'], [536, 'L2', 'L2'], [585, 'L3', 'L3'], [685, 'GND', 'GND']];
      for (const [y, k, l, c] of T) s.push({ id: 't' + k, x: 658, y, key: k, kind: 'term', label: l, color: c });
      [[242, 'TR1a'], [283, 'TR1b'], [337, 'TR2a'], [377, 'TR2b']].forEach(([y, k]) => s.push({ id: 't' + k, x: 197, y, key: k, kind: 'term' }));
      return s;
    },
    sources: [
      { id: 'p15', key: ['FDCP', 'GND'], kind: 'dc', V: 15, Ilim: 1, tag: 'I', label: 'Fixed DC (red)', note: { ar: 'قيمة +15V مستنتجة — النص في الصورة غير مقروء', en: '+15 V inferred — text not legible' } },
      { id: 'm15', key: ['FDCM', 'GND'], kind: 'dc', V: -15, Ilim: 1, tag: 'I', label: 'Fixed DC (blue)', note: { ar: 'قيمة −15V مستنتجة', en: '−15 V inferred' } },
      { id: 'var', key: ['VARP', 'VARM'], kind: 'vdc', min: 0, max: 30, Ilim: 1, floating: true, tag: 'U', label: 'Variable DC (LCD U/I)', note: { ar: 'المدى 0–30V وعزل الطرف الأزرق غير مؤكدين', en: '0–30 V range and isolation of blue terminal unverified' } },
      { id: 'gen', key: [['GEN1', 'GND']], kind: 'gen', ampMode: 'pk', ampMax: 10, Ilim: 0.2, Rout: 50, waves: ['sine', 'tri', 'square'], fmin: 0.1, fmax: 100000, tag: 'U', label: 'Function Generator (LCD)', note: { ar: 'الشاشة تعرض Up (قيمة قمة) — المدى غير مؤكد', en: 'LCD shows Up (peak) — range unverified' } },
      { id: 'ac1', key: ['TR1a', 'TR1b'], kind: 'ac', Vrms: 12, f: MAINS_HZ, floating: true, Rint: 1, tag: 'U', label: 'Transformer winding 1 (assumed 12V~)' },
      { id: 'ac2', key: ['TR2a', 'TR2b'], kind: 'ac', Vrms: 12, f: MAINS_HZ, floating: true, Rint: 1, tag: 'U', label: 'Transformer winding 2 (assumed 12V~)' },
      { id: 'tp', key: ['L1', 'L2', 'L3', 'GND'], kind: '3ph', Vph: 0, adj: true, vmax: 12, f: 50, Rint: 0.5, tag: 'U', label: 'Three-phase source (Amplitude/Frequency)', note: { ar: 'الشاشة تعرض 50Hz و Ueff — المدى الأقصى غير مؤكد', en: 'LCD shows 50 Hz and Ueff — max range unverified' } }
    ],
    unverified: {
      ar: ['قيم المصدر الثابت (±15V) مستنتجة.', 'جهد ملفات المحول (12V~) وتيارها غير واضحين في الصورة.', 'هل الطرف الأزرق للمصدر المتغير متصل بـ GND؟ نُمذجه معزولًا.', 'الخط الأسود السميك (GND) هل يتصل بالناقل السفلي؟ لم يُعتبر متصلًا.', 'الناقل العلوي (طرفاه أحمران) والسفلي: معتبران نواقل من الشريط الرمادي.'],
      en: ['Fixed DC values (±15 V) inferred.', 'Transformer winding voltage/current not legible.', 'Is the variable supply blue terminal tied to GND? Modelled floating.', 'Does the thick black GND line connect to the bottom bus? Not assumed.', 'Top bus (red ends) and bottom bus treated as buses from the grey band.']
    }
  }
};

// ----- board artwork (SVG strings). Every drawn detail is taken from the reference photos. -----
function boardArt(id) {
  const B = BOARDS[id], W = B.W, H = B.H;
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 12}" fill="${o.c || '#fff'}" text-anchor="${o.a || 'start'}" font-family="Arial,Helvetica,sans-serif"${o.w ? ' font-weight="700"' : ''}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${s}</text>`;
  const rect = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx || 0}" fill="${o.f || 'none'}" stroke="${o.s || 'none'}" stroke-width="${o.sw || 2}"/>`;
  const line = (d, c = '#fff', w = 2.2) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  // rotary knob with a printed scale: labels spread over a0..a1 degrees (0 = up)
  const knob = (x, y, r, labels = [], o = {}) => {
    const a0 = o.a0 == null ? -135 : o.a0, a1 = o.a1 == null ? 135 : o.a1, n = o.ticks || Math.max(labels.length, 2), c = o.c || '#fff';
    let g = '';
    for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180; g += line(`M${x + Math.sin(a) * (r + 4)} ${y - Math.cos(a) * (r + 4)}L${x + Math.sin(a) * (r + 10)} ${y - Math.cos(a) * (r + 10)}`, c, 1.6); }
    labels.forEach((l, i) => { if (l === '') return; const a = (a0 + (a1 - a0) * i / Math.max(labels.length - 1, 1)) * Math.PI / 180; g += T(x + Math.sin(a) * (r + 21), y - Math.cos(a) * (r + 21) + 4, l, { fs: o.fs || 10, a: 'middle', c }); });
    const dark = o.style === 'dark';
    g += `<circle cx="${x}" cy="${y + 3}" r="${r + 1}" fill="#000" opacity=".35"/>`;
    g += dark ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#1c1d1f"/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="#f4f4f2" stroke="#bbb"/><path d="M${x} ${y - r * 0.68}V${y - r * 0.3}" stroke="#222" stroke-width="3" stroke-linecap="round"/>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gKnob)" stroke="#857c64"/>` + Array.from({ length: 18 }, (_, i) => { const a = i * 20 * Math.PI / 180; return `<path d="M${x + Math.sin(a) * r * .82} ${y - Math.cos(a) * r * .82}L${x + Math.sin(a) * r} ${y - Math.cos(a) * r}" stroke="#a79e84" stroke-width="1.2"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="${r * .55}" fill="#f6f1e2" stroke="#c9bf9f"/><path d="M${x} ${y - r * .15}V${y - r + 3}" stroke="#2a2a2a" stroke-width="3" stroke-linecap="round"/>`;
    return g;
  };
  const screws = () => [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20], [W / 2, 20], [W / 2, H - 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="#d4d8dc" stroke="#7d848b"/><path d="M${x - 4.5} ${y - 1.5}l9 3" stroke="#6b7178" stroke-width="1.6"/>`).join('');
  const iec = (x, y, sw) => `<rect x="${x}" y="${y}" width="${sw ? 108 : 70}" height="44" rx="5" fill="#1b1b1b" stroke="#555"/><path d="M${x + 10} ${y + 10}h36l6 8v16h-48v-16z" fill="#0c0c0c" stroke="#444"/>` + [16, 28, 40].map(dx => `<rect x="${x + dx}" y="${y + 20}" width="4" height="10" fill="#9a9a9a"/>`).join('') + (sw ? `<rect x="${x + 70}" y="${y + 7}" width="30" height="30" rx="3" fill="#111" stroke="#555"/><rect x="${x + 75}" y="${y + 10}" width="20" height="13" fill="#c9302c"/><text x="${x + 85}" y="${y + 33}" font-size="8" fill="#ccc" text-anchor="middle" font-family="Arial">O</text>` : '');
  const sym = (k, x, y, s = 1, c = '#fff') => {             // small waveform icons
    const p = { sine: `M${x} ${y}q${6 * s} -${12 * s} ${12 * s} 0t${12 * s} 0`, tri: `M${x} ${y}l${6 * s} -${10 * s}l${12 * s} ${20 * s}l${6 * s} -${10 * s}`, square: `M${x} ${y + 8 * s}v-${16 * s}h${12 * s}v${16 * s}h${12 * s}v-${16 * s}`, ttl: `M${x} ${y + 6 * s}h${6 * s}v-${12 * s}h${8 * s}v${12 * s}h${8 * s}` }[k];
    return line(p, c, 2);
  };
  const lcd = (x, y, w, h, id1, id2, bg = '#b9d6ec') => `<rect x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${h + 8}" rx="4" fill="#3a4048"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${bg}"/><rect x="${x}" y="${y}" width="${w}" height="${h / 2}" fill="#fff" opacity=".18"/>`
    + `<text id="${id1}" x="${x + 8}" y="${y + h * 0.42}" font-size="${h * 0.3}" font-family="'Share Tech Mono',monospace" fill="#0d2440"></text>` + (id2 ? `<text id="${id2}" x="${x + 8}" y="${y + h * 0.82}" font-size="${h * 0.3}" font-family="'Share Tech Mono',monospace" fill="#0d2440"></text>` : '');
  let g = '';
  if (id === 'B1') {
    const ty = j => 63.3 + 52.5 * j, tx = 595;
    g += `<defs><linearGradient id="gB1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b73c7"/><stop offset="1" stop-color="#2b5aa3"/></linearGradient></defs>`;
    g += `<rect width="${W}" height="${H}" rx="10" fill="url(#gB1)" filter="url(#fBoard)"/><rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="8" fill="none" stroke="#6b97dc" stroke-opacity=".45" stroke-width="2"/>` + screws();
    g += T(92, 30, '100…240V~  50/60Hz', { fs: 11, a: 'middle', w: 1 }) + iec(56, 40, false);
    g += `<rect x="56" y="122" width="46" height="92" rx="5" fill="#141414" stroke="#3b3b3b"/><rect x="63" y="132" width="32" height="40" rx="3" fill="#2f9e44"/><rect x="63" y="132" width="32" height="12" fill="#fff" opacity=".25"/><text x="79" y="198" font-size="14" fill="#ddd" text-anchor="middle" font-family="Arial">O</text>` + T(79, 114, 'MAINS', { fs: 12, a: 'middle', w: 1 });
    // waveform generator outline (follows the printed white frame in the photo)
    g += line('M140 115H330V370H490V535H140Z', '#fff', 2.4);
    g += knob(205, 182, 24, ['×1', '×10', '×100', '×1000', '×10000'], { a0: -120, a1: 120, fs: 10 }) + T(205, 132, '', {}) + T(150, 232, '0,1Hz…', { fs: 9 }) + T(205, 244, 'f COARSE', { fs: 10, a: 'middle' });
    g += T(205, 262, 'PWM DUTY CYCLE', { fs: 10.5, a: 'middle', w: 1 }) + knob(205, 315, 22, ['0%', '25', '50%', '75', '100%'], { a0: -135, a1: 135, fs: 9.5 });
    g += knob(205, 448, 24, [], { ticks: 5, a0: -120, a1: 120 }) + sym('sine', 160, 412, .8) + sym('tri', 186, 404, .7) + sym('square', 222, 400, .6) + sym('ttl', 250, 414, .55) + T(205, 492, 'WAVEFORM', { fs: 10, a: 'middle' }) + T(165, 492, 'TTL', { fs: 8 });
    g += knob(310, 448, 22, ['−12,5V', '', '0V', '', '+12,5V'], { a0: -130, a1: 130, fs: 9 }) + T(310, 395, 'DC OUT', { fs: 10, a: 'middle', w: 1 }) + T(310, 492, 'ZERO DRIFT', { fs: 9.5, a: 'middle' });
    g += knob(415, 448, 22, ['0', '5', '10', '15', '20', '25'], { a0: -135, a1: 135, fs: 9.5 }) + T(415, 395, '0…25 V', { fs: 10, a: 'middle', w: 1 }) + T(415, 492, 'WAVE LEVEL', { fs: 9.5, a: 'middle' });
    g += T(315, 512, 'DDS+DC+PWM', { fs: 11, a: 'middle', w: 1 }) + T(315, 527, 'WAVEFORM GENERATOR', { fs: 11, a: 'middle', w: 1 });
    // AC 24V
    g += rect(345, 50, 66, 58, { s: '#fff', sw: 2.2 }) + T(378, 72, '24V~', { fs: 13, a: 'middle', w: 1 }) + T(378, 90, 'AC', { fs: 10, a: 'middle' }) + T(378, 102, 'SUPPLY', { fs: 9, a: 'middle' }) + line('M332 68H345M332 100H345');
    // DC supply ±15V and lines to the side terminals
    g += rect(420, 50, 72, 140, { s: '#fff', sw: 2.2 }) + T(456, 72, '+15V', { fs: 12, a: 'middle', w: 1 }) + T(456, 110, 'DC', { fs: 12, a: 'middle', w: 1 }) + T(456, 125, 'SUPPLY', { fs: 10, a: 'middle' }) + T(456, 152, '0V', { fs: 12, a: 'middle' }) + T(456, 182, '-15V', { fs: 12, a: 'middle', w: 1 });
    g += line(`M492 68H${tx}V${ty(0)}`) + line(`M492 178H560V${ty(2)}H${tx}`) + line('M492 148H515v8m-9 0h18m-14 5h10m-6 5h2');
    g += rect(345, 215, 140, 130, { s: '#fff', sw: 2.2 }) + knob(410, 275, 28, ['0', '5', '10', '15', '20', '25'], { a0: -135, a1: 135, fs: 10.5 }) + T(415, 337, 'DC 0…25V', { fs: 11, a: 'middle', w: 1 }) + line(`M485 280H540V${ty(4)}H${tx}`) + line('M470 330v8m-9 0h18m-14 5h10m-6 5h2');
    // generator outputs: amplified (triangle) and direct, with the printed coupling capacitor
    g += line(`M490 ${ty(6)}H530`) + `<path d="M530 ${ty(6) - 12}V${ty(6) + 12}L552 ${ty(6)}Z" fill="none" stroke="#fff" stroke-width="2.2"/>` + line(`M552 ${ty(6)}H${tx}`);
    g += line(`M490 ${ty(7)}H${tx}`) + line(`M512 ${ty(6)}V${ty(6) + 18}M503 ${ty(6) + 18}h18M503 ${ty(6) + 24}h18M512 ${ty(6) + 24}V${ty(7)}`) + line(`M500 ${ty(7) + 14}v8m-9 0h18m-14 5h10m-6 5h2`);
    g += rect(522, 460, 54, 92, { s: '#fff', sw: 2.2 }) + T(549, 498, '5VDC', { fs: 11, a: 'middle', w: 1 }) + T(549, 515, '0,1A', { fs: 10, a: 'middle' }) + T(567, 478, '+', { fs: 12 }) + T(567, 545, '−', { fs: 12 }) + line(`M576 ${ty(8)}H${tx}M576 ${ty(9)}H${tx}`);
    // three-phase star generator
    g += rect(345, 568, 150, 140, { s: '#fff', sw: 2.2 }) + T(372, 598, 'G', { fs: 16, a: 'middle', w: 1 }) + T(372, 614, '(3~)', { fs: 11, a: 'middle' }) + T(455, 600, '7/12V', { fs: 11, a: 'middle', w: 1 }) + T(455, 614, 'rms', { fs: 9, a: 'middle' });
    g += line('M420 655V605M420 655L380 690M420 655L462 690') + `<circle cx="420" cy="655" r="4" fill="#fff"/>` + T(412, 600, 'L1', { fs: 10 }) + T(365, 702, 'L3', { fs: 10 }) + T(462, 702, 'L2', { fs: 10 }) + T(428, 672, 'N(0V)', { fs: 9 });
    g += line(`M495 ${ty(10)}H${tx}M495 ${ty(11)}H${tx}M495 ${ty(12)}H${tx}`) + line(`M420 659V${ty(13)}H${tx}`) + line(`M${tx - 10} ${ty(13) + 10}v8m-9 0h18m-14 5h10m-6 5h2`);
    // scope + measuring inputs (USB instruments, not simulated)
    g += `<rect x="48" y="578" width="44" height="40" rx="4" fill="#cfd5dc" stroke="#7a828a"/><rect x="58" y="590" width="24" height="16" rx="2" fill="#222"/>` + T(70, 570, 'ONLY OSC', { fs: 10, a: 'middle', w: 1 });
    g += rect(112, 568, 186, 74, { s: '#fff', sw: 2.2 }) + T(205, 586, 'OSCILLOSCOPE + INSTRUMENTS', { fs: 10, a: 'middle', w: 1 }) + T(140, 602, 'DC  AC', { fs: 9 }) + T(232, 602, 'AC  DC', { fs: 9 }) + [146, 166, 240, 260].map(x => `<circle cx="${x}" cy="612" r="4" fill="#9bb3d9"/>`).join('') + T(155, 632, 'ch A', { fs: 10 }) + T(240, 632, 'ch B', { fs: 10 }) + line('M188 622h30M203 622v10m-9 0h18') + T(205, 640, 'ISO GND', { fs: 8, a: 'middle' });
    g += `<rect x="48" y="676" width="44" height="40" rx="4" fill="#cfd5dc" stroke="#7a828a"/><rect x="58" y="688" width="24" height="16" rx="2" fill="#222"/>` + T(70, 668, 'USB', { fs: 10, a: 'middle', w: 1 });
    g += rect(112, 662, 186, 82, { s: '#fff', sw: 2.2 }) + T(205, 680, 'MEASURING INPUTS', { fs: 10.5, a: 'middle', w: 1 }) + T(135, 708, 'V₁', { fs: 11 }) + T(135, 732, 'V₂', { fs: 11 }) + T(222, 708, 'A₁', { fs: 11 }) + T(222, 732, 'A₂', { fs: 11 }) + [[160, 704], [160, 728], [248, 704], [248, 728]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#0d1a33" stroke="#9bb3d9"/><circle cx="${x + 28}" cy="${y}" r="4" fill="#0d1a33" stroke="#9bb3d9"/>`).join('');
    g += `<path d="M658.7 63.3H1371.3M658.7 745.8H1371.3" stroke="#eef3fb" stroke-width="3.2"/>` + T(1384, 32, 'CE', { fs: 14, w: 1, c: '#e8eefc' }) + T(1015, 778, 'ELECTRONIC BOARD', { fs: 11, a: 'middle', c: '#d5e0f3', ls: 1 });
  } else {
    const ink = '#2e4157', blue = '#4a6b96', panel = '#e4e7ea', B2 = id === 'B2';
    const sec = (x, y, w, h, title) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${panel}" stroke="#cdd2d7"/>` + (title ? T(x + 12, y + h - 10, title, { c: ink, fs: 12, w: 1, ls: .6 }) : '');
    const psu = (x, y, s = 1) => `<rect x="${x}" y="${y}" width="${100 * s}" height="${100 * s}" fill="#fff" stroke="#b9c0c7"/>` + line(`M${x + 100 * s} ${y}L${x} ${y + 100 * s}`, '#9aa4ae', 1.4) + line(`M${x + 14 * s} ${y + 28 * s}q${7 * s} -${12 * s} ${14 * s} 0t${14 * s} 0`, ink, 2.2) + line(`M${x + 62 * s} ${y + 72 * s}h${26 * s}M${x + 62 * s} ${y + 80 * s}h${6 * s}m${4 * s} 0h${6 * s}m${4 * s} 0h${6 * s}`, ink, 2.2);
    const led = (x, y, c = '#33d17a') => `<circle cx="${x}" cy="${y}" r="5" fill="${c}"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="1.6" fill="#fff" opacity=".7"/>`;
    const arrow = y => `<path d="M${B2 ? 684 : 676} ${y}h12m-5 -5 5 5-5 5" stroke="${blue}" stroke-width="2.4" fill="none"/>`;
    const motor = (x, y, r) => `<rect x="${x - r - 14}" y="${y - r - 14}" width="${2 * r + 28}" height="${2 * r + 28}" fill="#fff" stroke="#c6ccd2"/><circle cx="${x}" cy="${y}" r="${r}" fill="#d9dde1" stroke="#9aa2aa" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r * .62}" fill="#fff" stroke="#9aa2aa"/>`
      + [[0, '#d9534f'], [120, '#4f9ad9'], [240, '#4fb86a']].map(([a, c]) => `<rect x="${x - r * .18}" y="${y - r * .98}" width="${r * .36}" height="${r * .3}" rx="3" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('')
      + `<rect x="${x - r * .18}" y="${y - r * .25}" width="${r * .36}" height="${r * .5}" rx="3" fill="#f0c419" stroke="#987a10"/><path d="M${x - r * 1.05} ${y - r * .2}a${r * 1.08} ${r * 1.08} 0 0 1 ${r * .4} -${r * .78}" stroke="#333" stroke-width="2" fill="none" marker-end=""/>`;
    const star = (x, y, cols) => line(`M${x} ${y}v-46`, cols[0], 3) + line(`M${x} ${y}l-40 30`, cols[2], 3) + line(`M${x} ${y}l40 30`, cols[1], 3) + `<circle cx="${x}" cy="${y}" r="4" fill="#333"/>` + T(x - 6, y - 50, 'L₁', { c: ink, fs: 11 }) + T(x + 44, y + 40, 'L₂', { c: ink, fs: 11 }) + T(x - 56, y + 40, 'L₃', { c: ink, fs: 11 });
    g += `<rect width="${W}" height="${H}" rx="12" fill="${blue}" filter="url(#fBoard)"/><rect x="${B2 ? 30 : 8}" y="8" width="${W - (B2 ? 38 : 16)}" height="${H - 16}" rx="8" fill="#f4f5f4"/>` + screws();
    if (!B2) {
      g += T(22, 28, 'ELECTRONIC CIRCUITS BOARD II', { c: '#3b7a9a', fs: 14, w: 1, ls: .5 }) + T(1362, 32, 'CE', { c: ink, fs: 15, w: 1 });
      g += `<path d="M22 50h14m-5 -5 5 5-5 5" stroke="${blue}" stroke-width="2.4" fill="none"/>` + T(44, 47, '115V / 230V AC 50/60Hz', { c: ink, fs: 11 }) + T(44, 61, 'MAINS', { c: ink, fs: 11 }) + iec(26, 74, true);
      g += `<path d="M168 66l17 30h-34z" fill="#f4c20d" stroke="#3a3a3a" stroke-width="1.6"/>` + T(168, 92, '!', { c: '#111', fs: 15, a: 'middle', w: 1 }) + `<rect x="140" y="104" width="60" height="78" fill="#f2e04a" stroke="#b8a62a"/>` + ['Inbetrieb-', 'nahme nur', 'durch autor.', 'Personen!', 'Setting up', 'by authorized', 'persons only!'].map((l, i) => T(170, 116 + i * 10, l, { c: '#222', fs: 7.4, a: 'middle' })).join('');
      g += sec(18, 210, 190, 222, 'TRANSFORMER') + T(46, 330, 'mains', { c: ink, fs: 8, rot: -90 }) + line('M60 255q14 9 0 18q14 9 0 18q14 9 0 18q14 9 0 18q14 9 0 18q14 9 0 18', '#456', 2.2) + line('M84 240v170M90 240v170', '#456', 2);
      g += line('M128 232q-14 9 0 18q-14 9 0 18q-14 9 0 18', '#456', 2.2) + line('M128 323q-14 9 0 18q-14 9 0 18q-14 9 0 18', '#456', 2.2) + line('M128 232H186M128 286H186M128 323H186M128 377H186', '#888', 1.4) + T(150, 262, '?V', { c: ink, fs: 10 }) + T(150, 354, '?V', { c: ink, fs: 10 }) + led(166, 268, '#9aa') + led(166, 360, '#9aa');
      g += sec(214, 30, 436, 218, 'DC POWER SUPPLY') + psu(224, 40, 1.15) + line('M345 60H640', '#d33', 3) + line('M345 100H640', '#2c59c9', 3) + T(400, 80, 'Fixed DC Voltage', { c: ink, fs: 12 }) + led(560, 76, '#cbd') + led(560, 94, '#cbd');
      g += T(400, 150, 'Variable DC Voltage', { c: ink, fs: 12 }) + lcd(345, 160, 170, 40, 'lcdVarT', 'lcdVarT2') + knob(585, 182, 22, [], { style: 'dark', ticks: 9, c: ink });
      g += sec(214, 254, 436, 186, 'FUNCTION GENERATOR') + T(232, 282, 'Press', { c: ink, fs: 10 }) + T(232, 294, 'to change', { c: ink, fs: 10 }) + `<path d="M292 268v24m-5 -5 5 5 5-5" stroke="${ink}" stroke-width="2" fill="none"/><circle cx="318" cy="290" r="9" fill="#e53935" stroke="#7a1d1b"/>` + lcd(345, 268, 175, 40, 'lcdGen', 'lcdGen2');
      g += knob(420, 378, 24, [], { style: 'dark', ticks: 9, c: ink }) + T(420, 338, 'Frequency', { c: ink, fs: 11, a: 'middle' }) + knob(545, 378, 24, [], { style: 'dark', ticks: 9, c: ink }) + T(545, 338, 'Amplitude', { c: ink, fs: 11, a: 'middle' }) + T(612, 330, 'Output', { c: ink, fs: 9 }) + T(612, 342, '', { c: ink, fs: 8 });
      g += sec(18, 446, 632, 280, 'THREE-PHASE SOURCE') + motor(105, 545, 62) + lcd(345, 480, 175, 40, 'lcd3p', 'lcd3p2') + knob(285, 625, 24, [], { style: 'dark', ticks: 9, c: ink }) + T(285, 585, 'Amplitude', { c: ink, fs: 11, a: 'middle' }) + knob(405, 625, 24, [], { style: 'dark', ticks: 9, c: ink }) + T(405, 585, 'Frequency', { c: ink, fs: 11, a: 'middle' }) + star(560, 590, ['#4f9ad9', '#d9534f', '#4fb86a']);
      g += line('M600 560V487H650M600 560L640 590V536H650M520 620V585', '#555', 1.4) + line('M560 590v40H650V585', '#555', 1.4);
      g += `<path d="M682 28V705" stroke="#151515" stroke-width="6"/>` + [51, 100, 197, 246, 342, 487, 536, 585].map(arrow).join('') + T(28, 738, '32200', { c: ink, fs: 11 }) + `<circle cx="1350" cy="728" r="22" fill="#1d8fa6"/>` + T(1350, 733, 'ETS', { c: '#fff', fs: 12, a: 'middle', w: 1 });
      g += `<rect x="688" y="33" width="666" height="34" rx="3" fill="#d4d8dc"/><rect x="688" y="668" width="666" height="34" rx="3" fill="#d4d8dc"/>`;
      g += Array.from({ length: 12 }, (_, j) => Array.from({ length: 13 }, (_, i) => `<path d="M${707 + 48.46 * i + 14} ${100 + 48.7 * j}h20" stroke="#2b2b2b" stroke-width="2.2" stroke-dasharray="2.5 5"/>`).join('')).join('') + Array.from({ length: 11 }, (_, j) => Array.from({ length: 14 }, (_, i) => `<path d="M${707 + 48.46 * i} ${100 + 48.7 * j + 14}v20" stroke="#2b2b2b" stroke-width="2.2" stroke-dasharray="2.5 5"/>`).join('')).join('');
    } else {
      g += T(17, 380, 'ELECTRONIC CIRCUITS BOARD', { c: '#3b7a9a', fs: 13, w: 1, rot: -90, a: 'middle', ls: .6 }) + T(1350, 34, 'ETS', { c: ink, fs: 14, w: 1 });
      g += sec(44, 18, 600, 230, 'DC POWER SUPPLY') + psu(56, 28, 1.25) + T(200, 52, 'Fixed DC Voltage', { c: ink, fs: 12 }) + `<rect x="330" y="40" width="70" height="24" fill="#c62828"/><rect x="410" y="40" width="70" height="24" fill="#1f3f8f"/><rect x="490" y="40" width="70" height="24" fill="#222"/>` + T(365, 57, '+DC ?', { fs: 10, a: 'middle', w: 1 }) + T(445, 57, '−DC ?', { fs: 10, a: 'middle', w: 1 }) + T(525, 57, 'GND', { fs: 10, a: 'middle', w: 1 }) + led(365, 78) + led(445, 78);
      g += T(200, 122, 'Variable DC Voltage', { c: ink, fs: 12 }) + `<rect x="200" y="134" width="120" height="54" rx="4" fill="#161616"/><rect x="208" y="141" width="104" height="40" fill="#c3cdbd"/><text id="lcdVarT" x="260" y="171" font-size="26" font-family="'Share Tech Mono',monospace" text-anchor="middle" fill="#121"></text>` + knob(390, 162, 24, [], { style: 'dark', ticks: 9, c: ink }) + T(390, 206, '0', { c: ink, fs: 10, a: 'middle' }) + `<rect x="470" y="140" width="80" height="24" fill="#c62828"/>` + T(510, 157, '0–30V', { fs: 10, a: 'middle', w: 1 }) + T(510, 182, 'max. 1A', { c: ink, fs: 10, a: 'middle' }) + led(570, 152);
      g += sec(44, 254, 600, 118, 'AC POWER SUPPLY') + `<rect x="56" y="264" width="80" height="80" fill="#fff" stroke="#b9c0c7"/>` + line('M70 304q8 -16 16 0t16 0t16 0', ink, 2.4) + T(495, 280, '24V~', { c: ink, fs: 12, a: 'middle', w: 1 }) + T(605, 280, '?V~', { c: ink, fs: 12, a: 'middle', w: 1 }) + T(605, 330, '', { c: ink, fs: 9, a: 'middle' }) + led(495, 330) + led(552, 330);
      g += sec(44, 378, 600, 176, 'FUNCTION GENERATOR') + T(64, 404, 'Waveform', { c: ink, fs: 12 }) + `<circle cx="80" cy="428" r="9" fill="#d7dade" stroke="#666"/>` + T(96, 425, 'Press', { c: ink, fs: 9 }) + T(96, 436, 'to change', { c: ink, fs: 9 }) + sym('sine', 150, 420, .7, ink) + sym('tri', 180, 426, .5, ink) + sym('square', 200, 422, .45, ink) + led(140, 446, '#cfd') + led(168, 446, '#cfd') + led(196, 446, '#cfd');
      g += `<rect x="250" y="396" width="160" height="56" rx="4" fill="#120808"/><text id="seg7" x="330" y="436" font-size="34" font-family="'Share Tech Mono',monospace" text-anchor="middle" fill="#ff3b30"></text>` + T(420, 414, 'Hz', { c: ink, fs: 11 }) + T(420, 440, 'kHz', { c: ink, fs: 11 }) + led(450, 410, '#cfd') + led(450, 436, '#cfd');
      g += knob(200, 505, 22, [], { style: 'dark', ticks: 9, c: ink }) + T(200, 470, 'Frequency', { c: ink, fs: 11, a: 'middle' }) + knob(330, 505, 22, [], { style: 'dark', ticks: 9, c: ink }) + T(330, 470, 'Amplitude', { c: ink, fs: 11, a: 'middle' }) + T(470, 500, 'Fixed', { c: ink, fs: 10 }) + T(470, 512, '1kHz', { c: ink, fs: 10 }) + led(510, 504, '#cfd') + T(560, 470, 'Output', { c: ink, fs: 10 });
      g += sec(44, 560, 600, 188, 'THREE-PHASE SOURCE') + motor(120, 640, 50) + `<rect x="210" y="580" width="190" height="120" fill="#fff" stroke="#c6ccd2"/>` + ['#d9534f', '#4f9ad9', '#4fb86a'].map((c, i) => `<path d="${Array.from({ length: 61 }, (_, k) => `${k ? 'L' : 'M'}${218 + k * 2.9} ${640 - 40 * Math.sin(k / 60 * 4 * Math.PI - i * 2.094)}`).join('')}" stroke="${c}" stroke-width="2" fill="none"/>`).join('') + line('M218 640H395', '#999', 1) + star(505, 650, ['#4fb86a', '#4f9ad9', '#d9534f']) + T(505, 700, 'N (GND)', { c: ink, fs: 10, a: 'middle' });
      g += `<rect x="556" y="206" width="80" height="26" rx="3" fill="#f39c12"/>` + T(596, 218, 'Attention', { fs: 8.5, a: 'middle', w: 1, c: '#2a1a00' }) + T(596, 228, '220V 60Hz', { fs: 8.5, a: 'middle', w: 1, c: '#2a1a00' });
      g += `<path d="M690 30V735" stroke="#5c7fa8" stroke-width="3"/><path d="M712 742H1372" stroke="#5c7fa8" stroke-width="3"/>` + Array.from({ length: 11 }, (_, i) => arrow(70 + 60 * i)).join('') + T(56, 745, '32 100', { c: ink, fs: 11 }) + T(1210, 752, 'Training Systeme', { c: '#2c6f86', fs: 12, w: 1 });
      g += Array.from({ length: 13 }, (_, j) => Array.from({ length: 13 }, (_, i) => `<circle cx="${730 + 47 * i + 23.5}" cy="${70 + 50 * j}" r="3" fill="#2a2a2a"/>`).join('')).join('') + Array.from({ length: 12 }, (_, j) => Array.from({ length: 14 }, (_, i) => `<circle cx="${730 + 47 * i}" cy="${70 + 50 * j + 25}" r="3" fill="#2a2a2a"/>`).join('')).join('');
    }
  }
  if (id === 'B5') g += B5.art;                          // board5.js
  return g;
}
