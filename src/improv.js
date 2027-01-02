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
  // The family of a note: the chord that starts from it, every other note of the key. shown: the ones that belong to the chosen level (five notes leave some families short)
  const family = m => { const all = SCALE[kind].map(v => mod(home + v)), i = all.indexOf(pc(m)); if (i < 0) return null; const pcs = [0, 2, 4].map(d => all[(i + d) % 7]), third = mod(pcs[1] - pcs[0]), fifth = mod(pcs[2] - pcs[0]), shown = pcs.filter(p => good.has(p)); return { pcs, shown, names: shown.map(p => names[p]), missing: pcs.filter(p => !good.has(p)).map(p => names[p]), chord: `${names[pcs[0]]} ${fifth === 6 ? 'diminished' : third === 4 ? 'major' : 'minor'}`, has: x => shown.includes(pc(x)) }; };
  return { home, kind, level, low, from, to, pc, names, owns: p => seven.has(p), shows: p => good.has(p), name, kindOf, next, family, title: `${names[home]} ${kind}`, notes: [...good].map(p => names[p]), inside: f => f >= from && f <= to };
}

// Chords and other small groups of notes in which every note belongs to the key. Groups with the same notes are listed once, under the first name
const SHAPES = [['', [0, 4, 7]], ['m', [0, 3, 7]], ['dim', [0, 3, 6]], ['sus4', [0, 5, 7]], ['maj7', [0, 4, 7, 11]], ['7', [0, 4, 7, 10]], ['m7', [0, 3, 7, 10]], ['m7b5', [0, 3, 6, 10]], ['add9', [0, 2, 4, 7]], ['m add9', [0, 2, 3, 7]], ['maj9', [0, 2, 4, 7, 11]], ['9', [0, 2, 4, 7, 10]], ['m9', [0, 2, 3, 7, 10]], ['penta', [0, 2, 4, 7, 9]], ['m penta', [0, 3, 5, 7, 10]]];
function groups(K) { // the small ones first, then the ones that the chosen level shows completely, then the ones built on the home note
  const seen = new Set(), list = [], shapes = K.kind === 'minor' ? [...SHAPES.slice(0, -2), SHAPES.at(-1), SHAPES.at(-2)] : SHAPES;
  for (const [end, steps] of shapes) for (const d of SCALE[K.kind]) { const pcs = steps.map(v => mod(K.home + d + v)), id = [...pcs].sort((a, b) => a - b).join(); if (seen.has(id) || !pcs.every(K.owns)) continue; seen.add(id); list.push({ name: K.names[pcs[0]] + (end === 'penta' ? ' penta' : end), pcs, names: pcs.map(p => K.names[p]), whole: pcs.every(K.shows) }); }
  return list.map((g, i) => ({ g, i })).sort((a, b) => a.g.pcs.length - b.g.pcs.length || b.g.whole - a.g.whole || (b.g.pcs[0] === K.home) - (a.g.pcs[0] === K.home) || a.i - b.i).map(q => q.g);
}
// Which groups to practise. Triads are the plain chords of three notes, one from each note of the key
const PICKS = [{ id: '3', name: 'Triads' }, { id: '4', name: '4 notes' }, { id: '5', name: '5 notes' }, { id: 'all', name: 'All' }];
const pick = (K, id) => { const G = groups(K); return id === 'all' ? G : id === '3' ? G.filter(g => g.pcs.length === 3 && !g.name.endsWith('sus4')).sort((a, b) => mod(a.pcs[0] - K.home) - mod(b.pcs[0] - K.home)) : G.filter(g => g.pcs.length === +id); };
// Follows every group by itself, all in the same way all the time: a note of the group lights up, and any other note empties the group. So the lit notes are always the latest ones, played in a row. A full group starts again from the next note, so the same chord can be filled over and over
// Only one group is active: the chord that is being played now. The first full one becomes active. Another one is first only a candidate, because side notes fill chords by accident. It takes over when it is filled AGAIN times and no note that belongs only to the active chord is played in between
const KEEP = 8, AGAIN = 2; // KEEP: clicks without a new note after which all groups are emptied. A candidate is forgotten after twice as long
function tracker(list) {
  const lit = list.map(() => new Set()), full = list.map(() => false), times = list.map(() => 0), maybe = new Map(), path = []; let last = null; // maybe: candidate -> { n: how many times full, b }. path: the active chords in the order of playing
  const now = () => path.at(-1) ?? null, has = (i, pc) => i !== null && list[i].pcs.includes(pc);
  const old = b => { if (last && b - last.b > KEEP) { lit.forEach(s => s.clear()); full.fill(false); maybe.clear(); last = null; } for (const [i, q] of maybe) if (b - q.b > 2 * KEEP) maybe.delete(i); };
  return {
    play(pc, b) { // a new note, of the key or outside it. The same note again changes nothing
      old(b); if (last?.pc === pc) { last.b = b; return; } last = { pc, b }; const ready = [];
      if (has(now(), pc)) for (const i of maybe.keys()) if (!has(i, pc)) maybe.delete(i);
      list.forEach((g, i) => { if (full[i]) { lit[i].clear(); full[i] = false; } if (!g.pcs.includes(pc)) { lit[i].clear(); return; } lit[i].add(pc); if (lit[i].size === g.pcs.length) { full[i] = true; times[i]++; ready.push(i); } });
      for (const i of ready) if (i !== now() && now() !== null) { const n = (maybe.get(i)?.n || 0) + 1; maybe.delete(i); maybe.set(i, { n, b }); }
      const next = now() === null ? ready : ready.filter(i => maybe.get(i)?.n >= AGAIN); if (next.length) { path.push(next.reduce((a, i) => list[i].pcs.length < list[a].pcs.length ? i : a)); maybe.clear(); } // the smallest one says the least that was not played
    },
    ring(pc, b) { if (last?.pc === pc) last.b = b; }, // the latest note still sounds
    look(b) { old(b); return { open: list.map((g, i) => lit[i].size ? g.pcs.map(p => lit[i].has(p)) : null), now: now(), before: path.at(-2) ?? null, maybe: [...maybe.keys()].at(-1) ?? null, changes: path.length }; },
    path: () => path.map(i => list[i].name),
    done: () => list.map((g, i) => ({ name: g.name, times: times[i] })).filter(q => q.times).sort((a, b) => b.times - a.times),
  };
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
const GRIDS = [{ name: 'the clicks', at: [0] }, { name: 'eighth notes', at: [0, .5] }, { name: 'a shuffle', at: [0, 1 / 3, 2 / 3] }, { name: 'sixteenth notes', at: [0, .25, .5, .75] }];
const FINE = .04, OFF = .07; // seconds: this close sounds exactly together, and further than OFF is counted as early or late
const zero = step => Math.min(.3, Math.max(.15, .35 * step)); // this far earns nothing. step: the distance between the places in the grid. One note on every click has more room than fast notes
const credit = (d, z) => Math.max(0, Math.min(1, 1 - (Math.abs(d) - FINE) / (z - FINE)));
function off(b, grid) { let d = 9; for (const a of [...grid.at, 1]) { const q = b - Math.floor(b) - a; if (Math.abs(q) < Math.abs(d)) d = q; } return d; } // distance to the nearest place in the grid, in beats


// A share of 0-1 for each note: 3 dB from the usual level is even, 12 dB is a completely different level (the same scale as in the riff trainer)
function volume(notes) { const v = notes.filter(n => n.midi !== null && n.db !== undefined); if (v.length < 4) return null; const mid = med(v.map(n => n.db)), off = v.map(n => n.db - mid); return { pct: one(100 * off.reduce((s, d) => s + Math.max(0, Math.min(1, 1 - (Math.abs(d) - 3) / 9)), 0) / v.length), off, loud: off.filter(d => d > 3).length, quiet: off.filter(d => d < -3).length }; }
// Cleanness: scrapes, thumps and unclear sounds count as one, another string ringing along as a half, because hearing it is less certain
function clean(notes, noises) { const pitched = notes.filter(n => n.midi !== null).length, unclear = notes.length - pitched, ring = notes.filter(n => n.ring).length; return pitched ? { pct: one(100 * Math.max(0, 1 - (noises + unclear + .5 * ring) / notes.length)), noises, unclear, ring } : null; }

// Pauses and note length. Only hints, never part of the grade: playing on without a pause and short notes can both be a choice
// notes: [{ b, e (start and end in beats), midi }]. A pause is a real gap in the rhythm. Short notes in an even row are not pauses, they are cut short
const GAP = .1, REST = 16; // seconds of silence before the next note that is heard as a cut, and the clicks in a row after which a pause would be welcome
function flow(notes, k) {
  const v = notes.filter(n => n.e !== undefined).sort((a, b) => a.b - b.b); if (v.filter(n => n.midi !== null).length < LEAST) return null;
  const runs = [], gaps = []; let from = v[0].b;
  for (let i = 1; i < v.length; i++) { const step = v[i].b - v[i - 1].b, quiet = Math.max(0, v[i].b - v[i - 1].e); if (step >= 1.8 || step >= 1.4 && quiet >= .75) { runs.push(v[i - 1].b - from); from = v[i].b; } else if (v[i - 1].midi !== null) gaps.push(quiet * k); }
  runs.push(v.at(-1).b - from); const longest = Math.round(Math.max(...runs)) + 1, cut = gaps.filter(g => g > GAP), enough = gaps.length >= LEAST;
  return { pauses: runs.length - 1, longest, endless: longest > REST, joins: gaps.length, cut: cut.length, gap: cut.length ? Math.round(1000 * med(cut)) : 0, short: enough && cut.length > .5 * gaps.length };
}

// notes: [{ b (start in beats), midi, db, ring }]. noises: scrapes and thumps between the notes. most: the biggest steady delay (s) that is the device's and not the player's. Returns null when there is too little to grade
// The points start from the rhythm, and uneven volume and extra sounds take some of them away. So they cannot lift a take that was out of time
const LEAST = 8, COST = { volume: .4, clean: .3 };
const lucky = (grid, k) => { const step = k / grid.at.length, z = zero(step); let s = 0; for (let i = 0; i < 200; i++) s += credit(((i + .5) / 200 - .5) * step, z) / 200; return { grid, z, luck: s }; };
const worth = (b, g, k) => (credit(off(b, g.grid) * k, g.z) - g.luck) / (1 - g.luck);
// A player can change from one note on a click to two or three and back. This finds the grid of each note. A change costs so much that a few loose notes do not earn a new grid
const SWAP = 3.5;
function mix(B, k, most) {
  const G = GRIDS.map(g => lucky(g, k)), cap = Math.min(most / k, .25); let best = null;
  for (let i = -20; i <= 20; i++) {
    const shift = i / 20 * cap; let s = G.map(() => 0); const back = [];
    for (let j = 0; j < B.length; j++) { const top = s.indexOf(Math.max(...s)), from = s.map((x, g) => x >= s[top] - SWAP || !j ? g : top); back.push(from); s = G.map((g, q) => (from[q] === q ? s[q] : s[top] - SWAP) + worth(B[j] - shift, g, k) - .03 * q); }
    let g = s.indexOf(Math.max(...s)); const score = s[g] / B.length - .02 * Math.abs(i / 20); if (best && score <= best.score) continue; const path = []; for (let j = B.length - 1; j >= 0; j--) { path[j] = GRIDS[g]; g = back[j][g]; } best = { score, shift, path };
  }
  return best;
}
function evaluate(notes, k, noises = 0, most = .2) {
  const v = notes.filter(n => n.midi !== null); if (v.length < LEAST) return null; /* a scrape or a thump is not a note that was out of time */ let best = null;
  for (const grid of GRIDS) {
    const step = 1 / grid.at.length, z = zero(step * k), cap = Math.min(most / k, step / 2); let luck = 0, N = 200; for (let i = 0; i < N; i++) luck += credit(((i + .5) / N - .5) * step * k, z) / N; // what random plucks would earn: a finer grid is easier to hit by chance
    for (let i = -20; i <= 20; i++) { const shift = i / 20 * cap, sum = v.reduce((s, n) => s + credit(off(n.b - shift, grid) * k, z), 0) / v.length, score = (sum - luck) / (1 - luck) - .03 * GRIDS.indexOf(grid) - .02 * Math.abs(i / 20); if (!best || score > best.score) best = { score, shift, grid }; }
  }
  const M = mix(v.map(n => n.b), k, most), mixed = M.score > Math.max(.5, best.score + .1) && new Set(M.path).size > 1; if (mixed) best = M; const gridOf = i => mixed ? M.path[i] : best.grid;
  const mid = med(v.map((n, i) => off(n.b - best.shift, gridOf(i)))), shift = best.shift + mid, d = v.map((n, i) => ({ n, g: gridOf(i), d: off(n.b - shift, gridOf(i)) * k }));
  const info = new Map(GRIDS.map(g => [g, lucky(g, k)]));
  const beat = one(100 * Math.max(0, Math.min(1, d.reduce((s, q) => { const g = info.get(q.g); return s + (credit(q.d, g.z) - g.luck) / (1 - g.luck); }, 0) / d.length)));
  // steadiness: does the playing lean earlier or later from one quarter of the playing to the next
  const first = v[0].b, span = Math.max(4, v.at(-1).b - first) + .01, parts = [0, 1, 2, 3].map(p => d.filter(q => Math.min(3, Math.max(0, Math.floor(4 * (q.n.b - first) / span))) === p)).filter(q => q.length > 2).map(q => ({ n: q.length, mid: med(q.map(r => r.d)), d: q.map(r => r.d) })), mids = parts.map(q => q.mid), spread = med(parts.flatMap(q => q.d.map(x => Math.abs(x - q.mid)))) * 1.5, chance = parts.length ? 1.25 * spread / Math.sqrt(Math.min(...parts.map(q => q.n))) : 0, wander = parts.length > 1 ? Math.max(...mids) - Math.min(...mids) : null, raw = parts.length > 1 ? mids.at(-1) - mids[0] : 0, lean = Math.abs(raw) > 2.5 * chance ? raw : 0; // chance: how much loose playing moves the middle of a quarter by itself. That is not a change of tempo
  const steady = wander === null ? null : one(100 * Math.max(0, Math.min(1, 1 - (wander - .02 - 2 * chance) / .13)));
  const rhythm = one(steady === null ? beat : .8 * beat + .2 * steady), vol = volume(v), tidy = clean(notes, noises), minus = COST.volume * (100 - (vol?.pct ?? 100)) + COST.clean * (100 - (tidy?.pct ?? 100));
  const whole = q => { const b = q.n.b - shift; return Math.abs(b - Math.round(b)) < .5 / q.g.at.length; }, part = (L, f) => { const q = L.filter(f).map(x => x.d); return { count: q.length, avg: q.length ? Math.round(1000 * q.reduce((s, x) => s + Math.abs(x), 0) / q.length) : 0, side: Math.round(1000 * med(q)) }; };
  const avg = one(1000 * d.reduce((s, q) => s + Math.abs(q.d), 0) / d.length);
  return { points: one(Math.max(0, rhythm - minus)), rhythm, beat, steady, avg, lean, wander, shift, grid: mixed ? 'a mix' : best.grid.name, per: mixed ? [...new Set(M.path.map(g => g.at.length))].sort() : null, volume: vol, clean: tidy, notes: d.map(q => q.d), count: v.length, late: d.filter(q => q.d > OFF).length, early: d.filter(q => q.d < -OFF).length, on: part(d, q => whole(q)), between: part(d, q => !whole(q)), far: Math.round(1000 * [...d].map(q => Math.abs(q.d)).sort((a, b) => a - b)[Math.floor(.8 * d.length)]), steadyMs: Math.round(1000 * shift * k), bpm: Math.round(60 / k) };
}
// The same while playing: how many notes on a click the player plays now (1-4), and if the latest note was in time for that. One odd note does not change the number, and a pause keeps it
const WAYS = [1, 2, 3, 4].map(n => ({ n, at: Array.from({ length: n }, (_, i) => i / n) }));
function pulse(k, sure) { // k: seconds in a beat. sure: the delay of the sound is known, so only a little of a steady shift is forgiven
  const luck = WAYS.map(w => { const z = zero(k / w.n); let s = 0; for (let i = 0; i < 100; i++) s += credit(((i + .5) / 100 - .5) * k / w.n, z) / 100; return s; }), all = []; let n = 0, next = 0, said = 0, strange = false;
  const fit = (v, w, shift) => (v.reduce((s, b) => s + credit(off(b - shift, w) * k, zero(k / w.n)), 0) / v.length - luck[w.n - 1]) / (1 - luck[w.n - 1]) - .04 * (w.n - 1);
  const steady = () => { const v = all.slice(-16), most = (sure ? .05 : .25) / k; if (v.length < 4) return sure ? 0 : null; let best = null; for (const w of WAYS) for (let i = -10; i <= 10; i++) { const s = i / 10 * Math.min(most, .5 / w.n), q = fit(v, w, s) - .03 * Math.abs(i / 10); if (!best || q > best.q) best = { q, s, w }; } const s = best.s + med(v.map(b => off(b - best.s, best.w))); return sure ? Math.max(-most, Math.min(most, s)) : s; };
  return b => { // b: the beat of a new note. Returns { n, shift, d (seconds early or late), between }. d is null until the delay is known
    all.push(b); const shift = steady(), x = b - (shift || 0), slow = all.length > 2 && b - all.at(-2) > .8 && all.at(-2) - all.at(-3) > .8, v = all.slice(slow ? -3 : -6).filter(q => b - q < 4.2), near = Math.min(9, ...v.slice(1).map((q, i) => q - v[i])), s = WAYS.map(w => near * w.n > 1.5 && w.n > 1 ? -9 : fit(v, w, shift || 0)), best = s.indexOf(Math.max(...s)) + 1;
    if (!n) n = 1; if (best === n) next = said = 0; else { said = best === next ? said + 1 : 1; next = best; if (v.length > 2 && said > (best === 4 ? 2 : 1)) { n = best; next = said = 0; } } // two notes in a row must say the same, and three for four on a click, because the change from two to three looks like that for a moment. near: many notes on a click also need two notes that close to each other, so late notes on the clicks are only late
    const d = off(x, WAYS[n - 1]) * k, at = w => w.n !== n && k / w.n > .16 && Math.abs(off(x, w) * k) < .05, odd = Math.abs(d) > OFF, between = odd && (at(WAYS[1]) || !strange && WAYS.some(at)); strange = odd; return { n, shift: shift || 0, d: shift === null ? null : d, between }; // between: on a place of another division, so it was probably meant. Halfway is always fine, but the other places only once in a row: note after note there is playing beside the clicks
  };
}
// Which note rings now, for the picture. The raw pitch jumps to other octaves and drops out for a moment, so a shown note changes only for a good reason: a new pluck, or another pitch that stays
function register(e, m) { // the same pitch an octave up or down, if the overtones say so. A string has both odd and even overtones: only even ones mean that the real note is an octave higher
  const S = e.spectrum(4096, e.w4096), bw = e.fs / 4096, at = f => { const c = Math.round(f / bw); return Math.max(S[c - 1], S[c], S[c + 1]); }, sum = (m, hs) => hs.reduce((s, h) => s + at(h * e.toHz(m)), 1e-12), odd = [1, 3, 5, 7], even = [2, 4, 6, 8];
  if (m < 46 && sum(m, odd) < .0015 * sum(m, even)) return m + 12; if (m - 12 >= 27.5 && sum(m - 12, odd) > .06 * sum(m - 12, even)) return m - 12; return m;
}
function ringing() {
  let shown = null, since = 0, cand = null, at = 0, pluck = -1, gone = null, turn = 0; const val = (e, hz) => e.toMidi(hz) - e.offset / 100, mid = (e, n) => { const v = n.m ?? (n.p.length >= 3 ? med(n.p.slice(-7).map(q => q[1])) : null); return v === null ? null : v - e.offset / 100; };
  return e => { // e: the engine. Returns the note as midi, or null
    const t = e.time, n = e.notes.at(-1), raw = e.live && e.live < 240 ? val(e, e.live) : null, set = m => { shown = m; since = t; cand = null; gone = null; };
    if (n && n.ghost !== true && n.t > pluck) { const m = mid(e, n); if (m !== null && m < 58) { pluck = n.t; if (shown === null || Math.abs(m - shown) > .6) set(Math.round(m)); else { gone = null; since = t; } return shown; } } // a new pluck: its own middle pitch decides
    const near = raw !== null && shown !== null && Math.abs(raw - shown) < .75, octave = raw !== null && shown !== null && Math.abs(Math.abs(raw - shown) % 12 - 6) > 5.4;
    if (raw === null || near || octave) cand = null; else { const m = Math.round(raw); if (m !== cand) { cand = m; at = t; } if (t - at > (shown === null ? .1 : .16)) set(m); }
    const live = e.cur && !e.cur.damp && (raw !== null || e.cur.toneT && t - e.cur.toneT < .3); if (live || shown === null) gone = null; else gone ??= t; if (gone !== null && t - gone > .15 && t - since > .3) { shown = null; cand = null; }
    if (shown !== null && raw !== null && t - since > .18 && t - since < .6) { const m = register(e, shown + e.offset / 100); if (Math.abs(m - shown - e.offset / 100) > 6) { if (++turn > 2) { shown = Math.round(m - e.offset / 100); turn = 0; } } else turn = 0; } // heard three times in a row
    return shown;
  };
}
// Where on the neck a note was probably played. The same pitch is on several strings and the sound does not tell them apart, so this follows the hand: a place near the latest notes is likely, and a jump is not
function hand(open, start, frets, ok = () => true) { // open: the open strings as midi, start: the fret where the hand is at first, ok(fret): is the place in use. Keeps the best few stories of the hand and returns [string, fret] of the best one
  let H = [{ h: start, s: null, c: 0 }], was = H;
  return (m, again = false) => { // again: the previous note was heard an octave wrong, and this is the same note
    if (again) H = was; was = H;
    const P = []; for (const all of [false, true]) { if (!P.length) open.forEach((o, i) => { const f = m - o; if (f >= 0 && f <= frets && (all || ok(f))) P.push([i, f]); }); } if (!P.length) return null;
    const N = H.flatMap(q => P.map(([s, f]) => { const d = f - q.h, far = Math.abs(d); let c = .85 * q.c + (q.s === null ? 0 : .2 * Math.abs(s - q.s)), h = q.h; if (!f) c += .1 + .1 * Math.max(0, h - 4); else { c += .2 * far + Math.max(0, far - 2); h = far > 2 ? f - 2 * Math.sign(d) : h + .25 * d; } return { h, s, f, c }; })).sort((a, b) => a.c - b.c || a.f - b.f);
    H = N.filter((q, i) => !N.slice(0, i).some(r => r.s === q.s && Math.abs(r.h - q.h) < 1)).slice(0, 10); const low = H[0].c; H = H.map(q => ({ ...q, c: q.c - low })); return [H[0].s, H[0].f];
  };
}
// What to do about the timing: what happened, and one thing to try. null when the timing is good
function advice(R) {
  if (R.rhythm >= 93) return null; const side = x => x < 0 ? 'early' : 'late', slow = R.bpm < 75, lean = Math.round(1000 * R.lean);
  if (R.steady !== null && Math.abs(lean) > 60) return `You ${lean < 0 ? 'ran ahead of the clicks: by the end you were' : 'fell behind the clicks: by the end you were'} ${Math.abs(lean)} ms ${lean < 0 ? 'earlier' : 'later'} than at the start. Listen to every click, and pluck together with it.`;
  const gap = R.between.side - R.on.side; // a steady shift is shared by all notes, so only the difference tells about the notes between the clicks
  if (R.between.count > 3 && R.on.count > 3 && Math.abs(gap) > 60) return `The notes between the clicks came about ${Math.abs(gap)} ms too ${side(gap)}, compared with the ones on the clicks. Count "one and two and" and play them exactly on "and".`;
  if (R.between.count > 3 && R.on.count > 3 && R.between.avg > 45 && R.between.avg > 1.4 * R.on.avg) return `On the clicks you were ${R.on.avg} ms off, but between them ${R.between.avg} ms. Play only on the clicks first, and then add the others back.`;
  const how = R.early > 2 * R.late ? `${R.early} ${R.early === 1 ? 'note' : 'notes'} came too early. Wait until you hear the click` : R.late > 2 * R.early ? `${R.late} ${R.late === 1 ? 'note' : 'notes'} came too late. Get your finger ready on the string before the click` : `Some notes came early and some late, often by ${R.far} ms. Count "one, two, three, four" with the clicks`;
  return `${how}.${slow ? ' A very slow click is hard to hit, because the wait is long. Try 80 bpm.' : R.bpm > 95 ? ' A slower tempo gives you more time.' : R.grid === 'the clicks' ? ' Stay on one note until it feels easy.' : R.per ? ' Stay on one count a little longer before you change to another.' : ' Play only one note on every click.'}`;
}
root.BassImprov = { advice, OFF, LEVELS, LEAST, FRETS, KEEP, key, keyName, groups, PICKS, pick, tracker, pluck, volume, clean, flow, pulse, ringing, register, hand, evaluate };
})(typeof window === 'undefined' ? globalThis : window);
