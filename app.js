// ===== Main application =====
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const IDENT = {
  ar: { org: 'المؤسسة العامة للتدريب التقني والمهني', brand: 'VEL 2026', app: 'المعمل الهندسي الافتراضي المتكامل' },
  en: { org: 'Technical and Vocational Training Corporation (TVTC)', brand: 'VEL 2026', app: 'Virtual Electrical and Electronics Engineering Laboratory' },
  trainees: ['م. راكان بن علي معيدي', 'م. علي بن خالد حُمدي', 'م. تركي القحطاني'], email: '446248065@tvtc.edu.sa',
  owners: ['م. راكان بن علي معيدي', 'م. علي بن خالد حُمدي'], copyright: 'Copyright © VEL 2026 — All Rights Reserved.',
  build: (document.querySelector('meta[name="vlab-build"]') || {}).content || 'dev'
};
const TX = {
  ar: { lib: 'المكتبة', parts: 'العناصر', wires: 'الأسلاك', power: 'التغذية', exps: 'التجارب', inst: 'أجهزة القياس', run: 'تشغيل', stop: 'إيقاف',
    newP: 'مشروع جديد', openP: 'فتح', guide: 'دليل الاستخدام', analysis: 'مركز التحليل', exportP: 'تصدير', spice: 'تصدير Netlist SPICE', importP: 'استيراد', clear: 'تفريغ البورد بالكامل', reset: 'إعادة ضبط البورد', hist: 'الإصدارات', report: 'تقرير', check: 'فحص الدائرة', faults: 'تحدي الأعطال', faultSheet: 'سلّم التشخيص', about: 'عن المشروع', support: 'الدعم والشكاوى', acct: 'حسابي', tut: 'الشروحات',
    focus: 'وضع التركيز', mains: 'مفتاح الشبكة MAINS', on: 'تشغيل', off: 'إطفاء', search: 'بحث عن عنصر…',
    pickPin: 'اضغط على الثقب لطرف', wireA: 'اختر نقطة بداية السلك', wireB: 'اختر نقطة نهاية السلك', probeAt: 'اختر الثقب لمجس', simOff: 'المحاكاة متوقفة', simOn: 'المحاكاة تعمل',
    t: 'زمن المحاكاة', warn: 'تنبيهات', none: 'لا توجد', rotate: 'تدوير', del: 'حذف', props: 'خصائص العنصر', nothing: 'لم يُحدد عنصر. اسحب عنصرًا من المكتبة أو اضغط عليه ثم اضغط على ثقوب البورد.',
    red: 'المجس الأحمر', black: 'المجس الأسود', detach: 'فصل',
    emptyHint: 'البورد فارغ — ابدأ بتركيب دائرتك', tagC: 'مؤكد من الصورة', tagI: 'مستنتج هندسيًا', tagU: 'غير متحقق — يحتاج تأكيدًا', notes: 'تفاصيل تحتاج تأكيدًا ميدانيًا',
    tip: 'الطرف', clip: 'مشبك الأرضي', autoset: 'ضبط تلقائي', save: 'حفظ صورة', csv: 'CSV', closed: 'مغلق', open: 'مفتوح', toggle: 'تبديل',
    projName: 'اسم المشروع:', askAI: 'اسأل المتدرب الآلي', testSheet: 'ورقة الاختبار', aiTitle: 'المتدرب الآلي', aiShare: 'مشاركة حالة الدائرة', aiTeach: 'وضع تعليمي خطوة بخطوة', aiPh: 'اكتب سؤالك الهندسي…', file: 'ملف', saveNow: 'حفظ الآن', more: 'المزيد', lang: 'English', saved: 'محفوظ تلقائيًا', close: 'إغلاق', print: 'طباعة' },
  en: { lib: 'Library', parts: 'Components', wires: 'Wires', power: 'Power', exps: 'Experiments', inst: 'Instruments', run: 'Run', stop: 'Stop',
    newP: 'New project', openP: 'Open', guide: 'User guide', analysis: 'Analysis centre', exportP: 'Export', spice: 'Export SPICE netlist', importP: 'Import', clear: 'Clear Entire Board', reset: 'Reset Board', hist: 'Versions', report: 'Report', check: 'Check circuit', faults: 'Fault challenge', faultSheet: 'Submit diagnosis', about: 'About', support: 'Support', acct: 'My account', tut: 'Tutorials',
    focus: 'Focus mode', mains: 'MAINS switch', on: 'On', off: 'Off', search: 'Search component…',
    pickPin: 'Tap the socket for pin', wireA: 'Pick the wire start point', wireB: 'Pick the wire end point', probeAt: 'Pick the socket for probe', simOff: 'Simulation stopped', simOn: 'Simulation running',
    t: 'Sim time', warn: 'Warnings', none: 'none', rotate: 'Rotate', del: 'Delete', props: 'Properties', nothing: 'Nothing selected. Drag a part from the library, or tap it and then tap board sockets.',
    red: 'Red probe', black: 'Black probe', detach: 'Detach',
    emptyHint: 'Board is empty — start building your circuit', tagC: 'confirmed from photo', tagI: 'engineering inference', tagU: 'unverified — needs confirmation', notes: 'Details needing a field check',
    tip: 'Tip', clip: 'Ground clip', autoset: 'Autoset', save: 'Save image', csv: 'CSV', closed: 'closed', open: 'open', toggle: 'Toggle',
    projName: 'Project name:', askAI: 'Ask the AI Engineering Assistant', testSheet: 'Test sheet', aiTitle: 'AI Engineering Assistant', aiShare: 'Share circuit state', aiTeach: 'Step-by-step teaching mode', aiPh: 'Type your engineering question…', file: 'File', saveNow: 'Save now', more: 'More', lang: 'العربية', saved: 'auto-saved', close: 'Close', print: 'Print' }
};
const ICONS = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6"/><path d="M12 17h.01"/>', chart: '<path d="M4 19V5M4 19h16"/><path d="m7 15 4-5 3 3 5-7"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  up: '<path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 20h16"/>', down: '<path d="M12 4v12m-5-5 5 5 5-5"/><path d="M4 20h16"/>', doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', check: '<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', focus: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>', rotate: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="m12 16 4-5"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  play: '<path d="M7 5v14l12-7z"/>', spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>', send: '<path d="M4 12 20 4l-6 16-3-7z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>', warn: '<path d="M12 4 2 20h20z"/><path d="M12 10v4M12 17v.5"/>', beep: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;
function applyIcons(root = document) { root.querySelectorAll('[data-ic]').forEach(e => { if (!e.querySelector('svg.ic')) e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)); }); }
function toggleMenu(ev) { ev.stopPropagation(); $('#fileMenu').classList.toggle('open'); }
document.addEventListener('click', () => { const m = document.getElementById('fileMenu'); if (m) m.classList.remove('open'); });
function toggleLang() { S.lang = S.lang === 'ar' ? 'en' : 'ar'; store.set('settings', { lang: S.lang, board: S.board, names: S.names }); renderAll(); renderBoard(); }
function fullScr() { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); } catch (e) { /* not allowed in this frame */ } }
function importDlg() { modal(t('importP'), `<label>${S.lang === 'ar' ? 'ملف .json' : '.json file'}<input type="file" accept=".json" onchange="importProject(this.files[0]);closeModal()"></label><label>${S.lang === 'ar' ? 'أو الصق نص المشروع' : 'or paste project text'}<textarea id="impT" rows="6" style="direction:ltr"></textarea></label><button class="on" onclick="importText($('#impT').value);closeModal()">${ic('down')}${t('importP')}</button>`); }
function moreMenu() {
  const b = (f, i, k) => `<button class="lst" onclick="closeModal();${f}">${ic(i)}${t(k)}</button>`;
  modal(t('more'), b('guide()', 'help', 'guide') + b('tutorials()', 'spark', 'tut') + b('faultPanel()', 'check', 'faults') + b('analysisCenter()', 'chart', 'analysis') + b('newProject()', 'plus', 'newP') + b('openProject()', 'folder', 'openP') + b('showHistory()', 'clock', 'hist') + b('exportProject()', 'up', 'exportP') + b('exportSpice()', 'up', 'spice') + b('importDlg()', 'down', 'importP') + b('report()', 'doc', 'report') + b('doctorPanel()', 'check', 'check') + b('support()', 'mail', 'support') + (CAP.api ? b('account()', 'user', 'acct') : '') + b('about()', 'info', 'about') + b('toggleLang()', 'menu', 'lang') + b('clearBoard()', 'trash', 'clear') + b('resetBoard()', 'undo', 'reset'));
}
const WIRE_COLORS = [['#d32f2f', 'أحمر', 'Red'], ['#1e5bd6', 'أزرق', 'Blue'], ['#1b1b1b', 'أسود', 'Black'], ['#f2c200', 'أصفر', 'Yellow'], ['#1f9d3a', 'أخضر', 'Green'], ['#f4f4f4', 'أبيض', 'White'], ['#f07c00', 'برتقالي', 'Orange'], ['#7b3fbf', 'بنفسجي', 'Purple']];
const S = { lang: 'ar', board: 'B1', P: null, names: {}, mode: { k: 'select' }, sel: null, undo: [], redo: [], running: false, last: null, view: null, sockets: [], sockMap: {}, dirty: false };
const t = k => TX[S.lang][k] || k;
const L = o => o ? (o[S.lang] || o.en || o.ar) : '';

// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('vlab:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('vlab:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
function defaultInst() {
  const m = model => ({ model, dial: 'OFF', jack: 'V', red: null, black: null, sel: 0, hold: null, fuseOK: { A: true, mA: true } });
  return { M1: m('F117'), M2: m('F117'), M3: m('UT139A'),
    SC: scDefault(), X: [], xseq: 0 };
}
function defaultSrc(b) {
  const B = BOARDS[b], tp = B.sources.find(s => s.kind === '3ph') || { Vph: 0, f: 50 };
  return { var: 5, gen: { kind: 'sine', f: 1000, amp: b === 'B1' ? 5 : 2, offs: 0, duty: 0.5, fixed1k: false }, tp: { V: tp.Vph, f: tp.f },
    d5: { sw: [0, 0, 0, 0, 0, 0, 0, 0], key: [0, 0], clk: 1, mono: 1, hex: true } };   // d5: Board 5 switches, keys, clock (Hz), monoflop (s), display mode
}
function emptyProject(b) { return { v: 2, board: b, mains: false, comps: [], wires: [], src: defaultSrc(b), inst: defaultInst(), bench: defaultBench(), seq: 1 }; }
// Every project that enters the lab (local storage or an imported file) is rebuilt from known structure:
// ids and colours must match strict patterns, part types/wire types must exist, and every nested string is
// limited to a safe character set, so no markup can reach innerHTML/SVG through a crafted project file.
const SAFE_ID = { test: s => typeof s === 'string' && /^[\w-]{1,40}$/.test(s) },   // strings only: RegExp.test would accept undefined as "undefined"
  SAFE_COLOR = /^#[0-9a-f]{3,8}$/i, SAFE_STR = /^[\w .,:#%+\-−°µΩ/()\u0600-\u06FF]{0,60}$/;
function cleanVal(v, depth = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'boolean' || v === null) return v;
  if (typeof v === 'string') return SAFE_STR.test(v) ? v : undefined;
  if (depth > 6 || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) return v.slice(0, 5000).map(x => cleanVal(x, depth + 1)).filter(x => x !== undefined);
  const o = {}; for (const [k, x] of Object.entries(v)) { if (!SAFE_ID.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') continue; const c = cleanVal(x, depth + 1); if (c !== undefined) o[k] = c; } return o;
}
// Engineering limits for every number a project can carry (import, saved projects and the inspector use the same table).
const PARAM_LIM = {
  R: [1e-3, 1e10, 'Ω'], C: [1e-15, 10, 'F'], L: [1e-12, 1e3, 'H'], L1: [1e-12, 1e3, 'H'], L2: [1e-12, 1e3, 'H'], k: [0, 0.9999, ''], P: [1e-4, 1e5, 'W'], Pmax: [1e-4, 1e5, 'W'], Prated: [1e-4, 1e5, 'W'],
  Vmax: [0, 1e5, 'V'], IS: [1e-30, 1e-2, 'A'], N: [0.3, 10, ''], RS: [0, 1e4, 'Ω'], BV: [0.1, 1e5, 'V'], IBV: [1e-15, 10, 'A'], Imax: [1e-7, 1e4, 'A'], Icmax: [1e-7, 1e4, 'A'],
  BF: [0.1, 1e5, ''], BR: [0.01, 1e5, ''], VAF: [1, 1e4, 'V'], Vth: [-100, 100, 'V'], K: [1e-9, 1e4, 'A/V²'], lam: [0, 1, '1/V'], Rth: [0, 1e4, '°C/W'], Vp: [-100, 100, 'V'], Idss: [1e-9, 1e3, 'A'],
  In: [1e-4, 1e4, 'A'], pos: [0, 1, ''], T: [-55, 300, '°C'], lux: [0, 2e5, 'lx'], Rc: [1e-3, 1e8, 'Ω'], Rh: [1e-3, 1e8, 'Ω'], tau: [1e-6, 1e3, 's'], Rdc: [0, 1e8, 'Ω'], f: [1e-3, 1e9, 'Hz']
};
function paramOK(k, v, def) {              // true when v is a finite number inside the engineering range of parameter k
  if (typeof v !== 'number' || !Number.isFinite(v)) return false;
  const L = PARAM_LIM[k]; if (L) return v >= L[0] && v <= L[1];
  const m = Math.max(1, Math.abs(def || 0)) * 1e6; return Math.abs(v) <= m;      // unknown model constants: within 10⁶ × their default
}
const SOCK_CACHE = {};
function boardSockets(b) { return SOCK_CACHE[b] || (SOCK_CACHE[b] = new Set([...BOARDS[b].build(), ...benchSockets(BOARDS[b])].map(s => s.id))); }
const inRange = (v, lo, hi, d) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d;
function sanitizeProject(raw, b) {
  if (!raw || typeof raw !== 'object' || raw.board !== b || !Array.isArray(raw.comps) || !Array.isArray(raw.wires)) return null;
  const d = emptyProject(b), P = cleanVal(raw) || {};
  P.board = b; P.mains = !!P.mains; P.seq = Number.isInteger(P.seq) && P.seq > 0 ? P.seq : 1;
  const socks = boardSockets(b), okPin = p => typeof p === 'string' && socks.has(p), ids = new Set();
  const uniq = id => !ids.has(id) && ids.add(id);
  P.comps = (P.comps || []).slice(0, 2000).filter(c => c && SAFE_ID.test(c.id) && PARTS[c.type] && Array.isArray(c.pins) && c.pins.length === PARTS[c.type].pins.length
      && c.pins.every(okPin) && new Set(c.pins).size === c.pins.length && uniq(c.id))
    .map(c => { const def = PARTS[c.type].p, p = JSON.parse(JSON.stringify(def));        // only the part's own parameters, each type-checked and range-checked
      for (const [k, v] of Object.entries(c.p && typeof c.p === 'object' ? c.p : {})) if (k in def && typeof v === typeof def[k] && (typeof v !== 'number' || paramOK(k, v, def[k]))) p[k] = v;
      return { id: c.id, type: c.type, pins: c.pins.slice(), p }; });
  P.wires = (P.wires || []).slice(0, 5000).filter(w => w && SAFE_ID.test(w.id) && okPin(w.a) && okPin(w.b) && w.a !== w.b && SAFE_COLOR.test(w.color || '') && (!w.type || WIRE_TYPES[w.type]) && (!w.len || WIRE_LEN[w.len]) && uniq(w.id))
    .map(w => ({ id: w.id, a: w.a, b: w.b, color: w.color, ...(w.type ? { type: w.type } : {}), ...(w.len ? { len: w.len } : {}), ...(w.bend ? { bend: inRange(w.bend, -120, 120, 0) } : {}) }));
  const fill = (def, v) => Array.isArray(def) && def.length && Array.isArray(v) ? def.map((x, i) => fill(x, v[i])) : def && typeof def === 'object' && !Array.isArray(def) ? Object.fromEntries([...new Set([...Object.keys(def), ...Object.keys(v && typeof v === 'object' && !Array.isArray(v) ? v : {})])].map(k => [k, fill(def[k], v && v[k])])) : v === undefined || (def !== undefined && def !== null && typeof v !== typeof def) || (def === null && v !== null && typeof v === 'object') ? def : v;   // null defaults (unset leads) accept a primitive; it is validated below
  P.inst = fill(d.inst, P.inst); P.src = fill(d.src, P.src); P.bench = fill(d.bench, P.bench);
  const d5 = P.src.d5;                                    // Board 5: switch states and the clock / monoflop knobs within their ranges
  d5.sw = Array.from({ length: 8 }, (_, i) => d5.sw[i] ? 1 : 0); d5.key = [0, 0]; d5.clk = inRange(d5.clk, 1, 1e4, 1); d5.mono = inRange(d5.mono, 0.05, 5, 1); d5.hex = d5.hex !== false;
  // instrument leads must sit on real sockets; instrument settings must be values the instrument has
  for (const M of ['M1', 'M2', 'M3']) { const m = P.inst[M], D = METERS[m.model];
    if (!D) { P.inst[M] = d.inst[M]; continue; }
    if (!okPin(m.red)) m.red = null; if (!okPin(m.black)) m.black = null;
    if (!D.dial.some(x => x.k === m.dial)) m.dial = 'OFF'; if (!D.jacks.some(j => j.k === m.jack)) m.jack = 'V'; }
  const sc = P.inst.SC, dsc = scDefault();
  sc.ch.forEach((c, i) => { if (!okPin(c.tip)) c.tip = null; if (!okPin(c.clip)) c.clip = null; if (![1, 10].includes(c.probe)) c.probe = 10;
    if (!scVdivs(c).includes(c.vdiv)) c.vdiv = dsc.ch[i].vdiv * (c.probe === 10 ? 1 : 0.1); if (!['DC', 'AC', 'GND'].includes(c.cpl)) c.cpl = 'DC'; c.pos = inRange(c.pos, -5, 5, 0); });
  if (!TDIVS.includes(sc.tdiv)) sc.tdiv = dsc.tdiv; sc.hpos = inRange(sc.hpos, -5 * sc.tdiv, 5 * sc.tdiv, 0); sc.trig.level = inRange(sc.trig.level, -1e4, 1e4, 0);
  P.inst.X = (P.inst.X || []).filter(x => x && INSTR[x.kind]).slice(0, 20);
  const bn = P.bench;
  // bench settings are limited to the instruments' own control ranges
  bn.ps.forEach(c => { c.v = inRange(c.v, 0, 30, 5); c.i = inRange(c.i, 0.001, 3, 0.5); c.ovp = inRange(c.ovp, 1, 32, 31); c.trip = c.trip === 'OVP' || c.trip === 'OCP' ? c.trip : ''; });
  const fg = bn.fg;                                   // the SFG-1013's own ranges; older projects' pulse/saw become square/triangle
  if (fg.kind === 'pulse') { fg.kind = 'square'; fg.offs = (+fg.offs || 0) + (+fg.vpp || 0) / 2; } else if (fg.kind === 'saw') fg.kind = 'tri';
  if (!['sine', 'square', 'tri'].includes(fg.kind)) fg.kind = 'sine';
  Object.assign(fg, { f: inRange(fg.f, 0.1, fg.kind === 'tri' ? 1e6 : 3e6, 1000), vpp: inRange(fg.vpp, 0, 20, 2), offs: inRange(fg.offs, -10, 10, 0), duty: inRange(fg.duty, 0.25, 0.75, 0.5), att: fg.att === true }); delete fg.phase;
  bn.ac.mains = bn.ac.mains === true;                 // 220 V 60 Hz outlet (transformer primary only)
  Object.assign(bn.ac, bn.ac.mains ? { v: 220, f: 60 } : { v: inRange(bn.ac.v, 0, 30, 12), f: [50, 60].includes(bn.ac.f) ? bn.ac.f : 60 });
  if (!(typeof P.exp === 'string' && /^\w{1,30}$/.test(P.exp))) delete P.exp;          // the library experiment this project was built from
  const T = P.test;                                                                         // a practical test in progress or finished
  if (!(T && typeof T === 'object' && T.exp === P.exp && expById(T.exp) && T.vals && typeof T.vals === 'object' && T.ans && typeof T.ans === 'object' && Number.isFinite(T.t0))) delete P.test;
  return P;
}
function loadProject(b, name) { return sanitizeProject(store.get(`${b}:p:${name}`, null), b) || emptyProject(b); }
let saveTimer = null;
function saveNow(keepVersion) {          // keepVersion === true stores a version now (before clearing a board)
  clearTimeout(saveTimer); saveTimer = null;
  const b = S.board, n = S.names[b], data = S.P;
  const ok = store.set(`${b}:p:${n}`, data); queueProject(b, n, data);
  const list = store.get(`${b}:list`, []); if (!list.includes(n)) { list.push(n); store.set(`${b}:list`, list); }
  const h = store.get(`${b}:h:${n}`, []);
  if (keepVersion === true || !h.length || Date.now() - h[h.length - 1].t > 30000) { h.push({ t: Date.now(), d: data }); while (h.length > 15) h.shift(); store.set(`${b}:h:${n}`, h); }
  store.set('settings', { lang: S.lang, board: S.board, names: S.names });
  S.dirty = !ok; setStatusSave(ok);
}
function scheduleSave() { S.dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 700); }
function setStatusSave(ok) { const e = $('#saveState'); if (e) e.textContent = ok ? '✓ ' + t('saved') : '⚠ storage unavailable'; }

// ---------- mutations / undo ----------
function mutate(fn, opts = {}) {
  S.undo.push(JSON.stringify(S.P)); if (S.undo.length > 150) S.undo.shift(); S.redo = [];
  fn(S.P); scheduleSave(); renderDyn(); if (!opts.noNet) sendNet(); renderSide();
}
function undo() { if (!S.undo.length) return; S.redo.push(JSON.stringify(S.P)); S.P = JSON.parse(S.undo.pop()); S.sel = null; scheduleSave(); renderDyn(); sendNet(); renderSide(); }
function redo() { if (!S.redo.length) return; S.undo.push(JSON.stringify(S.P)); S.P = JSON.parse(S.redo.pop()); S.sel = null; scheduleSave(); renderDyn(); sendNet(); renderSide(); }

// ---------- netlist ----------
function sourceElems(P, B, nodeOf, add) {
  if (!P.mains) return;
  const pos = k => nodeOf(k), dc = v => ({ kind: 'dc', offs: v });
  for (const s of B.sources) {
    if (s.kind === 'dc') add({ id: 'S_' + s.id, type: 'VS', n: [pos(s.key[0]), pos(s.key[1])], p: { wave: dc(s.V), Rint: 0.05, Ilim: s.Ilim } });
    else if (s.kind === 'vdc') add({ id: 'S_' + s.id, type: 'VS', n: [pos(s.key[0]), pos(s.key[1])], p: { wave: dc(Math.min(Math.max(P.src.var, s.min), s.max)), Rint: 0.05, Ilim: s.Ilim } });
    else if (s.kind === 'ac') add({ id: 'S_' + s.id, type: 'VS', n: [pos(s.key[0]), pos(s.key[1])], p: { wave: { kind: 'sine', amp: s.Vrms * Math.SQRT2, freq: s.f }, Rint: s.Rint, Ilim: Infinity } });
    else if (s.kind === '3ph') {
      const V = P.src.tp.V; if (V == null || !(V > 0)) continue;
      s.key.slice(0, 3).forEach((k, i) => add({ id: 'S_tp' + i, type: 'VS', n: [pos(k), pos(s.key[3])], p: { wave: { kind: 'sine', amp: V * Math.SQRT2, freq: P.src.tp.f, phase: -120 * i }, Rint: s.Rint, Ilim: Infinity } }));
    } else if (s.kind === 'gen') {
      const g = P.src.gen, f = g.fixed1k ? 1000 : g.f, amp = s.ampMode === 'pp' ? g.amp / 2 : g.amp;
      const w = { kind: g.kind, amp, freq: f, offs: s.offset ? g.offs : 0, duty: s.duty ? g.duty : 0.5 };
      if (g.kind === 'ttl') { w.amp = 1; }
      s.key.forEach((pr, i) => add({ id: 'S_gen' + i, type: 'VS', n: [pos(pr[0]), pos(pr[1])], p: { wave: w, Rint: s.Rout, Ilim: s.Ilim } }));
    }
  }
}
// ---------- worker ----------
let W = null;
function startWorker() {
  const code = document.getElementById('engineSrc').textContent + '\n' + document.getElementById('workerSrc').textContent;
  W = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  W.onerror = e => { e.preventDefault(); appError(e.message || 'worker'); };
  W.onmessage = e => { const d = e.data; if (d.analysis) { const r = anaWait[d.analysis]; delete anaWait[d.analysis]; if (r) r(d); return; } onBatch(d); };
}
let netTimer = null;
// unexpected program errors: tell the trainee what happened and what to try, instead of failing silently
let lastAppErr = 0;
let lastAppMsg = '';
function appError(msg) {
  lastAppMsg = String(msg || '').slice(0, 300);
  if (Date.now() - lastAppErr < 4000) return; lastAppErr = Date.now(); const ar = S.lang === 'ar';
  toast(ar ? `حدث خطأ غير متوقع في البرنامج — جرّب ↶ تراجع عن آخر خطوة، أو أوقف المحاكاة وشغّلها، أو أعد تحميل الصفحة (عملك محفوظ). إن تكرر أرسل تذكرة من «الدعم» (يُرفق نص الخطأ ورقم الإصدار تلقائيًا).` : `Unexpected program error — try ↶ undo, stop and run again, or reload (your work is saved). If it repeats, send a ticket from Support (the error text and build are attached).`);
  console.error('[vlab]', msg); reportError(lastAppMsg);
}
addEventListener('error', e => appError(e.message));
addEventListener('unhandledrejection', e => appError(String(e.reason && e.reason.message || e.reason)));
function postNet() { if (!W) return; const n = buildNet(); S.netInfo = n; renderStatus._d = 0; setTimeout(() => doctorRun(true), 0); W.postMessage({ type: 'net', net: { N: n.N, elements: n.elements, observe: n.observe, fmax: n.fmax, fmin: n.fmin, logic: n.logic } }); }
function sendNet(now) { clearTimeout(netTimer); if (now) postNet(); else netTimer = setTimeout(postNet, 40); }
function setRun(on) {
  if (on !== S.running) sfx(on ? 'on' : 'off');
  S.running = on; if (!on) { S.last = null; benchDisplays(); flowUpdate(); }   // no live figures left on the bench after stopping
  scCfg(); sendNet();
  setTimeout(() => W.postMessage({ type: 'run', run: on }), 60);
  renderHeader(); renderStatus(); renderInst();
}
function onBatch(d) {
  if (!S.running) return;                              // a batch still in flight after Stop must not bring back live figures
  if (d.err) { S.simErr = d.err; renderStatus(); return; }
  S.simErr = null; S.last = d;
  updateMeters(); faultMeasure(); drawScope(); updateBoardDisplays(); benchDisplays(); benchProtect(); updateInstruments(); checkLimits(); renderStatus();
  if (Date.now() - (onBatch._f || 0) > 300) { onBatch._f = Date.now(); flowUpdate(); }
  if (S.sel && S.sel.t === 'c') renderInspectorLive();
  if (S.P.comps.some(c => PARTS[c.type].sym === 'LED' || c.type === 'LAMP' || c.type === 'MOTOR') && Date.now() - (onBatch._r || 0) > 250) { onBatch._r = Date.now(); if (!drag) renderDyn(); }
}

// ---------- board rendering ----------
let svg, gStatic, gDyn, gHL;
function svgPt(ev) { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
function nearestSocket(x, y, maxd) {
  let best = null, bd = maxd * maxd;
  for (const s of S.sockets) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = s; } }
  return best;
}
function renderBoard(refit = true) {
  const B = BOARDS[S.board];
  S.sockets = B.build().concat(benchSockets(B)); S.sockMap = {}; S.sockets.forEach(s => S.sockMap[s.id] = s);
  HL = { hover: null, flash: null };                   // lights belong to the board they were lit on
  let h = (B.open ? breadboardArt() : boardArt(S.board)) + benchArt(B);
  const white = B.theme !== 'blue';
  for (const s of S.sockets) {
    if (s.kind === 'bb') { h += `<use class="sock" data-id="${s.id}" href="#skB" x="${s.x - 6}" y="${s.y - 6}" width="12" height="12"/>`; continue; }
    if (s.kind === 'post') { h += `<circle cx="${s.x}" cy="${s.y + 3}" r="27" fill="#000" opacity=".4"/><circle cx="${s.x}" cy="${s.y}" r="25" fill="${s.post}" stroke="rgba(0,0,0,.5)" stroke-width="2"/>${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${s.x + 21 * Math.cos(a)} ${s.y + 21 * Math.sin(a)}L${s.x + 25 * Math.cos(a)} ${s.y + 25 * Math.sin(a)}" stroke="rgba(0,0,0,.35)" stroke-width="2"/>`; }).join('')}<circle cx="${s.x}" cy="${s.y}" r="25" fill="url(#gPlug)"/><use class="sock" data-id="${s.id}" href="#sk" x="${s.x - 12}" y="${s.y - 12}" width="24" height="24"/>`; continue; }
    const r = s.kind === 'grid' ? 9.5 : s.kind === 'jack' ? 6.5 : 11;
    if (s.kind === 'grid' && S.board === 'B1') {           // small plug-in holes printed around each node
      const hp = B.pitch * 0.3; h += `<g fill="#0a1428">` + [[hp, 0], [-hp, 0], [0, hp], [0, -hp]].map(([dx, dy]) => `<circle cx="${s.x + dx}" cy="${s.y + dy}" r="2.3"/>`).join('') + '</g>';
    }
    const col = s.color === 'red' || s.red ? '#d32f2f' : s.color === 'blue' ? '#1e56c8' : null, k = r / 9.5;
    if (col) h += `<circle cx="${s.x}" cy="${s.y}" r="${r * 1.45}" fill="${col}"/>`;
    h += `<use class="sock" data-id="${s.id}" href="#${white && s.kind !== 'bench' ? 'skW' : 'sk'}" x="${s.x - 12 * k}" y="${s.y - 12 * k}" width="${24 * k}" height="${24 * k}"/>`;
    if (s.label && s.kind === 'term') h += `<text x="${s.x + (S.board === 'B1' ? -14 : -16)}" y="${s.y - 13}" font-size="10" text-anchor="end" fill="${white ? '#2e3b4e' : '#fff'}" font-family="Arial">${s.label}</text>`;
  }
  gStatic.innerHTML = h; if (refit) fitView(); renderDyn(); updateBoardDisplays(); benchDisplays();
}
function applyView() { const v = S.view; svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
function zoom(f, cx, cy) {
  const v = S.view; if (cx == null) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
  const nw = Math.min(Math.max(v.w * f, 150), 4000), k = nw / v.w;
  S.view = { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w: nw, h: v.h * k }; applyView();
}
function fitView() {
  const B = BOARDS[S.board], r = svg.getBoundingClientRect();
  const ex = benchExtent(B);
  if (r.width && r.width < 700 && r.height > r.width) {           // phone portrait: the whole board and its bench across the width, from the top
    const w = ex.x1 + 20, u = w / r.width, top = ($('.bact') || {}).offsetHeight || 48;   // svg units per screen pixel; room for the buttons
    S.view = { x: -10, y: -(top + 16) * u, w, h: r.height * u };   // pinch to zoom in on the holes
  } else S.view = { x: -10, y: -58, w: ex.x1 + 20, h: ex.y1 + 68 };   // room above the board for the clear/reset buttons
  applyView();
}

function renderDyn() {
  if (!gDyn) return;
  let h = '';
  for (const w of S.P.wires) h += wireSVG(w, S.sel && S.sel.t === 'w' && S.sel.id === w.id);
  for (const c of S.P.comps) h += compSVG(c, S.sel && S.sel.t === 'c' && S.sel.id === c.id);
  h += probesSVG();
  if (S.mode.k === 'place' && S.mode.pins.length) S.mode.pins.forEach(p => { const s = S.sockMap[p]; h += `<circle cx="${s.x}" cy="${s.y}" r="13" fill="none" stroke="#00e5ff" stroke-width="4"/>`; });
  gDyn.innerHTML = h;
  if (S.sel) { const el = gDyn.querySelector(`[data-id="${S.sel.id}"]`); if (el) { const b = el.getBBox(), r = BOARDS[S.board].pitch * 0.8, x = b.x + b.width + r * 0.3, y = b.y - r * 0.3;
    gDyn.insertAdjacentHTML('beforeend', `<g class="delx" role="button" aria-label="delete"><circle cx="${x}" cy="${y}" r="${r}" fill="#e5383b" stroke="#fff" stroke-width="${r * 0.18}"/><path d="M${x - r * 0.42} ${y - r * 0.42}L${x + r * 0.42} ${y + r * 0.42}M${x + r * 0.42} ${y - r * 0.42}L${x - r * 0.42} ${y + r * 0.42}" stroke="#fff" stroke-width="${r * 0.24}" stroke-linecap="round"/></g>`); } }
  $('#emptyHint').style.display = S.P.comps.length || S.P.wires.length ? 'none' : 'block';
  renderModeBar(); renderHL();
}

// ---------- interaction ----------
let drag = null, pointers = new Map();
function onPointerDown(ev) {
  pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pointers.size === 2) { drag = { k: 'pinch', d0: pdist(), v0: { ...S.view } }; return; }
  if (ev.target.closest && ev.target.closest('.delx')) { pointers.delete(ev.pointerId); deleteSel(); return; }
  if (ev.target.closest && ev.target.closest('.d5ctl')) { pointers.delete(ev.pointerId); return; }   // Board 5's own switches, keys and knobs take the press (no pan capture)
  const pt = svgPt(ev), m = S.mode;
  if (tapSocket(pt)) return;
  const cEl = ev.target.closest && ev.target.closest('.comp'), wEl = ev.target.closest && ev.target.closest('.wire');
  if (m.k === 'clamp' && (cEl || wEl)) { const x = xOf(m.inst), id = (cEl || wEl).dataset.id; S.mode = { k: 'select' }; if (x) { mutate(() => { x.target = id; }); renderInst(); } return; }
  if (cEl) { const pc = S.P.comps.find(c => c.id === cEl.dataset.id); if (pc && pc.type === 'PB') { pc.p.closed = true; sendNet(); renderDyn(); drag = { k: 'pb', c: pc }; return; } }
  if (cEl) { const id = cEl.dataset.id; S.sel = { t: 'c', id }; drag = { k: 'comp', id, x0: pt.x, y0: pt.y, moved: false }; renderDyn(); renderSide(); svg.setPointerCapture(ev.pointerId); return; }
  if (wEl) { S.sel = { t: 'w', id: wEl.dataset.id }; renderDyn(); renderSide(); return; }
  if (S.sel) { S.sel = null; renderDyn(); renderSide(); }
  drag = { k: 'pan', sx: ev.clientX, sy: ev.clientY, v0: { ...S.view } }; svg.setPointerCapture(ev.pointerId);
}
function tapSocket(pt) {                         // a tap on the board in a socket mode (2D or 3D view): the nearest hole takes it
  const sock = nearestSocket(pt.x, pt.y, BOARDS[S.board].pitch * 0.42), m = S.mode;
  if (!sock) return false;
  if (m.k === 'place') placePin(sock.id);
  else if (m.k === 'wire') wirePick(sock.id);
  else if (m.k === 'probe') probeSet(sock.id);
  else if (m.k === 'pick') { AN[m.which] = sock.id; S.mode = { k: 'select' }; renderDyn(); analysisCenter(); }
  else return false;
  return true;
}
function pdist() { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
function onPointerMove(ev) {
  if (pointers.has(ev.pointerId)) pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (!drag) { hoverHole(ev); return; }
  if (drag.k === 'pinch' && pointers.size === 2) { const k = drag.d0 / pdist(); S.view = { ...drag.v0 }; zoom(k); return; }
  if (drag.k === 'pan') { const r = svg.getBoundingClientRect(), s = drag.v0.w / r.width; S.view = { ...drag.v0, x: drag.v0.x - (ev.clientX - drag.sx) * s, y: drag.v0.y - (ev.clientY - drag.sy) * s }; applyView(); }
  if (drag.k === 'comp') {
    const pt = svgPt(ev), dx = pt.x - drag.x0, dy = pt.y - drag.y0; drag.moved = Math.hypot(dx, dy) > 6; drag.dx = dx; drag.dy = dy;
    const g = gDyn.querySelector(`.comp[data-id="${drag.id}"]`); if (g) g.setAttribute('transform', `translate(${dx} ${dy})`);
  }
}
function onPointerUp(ev) {
  pointers.delete(ev.pointerId);
  if (drag && drag.k === 'pb') { drag.c.p.closed = false; sendNet(); renderDyn(); drag = null; return; }
  if (drag && drag.k === 'comp' && drag.moved) moveComp(drag.id, drag.dx, drag.dy);
  else if (drag && drag.k === 'comp') renderDyn();
  drag = null;
}
// ---------- connection lights: green where a lead can go (and the holes already joined to it), red where it cannot ----------
const HOLE_R = { bb: 5, jack: 6.5, grid: 9.5, term: 11, bus: 11, bench: 11, post: 25 };
const holeR = s => HOLE_R[s.kind] || 10;
function holeUsed(sid) { return S.P.wires.some(w => w.a === sid || w.b === sid) || S.P.comps.some(c => c.pins.includes(sid)); }
function holeRefusal(sid) {                      // why the current action cannot use this hole, or '' if it can
  const m = S.mode, s = S.sockMap[sid], ar = S.lang === 'ar';
  if (m.k === 'wire' && WIRE_TYPES[WT.type].onlyGrid && s.kind !== 'grid' && s.kind !== 'bb') return ar ? 'سلك القفز يناسب ثقوب الشبكة فقط، استخدم سلك موز للأطراف' : 'Jumper wires fit grid holes only — use a banana lead for terminals';
  if ((m.k === 'wire' && m.a === sid) || (m.k === 'place' && m.pins.includes(sid))) return ar ? 'هذا الثقب مستخدم في الخطوة نفسها' : 'This hole is already used by this step';
  if (s.kind === 'bb' && (m.k === 'wire' || m.k === 'place') && holeUsed(sid)) return ar ? 'ثقب لوحة التجارب يتسع لطرف واحد: استخدم ثقبًا آخر في الصف نفسه، فهو متصل به' : 'A breadboard hole takes one lead: use another hole in the same row, it is joined to it';
  return '';
}
function joinedHoles(sid) {                      // every hole on the same electrical node: the strip, and what wires join to it
  const n = S.netInfo, k = S.sockMap[sid].key;
  if (!n || !n.nodeOf) return S.sockets.filter(s => s.key === k).map(s => s.id);
  const node = n.nodeOf(k); return S.sockets.filter(s => s.key === k || (node > 0 && n.nodeOf(s.key) === node)).map(s => s.id);
}
let HL = { hover: null, flash: null };
function renderHL() {
  if (!gHL) return;
  const ring = (sid, col, w, op = 1) => { const s = S.sockMap[sid]; return s ? `<circle cx="${s.x}" cy="${s.y}" r="${holeR(s) + 3}" fill="${col}" fill-opacity="${op * 0.18}" stroke="${col}" stroke-width="${w}" opacity="${op}"/>` : ''; };
  const G = '#22c55e', R = '#ef4444', m = S.mode; let h = '';
  const start = m.k === 'wire' ? m.a : null;
  if (start) h += joinedHoles(start).map(id => ring(id, G, 1.5, id === start ? 1 : 0.55)).join('');
  if (HL.hover && HL.hover !== start) { const bad = !!holeRefusal(HL.hover); h += (bad ? [HL.hover] : joinedHoles(HL.hover)).map(id => ring(id, bad ? R : G, id === HL.hover ? 3 : 1.5, id === HL.hover ? 1 : 0.45)).join(''); }
  if (HL.flash) h += HL.flash.sids.map(id => ring(id, HL.flash.ok ? G : R, 4)).join('');
  gHL.innerHTML = h;
}
function hoverHole(ev) {                          // a mouse shows the light before the click; a touch screen shows it on the tap
  const m = S.mode;
  if (ev.pointerType !== 'mouse' || !['wire', 'place', 'probe', 'pick'].includes(m.k)) { if (HL.hover) { HL.hover = null; renderHL(); } return; }
  const pt = svgPt(ev), s = nearestSocket(pt.x, pt.y, BOARDS[S.board].pitch * 0.42), id = s ? s.id : null;
  if (id !== HL.hover) { HL.hover = id; renderHL(); }
}
function flashHoles(sids, ok) {
  sfx(ok ? 'click' : 'alert'); HL.flash = { sids, ok }; renderHL(); clearTimeout(flashHoles.t); flashHoles.t = setTimeout(() => { HL.flash = null; renderHL(); }, 700); }

function snapPins(pts) {
  const pitch = BOARDS[S.board].pitch, out = [];
  for (const p of pts) { const s = nearestSocket(p.x, p.y, pitch * 0.45); if (!s) return null; out.push(s.id); }
  return new Set(out).size === out.length ? out : null;
}
function moveComp(id, dx, dy) {
  const c = S.P.comps.find(c => c.id === id), pins = snapPins(compGeom(c).map(s => ({ x: s.x + dx, y: s.y + dy })));
  if (!pins) { toast(S.lang === 'ar' ? 'لا يمكن وضع العنصر هنا — الأطراف لا تقع على ثقوب' : 'Cannot place here — pins do not land on sockets'); renderDyn(); return; }
  mutate(P => { P.comps.find(c => c.id === id).pins = pins; });
}
function rotateSel() {
  if (!S.sel || S.sel.t !== 'c') return;
  const c = S.P.comps.find(c => c.id === S.sel.id), g = compGeom(c), o = g[0];
  const pins = snapPins(g.map(p => ({ x: o.x - (p.y - o.y), y: o.y + (p.x - o.x) })));
  if (!pins) { toast(S.lang === 'ar' ? 'لا توجد مساحة للتدوير هنا' : 'No room to rotate here'); return; }
  mutate(P => { P.comps.find(x => x.id === c.id).pins = pins; });
}
function deleteSel() {
  if (!S.sel) return; const { t: ty, id } = S.sel; S.sel = null;
  mutate(P => { if (ty === 'c') P.comps = P.comps.filter(c => c.id !== id); else P.wires = P.wires.filter(w => w.id !== id); });
}
// Ctrl+C / Ctrl+V: a copy of the selected part (its type and values) goes beside it, on the first free spot within a few holes
let CLIP = null;
function copySel() {
  if (!S.sel || S.sel.t !== 'c') return;
  const c = S.P.comps.find(c => c.id === S.sel.id);
  CLIP = { type: c.type, p: JSON.parse(JSON.stringify(c.p)), g: compGeom(c), board: S.board };
  toast(S.lang === 'ar' ? 'نُسخ العنصر — Ctrl+V للصق' : 'Part copied — Ctrl+V to paste');
}
function pasteClip() {
  if (!CLIP) return;
  if (CLIP.board !== S.board) return toast(S.lang === 'ar' ? 'العنصر المنسوخ من بورد آخر' : 'The copied part is from another board');
  const d = BOARDS[S.board].pitch, used = new Set(S.P.comps.flatMap(c => c.pins));
  for (const [i, j] of [[0, 2], [2, 0], [0, -2], [-2, 0], [0, 4], [4, 0], [2, 2], [0, 6], [6, 0], [4, 4]]) {
    const pins = snapPins(CLIP.g.map(p => ({ x: p.x + i * d, y: p.y + j * d })));
    if (!pins || pins.some(x => used.has(x) || (S.sockMap[x].kind === 'bb' && holeUsed(x)))) continue;
    const id = 'c' + (S.P.seq++);
    mutate(P => P.comps.push({ id, type: CLIP.type, pins, p: JSON.parse(JSON.stringify(CLIP.p)) }));
    CLIP.g = pins.map(x => ({ x: S.sockMap[x].x, y: S.sockMap[x].y }));
    S.sel = { t: 'c', id }; renderDyn(); renderSide(); return;
  }
  toast(S.lang === 'ar' ? 'لا مكان فارغ بجانب العنصر للصق' : 'No free spot beside the part to paste');
}
// values a part gets when placed: the library defaults, overridden by what the trainee set on the part's page (kept per type)
const PRESET = {};
function partDefaults(type) { return { ...JSON.parse(JSON.stringify(PARTS[type].p)), ...(PRESET[type] || {}) }; }
function startPlace(type) { S.mode = { k: 'place', type, pins: [] }; S.sel = null; closeDrawers(); renderDyn(); }
function placePin(sid) {
  const m = S.mode, D = PARTS[m.type];
  const why = holeRefusal(sid); if (why) { flashHoles([sid], false); return toast(why); }
  m.pins.push(sid);
  if (m.pins.length === D.pins.length) {
    const id = 'c' + (S.P.seq++); pushRecent(m.type);
    mutate(P => P.comps.push({ id, type: m.type, pins: m.pins.slice(), p: partDefaults(m.type) }));
    S.mode = { k: 'select' }; S.sel = { t: 'c', id }; renderDyn(); renderSide(); focusMainValue();
  } else renderDyn();
}
// on Board 4 each a–e / f–j row is one node, so leads go down the strip, one row apart per lead;
// DIP ICs straddle the channel: pins 1…n/2 down the e side, the rest back up the f side
function breadboardOffsets(n, p) {
  if (n <= 3) return Array.from({ length: n }, (_, i) => [0, i * (n === 2 ? 4 : 2) * p]);
  const half = Math.ceil(n / 2); return Array.from({ length: n }, (_, i) => i < half ? [0, i * p] : [3 * p, (n - 1 - i) * p]);
}
function dropPart(type, ev) {
  const pt = svgPt(ev), B = BOARDS[S.board], D = PARTS[type];
  const offs = B.open ? breadboardOffsets(D.pins.length, B.pitch) : defaultOffsets(D.pins.length, B.pitch);
  const s0 = nearestSocket(pt.x, pt.y, B.pitch * 0.6); if (!s0) return;
  const pins = snapPins(offs.map(([dx, dy]) => ({ x: s0.x + dx, y: s0.y + dy })));
  if (!pins) { startPlace(type); placePin(s0.id); return; }
  const id = 'c' + (S.P.seq++); pushRecent(type);
  mutate(P => P.comps.push({ id, type, pins, p: partDefaults(type) })); S.sel = { t: 'c', id }; renderDyn(); renderSide();
}
let WT = { type: 'banana', len: 'm' };
function startWire(color) { S.mode = { k: 'wire', color: WIRE_TYPES[WT.type].color || color, a: null }; S.sel = null; closeDrawers(); renderDyn(); }
function wirePick(sid) {
  const m = S.mode;
  const why = holeRefusal(sid); if (why) { flashHoles([sid], false); return toast(why); }
  if (!m.a) { m.a = sid; renderDyn(); return; }
  const id = 'w' + (S.P.seq++), a = m.a; m.a = null;
  mutate(P => P.wires.push({ id, color: m.color, a, b: sid, type: WT.type, len: WT.len }));
  flashHoles([a, sid], true);
}
function startProbe(inst, lead) { S.mode = { k: 'probe', inst, lead }; closeDrawers(); renderDyn(); }
function probeSet(sid) {
  const { inst, lead } = S.mode; S.mode = { k: 'select' };
  mutate(P => { if (inst === 'SC') { const [ch, which] = lead.split(':'); P.inst.SC.ch[+ch][which] = sid; } else if (inst[0] === 'X') { const x = P.inst.X.find(x => x.id === inst); if (x) x.pr[lead] = sid; } else P.inst[inst][lead] = sid; });
  renderInst();
  if (inst === 'SC' && SCR.reopen) scOpenFull();
}
function renderModeBar() {
  const m = S.mode, bar = $('#modeBar'); let s = '';
  if (m.k === 'place') { const D = PARTS[m.type]; s = `${t('pickPin')} <b>${D.pins[m.pins.length]}</b> — ${L(D)}`; }
  else if (m.k === 'wire') s = `<span class="sw" style="background:${m.color}"></span> ${m.a ? t('wireB') : t('wireA')}`;
  else if (m.k === 'probe') s = `${t('probeAt')} <b>${m.inst} ${m.lead}</b>`;
  else if (m.k === 'pick') s = S.lang === 'ar' ? `اضغط الثقب: ${m.which === 'a' ? 'نقطة القياس' : 'المرجع'}` : `Tap the socket: ${m.which === 'a' ? 'measure point' : 'reference'}`;
  else if (m.k === 'clamp') s = S.lang === 'ar' ? 'اضغط على السلك أو العنصر المراد قياس تياره' : 'Tap the wire or part to clamp';
  bar.innerHTML = s ? s + ` <button onclick="cancelMode()">${ic('x')}Esc</button>` : '';
  bar.style.display = s ? 'flex' : 'none';
}
function cancelMode() { S.mode = { k: 'select' }; renderDyn(); }
function toast(msg) { const e = $('#toast'); e.textContent = msg; e.classList.add('show'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('show'), 2600); }

// ---------- side panels ----------
function renderHeader() {
  const I = IDENT[S.lang];
  $('#hOrg').textContent = I.org; $('#hCollege').textContent = I.brand; $('#hApp').textContent = I.app;
  document.querySelectorAll('.hubT').forEach(e => e.textContent = e.dataset[S.lang]); $('#hubLbl').textContent = S.lang === 'ar' ? 'المركز' : 'Hub'; renderHubBtn(); renderFlowBtn();
  $('#runBtn').innerHTML = `<i></i>${S.running ? t('stop') : t('run')}`; $('#runBtn').classList.toggle('on', S.running);
  $('#runMob').innerHTML = ic(S.running ? 'stop' : 'play') + `<span>${S.running ? t('stop') : t('run')}</span>`; $('#runMob').classList.toggle('on', S.running);
  $('#ddProj').textContent = BOARDS[S.board].short + ' · ' + S.names[S.board]; applyIcons();
  const an = $('#annc'), A = CONTENT.announcement; an.style.display = A.on && A.text ? '' : 'none'; an.textContent = A.on && A.text ? '📢 ' + A.text : '';
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $$('[data-tp]').forEach(e => e.placeholder = t(e.dataset.tp));
  $$('.bsel').forEach(b => b.classList.toggle('on', b.dataset.b === S.board));
  const on = $('.bsel.on'), seg = $('#boardSeg');   // a phone scrolls the selector: keep the current board in view
  if (on && seg.scrollWidth > seg.clientWidth) seg.scrollLeft += on.getBoundingClientRect().left - seg.getBoundingClientRect().left - (seg.clientWidth - on.offsetWidth) / 2;
  $('#projName').textContent = S.names[S.board];
  document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
}
let libTab = 'parts', libQ = '';
function pushRecent(k) { const r = store.get('recent', []).filter(x => x !== k); r.unshift(k); store.set('recent', r.slice(0, 8)); }
function toggleFav(k, ev) { ev.stopPropagation(); const f = store.get('favs', []); store.set('favs', f.includes(k) ? f.filter(x => x !== k) : [...f, k]); renderLib(); }
function removeRecent(k, e) { e.stopPropagation(); store.set('recent', store.get('recent', []).filter(x => x !== k)); renderLib(); }
function partRow(k, inRecent) {
  const d = PARTS[k], fav = store.get('favs', []).includes(k);
  return `<div class="part" draggable="true" data-part="${k}" onclick="startPlace('${k}')"><span class="pic">${partIcon(d)}</span><span class="pt"><b>${L(d)}</b><small>${d.pins.join(' · ')}${d.ds ? ' — ' + d.ds : ''}</small></span>
    <button class="ghost mini" title="info" onclick="event.stopPropagation();partPage('${k}')">${ic('info')}</button><button class="ghost mini ${fav ? 'fav' : ''}" title="favourite" onclick="toggleFav('${k}',event)">${fav ? '★' : '☆'}</button>${inRecent ? `<button class="ghost mini delb" title="${S.lang === 'ar' ? 'إزالة من القائمة' : 'Remove from list'}" onclick="removeRecent('${k}',event)">✕</button>` : ''}</div>`;
}
function renderLib() {
  const el = $('#libBody'), ar = S.lang === 'ar'; let h = '';
  if (libTab === 'parts') {
    const q = libQ.toLowerCase(), match = ([k, d]) => !q || (k + d.ar + d.en + (d.ds || '')).toLowerCase().includes(q);
    if (!q) {
      const favs = store.get('favs', []).filter(k => PARTS[k]), rec = store.get('recent', []).filter(k => PARTS[k]);
      if (favs.length) h += `<div class="cat">${ar ? 'المفضلة' : 'Favourites'}</div>` + favs.map(k => partRow(k)).join('');
      if (rec.length) h += `<div class="cat">${ar ? 'آخر العناصر المستخدمة' : 'Recently used'} <button class="ghost mini delb" onclick="store.set('recent',[]);renderLib()">${ar ? 'مسح الكل' : 'Clear all'}</button></div>` + rec.map(k => partRow(k, true)).join('');
    }
    for (const [ck, cn] of Object.entries(CATS)) {
      const items = Object.entries(PARTS).filter(([k, d]) => d.cat === ck && match([k, d]) && !CONTENT.hidden_parts.includes(k));
      if (items.length) h += `<div class="cat">${L(cn)} <small>${items.length}</small></div>` + items.map(([k]) => partRow(k)).join('');
    }
    if (!h) h = `<p class="hint">${ar ? 'لا توجد نتائج' : 'No results'}</p>`;
  } else if (libTab === 'wires') {
    h += `<p class="hint">${ar ? 'اختر نوع السلك وطوله ولونه ثم اضغط على نقطة البداية ثم نقطة النهاية. لا يُنشأ اتصال إلا عند طرفي السلك، ولكل سلك مقاومة حقيقية حسب طوله وتيار أقصى.' : 'Pick type, length and colour, then tap start and end. A connection exists only at the two ends; each lead has a real resistance and current rating.'}</p>`;
    h += `<label>${ar ? 'النوع' : 'Type'}<select onchange="WT.type=this.value;renderLib()">${Object.entries(WIRE_TYPES).map(([k, w]) => `<option value="${k}" ${WT.type === k ? 'selected' : ''}>${L(w)} — ${w.Imax} A</option>`).join('')}</select></label>`;
    h += `<label>${ar ? 'الطول' : 'Length'}<select onchange="WT.len=this.value">${Object.entries(WIRE_LEN).map(([k, w]) => `<option value="${k}" ${WT.len === k ? 'selected' : ''}>${L(w)}</option>`).join('')}</select></label>`;
    h += WIRE_COLORS.map(([c, a, e]) => `<button class="wbtn" onclick="startWire('${c}')"><span class="sw" style="background:${c}"></span>${ar ? a : e}</button>`).join('');
    h += `<p class="hint">${ar ? 'مجسات الأجهزة (الملتيميتر، الأوسيلسكوب، الأجهزة الأخرى) تُوصل من بطاقة كل جهاز في لوحة الأجهزة.' : 'Instrument probes (multimeters, oscilloscope, others) are attached from each instrument card.'}</p>`;
  } else if (libTab === 'power') h += powerPanel() + benchPanel();
  else h += expPanel();
  el.innerHTML = h;
  $$('#libTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === libTab));
  el.querySelectorAll('.part').forEach(p => p.addEventListener('dragstart', e => e.dataTransfer.setData('text/part', p.dataset.part)));
}
function partIcon(d) { const k = Object.keys(PARTS).find(x => PARTS[x] === d); return `<svg viewBox="-70 -40 140 80">${partPreview(k)}</svg>`; }
const tagHTML = tg => `<span class="tag t${tg}" title="${t('tag' + tg)}">${tg === 'C' ? '✔' : tg === 'I' ? '◐' : '?'}</span>`;
function powerPanel() {
  const B = BOARDS[S.board], P = S.P, g = P.src.gen, ar = S.lang === 'ar';
  if (B.open) return `<p class="hint">${L(B.unverified)[0]}</p>`;
  let h = `<div class="pw-main"><b>${t('mains')}</b><button class="mains ${P.mains ? 'on' : ''}" onclick="mutate(P=>P.mains=!P.mains)">${P.mains ? 'I  ' + t('on') : 'O  ' + t('off')}</button></div>`;
  h += `<p class="hint">${tagHTML('C')} ${t('tagC')} &nbsp; ${tagHTML('I')} ${t('tagI')} &nbsp; ${tagHTML('U')} ${t('tagU')}</p>`;
  for (const s of B.sources) {
    h += `<div class="pw"><div class="pwh">${tagHTML(s.tag)} <b dir="auto">${s.label}</b> <small>[${(Array.isArray(s.key[0]) ? s.key.map(k => k[0]) : s.key).join(', ')}]</small></div>`;
    const id = s.id;
    if (s.kind === 'vdc') h += `<label>${P.src.var.toFixed(2)} V <input type="range" min="${s.min}" max="${s.max}" step="0.05" value="${P.src.var}" oninput="setSrc('var',+this.value)"></label>`;
    if (s.kind === 'gen') {
      h += `<div class="row">` + s.waves.map(w => `<button class="${g.kind === w ? 'on' : ''}" onclick="setGen('kind','${w}')">${{ sine: '∿ Sine', tri: '⋀ Tri', square: '⊓ Square', ttl: 'TTL' }[w]}</button>`).join('') + `</div>`;
      h += `<label>f = ${fmtSI(g.fixed1k ? 1000 : g.f, 'Hz')} <input type="range" min="${Math.log10(s.fmin)}" max="${Math.log10(s.fmax)}" step="0.01" value="${Math.log10(g.f)}" oninput="setGen('f',+Math.pow(10,this.value).toPrecision(3))"></label>`;
      h += `<label>${s.ampMode === 'pp' ? 'Vpp' : 'Vpk'} = ${g.amp.toFixed(2)} V <input type="range" min="0" max="${s.ampMax}" step="0.05" value="${g.amp}" oninput="setGen('amp',+this.value)"></label>`;
      if (s.offset) h += `<label>DC offset = ${g.offs.toFixed(2)} V <input type="range" min="${-s.offset}" max="${s.offset}" step="0.05" value="${g.offs}" oninput="setGen('offs',+this.value)"></label>`;
      if (s.duty) h += `<label>PWM duty = ${(g.duty * 100).toFixed(0)} % <input type="range" min="0.05" max="0.95" step="0.01" value="${g.duty}" oninput="setGen('duty',+this.value)"></label>`;
      if (s.fixed1k) h += `<label class="chk"><input type="checkbox" ${g.fixed1k ? 'checked' : ''} onchange="setGen('fixed1k',this.checked)"> Fixed 1kHz</label>`;
    }
    if (s.kind === '3ph') {
      if (s.adj) h += `<label>Ueff = ${(P.src.tp.V || 0).toFixed(2)} V <input type="range" min="0" max="${s.vmax}" step="0.05" value="${P.src.tp.V || 0}" oninput="setTp('V',+this.value)"></label><label>f = ${P.src.tp.f} Hz <input type="range" min="1" max="100" step="1" value="${P.src.tp.f}" oninput="setTp('f',+this.value)"></label>`;
      else if (s.Vph == null) h += `<label>${ar ? 'جهد الطور المقاس (Vrms):' : 'Measured phase voltage (Vrms):'} <input type="number" step="0.1" value="${P.src.tp.V == null ? '' : P.src.tp.V}" onchange="setTp('V',this.value===''?null:+this.value)"></label>`;
      else h += `<small>Vph = ${s.Vph} Vrms, VL = ${(s.Vph * Math.sqrt(3)).toFixed(1)} Vrms, f = ${s.f} Hz</small>`;
    }
    if (s.kind === 'dc') h += `<small>${s.V} V, I<sub>lim</sub> ${s.Ilim} A${s.floating ? (ar ? ' — معزول' : ' — floating') : ''}</small>`;
    if (s.kind === 'd5in') { const d = P.src.d5; h += `<div class="row">${d.sw.map((v, i) => `<button class="${v ? 'on' : ''}" onclick="d5Toggle(${i})">S${i} ${v ? 'H' : 'L'}</button>`).join('')}</div><div class="row">${[0, 1].map(i => `<button onpointerdown="d5Key(${i},1)" onpointerup="d5Key(${i},0)" onpointerleave="d5Key(${i},0)" onkeydown="if(!event.repeat&&(event.key===' '||event.key==='Enter')){event.preventDefault();d5Key(${i},1)}" onkeyup="d5Key(${i},0)">${ar ? 'نبضة' : 'Pulse'} ${i + 1}</button>`).join('')}</div>`; }
    if (s.kind === 'd5clk') h += `<label>F = ${fmtSI(P.src.d5.clk, 'Hz')} <input type="range" min="0" max="4" step="0.01" value="${Math.log10(P.src.d5.clk)}" oninput="d5Set('clk',+Math.pow(10,+this.value).toPrecision(3));this.previousSibling.textContent='F = '+fmtSI(S.P.src.d5.clk,'Hz')+' '"></label>`;
    if (s.kind === 'd5logic') h += `<label>${ar ? 'زمن المونوفلوب' : 'Monoflop time'} = ${fmtSI(P.src.d5.mono, 's')} <input type="range" min="${Math.log10(0.05)}" max="${Math.log10(5)}" step="0.01" value="${Math.log10(P.src.d5.mono)}" oninput="d5Set('mono',+Math.pow(10,+this.value).toPrecision(3));this.previousSibling.textContent='${ar ? 'زمن المونوفلوب' : 'Monoflop time'} = '+fmtSI(S.P.src.d5.mono,'s')+' '"></label><label class="chk"><input type="checkbox" ${P.src.d5.hex ? 'checked' : ''} onchange="d5Hex()"> ${ar ? 'شاشة 7 مقاطع: سداسي عشري (Hex)' : '7-segment: hexadecimal'}</label>`;
    if (s.kind === 'ac') h += `<small>${s.Vrms} Vrms, ${s.f} Hz${ar ? ' — مخرج معزول' : ' — isolated output'}</small>`;
    const I = S.last && S.last.el && S.last.el['S_' + id];
    if (I && P.mains) h += `<small class="live">I = ${fmtSI(I.Imean, 'A')} (rms ${fmtSI(I.Irms, 'A')})${s.Ilim && Math.abs(I.Imean) > 0.97 * s.Ilim ? ' ⚠ CC' : ''}</small>`;
    if (s.note) h += `<small class="note">${L(s.note)}</small>`;
    h += `</div>`;
  }
  h += `<details class="unv"><summary>${t('notes')}</summary><ul>${L(B.unverified).map(x => `<li>${x}</li>`).join('')}</ul></details>`;
  return h;
}
function setSrc(k, v) { S.P.src[k] = v; scheduleSave(); sendNet(); clearTimeout(setSrc._t); setSrc._t = setTimeout(renderLib, 250); updateBoardDisplays(); }
function setGen(k, v) { S.P.src.gen[k] = v; scheduleSave(); sendNet(); clearTimeout(setSrc._t); setSrc._t = setTimeout(renderLib, k === 'kind' || k === 'fixed1k' ? 0 : 250); updateBoardDisplays(); }
function setTp(k, v) { S.P.src.tp[k] = v; scheduleSave(); sendNet(); clearTimeout(setSrc._t); setSrc._t = setTimeout(renderLib, 250); updateBoardDisplays(); }
function updateBoardDisplays() {
  const P = S.P, g = P.src.gen, on = P.mains, f = g.fixed1k ? 1000 : g.f, set = (id, s) => { const e = document.getElementById(id); if (e) e.textContent = s; };
  const vi = S.last && S.last.el && S.last.el.S_var;
  set('lcdVarT', S.board === 'B2' ? (on ? P.src.var.toFixed(1) : '') : on ? 'Gleichspannung' : '');
  set('lcdVarT2', on ? `U=${P.src.var.toFixed(2)}V I=${vi ? Math.abs(vi.Imean).toFixed(2) : '0.00'}A` : '');
  set('seg7', on ? (f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2) : f.toFixed(f >= 100 ? 0 : 1)).padStart(5, ' ') : '');
  set('lcdGen', on ? `${{ sine: 'Sinus', tri: 'Dreieck', square: 'Rechteck', ttl: 'TTL' }[g.kind]} ${f >= 1000 ? (f / 1000).toFixed(2) + 'kHz' : f.toFixed(1) + 'Hz'}` : '');
  set('lcdGen2', on ? `Up= ${g.amp.toFixed(2)}V` : '');
  set('lcd3p', on ? `Frequenz:  ${P.src.tp.f}Hz` : ''); set('lcd3p2', on ? `${P.src.tp.V > 0 ? 'EIN' : 'AUS'} Ueff= ${(P.src.tp.V || 0).toFixed(2)}` : '');
  d5Live();
}

// ---------- experiments (guides only: the trainee builds every circuit) ----------
// ---------- inspector ----------
function renderSide() { renderInspector(); if (libTab === 'power') renderLib(); }
const SLIDERS = { pos: [0, 1, 0.01], T: [-40, 150, 1], lux: [0, 2000, 1] };
function renderInspector() {
  const el = $('#insp'), ar = S.lang === 'ar'; if (!el) return;
  if (!S.sel) { el.innerHTML = `<p class="hint">${t('nothing')}</p>`; return; }
  if (S.sel.t === 'w') {
    const w = S.P.wires.find(w => w.id === S.sel.id); if (!w) { el.innerHTML = ''; return; }
    const T = WIRE_TYPES[w.type || 'banana'], Lk = WIRE_LEN[w.len || 'm'], st = !faultActive() && S.last && S.last.el[w.id];
    el.innerHTML = `<h4>${L(T)}</h4><div class="row">${WIRE_COLORS.map(([c]) => `<button class="swb" style="background:${c}" onclick="mutate(P=>P.wires.find(w=>w.id==='${w.id}').color='${c}',{noNet:1})"></button>`).join('')}</div>
      <label>${ar ? 'الطول' : 'Length'} <select onchange="mutate(P=>P.wires.find(w=>w.id==='${w.id}').len=this.value)">${Object.entries(WIRE_LEN).map(([k, x]) => `<option value="${k}" ${(w.len || 'm') === k ? 'selected' : ''}>${L(x)}</option>`).join('')}</select></label>
      <label>${ar ? 'انحناء المسار' : 'Path bend'} <input type="range" min="-120" max="120" value="${w.bend || 0}" oninput="S.P.wires.find(w=>w.id==='${w.id}').bend=+this.value;renderDyn();scheduleSave()"></label>
      <small>${w.a} → ${w.b} · R = ${fmtSI(T.R * Lk.k, 'Ω')} · I<sub>max</sub> ${T.Imax} A</small>${st ? `<div class="live live-box">I = ${fmtSI(st.Imean, 'A')} (rms ${fmtSI(st.Irms, 'A')})</div>` : ''}
      <div class="row"><button onclick="deleteSel()">${ic('trash')}${t('del')}</button></div>`; return;
  }
  const c = S.P.comps.find(c => c.id === S.sel.id); if (!c) { el.innerHTML = ''; return; }
  const D = PARTS[c.type];
  let h = `<h4>${L(D)} <button class="ghost mini" onclick="partPage('${c.type}')">${ic('info')}</button></h4><small>${c.id} · ${ar ? 'الأطراف' : 'pins'}: ${D.pins.map((p, i) => p + '→' + c.pins[i]).join(', ')}</small>`;
  for (const k of D.edit || []) {
    const sl = SLIDERS[k];
    h += sl ? `<label>${PNAME[k] || k} = <b>${c.p[k]}</b><input type="range" min="${sl[0]}" max="${sl[1]}" step="${sl[2]}" value="${c.p[k]}" oninput="liveParam('${c.id}','${k}',+this.value,this)" onchange="setParam('${c.id}','${k}',this.value)"></label>`
      : `<label>${PNAME[k] || k} <input class="mainval" inputmode="decimal" value="${fmtIn(c.p[k])}" onchange="setParam('${c.id}','${k}',this.value)"></label>`;
  }
  const more = Object.keys(c.p).filter(k => !(D.edit || []).includes(k) && typeof c.p[k] === 'number' && k !== 'pol');
  if (more.length) h += `<details class="more"${S.moreOpen ? ' open' : ''} ontoggle="S.moreOpen=this.open"><summary>${ar ? 'كل المواصفات (قابلة للتعديل)' : 'All specifications (editable)'}</summary>${more.map(k => `<label>${PNAME[k] || k} <input inputmode="decimal" value="${fmtIn(c.p[k])}" onchange="setParam('${c.id}','${k}',this.value)"></label>`).join('')}</details>`;
  if (c.type === 'R' || c.type === 'RMF') { const d = bandDigits(c.p.R); if (d) h += `<div class="bands">${colorBands(c.p.R).map(x => `<i style="background:${x}"></i>`).join('')} <small>${[d[0], d[1], d[2]].map(k => BAND_NAMES[S.lang][k]).join(' · ')} · ${ar ? 'ذهبي' : 'gold'} ±5%</small></div>`; }
  if (c.type === 'SW' || c.type === 'SPDT') h += `<button onclick="mutate(P=>{const c=P.comps.find(x=>x.id==='${c.id}');c.p.closed=!c.p.closed})">${t('toggle')} (${c.p.closed ? t('closed') : t('open')})</button>`;
  if (c.type === 'PB') h += `<p class="hint">${ar ? 'اضغط مطولًا على الزر في البورد لإغلاقه' : 'Press and hold the button on the board to close it'}</p>`;
  if ((c.type === 'FUSE' || c.type === 'CB') && c.p.blown) h += `<button onclick="mutate(P=>{P.comps.find(x=>x.id==='${c.id}').p.blown=false})">${c.type === 'FUSE' ? (ar ? 'استبدال الفيوز' : 'Replace fuse') : (ar ? 'إعادة القاطع' : 'Reset breaker')}</button>`;
  if (c.type === 'DZ' || c.type === 'TVS') h += `<div class="row">${[3.3, 5.1, 6.2, 9.1, 12].map(v => `<button class="${c.p.BV === v ? 'on' : ''}" onclick="setParam('${c.id}','BV',${v})">${v} V</button>`).join('')}</div>`;
  const srcTxt = { GEN: ar ? 'نموذج عام تقريبي' : 'generic approximate model', COM: ar ? 'نموذج SPICE متداول — يُستبدل بنموذج الشركة المصنعة' : 'widely circulated SPICE model — replace with manufacturer model' }[D.src];
  h += `<small class="note">${srcTxt}${D.ds ? ' · ' + D.ds : ''}</small><div id="inspLive"></div><div class="row"><button onclick="rotateSel()">${ic('rotate')}${t('rotate')} (R)</button><button onclick="deleteSel()">${ic('trash')}${t('del')}</button></div>${swapUI(c)}`;
  el.innerHTML = h; renderInspectorLive();
}
function liveParam(id, k, v, inp) { const c = S.P.comps.find(c => c.id === id); if (!c) return; c.p[k] = v; inp.previousElementSibling.textContent = v; sendNet(); renderDyn(); }
function renderInspectorLive() {
  const el = $('#inspLive'); if (!el || !S.sel) return;
  const st = S.last && S.last.el && S.last.el[S.sel.id], c = S.P.comps.find(c => c.id === S.sel.id), ar = S.lang === 'ar';
  if (!st || !c || faultActive()) { el.innerHTML = ''; return; }   // in a fault challenge the instruments are the only source
  const D = PARTS[c.type];
  let h = `<div class="live live-box">V = ${fmtSI(st.Vmean, 'V')} (rms ${fmtSI(st.Vrms, 'V')})<br>I = ${fmtSI(st.Imean, 'A')} (rms ${fmtSI(st.Irms, 'A')})<br>P = ${fmtSI(st.P, 'W')}`;
  if (st.Ib != null) h += `<br>I<sub>B</sub> = ${fmtSI(st.Ib, 'A')} · V<sub>CE</sub> = ${fmtSI(st.Vce, 'V')} · β ≈ ${Math.abs(st.Ib) > 1e-12 ? (st.Imean / st.Ib).toFixed(0) : '—'}`;
  if (c.p.Rth) h += `<br>T<sub>j</sub> ≈ ${(25 + st.P * c.p.Rth).toFixed(0)} °C (${ar ? 'محيط 25°C، Rth' : 'ambient 25°C, Rth'} ${c.p.Rth} °C/W)`;
  if (st.rpm != null) h += `<br>${ar ? 'السرعة' : 'Speed'} = ${st.rpm.toFixed(0)} rpm`;
  if (st.th != null) h += `<br>${ar ? 'السطوع' : 'Brightness'} ≈ ${Math.round(Math.min(st.th, 1) * 100)} %`;
  if (st.on != null) h += `<br>${ar ? 'المرحل' : 'Relay'}: ${st.on ? (ar ? 'مُفعّل' : 'energised') : (ar ? 'غير مُفعّل' : 'released')}`;
  if (st.out) h += `<br>${ar ? 'المخارج' : 'Outputs'}: ${st.out.map(b => b ? 1 : 0).join(' ')}`;
  if (D.cat === 'sens' && c.type === 'LM35') h += `<br>${ar ? 'المتوقع' : 'Expected'}: ${(c.p.T * 10).toFixed(0)} mV`;
  el.innerHTML = h + `<br><small>${ar ? 'محسوبة من المحاكاة (متوسط آخر نافذة زمنية)' : 'computed by the simulator (mean over last window)'}</small></div>`;
}
// replace a placed part by another of the same family and pin count, in place (same sockets, wires untouched)
function swapUI(c) {
  const D = PARTS[c.type], alt = Object.keys(PARTS).filter(k => k !== c.type && PARTS[k].cat === D.cat && PARTS[k].pins.length === D.pins.length && !UNION_PARTS[k]);
  if (!alt.length) return '';
  return `<label class="swap">${S.lang === 'ar' ? 'استبدال بعنصر آخر في المكان نفسه' : 'Replace with another part in place'}<select onchange="swapPart('${c.id}',this.value)"><option value="">—</option>${alt.map(k => `<option value="${k}">${L(PARTS[k])}</option>`).join('')}</select></label>`;
}
function swapPart(id, type) {
  if (!PARTS[type]) return;
  mutate(P => { const c = P.comps.find(x => x.id === id); if (!c) return; const keep = {}; for (const k of Object.keys(PARTS[type].p)) if (c.p[k] != null && typeof c.p[k] === typeof PARTS[type].p[k]) keep[k] = c.p[k];
    c.type = type; c.p = { ...JSON.parse(JSON.stringify(PARTS[type].p)), ...keep }; });
  pushRecent(type); sendNet(); renderDyn(); renderSide(); toast(S.lang === 'ar' ? `استُبدل العنصر بـ ${L(PARTS[type])}` : `Replaced with ${L(PARTS[type])}`);
}
function focusMainValue() {               // a freshly placed part opens its value field so any number can be typed at once (mouse/keyboard devices)
  if (!matchMedia('(pointer: fine)').matches) return; const i = document.querySelector('#insp .mainval'); if (i) { i.focus(); i.select(); }
}
function setParam(id, k, val) {
  const signed = ['T', 'Vp', 'offs'].includes(k), zeroOK = ['lux', 'Rdc', 'lam', 'RS', 'BR', 'Vmax'].includes(k) || PARTS[S.P.comps.find(c => c.id === id).type].p[k] === 0;
  const v = k === 'pos' ? Math.min(Math.max(parseFloat(val), 0), 1) : (k === 'T' || k === 'lux') ? parseFloat(val) : parseSI(val);
  const Lm = PARAM_LIM[k];
  if (isFinite(v) && Lm && (v < Lm[0] || v > Lm[1])) { toast(S.lang === 'ar' ? `القيمة خارج المدى الهندسي المسموح: ${fmtSI(Lm[0], Lm[2])} … ${fmtSI(Lm[1], Lm[2])}` : `Out of the engineering range: ${fmtSI(Lm[0], Lm[2])} … ${fmtSI(Lm[1], Lm[2])}`); renderInspector(); return; }
  if (!isFinite(v) || (!signed && k !== 'pos' && (zeroOK ? v < 0 : v <= 0))) { toast(S.lang === 'ar' ? 'قيمة غير صالحة' : 'Invalid value'); renderInspector(); return; }
  mutate(P => { P.comps.find(c => c.id === id).p[k] = v; });
}

// ---------- limits / warnings ----------
function checkLimits() {
  const W = [], d = S.last; if (!d) return;
  for (const c of S.P.comps) {
    const st = d.el[c.id]; if (!st) continue; const p = c.p, D = PARTS[c.type], nm = `${c.id} ${L(D)}`;
    if (p.P && st.P > p.P) W.push(`${nm}: P = ${fmtSI(st.P, 'W')} > ${p.P} W`);
    if (p.Imax && Math.abs(st.Imean) > p.Imax) W.push(`${nm}: I = ${fmtSI(st.Imean, 'A')} > ${fmtSI(p.Imax, 'A')}`);
    if (p.Icmax && Math.abs(st.Imean) > p.Icmax) W.push(`${nm}: IC > ${fmtSI(p.Icmax, 'A')}`);
    if (c.type === 'CE' && st.Vmin < -0.5) W.push(`${nm}: ${S.lang === 'ar' ? 'قطبية معكوسة' : 'reverse polarity'} (${fmtSI(st.Vmin, 'V')})`);
    if (p.Vmax && Math.max(Math.abs(st.Vmax), Math.abs(st.Vmin)) > p.Vmax) W.push(`${nm}: V > Vmax ${p.Vmax} V`);
    if (p.Rth && 25 + st.P * p.Rth > 150) W.push(`${nm}: T<sub>j</sub> ≈ ${(25 + st.P * p.Rth).toFixed(0)} °C — ${S.lang === 'ar' ? 'سخونة زائدة' : 'overheating'}`);
    if ((c.type === 'FUSE' && !p.blown && (st.Irms > 2 * p.In || st.Ipk > 10 * p.In)) || (c.type === 'CB' && !p.blown && (st.Irms > 1.3 * p.In || st.Ipk > 5 * p.In))) {
      p.blown = true; scheduleSave(); sendNet(); toast(`${nm}: ${c.type === 'FUSE' ? (S.lang === 'ar' ? 'انصهر الفيوز' : 'fuse blown') : (S.lang === 'ar' ? 'فصل القاطع' : 'breaker tripped')}`); }
  }
  const lim = BOARDS[S.board].limits;
  if (lim) { for (const [id, st] of Object.entries(d.el)) if (!/^S_|^M\d_|^X\d|^SC/.test(id) && st.Ipk > lim.I) { W.push(`${id}: ${fmtSI(st.Ipk, 'A')} > ${lim.I} A — ${S.lang === 'ar' ? 'يتجاوز حد تلامسات اللوحة' : 'exceeds the breadboard contact rating'}`); break; }
    if (S.P.bench.ps.some(c => c.on && c.v > lim.V)) W.push(S.lang === 'ar' ? `جهد أعلى من ${lim.V} V — يتجاوز حد اللوحة` : `Voltage above ${lim.V} V — exceeds the board rating`); }
  for (const w of S.P.wires) { const st = d.el[w.id], T = WIRE_TYPES[w.type || 'banana']; if (st && st.Irms > T.Imax) W.push(`${L(T)} ${w.a}→${w.b}: I = ${fmtSI(st.Irms, 'A')} > ${T.Imax} A`); }
  for (const s of BOARDS[S.board].sources) { const st = d.el['S_' + s.id]; if (st && s.Ilim && Math.abs(st.Imean) > 0.97 * s.Ilim) W.push(`${s.label}: ${S.lang === 'ar' ? 'حد التيار فعّال — حمل زائد أو قصر' : 'current limit active — overload or short'}`); }
  for (const M of ['M1', 'M2', 'M3']) {
    const m = S.P.inst[M], D = METERS[m.model], I = d.obs[M + '_I'];
    if (I && m.jack !== 'V') { const lim = (D.fuseTrip && D.fuseTrip[m.jack]) || D.fuse[m.jack] * 1.2; if (Math.abs(I.mean) > lim || I.rms > lim) { m.fuseOK[m.jack] = false; scheduleSave(); sendNet(); W.push(`${M}: ${S.lang === 'ar' ? 'انصهر فيوز منفذ ' : 'fuse blown on jack '}${m.jack}`); renderInst(); } }
    if (m.jack !== 'V' && m.red && m.black && !['AAC', 'ADC', 'UA', 'MA', 'AA'].includes(m.dial) && m.dial !== 'OFF') W.push(`${M}: ${S.lang === 'ar' ? 'المجس الأحمر في منفذ التيار والقرص ليس على وضع التيار — هذا يقصر الدائرة!' : 'red lead in a current jack while dial is not on current — this shorts the circuit!'}`);
  }
  S.warnings = W;
}
function renderStatus() {
  const d = S.last;
  $('#stSim').innerHTML = `<span class="dot"></span>${S.running ? t('simOn') : t('simOff')}`;
  $('#stSim').className = S.running ? 'ok' : '';
  $('#testFab').style.display = testOpen() ? '' : 'none'; $('#faultFab').style.display = faultActive() ? '' : 'none';
  $('#stTime').textContent = d ? `${t('t')}: ${fmtSI(d.t, 's', 4)} · Δt ${fmtSI(d.dt, 's')}` : '';
  if (Date.now() - (renderStatus._d || 0) > 700) { renderStatus._d = Date.now(); doctorRun(!S.running); }   // circuit doctor: live issues with fixes
}

// ---------- instruments ----------
function meterCard(M) {
  const m = S.P.inst[M], D = METERS[m.model], ar = S.lang === 'ar';
  const dialIdx = D.dial.findIndex(d => d.k === m.dial), n = D.dial.length;
  const ang = i => -150 + 300 * i / (n - 1);
  let dial = `<div class="dial"><div class="knob" style="transform:rotate(${ang(dialIdx)}deg)"><i></i></div>` + D.dial.map((d, i) => {
    const a = (ang(i) - 90) * Math.PI / 180; return `<button class="dl ${i === dialIdx ? 'on' : ''}" style="left:${50 + 44 * Math.cos(a)}%;top:${50 + 44 * Math.sin(a)}%" onclick="setDial('${M}','${d.k}')">${d.l}</button>`;
  }).join('') + `</div>`;
  const jacks = D.jacks.map(j => `<button class="jack ${j.k === 'COM' ? 'com' : m.jack === j.k ? 'on' : ''}" ${j.k === 'COM' ? 'disabled' : `onclick="setJack('${M}','${j.k}')"`}><i></i>${j.l}${j.k !== 'COM' && j.k !== 'V' && !m.fuseOK[j.k] ? ' ✖' : ''}</button>`).join('');
  const extra = m.model === 'UT139A' ? `<button onclick="utSelect('${M}')">SELECT</button>` : (m.dial === 'VAC' || m.dial === 'AAC' ? `<button onclick="S.P.inst['${M}'].sel^=1;renderInst();updateMeters()">Hz</button>`
    : m.dial === 'MVDC' ? `<button class="ylw" title="${ar ? 'الزر الأصفر: مستمر / متردد' : 'Yellow button: DC / AC'}" onclick="S.P.inst['${M}'].sel^=1;scheduleSave();renderInst();updateMeters()">${m.sel ? 'mV~' : 'mV⎓'}</button>` : '')
    + (m.model === 'F117' ? `<button disabled title="${ar ? 'كشف الجهد بلا تلامس غير مُحاكى' : 'Non-contact voltage detection is not simulated'}">VoltAlert ✖</button>` : '');
  const blown = Object.entries(m.fuseOK).filter(([k, v]) => !v).map(([k]) => k);
  const [brand, ...rest] = D.title.split(' ');
  return `<div class="meter ${D.body}" id="card${M}"><div class="mtitle"><span><b>${brand}</b> ${rest.join(' ')}</span><span>${M}</span></div>
    <div class="lcd"><span class="mmode" id="${M}mode"></span><span class="mval" id="${M}val">${m.dial === 'OFF' ? '' : '----'}</span><span class="munit" id="${M}unit"></span></div>
    <div class="mbtns"><button onclick="holdMeter('${M}')">HOLD</button>${extra}</div>${dial}
    <div class="jacks">${jacks}</div>
    <div class="row probes"><button class="pr" onclick="startProbe('${M}','red')"><span class="pdot"></span>${t('red')}${m.red ? ' ✓' : ''}</button><button class="pb" onclick="startProbe('${M}','black')"><span class="pdot"></span>${t('black')}${m.black ? ' ✓' : ''}</button><button onclick="mutate(P=>{P.inst['${M}'].red=null;P.inst['${M}'].black=null});renderInst()">${ic('x')}${t('detach')}</button>
    ${blown.length ? `<button onclick="mutate(P=>{P.inst['${M}'].fuseOK={A:true,mA:true}});renderInst()">${ar ? 'استبدال الفيوز' : 'Replace fuse'}</button>` : ''}</div></div>`;
}
function setDial(M, k) { mutate(P => { P.inst[M].dial = k; P.inst[M].sel = 0; P.inst[M].hold = null; }); renderInst(); }
function setJack(M, k) { mutate(P => { P.inst[M].jack = k; }); renderInst(); }
function utSelect(M) { const m = S.P.inst[M]; m.sel = (m.sel + 1) % (m.dial === 'OHM' ? 3 : 2); scheduleSave(); sendNet(); updateMeters(); }
function holdMeter(M) { const m = S.P.inst[M]; m.hold = m.hold ? null : ($(`#${M}val`).textContent + '|' + $(`#${M}unit`).textContent); updateMeters(); }
function meterReading(M) {
  const m = S.P.inst[M], D = METERS[m.model], d = S.last, R = D.ranges, cn = D.counts, ar = S.lang === 'ar';
  if (m.dial === 'OFF') return { v: '', u: '', mode: ar ? 'الجهاز مطفأ — أدر القرص إلى نوع القياس' : 'meter off — turn the dial' };
  if (m.dial === 'CAP' && (!m.red || !m.black)) return { v: '----', u: 'F', mode: ar ? 'وصّل المجسين' : 'connect probes' };
  const V = d && d.obs[M + '_V'], I = d && d.obs[M + '_I'], O = d && d.obs[M + '_O'];
  const isCur = ['AAC', 'ADC', 'UA', 'MA', 'AA'].includes(m.dial);
  const ut = m.model === 'UT139A', acSel = ut && m.sel === 1;
  if (m.dial === 'BAT' || m.dial === 'NCV') return { v: '---', u: '', mode: ar ? 'غير مُحاكى (لا بطاريات/مجال)' : 'not simulated' };
  if (m.dial !== 'CAP' && (!m.red || !m.black || !S.running || !d)) return { v: '0.000', u: '', mode: !m.red || !m.black ? (ar ? 'وصّل المجسين: زر «المجس الأحمر» ثم اضغط ثقبًا على البورد، وكذلك الأسود' : 'connect probes: press “Red probe”, tap a socket, then the black one') : (ar ? 'اضغط «تشغيل» لبدء القياس' : 'press Run to measure') };
  if (isCur) {
    const need = ut ? (m.dial === 'AA' ? 'A' : 'mA') : 'A';
    if (m.jack !== need) return { v: '0.000', u: 'A', mode: ar ? `ضع المجس الأحمر في منفذ ${need}` : `put red lead in ${need} jack` };
    if (!I) return m.fuseOK && m.fuseOK[m.jack] === false ? { v: 'OL', u: '', mode: ar ? 'الفيوز منصهر' : 'fuse blown' } : { v: '----', u: 'A', mode: ar ? 'بانتظار أول قراءة' : 'waiting for a sample' };
    const ac = m.dial === 'AAC' || acSel, x = ac ? (ut ? I.acrms : I.rms) : I.mean;
    if (!ut && m.dial === 'AAC' && m.sel) return { ...fmtHz(I.freq), mode: 'Hz' };
    const rg = ut ? (m.dial === 'UA' ? R.UA : m.dial === 'MA' ? R.MA : R.A) : R.A, f = fmtCounts(x, rg, cn, 'A', D.res.A, ut && m.dial === 'UA' ? () => 'µ' : null);
    return { v: f.t, u: f.u, mode: (ac ? 'AC' : 'DC') + (!ut && Math.abs(x) > 10 && f.t !== 'OL' ? (ar ? ' — فوق 10A: 30 ثانية كحد أقصى، دقة غير محددة' : ' — above 10 A: 30 s max, unspecified') : '') };
  }
  if (m.jack !== 'V') return { v: '0.000', u: '', mode: ar ? 'المجس الأحمر في منفذ التيار!' : 'red lead in current jack!' };
  if (m.dial === 'CAP') { if (m._cap == null) return { v: '----', u: 'F', mode: '⊣⊢' }; if (!isFinite(m._cap) || m._cap > 9999e-6) return { v: 'OL', u: 'F', mode: '⊣⊢' }; const f = fmtCounts(m._cap, [1e-6, 10e-6, 100e-6, 9999e-6], 1000, 'F', null, fs => fs <= 1e-6 ? 'n' : null); return { v: f.t, u: f.u, mode: '⊣⊢' }; }
  if (!V) return { v: '----', u: '' };
  if (m.dial === 'OHM' || m.dial === 'CONT' || m.dial === 'DIODE') {
    const diode = m.dial === 'DIODE' || (ut && m.sel === 2), cont = m.dial === 'CONT' || (ut && m.sel === 1);
    if (diode) { const v = V.mean; return v > D.diodeOL ? { v: 'OL', u: 'V', mode: '→|' } : { v: v.toFixed(3), u: 'V', mode: '→|' }; }
    if (!O) return { v: '----', u: 'Ω', mode: ar ? 'بانتظار أول قراءة' : 'waiting for a sample' };
    const Iq = O.mean, r = Iq > 1e-12 ? V.mean / Iq : Infinity;
    if (cont) { const f = fmtCounts(r, R.CONT, cn, 'Ω'); return { v: f.t, u: f.u, mode: '•)))', beep: r < D.contOn }; }
    const f = fmtCounts(r < 0 ? NaN : r, R.OHM, cn, 'Ω', D.res.OHM); return { v: f.t, u: f.u, mode: 'Ω', raw: r };
  }
  const band = D.acBand && V.freq && (V.freq < D.acBand[0] || V.freq > D.acBand[1]) ? (ar ? ' (خارج نطاق التردد المحدد)' : ' (outside specified band)') : '';
  if (m.dial === 'LOZ') { const dc = Math.abs(V.mean) >= V.acrms; const f = fmtCounts(dc ? V.mean : V.rms, R.V, cn, 'V', D.res.V); return { v: f.t, u: f.u, mode: 'LoZ ' + (dc ? 'DC' : 'AC' + band) }; }
  if (m.dial === 'VAC' || ((m.dial === 'MV') && acSel)) {
    if (!ut && m.sel) return { ...fmtHz(V.freq), mode: 'Hz' };
    const f = fmtCounts(V.acrms, m.dial === 'MV' ? R.MV : R.V, cn, 'V', D.res.V);
    return { v: f.t, u: f.u, mode: 'AC' + band };
  }
  if (m.dial === 'MVDC' && m.sel) { const f = fmtCounts(V.rms, R.MV, cn, 'V'); return { v: f.t, u: f.u, mode: 'AC mV' + band }; }   // Fluke: AC mV is true-rms, dc-coupled
  const f = fmtCounts(V.mean, m.dial === 'MVDC' || m.dial === 'MV' ? R.MV : R.V, cn, 'V', D.res.V);
  return { v: f.t, u: f.u, mode: 'DC' };
}
function fmtHz(f) { if (!f) return { v: '0.00', u: 'Hz' }; return f < 100 ? { v: f.toFixed(2), u: 'Hz' } : f < 1000 ? { v: f.toFixed(1), u: 'Hz' } : { v: (f / 1000).toFixed(f < 1e4 ? 3 : 2), u: 'kHz' }; }   // Fluke 117: 99.99 Hz / 999.9 Hz / 9.999 kHz / 99.99 kHz
function updateMeters() {
  for (const M of ['M1', 'M2', 'M3']) {
    const m = S.P.inst[M], el = $(`#${M}val`); if (!el) continue;
    let r = realReading(M, meterReading(M));
    if (m.hold) { const [v, u] = m.hold.split('|'); r = { v, u, mode: 'HOLD' }; }
    el.textContent = r.v; $(`#${M}unit`).textContent = r.u || ''; $(`#${M}mode`).textContent = (r.mode || '') + (r.beep ? ' ♪ BEEP' : '');
  }
}
function renderInst() {
  const el = $('#instBody'); if (!el) return;
  el.innerHTML = realSwitch() + sfgCard() + ['M1', 'M2', 'M3'].map(meterCard).join('') + scopeCard() + (S.P.inst.X || []).map(instrCard).join('') + `<button class="addx" onclick="addInstrumentDlg()">${ic('plus')}${S.lang === 'ar' ? 'إضافة جهاز قياس آخر' : 'Add another instrument'}</button>`;
  updateMeters(); scSync(); drawScope(true); updateInstruments();
}

// The hosting frame blocks file downloads, so data is offered as copyable text and images to long-press/save.
function copyBox(title, text) {
  modal(title, `<textarea id="cpT" rows="12" style="width:100%;direction:ltr" readonly></textarea><div class="row"><button onclick="copyText()">${ic('copy')}${S.lang === 'ar' ? 'نسخ' : 'Copy'}</button><span id="cpOk"></span></div>`);
  $('#cpT').value = text;
}
function copyText() { const v = $('#cpT').value; navigator.clipboard.writeText(v).then(() => { $('#cpOk').textContent = '✓'; }, () => { $('#cpT').select(); $('#cpOk').textContent = S.lang === 'ar' ? 'حدّد النص وانسخه يدويًا' : 'Select and copy manually'; }); }
// ---------- projects ----------
function switchBoard(b) {
  if (b === S.board) return; saveNow();
  if (S.running) setRun(false);
  S.board = b; S.names[b] = S.names[b] || store.get(`${b}:list`, ['Project 1'])[0] || 'Project 1';
  S.P = loadProject(b, S.names[b]); S.undo = []; S.redo = []; S.sel = null; S.mode = { k: 'select' }; S.last = null; S.warnings = []; SCR.frame = null; scCloseFull();
  renderBoard(); renderAll(); sendNet(); store.set('settings', { lang: S.lang, board: S.board, names: S.names });
}
function newProject() {
  modal(t('newP'), `<label>${t('projName')}<input id="npName" value="Project ${store.get(`${S.board}:list`, []).length + 1}" maxlength="40"></label><button class="on" onclick="createProject($('#npName').value)">${ic('plus')}${t('newP')}</button>`);
}
function createProject(n) {
  n = (n || '').replace(/[<>"'`&\\]/g, '').trim().slice(0, 40); if (!n) return; closeModal(); saveNow(); S.names[S.board] = n.trim(); S.P = emptyProject(S.board); S.undo = []; S.redo = []; S.sel = null; saveNow(); renderDyn(); renderAll(); sendNet();
}
function openProject() {
  const list = store.get(`${S.board}:list`, []);
  modal(t('openP') + ' — ' + BOARDS[S.board].short, list.map((n, i) => `<div class="lrow"><button class="lst" onclick="openNamed(store.get('${S.board}:list', [])[${i}])">${esc(n)}${n === S.names[S.board] ? ' ●' : ''}</button>${n === S.names[S.board] ? '' : `<button class="ghost delb" title="${S.lang === 'ar' ? 'حذف المشروع' : 'Delete project'}" onclick="deleteProject(${i})">✕</button>`}</div>`).join('') || '—');
}
function deleteProject(i) {                 // the open project cannot be deleted; others are removed with their saved versions
  const list = store.get(`${S.board}:list`, []), n = list[i]; if (n == null || n === S.names[S.board]) return;
  store.set(`${S.board}:list`, list.filter((_, k) => k !== i)); dropProject(S.board, n); try { localStorage.removeItem(`vlab:${S.board}:p:${n}`); localStorage.removeItem(`vlab:${S.board}:h:${n}`); } catch (e) {}
  toast(S.lang === 'ar' ? `حُذف المشروع «${n}»` : `Deleted project “${n}”`); openProject();
}
function openNamed(n) { saveNow(); S.names[S.board] = n; S.P = loadProject(S.board, n); S.undo = []; S.redo = []; S.sel = null; closeModal(); renderDyn(); renderAll(); sendNet(); }
// Two board-emptying actions, both for the current board only, both undoable and saved as a version first.
//   clear: removes parts, wires, connections and probe leads; instrument, power and bench settings stay as they are.
//   reset: everything back to the defaults of a new project, settings included.
function boardActionDlg(kind) {
  const ar = S.lang === 'ar', P = S.P, nm = BOARDS[S.board].short, clear = kind === 'clear';
  const probes = Object.values(P.inst).filter(m => m.ch ? m.ch.some(c => c.tip || c.clip) : (m.red || m.black)).length;
  const q = clear ? (ar ? 'هل أنت متأكد من رغبتك في تفريغ البورد بالكامل؟ سيتم حذف جميع العناصر والأسلاك والتوصيلات الموجودة على مساحة العمل الحالية.' : 'Are you sure you want to clear the entire board? All parts, wires and connections in the current workspace will be removed.')
    : (ar ? 'هل أنت متأكد من رغبتك في إعادة ضبط البورد؟ سيعود البورد ومصادره وأجهزته إلى وضع المشروع الجديد.' : 'Are you sure you want to reset the board? The board, its sources and instruments return to the state of a new project.');
  const what = ar ? [`${P.comps.length} عنصر و${P.wires.length} سلك`, `${probes} جهاز قياس موصول: تُفصل مجساته`, clear ? 'تبقى كما هي: إعدادات أجهزة القياس والأوسيلسكوب، ومصادر التغذية ومفتاح MAINS وأجهزة المنضدة' : 'تعود للوضع الافتراضي أيضًا: إعدادات أجهزة القياس والأوسيلسكوب، ومصادر التغذية (مطفأة) ومفتاح MAINS وأجهزة المنضدة']
    : [`${P.comps.length} parts and ${P.wires.length} wires`, `${probes} connected instruments: probes detached`, clear ? 'Kept as they are: meter and scope settings, power sources, MAINS switch and bench instruments' : 'Also back to default: meter and scope settings, power sources (off), MAINS switch and bench instruments'];
  const diff = ar ? 'الفرق: «تفريغ البورد بالكامل» يحذف ما على البورد ويُبقي الإعدادات، و«إعادة ضبط البورد» يحذفه ويعيد كل الإعدادات للوضع الافتراضي.' : 'Difference: “Clear Entire Board” removes what is on the board and keeps the settings; “Reset Board” also returns every setting to default.';
  const keep = ar ? `يخص ${nm} فقط: لا يمس البوردات الأخرى ولا المشاريع المحفوظة ولا مكتبة العناصر ولا التجارب. التراجع: خطوة واحدة (↶ أو Ctrl+Z) ما دمت على هذا البورد والصفحة مفتوحة؛ يُمسح سجل التراجع عند تبديل البورد أو فتح مشروع أو إغلاق الصفحة. وتُحفظ نسخة قبل التنفيذ يمكن استرجاعها دائمًا من «الإصدارات».`
    : `Affects ${nm} only: other boards, saved projects, the parts library and experiments are untouched. Undo: one step (↶ or Ctrl+Z) while you stay on this board with the page open; the undo history is cleared when you switch board, open a project or close the page. A version is saved first and can always be restored from Versions.`;
  modal(t(kind) + ' — ' + nm, `<p><b>${q}</b></p><ul>${what.map(x => `<li>${x}</li>`).join('')}</ul><p class="hint">${diff}<br>${keep}</p>
    <div class="row"><button onclick="closeModal()">${ar ? 'إلغاء' : 'Cancel'}</button><button style="background:#5a1d20;border-color:#8b2c30" onclick="closeModal();doBoardAction('${kind}')">${ic('trash')}${clear ? (ar ? 'تأكيد تفريغ البورد' : 'Confirm clearing the board') : (ar ? 'تأكيد إعادة الضبط' : 'Confirm reset')}</button></div>`);
}
function clearBoard() { boardActionDlg('clear'); }
function resetBoard() { boardActionDlg('reset'); }
function doBoardAction(kind) {
  if (S.running) setRun(false);
  saveNow(true);
  mutate(P => {
    if (kind === 'reset') { const e = emptyProject(S.board); Object.keys(P).forEach(k => delete P[k]); Object.assign(P, e); return; }
    P.comps = []; P.wires = [];
    Object.values(P.inst).forEach(m => { if (m.ch) m.ch.forEach(c => { c.tip = c.clip = null; }); else m.red = m.black = null; });
  });
  S.sel = null; S.last = null; S.warnings = []; renderAll(); renderInst();
  const nm = BOARDS[S.board].short; toast(S.lang === 'ar' ? `✓ ${kind === 'clear' ? 'تم تفريغ' : 'تمت إعادة ضبط'} ${nm}` : `✓ ${nm} ${kind === 'clear' ? 'cleared' : 'reset'}`);
}
function exportProject() { saveFile(`${S.board}_${S.names[S.board].replace(/[^\w\u0600-\u06FF -]/g, '')}.vlab.json`, JSON.stringify(S.P), `${t('exportP')} — ${S.board} / ${S.names[S.board]}`); }
function importProject(file) { if (file.size > 2e6) return toast(S.lang === 'ar' ? 'الملف أكبر من 2 MB: ليس ملف مشروع' : 'The file is over 2 MB: not a project file'); const r = new FileReader(); r.onload = () => importText(r.result); r.readAsText(file); }
function importText(txt) {
    try { const P = JSON.parse(txt); if (P.board !== S.board) { toast(S.lang === 'ar' ? `هذا الملف يخص ${BOARDS[P.board] ? BOARDS[P.board].short : '?'} — بدّل البورد أولًا` : `This file belongs to ${P.board} — switch board first`); return; }
      const C = sanitizeProject(P, S.board); if (!C) throw 0;
      const dropped = (P.comps.length - C.comps.length) + (P.wires.length - C.wires.length);
      mutate(x => Object.assign(x, C)); renderAll();
      if (dropped) toast(S.lang === 'ar' ? `استُورد المشروع، وأُهمل ${dropped} عنصر/سلك غير صالح (طرف خارج اللوحة أو بيانات تالفة)` : `Imported; ${dropped} invalid part(s)/wire(s) skipped (off-board pin or bad data)`);
    } catch (e) { toast('Invalid file'); }
}
function showHistory() {
  const h = store.get(`${S.board}:h:${S.names[S.board]}`, []);
  modal(t('hist'), h.slice().reverse().map((e, i) => `<button class="lst" onclick="restoreHist(${h.length - 1 - i})">${new Date(e.t).toLocaleString()} — ${e.d.comps.length} parts, ${e.d.wires.length} wires</button>`).join('') || '—');
}
function restoreHist(i) { const h = store.get(`${S.board}:h:${S.names[S.board]}`, []); if (!h[i]) return; mutate(P => Object.assign(P, JSON.parse(JSON.stringify(h[i].d)))); closeModal(); renderAll(); }

// ---------- modals: about / support / report ----------
function modal(title, html) { $('#modalT').textContent = title; $('#modalB').innerHTML = html; applyIcons($('#modal')); $('#modal').classList.add('show'); }
function closeModal() { $('#modal').classList.remove('show'); }
function about() {
  const ar = S.lang === 'ar', I = IDENT;
  const rows = ar ? [
    ['✔', 'محرك محاكاة MNA (نيوتن-رافسون + تكامل شبه منحرف) في Web Worker: 58 اختبارًا علميًا ناجحًا مقابل الحلول النظرية، و20 مقارنة مطابقة مع محاكي ngspice-42 المستقل (أكبر فرق 0.01%)، وتصدير Netlist SPICE للتحقق الخارجي'], ['✔', 'أربعة بوردات مستقلة (ثلاث لوحات تدريب + محطة التجارب الحرة)، تبدأ فارغة، مشروع مستقل لكل بورد، حفظ تلقائي وسجل إصدارات وتراجع/إعادة'],
    ['✔', 'ثمانية ألوان أسلاك، مكتبة عناصر (مقاومات، مكثفات، ملفات، دايودات، ترانزستورات، مفتاح، جسر توصيل)'], ['✔', 'ملتيميتران Fluke 117 وملتيميتر UNI-T UT139A مستقلة، وأوسيلسكوب TDS 2002B بلوحة أمامية كاملة: قوائم جانبية، 11 نوع قياس آلي، مؤشرات، MATH (جمع/طرح/FFT)، متوسط، استمرارية عرض، XY، التقاط مفرد'],
    ['✔', 'قياس السعة في Fluke 117 (حقن تيار متردد ثم حساب C)'], ['◐', 'المعايرة: الأجهزة محاكاة تعليمية لا معايرة مخبرية. المُمثَّل من مواصفات المصنع المنشورة: عدد العدّات (6000 لـ Fluke 117 و1999 لـ UT139A)، النطاقات، مقاومة الدخل، حد الاستمرارية، حد اختبار الدايود، فيوزات المنافذ، ونطاقات VOLTS/DIV وSEC/DIV للأوسيلسكوب. واقعية القياس اختيارية: خطأ ضمن دقة الصانع المنشورة (Fluke 117 وUT139A)، ورجفة الرقم الأخير، وللأوسيلسكوب ربح ±3% ودقة 8 بت وضجيج. غير المُمثَّل: الاستجابة الترددية للجهاز، عرض النطاق 60 MHz، ومعدل العينات 1 GS/s'],
    ['✔', 'المتدرب الآلي داخل البرنامج: يعرف أقسام البرنامج ويقرأ الدائرة الحالية وقياساتها عند موافقة المتدرب، مع وضع تعليمي خطوة بخطوة'], ['✔', 'التذاكر: تُحفظ في قاعدة بيانات البرنامج، ولا يرى المتدرب إلا تذاكره، ولوحة مشرف لتغيير الحالة والرد والتصدير مع سجل لعمليات الإدارة'],
    ['⏳', 'إرسال إشعار بريدي آلي إلى البريد الجامعي — يحتاج خادم SMTP (حاليًا تظهر التذاكر في لوحة المشرف، وزر البريد متاح عند تعذر قاعدة البيانات)'],
    ['✔', `مكتبة ${EXP_LIB.length} تجربة، منها تجارب المقرر 1–11، تُركّب نفسها على Board 4، ونتائج كل منها مطابقة للحساب النظري في الاختبارات الآلية`], ['✔', `مركز الشروحات الهندسية: استخدام الموقع، والبوردات، و${Object.keys(PARTS).length} عنصرًا، والتجارب؛ الفيديو يُضاف من المالكين (أصلي أو مرخّص)`],
    ['✔', 'المتدرب الآلي: أوامر مباشرة بأزرار وتأكيد قبل الحذف، ويقرأ نتائج فحص الدائرة والتجربة المحمّلة'], ['✔', 'اختبارات عملية بدرجة: قيم عناصر خاصة بكل محاولة، تصحيح الحساب والقراءة، ونتائج يراها المشرفون'], ['✔', 'تقرير التجربة ملف PDF مباشر، بالإضافة إلى HTML والطباعة'], ['◐', 'نظام الحسابات ولوحة المالكين وإدارة المحتوى: مكتملة ومختبرة؛ التشغيل على الإنترنت ينتظر نطاق المالكين واستضافتهم']] : [
    ['✔', 'MNA engine (Newton-Raphson + trapezoidal) in a Web Worker: 58 scientific tests passed against theory, 20 matched comparisons with the independent ngspice-42 simulator (max Δ 0.01%), SPICE netlist export for external verification'], ['✔', 'Four independent boards (three trainers + free prototyping station), empty at start, separate projects, autosave, version history, undo/redo'],
    ['✔', '8 wire colours; parts library (R, C, L, diodes, BJTs, switch, jumper)'], ['✔', 'Two Fluke 117, one UNI-T UT139A, TDS 2002B-style 2-channel scope with full front panel: soft menus, MEASURE (11 types), cursors, MATH ±/FFT, average, persistence, XY, single sequence'],
    ['✔', 'Fluke 117 capacitance (AC excitation, C computed from impedance)'], ['◐', 'Calibration: the instruments are educational simulations, not laboratory-calibrated. Modelled from published specifications: display counts (6000 Fluke 117, 1999 UT139A), ranges, input impedance, continuity threshold, diode-test limit, jack fuses, scope VOLTS/DIV and SEC/DIV ranges. Optional measurement realism: errors within the published accuracy (Fluke 117, UT139A), last-digit flicker, scope ±3 % gain, 8-bit resolution and noise. Not modelled: instrument frequency response, 60 MHz bandwidth, 1 GS/s sampling'],
    ['✔', 'Built-in AI engineering assistant: knows the program, reads the current circuit and readings with the trainee\'s consent, step-by-step teaching mode'], ['✔', 'Tickets stored in the program database; trainees see only their own; supervisor panel with status, replies, CSV export and an admin log'],
    ['⏳', 'Automatic e-mail notification to the college address — needs an SMTP server (tickets appear in the supervisor panel meanwhile)'],
    ['✔', `Library of ${EXP_LIB.length} experiments, including course experiments 1–11, that build themselves on Board 4; each matches theory in the automated tests`], ['✔', `Engineering tutorials centre: site usage, boards, ${Object.keys(PARTS).length} parts, experiments; videos added by the owners (original or licensed)`],
    ['✔', 'AI Engineering Assistant: direct commands as buttons, confirmation before deleting; reads circuit-doctor findings and the loaded experiment'], ['✔', 'Graded practical tests: own part values per attempt, calculation and reading graded, results visible to supervisors'], ['✔', 'Lab report as a direct PDF file, besides HTML and printing'], ['◐', 'Accounts, owners\' dashboard and content management: complete and tested; going live waits for the owners\' domain and hosting']];
  modal(t('about'), `<div class="logoSlot vel"><img src="__VEL__" alt="VEL 2026"></div><h3>${I[S.lang].app}</h3><p>${I[S.lang].org}<br>${I[S.lang].brand}</p>
    <p><b>${ar ? 'إعداد المهندسين' : 'Prepared by the engineers'}:</b> ${I.trainees.join(' — ')}</p><p><b>${ar ? 'البريد المعتمد' : 'Contact'}:</b> ${I.email}</p>
    <p class="owner"><b dir="ltr">${I.copyright}</b><br>${ar ? 'المالكان' : 'Owners'}: ${I.owners.join(' — ')} · ${ar ? 'الإصدار' : 'build'} <span dir="ltr">${esc(I.build)}</span><br><small>${ar ? 'مشروع مستقل؛ استخدام شعار المؤسسة لا يعني أنها تستضيف الموقع أو تملكه أو تعتمده رسميًا.' : 'Independent project; use of the TVTC logo does not imply that TVTC hosts, owns or officially endorses it.'}</small></p>
    <h4>${ar ? 'حالة التنفيذ' : 'Implementation status'}</h4><table class="st">${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>
    <p class="hint">${ar ? 'المصادر: دليل UNI-T UT139A/B/C (1999 عدّة، لا سعة ولا تردد في A)، مواصفات Fluke 117 (مقاومة دخل >10MΩ DC و~3kΩ LoZ، صفارة الاستمرارية <20Ω، اختبار الدايود OL فوق 2.0V).' : 'Sources: UNI-T UT139A/B/C manual (1999 counts; no capacitance/frequency on A), Fluke 117 specifications (>10 MΩ DC input, ~3 kΩ LoZ, continuity beep <20 Ω, diode test OL above 2.0 V).'}</p>`);
}
const TICKET_TYPES = { ar: ['مشكلة تقنية', 'مشكلة في البورد', 'مشكلة في المحاكاة', 'خطأ في نتائج القياس', 'مشكلة في جهاز القياس', 'مشكلة في العناصر الالكترونية', 'مشكلة في المتدرب الآلي', 'اقتراح تطوير', 'استفسار تعليمي', 'شكوى عامة'], en: ['Technical problem', 'Board problem', 'Simulation problem', 'Wrong measurement result', 'Instrument problem', 'Component problem', 'AI Engineering Assistant problem', 'Improvement suggestion', 'Educational question', 'General complaint'] };
function report() {
  const ar = S.lang === 'ar', I = IDENT, d = new Date();
  const comps = S.P.comps.map(c => `<tr><td>${c.id}</td><td>${L(PARTS[c.type])}</td><td dir="ltr">${valueLabel(c)}</td><td dir="ltr">${c.pins.join(', ')}</td></tr>`).join('');
  const meters = ['M1', 'M2', 'M3'].map(M => { const r = realReading(M, meterReading(M)); return `<tr><td>${M} ${METERS[S.P.inst[M].model].title}</td><td>${S.P.inst[M].dial}</td><td dir="ltr">${r.v} ${r.u || ''}</td></tr>`; }).join('');
  const sv = svg.cloneNode(true); sv.setAttribute('viewBox', `0 0 ${BOARDS[S.board].W} ${BOARDS[S.board].H}`); sv.removeAttribute('id');
  const cv = $('#scopeCv');
  $('#report').innerHTML = `<div class="rhead"><div class="logoSlot vel"><img src="__VEL__" alt="VEL 2026"></div><div><b>${I[S.lang].org}</b><br>${I[S.lang].brand}<br>${I[S.lang].app}</div></div>
    <h2 contenteditable="true">${ar ? 'اسم التجربة: ' : 'Experiment: '}…</h2><p>${ar ? 'المتدربون' : 'Trainees'}: ${I.trainees.join(' — ')}<br>${ar ? 'التاريخ' : 'Date'}: <span dir="ltr">${d.toLocaleString(ar ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB')}</span> · ${BOARDS[S.board].short} · ${esc(S.names[S.board])}</p>
    <h3>${ar ? 'صورة الدائرة' : 'Circuit'}</h3><div class="rsvg">${sv.outerHTML}</div>
    <h3>${ar ? 'العناصر' : 'Components'}</h3><table class="st"><tr><th>ID</th><th>${ar ? 'العنصر' : 'Part'}</th><th>${ar ? 'القيمة' : 'Value'}</th><th>${ar ? 'النقاط' : 'Sockets'}</th></tr>${comps}</table>
    <h3>${ar ? 'القياسات (من المحاكاة)' : 'Measurements (simulated)'}</h3><table class="st">${meters}</table>${cv ? `<img src="${cv.toDataURL()}" style="max-width:420px">` : ''}<div>${$('#scMeas') ? $('#scMeas').innerHTML : ''}</div>
    <h3>${ar ? 'التنبيهات' : 'Warnings'}</h3><ul>${(S.warnings || []).map(w => `<li>${w}</li>`).join('') || `<li>${t('none')}</li>`}</ul>
    <h3 contenteditable="true">${ar ? 'الاستنتاج' : 'Conclusion'}</h3><p contenteditable="true">…</p>
    <p class="rfoot" dir="ltr">${I.copyright}</p>
    <p class="noprint hint">${S.lang === 'ar' ? 'عدّل العنوان والاستنتاج مباشرة في الصفحة، ثم نزّله PDF أو HTML أو اطبعه.' : 'Edit the title and conclusion directly on the page, then download it as PDF or HTML, or print it.'}</p><div class="noprint row"><button class="on" onclick="reportPDF()">${ic('down')}${S.lang === 'ar' ? 'تنزيل PDF' : 'Download PDF'}</button><button onclick="saveReport()">${ic('down')}${S.lang === 'ar' ? 'تنزيل التقرير (HTML جاهز للطباعة)' : 'Download report (print-ready HTML)'}</button><button onclick="try{window.print()}catch(e){}">${ic('print')}${t('print')}</button><button onclick="document.getElementById('report').classList.remove('show')">${t('close')}</button></div>`;
  $('#report').classList.add('show');
}

// ---------- drawers / layout ----------
function saveReport() {
  const r = $('#report').cloneNode(true); r.querySelectorAll('.noprint').forEach(e => e.remove());
  const html = `<!DOCTYPE html><html lang="${S.lang}" dir="${S.lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>Lab report</title><style>body{font-family:Tahoma,Arial,sans-serif;color:#111;margin:28px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:5px 7px;text-align:start}.rhead{display:flex;gap:16px;align-items:center;border-bottom:3px solid #1f3c6d;padding-bottom:10px}.logoSlot{width:190px;height:101px;display:flex;align-items:center;justify-content:center}.logoSlot img{max-width:100%;max-height:100%}svg{width:100%;height:auto}img{max-width:100%}</style></head><body>${r.innerHTML}<script>print()<\/script></body></html>`;
  saveFile(`report_${S.board}.html`, html, t('report'));
}
function toggleDrawer(id) { $(id).classList.toggle('open'); }
function closeDrawers() { if (innerWidth < 900) $$('.drawer').forEach(d => d.classList.remove('open')); }
function renderAll() { renderHeader(); renderLib(); renderInspector(); renderInst(); renderStatus(); }

function init() {
  const st = store.get('settings', {});
  S.lang = st.lang || 'ar'; S.board = BOARDS[st.board] ? st.board : 'B1'; S.names = { B1: 'Project 1', B2: 'Project 1', B3: 'Project 1', B4: 'Project 1', ...(st.names || {}) };
  S.P = loadProject(S.board, S.names[S.board]);
  svg = $('#board'); gStatic = $('#gStatic'); gDyn = $('#gDyn'); gHL = $('#gHL');
  svg.addEventListener('pointerdown', onPointerDown); svg.addEventListener('pointermove', onPointerMove);
  svg.addEventListener('pointerup', onPointerUp); svg.addEventListener('pointercancel', onPointerUp);
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = svgPt(e); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, p.x, p.y); }, { passive: false });
  svg.addEventListener('dragover', e => e.preventDefault());
  svg.addEventListener('drop', e => { e.preventDefault(); const k = e.dataTransfer.getData('text/part'); if (PARTS[k]) dropPart(k, e); });
  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === 'Delete' || e.key === 'Backspace') deleteSel();
    else if (e.key === 'r' || e.key === 'R') rotateSel();
    else if (e.key === 'Escape') { cancelMode(); closeModal(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') copySel();
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteClip(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); }
    else if (e.key === ' ') { e.preventDefault(); setRun(!S.running); }
  });
  window.addEventListener('beforeunload', e => { if (saveTimer) { saveNow(); } if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  $('#libQ').addEventListener('input', e => { libQ = e.target.value; renderLib(); });
  startWorker(); renderBoard(); renderAll(); sendNet(); initCaps();
  setInterval(() => { if ((S.P.inst.X || []).some(x => x.kind === 'lcr') || ['M1', 'M2'].some(M => S.P.inst[M].dial === 'CAP')) acMeasureTick(); }, 900);
  if (!store.get('seenIntro', false)) { modal(S.lang === 'ar' ? 'مرحبًا بك في المعمل' : 'Welcome', S.lang === 'ar' ? '<ol><li>اختر البورد من الأعلى (Board 1–5).</li><li>اضغط على عنصر من «المكتبة» ثم اضغط على الثقوب لكل طرف (أو اسحبه إلى البورد على الكمبيوتر).</li><li>من «الأسلاك» اختر لونًا ثم اضغط نقطة البداية والنهاية.</li><li>من «التغذية» شغّل MAINS واضبط المصادر.</li><li>صِل مجسات أجهزة القياس، ثم اضغط ▶ تشغيل.</li></ol><p>R تدوير · Delete حذف · Ctrl+Z تراجع · مسافة تشغيل/إيقاف.</p><p><button onclick="guide()">دليل الاستخدام الكامل</button></p>' : '<ol><li>Pick a board at the top.</li><li>Tap a library part, then tap a socket for each pin (or drag it on desktop).</li><li>In Wires pick a colour, then tap start and end.</li><li>In Power switch MAINS on and set the sources.</li><li>Attach instrument probes and press ▶ Run.</li></ol><p>R rotate · Delete · Ctrl+Z undo · Space run/stop.</p>'); store.set('seenIntro', true); }
}
// Exact values: tap the value beside any slider and type it ("2k", "1.5M", "470n", "50" for 50 %). The slider takes it,
// so a touch screen is not limited to where a finger lands. Works for every slider: it reads the slider's own scale
// (logarithmic when its handler uses 10^x) and the unit of the value shown beside it.
const siIn = t => {   // the first number in a text, with its SI prefix: "1.05 kHz" → 1050, "250m" → 0.25, Arabic digits too
  const m = /-?\d+(?:[.,]\d+)?(?:e[-+]?\d+)?\s*[pnuµmkKM]?/.exec(String(t).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660));
  return m ? parseSI(m[0].replace(/\s+/g, '')) : NaN;
};
function exactEdit(lab, r) {
  const log = /Math\.pow\(10/.test(r.getAttribute('oninput') || ''), txt = lab.textContent;
  const shown = siIn(txt.includes('=') ? txt.slice(txt.indexOf('=') + 1) : txt), raw = log ? 10 ** +r.value : +r.value;
  const k = isFinite(shown) && shown && raw ? 10 ** Math.round(Math.log10(Math.abs(shown / raw))) : 1;   // display units per slider unit (100 for %)
  const f = document.createElement('input');
  f.className = 'exact'; f.inputMode = 'decimal'; f.enterKeyHint = 'done'; f.value = isFinite(shown) ? +shown.toPrecision(6) : '';
  f.setAttribute('aria-label', S.lang === 'ar' ? 'القيمة بالضبط' : 'Exact value');
  let done = false;
  const close = ok => {
    if (done) return; done = true; f.remove();
    if (!ok) return;
    const v = siIn(f.value), x = v / k, sv = log ? Math.log10(x) : x, lo = +r.min, hi = +r.max;
    if (!isFinite(sv)) return toast(S.lang === 'ar' ? 'اكتب رقمًا، مثل 2k أو 1.5' : 'Type a number, e.g. 2k or 1.5');
    if (sv < lo - 1e-9 || sv > hi + 1e-9) { const a = (log ? 10 ** lo : lo) * k, b = (log ? 10 ** hi : hi) * k; return toast((S.lang === 'ar' ? 'خارج المدى: ' : 'Out of range: ') + `${+a.toPrecision(3)} … ${+b.toPrecision(3)}`); }
    r.step = 'any'; r.value = sv;
    r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true }));
  };
  f.addEventListener('keydown', e => { if (e.key === 'Enter') close(true); else if (e.key === 'Escape') close(false); });
  f.addEventListener('blur', () => close(true));
  lab.insertBefore(f, r); f.focus(); f.select();
}
document.addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  const lab = e.target.closest('label'), r = lab && lab.querySelector(':scope > input[type=range]');
  if (!r || lab.querySelector('.exact')) return;
  e.preventDefault(); exactEdit(lab, r);
});

window.addEventListener('DOMContentLoaded', init);
