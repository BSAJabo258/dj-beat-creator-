# BC-16 engineering principles (standing direction from the owner)

The instrument is engineered as one system: the interface, audio engine, editing tools, navigation, analysis and automation share one understanding of the project. Intelligence is built into the instrument, not bolted on as separate gimmicks.

## Definition of done (every feature)
Does this make producing music easier, faster, more intelligent and more enjoyable? A feature is not finished if:
- it needs many unnecessary interactions to reach;
- an automatic result sounds wrong (an automatic chop, loop or fill);
- a control looks good but does not work reliably;
- it works alone but breaks another workflow.

## How work is done
1. Audit what exists. Keep what works; do not replace working parts only to make the architecture look cleaner.
2. Map the architecture and dependencies (docs/DEPENDENCY-MAP.md).
3. Design the interaction before building controls.
4. Build in dependency order, one subsystem at a time, with real integrations and acceptance tests (docs/ACCEPTANCE-TESTS.md, tests/).
5. Test functions, whole workflows, performance and devices. Tests must prove the feature, not only that it loads.
6. Refine from real production scenarios: make beats, chop samples, build songs, and note where the interface slows the producer down.

## Standards
- Every control has one defined purpose and says what happened (visual or spoken feedback for every action).
- Same navigation in every workspace. No unneeded windows or menus.
- Non-destructive editing, undo for every change, instant audition before committing.
- Touch-first, responsive for phone, tablet and desktop. Minimum 44 px targets. Scrolling a list never triggers an action.
- Musical reasoning (loops, chops, fills, transitions, arrangement) lives in the engine and is used by the GUI. Suggestions never destroy the original idea: they preview, then apply as one undo step.
- Nothing is called finished until the beta label comes off, and that happens only when the owner says so.
