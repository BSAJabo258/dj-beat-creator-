# Flagship Workstation: plan and status

> **Status note (2.15.0-beta):** Phases 1-4 were implemented in the workstation build after 2.7.2-beta. The table below still records the original six-stage plan; later features (Smart Chop/Render, synth instruments and harmony, texture, Kit Library, MX-16 mixer, Song Path, smart unpacker, Drum Lab) are tracked in `docs/IMPLEMENTATION-STATUS.md` §12. Rows marked NOT STARTED for phases 5-9 have not been re-scoped against that later work.

Governing rule: inspect the real repo, do not invent, do not replace working systems, do not claim untested results.

## Audit (what exists, what the flagship may use)
- Engine API surface is `DBC_OS` in js/studio.js. The workstation is a thin module (js/workstation.js, `BC16_ws`) that only calls it.
- Only scheduler: studio.js `startT/tick/adv/sched`. The workstation does not schedule anything.
- Pad parameters that really exist: gain, pan, tune, att, rel, flt (neg LP / pos HP), choke, rev, mono, mode. The encoder edits only these.
- Time signature is fixed 4/4 in the engine. The bridge shows it read-only.
- There was no master meter. Added: an AnalyserNode pair (L/R via ChannelSplitter) on the master bus, `DBC_OS.meter()` returns RMS and peak. It reports `live:false` until audio has started.

## Phases
| Phase | Scope | Status |
|---|---|---|
| 1 Audit | this document | done |
| 2 Tokens + shell | graphite tokens, landscape shell, five regions | done (tokens are CSS variables in machines.css) |
| 3 Pads + Meter Bridge | 16 pads, banks A-H, tap/select/long-press/double-tap, real meters | done, browser-tested |
| 4 Encoder + Control Bay | touch rotary (turn, press, hold, double-press, fine/coarse), ESSENTIAL / ADVANCED / INTELLIGENCE | done, browser-tested |
| 5 Mode integration (six stages) | SOURCE, SAMPLE, INSTRUMENTS, PERFORM, ARRANGE, FINISH+GUIDE inside the workstation | NOT STARTED |
| 6 Kit carousel | load / replace / borrow / merge / save, tied to Pack Bar | NOT STARTED (double-tap assign opens the Pack Bar) |
| 7 Workbenches | Sound, Kit, Chop, Drum, Melody, Arrangement, Mix, Guide | NOT STARTED (INTELLIGENCE tab has key, duplicate and fill checks only) |
| 8 Responsive + accessibility | | PARTIAL: 44 px targets, keyboard on encoder, three layouts checked in browser |
| 9 Final regression + report | | NOT STARTED |

## Known limits
- Never run on a real phone/tablet or with a real touch screen; only desktop Chrome with simulated viewports.
- Meter values are real analyser readings, but calibration (dBFS scaling) has not been compared with a reference meter.
- Latency not measured. Gesture conflicts tested only with mouse events.
- Encoder is a touch simulation, no hardware encoder is claimed.
