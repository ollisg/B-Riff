# B-Riff

A bass guitar riff trainer that runs in the browser. It listens through the microphone or a cable, shows a karaoke-style tab line, marks each mistake on the right string and grades your best take from F-- to S++.

## [▶ Play B-Riff in your browser](https://ollisg.github.io/B-Riff/)

[![B-Riff after a bad take with the grade D-: the riff to play as a tab on top and what it heard below, with a symbol for each kind of mistake](screenshot.png)](https://ollisg.github.io/B-Riff/)

*A demo of one very bad take, with every kind of mistake B-Riff marks.*

Open the link in Chrome on a computer, allow the microphone, pick a riff or a short exercise and press start.

There is nothing to install. The sound is analysed on your own computer and is not sent anywhere, unless you attach a recording to feedback yourself. Your best take of each riff stays in that browser. An internet connection is only needed to open the page, for the font, for downloading a recording as an MP3 and for sending feedback.

To play without the website, download [`b-riff.html`](b-riff.html) (**Download raw file** on GitHub) and open it in Chrome.

Turn off calls and other sounds while you play. If you use speakers, the app checks through the microphone that the metronome is in time.

## Bass plugged into the computer

You can also connect the bass with an audio interface and play through headphones.

1. The first time you open B-Riff, it asks you to play any note. It listens to the audio interface and the microphone at the same time. If the note is heard through the interface, B-Riff picks that, even if the microphone hears the bass too. It tells you what it found, and when you press **OK**, it remembers it in this browser.
2. **Hear your bass** in the settings plays your bass in the headphones together with the metronome. It stays off until you turn it on. If your bass sounds late or doubled, turn it off again and use the direct monitoring of your audio interface.
3. The metronome is not heard through a cable, so B-Riff learns the sound delay from your own playing. Play the first take as evenly as you can. The delay is remembered for each input.

To change the input later, press **Recognize bass** in the settings or in the **Tune** tab. Use wired headphones, because Bluetooth adds a long delay.

## How it works

1. **Find the notes.** The line waits at each note until you play it. It also listens for the next two notes, so quick, overlapping or swapped notes count. When all the notes are found, the count-in of the first take starts at once.
2. **Play along.** The tempo rises towards the original after every take. After a good take you play the riff twice in a row, and then the tempo rises only a little. If a note seems missing, wrong or extra, B-Riff goes through the recording of the take again before it gives the grade. The run ends when the score of a single take drops, and your best take gives the grade.

Almost all song riffs are written so that your fretting hand moves as little as possible, so some notes are on another string than in the original tab. [FINGERING.md](FINGERING.md) has the rule and the original tabs.

The default tuning is A4 = 440 Hz, the most common one. You can change it from the **Tuning** menu in the **Tune** tab, and B-Riff remembers your choice in this browser.

The **Tune** tab at the top is a tuner. Play one open string at a time. B-Riff finds the string by itself, shows green when it is in tune and red when it is too low or too high, and tells you which way to turn. The reading is taken while the string rings, so muting it does not move the needle. It works for 4 and 5 strings.

The **Improv** tab is for free playing. Choose a key, its mood (minor or major), which notes to show and a tempo, and press **Start playing**. Listen to four clicks and start playing. One note on every click is enough. The recording goes on until you press **Stop**. While you play, a line glides over the four beats of the bar below the neck. It works out from your playing if you play one, two, three or four notes per click, and every note becomes a dot: white is on time, yellow early and orange late for that count. You can change between them in the same run, and each part is graded with its own count. The neck shows the notes of the key in green and the home note with a ring. While a note rings, all notes with the same name turn white, and the one you play grows. The same pitch is on several strings, so the app guesses the place from where your hand was with the notes before it. Start with five notes in one place on the neck, and then try seven notes and the whole neck. A note outside the key is not a mistake: the nearest green notes turn blue, because they are good places to go next. Turn on **Families** to see in pink which notes belong to the same chord as the note you just played. Below the neck there is a circle for each chord in the key. Choose with **Chords** if you want to see the seven triads, groups of four or five notes, or all of them. A note you play turns green in every circle it belongs to, and empties the circles it does not belong to. Play all the notes of a circle in a row, in any order, and it becomes your chord: it moves up to the middle, and its notes have rings on the neck. There is only one chord at a time, and side notes do not change it. When they happen to fill another circle, it only shows up small on the right. To change to it, fill it once more without the notes that belong only to the old chord. The grade comes from timing, even volume and clean sound, never from the notes you choose. After the run you also get two hints that are not graded: whether you left pauses, and whether your notes stopped long before the next one.

## Feedback and your data

The **Feedback** button is in the bottom right corner. You do not need an account. You can also [open an issue](https://github.com/OlliSG/B-Riff/issues) on GitHub, where everything is public.

When you send feedback, this data is sent to the maker of B-Riff through [Tally](https://tally.so), a form service:

- the boxes you tick and the text you write
- one audio or image file, if you add one (at most 10 MB)
- technical details: browser version, window size, page version, the chosen riff, the messages on the screen, and the latest errors and warnings from the browser console

The technical details are plain text of at most 1500 characters. They go in their own field, separate from your message. You can read and edit them first, or untick **Attach technical details** to leave them out. They are passed to Tally when you press **Continue**, and the rest is sent when you press **Submit**. If you do not use the button, nothing is sent to Tally. Tally handles the data under its own [privacy policy](https://tally.so/help/privacy-policy).

The app has no visitor tracking.

## Develop

The source is in `src/`.

```sh
node build.js                    # builds b-riff.html
node route.js "A7 A7 A10 A7 A5"  # shortest way along the neck for a new riff
node test/test.js                # note detection
node test/trainer.test.js run    # one trainer test; without an argument, runs the riff tests
node test/improv.test.js          # keys, the notes shown on the neck and the grade of the Improv tab
node test/bench.js               # benchmark of the note detection: how many notes, pitches and note ends are right in room noise
```

The songs belong to their respective owners. The app contains only short riffs as practice tabs and no recordings of the songs.
