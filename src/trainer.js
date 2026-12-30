// Riff trainer: aligns the played notes with the riff, grades the attempt and decides the next step.
// No DOM dependencies: the same code runs in the browser and in Node.
(function (root) {
const { noteName } = root.Bass, OPEN = { E: 28, A: 33, D: 38, G: 43 };
const med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
// note: string+fret, start in beats, length in beats
const N = str => str.trim().split(/\s+/).map(q => { const [p, b, d] = q.split('/'), s = p[0], f = +p.slice(1); return { s, f, midi: OPEN[s] + f, b: +b, d: +d }; });
const RIFFS = [
  { id: 'seven', name: 'Seven Nation Army', by: 'The White Stripes', bpm: 124, beats: 8, train: 'tight rhythm, full length on long notes, open strings between fretted notes', notes: N('A7/0/1.5 A7/1.5/.5 G0/2/.75 A7/2.75/.75 D0/3.5/.5 E8/4/2 E7/6/2') },
  { id: 'dust', name: 'Another One Bites the Dust', by: 'Queen', bpm: 110, beats: 8, train: 'rests, muting, short clean notes', notes: N('E0/0/.5 E0/1/.5 E0/2/.5 E0/3.75/.25 E0/4/.4 E0/4.5/.4 E3/5/.4 E0/5.5/.25 A0/5.75/.5') },
  { id: 'smoke', name: 'Smoke on the Water', by: 'Deep Purple', bpm: 112, beats: 16, train: 'clean note changes, rests', notes: N('E3/0/.9 A1/1/.9 A3/2/1.4 E3/3.5/.9 E6/4.5/.9 A4/5.5/.5 A3/6/1.8 E3/8/.9 A1/9/.9 A3/10/1.4 A1/11.5/.9 E3/12.5/2') },
  { id: 'under', name: 'Under Pressure', by: 'Queen and David Bowie', bpm: 114, beats: 4, train: 'fast repeats, muting, an exact rest', notes: N('A5/0/.5 A5/.5/.5 A5/1/.5 A5/1.5/.25 A5/1.75/.25 A5/2/.5 A0/2.5/.5') },
  { id: 'without', name: 'With or Without You', by: 'U2', bpm: 110, beats: 16, train: 'even eighth notes, quiet position shifts', notes: ['A5', 'E5', 'A2', 'E3'].flatMap((p, k) => N(Array.from({ length: 8 }, (_, i) => `${p}/${k * 4 + i * .5}/.5`).join(' '))) },
  { id: 'feel', name: 'Feel Good Inc.', by: 'Gorillaz', bpm: 139, beats: 16, train: 'syncopation, notes that land between the beats, long held notes', notes: N('E0/0/.9 E0/1.5/.45 E2/2/.45 E3/2.5/.9 A3/3.5/.9 A2/4.5/3 A0/8/.9 A0/9.5/.45 A3/10/.45 A2/10.5/.9 E3/11.5/.9 E0/12.5/2.5') },
  { id: 'sunshine', name: 'Sunshine of Your Love', by: 'Cream', bpm: 116, beats: 8, train: 'heavy groove, playing off the beat, the blues scale', notes: N('A5/0/.45 A5/.5/.45 A3/1/.45 D0/1.5/.6 A0/2.5/.6 E4/3.5/.6 E3/4.5/.7 D0/5.5/.45 D3/6/.9 A5/7/.9') },
  { id: 'money', name: 'Money', by: 'Pink Floyd', bpm: 120, beats: 7, bar: 7, train: 'counting to seven, big string jumps, shuffle feel', notes: N('A2/0/.8 G4/1/.6 D4/1.67/.3 A2/2/.8 E2/3/.8 A0/4/.8 A2/5/.6 A2/5.67/.3 D0/6/.8') },
  { id: 'comeas', name: 'Come As You Are', by: 'Nirvana', bpm: 120, beats: 10, loop: 8, train: 'crossing between two strings, even eighth notes, half-step moves', notes: N('E0/.5/.45 E0/1/.45 E1/1.5/.45 E2/2/.9 A0/3/.45 E2/3.5/.45 A0/4/.45 E2/4.5/.45 E2/5/.45 E1/5.5/.45 E0/6/.45 A2/6.5/.45 E0/7/.45 E0/7.5/.9 A2/8.5/.45') },
  { id: 'together', name: 'Come Together', by: 'The Beatles', bpm: 83, beats: 8, train: 'reaching across all four strings, quick sixteenth notes, long held notes', notes: N('E10/0/.45 E10/.5/.45 A12/1/.25 G10/1.25/.25 D12/1.5/1.4 D0/4/.45 D0/4.5/.45 A12/5/.25 G10/5.25/.25 D12/5.5/1.4') },
  { id: 'chameleon', name: 'Chameleon', by: 'Herbie Hancock', bpm: 108, beats: 8, train: 'jazz-funk, chromatic walk-ups, syncopated sixteenth notes', notes: N('E3/.5/.45 E4/1/.45 E5/1.5/.45 E6/2/.7 D6/2.75/.25 D8/3.5/.45 E8/4.5/.45 E9/5/.45 E10/5.5/.45 E11/6/.7 D8/6.75/.25 G6/7.5/.45') },
  { id: 'allblues', name: 'All Blues', by: 'Miles Davis', bpm: 138, beats: 12, bar: 3, train: 'jazz in 6/8, one click is an eighth note, smooth rocking lines, long roots', notes: N('E3/0/2.8 D0/3/.9 D2/4/.9 D0/5/.9 D3/6/2.8 D0/9/.9 D2/10/.9 D0/11/.9') },
  { id: 'sowhat', name: 'So What', by: 'Miles Davis', bpm: 136, beats: 16, train: 'jazz, the bass plays the melody like a solo, swing eighth notes, long rests', notes: N('D0/0/.9 A0/1/.6 E7/1.67/.3 E8/2/.6 D0/2.67/.3 A7/3/.6 E8/3.67/.3 D0/4/.9 D0/8/.9 A0/9/.6 E7/9.67/.3 E8/10/.6 D0/10.67/.3 A7/11/.6 E8/11.67/.3 D0/12/.6 A0/12.67/1.2') },
  { id: 'hysteria', name: 'Hysteria', by: 'Muse', bpm: 93, beats: 16, train: 'alternative rock, nonstop sixteenth notes, open strings against high notes, stamina', notes: N('A0/0/.23 A0/.25/.23 D7/.5/.23 A0/.75/.23 G0/1/.23 D7/1.25/.23 A0/1.5/.23 G0/1.75/.23 A0/2/.23 A7/2.25/.23 A0/2.5/.23 A8/2.75/.23 A8/3/.23 E12/3.25/.23 D0/3.5/.23 E12/3.75/.23 E0/4/.23 E0/4.25/.23 E12/4.5/.23 E0/4.75/.23 D0/5/.23 E12/5.25/.23 E0/5.5/.23 G0/5.75/.23 E0/6/.23 E12/6.25/.23 E0/6.5/.23 G0/6.75/.23 G0/7/.23 E12/7.25/.23 G0/7.5/.23 A12/7.75/.23 D0/8/.23 D0/8.25/.23 D12/8.5/.23 D0/8.75/.23 D10/9/.23 D12/9.25/.23 D0/9.5/.23 D10/9.75/.23 D0/10/.23 D10/10.25/.23 D9/10.5/.23 D0/10.75/.23 D9/11/.23 D8/11.25/.23 D0/11.5/.23 D8/11.75/.23 D7/12/.23 A0/12.25/.23 G0/12.5/.23 A0/12.75/.23 G0/13/.23 D7/13.25/.23 A0/13.5/.23 G0/13.75/.23 A0/14/.23 A7/14.25/.23 A0/14.5/.23 A8/14.75/.23 A8/15/.23 A7/15.25/.23 D0/15.5/.23 A7/15.75/.23') },
  { id: 'goodtimes', name: 'Good Times', by: 'Chic', bpm: 111, beats: 16, train: 'disco, tight rests, a walk up the scale, sixteenth notes off the beat', notes: N('E0/0/.5 E0/1/.5 E0/2/.5 E0/3.75/.25 E0/4.25/.25 E2/4.5/.45 E3/5/.45 A0/5.5/.45 A2/6/.45 A4/6.5/.45 D0/7/.45 D2/7.5/.23 A0/7.75/.23 A0/9/.5 A0/10/.5 A0/11.75/.25 A0/12.25/.23 D4/12.5/.23 A0/12.75/.23 G0/13/.45 D4/13.5/.45 A0/14/.7 E0/14.75/.23 A0/15/.23 E0/15.25/.23 E2/15.5/.23 E3/15.75/.23') },
  { id: 'sandman', name: 'Enter Sandman', by: 'Metallica', bpm: 123, beats: 18, loop: 16, train: 'metal, starting ahead of the beat, big jumps across three strings', notes: N('E0/.5/.9 D2/1.5/.45 G0/2/.45 A1/2.5/.45 A0/3/.9 D2/4/.45 E0/4.5/.9 D2/5.5/.45 G0/6/.45 A1/6.5/.45 A0/7/.9 D2/8/.45 E0/8.5/.9 D2/9.5/.45 G0/10/.45 A1/10.5/.45 A0/11/.9 E0/12/.45 E3/12.5/.9 E0/13.5/.45 E2/14/.45 E0/14.5/.45 E2/15/.45 E3/15.5/.45 E2/16/.45 E0/16.5/1.4') },
  { id: 'birds', name: 'Three Little Birds', by: 'Bob Marley', bpm: 74, beats: 16, train: 'reggae, deep round notes, leaving space, relaxed timing', notes: N('E5/0/.45 E5/.5/.45 E5/1/.9 A7/2.5/.45 E9/3/.45 A7/3.5/.45 A0/4/.23 A0/4.25/.45 A0/4.75/.23 A0/5/.9 A7/6.5/.45 E9/7/.45 A7/7.5/.45 D0/8/.45 D0/8.5/.45 D0/9/.9 D7/10.5/.45 A9/11/.45 D7/11.5/.45 A0/12/.23 A0/12.25/.45 A0/12.75/.23 A0/13/.9 A7/14.5/.45 E9/15/.45 A7/15.5/.45') },
  { id: 'stand', name: 'Stand By Me', by: 'Ben E. King', bpm: 118, beats: 32, train: 'soul, a whole chord cycle, long rests, small slides between chords', notes: N('D7/0/.95 D7/1.5/.45 A7/3/.45 D6/3.5/.45 D7/4/.95 D7/5.5/.45 D7/7/.45 D6/7.5/.45 A9/8/.95 A9/9.5/.45 A7/11/.95 A9/12/.95 A9/13.5/.45 A9/15/.45 A7/15.5/.45 D0/16/.95 D0/17.5/.45 D0/19/.45 A9/19.5/.45 A7/20/.95 A7/21.5/.45 A7/23/.45 D6/23.5/.45 D7/24/.95 D7/25.5/.45 A7/27/.45 D6/27.5/.45 D7/28/.95 D7/29.5/.45 A7/31/.45 D6/31.5/.45') },
  { id: 'psycho', name: 'Psycho Killer', by: 'Talking Heads', bpm: 123, beats: 24, train: 'new wave, a driving short pulse, then a jump into the chorus', notes: N('E5/0/.6 E5/1/.6 E5/2/.6 E5/3/.6 E5/4/.6 E5/5/.6 E5/6/.45 E0/6.5/.45 E3/7/.9 D3/8/.9 D0/9/.45 A3/9.5/.45 D3/10/.9 D0/11/.45 A3/11.5/.45 G0/12/.9 D2/13/.45 D0/13.5/.45 G0/14/.9 D2/15/.45 D0/15.5/.45 A0/16/.6 A0/17/.45 E3/17.5/.45 A0/18/.6 A0/19/.45 E3/19.5/.45 A0/20/.6 A0/21/.45 E3/21.5/.45 E5/22/.6 E5/23/.9') },
  { id: 'teen', name: 'Smells Like Teen Spirit', by: 'Nirvana', bpm: 116, beats: 8, train: 'grunge, short sixteenth pushes, moving one shape along the neck', notes: N('E1/0/.7 E1/.75/.22 E1/1/.9 A1/2.25/.22 A1/2.5/.45 A1/3/.45 A3/3.5/.45 E4/4/.7 E4/4.75/.22 E4/5/.9 A4/6.25/.22 A4/6.5/.45 A4/7/.45 A3/7.5/.45') },
  { id: 'zombie', name: 'Zombie', by: 'The Cranberries', bpm: 84, beats: 16, train: 'alternative rock, steady eighth notes, four roots with small turns', notes: N('E0/0/.45 E0/.5/.45 E0/1/.45 E0/1.5/.23 E0/1.75/.23 E0/2/.45 E0/2.5/.45 E3/3/.45 E0/3.5/.45 A3/4/.45 A3/4.5/.45 A3/5/.45 A3/5.5/.23 A3/5.75/.23 A3/6/.45 A3/6.5/.45 D0/7/.45 A3/7.5/.45 E3/8/.45 E3/8.5/.45 E3/9/.45 E3/9.5/.23 E3/9.75/.23 E3/10/.45 E3/10.5/.45 A0/11/.45 E3/11.5/.45 E2/12/.45 E2/12.5/.45 E2/13/.45 E2/13.5/.23 E2/13.75/.23 E2/14/.45 E3/14.5/.45 E2/15/.45 E3/15.5/.45') },
  { id: 'moon', name: 'Walking on the Moon', by: 'The Police', bpm: 146, beats: 16, train: 'reggae rock, letting long notes ring, counting the space', notes: N('A3/0/.9 A3/1/.45 D0/1.5/6.4 D3/8/.9 D2/9/.45 A3/9.5/6.4') },
  { id: 'rocknroll', name: 'I Love Rock \'n\' Roll', by: 'Joan Jett', bpm: 94, beats: 8, train: 'rock, two hits and a rest, open strings, a push into the next bar', notes: N('E0/0/.45 E0/.5/.45 E0/2/.45 E0/2.5/.45 E3/3.5/.45 A0/4/.45 A0/4.5/.45 A2/6/.45 A2/6.5/.45 E3/7.5/.45') },
  { id: 'backblack', name: 'Back in Black', by: 'AC/DC', bpm: 92, beats: 16, train: 'hard rock, tight rests, sixteenth note pushes, a climbing ending', notes: N('E0/0/.9 D0/1.5/.23 D0/1.75/.23 D0/2/.9 E9/3.5/.23 E9/3.75/.23 E9/4/.9 E0/8/.9 D0/9.5/.23 D0/9.75/.23 D0/10/.9 E9/11.5/.23 E9/11.75/.23 E9/12/.9 E7/13/.23 E4/13.25/.45 E7/13.75/.23 A0/14/.45 E7/14.5/.23 E6/14.75/.45 E7/15.25/.23 E7/15.5/.45') },
  { id: 'mygirl', name: 'My Girl', by: 'The Temptations', bpm: 105, beats: 8, train: 'soul, three warm notes, an off-beat second note', notes: N('A3/0/1.4 A3/1.5/1.4 G0/3/.9 A3/4/1.4 A3/5.5/1.4 G0/7/.9') },
  { id: 'chain', name: 'The Chain', by: 'Fleetwood Mac', bpm: 152, beats: 16, train: 'rock, the famous outro line, long notes against a quick walk', notes: N('A0/0/2.9 A0/3/.45 A2/3.5/.45 A3/4/.9 A2/5/.45 A0/5.5/.45 E3/6/.45 A0/6.5/.45 A2/7/.9 E0/8/6.8 E2/15/.9') },
  { id: 'downunder', name: 'Down Under', by: 'Men at Work', bpm: 107, beats: 16, train: 'reggae rock, short muted quarter notes, a steady pulse, verse and chorus', notes: N('E7/0/0.5 E7/1/0.5 A0/2/0.5 A0/3/0.5 E7/4/0.5 E7/5/0.5 E3/6/0.5 A0/7/0.5 D0/8/0.5 D0/9/0.5 A0/10/0.5 A0/11/0.5 A2/12/0.5 A2/13/0.5 E3/14/0.5 E5/15/0.5') },
  { id: 'dreams', name: 'Dreams', by: 'Fleetwood Mac', bpm: 120, beats: 8, train: 'soft rock, two notes, the same rhythm every bar, a push before the next bar', notes: N('E1/0/.9 E1/1.5/.45 E1/2/.9 E1/3.5/.45 E3/4/.9 E3/5.5/.45 E3/6/.9 E3/7.5/.45') },
  { id: 'forest', name: 'A Forest', by: 'The Cure', bpm: 162, beats: 16, train: 'post-punk, fast pairs, a pick-up note before each pair, stamina', notes: N('E5/0/.45 E5/0.5/.45 E3/1.5/.45 A0/2/.45 A0/2.5/.45 A0/3.5/.45 A3/4/.45 A3/4.5/.45 A0/5.5/.45 A3/6/.45 A3/6.5/.45 E0/7.5/.45 E1/8/.45 E1/8.5/.45 E0/9.5/.45 E1/10/.45 E1/10.5/.45 A3/11.5/.45 D0/12/.45 D0/12.5/.45 A3/13.5/.45 D0/14/.45 D0/14.5/.45 E3/15.5/.45') },
  { id: 'lonely', name: 'Owner of a Lonely Heart', by: 'Yes', bpm: 125, beats: 8, train: 'eighties rock, a climb from one string to the next, off-beat hits, exact rests', notes: N('A0/0/.9 A2/1.5/.45 A3/2/.9 D0/3/.45 D0/3.5/.45 E3/4.5/.45 E3/5/.9') },
  { id: 'letsgroove', name: 'Let\'s Groove', by: 'Earth, Wind & Fire', bpm: 125, beats: 8, train: 'disco funk, off-beat turns, quick changes between open and fretted notes', notes: N('E0/0/1.2 E3/1.5/.45 A0/2/.45 E3/2.5/.45 E2/3.5/.9 A2/5/.7 A0/6/.45 A2/6.5/.9') },
  { id: 'heels', name: 'Head Over Heels', by: 'Tears for Fears', bpm: 95, beats: 8, train: 'new wave, a melodic verse line, eighth notes, a walk down with open strings', notes: N('A0/0/.9 E7/1/.45 A0/1.5/.45 E9/2/.45 A0/2.5/.45 A0/3/.45 A0/3.5/.45 G0/4/.45 A9/4.5/.45 A7/5/.45 D0/5.5/.45 A7/6/.9 G0/7/.45 D7/7.5/.45') },
  { id: 'lagrange', name: 'La Grange', by: 'ZZ Top', bpm: 162, beats: 8, train: 'blues rock, shuffle feel, long and short notes in turns, stamina', notes: N('A0/0/.6 A0/0.67/.28 A0/1/.6 A0/1.67/.28 A0/2/.6 A0/2.67/.28 A0/3/.6 A0/3.67/.28 A0/4/.6 A0/4.67/.28 A0/5/.6 A0/5.67/.28 E8/6/.9 D0/7/.6 E8/7.67/.28') },
  // Exercises: familiar basic movements (spider, octave jumps, arpeggios in three, walking blues), notes put together for this app
  { id: 'spider', drill: true, name: 'The Spider', by: 'Easy exercise', bpm: 100, beats: 8, train: 'one finger per fret, a new string on every beat, across the neck and back', notes: N('E5/0/.9 A6/1/.9 D7/2/.9 G8/3/.9 G5/4/.9 D6/5/.9 A7/6/.9 E8/7/.9') },
  { id: 'octaves', drill: true, name: 'Disco Octaves', by: 'Easy exercise', bpm: 104, beats: 8, train: 'one hand shape, skipping over a string, moving the shape down the neck', notes: N('E5/0/.45 D7/.5/.45 E5/1/.45 D7/1.5/.45 E3/2/.45 D5/2.5/.45 E3/3/.45 D5/3.5/.45 E1/4/.45 D3/4.5/.45 E1/5/.45 D3/5.5/.45 E3/6/.45 D5/6.5/.45 E3/7/.9') },
  { id: 'waltz', drill: true, name: 'Arpeggio Waltz', by: 'Harder exercise', bpm: 132, beats: 24, bar: 3, train: 'counting to three, chord notes up and down, four chords inside four frets', notes: N('A3/0/.9 D2/1/.9 D5/2/.9 G5/3/.9 D5/4/.9 D2/5/.9 A2/6/.9 A5/7/.9 D4/8/.9 G4/9/.9 D4/10/.9 A5/11/.9 E5/12/.9 A3/13/.9 D2/14/.9 G2/15/.9 D2/16/.9 A3/17/.9 E3/18/.9 A2/19/.9 A5/20/.9 D5/21/.9 A5/22/.9 A2/23/.9') },
  { id: 'walk', drill: true, name: 'Walking Blues', by: 'Harder exercise', bpm: 120, beats: 16, train: 'jazz walking, a steady quarter note, half steps that lead into the next chord', notes: N('E5/0/.9 A4/1/.9 A7/2/.9 A6/3/.9 A5/4/.9 D4/5/.9 D7/6/.9 D6/7/.9 D7/8/.9 D5/9/.9 A7/10/.9 A8/11/.9 A7/12/.9 A5/13/.9 E7/14/.9 E4/15/.9') },
];
// A riff many times in a row. loop = length of the cycle in beats, if shorter than beats: then the riff's last note already rings at the start of the next round and replaces its first note.
const loopOf = r => r.loop || r.beats, seam = r => r.notes.findIndex(q => q.b + loopOf(r) > r.notes[r.notes.length - 1].b + .01);
function repeat(r, n) {
  const out = r.notes.map((q, i) => ({ ...q, n: i })); for (let k = 1; k < n; k++) out.push(...r.notes.map((q, i) => ({ ...q, n: i, b: q.b + k * loopOf(r), again: k + 1 })).slice(seam(r)));
  return out.map((q, i) => { const e = out[i + 1]; return e && q.b + q.d > e.b + .01 ? { ...q, d: Math.round((e.b - q.b - .05) * 100) / 100 } : q; });
}
const nm = m => noteName(m).replace(/-?\d+$/, '');

// Played notes as exact pitches; one pluck that was detected in two halves is joined
const fresh = n => !n.legato && !(n.rise < 4.5); // a real new pluck raises the level clearly (over 12 dB on real recordings), a finger touch or an after-ring does not
function heard(engine, from, minGap) {
  const out = [];
  const lvl = med(engine.notes.filter(n => n.t >= from && !n.legato).map(n => n.db)); // drop quiet after-rings
  for (const n of engine.notes) {
    if (n.t < from || n.db < lvl - (n.legato && (n.till ?? n.end) - n.t < .6 ? 12 : 16)) continue; const m = n.m ?? (n.p.length >= 3 ? med(n.p.map(q => q[1])) : null), age = (n.end ?? engine.time) - n.t, end = n.fin ?? n.end ?? n.damp ?? engine.time, till = n.till ?? engine.time;
    if (m === null && (!n.done || n.db < lvl - 8)) continue; if (m > 58) continue; // a metronome tick, outside the range of the riffs
    const l = out[out.length - 1], same = l && m !== null && l.m !== null && Math.abs(((m - l.m) % 12 + 18) % 12 - 6) < .5;
    if (same && n.t - l.t < minGap) { l.end = end; l.till = till; l.done = n.done; l.buzz = n.buzz && n.end - n.t > .3; continue; }
    out.push({ db: n.db, rise: n.rise, t: n.t, end, till, m, done: n.done || !!n.damp || n.fin !== undefined, ghost: n.ghost, buzz: n.buzz, legato: n.legato, poly: n.poly || [], age, alt: n.alt });
  }
  return out;
}
const AGAIN = 1.5; // dB: how much a ringing note must get louder for a weak onset to be the same note plucked again
const dist = (m, e, off) => { if (m === null) return 99; const d = m - off / 100 - e; return Math.min(Math.abs(d), Math.abs(d - 12), Math.abs(d + 12)); };

// Which string a heard note is drawn on: first the expected place, then an open string, then the string of the expected note
function spot(m, near) {
  const r = Math.round(m); for (const q of near) if ((r - q.midi) % 12 === 0 && Math.abs(r - q.midi) <= 12) return { s: q.s, f: q.f };
  for (const s of 'EADG') if (OPEN[s] === r) return { s, f: 0 };
  const order = [near[0]?.s, ...'EADG'].filter(Boolean); for (const s of order) { const f = r - OPEN[s]; if (f >= 0 && f <= 14) return { s, f }; }
  return { s: r < 33 ? 'E' : 'G', f: null };
}

// A round at a fixed tempo: time t0 of beat 0 and beat length k in seconds. Also works in the middle of a round.
function evalGrid(engine, exp, t0, k, now = engine.time, again = 0, cap = .35) {
  const w = engine.warp || (t => t); // takes the pieces lost by the microphone out of the times (ClickEar)
  const gaps = exp.slice(1).map((e, i) => e.b - exp[i].b), end = exp[exp.length - 1].b + exp[exp.length - 1].d, W = Math.min(1, Math.max(.6, .3 / k));
  const obs = heard(engine, t0 - .5 * k, Math.min(.24, .6 * Math.min(...gaps) * k)).filter(n => n.t < t0 + (end + .4) * k).map(n => ({ ...n, b: (w(n.t) - t0) / k, eb: (w(n.end) - t0) / k })), O = obs.length, E = exp.length;
  let best = null;
  for (const off of new Set([engine.offset, 0, -50, 45])) {
    const S = Array.from({ length: O + 1 }, () => new Float64Array(E + 1)), B = Array.from({ length: O + 1 }, () => new Uint8Array(E + 1));
    for (let j = 1; j <= E; j++) { S[0][j] = -.3 * j; B[0][j] = 2; } for (let i = 1; i <= O; i++) { S[i][0] = S[i - 1][0] - .2; B[i][0] = 3; }
    for (let i = 1; i <= O; i++) for (let j = 1; j <= E; j++) {
      const o = obs[i - 1], d = Math.abs(o.b - exp[j - 1].b), ok = dist(o.m, exp[j - 1].midi, off) <= .5 || o.alt !== undefined && dist(o.alt, exp[j - 1].midi, off) <= .5, a = S[i - 1][j - 1] + (d > W ? -9 : ok ? 1 - .5 * d / W : o.m !== null && d < .5 * W ? -.35 : -9), b = S[i][j - 1] - .3, c = S[i - 1][j] - .2;
      S[i][j] = Math.max(a, b, c); B[i][j] = S[i][j] === a ? 1 : S[i][j] === b ? 2 : 3;
    }
    if (!best || S[O][E] > best.score + (Math.abs(off) >= 45 && off !== engine.offset ? 1.5 : .01)) /* half a step only when the whole bass is clearly tuned that way; otherwise a wrong fret would pass as right */ best = { score: S[O][E], S, B, off };
  }
  const map = Array(E).fill(null), extra = []; let i = O, j = E;
  while (i > 0 || j > 0) { const b = best.B[i][j]; if (b === 1) { map[j - 1] = i - 1; i--; j--; } else if (b === 2) j--; else { extra.push(i - 1); i--; } }
  map.forEach((o, i) => { const n = obs[o]; if (n?.alt !== undefined && dist(n.m, exp[i].midi, best.off) > .5 && dist(n.alt, exp[i].midi, best.off) <= .5) n.m = n.alt; }); // the old note rings underneath, and the new one is exactly the expected note
  for (const o of [...extra].sort((a, b) => a - b)) { const n = obs[o], q = obs[o - 1]; if (q && q.m !== null && (n.m === null ? n.db < q.db : !fresh(n) && Math.abs(n.m - q.m) < .6) && n.t - q.till < .06) { if (n.t - q.end < .06) { q.end = n.end; q.eb = n.eb; q.done = n.done; } q.till = n.till; n.tail = true; } } // the same pluck is still ringing
  for (const o of extra.filter(o => obs[o].tail).sort((a, b) => a - b)) { let i = o - 1; while (i >= 0 && obs[i].tail) i--; if (i >= 0 && obs[o].t - obs[i].end < .06) { obs[i].eb = Math.max(obs[i].eb, obs[o].eb); obs[i].end = Math.max(obs[i].end, obs[o].end); obs[i].done = obs[o].done; } }
  map.forEach((o, i) => { // a note shorter than 0.16 s was in place, but there was no time to hear its pitch: not the player's mistake
    const e = exp[i]; if (o !== null || e.d * k >= .16) return; const at = t => Math.abs((w(t) - t0) / k - e.b) * k < .07;
    const q = extra.findIndex(j => !obs[j].tail && obs[j].m === null && at(obs[j].t)), z = q < 0 && engine.noises.find(n => at(n.t) && n.db > med(obs.map(o => o.db)) - 12); if (q < 0 && !z) return;
    if (z) obs.push({ db: z.db, t: z.t, end: z.t + e.d * k, till: z.t + e.d * k, done: true, legato: false, poly: [], b: e.b, eb: e.b + e.d }); map[i] = z ? obs.length - 1 : extra.splice(q, 1)[0]; obs[map[i]].m = e.midi + best.off / 100;
  });
  exp.forEach((e, i) => { // the same note again: the string still rings, so a quiet pluck does not show as its own note, but the level rises at exactly the right moment
    const p = i && map[i] === null && exp[i - 1].midi === e.midi && map[i - 1] !== null ? obs[map[i - 1]] : null; if (!p || dist(p.m, e.midi, best.off) > .5) return;
    const s = engine.soft?.filter(s => s.up >= AGAIN && s.t - p.t > .12 && s.t < p.till + .05 && Math.abs(w(s.t) - t0 - e.b * k) < .12).sort((a, b) => b.up - a.up)[0]; if (!s) return;
    const b = (w(s.t) - t0) / k; map[i] = obs.push({ ...p, t: s.t, b, poly: [], buzz: false, tail: false }) - 1; if (s.t < p.end) { p.end = s.t; p.eb = b; } p.done = true;
  });
  const nowB = (now - t0) / k, R = { exp, faults: [], marks: [], state: Array(E).fill(''), hits: 0, bpm: 60 / k, spread: 0 }, name = m => nm(Math.round(m - best.off / 100)), dev = [];
  map.forEach((o, i) => { if (o !== null && dist(obs[o].m, exp[i].midi, best.off) <= .5) dev.push(obs[o].b - exp[i].b); });
  const mid = dev.length >= 3 ? med(dev) : 0, shift = Math.sign(mid) * Math.min(Math.abs(mid), (again ? .3 * cap : cap) / k); // a small steady delay comes from the device, not from the player
  if (!again && Math.abs(shift) * k > .06) { const q = evalGrid(engine, exp, t0 + shift * k, k, now, 1, cap); q.shift += shift * k; q.applied += shift * k; return q; } // remove the steady delay and align again
  R.shift = mid * k; R.applied = shift * k; R.synced = cap < .2; /* the metronome's delay has been measured: the remaining delay is the player's */ const near = b => [...exp].sort((x, y) => Math.abs(x.b - b) - Math.abs(y.b - b)).slice(0, 2), idx = b => exp.reduce((a, e, i) => e.b <= b + .1 ? i : a, 0), used = [], loud = med(obs.filter(o => o.m !== null).map(o => o.db));
  map.forEach((o, i) => {
    const e = exp[i]; if (o === null) { if (nowB > e.b + W + .15 / k) { R.state[i] = 'miss'; R.faults.push({ i, type: 'miss' }); R.marks.push({ i, kind: 'miss', s: e.s, f: e.f, b: e.b, d: e.d }); } return; }
    const n = obs[o], b = n.b - shift, len = Math.max(.1, n.eb - n.b);
    if (dist(n.m, e.midi, best.off) > .5) { R.state[i] = 'wrong'; R.faults.push({ i, type: 'wrong', got: name(n.m) }); R.marks.push({ i, kind: 'wrong', ...spot(n.m - best.off / 100, [e]), b, d: len, got: name(n.m) }); return; }
    R.hits++; R.state[i] = 'hit'; used.push([i, n]); const d = b - e.b, off = Math.abs(d) > Math.max(.22, .09 / k); R.spread += d * d; let kind = 'ok';
    if (off) { kind = d > 0 ? 'late' : 'early'; R.faults.push({ i, type: kind }); }
    R.marks.push({ i, kind, s: e.s, f: e.f, b, d: Math.min(len, 4), db: n.db, end: n.done ? b + len : null, cents: (((n.m - e.midi + 6) % 12 + 12) % 12 - 6) * 100 - best.off });
    const next = exp[i + 1]?.b ?? Infinity, stop = e.b + e.d, gap = next - stop, over = Math.min(b + len, next) - stop, held = `held ${len.toFixed(1)} of ${e.d.toFixed(1)} beats`;
    if (e.d >= .8 && n.done && len < .5 * e.d && len * k < 1.2) { R.faults.push({ i, type: 'short', held }); R.marks.push({ i, kind: 'short', held, s: e.s, f: e.f, b: b + len, d: Math.max(.2, stop - b - len) }); }
    if (gap >= .4 && gap < 99 && over > .6 * gap && over * k > .15) { R.faults.push({ i, type: 'long', held }); R.marks.push({ i, kind: 'long', held, s: e.s, f: e.f, b: stop, d: over }); } // rang over the rest
    if (n.buzz) { R.faults.push({ i, type: 'buzz' }); R.marks.push({ i, kind: 'buzz', s: e.s, f: e.f, b, d: len }); }
    if (n.db < loud - 8) { R.faults.push({ i, type: 'soft' }); R.marks.push({ i, kind: 'soft', s: e.s, f: e.f, b, d: len }); }
    for (const p of n.poly.slice(0, 1)) { const q = spot(p - best.off / 100, []); R.faults.push({ i, type: 'ring', got: q.f === 0 ? q.s : name(p) }); R.marks.push({ i, kind: 'ring', got: q.f === 0 ? q.s : name(p), ...q, b: b + .2, d: Math.min(len, 1) }); }
  });
  for (const o of extra) { const n = obs[o]; if (n.tail || n.ghost) continue; const b = n.b - shift; if (n.m === null) { if (n.done) R.marks.push({ i: idx(b), kind: 'noise', b, d: 0 }), R.faults.push({ i: idx(b), type: 'noise' }); } else { R.faults.push({ i: idx(b), type: 'extra', got: name(n.m) }); R.marks.push({ i: idx(b), kind: 'extra', ...spot(n.m - best.off / 100, near(b)), b, d: Math.max(.1, n.eb - n.b), got: name(n.m) }); } }
  for (const n of engine.noises) { if (!(n.db > loud - 12)) continue; /* quieter noise is not heard in the playing */ const b = (w(n.t) - t0) / k - shift; if (b > -.4 && b < end + .2 && !obs.some(o => Math.abs(o.t - n.t) < .1)) { R.marks.push({ i: idx(b), kind: 'noise', b, d: 0 }); R.faults.push({ i: idx(b), type: 'noise' }); } }
  R.spread = Math.sqrt(R.spread / Math.max(1, R.hits)); R.complete = R.hits >= .6 * E; R.offset = best.off; return R;
}

// What is shown while the take is still running: a finding appears only when it has settled, so that a mark does not come and go. The final grading does not use this.
// Early and late: the steady delay of the device is not known before four hits, and a note close to the limit may still move to the right side of it.
// A wrong note waits a quarter of a second, and an extra note and a noise wait until the check that follows behind has looked at them.
function calm(R, nowB) {
  const k = 60 / R.bpm, old = (m, s) => m.b < nowB - s / k, limit = 1.4 * Math.max(.22, .09 / k);
  return R.marks.filter(m => m.kind === 'wrong' ? old(m, .25) : !['extra', 'noise'].includes(m.kind) || old(m, .4)).map(m => ['early', 'late'].includes(m.kind) && (R.hits < 4 || Math.abs(m.b - R.exp[m.i].b) < limit) ? { ...m, kind: 'ok' } : m);
}

// Second check: the sound of the take is gone through twice more from a clean start. The hum is already known and the filter no longer changes, and the time grid is slightly different, so a momentary disturbance does not hide the same pluck every time.
// If one of the passes explains the playing clearly better, it stands. A note that was not played is not found on any pass.
const doubt = R => R.faults.filter(f => ['miss', 'wrong', 'extra', 'noise'].includes(f.type)).reduce((s, f) => s + (f.type === 'noise' ? .3 : 1), 0);
async function recheck(engine, R, args, rest = () => {}) { // args: the same as for evalGrid after the engine; rest: a pause, so that the view does not freeze
  const [exp, t0, k] = args, o = engine.rec0 || 0, fs = engine.fs; if (!engine.rec || !doubt(R)) return R;
  const from = Math.max(o, Math.round((t0 - 4 * k - 3) * fs)), tape = Float64Array.from(engine.rec.slice(from - o)), { clicks, warp, offset, bg, scale, root: key, a4 } = engine, hfSus = engine.hfSus.slice(0, 30), hum = engine.hum.map(h => ({ ...h })); let best = R;
  for (const skip of [0, .8037]) {
    const a = Math.round(skip * fs), x = tape.subarray(a), e = new root.Bass.Engine(fs, { scale, root: key, a4 }); if (x.length < fs) break;
    e.n = from + a; e.next = e.n + e.hop; Object.assign(e, { clicks, warp, offset, bg, hfSus: [...hfSus], hum: hum.map(h => ({ ...h, x1: 0, x2: 0, y1: 0, y2: 0 })), swap: -9, findHum() {} });
    for (let i = 0; i < x.length; i += 2048) { e.push(x.subarray(i, i + 2048)); if (i % 8192 === 0) await rest(); }
    e.finish(); const Q = evalGrid(e, ...args); if (doubt(Q) < doubt(best) && Q.hits >= best.hits) best = Q; if (!doubt(best)) break;
  }
  return best;
}

// Stage 1: the line waits at every note until the right note is heard
class Wait {
  constructor(engine, exp, from) { Object.assign(this, { e: engine, exp, from, i: 0, pos: -1, marks: [], seen: new Set(), wrong: 0, at: [], last: null, lastT: -9, badT: -9, run: [], weak: [], sure: [], skipped: 0, ahead: new Map(), lost: new Map(), heardAt: [], dev: [], ears: new Map(), checked: new Set() }); }
  fits(m, e) { // once a few notes are found, the bass's own tuning is known and the neighbouring fret is no longer accepted
    if (this.dev.length >= 3) return dist(m, e.midi, 100 * Math.max(-.6, Math.min(.35, med(this.dev)))) < .6; return [this.e.offset, 0, -50].some(o => dist(m, e.midi, o) < (o === -50 ? .2 : .5)); }
  hit(j, t, m) { const e = this.exp[j]; if (this.ahead.has(j)) { t = this.ahead.get(j).t; this.ahead.delete(j); } else this.marks.push({ kind: 'ok', s: e.s, f: e.f, b: e.b, d: e.d * .9 }); this.at[j] = t; if (t === undefined) return; if (m !== undefined) this.dev.push(((m - e.midi) % 12 + 18) % 12 - 6); this.heardAt.push([t, m ?? e.midi + this.e.offset / 100]); this.lastT = Math.max(this.lastT, t); this.last = null; if (!j || e.midi !== this.exp[j - 1].midi) this.weak = []; }
  fill(j) { // repeats of the same note, some of them heard only weakly: times into playing order
    let a = this.i; while (a > 0 && this.exp[a - 1].midi === this.exp[this.i - 1].midi) a--; const W = this.weak; for (let k = this.i; k < j; k++) this.hit(k, W[k - this.i]); this.at.slice(a, j).sort((x, y) => x - y).forEach((t, k) => this.at[a + k] = t); this.i = j; this.weak = []; }
  skip(j) { const e = this.exp[j]; if (this.ahead.has(j)) return this.hit(j); const mark = { kind: 'miss', s: e.s, f: e.f, b: e.b, d: e.d }; this.marks.push(mark); this.skipped++; this.lost.set(j, { mark, t: this.e.time }); }
  // In the search it matters most to find the notes, not their order: the line also listens for the next two notes and remembers them if they sound before the expected one
  early(m, t, clear) { // returns true if the note was one of those nearby
    const near = this.e.notes.slice(-8), db = near.findLast(n => Math.abs(n.t - t) < .1)?.db; if (db < Math.max(...near.map(n => n.db)) - 16) return false; // a faint brush is not a played note
    if (this.heardAt.some(h => Math.abs(h[0] - t) < .2 && dist(m, h[1], 0) < .5)) return true;
    for (const [j, l] of this.lost) if (this.e.time - l.t < 1.2 && this.at[j] === undefined && this.fits(m, this.exp[j]) && !(this.i < this.exp.length && this.fits(m, this.exp[this.i]))) { l.mark.kind = 'ok'; this.skipped--; this.at[j] = t; this.heardAt.push([t, m]); this.lost.delete(j); return true; }
    for (let j = this.i + 1; j < Math.min(this.exp.length, this.i + 3); j++) if (!this.ahead.has(j) && this.fits(m, this.exp[j]) && Math.abs(m - this.exp[j].midi) < 6 && /* an octave higher is a finger touch */ (clear || !(this.i && dist(m, this.heard, 0) < .5))) { const e = this.exp[j], mark = { kind: 'ok', s: e.s, f: e.f, b: e.b, d: e.d * .9 }; this.marks.push(mark); this.ahead.set(j, { t, mark, m }); this.heardAt.push([t, m]);
      if (j === this.i + 1 && this.i && this.exp[this.i].midi === this.exp[this.i - 1].midi) { this.hit(this.i, undefined); this.i++; this.jump(); } // one repeat that stayed faint: the note has already been found, so the next note is enough
      return true; }
    return false;
  }
  jump() { // the expected note was found: notes heard ahead of time are passed at the same time
    while (this.ahead.has(this.i)) { const q = this.ahead.get(this.i); this.hit(this.i, q.t, q.m); if (q.t >= this.lastT) this.heard = q.m; this.i++; }
    for (const [j, q] of this.ahead) if (this.e.time - q.t > 3) { this.ahead.delete(j); const k = this.marks.indexOf(q.mark); if (k >= 0) this.marks.splice(k, 1); }
  }
  sniff() { // the sound of every onset is compared with exactly the notes that are expected: a short, covered or almost simultaneous note is not missed
    const T = [...this.e.notes.filter(n => !n.legato).slice(-8).map(n => n.t), ...(this.e.soft || []).slice(-8).filter(s => s.up > 0).map(s => s.t)].filter(t => t >= this.from).sort((a, b) => a - b);
    T.forEach((t, k) => {
      if (this.ears.has(t) || this.e.time < t + .21) return; this.ears.set(t, 1); const R = [this.e.born(t)]; if (k && t - T[k - 1] < .3) R.push(this.e.born(t, .17, T[k - 1]));
      for (const r of R) { if (!r || r.share < .2) continue; for (let j = this.i; j < Math.min(this.exp.length, this.i + 3); j++) {
        const q = this.exp[j], m = [0, this.e.offset / 100].map(o => q.midi + o).find(x => r.sure > .4 && r.lead > .12 && (j === this.i ? dist(r.m, x, 0) : Math.abs(r.m - x)) < .5 || this.e.also(r, x)); if (m === undefined || this.at[j] !== undefined || this.ahead.has(j)) continue;
        if (this.heardAt.some(h => Math.abs(h[0] - t) < .3 && dist(m, h[1], 0) < .6)) continue; if (this.i && dist(m, this.heard, 0) < .6) continue;
        if (j === this.i) { this.run = []; this.heard = m; this.hit(j, t, m); this.i++; this.jump(); } else this.early(m, t);
      } }
    });
  }
  update() {
    const lvl = med(this.e.notes.filter(n => n.t >= this.from && !n.legato).map(n => n.db)), N = this.exp.length;
    for (const n of this.e.notes) {
      if (n.t < this.from || this.seen.has(n) || this.i >= N) continue; let m = n.m ?? (n.p.length >= 4 ? med(n.p.map(q => q[1])) : null);
      if (m > 58) { this.seen.add(n); continue; } if (m === null) { if (n.done) { this.seen.add(n); if (n.db > lvl - 10) this.marks.push({ kind: 'noise', b: this.pos + .15, d: 0 }); } continue; }
      const e = this.exp[this.i], prev = this.exp[this.i - 1];
      if (!this.fits(m, e)) { // the old ringing note pulls the pitch aside: before a note is called wrong, see what the pluck itself started
        if (!n.legato && this.e.time < n.t + .23) break; const C = n.alt === undefined ? [] : [n.alt], near = this.exp.slice(this.i, this.i + 3);
        const c = C.find(v => this.fits(v, e)) ?? (near.some(q => this.fits(m, q)) ? undefined : C.find(v => near.some(q => this.fits(v, q)))); if (c !== undefined) m = c;
      }
      this.seen.add(n); const ok = this.fits(m, e);
      if (n.db < lvl - 10 && !(ok && n.db > lvl - 18 && n.rise >= 12)) continue; // even a quiet pluck counts if it is exactly the expected note
      const rings = prev && (ok ? Math.abs(m - this.heard) < .5 : dist(m, this.heard, 0) < .45); // compare with the heard pitch: a half step or an octave away is a new note
      if (rings && !ok && n.rise >= 9 && fresh(n) && n.t - this.lastT > .4 && this.early(m, n.t, true)) continue; // the same note clearly again, even if another one is heard in between
      if (rings && (!ok || n.t - this.lastT < .15 || !fresh(n)) && !(n.t - this.lastT > .15 && (fresh(n) && this.run.length || ok && this.ahead.size))) { if (ok && n.t - (this.weak[this.weak.length - 1] ?? this.lastT) > .1) { this.weak.push(n.t); if (n.up >= AGAIN) this.sure.push(n.t); } if (this.weak.length >= N - this.i && this.exp.slice(this.i).every(q => q.midi === prev.midi)) { this.fill(N); return 'done'; } continue; } // the previous note rings or was split in two; remember a possible hit for the repeat
      if ((!ok || Math.abs(m - e.midi) > 6) && this.weak.length) { let j = this.i; while (j < N && this.exp[j].midi === prev.midi) j++; if (j < N && j > this.i && this.weak.length >= j - this.i && this.fits(m, this.exp[j])) { this.fill(j); this.run = []; this.heard = m; this.hit(j, n.t); this.i = j + 1; if (this.i < N) continue; return 'done'; } } // fast repeats are heard only weakly: the next note confirms that they were played
      if (ok && !this.heardAt.some(h => Math.abs(h[0] - n.t) < .1 && dist(m, h[1], 0) < .5)) { this.run = []; this.heard = m; this.hit(this.i, n.t, m); this.i++; this.jump(); if (this.i < N) continue; return 'done'; }
      const known = this.early(m, n.t);
      const l = this.run[this.run.length - 1]; if (l && n.t - l.t < .2 && Math.abs(l.m - m) < .6) continue; const q = { m, t: n.t, mark: null }; this.run.push(q);
      if (this.follow()) { this.jump(); if (this.i < N) continue; return 'done'; }
      if (known) continue;
      if (n.t - this.badT < .25) continue; this.badT = n.t; this.wrong++; const x = m - this.e.offset / 100; this.last = nm(Math.round(x)); q.mark = { kind: 'wrong', ...spot(x, [e]), b: e.b, d: .3, got: this.last }; this.marks.push(q.mark);
    }
    if (this.i < N) this.sniff(); this.jump(); this.behind(); return this.i >= N || this.again() ? 'done' : null;
  }
  behind() { // a repeat that raised the level only a little is judged 0.3 s later, when the check that follows behind the playing has told a pluck from the old note ringing. Later repeats may already have been counted by then
    const N = this.e.notes, lvl = med(N.filter(n => n.t >= this.from && !n.legato).map(n => n.db)), pitch = n => n.m ?? (n.p.length >= 4 ? med(n.p.map(q => q[1])) : null);
    for (let k = Math.max(0, N.length - 12); k < N.length; k++) {
      const n = N[k], e = this.exp[this.i], prev = this.exp[this.i - 1]; if (!e || !prev || e.midi !== prev.midi) return; if (n.legato || n.ghost !== false || this.e.time < n.t + .3 || this.checked.has(n)) continue; this.checked.add(n);
      const m = pitch(n), p = N[k - 1], hit = p && n.t - p.t < .2 && pitch(p) === null ? p : n, db = Math.max(hit.db, n.db); if (m === null || m > 58 || db < lvl - 8 || !this.fits(m, e)) continue; // the attack may have become a note of its own, without a pitch
      if (N.some(o => o.t > n.t && o.t < n.t + .3 && fresh(o) && o.db > db + 5)) continue; // a finger touch just before the pluck
      let a = this.i - 1; while (a > 0 && this.exp[a - 1].midi === e.midi) a--; if (this.at[a] === undefined || hit.t < this.at[a] || this.at.some(t => Math.abs(t - hit.t) < .15)) continue;
      this.weak = this.weak.filter(t => Math.abs(t - hit.t) > .15); this.sure = this.sure.filter(t => Math.abs(t - hit.t) > .15); const W = this.weak; this.hit(this.i, hit.t); this.weak = W; this.i++; const T = this.at.slice(a, this.i).sort((x, y) => x - y); T.forEach((t, j) => this.at[a + j] = t); this.jump();
    }
  }
  again() { // the same note again while the string still rings: the level rose, and no clearer pluck came within 0.3 s (a finger touch before the pluck must not move the line forward)
    const e = this.exp[this.i], prev = this.exp[this.i - 1]; if (!prev || e.midi !== prev.midi) return false;
    for (const s of this.e.soft || []) if (s.t > this.lastT + .15 && s.up >= AGAIN && !this.seen.has(s)) { this.seen.add(s); const n = this.e.notes.findLast(n => n.t < s.t), m = n && (n.m ?? (n.p.length >= 4 ? med(n.p.map(q => q[1])) : null)); if (m && s.t < (n.till ?? 1e9) + .05 && this.fits(m, e)) { this.weak.push(s.t); this.sure.push(s.t); } }
    this.sure = this.sure.filter(t => t > this.lastT + .1 && this.weak.includes(t)).sort((a, b) => a - b); const t = this.sure[0]; if (t === undefined || this.e.time - t < .3) return false;
    this.weak = this.weak.filter(q => q !== t); this.hit(this.i, t); this.i++; return this.i >= this.exp.length;
  }
  follow() { // one missed note must not stop the line: if the playing goes on along the riff, the line jumps after it
    const R = this.run, N = this.exp.length, len = j => { let k = 0; while (k < R.length && j - k >= 0 && this.fits(R[R.length - 1 - k].m, this.exp[j - k])) k++; return k; };
    const take = (j, k) => { for (let a = 0; a < k; a++) { const q = R[R.length - 1 - a]; if (q.mark) { this.marks.splice(this.marks.indexOf(q.mark), 1); this.wrong--; } } for (let a = k - 1; a >= 0; a--) this.hit(j - a, R[R.length - 1 - a].t); this.heard = R[R.length - 1].m; this.i = j + 1; this.run = []; return true; };
    for (let j = this.i + 2; j < Math.min(N, this.i + 5); j++) { const k = Math.min(len(j), j - this.i); if (k >= 2 && j - k + 1 - this.i <= 2) { for (let a = this.i; a <= j - k; a++) this.skip(a); return take(j, k); } }
    if (this.i > 3 && len(3) >= 4) { // the riff was started from the beginning
      if (this.i >= .6 * N) { for (let a = this.i; a < N; a++) this.skip(a); this.i = N; return true; }
      this.marks.length = 0; this.ahead.clear(); this.lost.clear(); R.forEach(q => q.mark = null); this.at = []; this.wrong = 0; this.skipped = 0; return take(3, 4);
    }
    for (let j = this.i + 5; j < N; j++) if (len(j) >= 5) { for (let a = this.i; a <= j - 5; a++) this.skip(a); return take(j, 5); } // the line was left far behind: five right notes in a row tell the place
    return false;
  }
  pace() { // the tempo at which the notes were found: the median ignores single pauses for searching
    const v = []; for (let j = 1; j < this.at.length; j++) if (this.at[j] > this.at[j - 1]) v.push(60 * (this.exp[j].b - this.exp[j - 1].b) / (this.at[j] - this.at[j - 1])); return v.length ? med(v) : NaN;
  }
}

const WHAT = { soft: 'note too quiet', wrong: 'wrong note', miss: 'note missing', extra: 'extra note', late: 'too late', early: 'too early', short: 'note cut off too soon', long: 'note rang too long', noise: 'scrape or thump', buzz: 'fret buzz', ring: 'another string ringing' };
const TIP = { long: 'Stop the string when the block ends: lift the finger slightly or rest your palm on it.', wrong: 'Check the fret before you play it.', miss: 'Pluck every note clearly.', extra: 'Mute the strings you are not playing.', late: 'Move your hand early, while the previous note rings.', early: 'Let the beat finish before you change.', short: 'Keep the finger pressed for the whole note.', noise: 'Lighten your grip before you shift.', soft: 'Pluck harder and press the string all the way down.', buzz: 'Press closer to the fret, just behind it.', ring: 'Rest your free fingers on the other strings.' };
const WEIGHT = { wrong: 10, miss: 10, extra: 6, late: 4, early: 4, short: 3, long: 3, noise: .7, buzz: .7, soft: .7, ring: 1.5 };
const place = (exp, i) => `Note ${(exp[i].n ?? i) + 1} (${nm(exp[i].midi)}${exp[i].again ? ', second time' : ''})`;

function points(R) { let p = 100; for (const f of R.faults) p -= WEIGHT[f.type] * 14 / Math.max(7, R.exp.length); p -= Math.max(0, R.spread - .08) * 60; return Math.max(0, Math.round(p * 10) / 10); }
// lower limits in points; S++ is given separately, only for a faultless take at full tempo
const SCALE = [['S+', 97], ['S', 94], ['S-', 92], ['A+', 89], ['A', 86], ['A-', 83], ['B+', 80], ['B', 76], ['B-', 73], ['C+', 69], ['C', 64], ['C-', 60], ['D+', 55], ['D', 50], ['D-', 45], ['F+', 35], ['F', 22], ['F-', 8], ['F--', 0]];
const letter = q => SCALE.find(x => q >= x[1])[0];
function grade(R, ratio) { // points = accuracy × share of the original tempo: a clean take at half the tempo is 50 points
  const p = points(R), q = Math.round(p * Math.min(1, ratio) * 10) / 10;
  const g = q >= 99 && R.faults.every(f => f.type === 'noise' || f.type === 'buzz' || f.type === 'soft') ? 'S++' : letter(q);
  return { grade: g, points: q };
}
// Final review: things that single mistake marks do not tell. A new measure is a new row here; pct is 0–100, or null if it cannot be judged.
const REVIEW = [{ id: 'volume', name: 'Volume consistency', from: 95, cost: .4, low: 'Uneven volume', check(R) {
  const v = R.marks.filter(m => m.db !== undefined); if (v.length < 4) return null; const mid = med(v.map(m => m.db)), notes = v.map(m => ({ i: m.i, off: m.db - mid })).sort((a, b) => a.i - b.i);
  const pct = one(100 * notes.reduce((s, n) => s + Math.max(0, Math.min(1, 1 - (Math.abs(n.off) - 3) / 9)), 0) / notes.length); // 3 dB is even, 12 dB is a completely different level
  const w = notes.reduce((a, n) => Math.abs(n.off) > Math.abs(a.off) ? n : a), out = Math.abs(w.off) > 3;
  return { pct, notes: notes.map(n => ({ i: n.i, h: 50 + n.off * 4, off: Math.abs(n.off) > 3 })), tip: out ? `${place(R.exp, w.i)} stood out most, it was ${one(Math.abs(w.off))} dB ${w.off > 0 ? 'louder' : 'quieter'} than the others. ${w.off > 0 ? 'Pluck it as lightly as the rest.' : 'Give it the same push as the rest.'}` : 'Every note was about equally loud.' };
} }, { id: 'start', name: 'Note start timing', from: 90, cost: .4, low: 'Loose note starts', check(R) {
  const add = R.synced ? R.applied * 1000 : 0; return timing(R, 500, 40, R.marks.filter(m => m.db !== undefined).map(m => ({ i: m.i, ms: (m.b - R.exp[m.i].b) * 60000 / R.bpm + add })), 'started');
} }, { id: 'end', name: 'Note end timing', from: 85, cost: .3, low: 'Loose note endings', check(R) {
  return timing(R, 1000, 80, R.marks.filter(m => m.db !== undefined && m.end !== null && m.end !== undefined).map(m => { // the right place to stop is between the end of the block and the start of the next note; the last one may keep ringing
    const e = R.exp[m.i], stop = e.b + e.d, next = R.exp[m.i + 1]?.b ?? Infinity, hi = next === Infinity || next - stop < .3 ? next : stop; return { i: m.i, ms: (m.end < stop ? m.end - stop : m.end > hi ? m.end - hi : 0) * 60000 / R.bpm }; }), 'ended');
} }, { id: 'drift', name: 'Tempo steadiness', from: 90, cost: .3, low: 'Drifting tempo', check(R) { // does the playing speed up or slow down during the take: slope of the deviations (median over all pairs)
  const v = R.marks.filter(m => m.db !== undefined).map(m => [R.exp[m.i].b, m.b - R.exp[m.i].b, m.i]).sort((a, b) => a[0] - b[0]), S = []; for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[j][0] - v[i][0] >= 2) S.push((v[j][1] - v[i][1]) / (v[j][0] - v[i][0]));
  if (v.length < 6 || S.length < 6) return null; const k = med(S), p = Math.abs(100 * (1 / (1 + k) - 1)), base = med(v.map(q => q[1] - k * q[0])), mid = (v[0][0] + v[v.length - 1][0]) / 2;
  return { pct: one(Math.max(0, 100 - 5 * p)), notes: v.map(q => { const y = (base + k * q[0] - (base + k * mid)) * 60000 / R.bpm; return { i: q[2], h: 50 + y * .3, off: p > 2 }; }), tip: p < .3 ? 'You kept the same tempo from start to end.' : `You ${k < 0 ? 'sped up' : 'slowed down'} by ${two(p)}% during the take, from ${R.bpm.toFixed(0)} to about ${one(R.bpm / (1 + k))} bpm.${p > 1 ? ' Lean on the click.' : ''}` };
} }, { id: 'pitch', name: 'Pitch steadiness', from: 90, cost: .3, low: 'Bent notes', check(R) { // does the finger bend the string: compared with other notes on the same string, so the tuning of the string has no effect
  const v = R.marks.filter(m => m.cents !== undefined), out = []; for (const s of new Set(v.map(m => m.s))) { const q = v.filter(m => m.s === s); if (q.length < 3) continue; const c = med(q.map(m => m.cents)); for (const m of q) if (Math.abs(m.cents - c) < 40) out.push({ i: m.i, c: m.cents - c }); /* over 40 cents is another fret or a measuring error */ }
  if (out.length < 4) return null; out.sort((a, b) => a.i - b.i); const avg = out.reduce((s, n) => s + Math.min(50, Math.abs(n.c)), 0) / out.length, w = out.reduce((a, n) => Math.abs(n.c) > Math.abs(a.c) ? n : a);
  return { pct: one(Math.max(0, 100 - 2.5 * avg)), notes: out.map(n => ({ i: n.i, h: 50 + n.c * 2, off: Math.abs(n.c) > 8 })), tip: `Off by ${one(avg)} cents on average.${Math.abs(w.c) > 8 ? ` ${place(R.exp, w.i)} was ${one(Math.abs(w.c))} cents ${w.c > 0 ? 'high. Press straight down, without bending the string.' : 'low.'}` : ' No bent notes.'}` };
} }];
// Tuning between the strings: advice, does not affect the grade
function strings(R) {
  const S = {}; for (const m of R.marks) if (m.cents !== undefined && Math.abs(m.cents) < 60) (S[m.s] ||= []).push(m.cents); const L = Object.entries(S).filter(q => q[1].length >= 3).map(q => [q[0], med(q[1])]).sort((a, b) => a[1] - b[1]);
  const d = L.length > 1 ? L[L.length - 1][1] - L[0][1] : 0; return d > 8 ? `Tuning tip, not graded: your ${L[0][0]} string is ${one(d)} cents lower than your ${L[L.length - 1][0]} string.` : '';
}
const two = x => Math.round(x * 100) / 100;
const one = x => Math.round(x * 10) / 10;
function timing(R, zero, fine, v, verb) { // zero ms = 0 %, fine ms = a deviation that is not yet noticeable
  if (v.length < 4) return null; v.sort((a, b) => a.i - b.i); const avg = v.reduce((s, n) => s + Math.abs(n.ms), 0) / v.length, lean = v.reduce((s, n) => s + n.ms, 0) / v.length, pct = one(100 * v.reduce((s, n) => s + Math.max(0, 1 - Math.abs(n.ms) / zero), 0) / v.length);
  const w = v.reduce((a, n) => Math.abs(n.ms) > Math.abs(a.ms) ? n : a), side = x => x > 0 ? 'late' : 'early';
  return { pct, avg: one(avg), notes: v.map(n => ({ i: n.i, h: 50 + n.ms / fine * 12, off: Math.abs(n.ms) > fine })), tip: `Off by ${one(avg)} ms on average${Math.abs(lean) > .5 * avg && avg > 5 ? `, mostly ${side(lean)}` : ''}.${Math.abs(w.ms) > fine ? ` ${place(R.exp, w.i)} ${verb} ${one(Math.abs(w.ms))} ms ${side(w.ms)}.` : ''}` };
}
const word = (p, id) => p >= 95 ? 'Very good' : p >= 88 ? 'Good' : p >= 78 ? 'OK' : { volume: 'Uneven', drift: 'Drifting', pitch: 'Bent' }[id] || 'Loose';
function review(R) { return REVIEW.map(q => { const r = q.check(R); return r && { id: q.id, name: q.name, low: q.low, ...r, word: word(r.pct, q.id), minus: Math.min(15, one(Math.max(0, q.from - r.pct) * q.cost)) }; }).filter(Boolean); }
function final(take) { // the grade of the best take, adjusted by the final review
  const minus = Math.min(30, take.review.reduce((s, r) => s + r.minus, 0)), points = Math.max(0, one(take.points - minus - (minus ? .05 : 0))), g = letter(points); return { ...take, before: take.grade, points, grade: minus ? g : take.grade };
}
const ORDER = [...SCALE.map(x => x[0]).reverse(), 'S++'];

const LONG = 40; // s: a take longer than this is not played twice in a row
const SLOW = 25, LOW = .45; // slowest tempo and slowest start compared with the original: anything slower already sounds like another song
// How the training goes. A round is never interrupted: the result comes only at the end.
class Trainer {
  constructor(riff) { this.riff = riff; this.stage = 1; this.tempo = Math.round(riff.bpm * .5); this.log = []; this.shift = 0; /* the device's steady delay, s */ this.streak = {}; this.best = null; this.over = false; this.undo = null; this.ignored = new Set(); this.twice = false; /* the previous take went well: the next one is played twice in a row */ }
  get reps() { const r = this.riff; return this.twice && (loopOf(r) + r.beats) * 60 / this.tempo <= LONG ? 2 : 1; }
  exp() { return this.reps > 1 ? repeat(this.riff, this.reps) : this.riff.notes; }
  key(f) { const N = this.riff.notes.length, a = seam(this.riff); return (f.i < N ? f.i : a + (f.i - N) % (N - a)) + f.type; } // the same note both times
  clean(R) { R.faults = R.faults.filter(f => !this.ignored.has(this.key(f))); return R; }
  describe(f, exp) { return `${place(exp, f.i)}: ${f.type === 'ring' && f.got ? `${f.got} string or note rang along` : WHAT[f.type]}${f.held ? ', ' + f.held : ''}${f.got && f.type !== 'ring' ? ', I heard ' + f.got : ''}`; }
  main(R) { return [...R.faults].sort((a, b) => WEIGHT[b.type] - WEIGHT[a.type] || (this.streak[this.key(b)] || 0) - (this.streak[this.key(a)] || 0) || a.i - b.i)[0] || null; }
  note(o) { this.log.push({ stage: this.stage, ...o }); }
  found(w) { // a poor search round is not repeated; the next stage just starts slower
    const N = this.riff.notes.length, pace = w.pace(), B = this.riff.bpm, bad = Math.min(1, w.wrong / N); if (pace > 0) this.tempo = Math.round(Math.min(.75 * B, Math.max(LOW * B, (.9 - .35 * bad) * pace)));
    this.note({ result: 'pass', wrong: w.wrong, pace: Math.round(pace) }); this.stage = 2; this.twice = false;
    return { type: 'pass', text: `You found the notes${w.wrong ? `, with ${w.wrong} wrong on the way` : ' without a mistake'}! Now the line moves by itself, at ${this.tempo} bpm${bad > .3 ? ', a bit slower to start with' : ''}. The tempo goes up after every take, and the run ends when your score drops.` };
  }
  fresh() { // a new attempt always starts with the search round and does not remember the old tempo
    this.stage = 1; this.tempo = Math.round(this.riff.bpm * .5); this.best = null; this.over = false; this.reopened = false; this.streak = {}; this.undo = null; this.twice = false;
  }
  redo(R) { // the player cancelled a mistake: the same take is graded again
    if (!this.undo) return null; const u = this.undo; Object.assign(this, { tempo: u.tempo, best: u.best, twice: u.twice, over: false, reopened: true, streak: { ...u.streak } }); const old = this.log.splice(u.log).find(l => l.bpm); const ev = this.judge(R), l = this.log.findLast(q => q.bpm); if (old && l) { l.t0 = old.t0; l.metronome = old.metronome; } return ev;
  }
  judge(R) { // every take gets a grade; when the grade falls below the best, the attempt ends and the best take stands
    this.undo = { tempo: this.tempo, best: this.best, twice: this.twice, streak: { ...this.streak }, log: this.log.length };
    this.clean(R); const seen = new Set(R.faults.map(f => this.key(f))); for (const k of Object.keys(this.streak)) if (!seen.has(k)) delete this.streak[k]; seen.forEach(k => this.streak[k] = (this.streak[k] || 0) + 1);
    const f = this.main(R), T = this.tempo, B = this.riff.bpm, n = f ? this.streak[this.key(f)] : 0, tip = f ? `${this.describe(f, R.exp)}${n > 2 ? `, ${n} rounds in a row` : ''}. ${TIP[f.type]}` : '', base = { bpm: T, twice: R.exp.length > this.riff.notes.length, faults: R.faults.slice(0, 30).map(q => this.describe(q, R.exp)) };
    if (!R.hits && !R.marks.some(m => m.kind === 'wrong' || m.kind === 'extra')) { this.note({ ...base, result: 'none' }); return { type: 'none', points: 0, text: 'I did not hear the riff. Start playing when the line reaches the first note.', R, f: null }; }
    const p = points(R), g = grade(R, T / B), was = this.best, r = q => ORDER.indexOf(q.grade), take = { grade: g.grade, points: g.points, clean: p, bpm: T, hits: R.hits, of: R.exp.length, review: review(R), strings: strings(R) };
    // the tempo rises after every take, and as soon as the points (accuracy × tempo) fall behind the best, the attempt ends. A margin of 3 points covers the uncertainty of the measurement
    const lost = R.faults.filter(q => q.type === 'miss' || q.type === 'wrong').length > .4 * R.exp.length, /* cancelled mistakes are not included */ drop = !base.twice && (lost || (was && take.points < was.points - 3)) /* a failed double take does not end the attempt; it goes back to playing once */, top = g.grade === 'S++';
    if (!was || r(take) > r(was) || (r(take) === r(was) && (take.points > was.points || (take.points === was.points && T > was.bpm)))) this.best = take;
    const b = this.best, ev = { points: p, grade: b.grade, take: take.grade, best: b, R, f };
    ev.final = final(b);
    if (drop || top) { const z = ev.final, cut = z.grade !== b.grade ? ` ${b.review.filter(q => q.minus).map(q => q.low).join(' and ')} lowered it from ${b.grade}.` : ''; this.over = true; this.final = z; this.note({ ...base, result: 'end', points: p, total: take.points, take: take.grade, before: b.grade, grade: z.grade, review: b.review.map(q => ({ id: q.id, pct: q.pct, avgMs: q.avg ?? null, tip: q.tip })) }); return { ...ev, grade: z.grade, type: 'end', text: top ? `Perfect take at full tempo! This run is done. Your grade is ${z.grade}.${cut}` : `This run is done. Your grade is ${z.grade}.${cut} ${b === take ? `You got ${b.hits} of ${b.of} notes at ${b.bpm} bpm.` : `Best take: ${b.hits} of ${b.of} notes at ${b.bpm} bpm. The last one slipped: ${tip}`}` }; }
    // a good take (at most one wrong or missing per twenty notes): the next one twice in a row, otherwise once
    const good = p >= 80, last = T >= B, slip = R.faults.filter(q => q.type === 'miss' || q.type === 'wrong').length, had = base.twice; this.twice = good && slip <= Math.floor(R.exp.length / 20);
    const how = () => this.reps > 1 ? had ? ' Twice in a row again.' : ' Good take, so now play it twice in a row.' : had ? ' Back to playing it once.' : ''; this.note({ ...base, result: last ? 'same' : 'up', points: p, total: take.points, take: take.grade, grade: b.grade });
    if (last) return { ...ev, type: good ? 'up' : 'same', text: `${tip || 'Clean round!'} You are at the original tempo. Now make it cleaner.${how()}` };
    // 30 -> 50 is a tiny step, 100 -> 110 a big one. So the tempo rises by a share of the way that is left: big jumps from far away, fine steps near the goal. What counts is whether the notes were right; length and overlap mistakes in slow playing do not hold it back.
    const share = slip > 2 ? .2 : slip ? .35 : p >= 95 ? .6 : .5;
    const rise = q => { const t = Math.min(B, Math.max(T + 3, Math.round(T + q * (B - T)))); this.tempo = B - t < .07 * B ? B : t; };
    if (this.twice) { rise(share * (had ? .6 : .3)); if (this.reps < 2) this.twice = false; } /* twice in a row is harder in itself, so the tempo rises only a little then */ if (!this.twice) rise(share);
    return { ...ev, type: good ? 'up' : 'same', text: `${tip || 'Clean round!'} Next ${this.tempo} bpm${this.tempo === B ? ', the original tempo' : `, the original is ${B}`}.${how()}` };
  }
}
root.BassTrainer = { letter, strings, TIP, RIFFS, Trainer, Wait, calm, evalGrid, recheck, grade, points, review, final, repeat, nm, spot, ORDER, WHAT };
})(typeof window === 'undefined' ? globalThis : window);
