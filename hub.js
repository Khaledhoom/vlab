// ===== The learning hub: notices, exams, courses, the media centre, engineering calculators, glossary and laws, sounds =====
// Exams, courses, notices and the shared media library come from the server (website mode); calculators, glossary,
// laws and sounds work everywhere, also from a local file without a network.
const HUB = { exam: null };
const hAr = () => S.lang === 'ar';
const hTx = (ar, en) => hAr() ? ar : en;
const hKey = k => `vlab_${k}_${CAP.uid || 'local'}`;           // per-user browser storage (read notices, favourites, history)
const hGet = (k, d) => { try { return JSON.parse(localStorage.getItem(hKey(k))) ?? d; } catch (e) { return d; } };
const hSet = (k, v) => { try { localStorage.setItem(hKey(k), JSON.stringify(v)); } catch (e) {} };
const hPost = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });
const hDate = t => t ? new Date(t).toLocaleString(hAr() ? 'ar-SA-u-nu-latn' : 'en-GB') : '';

// ---------- sounds: synthesised, short, and muted with one switch ----------
let SFXCTX = null;
function sfx(kind) {
  if (store.get('mute', false)) return;
  try {
    SFXCTX = SFXCTX || new (window.AudioContext || window.webkitAudioContext)();
    const c = SFXCTX, t0 = c.currentTime, o = c.createOscillator(), g = c.createGain();
    const P = { on: [660, 990, 0.12, 'sine'], off: [520, 330, 0.12, 'sine'], click: [1800, 1500, 0.03, 'square'], alert: [880, 880, 0.18, 'triangle'] }[kind] || [1000, 1000, 0.05, 'sine'];
    o.type = P[3]; o.frequency.setValueAtTime(P[0], t0); o.frequency.linearRampToValueAtTime(P[1], t0 + P[2]);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(kind === 'click' ? 0.05 : 0.08, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + P[2]);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + P[2] + 0.02);
  } catch (e) {}
}
function toggleMute() { store.set('mute', !store.get('mute', false)); renderHubBtn(); toast(store.get('mute', false) ? hTx('🔇 كُتمت الأصوات', '🔇 Sounds muted') : hTx('🔊 الأصوات مفعّلة', '🔊 Sounds on')); }

// ---------- the hub menu and the notification bell ----------
function unreadNotices() { const read = new Set(hGet('read', [])); return (CONTENT.notices || []).filter(n => !read.has(n.id)); }
function renderHubBtn() {
  const b = $('#bellN'); if (b) { const n = unreadNotices().length; b.textContent = n || ''; b.style.display = n ? '' : 'none'; }
  const m = $('#muteLbl'); if (m) m.textContent = store.get('mute', false) ? hTx('تشغيل الأصوات', 'Sounds on') : hTx('كتم الأصوات', 'Mute sounds');
}
// a new notice: the bell counts it, a two-tone chime sounds and the browser reads the title aloud (unless muted).
// Each notice is announced once per browser; the lab asks the server for new ones every 30 s while it is open.
function announceNotices() {
  const seen = new Set(hGet('seen', [])), fresh = unreadNotices().filter(n => !seen.has(n.id));
  if (!fresh.length) return [];
  hSet('seen', [...seen, ...fresh.map(n => n.id)].slice(-300));
  const n = fresh.sort((a, b) => b.at - a.at)[0], ar = hAr();
  toast((ar ? '🔔 إعلان جديد: ' : '🔔 New notice: ') + n.title);
  if (!store.get('mute', false)) {
    sfx('alert'); setTimeout(() => sfx('alert'), 260);
    try {
      const u = new SpeechSynthesisUtterance((ar ? 'إعلان جديد من إدارة المعمل: ' : 'New notice from the lab admins: ') + n.title);
      u.lang = ar ? 'ar-SA' : 'en-US'; u.rate = 0.95; const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.startsWith(ar ? 'ar' : 'en')); if (v) u.voice = v;
      setTimeout(() => speechSynthesis.speak(u), 600);
    } catch (e) {}
  }
  return fresh.map(n => n.id);
}
let NOTICE_POLL = null, NOTICE_EVERY = 30000;
function watchNotices() {                                 // website mode only: the server is the source of notices
  if (!CAP.api || NOTICE_POLL) return;
  NOTICE_POLL = setInterval(async () => { if (document.hidden) return; try { const r = await api('/api/content'); if (Array.isArray(r.notices)) { CONTENT.notices = r.notices; renderHubBtn(); announceNotices(); } } catch (e) {} }, NOTICE_EVERY);
}
function noticesPanel() {
  const list = CONTENT.notices || [], read = new Set(hGet('read', []));
  modal(hTx('مركز الإشعارات', 'Notifications'), list.length ? list.slice().sort((a, b) => b.at - a.at).map(n => `<div class="ntc ${read.has(n.id) ? '' : 'new'}"><b>${esc(n.title)}</b><p>${esc(n.text).replace(/\n/g, '<br>')}</p>
    <small>${hTx('أصدرها', 'Issued by')} ${esc(n.by || '')} · ${hDate(n.at)}</small></div>`).join('') : `<p class="hint">${hTx('لا توجد إشعارات.', 'No notifications.')}</p>`);
  hSet('read', [...new Set([...read, ...list.map(n => n.id)])]); renderHubBtn();
}

// ---------- exams ----------
async function examsPanel() {
  if (!CAP.api) return modal(hTx('الاختبارات', 'Exams'), `<p class="note">${hTx('الاختبارات متاحة على موقع المعمل بعد تسجيل الدخول.', 'Exams are available on the lab website after signing in.')}</p>`);
  let list; try { list = await api('/api/exams'); } catch (e) { return toast(e.message); }
  modal(hTx('الاختبارات', 'Exams'), list.length ? `<table class="st"><tr><th>${hTx('الاختبار', 'Exam')}</th><th>${hTx('الأسئلة', 'Questions')}</th><th>${hTx('المدة', 'Time')}</th><th>${hTx('المحاولات', 'Attempts')}</th><th>${hTx('نتائجك', 'Your results')}</th><th></th></tr>${list.map(e => `<tr>
    <td><b>${esc(e.title)}</b>${e.closes_at ? `<br><small>${hTx('يغلق', 'Closes')} ${hDate(e.closes_at)}</small>` : ''}</td><td>${e.questions}</td><td>${e.minutes} ${hTx('د', 'min')}</td><td>${e.used} / ${e.attempts}</td>
    <td>${e.results.map(r => r.score == null ? '✓' : `${r.score}% ${r.passed ? '✔' : '✗'}`).join('<br>') || '—'}</td>
    <td>${e.available && e.used < e.attempts ? `<button class="primary" onclick="examStart(${e.id})">${e.results.length < e.used ? hTx('متابعة', 'Resume') : hTx('ابدأ', 'Start')}</button>` : `<small>${e.available ? hTx('انتهت المحاولات', 'No attempts left') : hTx('غير متاح الآن', 'Not open now')}</small>`}</td></tr>`).join('')}</table>
    <p class="hint">${hTx('الدرجة النهائية 100، ونسبة النجاح يحددها المالكون. التصحيح آلي في الخادم.', 'Scored out of 100; the owners set the pass mark. Graded automatically on the server.')}</p>` : `<p class="hint">${hTx('لا توجد اختبارات متاحة الآن.', 'No exams are open now.')}</p>`);
}
async function examStart(id) {
  let r; try { r = await hPost('/api/exams/start', { id }); } catch (e) { return toast(e.message); }
  HUB.exam = r; const ar = hAr();
  modal(r.title, `<div id="exClock" class="chip2"></div><form id="exForm" onsubmit="event.preventDefault();examSubmit()">${r.questions.map((q, i) => `<fieldset class="exq"><legend>${i + 1}. <small>(${q.points} ${ar ? 'درجة' : 'pts'})</small></legend><p>${esc(q.q).replace(/\n/g, '<br>')}</p>${
    q.type === 'mc' ? q.options.map((o, k) => `<label class="exo"><input type="radio" name="q${i}" value="${k}"> ${esc(o)}</label>`).join('')
    : q.type === 'tf' ? `<label class="exo"><input type="radio" name="q${i}" value="1"> ${ar ? 'صح' : 'True'}</label><label class="exo"><input type="radio" name="q${i}" value="0"> ${ar ? 'خطأ' : 'False'}</label>`
    : q.type === 'num' ? `<input name="q${i}" dir="ltr" inputmode="decimal" placeholder="${ar ? 'القيمة' : 'value'}"> ${esc(q.unit || '')}`
    : q.type === 'text' ? `<textarea name="q${i}" rows="3"></textarea>`
    : `<p class="hint">${ar ? 'مهمة عملية: افتح التجربة في وضع الاختبار العملي، ركّبها وقِس وسلّمها، ثم عد وسلّم هذا الاختبار. تُحتسب أفضل درجة تسلّمها أثناء المحاولة.' : 'Lab task: open the experiment as a practical test, build, measure and submit it, then come back and submit this exam. Your best practical score during the attempt counts.'}</p>
      <button type="button" onclick="testStart('${esc(q.exp)}')">${ar ? 'افتح الاختبار العملي' : 'Open the practical test'}</button>`}</fieldset>`).join('')}
    <button class="primary" type="submit">${ar ? 'تسليم الاختبار' : 'Submit the exam'}</button></form>`);
  const tick = () => { const left = HUB.exam && HUB.exam.ends_at - Date.now(), el = $('#exClock'); if (!el || !HUB.exam) return clearInterval(HUB.timer);
    if (left <= 0) { clearInterval(HUB.timer); examSubmit(); return; }
    el.textContent = `${ar ? 'الوقت المتبقي' : 'Time left'}: ${Math.floor(left / 60e3)}:${String(Math.floor(left / 1e3) % 60).padStart(2, '0')}`; };
  clearInterval(HUB.timer); HUB.timer = setInterval(tick, 1000); tick();
}
async function examSubmit() {
  const E = HUB.exam, f = $('#exForm'); if (!E) return; clearInterval(HUB.timer);
  const answers = E.questions.map((q, i) => { const v = f ? (f.querySelector(`[name="q${i}"]:checked`) || f.querySelector(`[name="q${i}"]:not([type=radio])`) || {}).value : undefined;
    return q.type === 'mc' ? (v == null ? null : +v) : q.type === 'tf' ? (v == null ? null : v === '1') : v == null ? '' : v; });
  let r; try { r = await hPost('/api/exams/submit', { attempt: E.attempt, answers }); } catch (e) { return toast(e.message); }
  HUB.exam = null; sfx(r.passed === false ? 'alert' : 'on');
  modal(hTx('نتيجة الاختبار', 'Exam result'), r.score == null ? `<p>${hTx('سُلّم الاختبار. تُعلن النتيجة من الإدارة.', 'Submitted. The result will be announced by the admins.')}</p>`
    : `<p style="font-size:22px"><b>${r.score}%</b> — ${r.passed ? hTx('ناجح ✔', 'Passed ✔') : hTx('لم تبلغ درجة النجاح', 'Below the pass mark')} (${r.pass}%)</p>${r.late ? `<p class="note">${hTx('سُلّم بعد انتهاء الوقت فلم تُحتسب الإجابات.', 'Submitted after the time ran out; answers were not counted.')}</p>` : ''}`);
}

// ---------- courses ----------
function coursesPanel() {
  const cs = CONTENT.courses || [], ar = hAr(), expName = id => { const e = typeof expById === 'function' && expById(id), d = typeof d5Exp === 'function' && d5Exp(id); return e ? L(e.t) : d ? L(d.t) : id; };
  const open = id => (typeof d5Exp === 'function' && d5Exp(id)) ? `d5ExpPage('${id}')` : `expPage('${id}')`;
  modal(hTx('تجارب المقررات', 'Course experiments'), cs.length ? cs.map(c => `<section class="crs"><h3>${esc(c.name)} ${c.level ? `<span class="chip2">${esc(c.level)}</span>` : ''}</h3>${c.desc ? `<p>${esc(c.desc)}</p>` : ''}
    ${c.boards && c.boards.length ? `<p><b>${ar ? 'البوردات' : 'Boards'}:</b> ${c.boards.map(b => BOARDS[b] ? BOARDS[b].short || b : b).join('، ')}</p>` : ''}
    <p><b>${ar ? 'التجارب' : 'Experiments'}:</b></p><ul>${c.exps.map(id => `<li><a href="#" onclick="event.preventDefault();${open(id)}">${esc(expName(id))}</a></li>`).join('') || '<li>—</li>'}</ul>
    ${c.materials && c.materials.length ? `<p><b>${ar ? 'المواد التعليمية' : 'Materials'}:</b></p><ul>${c.materials.map(m => `<li><a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.title)}</a></li>`).join('')}</ul>` : ''}
    ${c.exams && c.exams.length ? `<p><button onclick="examsPanel()">${ar ? 'اختبارات المقرر' : 'Course exams'}</button></p>` : ''}</section>`).join('')
    : `<p class="hint">${ar ? 'لم يضف المالكون مقررات بعد. تُدار المقررات من لوحة المالكين.' : 'The owners have not added courses yet. Courses are managed from the owners’ dashboard.'}</p>`);
}

// ---------- the media centre: a floating, resizable player that stays over the lab ----------
const MEDIA = { local: new Map(), queue: [], qi: -1, yt: null };   // local files: blob address → name (this tab only, never uploaded)
function mediaParse(url) {                                // → { kind, src } for sources that allow embedding; else kind 'link'
  if (MEDIA.local.has(url)) return { kind: /^audio\//.test(MEDIA.local.get(url).type) ? 'audio' : 'file', src: url, local: true };
  let u; try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== 'https:') return null;
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  if (yt) { const tm = +(u.searchParams.get('t') || '').replace(/s$/, '') || 0; return { kind: 'yt', id: yt[1], src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&enablejsapi=1${tm ? '&start=' + tm : ''}` }; }
  const vm = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url); if (vm) return { kind: 'vimeo', src: `https://player.vimeo.com/video/${vm[1]}` };
  if (/\.(mp3|wav|m4a|aac|oga|opus|flac)(\?|$)/i.test(u.pathname)) return { kind: 'audio', src: url };
  if (/\.(mp4|webm|ogg|ogv|m4v|mov)(\?|$)/i.test(u.pathname)) return { kind: 'file', src: url };
  return { kind: 'link', src: url };
}
function mediaPanel() {
  const ar = hAr(), lib = CONTENT.media || [], fav = hGet('fav', []), hist = hGet('hist', []), rate = hGet('rate', 1), auto = hGet('autoNext', true);
  const row = (m, rm) => `<div class="mrow"><button onclick='mediaPlay(${JSON.stringify(m.url)}, ${JSON.stringify(m.title || '')})'>▶</button><span>${esc(m.title || m.url)}${m.cat ? ` <small class="chip2">${esc(m.cat)}</small>` : ''}</span>
    <button class="mini ${fav.some(f => f.url === m.url) ? 'fav' : ''}" title="${ar ? 'المفضلة' : 'Favourite'}" onclick='mediaFav(${JSON.stringify(m.url)}, ${JSON.stringify(m.title || '')})'>★</button>${rm ? `<button class="mini" title="${ar ? 'حذف' : 'Remove'}" onclick='mediaForget(${JSON.stringify(m.url)})'>✕</button>` : ''}</div>`;
  modal(hTx('مركز الوسائط المتعددة', 'Media centre'), `<p class="hint">${ar ? 'الصق رابط يوتيوب أو فيميو، أو رابط فيديو (MP4، WebM) أو صوت (MP3، WAV، M4A) مباشر، أو اختر ملفًا من جهازك. يعمل داخل المعمل في نافذة عائمة أو بجانب البورد، ولا يؤثر في المحاكاة (تعمل في خيط منفصل). الملف المحلي يُشغَّل من جهازك ولا يُرفع إلى الخادم. المقطع الذي يمنع صاحبُه تضمينه تظهر رسالة تخبرك بذلك مع زر لفتحه في موقعه.' : 'Paste a YouTube or Vimeo link, a direct video (MP4, WebM) or audio (MP3, WAV, M4A) link, or pick a file from your device. It plays inside the lab, floating or beside the board, without slowing the simulation (which runs in its own thread). A local file plays from your device and is never uploaded. A video whose owner blocks embedding shows a message and a button to open it on its site.'}</p>
    <div class="row"><input id="mUrl" dir="ltr" style="flex:1" placeholder="https://www.youtube.com/watch?v=…  ·  https://…/lesson.mp4"><button class="primary" onclick="mediaPlay($('#mUrl').value.trim(), '')">${ar ? 'تشغيل' : 'Play'}</button></div>
    <div class="row" style="margin-top:6px"><label class="row" style="gap:6px">${ar ? 'ملف من جهازك (فيديو أو صوت):' : 'A file on your device (video or audio):'} <input id="mFile" type="file" accept="video/*,audio/*" style="width:auto" onchange="mediaLocal(this.files[0])"></label></div>
    <fieldset><legend>${ar ? 'إعدادات التشغيل' : 'Playback settings'}</legend><div class="row"><label class="row" style="gap:6px">${ar ? 'السرعة' : 'Speed'} <select id="mRateDef" onchange="hSet('rate', +this.value); mediaRate(+this.value)">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(r => `<option value="${r}" ${r === rate ? 'selected' : ''}>${r}×</option>`).join('')}</select></label>
      <label class="inl"><input type="checkbox" id="mAuto" ${auto ? 'checked' : ''} onchange="hSet('autoNext', this.checked)"> ${ar ? 'شغّل التالي في القائمة تلقائيًا' : 'Play the next item automatically'}</label></div></fieldset>
    <h4>${ar ? 'مكتبة المعمل' : 'Lab library'} ${lib.length ? `<button class="mini" onclick="mediaQueue('lib')">▶ ${ar ? 'تشغيل القائمة' : 'Play all'}</button>` : ''}</h4>${lib.map(m => row(m)).join('') || `<p class="hint">${ar ? 'يضيف المالكون الروابط من لوحتهم.' : 'The owners add links from their dashboard.'}</p>`}
    <h4>${ar ? 'المفضلة' : 'Favourites'} ${fav.length ? `<button class="mini" onclick="mediaQueue('fav')">▶ ${ar ? 'تشغيل القائمة' : 'Play all'}</button>` : ''}</h4>${fav.map(m => row(m, false)).join('') || '<p class="hint">—</p>'}
    <h4>${ar ? 'آخر المقاطع' : 'Recently played'}</h4>${hist.slice(0, 15).map(m => row(m, true)).join('') || '<p class="hint">—</p>'}`);
}
function mediaFav(url, title) { const f = hGet('fav', []), i = f.findIndex(x => x.url === url); if (i >= 0) f.splice(i, 1); else f.unshift({ url, title }); hSet('fav', f.slice(0, 100)); mediaPanel(); }
function mediaForget(url) { hSet('hist', hGet('hist', []).filter(x => x.url !== url)); hSet('fav', hGet('fav', []).filter(x => x.url !== url)); mediaPanel(); }
function mediaLocal(file) {
  if (!file) return;
  if (!/^(video|audio)\//.test(file.type)) return toast(hTx('اختر ملف فيديو أو صوت.', 'Choose a video or audio file.'));
  const url = URL.createObjectURL(file); MEDIA.local.set(url, { name: file.name, type: file.type });
  mediaPlay(url, file.name);
}
function mediaQueue(which) {
  const list = which === 'fav' ? hGet('fav', []) : (CONTENT.media || []); if (!list.length) return;
  MEDIA.queue = list.map(m => ({ url: m.url, title: m.title || '' })); MEDIA.qi = 0; mediaPlay(MEDIA.queue[0].url, MEDIA.queue[0].title, true);
}
function mediaNext(step = 1) {
  const i = MEDIA.qi + step; if (i < 0 || i >= MEDIA.queue.length) return toast(hTx('نهاية القائمة', 'End of the list'));
  MEDIA.qi = i; mediaPlay(MEDIA.queue[i].url, MEDIA.queue[i].title, true);
}
function mediaEnded() { if (hGet('autoNext', true) && MEDIA.qi >= 0 && MEDIA.qi < MEDIA.queue.length - 1) mediaNext(1); }
function mediaPlay(url, title, fromQueue) {
  const m = mediaParse(url), ar = hAr();
  if (!m) return toast(ar ? 'رابط غير صالح: يجب أن يبدأ بـ https://' : 'Invalid link: it must start with https://');
  if (!fromQueue) { MEDIA.queue = []; MEDIA.qi = -1; }
  if (!m.local) hSet('hist', [{ url, title }, ...hGet('hist', []).filter(x => x.url !== url)].slice(0, 50));   // a local file's address dies with the tab: not kept
  if (m.kind === 'link') { window.open(url, '_blank', 'noopener,noreferrer'); return toast(ar ? 'هذا المصدر لا يدعم التشغيل داخل الموقع؛ فُتح في نافذة خارجية.' : 'This source cannot play inside the site; it opened in a new window.'); }
  closeModal();
  let w = $('#mPlayer');
  if (!w) {
    w = document.createElement('div'); w.id = 'mPlayer'; w.className = 'mfloat';
    w.innerHTML = `<div class="mbar"><b id="mTitle"></b><span class="sp"></span><button class="mini" title="${ar ? 'تصغير' : 'Minimise'}" onclick="mediaDock('min')">▁</button><button class="mini" title="${ar ? 'شاشة منقسمة بجانب البورد' : 'Split view beside the board'}" onclick="mediaDock('split')">◧</button>
      <button class="mini" title="${ar ? 'تثبيت في الزاوية' : 'Snap to corner'}" onclick="mediaDock('corner')">◲</button><button class="mini" title="${ar ? 'تكبير' : 'Maximise'}" onclick="mediaDock('max')">□</button><button class="mini" title="${ar ? 'إغلاق' : 'Close'}" onclick="mediaClose()">✕</button></div>
      <div class="mbody"></div><div class="mctl"></div>`;
    document.body.appendChild(w); mediaDrag(w);
  }
  w.querySelector('#mTitle').textContent = title || url;
  const key = 'pos:' + url, start = m.local ? 0 : hGet(key, 0), body = w.querySelector('.mbody');
  w.classList.toggle('maudio', m.kind === 'audio'); MEDIA.yt = null;
  body.innerHTML = m.kind === 'file' ? `<video controls autoplay preload="metadata" src="${esc(m.src)}"></video>`
    : m.kind === 'audio' ? `<div class="maud">♪ <span>${esc(title || url)}</span></div><audio controls autoplay preload="metadata" src="${esc(m.src)}"></audio>`
    : `<iframe src="${esc(m.src)}${m.kind === 'yt' ? '&origin=' + encodeURIComponent(location.origin) : ''}" title="${esc(title || 'video')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"></iframe>`;
  const q = MEDIA.qi >= 0 && MEDIA.queue.length > 1;
  w.querySelector('.mctl').innerHTML = `${q ? `<button class="mini" title="${ar ? 'السابق' : 'Previous'}" onclick="mediaNext(-1)">⏮</button>` : ''}<button class="mini" title="${ar ? 'رجوع 10 ثوانٍ' : 'Back 10 s'}" onclick="mediaSeek(-10)">−10</button><button class="mini" title="${ar ? 'تشغيل / إيقاف مؤقت' : 'Play / pause'}" onclick="mediaToggle()">⏯</button><button class="mini" title="${ar ? 'تقديم 10 ثوانٍ' : 'Forward 10 s'}" onclick="mediaSeek(10)">+10</button>${q ? `<button class="mini" title="${ar ? 'التالي' : 'Next'}" onclick="mediaNext(1)">⏭</button><small>${MEDIA.qi + 1}/${MEDIA.queue.length}</small>` : ''}
    <select id="mRate" title="${ar ? 'السرعة' : 'Speed'}" onchange="mediaRate(+this.value)">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(r => `<option value="${r}" ${r === hGet('rate', 1) ? 'selected' : ''}>${r}×</option>`).join('')}</select>${m.kind !== 'audio' ? `<button class="mini" title="${ar ? 'ملء الشاشة' : 'Full screen'}" onclick="mediaFull()">⛶</button>` : ''}${m.kind === 'yt' || m.kind === 'vimeo' ? `<button class="mini" title="${ar ? 'فتح في موقعه' : 'Open on its site'}" onclick="window.open(${esc(JSON.stringify(url))}, '_blank', 'noopener,noreferrer')">↗</button>` : ''}`;
  const v = body.querySelector('video, audio');
  if (v) {
    v.playbackRate = hGet('rate', 1);
    v.addEventListener('loadedmetadata', () => { if (start && start < v.duration - 5) v.currentTime = start; });
    if (!m.local) v.addEventListener('timeupdate', () => { if (Math.round(v.currentTime) % 5 === 0) hSet(key, v.currentTime); });
    v.addEventListener('ended', () => { hSet(key, 0); mediaEnded(); });
    v.addEventListener('error', () => mediaFail(url, ar ? 'تعذّر تشغيل هذا الملف: الرابط لا يعمل أو صيغة غير مدعومة في هذا المتصفح.' : 'This file cannot play: the link is broken or the format is not supported by this browser.'));
  }
  if (m.kind === 'yt') {                                  // the official embed's own message channel: errors, end, speed, seeking
    const f = body.querySelector('iframe'); MEDIA.yt = { win: null, t: 0, id: m.id, url };
    f.addEventListener('load', () => { MEDIA.yt && (MEDIA.yt.win = f.contentWindow); ytCmd('listening'); setTimeout(() => ytCmd('setPlaybackRate', [hGet('rate', 1)]), 800); });
  }
  mediaDock(store.get('mDock', 'corner'));
}
function ytCmd(func, args = []) {
  const y = MEDIA.yt; if (!y || !y.win) return;
  y.win.postMessage(JSON.stringify(func === 'listening' ? { event: 'listening', id: 'vel' } : { event: 'command', func, args }), 'https://www.youtube-nocookie.com');
}
window.addEventListener('message', e => {                // only messages from the embedded YouTube player are read
  const y = MEDIA.yt; if (!y || e.origin !== 'https://www.youtube-nocookie.com' || !y.win || e.source !== y.win) return;
  let d; try { d = JSON.parse(e.data); } catch (x) { return; }
  if (d.event === 'infoDelivery' && d.info) { if (typeof d.info.currentTime === 'number') y.t = d.info.currentTime; if (d.info.playerState === 0) mediaEnded(); }
  if (d.event === 'onStateChange' && d.info === 0) mediaEnded();
  if (d.event === 'onError') mediaFail(y.url, [101, 150].includes(+d.info) ? hTx('صاحب هذا المقطع منع تشغيله داخل المواقع الأخرى. يمكنك فتحه على YouTube.', 'The owner of this video does not allow it to play on other sites. You can open it on YouTube.') : hTx('المقطع غير متاح (حُذف أو خاص أو الرابط غير صحيح).', 'The video is not available (removed, private or a wrong link).'));
});
function mediaFail(url, msg) {
  const b = $('#mPlayer .mbody'); if (!b) return;
  b.innerHTML = `<div class="mfail"><p>${esc(msg)}</p>${/^https:/.test(url) ? `<button class="primary" onclick="window.open(${esc(JSON.stringify(url))}, '_blank', 'noopener,noreferrer')">${hTx('فتح في موقعه الأصلي', 'Open on its own site')} ↗</button>` : ''}</div>`;
}
function mediaEl() { return $('#mPlayer video, #mPlayer audio'); }
function mediaSeek(s) { const v = mediaEl(); if (v) v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.1, v.currentTime + s)); else if (MEDIA.yt) ytCmd('seekTo', [Math.max(0, MEDIA.yt.t + s), true]); }
function mediaToggle() { const v = mediaEl(); if (v) { v.paused ? v.play() : v.pause(); } else if (MEDIA.yt) { MEDIA.yt.paused = !MEDIA.yt.paused; ytCmd(MEDIA.yt.paused ? 'pauseVideo' : 'playVideo'); } }
function mediaRate(r) { const v = mediaEl(); if (v) v.playbackRate = r; else ytCmd('setPlaybackRate', [r]); const sel = $('#mRate'); if (sel) sel.value = String(r); }
function mediaFull() { const el = $('#mPlayer video, #mPlayer iframe'); if (el && el.requestFullscreen) el.requestFullscreen().catch(() => toast(hTx('ملء الشاشة غير متاح هنا', 'Full screen is not available here'))); }
function mediaDock(mode) {
  const w = $('#mPlayer'); if (!w) return;
  if (mode === 'min') { w.classList.toggle('mmin'); return; }
  if (mode === 'split' && innerWidth < 1000) { mode = 'corner'; toast(hTx('الشاشة المنقسمة للشاشات العريضة؛ النافذة العائمة بدلًا منها.', 'Split view needs a wide screen; floating window instead.')); }
  w.classList.remove('mmin', 'mmax', 'msplit'); document.body.classList.remove('msplitOn'); w.style.cssText = '';
  if (mode === 'max') w.classList.add('mmax');
  if (mode === 'split') { w.classList.add('msplit'); document.body.classList.add('msplitOn'); }
  if (mode !== 'max') store.set('mDock', mode);
  window.dispatchEvent(new Event('resize'));
}
function mediaClose() { const w = $('#mPlayer'); if (w) w.remove(); MEDIA.yt = null; MEDIA.queue = []; MEDIA.qi = -1; document.body.classList.remove('msplitOn'); window.dispatchEvent(new Event('resize')); }
function mediaDrag(w) {                                   // drag by the title bar; the window keeps inside the screen
  const bar = w.querySelector('.mbar'); let s = null;
  bar.addEventListener('pointerdown', e => { if (e.target.closest('button') || w.classList.contains('msplit') || w.classList.contains('mmax')) return; const r = w.getBoundingClientRect(); s = { x: e.clientX - r.left, y: e.clientY - r.top }; bar.setPointerCapture(e.pointerId); });
  bar.addEventListener('pointermove', e => { if (!s) return; w.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - s.x)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - s.y)) + 'px'; w.style.right = 'auto'; w.style.bottom = 'auto'; });
  bar.addEventListener('pointerup', () => { s = null; });
}

// ---------- engineering calculators ----------
const SI = v => fmtSI(v, '');
function calcPanel() {
  const ar = hAr(), f = (id, lab, ph = '') => `<label>${lab}<input id="${id}" dir="ltr" placeholder="${ph}" oninput="calcRun()"></label>`;
  const B = (k, title, body) => `<details class="calc" ${k === 'ohm' ? 'open' : ''}><summary>${title}</summary><div class="cgrid">${body}</div><div class="cout" id="o_${k}"></div></details>`;
  modal(hTx('الحاسبات الهندسية', 'Engineering calculators'), `<p class="hint">${ar ? 'اكتب القيم بالبادئات: 4.7k، 10m، 220u، 1M. النتائج حساب نظري مثالي.' : 'Use SI prefixes: 4.7k, 10m, 220u, 1M. Results are ideal theory.'}</p>
    ${B('ohm', ar ? 'قانون أوم والقدرة (اكتب أي قيمتين)' : 'Ohm’s law and power (any two)', f('cV', 'V (V)') + f('cI', 'I (A)') + f('cR', 'R (Ω)') + f('cP', 'P (W)'))}
    ${B('x', ar ? 'المفاعلة السعوية والحثية' : 'Capacitive and inductive reactance', f('xf', 'f (Hz)', '1k') + f('xC', 'C (F)', '100n') + f('xL', 'L (H)', '10m'))}
    ${B('ac', ar ? 'دائرة RLC توالي في التيار المتردد' : 'Series RLC (AC)', f('aR', 'R (Ω)') + f('aL', 'L (H)') + f('aC', 'C (F)') + f('af', 'f (Hz)') + f('aV', ar ? 'V فعّال (V)' : 'V rms (V)'))}
    ${B('tau', ar ? 'الثابت الزمني وتردد القطع' : 'Time constant and cutoff', f('tR', 'R (Ω)') + f('tC', 'C (F)') + f('tL', 'L (H)'))}
    ${B('ft', ar ? 'التردد والزمن الدوري' : 'Frequency and period', f('fF', 'f (Hz)') + f('fT', ar ? 'T (ث)' : 'T (s)'))}
    ${B('div', ar ? 'مجزئ الجهد' : 'Voltage divider', f('dV', 'Vin (V)') + f('d1', 'R1 (Ω)') + f('d2', 'R2 (Ω)'))}
    ${B('led', ar ? 'مقاومة LED' : 'LED series resistor', f('lV', ar ? 'جهد المصدر (V)' : 'Supply (V)') + f('lF', 'Vf (V)', '2') + f('lI', 'I (A)', '10m'))}
    ${B('code', ar ? 'ألوان المقاومة' : 'Resistor colour code', `<label>${ar ? 'القيمة (Ω)' : 'Value (Ω)'}<input id="rv" dir="ltr" placeholder="4.7k" oninput="calcRun()"></label>`)}`);
}
function calcRun() {
  const v = id => { const e = document.getElementById(id); if (!e || !e.value.trim()) return NaN; const x = parseSI(e.value.trim()); return Number.isFinite(x) ? x : NaN; };
  const out = (k, html) => { const e = $('#o_' + k); if (e) e.innerHTML = html; }, ok = x => Number.isFinite(x), ar = hAr();
  { let V = v('cV'), I = v('cI'), R = v('cR'), P = v('cP');
    if (ok(V) && ok(I)) { R = V / I; P = V * I; } else if (ok(V) && ok(R)) { I = V / R; P = V * V / R; } else if (ok(I) && ok(R)) { V = I * R; P = I * I * R; }
    else if (ok(P) && ok(V)) { I = P / V; R = V * V / P; } else if (ok(P) && ok(I)) { V = P / I; R = P / (I * I); } else if (ok(P) && ok(R)) { V = Math.sqrt(P * R); I = Math.sqrt(P / R); }
    out('ohm', [V, I, R, P].every(ok) ? `V = ${SI(V)}V · I = ${SI(I)}A · R = ${SI(R)}Ω · P = ${SI(P)}W` : ''); }
  { const fq = v('xf'), C = v('xC'), Lh = v('xL'); out('x', [ok(fq) && ok(C) ? `X<sub>C</sub> = 1/(2πfC) = ${SI(1 / (2 * Math.PI * fq * C))}Ω` : '', ok(fq) && ok(Lh) ? `X<sub>L</sub> = 2πfL = ${SI(2 * Math.PI * fq * Lh)}Ω` : '',
    ok(C) && ok(Lh) ? `f<sub>0</sub> = 1/(2π√LC) = ${SI(1 / (2 * Math.PI * Math.sqrt(Lh * C)))}Hz` : ''].filter(Boolean).join('<br>')); }
  { const R = v('aR'), Lh = v('aL'), C = v('aC'), fq = v('af'), V = v('aV');
    if (ok(R) && ok(fq) && (ok(Lh) || ok(C))) { const XL = ok(Lh) ? 2 * Math.PI * fq * Lh : 0, XC = ok(C) ? 1 / (2 * Math.PI * fq * C) : 0, Z = Math.hypot(R, XL - XC), ph = Math.atan2(XL - XC, R) * 180 / Math.PI;
      out('ac', `Z = ${SI(Z)}Ω · φ = ${ph.toFixed(1)}° (${ph > 0 ? (ar ? 'حثي' : 'inductive') : ph < 0 ? (ar ? 'سعوي' : 'capacitive') : (ar ? 'مقاومي' : 'resistive')})${ok(V) ? ` · I = ${SI(V / Z)}A · P = ${SI((V / Z) ** 2 * R)}W · PF = ${Math.cos(ph * Math.PI / 180).toFixed(3)}` : ''}`); } else out('ac', ''); }
  { const R = v('tR'), C = v('tC'), Lh = v('tL'); out('tau', [ok(R) && ok(C) ? `τ = RC = ${SI(R * C)}s · 5τ = ${SI(5 * R * C)}s · f<sub>c</sub> = 1/(2πRC) = ${SI(1 / (2 * Math.PI * R * C))}Hz` : '', ok(R) && ok(Lh) ? `τ = L/R = ${SI(Lh / R)}s · f<sub>c</sub> = R/(2πL) = ${SI(R / (2 * Math.PI * Lh))}Hz` : ''].filter(Boolean).join('<br>')); }
  { const fq = v('fF'), T = v('fT'); out('ft', ok(fq) ? `T = 1/f = ${SI(1 / fq)}s · ω = 2πf = ${SI(2 * Math.PI * fq)}rad/s` : ok(T) ? `f = 1/T = ${SI(1 / T)}Hz` : ''); }
  { const V = v('dV'), a = v('d1'), b = v('d2'); out('div', ok(V) && ok(a) && ok(b) ? `Vout = Vin·R2/(R1+R2) = ${SI(V * b / (a + b))}V · I = ${SI(V / (a + b))}A` : ''); }
  { const V = v('lV'), Vf = v('lF'), I = v('lI'); out('led', ok(V) && ok(Vf) && ok(I) && V > Vf ? `R = (V−Vf)/I = ${SI((V - Vf) / I)}Ω · P<sub>R</sub> = ${SI((V - Vf) * I)}W` : ''); }
  { const R = v('rv'), names = ar ? ['أسود', 'بني', 'أحمر', 'برتقالي', 'أصفر', 'أخضر', 'أزرق', 'بنفسجي', 'رمادي', 'أبيض'] : ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
    if (ok(R) && R >= 1) { const e = Math.floor(Math.log10(R)) - 1, d = Math.round(R / 10 ** e), d1 = Math.floor(d / 10) % 10, d2 = d % 10;
      out('code', `${names[d1]} · ${names[d2]} · ${e >= 0 && e <= 9 ? names[e] : e === -1 ? (ar ? 'ذهبي' : 'gold') : '?'} · ${ar ? 'ذهبي (±5%)' : 'gold (±5%)'}`); } else out('code', ''); }
}

// ---------- glossary and laws ----------
const GLOSS = [
  ['جهد كهربائي', 'Voltage', 'فرق الجهد بين نقطتين، ويقاس بالفولت V. يوصل الفولتميتر على التوازي.'], ['تيار كهربائي', 'Current', 'معدل سريان الشحنة، ويقاس بالأمبير A. يوصل الأميتر على التوالي.'],
  ['مقاومة', 'Resistance', 'ممانعة العنصر لمرور التيار، بالأوم Ω. R = V / I.'], ['قدرة', 'Power', 'معدل استهلاك الطاقة أو تحويلها، بالواط W. P = V × I.'],
  ['طاقة', 'Energy', 'القدرة مضروبة في الزمن، بالجول J أو الكيلوواط ساعة kWh.'], ['شحنة', 'Charge', 'كمية الكهرباء بالكولوم C. Q = I × t.'],
  ['موصلية', 'Conductance', 'مقلوب المقاومة، بالسيمنز S. G = 1 / R.'], ['دائرة مفتوحة', 'Open circuit', 'انقطاع في المسار فلا يمر تيار، ويظهر الجهد كاملًا على موضع القطع.'],
  ['دائرة قصر', 'Short circuit', 'مسار مقاومته شبه صفرية يسمح بتيار كبير خطِر.'], ['توالي', 'Series', 'عناصر يمر فيها التيار نفسه، والمقاومة الكلية مجموع المقاومات.'],
  ['توازي', 'Parallel', 'عناصر عليها الجهد نفسه، ومقلوب المقاومة الكلية مجموع المقلوبات.'], ['عقدة', 'Node', 'نقطة تلتقي فيها أطراف عنصرين أو أكثر.'],
  ['مكثف', 'Capacitor', 'يخزن الطاقة في مجال كهربائي، بالفاراد F. يمنع التيار المستمر ويمرر المتردد.'], ['ملف', 'Inductor', 'يخزن الطاقة في مجال مغناطيسي، بالهنري H. يقاوم تغير التيار.'],
  ['محول', 'Transformer', 'ينقل الطاقة المترددة بين ملفين بالحث المتبادل. V2/V1 = N2/N1.'], ['ثنائي (دايود)', 'Diode', 'يمرر التيار في اتجاه واحد؛ جهد توصيل السيليكون نحو 0.6–0.7 V.'],
  ['ثنائي زينر', 'Zener diode', 'يعمل في الانهيار العكسي ليثبت الجهد عند قيمة محددة.'], ['ثنائي باعث للضوء', 'LED', 'ثنائي يضيء عند الانحياز الأمامي، ويحتاج مقاومة تحد التيار.'],
  ['ترانزستور ثنائي القطبية', 'BJT', 'عنصر بثلاثة أطراف (قاعدة، مجمع، باعث) يتحكم فيه تيار القاعدة بتيار المجمع: IC = β·IB.'], ['ترانزستور تأثير المجال', 'FET / MOSFET', 'يتحكم فيه جهد البوابة بتيار المصرف، ومقاومة دخله عالية جدًا.'],
  ['ثايرستور', 'SCR', 'مقوم محكوم يبدأ التوصيل بنبضة على البوابة ويبقى موصلًا حتى ينخفض تياره عن تيار الإمساك.'], ['ترياك', 'TRIAC', 'ثايرستور ثنائي الاتجاه للتحكم في القدرة المترددة.'],
  ['تقويم', 'Rectification', 'تحويل التيار المتردد إلى مستمر نابض بالدايودات.'], ['تموج', 'Ripple', 'التغير المتبقي في الجهد المستمر بعد التقويم والترشيح.'],
  ['مرشح', 'Filter', 'دائرة تمرر نطاقًا من الترددات وتضعف غيره.'], ['تردد', 'Frequency', 'عدد الدورات في الثانية، بالهيرتز Hz. f = 1 / T.'],
  ['زمن دوري', 'Period', 'زمن دورة كاملة بالثانية. T = 1 / f.'], ['قيمة فعالة', 'RMS', 'الجهد المستمر الذي يعطي القدرة الحرارية نفسها؛ للجيبية Vrms = Vp / √2.'],
  ['قيمة قمة', 'Peak', 'أعلى قيمة لحظية للموجة.'], ['قيمة قمة لقمة', 'Peak-to-peak', 'الفرق بين القمة الموجبة والسالبة؛ للجيبية Vpp = 2Vp.'],
  ['زاوية الطور', 'Phase angle', 'الإزاحة الزمنية بين موجتين معبرًا عنها بالدرجات.'], ['ممانعة', 'Impedance', 'المعارضة الكلية للتيار المتردد Z، تجمع المقاومة والمفاعلة.'],
  ['مفاعلة', 'Reactance', 'معارضة المكثف أو الملف للتيار المتردد: XC = 1/(2πfC) وXL = 2πfL.'], ['رنين', 'Resonance', 'تساوي XL وXC عند f0 = 1/(2π√LC).'],
  ['معامل القدرة', 'Power factor', 'نسبة القدرة الفعالة إلى الظاهرية، cos φ.'], ['الثابت الزمني', 'Time constant', 'τ = RC أو L/R؛ يصل الشحن إلى 63% بعد τ ونحو 99% بعد 5τ.'],
  ['كسب', 'Gain', 'نسبة الخرج إلى الدخل في المكبر، وقد يعبر عنها بالديسيبل.'], ['ديسيبل', 'Decibel (dB)', 'مقياس لوغاريتمي: 20·log10(V2/V1).'],
  ['انحياز', 'Bias', 'الجهود والتيارات المستمرة التي تضع الترانزستور في نقطة التشغيل المطلوبة.'], ['نقطة التشغيل', 'Q-point', 'قيم IC وVCE الساكنة للترانزستور دون إشارة.'],
  ['تشبع', 'Saturation', 'منطقة يعمل فيها الترانزستور كمفتاح مغلق وVCE صغير.'], ['قطع', 'Cut-off', 'منطقة لا يمر فيها تيار مجمع؛ الترانزستور مفتاح مفتوح.'],
  ['أرضي', 'Ground', 'نقطة الإسناد ذات الجهد صفر في الدائرة.'], ['مصدر جهد', 'Voltage source', 'يحافظ على جهد ثابت بين طرفيه ضمن حد التيار.'],
  ['مصدر تيار', 'Current source', 'يحافظ على تيار ثابت مهما تغير الحمل ضمن حدوده.'], ['حد التيار', 'Current limit', 'أقصى تيار يسمح به المزود قبل خفض الجهد لحماية الدائرة.'],
  ['مولد إشارات', 'Function generator', 'يولد موجات جيبية ومربعة ومثلثة بتردد وسعة وإزاحة قابلة للضبط.'], ['راسم الإشارة', 'Oscilloscope', 'يعرض الجهد مع الزمن؛ أهم ضوابطه Volts/Div وTime/Div والقدح.'],
  ['قدح', 'Trigger', 'الشرط الذي يثبت به راسم الإشارة بداية الرسم لتستقر الموجة.'], ['ملتيميتر', 'Multimeter', 'جهاز يقيس الجهد والتيار والمقاومة وغيرها.'],
  ['بوابة منطقية', 'Logic gate', 'دائرة رقمية تنفذ دالة منطقية مثل AND وOR وNOT.'], ['جدول الحقيقة', 'Truth table', 'جدول يبين خرج الدائرة الرقمية لكل تراكيب الدخل.'],
  ['قلاب', 'Flip-flop', 'عنصر ذاكرة بت واحد يتغير مع حافة الساعة.'], ['عداد', 'Counter', 'دائرة تعد النبضات؛ العداد BCD يعد من 0 إلى 9.'],
  ['ناخب', 'Multiplexer', 'يختار أحد مداخل عدة ويوصله إلى خرج واحد حسب خطوط الاختيار.'], ['مفكك الترميز', 'Decoder', 'يحول رمزًا ثنائيًا إلى تفعيل خرج واحد من عدة مخارج.'],
  ['مرمّز', 'Encoder', 'عكس مفكك الترميز: يحول تفعيل مدخل واحد إلى رمز ثنائي.'], ['ساعة', 'Clock', 'إشارة مربعة منتظمة تزامن الدوائر الرقمية.'],
  ['منطق عالي ومنخفض', 'High / Low', 'المستويان المنطقيان 1 و0؛ في TTL نحو 5 V و0 V.'], ['مقاومة دخل', 'Input resistance', 'المقاومة التي يراها المصدر عند دخل الجهاز؛ الفولتميتر الجيد مقاومته عالية جدًا.'],
  ['حمل', 'Load', 'العنصر الذي يستهلك القدرة من المصدر.'], ['ريليه', 'Relay', 'مفتاح يغلقه مغناطيس كهربائي بتيار صغير ليتحكم في دائرة أخرى.']
];
const LAWS = [
  ['قانون أوم', 'Ohm’s law', 'V = I × R', 'الجهد على المقاومة يساوي التيار فيها مضروبًا في قيمتها.'],
  ['القدرة الكهربائية', 'Electric power', 'P = V × I = I²R = V²/R', 'القدرة المستهلكة في عنصر.'],
  ['قانون كيرشوف للتيار', 'Kirchhoff’s current law', 'ΣI(داخل) = ΣI(خارج)', 'مجموع التيارات الداخلة إلى عقدة يساوي مجموع الخارجة منها.'],
  ['قانون كيرشوف للجهد', 'Kirchhoff’s voltage law', 'ΣV = 0', 'مجموع الجهود حول أي مسار مغلق يساوي صفرًا.'],
  ['المقاومات على التوالي', 'Series resistors', 'R = R1 + R2 + …', 'يمر فيها التيار نفسه.'], ['المقاومات على التوازي', 'Parallel resistors', '1/R = 1/R1 + 1/R2 + …', 'عليها الجهد نفسه.'],
  ['مجزئ الجهد', 'Voltage divider', 'Vout = Vin × R2 / (R1 + R2)', 'جهد المقاومة الثانية من جهد الدخل.'], ['مجزئ التيار', 'Current divider', 'I1 = I × R2 / (R1 + R2)', 'لفرعين على التوازي.'],
  ['المكثفات', 'Capacitors', 'Q = C·V · توازي: C = C1 + C2 · توالي: 1/C = 1/C1 + 1/C2', 'عكس قاعدة المقاومات.'], ['الملفات', 'Inductors', 'V = L·di/dt · توالي: L = L1 + L2', 'مثل المقاومات عند غياب الحث المتبادل.'],
  ['المفاعلة السعوية', 'Capacitive reactance', 'XC = 1 / (2πfC)', 'تقل بزيادة التردد.'], ['المفاعلة الحثية', 'Inductive reactance', 'XL = 2πfL', 'تزيد بزيادة التردد.'],
  ['ممانعة RLC توالي', 'Series RLC impedance', 'Z = √(R² + (XL − XC)²) · φ = tan⁻¹((XL − XC)/R)', ''], ['تردد الرنين', 'Resonant frequency', 'f0 = 1 / (2π√(LC))', 'عندها XL = XC.'],
  ['الثابت الزمني', 'Time constant', 'τ = RC · τ = L/R · vC(t) = V(1 − e^(−t/τ))', 'الشحن 63% عند τ.'], ['تردد القطع', 'Cutoff frequency', 'fc = 1 / (2πRC)', 'يهبط الخرج إلى 70.7% (−3 dB).'],
  ['القيم الجيبية', 'Sine values', 'Vrms = Vp/√2 · Vavg = 2Vp/π · Vpp = 2Vp', 'لنصف دورة في Vavg.'], ['التردد والزمن', 'Frequency and period', 'f = 1/T · ω = 2πf', ''],
  ['المحول المثالي', 'Ideal transformer', 'V2/V1 = N2/N1 = I1/I2', 'القدرة الداخلة تساوي الخارجة.'], ['الترانزستور', 'BJT', 'IC = β·IB · IE = IC + IB · VBE ≈ 0.7 V', 'في المنطقة الفعالة.'],
  ['كسب المكبر', 'Amplifier gain', 'Av = Vout/Vin · dB = 20·log10(Av)', ''], ['تموج التقويم', 'Rectifier ripple', 'Vr ≈ I / (f·C)', 'f تردد النبض: 2 × 50 Hz للموجة الكاملة.'],
  ['جبر بول', 'Boolean algebra', 'A·1 = A · A + 1 = 1 · A·A̅ = 0 · A + A̅ = 1', ''], ['نظرية دي مورغان', 'De Morgan', '(A·B)̅ = A̅ + B̅ · (A + B)̅ = A̅·B̅', ''],
  ['الطاقة', 'Energy', 'W = P × t · Wc = ½CV² · WL = ½LI²', '']
];
function glossPanel(tab = 'gloss') {
  const ar = hAr(), q = (HUB.gq || '').toLowerCase(), m = x => !q || x.join(' ').toLowerCase().includes(q);
  modal(hTx('القوانين والمصطلحات', 'Laws and glossary'), `<div class="row"><button class="${tab === 'gloss' ? 'primary' : ''}" onclick="glossPanel('gloss')">${ar ? 'قاموس المصطلحات' : 'Glossary'}</button><button class="${tab === 'laws' ? 'primary' : ''}" onclick="glossPanel('laws')">${ar ? 'مكتبة القوانين' : 'Laws'}</button>
    <input id="gq" placeholder="${ar ? 'بحث بالعربي أو English' : 'Search'}" value="${esc(HUB.gq || '')}" oninput="HUB.gq=this.value;glossPanel('${tab}');$('#gq').focus();$('#gq').setSelectionRange(99,99)" style="flex:1"></div>
    ${tab === 'gloss' ? `<table class="st"><tr><th>${ar ? 'المصطلح' : 'Term'}</th><th>English</th><th>${ar ? 'المعنى' : 'Meaning'}</th></tr>${GLOSS.filter(m).map(g => `<tr><td><b>${g[0]}</b></td><td dir="ltr">${g[1]}</td><td>${g[2]}</td></tr>`).join('')}</table>`
      : `<table class="st"><tr><th>${ar ? 'القانون' : 'Law'}</th><th>${ar ? 'الصيغة' : 'Formula'}</th><th>${ar ? 'ملاحظة' : 'Note'}</th></tr>${LAWS.filter(m).map(l => `<tr><td><b>${ar ? l[0] : l[1]}</b></td><td dir="ltr"><code>${l[2]}</code></td><td>${l[3]}</td></tr>`).join('')}</table>`}`);
}

// ---------- about the project and its owners ----------
function aboutProject() {
  const ar = hAr(), I = IDENT;
  modal(hTx('عن المشروع', 'About the project'), `<div class="row" style="gap:14px;align-items:center"><img src="__VEL__" alt="VEL 2026" style="width:110px;height:110px"><div class="logoSlot"><img src="__LOGO__" alt="TVTC"></div></div><h3>${I[S.lang].app}</h3>
    <p>${ar ? 'مختبر هندسي افتراضي للكهرباء والإلكترونيات والدوائر الرقمية: خمسة بوردات بعرضين مسطح وثلاثي الأبعاد مرتبطين بالدائرة نفسها، ومحرك محاكاة حقيقي (MNA) مقارن بـ ngspice، وأجهزة قياس ومصادر تغذية ومولد إشارات مرتبطة بالمحاكاة، وتجارب مقررات تُفحص آليًا، واختبارات وتقارير ومركز وسائط ولوحة إدارة للمالكين.' : 'A virtual laboratory for electrical, electronic and digital circuits: five boards in flat and 3D views tied to the same circuit, a real MNA simulator checked against ngspice, instruments, supplies and a function generator driven by the simulation, course experiments checked automatically, exams, reports, a media centre and an owners’ dashboard.'}</p>
    <p>${ar ? 'المحاكاة والحاسبات والمراجع تعمل دون إنترنت؛ الفيديو الخارجي يحتاج اتصالًا، والمتدرب الآلي يحتاج الخادم (أو نموذجًا محليًا عليه).' : 'The simulation, calculators and reference work offline; external video needs a connection, and the assistant needs the server (or a local model on it).'}</p>
    <p><b>${ar ? 'الإصدار' : 'Version'}:</b> <span dir="ltr">${esc(I.build)}</span></p>
    <h3>${hTx('عن المالكين', 'About the owners')}</h3><p>${ar ? 'المشروع ملك حصري للمالكين:' : 'The project belongs exclusively to its owners:'}</p><ul>${I.owners.map(o => `<li><b>${o}</b></li>`).join('')}</ul>
    <p class="owner" dir="ltr"><b>${I.copyright}</b></p><p class="hint">${ar ? 'جميع الحقوق محفوظة للمالكين. لا يمنح أي حساب آخر صفة المالك.' : 'All rights reserved to the owners. No other account can hold the owner role.'}</p>`);
}
