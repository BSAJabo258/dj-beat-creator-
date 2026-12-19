# BC-16 control audit (2.18 · MPC-first)

The main screen is the **MPC**: a full-screen, landscape workstation. The pads (or the keys) stay on screen
whatever you are doing. Every other function is a tab in **one control bay** on the right, so there are no
separate full-screen editors to switch to. Every control is sorted into one of five classes:

1. **Essential**: always on screen.
2. **Contextual**: in the bay. The bay follows the selected pad, cut, pattern or section.
3. **Automated**: the app does it, so the producer never has to.
4. **Advanced**: kept and reachable in the full studio (✕ on the MPC; the MPC rail button brings it back), or through a bay button.
5. **Redundant**: removed or merged into something else.

## Always on screen (1 · essential)

| Control | Where | Notes |
|---|---|---|
| 4×4 pads | left | tap = play + select (velocity from where you hit), hold = pad menu, double-tap an empty pad = pick a sound (Pack Bar, AUTO-NEXT) |
| Banks A–H | under the pads | |
| Performance strip | under the banks | FULL (level) · HALF (level) · 16 LVL · REPEAT + rate · MUTE (pad mute mode) · ERASE · TC (time correct) · KEYS |
| KITS · MIX · project · bank · tempo · bar.beat · PLAY/REC lights · master meter · MASTER | top meter bridge | |
| PLAY · STOP · REC · UNDO · P1–P8 | bottom transport | |
| Bay tabs: PAD SAMPLE EDIT MIX FX INST SEQ ARRANGE AUTOMATE AI | top of the bay | |
| Selection display | under the tabs | what the bay is working on, with its waveform |
| 4 Q-LINK knobs + the main encoder | bay | the encoder runs the focused Q-LINK and shows its name, value and range; drag, wheel or − / + |

## The bay (2 · contextual)

| Tab | Q-LINKs / encoder | Tool | Buttons |
|---|---|---|---|
| PAD | LEVEL, PITCH, PAN, CHOKE (+ ATTACK, RELEASE, FILTER on the encoder) | ONE SHOT / GATE / LOOP / LATCH | MUTE, SOLO, MONO, 16 LEVELS, RESET PAD |
| SAMPLE | CUTS (browse and hear every cut in the song) | the Pack Bar, docked in the bay (Favorites, Cuts, Smart Kits, My Kits, Takes) | PUT CUT ON PAD (then moves to the next empty pad), CHOP → PADS, LOAD SOUND, KITS & PACKS |
| EDIT | START, END, FADE IN, FADE OUT (+ PITCH, LEVEL) | waveform: drag the START / END handles | REVERSE, STRETCH (follow tempo), LOOP, RE-CHOP, ▶ AUDITION, RESET (the source is never changed) |
| MIX | PAD LVL, PAD PAN, DRUMS, MUSIC (+ LOW, MID, HIGH, GLUE, CEILING) | 16 pad faders (drag; tap selects the pad) | MUTE, SOLO, ALL UNMUTED, FULL MIXER (MX-16) |
| FX | PAD FILTER, PAD TAIL, MASTER FLT, PUMP | performance FX pads (hold, let go to stop) | PAD REVERSE, FILTER OFF, PUMP OFF |
| INST | ATTACK, RELEASE, TUNE, TONE | built-in instruments: tap one to put it on the next empty pad | KEYS ▶ / ◀ PADS, 16 LEVELS, KEY TOWER |
| SEQ | PATTERN (queues while playing), SWING, TC, TEMPO | 16-step grid for the selected pad, with bar pages | ● REC, OVERDUB, NEW TAKE, DUPLICATE, × 2 LENGTH, CLEAR |
| ARRANGE | SECTION / PLAYS (which pattern a section plays) | the section strip (tap to select) | AUTO ARRANGE, ▶ PLAY SONG, + ADD PATTERN, EXPORT WAV, EXPORT MP3, MIDI (the song, or the pattern if there is no song), CLEAR SONG; with a section: ▶ FROM HERE, REPEAT, EXTEND, ◀ MOVE, MOVE ▶, DELETE, EDIT IN MPC |
| AUTOMATE | the lane's value (FILTER, PUMP or SWING) | lane picker + lane drawing with playhead | READ, WRITE, OFF, SWEEP ↗, SWEEP ↘, CLEAR LANE |
| AI | | the result of the last action, in words | ⚡ FULL AUTO, SMART CHOP → PADS, SMART KIT, NEW BEAT, DRUMS FROM KIT, AUTO ARRANGE, MIX ASSIST, RANDOM KIT |

**KEYS surface** (replaces the pads in place; the MPC stays on screen):
- **PIANO**: in-scale keys are bright, the root is marked, the octave is shown; slide your finger for a glissando.
- **NOTES**: the 16 pads play the scale in rows.
- **CHORDS**: scale chords (triad, 7th, sus2, sus4, power). Each is colour-coded by quality: major amber, minor cyan, diminished red, augmented violet.
- **PROG**: four ready progressions (POP, SOUL, MINOR, LOFI), one row each.
- **Also**: OCT −/+, SUSTAIN, and velocity from where you touch the key. The key and scale are global: the song's.

Every AI button writes real pads, patterns or song sections that can be played, edited and undone. Each one
reports what it did, such as "13 pads laid out as a boombap kit on bank A".

## The app does it (3 · automated)

| Was a control | Now |
|---|---|
| Tempo / key / beat-grid detection | runs on load |
| Chop recipe choice | beat-locked chop on load; RE-CHOP / CHOP → PADS when wanted |
| Slice classification (kick / snare / hat / tone) | runs after every chop (2.18 fix: it used to be skipped after a re-chop) |
| Kit building | after-load setup; SMART KIT (2.18 fix: it no longer empties the bank when nothing fits) |
| Writing parts, song structure | ⚡ FULL AUTO, NEW BEAT, DRUMS FROM KIT, AUTO ARRANGE |
| Master chain (glue, ceiling) | on by default; MIX tab |
| Song export length | a song exports once at full length (2.18 fix: songs used to repeat 4×) |

## Kept for deep work (4 · advanced)

These are in the full studio (✕), unchanged: TAPE DECK, DRUM LAB, PACK STORE, SAMPLER, SLICE BRAIN, SOUND BROWSER,
STEM SPLITTER, SOUND SORTER, KIT FORGE, DRUM MACHINE, STEP SEQUENCER, BEAT BRAIN, KEY TOWER, PIANO, LAYER RIG,
LAUNCH CONSOLE, DJ MIXER, SONG BUILDER, AUTO PRODUCER, SONG ARRANGER (render options, kit zip), PROJECT MANAGER.
Export is in ARRANGE (it uses the studio's render, so length and format behave the same); render options and project save stay on the studio's FINISH stage.

## Removed or merged (5 · redundant)

| Removed | Replaced by |
|---|---|
| The 2.18 left "instrument panel" (`js/instrument.js`, `css/instrument.css`) | the MPC bay; its stage jobs are now tabs |
| Workstation ESSENTIAL / ADVANCED / INTELLIGENCE tabs | the ten bay tabs |
| KITS carousel under the pads | KITS on the bridge, KITS & PACKS and RANDOM KIT in the bay |
| Pack Bar as a bottom sheet over the pads | docked in the SAMPLE tab (it still opens as a sheet from the studio) |
