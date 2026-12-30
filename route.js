// The shortest way along the neck. See FINGERING.md for the rule.
//   node route.js                      checks every song riff, except the ones marked natural in src/trainer.js
//   node route.js "A7 A7 A10 A7 A5"    finds the shortest way for a new tab
const OPEN = { E: 28, A: 33, D: 38, G: 43 }, S = Object.keys(OPEN), SCALE = 863.6, TOP = 12; // 34 inch scale, highest fret used
const wire = f => SCALE * (1 - 2 ** (-f / 12));
const at = p => { const x = wire(p.f - .5), gap = 10 + 9 * x / SCALE; return [x, (S.indexOf(p.s) - 1.5) * gap]; }; // strings are 10 mm apart at the nut and 19 mm at the bridge
const far = (a, b) => { const p = at(a), q = at(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
const same = (a, b) => a.s === b.s && a.f === b.f;
// Price of the next note. The hand stays where it was while an open string rings, and an open string costs half a fret.
const step = (hand, last, p) => same(last, p) ? 0 : p.f === 0 ? (wire(hand.f) - wire(hand.f - 1)) / 2 : far(hand, p);
const tab = str => str.trim().split(/\s+/).map(q => { const s = q[0], f = parseInt(q.slice(1), 10); return { s, f, midi: OPEN[s] + f }; });
const text = notes => notes.map(p => p.s + p.f).join(' ');
function length(notes) { // whole trip in millimetres, with the way back to the start for the next round
  let hand = notes.find(p => p.f > 0), last = notes[0], sum = 0; if (!hand) return 0; const start = hand;
  if (last.f > 0) hand = last;
  for (const p of [...notes.slice(1), notes[0]]) { sum += step(hand, last, p); if (p.f) hand = p; last = p; }
  return notes[0].f ? sum : sum + far(hand, start);
}
function shortest(notes) { // the first note stays, every other note may move to another string at the same pitch
  const spots = n => S.map(s => ({ ...n, s, f: n.midi - OPEN[s] })).filter(p => p.f >= 0 && p.f <= TOP), first = notes[0]; let win = { notes, sum: length(notes), moved: 0 };
  const starts = first.f ? [first] : notes.flatMap(spots).filter((p, i, a) => p.f && a.findIndex(q => same(p, q)) === i);
  for (const start of starts) { // when the riff starts on an open string, the hand may wait at any of the notes
    let st = [{ hand: start, last: first, sum: 0, moved: 0, way: [first] }];
    for (const n of notes.slice(1)) { const next = new Map(); for (const q of st) for (const p of spots(n)) { const hand = p.f ? p : q.hand, sum = q.sum + step(q.hand, q.last, p), moved = q.moved + !same(p, n), k = hand.s + hand.f + p.s, o = next.get(k); if (!o || sum < o.sum - 1e-6 || (sum < o.sum + 1e-6 && moved < o.moved)) next.set(k, { hand, last: p, sum, moved, way: [...q.way, p] }); } st = [...next.values()]; }
    for (const q of st) { const sum = length(q.way); if (sum < win.sum - .01 || (sum < win.sum + .01 && q.moved < win.moved)) win = { notes: q.way, sum, moved: q.moved }; }
  }
  return win;
}
module.exports = { length, shortest, tab, text };
if (require.main === module) {
  if (process.argv[2]) { const n = tab(process.argv.slice(2).join(' ')), w = shortest(n); console.log(`${Math.round(length(n))} mm  ${text(n)}\n${Math.round(w.sum)} mm  ${text(w.notes)}`); }
  else { require('./src/engine.js'); require('./src/trainer.js'); let bad = 0;
    for (const r of BassTrainer.RIFFS.filter(r => !r.drill && !r.natural)) { const now = length(r.notes), w = shortest(r.notes), ok = w.sum > now - .01; bad += !ok; console.log(ok ? 'ok    ' : 'LONGER', r.name.padEnd(26), Math.round(now) + ' mm', ok ? '' : `-> ${Math.round(w.sum)} mm: ${text(w.notes)}`); }
    process.exit(bad ? 1 : 0); }
}
