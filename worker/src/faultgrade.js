// How a fault diagnosis is graded. One copy: the server grades with it (its own record of the fault and its own clock),
// and build.py puts the same text in the page for the lab used without a server.
export const FAULT_KINDS = ['open_part', 'reversed_diode', 'blown_fuse', 'open_wire'];
// truth and guess: { kind, target }; meas: { n: different readings taken after the start, on: one of them across the faulty element }
export function faultGrade(truth, guess, meas, seconds) {
  const target = guess.target === truth.target, kind = guess.kind === truth.kind;
  const id = target && kind ? 70 : target ? 40 : kind ? 20 : 0;
  let steps = Math.min(meas.n, 2) * 5 + (meas.on ? 5 : 0);
  if (!target && !kind) steps = Math.min(steps, 5);
  // speed counts only for a diagnosis that rests on a measurement
  const time = !target || !meas.n ? 0 : seconds <= 180 ? 15 : seconds <= 360 ? 11 : seconds <= 600 ? 7 : 3;
  return { score: id + steps + time, target, kind, id, steps, time, n: meas.n, on: meas.on, seconds };
}
