# Fingering rule

Every song riff in B-Riff, with one exception, is written so that the fretting hand travels as little as possible. The exercises are left out, because there the movement itself is the exercise.

## The rule

1. The first note of the riff stays where the original tab has it.
2. Every other note may move to another string, as long as the pitch stays the same.
3. Moving to a fretted note costs its real distance in millimetres from the last fretted note, on a standard 34 inch bass.
4. An open string costs half a fret. The hand stays where it was while the string rings.
5. Playing the same spot again costs nothing.
6. The way back to the first note counts too, because the riffs are played in a loop.
7. No note goes above fret 12.
8. The route with the shortest whole trip wins. If two are equally long, the one closer to the original tab wins.

## The exception

Seven Nation Army does not follow the rule. Its shortest way is 116 mm, A7×2 G0 A7 D0 E8 E7, but the open strings are hard to keep clean between the fretted notes, and the long walk down the A string is what makes the riff good practice. It is marked `natural: true` in `src/trainer.js`, so `node route.js` and the test leave it alone.

## A new riff

Find the shortest way for a new tab before you add it to `src/trainer.js`:

```
node route.js "A7 A7 A10 A7 A5 A3 A2"
```

Then add a line to the table below. `node route.js` checks every riff in the app, and the test `node test/trainer.test.js route` fails if a song riff takes a longer way than it needs.

## Findings

The hand used to travel 20.4 metres when every riff was played once. Now it travels 14.2 metres. ×3 means that the note is played three times in a row.

| Riff | Before, mm | Now, mm | Original tab | Tab in B-Riff |
|---|---|---|---|---|
| Seven Nation Army | 586 | 545 | A7×2 A10 A7 A5 A3 A2 | A7×2 D5 A7 A5 A3 A2 |
| Another One Bites the Dust | 204 | 65 | E0×6 E3 E0 E5 | E0×6 E3 E0 A0 |
| Smoke on the Water | 842 | 813 | E3 A1 A3 E3 A1 A4 A3 E3 A1 A3 A1 E3 | E3 A1 A3 E3 E6 A4 A3 E3 A1 A3 A1 E3 |
| Under Pressure | 24 | 19 | A5×6 E5 | A5×6 A0 |
| With or Without You | 321 | 267 | A5×8 E5×8 E7×8 E3×8 | A5×8 E5×8 A2×8 E3×8 |
| Sunshine of Your Love | 551 | 337 | A5×2 A3 A5 E5 E4 E3 A5 A8 A5 | A5×2 A3 D0 A0 E4 E3 D0 D3 A5 |
| Come Together | 469 | 379 | E10×2 A12 G10 D12 E10×2 A12 G10 D12 | E10×2 A12 G10 D12 D0×2 A12 G10 D12 |
| Chameleon | 783 | 615 | E3 E4 E5 E6 D6 D8 A3 A4 A5 A6 D8 G6 | E3 E4 E5 E6 D6 D8 E8 E9 E10 E11 D8 G6 |
| So What | 535 | 407 | D0 A0 A2 A3 D0 D2 A3 D0×2 A0 A2 A3 D0 D2 A3 D0 A0 | D0 A0 E7 E8 D0 A7 E8 D0×2 A0 E7 E8 D0 A7 E8 D0 A0 |
| Cissy Strut | 1025 | 475 | G5 G3 D5 D1 A3 E3 E5 A3 E5 A3 D5 E3 | G5 G3 G0 D1 A3 E3 A0 A3 A0 A3 G0 E3 |
| Cissy Strut V2 | 706 | 540 | G5 D5 G5 G3 G5 G3 G5 D5 G5 G3 D5 A3 | G5 G0 G5 D8 D10 D8 D10 G0 D10 D8 G0 E8 |
| Good Times | 796 | 737 | E0×5 E2 E3 A0 A2 A4 D0 D2 A0×5 D4 A0 D5 D4 A0 E0 A0 E0 E2 E3 | E0×5 E2 E3 A0 A2 A4 D0 D2 A0×5 D4 A0 G0 D4 A0 E0 A0 E0 E2 E3 |
| Enter Sandman | 1150 | 767 | E0 A7 D5 E6 E5 A7 E0 A7 D5 E6 E5 A7 E0 A7 D5 E6 E5 E0 E3 E0 E2 E0 E2 E3 E2 E0 | E0 D2 G0 A1 A0 D2 E0 D2 G0 A1 A0 D2 E0 D2 G0 A1 A0 E0 E3 E0 E2 E0 E2 E3 E2 E0 |
| Three Little Birds | 1120 | 753 | E5×3 A7 E9 A7 E5×4 A7 E9 A7 A5×3 D7 A9 D7 E5×4 A7 E9 A7 | E5×3 A7 E9 A7 A0×4 A7 E9 A7 D0×3 D7 A9 D7 A0×4 A7 E9 A7 |
| Stand By Me | 982 | 806 | D7×2 A7 D6 D7×3 D6 D4×2 D2 D4×3 D2 A5×3 D4 A7×3 D6 D7×2 A7 D6 D7×2 A7 D6 | D7×2 A7 D6 D7×3 D6 A9×2 A7 A9×3 A7 D0×3 A9 A7×3 D6 D7×2 A7 D6 D7×2 A7 D6 |
| A Whiter Shade of Pale | 753 | 612 | A3×2 A2×2 A0×2 E3 E2 D3×2 D2×2 D0×2 A3×2 D2 D3 D5×2 D3×2 D2×2 D0×2 A3×2 D3×2 G0×2 E3×3 | A3×2 A2×2 A0×2 E3 E2 D3×2 D2×2 D0×2 A3×2 D2 D3 G0×2 D3×2 D2×2 D0×2 A3×2 D3×2 G0×2 E3×3 |
| Dock of the Bay | 2373 | 1524 | E3 A5 E3 A5 A0 A2 D4 A2 D4 A2 A3 D5 A3 A2 A1 A0 D2 A0 D2 E3 A5 E3 A5 A0 A2 D4 A2 D4 A2 A3 D5 A3 A2 A1 A0 D2 A0 D2 | E3 D0 E3 D0 A0 A2 D4 A2 D4 A2 A3 G0 A3 A2 A1 A0 D2 A0 D2 E3 D0 E3 D0 A0 A2 D4 A2 D4 A2 A3 G0 A3 A2 A1 A0 D2 A0 D2 |
| Psycho Killer | 1351 | 533 | E5×7 E0 E3 D3 A5 A3 D3 A5 A3 D5 A7 A5 D5 A7 A5 E5×2 E3 E5×2 E3 E5×2 E3 E5×2 | E5×7 E0 E3 D3 D0 A3 D3 D0 A3 G0 D2 D0 G0 D2 D0 A0×2 E3 A0×2 E3 A0×2 E3 E5×2 |
| Roundabout | 380 | 380 | E0 E2 E3×2 A0 A2 D0 D2 E0 E2 E3×2 A0 A2 D0 D2 | E0 E2 E3×2 A0 A2 D0 D2 E0 E2 E3×2 A0 A2 D0 D2 |
| Don't Sweat the Technique | 678 | 635 | A6×3 A8 A9 D6 D8 A6×3 A8 A9 D6 D8 | A6×3 A8 A9 A11 D8 A6×3 A8 A9 A11 D8 |
| A Forest | 1049 | 502 | E5×2 E3 E5×3 A3×2 E5 A3×2 E0 E1×2 E0 E1×2 A3 A5×2 A3 A5×2 E3 | E5×2 E3 A0×3 A3×2 A0 A3×2 E0 E1×2 E0 E1×2 A3 D0×2 A3 D0×2 E3 |
| Murderers Melody | 486 | 388 | D9 D6 D7×2 G6 G9 D9 D7 D6 D7×2 | D9 A11 A12×2 D11 G9 D9 D7 D6 D7×2 |
| Let's Groove | 723 | 168 | E0 E3 E5 E3 E2 E7 E5 E7 | E0 E3 A0 E3 E2 A2 A0 A2 |
| Head Over Heels | 735 | 280 | A0 A2 A0 A4 A0×3 D5 D4 D2 D0 D2 D5 D7 | A0 E7 A0 E9 A0×3 G0 A9 A7 D0 A7 G0 D7 |
| La Grange | 185 | 32 | A0×12 A3 A5 A3 | A0×12 E8 D0 E8 |

These were already as short as possible: Feel Good Inc. (324 mm), Come As You Are (306 mm), All Blues (277 mm), Smells Like Teen Spirit (291 mm), I Love Rock 'n' Roll (135 mm), The Chain (292 mm).
