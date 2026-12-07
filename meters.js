// ===== Instrument definitions (from manufacturer manuals; see report for sources) =====
const METERS = {
  F117: {
    title: 'FLUKE 117 TRUE RMS MULTIMETER', body: 'yellow', counts: 6000,
    jacks: [{ k: 'A', l: 'A', note: '10A FUSED' }, { k: 'COM', l: 'COM' }, { k: 'V', l: 'VΩ→|' }],
    dial: [
      { k: 'OFF', l: 'OFF' }, { k: 'LOZ', l: 'AUTO-V LoZ' }, { k: 'VAC', l: 'V~ Hz' }, { k: 'VDC', l: 'V⎓' }, { k: 'MVDC', l: 'mV ⎓/~' },
      { k: 'OHM', l: 'Ω' }, { k: 'CONT', l: '•)))' }, { k: 'DIODE', l: '→|' }, { k: 'CAP', l: '⊣⊢' }, { k: 'AAC', l: 'A~ Hz' }, { k: 'ADC', l: 'A⎓' }],
    zin: { VDC: 10e6, MVDC: 10e6, VAC: 5e6, LOZ: 3e3 },
    ranges: { V: [6, 60, 600], MV: [0.6], A: [6, 20], OHM: [600, 6e3, 60e3, 600e3, 6e6, 40e6], CONT: [600] },
    // A: 6.000 A then 10.00 A; 10–20 A is shown (flashing, unspecified) for at most 30 s; above 20 A "OL". The 11 A fuse
    // carries that overload, so it blows here above 20 A (the 30-second limit is not timed).
    contOn: 20, diodeOL: 2.0, fuse: { A: 11 }, fuseTrip: { A: 20 }, hz: true,
    acBand: [45, 1000], res: { OHM: { 40e6: 0.01 }, A: { 20: 0.01 } }   // V~ specified 45 Hz–1 kHz; 40.00 MΩ and 10.00 A resolution
  },
  UT139A: {
    title: 'UNI-T UT139A  1999 Counts True RMS', body: 'red', counts: 2000,
    jacks: [{ k: 'A', l: '10A', note: 'FUSED' }, { k: 'mA', l: 'mAµA', note: 'FUSED' }, { k: 'COM', l: 'COM' }, { k: 'V', l: 'VΩ' }],
    dial: [
      { k: 'OFF', l: 'OFF' }, { k: 'VAC', l: 'V~' }, { k: 'VDC', l: 'V⎓' }, { k: 'MV', l: 'mV' }, { k: 'OHM', l: 'Ω •))) →|' },
      { k: 'BAT', l: '9V / 1.5V' }, { k: 'UA', l: 'µA' }, { k: 'MA', l: 'mA' }, { k: 'AA', l: 'A' }, { k: 'NCV', l: 'NCV' }],
    zin: { VDC: 10e6, MV: 10e6, VAC: 10e6 },
    ranges: { V: [2, 20, 200, 600], MV: [0.02, 0.2], UA: [200e-6, 2000e-6], MA: [0.02, 0.2], A: [2, 10], OHM: [200, 2e3, 20e3, 200e3, 2e6, 20e6], CONT: [200] },
    contOn: 10, diodeOL: 2.0, fuse: { mA: 0.2, A: 10 }, acBand: [45, 400], res: { V: { 600: 1 }, A: { 10: 0.01 } },   // 600 V range 1 V, 10 A range 10 mA; buzzer at ≤ 10 Ω, silent above 150 Ω (between: unspecified, silent here)
  }
};
// learning mode: a near-ideal ammeter, so readings match theory; realism: the mA/µA jack's shunt and fuse (≈1 Ω, typical)
function ammeterR(jack) { return jack !== 'A' && REAL.on ? 1 : 0.01; }
const OHM_VOC = 2.5, OHM_RS = 10e3, DIODE_RS = 1.9e3; // test source: below the documented 2.7 V open-circuit limit

const PREFIX = { n: 1e9, 'µ': 1e6, m: 1e3, '': 1, k: 1e-3, M: 1e-6 };
// res: { fullScale: display step } where the manual's resolution is coarser than counts imply; pre(fs): the range's own prefix where the meter shows one
function fmtCounts(x, ranges, counts, unit, res, pre) {
  if (!isFinite(x)) return { t: 'OL', u: unit };
  const a = Math.abs(x);
  for (const fs of ranges) {
    if (a >= fs) continue;
    const p = (pre && pre(fs)) ?? (fs >= 1e6 ? 'M' : fs >= 1e3 ? 'k' : fs < 1e-3 ? 'µ' : fs < 1 ? 'm' : ''), mul = PREFIX[p];
    const step = (res && res[fs]) || Math.pow(10, Math.floor(Math.log10(fs * mul / counts) + 1e-9));
    if (Math.round(a * mul / step) * step >= fs * mul) continue;   // a reading that rounds to full scale belongs to the next range
    return { t: (x * mul).toFixed(Math.max(0, -Math.round(Math.log10(step)))), u: p + unit };
  }
  return { t: 'OL', u: unit };
}
