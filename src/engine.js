// Bass analysis engine. No DOM dependencies: the same code runs in the browser and in Node.
(function (root) {
const NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const SCALES = {
  free: null, major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10],
  minorPentatonic: [0,3,5,7,10], majorPentatonic: [0,2,4,7,9],
  blues: [0,3,5,6,7,10], dorian: [0,2,3,5,7,9,10], mixolydian: [0,2,4,5,7,9,10]
};
const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const toMidi = f => 69 + 12 * Math.log2(f / 440);
const toHz = m => 440 * 2 ** ((m - 69) / 12);
const dB = x => 10 * Math.log10(x + 1e-12);
const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, h = len >> 1;
    for (let k = 0; k < h; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const x = re[i + h] * c - im[i + h] * s, y = re[i + h] * s + im[i + h] * c;
        re[i + h] = re[i] - x; im[i + h] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}
const hann = n => Float64Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / n));

const DAMP = 9; // dB: a fall this big in the bass band within about 0.2 s is a finger on the string
const SWELL = 5, SPLIT = 8; // dB: the rise in the bass band that counts as a weak and as a certain pluck
const CLICK = [2400, 1600], QCUT = 4, HOLE = 250; // the metronome's click and clock (Hz)
// a soft wooden tap: the envelope rises and falls smoothly, so the sound stays in a narrow band and can be filtered out
const clickShape = (kind, u) => { const x = u / (kind ? .0055 : .004); return u < 0 ? 0 : x * x * Math.exp(2 - x) / 4; };
// The check that follows a moment behind the playing. It looks at each note through its own partials only, and the learned background of the room is subtracted from every frequency first.
// So it hears the end of a note under room noise, and it can tell a real pluck from what is left ringing. It adds to a note: fin = where the note ended, ghost = this was not a pluck.
const DROP = 9, GONE = 20; // dB: a fall this big within 0.2 s, or this much below the peak and close to the room noise, is the end of the note (20 dB = 90 % of the amplitude is gone)
class Trail {
  constructor(engine) { this.e = engine; this.W = Math.round(.1 * engine.fs); this.win = hann(this.W); this.bw = engine.fs / 2048; this.K = Math.ceil(700 / this.bw); this.S = []; this.i = 0; this.peaks = []; }
  frame() {
    const e = this.e, W = this.W; if (e.n < W) return; const o = (e.n - 1) % e.H + 1 + e.H - W, re = new Float64Array(2048), im = new Float64Array(2048);
    for (let i = 0; i < W; i++) re[i] = e.raw[o + i] * this.win[i]; fft(re, im); const p = new Float32Array(this.K); for (let i = 0; i < this.K; i++) p[i] = (re[i] * re[i] + im[i] * im[i]) * 16 / (W * W);
    if (!this.S.length) this.t0 = e.time - .05; this.S.push(p); if (this.S.length > 1200) { this.S.shift(); this.t0 += e.hop / e.fs; }
    if (this.i % 50 === 0) this.learn(); if (this.i++ % 5 === 0) this.follow();
  }
  learn() { // the background of every frequency: the level that is there even in the quiet moments
    const Q = this.S.filter((_, i) => i % 6 === 0), v = new Float32Array(Q.length); this.bg = Float64Array.from({ length: this.K }, (_, k) => { for (let i = 0; i < Q.length; i++) v[i] = Q[i][k]; v.sort(); return 2.5 * v[Math.floor(Q.length * .12)]; });
  }
  at(t) { return Math.round((t - this.t0) * this.e.fs / this.e.hop); }
  quiet(m, on) { const L = this.level(m, 0, this.S.length, on, 10).sort((x, y) => x - y); return L[Math.floor(L.length * .12)]; } // the room noise at the frequencies of note m
  level(m, a, b, on, step = 1) { // level of note m in frames a–b. A note that rings almost all the time must not count as background, so the background is at most a tenth of the note's own peak
    const f0 = this.e.toHz(m), H = []; for (let h = 1; h <= 8; h++) { const c = Math.round(h * f0 * Math.sqrt(1 + 6e-5 * h * h) / this.bw); if (c > this.K - 2) break; let top = 0; for (let j = on; j < Math.min(on + 25, this.S.length); j++) for (let i = c - 1; i <= c + 1; i++) top = Math.max(top, this.S[j][i]); H.push([c, top / 10]); }
    return this.S.slice(a, b).filter((_, i) => i % step === 0).map(p => { let s = 1e-10; for (const [c, cap] of H) { let v = 0; for (let i = c - 1; i <= c + 1; i++) v = Math.max(v, p[i] - Math.min(this.bg[i], cap)); s += v; } return dB(s); });
  }
  follow() {
    const N = this.e.notes, now = this.e.time;
    for (let i = N.length - 1; i >= 0 && i > N.length - 12; i--) {
      const n = N[i]; if (n.sure) continue; const m = n.m ?? (n.p.length >= 3 ? median(n.p.map(q => q[1])) : null); if (m === null) continue;
      const next = N[i + 1]?.t ?? Infinity, on = this.at(n.t), a = Math.max(0, on - 14), b = Math.min(this.S.length, this.at(next) + 1); if (on < 3) { n.sure = true; continue; }
      const L = this.level(m, a, b + 20, on), j = on - a, end = this.end(L, j, b - a, n.floor ??= this.quiet(m, on));
      if (end !== null) n.fin = Math.max(n.t + .05, Math.min(next, this.t0 + (a + end) * this.e.hop / this.e.fs)); else delete n.fin;
      if (now > n.t + .3) { const peak = Math.max(...L.slice(j, j + 20)), rise = peak - Math.min(...L.slice(Math.max(0, j - 12), j + 2)), loud = this.peaks.length > 3 ? median(this.peaks) : -200; n.ghost = rise < 3 || peak < loud - 15; if (now > n.t + .4 && !n.heard) { n.heard = true; if (!n.ghost) { this.peaks.push(peak); if (this.peaks.length > 15) this.peaks.shift(); } } }
      if (now > next + .5 || now > n.t + 11 || n.done && now > Math.max(n.till, n.fin ?? 0) + 1) n.sure = true;
    }
  }
  end(L, j, stop, floor) { // j: the pluck, stop: the next pluck. The window is 0.1 s long, so at the moment of the damping half of the amplitude (6 dB) is gone
    let pk = -200; for (let i = j + 4; i < Math.min(stop, L.length - 7); i++) {
      pk = Math.max(pk, L[i]); const from = Math.max(j + 2, i - 20), was = Math.max(...L.slice(from, i)), after = Math.max(...L.slice(i, i + 8)); if (after > was - DROP && (after > pk - GONE || after > floor + 6)) continue;
      const top = Math.max(was, L[i]); let last = from; for (let k = from; k <= i + 2; k++) if (L[k] > top - 6) last = k; return last + .5;
    }
    return null;
  }
}
class Engine {
  toMidi(f) { return toMidi(f * 440 / this.a4); }
  toHz(m) { return toHz(m) * this.a4 / 440; }
  constructor(sampleRate, opts = {}) {
    this.a4 = opts.a4 || 440; // tuning reference: the frequency of A4; open strings are always named E A D G
    this.D = Math.max(1, Math.round(sampleRate / 12000));
    this.fs = sampleRate / this.D;
    this.scale = opts.scale || 'free'; this.root = opts.root ?? 4;
    // low-pass before decimation
    const L = this.D === 1 ? 1 : 16 * this.D + 1, fc = .45 / this.D; this.fir = new Float64Array(L);
    let s = 0;
    for (let i = 0; i < L; i++) { const x = i - (L - 1) / 2; this.fir[i] = (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * (L > 1 ? .54 - .46 * Math.cos(2 * Math.PI * i / (L - 1)) : 1); s += this.fir[i]; }
    for (let i = 0; i < L; i++) this.fir[i] /= s;
    this.tail = new Float64Array(L - 1); this.phase = 0;
    this.clicks = false; this.cut = [...CLICK, ...CLICK].map(f => { const w = 2 * Math.PI * f / this.fs, a = Math.sin(w) / (2 * QCUT), b = 1 / (1 + a), c = 2 * Math.cos(w); return { b, c, c1: c * b, c2: (1 - a) * b, x1: 0, x2: 0, y1: 0, y2: 0 }; });
    this.H = 8192; this.buf = new Float64Array(this.H * 2); this.n = 0;  // in decimated samples
    this.hop = Math.round(this.fs * .01); this.next = this.hop;
    this.w512 = hann(512); this.w4096 = hann(4096);
    this.frames = []; this.fi = 0; this.notes = []; this.noises = []; this.soft = []; /* weak onsets while a note rings: the riff trainer uses them when the same note should repeat */ this.cur = null; this.wait = [];
    this.raw = new Float64Array(this.H * 2); this.hum = []; this.humHist = []; this.w8192 = hann(8192); this.nb = null; this.offset = 0;
    this.lowBuf = new Float64Array(this.H * 2); this.lp = [0, 0, 0]; this.rawLow = new Float64Array(this.H * 2); this.lpr = [0, 0, 0]; this.lpk = 1 - Math.exp(-2 * Math.PI * 450 / this.fs); this.wLow = hann(Math.round(.03 * this.fs)); this.lastUp = -1; // loudness of the bass band, where the metronome is not heard
    this.floor = -70; this.lastOn = -1; this.lastNoise = -1; this.hfSus = []; this.trail = new Trail(this);
  }
  get offHum() { return this.hum.map(h => Math.round(h.hz)); }
  get time() { return this.n / this.fs; }
  push(x) {
    const T = this.tail.length, all = new Float64Array(T + x.length); all.set(this.tail); all.set(x, T);
    let p = this.phase;
    for (; p < x.length; p += this.D) {
      let v = 0; for (let k = 0; k <= T; k++) v += all[p + k] * this.fir[k];
      const i = this.n % this.H; this.raw[i] = this.raw[i + this.H] = v; if (this.rec) this.rec.push(v);
      if (this.clicks) for (const h of this.cut) { const y = h.b * (v - h.c * h.x1 + h.x2) + h.c1 * h.y1 - h.c2 * h.y2; h.x2 = h.x1; h.x1 = v; h.y2 = h.y1; h.y1 = y; v = y; } // remove the metronome's click and clock from the analysis
      const u = this.lpr; u[0] += this.lpk * (v - u[0]); u[1] += this.lpk * (u[0] - u[1]); u[2] += this.lpk * (u[1] - u[2]); this.rawLow[i] = this.rawLow[i + this.H] = u[2]; // the bass band before the hum filters: their changes do not disturb it
      for (const h of this.hum) { const y = h.b * (v - h.c * h.x1 + h.x2) + h.c1 * h.y1 - h.c2 * h.y2; h.x2 = h.x1; h.x1 = v; h.y2 = h.y1; h.y1 = y; v = y; }
      const q = this.lp; q[0] += this.lpk * (v - q[0]); q[1] += this.lpk * (q[0] - q[1]); q[2] += this.lpk * (q[1] - q[2]); this.lowBuf[i] = this.lowBuf[i + this.H] = q[2];
      this.buf[i] = this.buf[i + this.H] = v; this.n++;
      if (this.n >= this.next) { this.next += this.hop; this.frame(); }
    }
    this.phase = p - x.length; this.tail = all.slice(all.length - T);
  }
  partial(hz) { return this.notes.slice(-12).some(n => { const m = n.m ?? n.midi; if (!m || this.time - (n.end ?? this.time) > 7) return false; const r = hz / this.toHz(m), k = Math.round(r); return k >= 1 && k < 9 && Math.abs(r / k - 1) < .012; }) && !this.hum.some(h => Math.abs(h.hz - hz) < 2.5); }
  findHum() { // hum from fans and mains: narrow peaks whose level does not change
    const e = (this.n - 1) % this.H + 1, re = new Float64Array(8192), im = new Float64Array(8192), bw = this.fs / 8192, K = Math.floor(700 / bw);
    for (let i = 0; i < 8192; i++) re[i] = this.raw[e + i] * this.w8192[i];
    fft(re, im); const p = new Float64Array(K + 2); for (let i = 0; i < K + 2; i++) p[i] = dB((re[i] ** 2 + im[i] ** 2) * 16 / 8192 ** 2);
    this.humHist.push(p); if (this.humHist.length > 24) this.humHist.shift();
    const Hh = this.humHist, early = Hh.length < 24; if (Hh.length < 5) return;
    const lo = new Float64Array(K + 2), hi = new Float64Array(K + 2).fill(-200), out = [];
    for (let i = 0; i < K + 2; i++) { const v = Hh.map(q => q[i]).sort((a, b) => a - b); lo[i] = v[0]; hi[i] = v[Math.floor(v.length * .5)]; }
    for (let i = Math.ceil(25 / bw); i < K; i++) if (lo[i] > lo[i - 1] && lo[i] >= lo[i + 1] && lo[i] > -85 && hi[i] - lo[i] < (early ? 4 : 6)) {
      const near = [...lo.slice(Math.max(1, i - 14), i - 3), ...lo.slice(i + 4, i + 15)]; if (lo[i] < median(near) + 11) continue; if (!early && this.partial(i * bw)) continue;
      const a = p[i - 1], b = p[i], c = p[i + 1], q = a - 2 * b + c, hz = (i + (q < 0 ? Math.max(-1, Math.min(1, .5 * (a - c) / q)) : 0)) * bw; out.push({ hz, db: lo[i], seen: this.time });
    }
    out.sort((a, b) => b.db - a.db);
    const was = this.hum; // a learned hum stays, even if the playing covers it for a moment
    for (const o of out) { const h = was.find(q => Math.abs(q.hz - o.hz) < 2.5); if (h && (p[Math.round(h.hz / bw)] > h.db + 5 || Math.abs(h.hz - o.hz) < .4)) { o.hz = h.hz; o.db = h.db; } } // a note on top of the hum does not move the filter
    for (const h of was) if (this.time - h.seen < 12 && !out.some(o => Math.abs(o.hz - h.hz) < 2.5)) out.push({ hz: h.hz, db: h.db, seen: h.seen });
    out.sort((a, b) => b.db - a.db);
    const next = out.slice(0, 10), same = next.length === was.length && next.every(o => was.some(h => h.hz === o.hz));
    if (same) { for (const o of next) was.find(h => h.hz === o.hz).seen = o.seen; } else {
    this.hum = out.slice(0, 10).map(o => {
      const w = 2 * Math.PI * o.hz / this.fs, rr = 1 - Math.PI * 3.5 / this.fs, c = 2 * Math.cos(w);
      return { hz: o.hz, db: o.db, seen: o.seen, c, c1: rr * c, c2: rr * rr, b: (1 - rr * c + rr * rr) / (2 - c) };
    });
    this.swap = this.time;
    for (const h of this.hum) h.x1 = h.x2 = h.y1 = h.y2 = 0; // warm-up, so that changing the filter is not heard as a click
    for (let i = 8192 - 4000; i < 8192; i++) { let v = this.raw[e + i]; for (const h of this.hum) { const y = h.b * (v - h.c * h.x1 + h.x2) + h.c1 * h.y1 - h.c2 * h.y2; h.x2 = h.x1; h.x1 = v; h.y2 = h.y1; h.y1 = y; v = y; } }
    }
    this.bg = new Float64Array(K + 2); for (let i = 0; i < K + 2; i++) { const v = Hh.map(q => q[i]).sort((a, b) => a - b); this.bg[i] = v[Math.floor(v.length * .25)]; }
  }
  last(len) { const e = (this.n - 1) % this.H + 1 + this.H; return this.buf.subarray(e - len, e); }
  spectrum(len, win) {
    const x = this.last(len), re = new Float64Array(len), im = new Float64Array(len);
    for (let i = 0; i < len; i++) re[i] = x[i] * win[i];
    fft(re, im); const p = new Float64Array(len / 2);
    for (let i = 0; i < p.length; i++) p[i] = (re[i] * re[i] + im[i] * im[i]) * 16 / (len * len);
    return p;
  }
  pitch() { // McLeod's normalized square difference
    const max = Math.ceil(this.fs / (this.low || 28)), W = 720, x = this.last(W + max + 2), min = Math.floor(this.fs / 420);
    let e0 = 0, e1; for (let i = 0; i < W; i++) e0 += x[i] * x[i]; e1 = e0;
    if (e0 / W < 1e-10) return null;
    const d = new Float64Array(max + 2);
    for (let t = 1; t <= max + 1; t++) {
      e1 += x[W + t - 1] ** 2 - x[t - 1] ** 2;
      let r = 0; for (let i = 0; i < W; i++) r += x[i] * x[i + t];
      d[t] = 2 * r / (e0 + e1 + 1e-12);
    }
    let t = 1; while (t < max && d[t] > 0) t++;
    const pk = []; let best = 0;
    for (; t <= max; t++) if (t >= min && d[t] > .3 && d[t] >= d[t - 1] && d[t] > d[t + 1]) { pk.push(t); best = Math.max(best, d[t]); }
    if (!pk.length) return null;
    const q = pk.find(k => d[k] >= .955 * best), a = d[q - 1], b = d[q], c = d[q + 1];
    return { hz: this.fs / (q + .5 * (a - c) / (a - 2 * b + c)), clar: b };
  }
  frame() {
    if (this.n > 8192 && this.fi % 25 === 0) this.findHum();
    const f = { t: this.time }, S = this.spectrum(512, this.w512), bw = this.fs / 512;
    if (this.clicks) for (let i = 1; i < 256; i++) { const c = CLICK.find(q => Math.abs(i * bw - q) < HOLE); if (c) { const n = Math.ceil(HOLE / bw) + 1, j = Math.round(c / bw); S[i] = i % 2 ? S[j - n] : S[j + n]; } } // the click band is replaced by its neighbours
    f.log = new Float64Array(256); let e = 0, hf = 0, lg = 0, c = 0;
    if (!this.nb) this.nb = Float64Array.from(S, v => Math.max(v, 1e-9));
    const lo = Math.round(1300 / bw), hi = Math.min(250, Math.round(5000 / bw));
    for (let i = 1; i < 256; i++) { this.nb[i] = Math.max(1e-9, S[i] < this.nb[i] ? this.nb[i] + .06 * (S[i] - this.nb[i]) : this.nb[i] * 1.003); f.log[i] = Math.log10(1 + .3 * Math.sqrt(S[i] / this.nb[i])); e += S[i]; if (i >= lo && i < hi) { hf += S[i]; lg += Math.log(S[i] + 1e-14); c++; } }
    f.db = dB(e); f.hf = dB(hf); f.flat = Math.exp(lg / c) / (hf / c + 1e-14);
    const p2 = this.frames[this.frames.length - 2]; f.flux = 0;
    if (p2) for (let i = 2; i < 254; i++) { const v = Math.max(0, f.log[i] - Math.max(p2.log[i - 1], p2.log[i], p2.log[i + 1])); f.flux += v; }
    const held = this.cur?.toneT && f.t - this.cur.toneT < .5; this.floor = f.db < this.floor ? Math.max(-90, f.db) : Math.min(-48, this.floor + (held ? 0 : .004)); // the noise level rises slowly, but not while a note is heard: otherwise long playing without pauses would itself become the noise, and quiet notes would disappear
    f.on = f.db > Math.max(-62, this.floor + 9);
    if (this.fi++ % 2 === 0 && (f.on || this.cur)) { const p = this.pitch(); if (p) { f.hz = p.hz; f.clar = p.clar; } }
    this.frames.push(f); if (this.frames.length > 120) this.frames.shift();
    this.level = f.db; this.live = f.clar > .85 && f.on ? f.hz : f.on || this.cur ? this.live : null;
    { const N = this.wLow.length, o = (this.n - 1) % this.H + 1 + this.H - N; let s = 0, r = 0; for (let i = 0; i < N; i++) { s += this.lowBuf[o + i] ** 2 * this.wLow[i]; r += this.rawLow[o + i] ** 2 * this.wLow[i]; } f.low = dB(2 * s / N); f.bass = dB(2 * r / N); }
    this.decide(); this.swell(); this.damped(); if (this.wait.length) this.births(f.t); this.sustain(f); this.settle(f.t); this.trail.frame();
  }
  decide() { // an onset is accepted with a 60 ms delay
    const F = this.frames, k = F.length - 7; if (k < 8) return;
    const f = F[k]; let mean = 0; const a = Math.max(0, k - 40); const top = f.t - this.lastOn > .18 ? f.flux : Infinity; for (let i = a; i < k + 4; i++) mean += Math.min(F[i].flux, top); mean /= k + 4 - a; // a hard pluck or a metronome tap a moment earlier must not raise the threshold so much that the next pluck is lost. Right after a pluck the limit stays strict, so that one pluck is not split in two
    let peak = f.flux > 3 && f.flux > 1.3 * mean; for (let i = k - 4; i <= k + 4; i++) if (F[i].flux > f.flux || (F[i].flux === f.flux && i < k)) peak = false;
    if (!peak || f.t - this.lastOn < .07) return;
    // rise in power before and after the onset: a ringing note only gets quieter, so a rise means a new pluck, even a quiet or dark one
    const pow = (i, j) => { let s = 0; for (let q = Math.max(0, i); q <= j; q++) s += 10 ** (F[q].db / 10); return dB(s / (j - Math.max(0, i) + 1)); }, up = pow(k + 2, k + 6) - pow(k - 11, k - 4);
    if (f.flux <= 9 || f.flux <= 1.8 * mean) { if (this.cur && up > -.5) { const soft = { t: Math.max(0, f.t - .02), up, flux: f.flux }; this.soft.push(soft); this.wait.push({ t: soft.t, soft }); } return; }
    const before = Math.max(F[k - 5].db, F[k - 4].db), after = Math.max(...F.slice(k, k + 7).map(q => q.db)), t = Math.max(0, f.t - .02);
    if (!F.slice(k, k + 7).some(q => q.on)) return;
    const rise = after - before;
    const hfRise = Math.max(...F.slice(k - 1, k + 5).map(q => q.hf)) - F[k - 5].hf;
    if (rise > .4 && (!(Math.abs(f.t - this.swap) < .08) || hfRise > 6 || rise > 6)) { /* changing the hum filter raises the level only a little, a real pluck raises it clearly */ this.lastOn = f.t; this.births(f.t, t); this.trim(t); this.close(t); this.open(t, after, false); this.wait.push({ t, n: this.cur }); this.cur.rise = rise; this.cur.up = up; }
    else if (hfRise > 10 && !(Math.abs(f.t - this.swap) < .08) && f.t - this.lastNoise > .15) { this.lastNoise = f.t; this.noise(t, 'thump', after); }
  }
  // A new pluck from loudness: a ringing note only gets quieter, so a clear rise after a dip is a new pluck, even if its onset is hidden by a metronome tap
  swell() {
    const F = this.frames, k = F.length - 14, c = this.cur; if (k < 14 || !c) return; const g = F[k].low;
    for (let i = k - 6; i <= k + 4; i++) if (F[i].low < g || F[i].low === g && i < k) return; // bottom of the dip
    const top = Math.max(...F.slice(k + 1, k + 9).map(q => q.low)), was = Math.max(...F.slice(k - 14, k).map(q => q.low)), up = top - g; let j = k; while (j < k + 8 && F[j].low < g + .5 * up) j++; const t = F[j].t - .03; // moment of the pluck: halfway up the rise
    const peak = c.lows = Math.max(c.lows ?? -200, was);
    const q = this.notes[this.notes.length - 2], sounds = c.midi !== null || c.p.length > 1 || q && q.p.length > 2 && c.t - (q.end ?? c.t) < .1; // room noise does not create plucks
    if (!sounds || top < peak - 12 || up < SWELL || was - g < 3 || top < was - 8 || F[k + 9].low < g + .6 * up || t - this.lastUp < .12 || Math.abs(t + .02 - this.lastOn) < .09 || Math.abs(F[k].t - this.swap) < .12) return; // a single thump does not keep ringing
    this.lastUp = t; if (up < SPLIT) { this.soft.push({ t, up, flux: 0 }); return; }
    const lv = (c.lv || []).filter(v => v[0] > t), p = c.p.filter(v => v[0] > t + .06); this.trim(t); this.close(t); this.lastOn = Math.max(this.lastOn, t + .02); this.open(t, Math.max(-120, ...lv.map(v => v[1])), false); Object.assign(this.cur, { p, lv, rise: up, up, swell: true });
  }
  // A finger on the string: the sound falls much faster than a string fades by itself. The note ends there, even if the room noise is so loud that the level alone does not show it.
  // The note stays open (till is the time when it closes), so that a quiet new pluck after the damping is still found
  damped() {
    const F = this.frames, k = F.length - 1, c = this.cur; if (k < 40 || !c || c.midi === null && c.p.length < 3) return;
    const calm = Math.abs(F[k].t - (this.swap ?? -9)) > .4;
    if (c.damp) { // the sound came back and stayed without a new pluck: it was only a dip
      const f = F[k]; if (f[c.by] <= c.was - DAMP / 2) c.back = null; else if (f.t - (c.back ??= f.t) > .3) c.damp = c.back = null; return; }
    for (const by of calm ? ['low', 'bass'] : ['bass']) {
      const was = F.slice(k - 31, k - 23).filter(q => q.t > c.t + .07).map(q => q[by]); if (was.length < 3) return;
      const top = median(was); if (top - Math.max(...F.slice(k - 13).map(q => q[by])) < DAMP) continue; // compared with the loudest moment of the last 140 ms
      let j = k - 24; while (j < k - 13 && F[j][by] > top - DAMP + 1) j++; Object.assign(c, { damp: Math.max(c.t + .05, F[j].t - .02), was: top, by, back: null }); return;
    }
  }
  // Which note a pluck started, even while the old one rings: compares the spectrum just before the onset with the one after it. Only partials that got stronger count, so a ringing string does not interfere.
  // Returns the pitch m, the certainty sure (0–1), the lead over the next different note, and the share of the new sound.
  born(t, len = .17, from = t) { // from: reference point before an earlier onset, when two plucks come almost at the same time
    const at = s => Math.round(s * this.fs), L = at(len), a = at(t + .03), b = at(from - .015) - L, N = 4096, bw = this.fs / N, K = Math.ceil(680 / bw); if (a + L > this.n || b < 0 || b < this.n - this.H) return null;
    const e = (this.n - 1) % this.H + 1 + this.H, mag = from => { const re = new Float64Array(N), im = new Float64Array(N), o = e - (this.n - from); let s = 0; for (let i = 0; i < L; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / L); s += w; re[i] = this.buf[o + i] * w; } fft(re, im); return Float64Array.from({ length: K + 2 }, (_, k) => 2 * Math.hypot(re[k], im[k]) / s); };
    const A = mag(a), B = mag(b), D = A.map((v, k) => Math.max(0, v - Math.max(B[k - 1] || 0, B[k], B[k + 1] || 0))), P = []; let top = 0, all = 0; for (let k = Math.ceil(35 / bw); k < K; k++) { top = Math.max(top, D[k]); all = Math.max(all, A[k]); }
    for (let k = Math.ceil(35 / bw); k < K; k++) if (D[k] > D[k - 1] && D[k] >= D[k + 1] && D[k] > .04 * top) P.push({ f: (k + (D[k - 1] - D[k + 1]) / (2 * (D[k - 1] - 2 * D[k] + D[k + 1]))) * bw, a: Math.sqrt(D[k]) });
    const sum = P.reduce((s, p) => s + p.a, 0); if (!sum) return null; let best = [0, -1], R = [];
    for (let m = 25; m < 57; m += .1) { const f = this.toHz(m), got = new Set(); let s = 0;
      for (const p of P) { const h = Math.max(1, Math.round(p.f / f)); if (h > 10) continue; const c = Math.abs(p.f - h * f * Math.sqrt(1 + 6e-5 * h * h)) / Math.max(2.5, .009 * p.f), g = 1 - c * c / 2; if (g > 0) { s += p.a * g; if (g > .3) got.add(h); } }
      let no = 0; for (let h = 2; h <= Math.min(6, 500 / f); h++) if (!got.has(h)) no++; const v = s / sum - .09 * no - (got.has(1) || got.has(2) ? 0 : .2); R.push([m, v]); if (v > best[1]) best = [m, v]; }
    const other = Math.max(...R.filter(q => Math.abs(((q[0] - best[0]) % 12 + 18) % 12 - 6) > .75).map(q => q[1])); return { m: best[0], sure: best[1], lead: best[1] - other, share: top / all, P, sum };
  }
  // Does pluck r (born) also contain note m? For overlapping sounds the partials of the most certain note are removed first, and m must explain the rest better than the neighbouring frets do.
  also(r, m) {
    const off = (p, m) => { const f = this.toHz(m), h = Math.max(1, Math.round(p.f / f)); return h > 10 ? [9, h] : [Math.abs(p.f - h * f * Math.sqrt(1 + 6e-5 * h * h)) / Math.max(2.5, .009 * p.f), h]; };
    const rest = r.P.filter(p => off(p, r.m)[0] > 1.5), sum = rest.reduce((s, p) => s + p.a, 0); if (sum < .25 * r.sum) return false;
    const fit = m => { const got = new Set(); let s = 0; for (const p of rest) { const [c, h] = off(p, m), g = 1 - c * c / 2; if (g > 0) { s += p.a * g; if (g > .3) got.add(h); } } return { v: s / sum, got }; };
    const best = [-.3, -.15, 0, .15, .3].map(d => fit(m + d)).sort((a, b) => b.v - a.v)[0], low = [1, 2, 3, 4, 5].filter(h => best.got.has(h)).length;
    return best.v > .55 && low >= 3 && (best.got.has(1) || best.got.has(2)) && [-2, -1, 1, 2].every(d => fit(m + d).v < best.v - .15);
  }
  births(now, stop = Infinity) { // onsets that are old enough; stop: the next onset ends the listening
    this.wait = this.wait.filter(q => {
      const len = Math.min(.17, stop - q.t - .04); if (now < q.t + .205 && stop === Infinity) return true; if (len < .09) return false; const r = this.born(q.t, len); if (!r) return false;
      const clear = r.m > 25.4 && r.sure > .4 && r.lead > .15 && r.share > .2, n = q.n, differs = m => Math.abs(((m - r.m) % 12 + 18) % 12 - 6) > .7;
      if (n) { if (clear) { n.born = r; const m = n.m ?? (n.p.length >= 3 ? median(n.p.map(v => v[1])) : null); if (m === null) { n.fix = n.m = r.m; if (n.done) this.judge(this.notes.indexOf(n)); } else if (r.sure > .5 && r.lead > .2 && differs(m)) n.alt = r.m; /* two notes ring: the riff trainer accepts either one */ } return false; }
      const c = this.cur, m = c && (c.m ?? (c.p.length >= 3 ? median(c.p.filter(v => v[0] < q.t).map(v => v[1])) : null)); q.soft.born = r; // a weak onset on top of a ringing note: a new note if the pitch is clearly different
      if (clear && r.sure > .5 && r.lead > .2 && c && !Number.isNaN(m) && m !== null && c.t < q.t - .1 && differs(m)) { const p = c.p.filter(v => v[0] > q.t + .06), lv = c.lv.filter(v => v[0] > q.t); this.trim(q.t); this.close(q.t); this.open(q.t, Math.max(...lv.map(v => v[1])), false); Object.assign(this.cur, { p, lv, m: r.m, fix: r.m, born: r, up: q.soft.up, rise: 6 }); this.soft = this.soft.filter(s => s !== q.soft); }
      return false; });
  }
  trim(t) { // an onset is detected 60 ms late: the sound of the new pluck must not remain as a peak of the previous note (the finger touches the string just before the pluck)
    const c = this.cur; if (!c || !c.lv) return; const old = c.lv.filter(q => q[0] <= t - .005); c.db = old.length ? Math.max(...old.map(q => q[1])) : c.db;
    c.p = c.p.filter(q => q[0] <= t); if (c.p.length < 3) c.midi = null;
  }
  open(t, db, legato) {
    // the onset belongs to the note and is not a separate noise
    if (!legato) { this.cand = null; this.noises = this.noises.filter(n => Math.abs(n.t - t) > .09); }
    this.cur = { t, db, legato, p: [], hf: [], sc: [], flags: [], end: null, midi: null, done: false, peakT: t }; this.notes.push(this.cur); }
  noise(t, type, db) { const n = { t, type, db: Math.round(db) }; this.noises.push(n); return n; }
  sustain(f) {
    const c = this.cur; if (!c) { return this.scrape(f); }
    const age = f.t - c.t; c.db = Math.max(c.db, f.db); (c.lv ||= []).push([f.t, f.db]);
    if (f.hz && f.on && f.clar > .8 && age > .09) c.p.push([f.t, this.toMidi(f.hz)]);
    if (age > .15 && age < .4) c.hf.push(f.hf - f.db);
    if (c.midi === null && c.p.length >= 3) c.midi = Math.round(median(c.p.map(q => q[1])));
    // the note changes without a new pluck: hammer-on, pull-off or slide
    const r = c.p.slice(-4);
    if (c.midi !== null && r.length === 4 && r.every(q => Math.abs(q[1] - c.midi) > .7 && Math.abs(q[1] - r[3][1]) < .3) && f.t - r[0][0] < .12) {
      const j = Math.abs(r[3][1] - c.midi);
      if (j < 11.5 && r[0][0] - c.t > .13) { c.p.length -= 4; const t = r[0][0] - .06, F = this.frames, was = Math.max(...F.slice(-26, -14).map(q => q.db)); this.close(t); if (f.db < was - 10) return; /* what is left after damping, not a new note */ this.open(t, f.db, true); this.cur.p = r; return; }
      if (r[0][0] - c.t <= .13) { c.p = r; c.midi = Math.round(r[3][1]); }
    }
    if (age > .44 && !c.poly) { c.poly = this.poly(c); }
    this.scrape(f);
    // a note rings for as long as its pitch is heard, even if the level sinks close to the room noise
    // and once the note is recognized, noise alone does not keep it alive: a damped note ends at once
    const tone = f.hz && f.clar > .62 && c.midi !== null && Math.abs((this.toMidi(f.hz) - c.midi + 18) % 12 - 6) < .7 && f.db > c.db - 36;
    if (tone) c.toneT = f.t; // only noise for a long time: the note was damped
    if (c.midi !== null && c.toneT && f.t - c.toneT > .9) { this.close(c.toneT); return; }
    if (tone || (f.on && f.db >= c.db - (c.midi === null ? 32 : 20))) c.good = f.t; else if (f.t - (c.good ?? c.t) > .3 || f.db < c.db - 36) this.close((c.good ?? f.t) - .02);
  }
  settle(now) { const c = this.cand; if (c && now - c.t > .2) { this.cand = null; this.noise(c.t, 'scrape', c.hf); } }
  scrape(f) { // scraping and squeaking: high noise grows without a pluck
    const F = this.frames, k = F.length - 1; if (k < 30 || f.t - this.swap < .12 || f.t - this.lastOn < .16 || f.t - this.lastNoise < .25) return;
    const ref = median(F.slice(k - 28, k - 8).map(q => q.hf)), now = F.slice(k - 4, k + 1);
    if (now.every(q => q.hf > ref + 9 && q.hf > Math.max(-72, this.floor - 4))) { this.lastNoise = f.t; this.cand = { t: f.t - .06, hf: f.hf }; }
  }
  peaks() {
    const S = this.spectrum(4096, this.w4096), bw = this.fs / 4096, out = [];
    for (let i = Math.floor(35 / bw); i < 500 / bw; i++) if (S[i] > S[i - 1] && S[i] >= S[i + 1]) {
      const a = dB(S[i - 1]), b = dB(S[i]), c = dB(S[i + 1]); out.push({ hz: (i + .5 * (a - c) / (a - 2 * b + c)) * bw, db: b });
    }
    const m = Math.max(...out.map(p => p.db)); const over = p => { // does it stand out from the background
       if (!this.bg) return true; const i = Math.round(p.hz / (this.fs / 8192)); return p.db > Math.max(this.bg[i - 1], this.bg[i], this.bg[i + 1] || -200) + 12; };
    this.weak = out.filter(p => p.db > m - 30 && over(p)).map(p => p.hz);
    return out.filter(p => p.db > m - 18 && over(p)).sort((a, b) => a.hz - b.hz);
  }
  poly(c) { // did another note ring at the same time
    const P = this.peaks(); if (!P.length) return [];
    const hz = c.midi !== null ? this.toHz(median(c.p.slice(-6).map(q => q[1]))) : P[0].hz, found = [];
    const fits = (p, f) => { const h = Math.max(1, Math.round(p / f)); return Math.abs(p - h * f) < Math.max(4.5, .02 * p); };
    const own = p => p.hz < 160 && this.weak.some(w => Math.abs(w - 2 * p.hz) < Math.max(4, .03 * p.hz) && (c.midi === null || !fits(w, hz) || p.db > P[0].db - 6)); // a real note also has an overtone
    for (const p of P) if (own(p) && !fits(p.hz, hz) && !found.some(m => fits(p.hz, this.toHz(m)))) found.push(this.toMidi(p.hz));
    if (c.midi === null) { found.unshift(this.toMidi(P[0].hz)); return found.length > 1 ? found : []; }
    return found;
  }
  close(t) {
    const c = this.cur; if (!c) return; this.cur = null; c.till = Math.max(t, c.t + .02); c.end = c.damp ? Math.min(c.till, c.damp) : c.till; c.done = true;
    if (c.fix) { const own = c.p.length >= 5 ? median(c.p.map(q => q[1])) : c.fix; if (Math.abs(((own - c.fix) % 12 + 18) % 12 - 6) > .7) { c.m = own; c.alt = c.fix; } else c.m = c.fix; } else if (c.p.length) c.m = median(c.p.map(q => q[1]));
    if (c.m && c.hf.length > 8) {
      const h = median(c.hf), near = this.hfSus.filter(q => Math.abs(q[0] - c.m) <= 4.5).map(q => q[1]);
      c.buzz = near.length >= 4 && h > median(near) + 9 && h > -38; this.hfSus.push([c.m, h]); if (this.hfSus.length > 60) this.hfSus.shift();
    }
    this.tune(); this.judge(this.notes.length - 1);
  }
  tune() { // the tuning offset shared by the whole bass; note names are based on it
    const U = this.notes.filter(n => n.done && n.m && n.m < 56 && n.end - n.t > .3).slice(-16); if (U.length < 5) return;
    let c = 0, s = 0; for (const n of U) { c += Math.cos(2 * Math.PI * n.m); s += Math.sin(2 * Math.PI * n.m); }
    if (Math.hypot(c, s) / U.length < .8) return;
    let o = Math.atan2(s, c) / (2 * Math.PI) * 100; if (o > 40) o -= 100; // strings go flat more often than sharp
    if (Math.abs(o) < 12) o = 0; if (Math.abs(o - this.offset) < 4) return;
    this.offset = Math.round(o); this.notes.forEach((n, i) => n.done && this.judge(i));
  }
  judge(i) {
    const c = this.notes[i], prev = this.notes[i - 1], poly = c.poly || [], len = c.end - c.t; c.flags = [];
    if (!c.m) { c.flags.push(poly.length > 1 ? 'several notes: ' + poly.slice(0, 3).map(p => this.name(p)).join(' + ') : 'unclear sound, no clear note'); return; }
    c.midi = Math.round(c.m - this.offset / 100); c.cents = Math.round((c.m - c.midi) * 100 - this.offset);
    if (poly.length) c.flags.push(prev && prev.m && poly.some(p => Math.abs(p - prev.m) < .5) ? 'previous note kept ringing: ' + noteName(prev.midi) : 'another string ringing: ' + this.name(poly[0]));
    const sc = SCALES[this.scale]; if (sc && !sc.includes(((c.midi - this.root) % 12 + 12) % 12)) c.flags.push('not in the scale');
    if (prev && prev.m && !c.legato && Math.abs(prev.midi - c.midi) === 1 && prev.end - prev.t < .18 && c.t - prev.end < .1 && len > .2 && !prev.flags.some(f => f.startsWith('quick'))) prev.flags.push('quick correction to the next fret');
    if (Math.abs(c.cents) > 25 && len > .25) c.flags.push('out of tune ' + (c.cents > 0 ? '+' : '') + c.cents + ' cents');
    if (c.buzz) c.flags.push('fret buzz');
  }
  name(m) { return noteName(Math.round(m - this.offset / 100)); }
  finish() { this.births(this.time, this.time + .01); this.settle(Infinity); this.close(this.time); }
  events() { // all findings in time order
    const o = [];
    for (const n of this.notes) if (n.done) for (const f of n.flags) o.push({ t: n.t, note: n.midi === null ? null : noteName(n.midi), text: f });
    for (const n of this.noises) o.push({ t: n.t, note: null, text: n.type === 'scrape' ? 'scrape or squeak' : 'thump' });
    return o.sort((a, b) => a.t - b.t);
  }
  second(s) {
    const a = this.notes.filter(n => Math.floor(n.t) === s).map(n => {
      const nm = n.midi === null ? (n.done ? '?' : '…') : noteName(n.midi);
      return `${nm} @${n.t.toFixed(2)} ${n.done ? Math.round((n.end - n.t) * 1000) + 'ms' : 'ringing'} ${Math.round(n.db)}dB${n.cents ? ` ${n.cents > 0 ? '+' : ''}${n.cents}c` : ''}${n.legato ? ' legato' : ''}${n.flags.length ? ' [' + n.flags.join('; ') + ']' : ''}`;
    });
    for (const n of this.noises) if (Math.floor(n.t) === s) a.push(`(${n.type === 'scrape' ? 'scrape' : 'thump'} @${n.t.toFixed(2)})`);
    const ring = this.notes.some(n => n.t < s && (n.end ?? Infinity) > s);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}  ${a.join(' | ') || (ring ? '(previous still ringing)' : '(quiet)')}`;
  }
  text(from = 0, to = Math.ceil(this.time)) { const o = []; for (let s = Math.floor(from); s < to; s++) o.push(this.second(s)); return o.join('\n'); }
  timing(from = 0) { // the most even subdivision that the onsets fit
    const T = this.notes.filter(n => n.t >= from && !n.legato && n.midi !== null).map(n => n.t); if (T.length < 8) return null;
    const sc = p => { let c = 0, s = 0; for (const t of T) { c += Math.cos(2 * Math.PI * t / p); s += Math.sin(2 * Math.PI * t / p); } return [Math.hypot(c, s) / T.length, Math.atan2(s, c)]; };
    const C = []; for (let bpm = 40; bpm <= 640; bpm *= 1.0015) C.push([60 / bpm, sc(60 / bpm)[0]]);
    const top = Math.max(...C.map(c => c[1])); if (top < .75) return { steady: false };
    let i = C.findIndex(c => c[1] > .93 * top); while (C[i + 1] && C[i + 1][1] > C[i][1]) i++;
    const p = C[i][0], ph = sc(p)[1], dev = T.map(t => { let d = (t / p - ph / (2 * Math.PI)) % 1; if (d > .5) d--; if (d < -.5) d++; return d * p * 1000; });
    let bpm = 60 / p; while (bpm > 160) bpm /= 2; while (bpm < 60) bpm *= 2;
    return { steady: true, bpm: Math.round(bpm), spread: Math.round(Math.sqrt(dev.reduce((a, d) => a + d * d, 0) / dev.length)), n: T.length };
  }
  summary(from = 0) {
    const N = this.notes.filter(n => n.done && n.t >= from), P = N.filter(n => n.midi !== null), c = {}, tm = this.timing(from);
    P.forEach(n => c[noteName(n.midi)] = (c[noteName(n.midi)] || 0) + 1); const ds = P.map(n => n.db), m = ds.reduce((a, b) => a + b, 0) / ds.length;
    const g = {}; this.events().filter(e => e.t >= from).forEach(e => { const k = e.text.split(/[:+-]/)[0].trim(); g[k] = (g[k] || 0) + 1; });
    return [`Notes: ${P.length}`, this.offset ? `Overall bass tuning: ${this.offset > 0 ? '+' : ''}${this.offset} cents from the chosen tuning (note names are corrected for this)` : '', this.hum.length ? 'Steady background hum removed: ' + this.hum.map(h => h.hz).sort((a, b) => a - b).map(h => h.toFixed(0)).join(', ') + ' Hz' : '', 'Distribution: ' + (Object.entries(c).sort((a, b) => b[1] - a[1]).map(q => q.join('×')).join(', ') || '-'),
      'Timing: ' + (!tm ? 'too few notes' : tm.steady ? `about ${tm.bpm} bpm (could be half or double), spread ${tm.spread} ms` : 'no steady pulse'),
      ds.length ? `Volume spread: ${Math.sqrt(ds.reduce((a, d) => a + (d - m) ** 2, 0) / ds.length).toFixed(1)} dB` : '',
      'Findings: ' + (Object.entries(g).map(q => q[0] + ' ' + q[1]).join(', ') || 'none')].filter(Boolean).join('\n');
  }
}
// The metronome's ear: the tick rings at 7.5–8.5 kHz, which the note analysis does not hear, and this measures when it reached the microphone
const RISE = [.0028, .00405]; // measured: how late the rise of the envelope appears in the click and in the clock
class ClickEar {
  constructor(sr) { this.ok = sr >= 8000; this.sr = sr; this.w = Math.round(sr * .01); this.hop = Math.round(sr * .0025); this.c = [...CLICK, 1200, 2000, 2800].map(f => 2 * Math.cos(2 * Math.PI * f / sr)); this.win = Float64Array.from({ length: this.w }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / this.w)); this.q = new Float64Array(0); this.p = [[], []]; this.first = 0; }
  push(x) {
    if (!this.ok) return; const a = new Float64Array(this.q.length + x.length); a.set(this.q); a.set(x, this.q.length); let i = 0;
    for (; i + this.w <= a.length; i += this.hop) { const P = this.c.map(c => { let u = 0, v = 0; for (let k = 0; k < this.w; k++) { const s = a[i + k] * this.win[k] + c * u - v; v = u; u = s; } return u * u + v * v - c * u * v; }); this.p[0].push(Math.max(0, P[0] - 2 * (P[3] + P[4]))); this.p[1].push(Math.max(0, P[1] - 2 * (P[2] + P[3]))); } // wide noise (pluck, scrape) is removed with the reference bands
    this.q = a.slice(i); if (this.p[0].length > 24000) { for (const p of this.p) p.splice(0, 8000); this.first += 8000; }
  }
  t(i) { return ((i + this.first) * this.hop + this.w / 2) / this.sr; }
  check(times, period, kinds) { // times: expected moments in audio time, kinds: 0 click, 1 clock; returns the shared delay and the spread (s)
    if (!this.ok || times.length < 3) return null; const D = [], span = Math.min(.5, .8 * period);
    times.forEach((e, n) => {
      const p = this.p[kinds[n]], a = Math.max(0, Math.round((e - .1) * this.sr / this.hop) - this.first), b = Math.round((e + span) * this.sr / this.hop) - this.first; if (b > p.length || b - a < 20) return;
      const w = p.slice(a, b), pk = Math.max(...w), floor = 16 * median(w) + 1e-9; if (pk < floor) { D.push([]); return; }
      const c = []; for (let i = 1; i < w.length - 1; i++) if (w[i] >= w[i - 1] && w[i] > w[i + 1] && w[i] > floor && w[i] > .02 * pk) { let j = i; while (j > 0 && w[j - 1] > .25 * w[i]) j--; const g = j ? (.25 * w[i] - w[j - 1]) / (w[j] - w[j - 1]) - 1 : 0; c.push({ d: this.t(a + j + g) - e - RISE[kinds[n]], n, l: dB(w[i]), k: kinds[n] }); }
      D.push(c); // a pluck can also sound in the same band: keep every candidate, the shared delay decides
    });
    let best = []; // the metronome repeats with the same delay and the same loudness, playing does not
    for (const o of D.flat()) { const g = D.map(c => c.reduce((m, q) => !m || Math.abs(q.d - o.d) < Math.abs(m.d - o.d) ? q : m, null)).filter(q => q && Math.abs(q.d - o.d) < .012); const L = [0, 1].map(k => { const v = g.filter(q => q.k === k).map(q => q.l); return v.length ? median(v) : 0; }), h = g.filter(q => Math.abs(q.l - L[q.k]) < 3); if (h.length > best.length) best = h; }
    if (best.length < 3) return { heard: best.length, of: D.length, ok: false };
    // The browser's microphone sometimes loses 3–12 ms of sound, and everything after that is heard too early. The delay is followed click by click, so that the clicks after a jump are found too.
    const lev = [0, 1].map(k => median(best.filter(q => q.k === k).map(q => q.l))), at = []; best.forEach(q => at[q.n] = q);
    const grow = (n, p) => { if (!at[n] && at[p]) { const q = (D[n] || []).filter(q => Math.abs(q.d - at[p].d) < .014 && Math.abs(q.l - lev[q.k]) < 3).sort((a, b) => Math.abs(a.d - at[p].d) - Math.abs(b.d - at[p].d))[0]; if (q) at[n] = q; } };
    for (let n = 1; n < D.length; n++) grow(n, n - 1); for (let n = D.length - 2; n >= 0; n--) grow(n, n + 1);
    const a = at.filter(Boolean), pair = []; for (let i = 1; i < a.length; i++) if (a[i].n === a[i - 1].n + 1 && a[i].k !== a[i - 1].k) pair.push((a[i].d - a[i - 1].d) * (a[i].k ? 1 : -1));
    const bias = pair.length > 4 ? median(pair) : 0, d = a.map(q => q.d - (Math.abs(bias) < .0015 ? (q.k ? bias / 2 : -bias / 2) : 0)); // the room colours the click and the clock a little differently
    const seg = [[0]], mid = g => median(g.map(i => d[i])); for (let i = 1; i < d.length; i++) { const m = mid(seg[seg.length - 1]), z = d[i] - m, y = i + 1 < d.length ? d[i + 1] - m : 0; if (Math.abs(z) > .0018 && z * y > 0 && Math.abs(y) > .0018) seg.push([i]); else seg[seg.length - 1].push(i); } // a jump only when the next click has moved in the same direction too; a single deviation stays visible
    const all = d.map((_, i) => i), delay = mid(all), rms = f => Math.sqrt(d.reduce((s, v, i) => s + (v - f(i)) ** 2, 0) / d.length), own = i => mid(seg.find(g => g.includes(i)));
    const steps = seg.map((g, i) => ({ from: i ? (times[a[g[0]].n] + times[a[g[0] - 1].n]) / 2 + delay : -Infinity, shift: mid(g) - delay })), skipped = seg.slice(1).reduce((s, g, i) => s + Math.abs(mid(g) - mid(seg[i])), 0);
    return { heard: a.length, of: D.length, delay, spread: rms(own), raw: rms(() => delay), steps, skipped, warp: t => { let z = 0; for (const q of steps) if (t >= q.from) z = q.shift; return t - z; }, ok: a.length >= Math.max(3, .75 * D.length) };
  }
}
// Recording loudness. autoGain: how much (dB) the playing must be raised to be heard well; measured only where notes ring, not in the pauses.
const LOUD = -17, MAXGAIN = 40;
function autoGain(slice, notes, len) {
  const L = [], all = notes.filter(n => n.m || n.midi), step = Math.max(1, Math.floor(all.length / 200)), rms = (a, b) => { const x = slice(a, b); let s = 0; for (const v of x) s += v * v; return 10 * Math.log10(s / Math.max(1, x.length) + 1e-12); };
  for (let i = 0; i < all.length; i += step) { const n = all[i]; L.push(rms(n.t + .03, Math.min(n.end ?? n.t + .5, n.t + .5))); }
  if (L.length < 3) { L.length = 0; const h = Math.max(.1, len / 300); for (let t = 0; t + .1 <= len; t += h) L.push(rms(t, t + .1)); L.sort((a, b) => a - b); L.splice(0, Math.floor(L.length * .8)); }
  if (!L.length) return 0; const m = median(L); return m < -85 ? 0 : Math.round(Math.max(0, Math.min(MAXGAIN, LOUD - m)) * 2) / 2;
}
// Gain and soft limiter: hard peaks are pressed down ahead of time, so the sound does not distort. The result is the same whatever pieces it is computed in.
function boost(slice, sr, a, b, db) {
  const B = Math.round(sr * .005), P = 12, g = 10 ** (db / 20), i0 = Math.max(0, Math.floor(a * sr)), first = Math.floor(i0 / B) - P, x0 = Math.max(0, first * B), x = slice(x0 / sr + 1e-9, b + (P + 1) * B / sr), n = Math.max(0, Math.min(x.length - (i0 - x0), Math.floor(b * sr) - i0)), K = Math.ceil((i0 + n) / B) - first + P + 1;
  const need = new Float64Array(K).fill(1); for (let k = 0; k < K; k++) { let p = 0; for (let i = Math.max(0, (first + k) * B - x0), z = Math.min(x.length, (first + k + 1) * B - x0); i < z; i++) p = Math.max(p, Math.abs(x[i])); need[k] = Math.min(1, .89 / (p * g + 1e-9)); }
  const low = need.map((_, k) => { let m = 1; for (let j = Math.max(0, k - 5); j <= Math.min(K - 1, k + 5); j++) m = Math.min(m, need[j]); return m; }), env = low.map((_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - 4); j <= Math.min(K - 1, k + 4); j++) { s += low[j]; c++; } return s / c; });
  const y = new Float32Array(n); for (let i = 0; i < n; i++) { const q = (i0 + i) / B - first - .5, k = Math.floor(q), f = q - k; y[i] = Math.max(-1, Math.min(1, x[i0 - x0 + i] * g * (env[k] * (1 - f) + (env[k + 1] ?? env[k]) * f))); }
  return y;
}
// IMA ADPCM: 4 bits per sample, a quarter of 16-bit. Every piece starts from its own initial state (p, s).
const STEP = [7]; while (STEP.length < 89) STEP.push(Math.min(32767, Math.max(STEP[STEP.length - 1] + 1, Math.floor(STEP[STEP.length - 1] * 1.1 + .5)))); const IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
const code = (st, q) => { const d = STEP[st.s]; let v = d >> 3; if (q & 4) v += d; if (q & 2) v += d >> 1; if (q & 1) v += d >> 2; st.p = Math.max(-32768, Math.min(32767, st.p + (q & 8 ? -v : v))); st.s = Math.max(0, Math.min(88, st.s + IDX[q & 7])); };
function pack(x) {
  const y = Array.from(x, v => Math.round(Math.max(-1, Math.min(1, v)) * 32767)); let far = 0; for (let i = 1; i < Math.min(200, y.length); i++) far = Math.max(far, Math.abs(y[i] - y[i - 1])); let s0 = STEP.findIndex(v => v >= far); if (s0 < 0) s0 = 88;
  const st = { p: y[0] || 0, s: s0 }, head = { ...st }, b = new Uint8Array(Math.ceil(y.length / 2)); y.forEach((v, i) => { let e = v - st.p, q = 0, d = STEP[st.s]; if (e < 0) { q = 8; e = -e; } if (e >= d) { q |= 4; e -= d; } if (e >= d >> 1) { q |= 2; e -= d >> 1; } if (e >= d >> 2) q |= 1; code(st, q); b[i >> 1] |= i & 1 ? q << 4 : q; });
  let t = ''; for (const v of b) t += String.fromCharCode(v); return { n: y.length, p: head.p, s: head.s, ima: btoa(t) };
}
function unpack(d) {
  if (d.pcm16) { const p = atob(d.pcm16), x = new Float32Array(p.length >> 1); for (let i = 0; i < x.length; i++) x[i] = ((p.charCodeAt(2 * i) | p.charCodeAt(2 * i + 1) << 8) << 16 >> 16) / 32767; return x; }
  const t = atob(d.ima), st = { p: d.p, s: d.s }, x = new Float32Array(d.n); for (let i = 0; i < d.n; i++) { const c = t.charCodeAt(i >> 1); code(st, i & 1 ? c >> 4 : c & 15); x[i] = st.p / 32767; } return x;
}
// Cleaning for listening: the frequencies of the played notes (fundamentals and overtones) stay; hum, thumps, scraping and metronome clicks are turned down.
// Changes only what is heard. Grading and the recording use the original. Returns, at about 12 kHz, x: the notes alone, live: all the playing with its noises but without the steady hum, dry: the original with only the metronome removed. Playback mixes these.
const QUIET = .045, CLEAN = 2048, CHOP = 256;
function clean(x, sr, notes) {
  const e = new Engine(sr); e.clicks = true; e.rec = []; for (let i = 0; i < x.length; i += 4096) e.push(x.subarray(i, i + 4096)); e.finish(); // same decimation as in the analysis
  const fs = e.fs, y = e.rec, n = y.length, N = CLEAN, H = N / 2 + 1, bw = fs / N, w = hann(N), F = Math.ceil((n + N) / CHOP), out = new Float32Array(n), live = new Float32Array(n), dry = Float32Array.from(y); if (n < N) return { x: dry, live: dry, dry, fs };
  // notes: start, end and the course of the pitch
  const loud = median((notes || e.notes).filter(q => q.p.length > 2 && !q.legato).map(q => q.db)), L = (notes || e.notes).filter(q => q.p.length > 1 && q.db > loud - 20).map(q => { const m = q.m ?? median(q.p.map(v => v[1])); return { t: q.t, end: q.end ?? q.t + .5, m, p: q.p.filter(v => Math.abs(v[1] - m) < 1), j: 0, hard: !q.legato, wild: q.p.length < 5 && Math.max(...q.p.map(v => v[1])) - Math.min(...q.p.map(v => v[1])) > 1 }; }).filter(q => q.m < 60).sort((a, b) => a.t - b.t);
  const re = new Float64Array(N), im = new Float64Array(N);
  const spec = f => { const o = f * CHOP - N / 2; re.fill(0); im.fill(0); for (let i = 0; i < N; i++) { const k = o + i; if (k >= 0 && k < n) re[i] = y[k] * w[i]; } fft(re, im); };
  const mags = []; for (let f = 0; f < F; f++) { spec(f); const m = new Float32Array(H); for (let k = 0; k < H; k++) m[k] = Math.hypot(re[k], im[k]); mags.push(m); }
  // background level by frequency: from moments when no note rings, or otherwise from the quietest ones
  const idle = []; for (let f = 0; f < F; f++) { const t = f * CHOP / fs; if (t > .1 && t < n / fs - .1 && !L.some(q => t > q.t - .1 && t < q.end + .35)) idle.push(f); }
  const pick = idle.length >= 12 ? idle : mags.map((_, f) => f), at = idle.length >= 12 ? .6 : .1, step = Math.max(1, Math.floor(pick.length / 240)), floor = new Float32Array(H);
  for (let k = 0; k < H; k++) { const a = []; for (let i = 0; i < pick.length; i += step) a.push(mags[pick[i]][k]); a.sort((p, q) => p - q); floor[k] = a[Math.floor(a.length * at)]; }
  // end of a note: the analysis ends a note when it gets quiet, but in playback it may ring for as long as its overtones stand out from the background
  const bins = (f, f0) => { const c = [], d = []; for (let h = 1; h <= 8; h++) { const k = Math.round(h * f0 / bw), z = Math.round((h + .5) * f0 / bw); if (z + 1 >= H) break; c.push(Math.max(mags[f][k - 1], mags[f][k], mags[f][k + 1]) / (floor[k] + 1e-9)); d.push(Math.max(mags[f][k - 1], mags[f][k], mags[f][k + 1]) / (mags[f][z] + 1e-9)); } return [c.sort((a, b) => b - a)[2] ?? 0, median(d)]; }; // [stands out from the background, is a note and not noise]
  for (let i = L.length - 1; i >= 0; i--) { const q = L[i], v = []; q.f0 = e.toHz(q.m); for (let f = Math.ceil((q.t + .03) * fs / CHOP); f < F && f * CHOP / fs < Math.max(q.t + .1, q.end - .03); f++) v.push(bins(f, q.f0)[1]); if (v.length && median(v) < 1.8 || q.wild) L.splice(i, 1); } // a scrape for which the analysis guessed a pitch
  L.forEach((q, i) => { const next = L.slice(i + 1).find(v => v.hard && v.t > q.t + .1)?.t ?? n / fs; let f = Math.ceil(q.end * fs / CHOP), z = 0; while (f < F && f * CHOP / fs < next && z < 3) { const [s, v] = bins(f, q.f0); z = s > 3 && v > 2 ? 0 : z + 1; f++; } if (z < 3 || f > q.end * fs / CHOP + 3) q.end = Math.max(q.end, Math.min(next, (f - z) * CHOP / fs)); });
  const tone = Float32Array.from({ length: H }, (_, k) => { const f = k * bw; return (f < 30 ? 0 : f < 38 ? (f - 30) / 8 : 1) * (1 + .5 / (1 + (f / 260) ** 4)) / Math.sqrt(1 + (f / 1500) ** 6); });
  // Metronome: the microphone hears the click and the clock from the speakers. A short, narrow tap that is clearly louder than its neighbouring bands is replaced by what is heard in the same band between the taps.
  const K0 = Math.ceil(1100 / bw), K1 = Math.min(H - 2, Math.floor(3500 / bw)), tock = new Uint8Array(F), top = (f, a, b) => { let v = 0; for (let k = Math.ceil(a / bw); k * bw <= b; k++) v = Math.max(v, mags[f][k]); return v; };
  for (let f = 0; f < F; f++) for (const c of CLICK) { const v = top(f, c * .95, c * 1.05); let q = 0; for (let k = Math.ceil(c * .95 / bw); k * bw <= c * 1.05; k++) q = Math.max(q, floor[k]); if (v > 8 * q && v > 5 * Math.max(top(f, c * .72, c * .78), top(f, c * 1.24, c * 1.3)) && v > 4 * Math.min(top(Math.max(0, f - 14), c * .95, c * 1.05), top(Math.min(F - 1, f + 14), c * .95, c * 1.05))) for (let j = Math.max(0, f - 3); j <= Math.min(F - 1, f + 9); j++) tock[j] = 1; }
  const hush = f => { const c = new Float32Array(H).fill(1), near = []; for (let j = 1; j < 40 && near.length < 8; j++) for (const i of [f - j, f + j]) if (i >= 0 && i < F && !tock[i]) near.push(i); for (let k = K0; k <= K1; k++) { const v = near.length > 2 ? median(near.map(i => mags[i][k])) : 0; c[k] = Math.min(1, Math.max(v, floor[k]) / (mags[f][k] + 1e-12)); } return c; };
  let old = new Float32Array(H).fill(QUIET), old2 = new Float32Array(H).fill(.15); const R = 5, tmp = [];
  for (let f = 0; f < F; f++) {
    const t = f * CHOP / fs, m = mags[f], g = new Float32Array(H).fill(QUIET);
    for (const q of L) { if (q.t > t + .09) break; if (t > q.end + .3) continue;
      while (q.j < q.p.length - 1 && q.p[q.j + 1][0] <= t) q.j++; const f0 = e.toHz(q.p.length ? q.p[q.j][1] : q.m), near = Math.abs(t - q.t) < .1, fade = (t > q.end ? Math.max(0, 1 - (t - q.end) / .3) : t < q.t - .02 ? .5 : 1) * (near ? 1 : Math.min(1, (bins(f, f0)[1] / 2.5) ** 2));
      for (let h = 1; h * f0 < 1450; h++) { const c = h * f0 * Math.sqrt(1 + 6e-5 * h * h), half = Math.max(1.6 * bw, .012 * c), a = Math.max(1, Math.floor((c - 2.2 * half) / bw)), b = Math.min(H - 1, Math.ceil((c + 2.2 * half) / bw)); for (let k = a; k <= b; k++) { const d = Math.abs(k * bw - c) / half, v = fade * (d < 1 ? 1 : Math.max(0, 1 - (d - 1) / 1.2)); if (v > g[k]) g[k] = v; } }
      if (q.hard && Math.abs(t - q.t - .02) < .045) for (let k = 1; k * bw < 900; k++) g[k] = Math.max(g[k], .3); // the start of the pluck stays audible
    }
    const ring = []; for (let k = Math.ceil(35 / bw); k * bw < 700; k++) if (m[k] > 6 * floor[k] && m[k] >= m[k - 1] && m[k] >= m[k + 1] && m[k] > 3 * Math.min(m[k - 4], m[k + 4])) { let z = 0; for (let j = Math.max(0, f - 4); j <= Math.min(F - 1, f + 4); j++) if (mags[j][k] > .6 * m[k] && mags[j][k] < 1.7 * m[k]) z++; if (z >= 7) ring.push(k); }
    if (ring.length > 1) for (const k of ring) for (let j = -2; j <= 2; j++) g[k + j] = Math.max(g[k + j], j * j < 4 ? .7 : .35); // a steadily ringing string is heard, even if the analysis did not count it as a note
    const fresh = L.some(q => t > q.t - .06 && t < q.t + .13);
    for (let k = 1; k < H; k++) {
      if (g[k] > QUIET) { const s = Math.max(0, 1 - (1.4 * floor[k] / (m[k] + 1e-12)) ** 2); g[k] *= Math.max(.12, Math.sqrt(s)); // the steady hum is removed under the notes too
        if (!fresh && g[k] > .2) { tmp.length = 0; for (let j = Math.max(0, f - R); j <= Math.min(F - 1, f + R); j++) tmp.push(mags[j][k]); tmp.sort((a, b) => a - b); const mid = tmp[tmp.length >> 1]; if (m[k] > 1.6 * mid) g[k] *= Math.max(.1, 1.6 * mid / m[k]); } } // a thump during a note: press the momentary peak down
      g[k] = Math.max(QUIET, g[k], old[k] * .55);
    }
    const l = new Float32Array(H).fill(.15); for (let k = 1; k < H - 1; k++) { const a = (m[k - 1] + m[k] + m[k + 1]) / 3, b = (floor[k - 1] + floor[k] + floor[k + 1]) / 3; l[k] = Math.max(.15, g[k], old2[k] * .6, Math.sqrt(Math.max(0, 1 - (1.6 * b / (a + 1e-12)) ** 2))); }
    old = g; old2 = l; const c = tock[f] ? hush(f) : null;
    if (c) { spec(f); for (let k = 0; k < H; k++) { const v = 1 - c[k]; re[k] *= v; im[k] *= v; if (k && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; } } for (let i = 0; i < N; i++) im[i] = -im[i]; fft(re, im); const o = f * CHOP - N / 2; for (let i = 0; i < N; i++) if (o + i >= 0 && o + i < n) dry[o + i] -= re[i] * w[i] / N / (.375 * N / CHOP); }
    spec(f); for (let k = 0; k < H; k++) { const v = g[k] * tone[k] * (c ? c[k] : 1), u = l[k] * tone[k] * (c ? c[k] : 1), a = re[k], b = im[k]; re[k] = v * a - u * b; im[k] = v * b + u * a; if (k && k < N / 2) { re[N - k] = v * a + u * b; im[N - k] = u * a - v * b; } } // two real signals in one transform
    for (let i = 0; i < N; i++) im[i] = -im[i]; fft(re, im); const o = f * CHOP - N / 2; for (let i = 0; i < N; i++) { const k = o + i; if (k >= 0 && k < n) { const c = w[i] / N / (.375 * N / CHOP); out[k] += re[i] * c; live[k] -= im[i] * c; } }
  }
  return { x: out, live, dry, fs };
}
// The tuner reading is taken only from the steady middle of a note. Readings wait 0.3 s, and if the string is damped in that time they are dropped, so damping does not move the meter.
class Tuner {
  constructor() { this.at = -1; this.ring = false; this.lo = 0; this.peak = -99; this.L = []; this.wait = []; this.good = []; this.hz = null; }
  start(t, l) { this.ring = true; this.t0 = t; this.peak = l; this.wait = []; this.good = []; this.odd = 0; }
  end(l) { this.ring = false; this.lo = l; this.wait = []; }
  push(f) { // returns true when this.hz is a new reliable reading
    this.at = f.t; const L = this.L; L.push({ t: f.t, db: f.db }); while (L[0].t < f.t - .45) L.shift();
    const top = (a, b) => { let m = -120; for (const q of L) if (q.t > a && q.t <= b) m = Math.max(m, q.db); return m; }, now = top(f.t - .08, f.t), was = top(f.t - .38, f.t - .3);
    if (!this.ring) { this.lo = Math.min(this.lo, now); if (f.on && now > this.lo + 8) this.start(f.t, now); return false; }
    if (now > was + 6 && f.t > this.t0 + .4) this.start(f.t, now); // a new pluck on top
    this.peak = Math.max(this.peak, now); if (!f.on || now < this.peak - 22 || f.t > this.t0 + .55 && now < was - 7) { this.end(now); return false; }
    if (f.hz && f.clar > .9 && f.t > this.t0 + .15) this.wait.push({ t: f.t, hz: f.hz }); let fresh = false;
    while (this.wait.length && this.wait[0].t < f.t - .3) {
      const { hz } = this.wait.shift(), g = this.good; if (g.length && Math.abs(Math.log2(hz / g[g.length - 1])) > .06) { if (++this.odd < 5) continue; g.length = 0; } // a single stray reading does not move the meter, a new note does
      this.odd = 0; g.push(hz); if (g.length > 17) g.shift(); if (g.length > 5) { const s = [...g].sort((a, b) => a - b), k = s.length >> 2; this.hz = s.slice(k, s.length - k).reduce((a, b) => a + b) / (s.length - 2 * k); fresh = true; }
    }
    return fresh;
  }
}
root.Bass = { Tuner, pack, unpack, autoGain, boost, clean, CLICK, clickShape, ClickEar, Engine, NAMES, SCALES, noteName, toHz, toMidi };
})(typeof window === 'undefined' ? globalThis : window);
