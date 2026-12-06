// ===== Optional instrument realism: off by default, so readings stay exact for teaching. When on, every reading carries
// an error that stays inside the manufacturer's published accuracy, the way a real instrument does: a fixed calibration
// error per meter and function (same all session), plus the last digit flickering by one count; the scope gets its DC
// gain error, 8-bit vertical resolution and a little noise. Accuracy ±(% of reading + counts) from the manufacturers' data:
// Fluke 117 technical data; UNI-T UT139 series specifications; Tektronix TDS2000B (DC gain ±3 %, 8-bit vertical).
const REAL_SPEC = {
  F117: { VDC: [0.5, 2], MVDC: [0.5, 2], MVAC: [1, 3], LOZ: [2, 3], VAC: [1, 3], OHM: [0.9, 1], OHM600: [0.9, 2], OHM40M: [5, 2], DIODE: [0.9, 2], ADC: [1, 3], AAC: [1.5, 3], CAP: [1.9, 2] },
  UT139A: { VDC: [0.5, 2], MV: [0.5, 2], VAC: [1, 3], OHM: [1, 2], UA: [0.7, 2], MA: [0.7, 2], AA: [0.7, 2], ACA: [1, 3] }
};
const REAL = { on: !!store.get('realism', false), seed: Math.floor(Math.random() * 2 ** 31), flick: {} };

function realUnit(key) {                               // a fixed number in [−1, 1] for this session and key
  let h = REAL.seed ^ 0x9e3779b9;
  for (const ch of key) { h = Math.imul(h ^ ch.charCodeAt(0), 0x85ebca6b); h ^= h >>> 13; }
  h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
function realSpec(M, r) {                             // [% of reading, counts] for what meter M shows now, or null
  const m = S.P.inst[M], cur = ['UA', 'MA', 'AA'].includes(m.dial);
  const key = cur && /^AC/.test(r.mode || '') ? 'ACA' : m.dial === 'MVDC' && m.sel ? 'MVAC' : m.dial, sp = REAL_SPEC[m.model][key];
  if (!sp || (m.model === 'F117' && /Hz/.test(r.mode || ''))) return null;
  const V = S.last && S.last.obs[M + '_V'];               // Fluke: AC volts and AC mV 2 % + 3 from 500 Hz to 1 kHz, LoZ 4 % + 3
  if (m.model === 'F117' && key === 'OHM' && r.raw != null) return r.raw >= 6e6 ? REAL_SPEC.F117.OHM40M : r.raw < 600 ? REAL_SPEC.F117.OHM600 : sp;   // 600 Ω and 40 MΩ ranges
  if (m.model === 'F117' && V && V.freq > 500 && ['VAC', 'MVAC', 'LOZ'].includes(key) && /AC/.test(r.mode || '')) return key === 'LOZ' ? [4, 3] : [2, 3];
  return sp;
}
function realReading(M, r) {
  if (!REAL.on || !/^-?\d+(\.\d+)?$/.test(r.v)) return r;
  const m = S.P.inst[M], sp = realSpec(M, r);
  if (!sp) return r;
  const dec = (r.v.split('.')[1] || '').length, step = Math.pow(10, -dec), key = M + m.model + m.dial + (r.mode || '');
  const gain = realUnit(key + 'g') * 0.6 * sp[0] / 100, off = Math.trunc(realUnit(key + 'o') * (sp[1] - 1));
  const f = REAL.flick[M] && REAL.flick[M].key === key && Date.now() - REAL.flick[M].t < 500 ? REAL.flick[M]
    : (REAL.flick[M] = { key, t: Date.now(), n: Math.random() < 0.35 ? (Math.random() < 0.5 ? -1 : 1) : 0 });
  return { ...r, v: (parseFloat(r.v) * (1 + gain) + (off + f.n) * step).toFixed(dec) };
}
function realScope(x, k, c) {                         // one channel, in volts at the screen: gain error, 8 bits, noise
  if (!REAL.on || !x) return x;
  const g = 1 + realUnit('SC' + k) * 0.015, lsb = c.vdiv / 25, y = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const n = (Math.random() + Math.random() + Math.random() - 1.5) * 0.6 * lsb;   // ≈ 0.35 LSB rms
    y[i] = Math.round((x[i] * g + n) / lsb) * lsb;
  }
  return y;
}
function realToggle(on) {
  REAL.on = on; REAL.flick = {}; store.set('realism', on); renderInst(); sendNet();   // the ammeter's burden changes with it
  toast(S.lang === 'ar' ? (on ? 'واقعية القياس مفعّلة: القراءات تحمل خطأً ضمن مواصفات الصانع' : 'القراءات الآن دقيقة تمامًا (وضع التعلّم)')
    : (on ? 'Measurement realism on: readings carry an error within the manufacturer’s accuracy' : 'Readings are exact again (learning mode)'));
}
function realSwitch() {
  const ar = S.lang === 'ar';
  return `<label class="realsw" title="${ar ? 'Fluke 117 وUT139A حسب دقتهما المنشورة، والأوسيلسكوب ±3% و8 بت' : 'Fluke 117 and UT139A per their published accuracy; scope ±3 % and 8 bits'}"><input type="checkbox" ${REAL.on ? 'checked' : ''} onchange="realToggle(this.checked)"> ${ar ? 'واقعية القياس (خطأ الجهاز الحقيقي)' : 'Measurement realism (real-instrument error)'}</label>`;
}
