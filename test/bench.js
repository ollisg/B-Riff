// Benchmark of the note detection. It measures, it does not pass or fail: run it before and after a change and compare the numbers.
//   node test/bench.js                       made-up notes only: the right answer is known exactly
//   node test/bench.js --audio <folder>      also real recordings: <folder>/takes.json + 16-bit mono WAV files
//   node test/bench.js --src <folder>        measures another version (a folder with engine.js and trainer.js)
//   node test/bench.js --compare <folder>    measures this version and the other one side by side
//   --json <file>                            saves the numbers
// takes.json: [{ "file": "take.wav", "riff": "rocknroll", "t0": 52.71, "k": 0.682 }], t0 = time of beat 0 and k = length of a beat in seconds. The tab of the riff is the right answer.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process'), arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const SR = 12000, audio = arg('audio'), src = path.resolve(arg('src') || path.join(__dirname, '../src')), PART = arg('part');
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null, mid = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

function wav(f) { const b = fs.readFileSync(f); let p = 12; while (b.toString('latin1', p, p + 4) !== 'data') p += 8 + b.readUInt32LE(p + 4); const n = b.readUInt32LE(p + 4) >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(p + 8 + 2 * i) / 32768; return x; }
function random(seed) { return () => (seed = seed * 16807 % 2147483647) / 2147483647; }

// Part 1: plucks with a known start, pitch and end on top of room noise. The noise is a quiet spot of each recording, or a made-up hum and rumble
function room(x) { const L = Math.round(1.6 * SR); let best = [Infinity, 0]; for (let i = 0; i + L < x.length; i += 1200) { let m = 0; for (let j = i; j < i + L; j += 600) { let e = 0; for (let q = j; q < j + 600; q++) e += x[q] * x[q]; m = Math.max(m, e); } if (m > 0 && m < best[0]) best = [m, i]; } return x.slice(best[1], best[1] + L); }
function madeUp(bed, loud, seed) {
  const len = 50 * SR, x = new Float32Array(len), X = Math.round(.1 * SR), step = bed.length - X, r = random(seed), G = [];
  for (let p = 0; p < len; p += step) for (let i = 0; i < bed.length && p + i < len; i++) x[p + i] += bed[i] * (i < X && p ? i / X : 1) * (i >= step ? (bed.length - i) / X : 1);
  for (let t = 3; t < 47;) {
    const m = [28, 28, 31, 33, 33, 35, 38, 40][Math.floor(r() * 8)], d = .2 + r() * .5, fade = .015 + .035 * r(), slow = .8 + 2 * r(), f = 440 * 2 ** ((m - 69) / 12), at = Math.round(t * SR); G.push({ t, m, end: t + d + .7 * fade });
    for (let i = 0; i < (d + .4) * SR; i++) { const u = i / SR; let a = .13 * loud * Math.min(1, u / .004) * Math.exp(-u / slow); if (u > d) a *= Math.exp(-(u - d) / fade); let v = 0; for (let h = 1; h < 9; h++) v += [.35, 1, .8, .6, .4, .3, .2, .15][h - 1] * Math.sin(2 * Math.PI * f * h * u * Math.sqrt(1 + 6e-5 * h * h) + h); x[at + i] += a * v; }
    t += d + (r() < .4 ? .06 : .35 + r() * .5);
  }
  return { x, G };
}
function listen(x) { const e = new Bass.Engine(SR); e.clicks = true; for (let i = 0; i < x.length; i += 1200) e.push(x.subarray(i, i + 1200)); e.finish(); return e; }
function part1(beds) {
  const out = []; for (const [name, loud] of [['loud', 1], ['quiet', .4], ['very quiet', .2]]) {
    let all = 0, found = 0, right = 0, extra = 0; const start = [], end = [];
    beds.forEach((bed, i) => { const { x, G } = madeUp(bed, loud, 5 + i), e = listen(x), top = mid(e.notes.filter(n => n.m).map(n => n.db)), N = e.notes.filter(n => n.t > 2.8 && n.t < 47.5 && !n.ghost && n.m && n.db > top - 12), used = new Set;
      for (const g of G) { all++; const n = N.find(n => !used.has(n) && Math.abs(n.t - g.t) < .08); if (!n) continue; used.add(n); found++; start.push(Math.abs(n.t - g.t)); if (Math.abs(((n.m - g.m) % 12 + 18) % 12 - 6) < .5) right++; end.push(Math.abs((n.fin ?? n.end) - g.end)); }
      extra += N.filter(n => !used.has(n)).length; });
    out.push({ test: 'made-up, ' + name, notes: all, 'found %': pct(found, all), 'right pitch %': pct(right, all), 'end within 0.1 s %': pct(end.filter(v => v < .1).length, all), 'extra notes': extra, 'start off ms': Math.round(1000 * mid(start)), 'end off ms': Math.round(1000 * mid(end)) });
  }
  return out;
}
// Part 2: real takes against the tab, also with the sound of the metronome added, because downloaded recordings do not have it
function part2(takes) {
  const out = []; for (const tap of [0, .1]) {
    let all = 0, hits = 0, extra = 0, noise = 0, came = 0; const LATE = [.15, .5], live = LATE.map(() => 0); const lines = [];
    for (const { file, riff, t0, k } of takes) {
      const whole = wav(path.join(audio, file)), exp = BassTrainer.RIFFS.find(r => r.id === riff).notes, beats = Math.ceil(exp.at(-1).b + exp.at(-1).d), from = Math.max(0, Math.round((t0 - 12) * SR)), z = t0 - from / SR, x = Float32Array.from(whole.subarray(from, Math.round((t0 + (beats + 1) * k + .6) * SR))), r = random(7);
      if (tap) for (let b = -4; b < beats; b++) { const q = (b + 400) % 4 ? 1 : 0, f = Bass.CLICK[q], s = Math.round((z + .02 + b * k) * SR); for (let i = 0; i < .35 * SR && s + i < x.length; i++) if (s + i >= 0) x[s + i] += tap * Bass.clickShape(q, i / SR) * Math.sin(2 * Math.PI * f * i / SR) + tap * .25 * Math.exp(-i / SR / .07) * Math.sin(2 * Math.PI * f * i / SR); }
      const e = new Bass.Engine(SR), seen = []; e.clicks = true;
      for (let i = 0; i < x.length; i += 240) { e.push(x.subarray(i, i + 240)); if (e.time < z) continue; const R = BassTrainer.evalGrid(e, exp, z, k, e.time, 0, .12), M = BassTrainer.calm ? BassTrainer.calm(R, (e.time - z) / k) : R.marks; seen.push([e.time, R.state.slice(), M.filter(m => m.kind !== 'ok').map(m => m.kind + m.i)]); }
      const R = BassTrainer.evalGrid(e, exp, z, k, 1e9, 0, .12), last = new Set(R.marks.map(m => m.kind + m.i)), on = {}; all += exp.length; hits += R.hits; const ex = R.faults.filter(f => f.type === 'extra').length, no = R.faults.filter(f => f.type === 'noise').length; extra += ex; noise += no; lines.push(`${file} ${t0} s, ${riff}: ${R.hits}/${exp.length}, marks: ${R.faults.map(f => f.i + 1 + ' ' + f.type).join(', ') || 'none'}`);
      exp.forEach((n, i) => { const m = R.marks.find(m => m.i === i && ['ok', 'late', 'early'].includes(m.kind)); if (m) LATE.forEach((d, j) => { const s = seen.find(s => s[0] >= z + m.b * k + (R.applied || 0) + d); if (s && s[1][i] === 'hit') live[j]++; }); });
      for (const s of seen) for (const q of s[2]) if (!last.has(q)) on[q] = (on[q] || 0) + 1; came += Object.values(on).filter(v => v > 5).length;
    }
    out.push({ test: 'recordings' + (tap ? ', metronome' : ''), notes: all, 'right %': pct(hits, all), 'right after 0.15 s %': pct(live[0], all), 'right after 0.5 s %': pct(live[1], all), 'extra notes': extra, noises: noise, 'marks that came and went': came, lines });
  }
  return out;
}
function run() {
  require(path.join(src, 'engine.js')); require(path.join(src, 'trainer.js')); const takes = audio ? JSON.parse(fs.readFileSync(path.join(audio, 'takes.json'))) : [], files = [...new Set(takes.map(t => t.file))], r = random(3);
  if (PART === '2') return part2(takes);
  let l = 0; const beds = files.length ? files.map(f => room(wav(path.join(audio, f)))) : [.002, .005].map(v => Float32Array.from({ length: 1.6 * SR }, (_, i) => { l += .1 * (2 * r() - 1 - l); return v * (l * 3 + .6 * Math.sin(2 * Math.PI * 50 * i / SR)); })); return part1(beds);
}
if (PART) console.log(JSON.stringify(run())); else (async () => {
  const one = (dir, part) => new Promise((ok, no) => execFile(process.execPath, [__filename, '--part', part, '--src', dir, ...audio ? ['--audio', audio] : []], { maxBuffer: 1e8 }, (e, s) => e ? no(e) : ok(JSON.parse(s))));
  const dirs = [src, ...arg('compare') ? [path.resolve(arg('compare'))] : []], R = await Promise.all(dirs.map(async d => (await Promise.all([one(d, '1'), ...audio ? [one(d, '2')] : []])).flat()));
  R[0].forEach((a, i) => { console.log('\n' + a.test + ', ' + a.notes + ' notes'); for (const q in a) if (!['test', 'notes', 'lines'].includes(q)) console.log('  ' + q.padEnd(26) + String(a[q]).padStart(6) + (R[1] ? '   other version ' + String(R[1][i][q]).padStart(6) : '')); if (process.argv.includes('--takes')) for (const s of a.lines || []) console.log('    ' + s); });
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(R[0].map(({ lines, ...q }) => q), null, 1));
})();
