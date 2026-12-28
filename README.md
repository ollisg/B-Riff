# B-Riff

A bass guitar riff trainer that runs in the browser. It listens through the microphone, shows a karaoke-style tab line, marks each mistake on the right string and grades your best take from F-- to S++.

## Play

1. Download [`b-riff.html`](b-riff.html) (open the file on GitHub and press **Download raw file**).
2. Open it in Chrome on a computer.
3. Allow the microphone, pick a riff and press start.

There is nothing to install. The sound is analysed on your own computer and is not sent anywhere. Your best takes stay in the Hall of Fame of that browser. An internet connection is only needed for the font and for downloading a recording as an MP3.

Turn off calls and other sounds while you play. If you use speakers, the app checks through the microphone that the metronome is in time.

## How it works

1. **Find the notes.** The line waits at each note until you play it.
2. **Play along.** The tempo rises towards the original after every take. The run ends when your score drops, and your best take gives the grade.

The default tuning is A4 = 432 Hz. Change it from the **Tuning** menu, for example to 440 Hz.

## Develop

The source is in `src/`. Code comments are in Finnish.

```sh
node build.js                    # builds b-riff.html
node test/test.js                # note detection
node test/trainer.test.js ajo    # one trainer test; without an argument, runs the riff tests
```

The songs belong to their respective owners. The app contains only short riffs as practice tabs and no recordings of the songs.
