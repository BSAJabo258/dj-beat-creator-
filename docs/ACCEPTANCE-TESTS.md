# BC-16 Acceptance Tests (Phase 0 audit)

Harness: Playwright, `/usr/bin/google-chrome`. Every test dismisses the `#welcome` wizard and the `#smartCard`, loads the demo with `.gear[data-m="td1"] [data-act="demo"]`, and fails on any `pageerror` or console error. Required viewports: 1280×800, 1180×820, 1024×768, 915×412, 390×844, 1440×900.

Legend: **E** exists today (scratch script, outside the repo, to be moved into `tests/`), **P** partial, **N** needs writing.

## A. Baseline (run before and after every change)

| # | Test | Status |
|---|---|---|
| A1 | 13-case acceptance suite (`p0_accept.py`) | E |
| A2 | All 23 pages render, no overflow, no console errors (`qa.py`, `tools/qa_sweep.py`) | E (fix path, add 3 tablet viewports) |
| A3 | Native bridge: share and file save (`nat.py`) | E |
| A4 | Project round trip keeps song and custom pads (`rt.py`) | E |
| A5 | Recording saves a real WAV and a library entry (`rl.py`) | E |
| A6 | Soundboard 64 sounds non-silent and not clipping (`sb.py`) | E |
| A7 | SHUFFLE (`sh.py`) | E |
| A8 | STREAM mode and MY CLIPS persist (`st.py`) | E |
| A9 | Old `.bc16` files from 2.4.0 to 2.6.0 open unchanged | N |

## B. MPC

| # | Test | Status |
|---|---|---|
| B1 | Tap all 16 pads, each fires one voice | P |
| B2 | Switch banks A–H, pads change | P |
| B3 | Switch CHOP and KIT programs | P |
| B4 | REC then play, events land in the pattern, quantized | P |
| B5 | UNDO reverts the last take | P |
| B6 | ERASE, PAD MUTE, NOTE REPEAT, 16 LEVELS | N |
| B7 | No accidental scroll suppression: finger drag on pad area scrolls the page where intended | N |
| B8 | Pads at least 44×44 CSS px at all six viewports | N |
| B9 | Mode strip never covers the pad matrix at any viewport | N |
| B10 | Rotate 915×412 to 412×915 mid-playback: playback continues, no duplicate voices | N |

## C. CUSTOM

| # | Test | Status |
|---|---|---|
| C1 | CUSTOM button on PM-16 lights | N |
| C2 | Tap source, border lights | N |
| C3 | Tap destination, assigned, flash | N |
| C4 | Replace then UNDO restores the old sound | P (BUILD KIT covers `putPad`+`undo`) |
| C5 | Hold CUSTOM about 1 s: sticky; multiple assignments; AUTO-NEXT; exit | N |
| C6 | COPY, SWAP, LAYER, CLEAR each independent, each undo-able | N |
| C7 | No recording event is created while selecting a source | N |
| C8 | Normal playing works with CUSTOM off | N |
| C9 | Whole flow works with touch only, no drag | N |

## D. Sound library and Pack Bar

| # | Test | Status |
|---|---|---|
| D1 | Cartridges Favorites, Cuts, Smart Kits, My Kits, Takes, Library, Store list their sounds | N |
| D2 | Role filter and search by name, role, genre, key | N |
| D3 | Tap audition, PUT ON PAD, destination selected first or second | N |
| D4 | Selecting a kick pad ranks kicks first; 808 pad ranks bass first | N |
| D5 | Save kit, reload page, kit present; kit visible in a different project | N (global kits are new) |
| D6 | Scrolling the sound list with a finger does not trigger a drag or hold | N |

## E. Song and arrangement

| # | Test | Status |
|---|---|---|
| E1 | Existing Song Builder: LOOP THIS PART, REC, NEXT PART, carry, SMART EDIT, channel on/off, PLAY THE SONG | P |
| E2 | Migration: a v2.6.0 project with `song:[0,0,1,…]` loads as the new model and plays the same sequence | N |
| E3 | Create 4 bars, place kick and snare in chosen bars, hat variation, 808, melodic loop | N |
| E4 | Change bar 3 only, bars 1, 2, 4 unchanged | N |
| E5 | Duplicate a section, remove drums from the bridge, add a fill before the hook | N |
| E6 | Play the whole song, no gaps, no doubled events, correct bar boundaries | N |
| E7 | Seek mid-song, playback correct; edit during playback, playback correct | N |
| E8 | Record into selected bars | N |
| E9 | Save, reload, identical arrangement | N |
| E10 | Export WAV, render again from reloaded project, compare (peak and RMS within tolerance) | N |
| E11 | Song longer than 16 distinct patterns | N |

## F. Mixer and export

| # | Test | Status |
|---|---|---|
| F1 | Channel fader, pan, mute, solo change the actual output (offline render compare) | N |
| F2 | EQ, sends, dynamics audible in render | N |
| F3 | Master limiter holds peak under the ceiling | N |
| F4 | Export equals live mix within tolerance | N |

## G. Device, layout and release

| # | Test | Status |
|---|---|---|
| G1 | No horizontal page overflow at six viewports | P (3 viewports) |
| G2 | Touch targets 44×44 where practical, report the rest | P (30 px threshold today) |
| G3 | Browser resize and rotation | N |
| G4 | No lost project data after reload and after crash simulation (kill during autosave) | N |
| G5 | CI: `apk.yml` green, APK installs, signature verifies, version matches `version.json` | N (currently failing) |
| G6 | CI: Pages publish green | N (needs Pages enabled) |
| G7 | Android device launch chain: ink launch, splash, studio, wizard | N (never run on a device) |

## H. Test-suite hygiene tasks

1. Create `tests/` with `conftest`-style helper (server on a free port, wizard dismiss, demo load, error collector).
2. Move A1 to A8 in; replace `file:///home/claude/…` with a local `http.server`.
3. Add `tests/run_all.py` and a CI job so these run on every push.
4. Every implemented feature gets its row marked E before the task is called done.
