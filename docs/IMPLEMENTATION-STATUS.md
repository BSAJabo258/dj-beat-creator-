# BC-16 Implementation Status (Phase 0 audit)

Baseline: `main` @ `40d945c`, v2.6.0. Evidence for "working" comes from browser runs in Chrome (Playwright) on 2026-11-29: acceptance suite 13/13, no console or page errors across all 23 pages at 390×844, 915×412 and 1440×900. Nothing has been verified on a real phone or tablet.

## 1. Confirmed working

| Area | Evidence |
|---|---|
| Load song, tempo, key, hit detection, beat-locked slicing | acceptance suite, demo load |
| PM-16 pad play, banks A–H, CHOP and KIT programs | acceptance suite |
| Pattern record, overdub, undo (banks, patterns, song) | acceptance suite |
| Song Builder: loop part, NEXT PART, carry, playSong, jumpPart | acceptance suite, manual run |
| BUILD KIT (two-bank CUSTOM assignment, undo, save kit that keeps the original track) | `bd.py`, `rt.py` round trip |
| Project save and reload (`.bc16`), SAVED FILES library, recordings saved as WAV | `rl.py`, `rt.py` |
| SHUFFLE (pattern, start playback, cycles slice modes) | `sh.py` |
| Soundboard: 64 synthesized sounds render, no clipping | `sb.py` |
| STREAM mode, MY CLIPS: add, play, hold or loop, edit, persist across reload | `st.py` (scratch) |
| Splash to studio hand-off | browser run; native launch **unverified on device** |
| Phone portrait dock layout on pad pages | screenshots 390×844, 360×740 |
| Native share and file save (Capacitor) | `nat.py` (mocked bridge) |

## 2. Confirmed defects

| ID | Defect | Where | Severity |
|---|---|---|---|
| D1 | **Fixed in 2.6.1-beta, pending green CI run.** APK workflow fails at SDK setup (`tools` package retired). No CI APK has been produced for 2.4.0 to 2.6.0; APKs delivered so far were built locally | `.github/workflows/apk.yml` | High |
| D2 | Pages publish fails: Pages not enabled for the repo. Not a code bug | repo Settings, Pages | Medium |
| D3 | **Fixed.** Version now comes from `VERSION` (2.6.1-beta); versionCode = 100 + run number. Was: CI `versionName` is `2.0.<run>` while the app is 2.6.0 | apk.yml | Low |
| D4 | **Fixed.** Moved to `tests/`, repo-relative. Was: `tools/qa_sweep.py` hardcodes `file:///home/claude/dj-beat-creator-/index.html` | qa_sweep.py | Medium |
| D5 | **Fixed.** `tests/run_all.py` runs 9 tests from a clean clone; CI job `tests.yml`. Was: only one test script in the repo. About 70 scratch tests, including the 13-case acceptance suite, live outside the repo and cannot be re-run by anyone else | repo vs workspace | High |
| D6 | **Kit Forge fixed in 2.6.3-beta** (touch scrolls, no hold or drag for fingers, PUT ON PAD; see section 7). Still open for the MPC pad surfaces, which keep `touch-action:none` on purpose, and for the two other hold layers (studio.js LP_SEL, os.js hold-to-learn). Was: Kit Forge and pad surfaces use `touch-action:none`, `preventDefault` on pointerdown, a 450 ms hold, and three overlapping long-press layers. Touch scrolling is blocked on those elements | os.js L232-250, L745-749; studio.js L806-819; engine.css | High (tablet) |
| D7 | PM-16 has no CUSTOM control. CUSTOM exists only as the BUILD KIT modal | build.js, machines.js | Medium |
| D8 | Song model is `PS.song = [patternIndex…]`, 16 patterns max, shared references | studio.js L11-12, L1141-1172 | Design limit |
| D9 | Many controls are under 44×44 px at landscape and desktop (qa_sweep counts under 30 px). Phone portrait is fine on pad pages only | qa_sweep output | Medium |
| D10 | Dock layout covers only pad pages and only phone portrait. Tablet sizes 1024–1180 fall across two breakpoint systems (900 and 1099) | machines.css, os.css | Medium |
| D11 | MP3 export needs `lamejs` from a CDN; fails offline | studio.js L611, L750 | Low |
| D12 | Soundboard viral bank is synthesized stand-ins, not real clips. Not a defect, but must not be described as the real sounds | soundboard.js | Note |
| D13 | **Fixed in 2.6.4-beta.** Pack Factory sent requests to a third-party sunoapi.org-compatible service (`apibox.erweima.ai`) with the person's own key, kept in localStorage when "remember" was ticked, and spent their credits. Removed: no remote generation, polling or key; the old key, jobs and choices are cleared from localStorage on start; tracks already in the device library stay. The page is now DRUM LAB (local pattern generation planned; Beat Brain button meanwhile). Test `t12_drum_lab.py` | os.js | High |

## 3. Missing features (vs the redesign brief)

| Feature | Status |
|---|---|
| Permanent horizontal PLAY / PROGRAM / SOUND / SEQUENCE / KEYS / FX / MIX / SONG strip | `#machKeys` exists with different keys; not the instrument-mode set |
| PM-16 CUSTOM, sticky mode, SWAP, LAYER, COPY vs REPLACE | Missing (only overwrite plus undo) |
| Pack Bar (cartridges, role filters, search, PUT ON PAD, AUTO-NEXT, global My Kits) | Missing. Kits are per song in localStorage. Library, Kit Forge and soundboard are separate |
| Bar-by-bar arranger (ruler, track lanes, clips, sections, mute/solo per track) | Missing |
| Versioned arrangement model and migration | Missing |
| MX-16 mixer (strips, EQ, sends, dynamics, meters wired to playback) | Missing. BLUEPRINT.md §0.4 and §6.6 specify it as "new unit — currently missing"; README does not list it. A master limiter exists on the soundboard bus only |
| SQ-8: velocity lane, nudge, probability, ratchets, piano roll | Not confirmed present; needs per-feature check in Task 2 |
| Sampler region select, trim, loop-point detection, send region to pad | Partial (slicing yes, region editing not confirmed) |
| KT-3 chord mode, arpeggiator, 808 glide, presets | Scale lock and MIDI exist; others not confirmed |
| Stem export, automation in export | Missing |

## 4. Risks to preserve

- `PS` serialization (`snapshot()` L220, restore L228) is shared by `.bc16`, autosave versions and kits. Changing it silently breaks saved projects.
- `startT/tick/adv/sched` is the only scheduler. Arrangement must feed it, not replace it.
- `DBC_OS` is the only API the UI layers use. Keep method names; add, do not rename.
- Three coexisting long-press systems and the `swallow` click suppressor mean a touch fix in one place can re-break another.

## 5. Recommended task order and gates

| Step | Gate before moving on |
|---|---|
| 0.1 Fix `apk.yml` (`packages: ''` or `platform-tools` only), set `versionName` from `version.json`, enable Pages | A green CI APK run that installs |
| 0.2 Move the scratch tests into `tests/`, make paths relative, add a `tests/run_all.py` | Suite runs from a clean clone |
| 1 PM-16 workspace | qa_sweep clean at the six required viewports; 44 px targets on pads and transport |
| 2 CUSTOM | All CUSTOM acceptance tests |
| 3 Pack Bar | All Pack Bar tests; no required drag |
| 4 Arrangement model (data and tests first, UI later) | Old projects load identically; playback of migrated song matches the old one sample for sample |
| 5 Song Workstation | Song creation scenario passes; export matches playback |
| 6 Mixer and export | Exported mix equals the live mix within tolerance |
| 7 Release | Full suite, CI APK, device check |

## 6. Task 2 progress (PM-16 workspace), v2.6.2-beta

Done:
- Instrument mode strip inside the existing `#machKeys`: PLAY, PROGRAM, SOUND, SEQUENCE, KEYS, FX, SONG, on PM-16, SQ-8, KF-2, KT-3 and SB-16. Each mode is a real page or pad mode (PLAY and PROGRAM are the pad card's Play and Edit; SOUND is Kit Forge; KEYS is Key Tower; SONG is Song Builder; FX shows the Q-links and pad functions). No second navigation framework.
- The pad deck now stays beside Kit Forge, Key Tower, Piano, Layers, Song and Arranger on tablets (it already did on Sequencer and Launch).
- The strip takes its own row at 1280 px and below, so machine titles are no longer cut off.
- 44 px touch height on the strip.
- Test `tests/t10_mode_strip.py` (167 checks at 1180×820, 1024×768, 1280×800, 390×844, 1440×900): 7 modes in order, routing, active light, strip never overlaps the pads, deck stays on screen, transport keeps playing through every mode change, selected bank survives.

Not done yet in Task 2:
- **MIX** is not in the strip because the MX-16 mixer does not exist (no mock buttons).
- Removed the duplicate PLAY and EDIT keys from the PM-16 key list; the strip owns them. ARRANGE stays.
- Touch handling (D6): `touch-action:none` and the three hold layers are unchanged. Finger scrolling over the pad area and Kit Forge cards is still blocked.
- Phone landscape (915×412) keeps the screen-beside-pads layout with small pads; not redesigned.
- The dock layout still covers only pad pages in phone portrait.
- On a phone in portrait the deck sits below the main area on Kit, Keys and Song pages (scrolls), unlike the fixed pad dock.

## 7. Touch fix (Kit Forge), v2.6.3-beta

- `holdable()` (os.js): fingers and pens no longer call `preventDefault`, start the 450 ms hold, or start a drag. A still tap taps; a drag scrolls the list. Mouse hold and drag are unchanged.
- Cut cards use `touch-action:pan-y` (was `none`). Slots and the cut grid also `pan-y`.
- New **PUT ON PAD** button above the cuts: tap a slot to light it, tap a cut to hear and choose it, press PUT ON PAD. Label shows the target (for example "PUT #2 ON G01"). Existing undo covers it.
- Test `tests/t11_kitforge_touch.py` at 1180×820, 1024×768, 390×844 (real touch events through CDP) plus 1440×900 mouse: tap lights slot, tap chooses without assigning, a long press does not assign, a finger drag scrolls the list without assigning or changing the choice, PUT ON PAD assigns, UNDO reverts, mouse drag and hold still assign.
- Not changed: the MPC pads keep `touch-action:none` (needed for multi-finger drumming). The LP_SEL quick-send hold (studio.js) and hold-to-learn bubble (os.js) are untouched; they are cancelled by movement but still start after a still half-second press on their targets.
- Layout note: at 1180×820 the Kit Rack and Cut Library panels scroll inside a short frame, so bottom slot rows sit below the fold until scrolled.

## 8. Task 3 — PM-16 CUSTOM (2.6.4-beta)
- CUSTOM button in PAD FUNCTION. Tap = one-shot; hold ~1 s = sticky (STICKY tag; press CUSTOM again or DONE to exit).
- Flow: tap source (auditions, nothing changes) → tap destination. Source survives bank switches. AUTO-NEXT outlines the next empty pad.
- Ops: COPY (empty pad only, otherwise explains), REPLACE, SWAP, LAYER (adds up to 3 extra sounds to a pad that has one), CLEAR. Each is one UNDO step. Reuses `pushUndo`/`deep`; no second pad engine.
- LAYER is real: `pad.lay[]` plays in `hit()` and `sched()`, so layered pads sound together live and in patterns. Badge shows "N×".
- Limits: layers are not yet editable per-layer (level/pitch) and are not shown in the Kit Forge panel; they are saved with the project state (banks are serialised whole) but this has only been checked in the browser. Library sources for CUSTOM arrive with Task 4.
- Test: tests/t12_custom.py. All 12 suites pass.

## 9. Task 4 — Pack Bar (2.6.5-beta)
- PACKS button in the PM-16 PAD FUNCTION row opens a bottom sheet (js/packbar.js). It can shrink to a slim bar while you tap pads.
- Cartridges: FAVORITES, CUTS (the song's slices), KIT PADS (what is on the 8 banks now), MY KITS (global, any project), TAKES (saved recordings and soundboard prints).
- Role chips (kick, snare, hat, 808/bass, tone, perc, loop) and search over name, role and key.
- Tap a sound = hear it and select it. Destination first: tap a pad (dashed yellow outline). Sound first: press PUT ON PAD, then tap a pad. AUTO-NEXT moves the destination to the next empty pad. Every put is one UNDO step.
- Choosing a pad that already has a kick (or snare, hat, 808/bass sound) lists that role first.
- MY KITS: SAVE BANK AS KIT stores the 16 pads as audio in IndexedDB (`bc16packs`), so a kit works in a different project. LOAD KIT fills the current bank in one undo step; DELETE KIT removes it. Layers are not stored in a kit.
- The list scrolls with a finger and uses click, not pointerdown, so scrolling never selects or assigns (tested with real touch events).
- Not built: the STORE cartridge (nothing to sell yet), genre in search (slices carry no genre), per-sound level/pitch preview, renaming kits.
- Tests: tests/t13_packbar.py.

## 10. Task 5 — Arrangement model v2 (2.6.6-beta). Data only, no new screen yet.
- `js/arrangement.js` (pure, no DOM): tracks (`pat` drives the scheduler, `audio` reserved), clips on whole-bar positions, named sections, `toChain()` (arrangement → the pattern list the scheduler plays), `fromSong()` (old list → arrangement), `migrate()`, `validate()`, and edit functions (add, move, resize, split, duplicate, delete, ripple delete, sections, tracks, mute, solo). Edits never change the object you pass in.
- The scheduler is untouched: it still plays `PS.song`. `PS.arr` is kept in step by `arrGet()`; if an older editing tool changes the song, the arrangement is rebuilt from it.
- Saved projects carry both `song` (so older app versions still open them) and `arr`. On open: a valid arrangement that matches the song is kept; a newer version, a damaged one, or one that disagrees with the song falls back to the song, and the app keeps a plain note (`DBC_OS.arrNote()`).
- UNDO now restores the arrangement too. `DBC_OS.arr()` reads it and `DBC_OS.arrSet()` validates and applies one as a single undo step.
- Known limits: sections are dropped if an older editing tool changes the song afterwards (no UI creates sections yet, so nothing is lost today; Task 6 will route editing through the model). Audio tracks and clip-level patterns are stored but not played yet. A clip shorter than its pattern still plays the whole pattern once.
- Tests: `tests/arr_model.test.js` (43 checks in Node) and `tests/t14_arrangement.py` (old project migration, same playback order, save/reopen, undo, refused bad edits, newer/damaged files).

## 11. Task 6 — Song Workstation (2.6.7-beta)
- `js/songws.js` adds a timeline at the top of the SONG ARRANGER card (the old song-order buttons, export and SONG MODE row are unchanged below it).
- Bar ruler, SECTIONS lane, one lane per track (M mute / S solo on the track header), clips sized by bars, zoom − / +, a green playhead that follows the scheduler while a song plays.
- Everything is a tap. BRUSH picks a pattern, then tap an empty lane spot to place it. + PART adds the current pattern at the end. Tap a part for: ◀ BAR / BAR ▶ (move), − / + REPEAT (how many times it plays), ‹ PATTERN / PATTERN › (swap pattern, keeps repeats), SPLIT, DUPLICATE, MAKE SECTION, ▶ FROM HERE, REMOVE (closes the gap). Tap a section to rename it (typed name or Intro/Verse/Hook/Bridge/Outro), play from it, or remove it (the parts under it stay).
- Every edit goes through the model and `DBC_OS.arrSet` (validated, one UNDO step) and the scheduler plays the chain the arrangement produces. Overlaps and impossible edits are refused with a plain message and change nothing.
- Older editing tools (Song order chips, SMART/NEXT PART, Build) still work: the arrangement is resynced from the song list, keeping sections and other tracks. A part that repeats is shown as separate parts afterwards (plays identically).
- Model additions: `setPat`, `barOfChain`, `resync` (51 Node checks). Tests: tests/t15_songws.py (both a desktop and a phone size, with real touch swipes).
- Known limits: the track header M/S buttons are 25×22 px on a phone, under the 44 px target (the lane is 44 px tall); the timeline sits inside the existing SONG ARRANGER frame, which is narrow in phone portrait; there is only one pattern track in the UI (the model supports more, and audio tracks are not playable yet); clips cannot be dragged (tap controls only, by design for now); the playhead is at pattern-part resolution, not sample accurate; not tested on a real phone.

## 12. Later builds — 2.7.0 to 2.15.0-beta

Verified in browser tests under `tests/`; still not run on a physical device.

- **2.7.0-2.7.1-beta Kit Importer and song types**: ZIP/folder kits sorted into banks (drums, 808, chops, loops, vocals, FX), duplicate/overwrite protection, what-it-uses readout and 808 role from name/pitch (`t18_kitimport.py`, `t19_songtype.py`).
- **2.7.2-beta Smart Chop and Smart Render**: classic/musical/performance chop recipes; render loop, pattern, section or whole song (`t20_smartchop.py`, `t21_smartrender.py`).
- **Full-screen KEYS and workstation phases 1-4**: role-sorted keys layers, drum rack, recording and pattern chain (`t17_keysplay.py`); workstation shell, real master meter, 16-pad surface and touch encoder (`t22_workstation.py`, see `docs/FLAGSHIP-PLAN.md`).
- **2.8.0-2.9.0-beta instruments and harmony**: 8 built-in synth instruments and chord/bass/melody writer in key (`t23_instruments.py`, `t24_harmony.py`); texture sounds and whole-song harmony by section (`t25_texture.py`, `t26_songall.py`).
- **2.10.0-2.10.1-beta Kit Library**: pack carousel works with no song; load pack/bank/sound, merge, add-once; removed Detroit and Flint from user-facing names (`t27_kitlibrary.py`).
- **2.11.0-beta MX-16 mixer**: bus faders, mute/solo, EQ, glue, true limiter ceiling and meters; export uses the live chain (`t28_mixer.py`).
- **2.12.0-beta workstation kits and remembered folder**: save/load kits in the workstation; Downloads folder remembered and rescanned automatically (`t29_wskits.py`, `t30_autoscan.py`).
- **2.13.0-beta Song Path and folder help**: native folder picker, all-files access, Downloads scan, Song Path guide, random kit, memory-safe batch loading and lighter dropdown menus (`t31_songpath.py`).
- **2.14.0-beta smart unpacker**: native ZIP streaming, listening-based labels, dedupe, compact index and lazy audio (`t32_unpacker.py`).
- **2.15.0-beta Drum Lab replaces Pack Factory** (merged from `claude/drum-lab-phase1`): no remote music API, polling or stored key; the old key and job list are cleared on start while the on-device sound library is kept. Drum Lab's own local pattern generator is still pending; its Beat Brain button writes patterns meanwhile (`t12_drum_lab.py`).
