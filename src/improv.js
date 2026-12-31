// Improvisation: which notes belong to the key, where they are on the neck, which notes are near a note outside the key, and a grade from timing, volume and cleanness. The choice of notes is never graded. No screen and no microphone here, so that this can be tested in Node.
(root => {
const FRETS = 12, SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] }, FIVE = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };
const LEVELS = [{ id: 'five', name: '5 notes, one place', five: true, area: true }, { id: 'key', name: '7 notes, one place', area: true }, { id: 'neck', name: '7 notes, whole neck' }];
const mod = m => ((m % 12) + 12) % 12, SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// Everything about the chosen key. home: 0-11 (C is 0), kind: major or minor. low: how many half steps the bass is tuned down, so that the names are the notes that sound; a midi number always means a place on the neck
function key(home, kind, level = LEVELS[0], low = 0) {
  const rel = mod(home + (kind === 'minor' ? 3 : 0)), names = [5, 10, 3, 8, 1].includes(rel) ? FLAT : SHARP, seven = new Set(SCALE[kind].map(v => mod(home + v))), good = level.five ? new Set(FIVE[kind].map(v => mod(home + v))) : seven;
  const pc = m => mod(m - low), name = m => names[pc(m)];
  // One place on the neck: four frets with two of the five notes on every string. The open strings are used when they fit
  let from = 0, to = FRETS; if (level.area) { from = mod(rel - 3 + low - 4); if (from > FRETS - 3) from -= 5; to = from + 3; }
  const kindOf = m => pc(m) === home ? 'home' : good.has(pc(m)) ? 'good' : seven.has(pc(m)) ? 'also' : 'out'; // also: in the key, but not one of the five
  const next = m => { if (good.has(pc(m))) return []; const out = []; for (const d of [-1, 1]) for (let i = 1; i < 4; i++) if (good.has(pc(m + d * i))) { out.push(m + d * i); break; } return out; }; // the nearest shown notes below and above a note that is not shown
  return { home, kind, level, low, from, to, name, kindOf, next, title: `${names[home]} ${kind}`, notes: [...good].map(p => names[p]), inside: f => f >= from && f <= to };
}
const keyName = (home, kind) => key(home, kind).title.split(' ')[0];

// Is there really a pluck at time t? The backing has almost nothing below 300 Hz, so a new note must bring new sound there. A drum that lands on a ringing note, or the backing alone, does not
const LOW = Array.from({ length: 27 }, (_, i) => 40 + 10 * i);
function lows(x, sr) { const n = x.length; let all = 0; for (const v of x) all += v * v; const p = LOW.map(f => { const c = 2 * Math.cos(2 * Math.PI * f / sr); let u = 0, v = 0; for (let i = 0; i < n; i++) { const s = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)) + c * u - v; v = u; u = s; } return Math.sqrt(Math.max(0, u * u + v * v - c * u * v)) * 4 / n; }); return { p, top: Math.max(...p), all: Math.sqrt(2 * all / n) }; }
function pluck(slice, sr, t) { // slice(a, b): the recording from a to b seconds
  const W = .09, a = lows(slice(Math.max(0, t - .02 - W), Math.max(.01, t - .02)), sr), b = lows(slice(t + .025, t + .025 + W), sr); let rise = 0; b.p.forEach((v, i) => { rise = Math.max(rise, v - a.p[i]); }); const fresh = rise / (b.top + 1e-9), share = b.top / (b.all + 1e-9); return { fresh, share, ok: fresh > .1 && share > .15 };
}

const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 : 0; }, one = x => Math.round(x * 10) / 10;
// Ways to divide a beat. The one that fits the playing best is used, so straight eighths, sixteenths and a shuffle are all right
const GRIDS = [{ name: 'eighth notes', at: [0, .5] }, { name: 'a shuffle', at: [0, 1 / 3, 2 / 3] }, { name: 'sixteenth notes', at: [0, .25, .5, .75] }];
const FINE = .035, ZERO = .15; // seconds: this close is exactly on the beat, this far earns nothing
const credit = d => Math.max(0, Math.min(1, 1 - (Math.abs(d) - FINE) / (ZERO - FINE)));
function off(b, grid) { let d = 9; for (const a of [...grid.at, 1]) { const q = b - Math.floor(b) - a; if (Math.abs(q) < Math.abs(d)) d = q; } return d; } // distance to the nearest place in the grid, in beats


// A share of 0-1 for each note: 3 dB from the usual level is even, 12 dB is a completely different level (the same scale as in the riff trainer)
function volume(notes) { const v = notes.filter(n => n.midi !== null && n.db !== undefined); if (v.length < 4) return null; const mid = med(v.map(n => n.db)), off = v.map(n => n.db - mid); return { pct: one(100 * off.reduce((s, d) => s + Math.max(0, Math.min(1, 1 - (Math.abs(d) - 3) / 9)), 0) / v.length), off, loud: off.filter(d => d > 3).length, quiet: off.filter(d => d < -3).length }; }
// Cleanness: scrapes, thumps and unclear sounds count as one, another string ringing along as a half, because hearing it is less certain
function clean(notes, noises) { const pitched = notes.filter(n => n.midi !== null).length, unclear = notes.length - pitched, ring = notes.filter(n => n.ring).length; return pitched ? { pct: one(100 * Math.max(0, 1 - (noises + unclear + .5 * ring) / notes.length)), noises, unclear, ring } : null; }

// notes: [{ b (start in beats), midi, db, ring }]. noises: scrapes and thumps between the notes. most: the biggest steady delay (s) that is the device's and not the player's. Returns null when there is too little to grade
// The points start from the rhythm, and uneven volume and extra sounds take some of them away. So they cannot lift a take that was out of time
const LEAST = 8, COST = { volume: .4, clean: .3 };
function evaluate(notes, k, noises = 0, most = .2) {
  const v = notes; if (v.length < LEAST) return null; let best = null;
  for (const grid of GRIDS) {
    const step = 1 / grid.at.length, cap = Math.min(most / k, step / 2); let luck = 0, N = 200; for (let i = 0; i < N; i++) luck += credit(((i + .5) / N - .5) * step * k) / N; // what random plucks would earn: a finer grid is easier to hit by chance
    for (let i = -20; i <= 20; i++) { const shift = i / 20 * cap, sum = v.reduce((s, n) => s + credit(off(n.b - shift, grid) * k), 0) / v.length, score = (sum - luck) / (1 - luck) - .03 * GRIDS.indexOf(grid) - .02 * Math.abs(i / 20); if (!best || score > best.score) best = { score, shift, grid }; }
  }
  const mid = med(v.map(n => off(n.b - best.shift, best.grid))), shift = best.shift + mid, d = v.map(n => ({ n, d: off(n.b - shift, best.grid) * k }));
  const step = k / best.grid.at.length; let luck = 0; for (let i = 0; i < 200; i++) luck += credit(((i + .5) / 200 - .5) * step) / 200;
  const beat = one(100 * Math.max(0, Math.min(1, (d.reduce((s, q) => s + credit(q.d), 0) / d.length - luck) / (1 - luck))));
  // steadiness: does the playing lean earlier or later from one quarter of the playing to the next
  const first = v[0].b, span = Math.max(4, v.at(-1).b - first) + .01, parts = [0, 1, 2, 3].map(p => d.filter(q => Math.min(3, Math.max(0, Math.floor(4 * (q.n.b - first) / span))) === p)).filter(q => q.length > 2).map(q => med(q.map(r => r.d))), wander = parts.length > 1 ? Math.max(...parts) - Math.min(...parts) : null, lean = parts.length > 1 ? parts.at(-1) - parts[0] : 0;
  const steady = wander === null ? null : one(100 * Math.max(0, Math.min(1, 1 - (wander - .02) / .13)));
  const rhythm = one(steady === null ? beat : .8 * beat + .2 * steady), vol = volume(v), tidy = clean(v, noises), minus = COST.volume * (100 - (vol?.pct ?? 100)) + COST.clean * (100 - (tidy?.pct ?? 100));
  const avg = one(1000 * d.reduce((s, q) => s + Math.abs(q.d), 0) / d.length);
  return { points: one(Math.max(0, rhythm - minus)), rhythm, beat, steady, avg, lean, wander, shift, grid: best.grid.name, volume: vol, clean: tidy, notes: d.map(q => q.d), count: v.length, late: d.filter(q => q.d > .09).length, early: d.filter(q => q.d < -.09).length };
}
root.BassImprov = { LEVELS, LEAST, FRETS, key, keyName, pluck, volume, clean, evaluate };
})(typeof window === 'undefined' ? globalThis : window);
