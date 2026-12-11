# loika-eat-place-1: the Loika's four signed eat frames are placed; draft PR 981 on hold; live stills wait for the deploy
Ran as: Sonnet 5.5 (claude-sonnet-5-5). Branch loika-eat-place-1 on the rewrite. No notes file existed.

## What changed
- tools/bake-creature-art.mjs: new `--eat <folder>`; eat-0..3 are checked by sha against the ledger (ids 1ed3ce9c41, f415e3dcea, 2b838754a5, a7f8a34d89; shas 0f4f7777..d7517, 85477285..d296d43, f73fd7d9..75612, de2c4946..989da; all four found in mibi-art art/desk signed.jsonl), kept byte for byte, written as assets/creature/loika_eat_0..3.png. Baker `--check`: green.
- assets/creature/manifest.json: sources and entries 47..50; baked/pack/creature.pack rebuilt by tools/art-pack.mjs (`--check` green; check-assets 549 = 549).
- src/data/creatures.mjs (CREATURE_ENTRY_EAT 47, CREATURE_EAT_FRAMES 4, entries 51), store/creatureart.mjs, store/walkart.mjs, main-load.mjs: the pack reader hands the frames out as art.creature_eat.
- src/render/fx.mjs: pose.eat = her beat frame (frame & 3, one per 417 ms beat) while a plain Loika eats, else -1. She eats when her state is eat (fruit on the ground) or she is fed from his hand (night.eat); both cases. src/render/world.mjs draws it.
- Idle, walk, sleep unchanged; shake and alert keep their old tokens; saddled Loika and other kinds unchanged.
- docs/assets.md, docs/art-format.md updated. Test: one new test in src/render/fx.test.mjs (eat frames in order, none for another kind or a Loika not eating, hand-fed case). No existing test pinned the old eat picture.

## Palette
No new colours: tables.json and assets/walk/ are unchanged by the rebake; the baker says palette ranges unchanged (`kinds` range same). The light tables are unchanged, so dawn, morning and afternoon still send no colour to a kinds number (bugs 218 and 222).

## Tests run (once, on what changed)
fx, creatureart, main-fx, wild-motion unit files: pass. art-pack --check, check-assets, bake --check, check-sizes (no new offender after splitting two helpers), check-maint: ok. Played the real game locally (page on this branch, seed 1, 1576x846): took fruit, offered it to Mallow, she bites with head down and up. Not the full suite, not CI.

## For the art director
Local, not live: tools/credit-runner/runs/loika-eat-place-1/eat-still-meadow-1576x846.png (page at the owner's size, Mallow just fed) and eat-bite.gif (about 2.6 s, crop around her, 5x). Live stills on /rewrite/ must be taken after the deploy; I could not (rule 17: nothing is "fixed/live" yet). The pixel desk posts these to desk:art.

## What still looks wrong / not done
- Live check after deploy not done. The PR is a draft with `hold`; the lead marks it ready.
- The signed frames' own notes (final.md of loika-eat-frames-1): render 2 and 4 eye about 1 px low; not mine to change.
- Eating the fruit on the ground (ST_EAT) uses the same frames by the same code; only the hand-fed case was played, the ground case is covered by the unit test.
- Scratch scripts for the play were in /tmp, not committed.

NEXT STEP: lead marks PR ready after the art director looks; after deploy, one still and one capture on live /rewrite/.
