# Differences from the reference (f901589)

One line each: what differs, why, and whether it is wanted. The reference is the spec; a line here is never an excuse, only a record that the difference is known.

## Wanted

- **The tile a returned pod is buried on.** The reference draws it from its own random stream (`freeSpot`); the rewrite from the dice by the seed, the pod's number and the cell, so with no free pod slot the tile can differ for the same game. The rule is the same: the free baked pod slot nearest where he came in, else a free tile 3 to 6 from it (step 9g, DECISIONS.md).
- **A returned pod's id.** The reference's `r<n>` counts one `nextId` for creatures and pods; the rewrite's `n` is the adapter's number for the pod. Nothing reads the number but the Station, which keeps the pod's id as an opaque text.

## Known gaps (not wanted; each waits for the act it belongs to)

- **The ✓ words when nothing stands in front, the ones still waiting: "Face the stone", "Face the strike mark", "Face the beat" (and the first walk's "Turn" toward a buried pod), and "Keep still" when a creature near has noticed him.** "Keep still", "Turn <way>", "Way back: <way>" and "Face the pod" are built (rewrite-acts-1, `rules/idle*.mjs`); the rest wait for their things (a charged stone, a strike mark, a buried pod's beat, the Loika's notice and "Keep still · until dusk"). A Loika in sight does not change the word: the reference says "Keep still" (a hold on her) only once she has noticed him or is settling, which the rewrite's Loikas never do. With a set piece the rewrite does not hold yet standing in front (a dew cup, a tuft, a stone), or fruit in the hand, the check button says nothing, as before. Because the label takes room on the bottom line, the reference then shows the place's short form ("2 to take") where the rewrite, with room to spare, shows the long one ("fruit north").
- **The lead of "Turn <way>" is the reference's, minus what the rewrite does not hold, and is not kept across a reload.** The reference counts warm stones, dew cups, tufts and strike marks among the finds a place still holds; the rewrite counts pods and what lies under slabs, so where those pieces exist in real play the lead can point elsewhere. The Calls made in a place (`place.calls`) and the pinned lead are not in the save, so after a reload the first ✓ keeps still until a Call is made again (the reference saves `callsAt`). Waits cost one light as in the reference.
- **The bottom line's place part when a Loika is in sight ("Mallow · a wild Loika") and the way arrow at its right end.** The same acts' words; not built.
- **The first press on a fresh page.** The reference opens its "Expedition 1 · Start here" map of the land first; the rewrite opens on the reach view of the start cell. Not in the lead's four; noticed on the way and left for the owner's walkthrough.
- **Expedition 2 starts with the light of the end, not at dawn.** The reference sets out the next expedition at the start of a new day ("A new day · you set out at dawn", light 0); the rewrite keeps the day clock (562 at the end of the first). Already named by step 9d (per-expedition state carried over); `parity/play-9e.mjs` shows it on the first press after ✓ "Next expedition".
- **The dusk, night and dawn cards are not built.** The reference shows each once a day and ✓ passes it; the rewrite puts the line in the message box. The replay of step 9e runs with the reference's cards switched off (the harness never had their pictures); a task for the render and ui jobs.
- **The field menu has only End expedition and the Case.** The reference's first row is Leave this place (then End expedition, Wait, Probe, the Case, Riding, the Log): known from step 7; the player of step 9e leaves out the reference's two ↓ presses.

## The page frame (rewrite-frame-1: tabs, Options, the dock row, the build line)

Empty by design (the rewrite has not the thing the reference's page holds there):

- **Options holds one row of the reference's panel: "Reset the whole game"** (its words and its two confirms, copied; the second confirm erases every `mbrw-` key of this browser at the next load, as the reference does at its own). Empty: "Send a note" (the play note), "Playtest waits", "Lab bench", "Developer tools" and the Observer row, "Companion" (A or B), "Name list", "One place everywhere", the foot line "Changes apply when you press Done...", and the release-number line (the rewrite's build.json has no version). The first confirm leaves out the reference's last sentence ("To change only the map, use New world on the Companion."): there is no New world. The mute row beside it was added by the sound job in its own words ("Mute sound" and a box); the reference's are "Mute sounds" and a switch.
- **The "Out" / "Docked" button opens the dock's sheet without the dock's e-paper picture.** The reference draws it from the Caddy service's face (`caddy/face.mjs`); the rewrite has no Caddy, so the sheet holds the two cradle lamps with their words and Done. Dock and Lift stay on the Dock key (in the reference too: the "Out" button never docks or lifts).
- **The Dock key's "⇧D" hint, and the Shift+D key itself.** Not built (a page key of the reference's; the rewrite's Dock control is the key under the screen).
- **The reference's Keys ? panel and size control** (laptop forms only; a phone has neither). The keys paragraph of the first rewrite page is gone.
- **The build line has no release name** (the rewrite's build.json has none): "build <short> · YYYY-MM-DD HH:MM Mexico City", from `builtAt`.

Known gaps (not wanted):

- **The Companion's panel and key tray.** The reference puts the Companion's screen in the same rounded panel with its round keys under it (as the Station's); the rewrite shows the canvas and a plain pad. Not in the lead's note of 12-01 22:23; named here for the next look.
- **A kept tab.** The reference reopens on the tab last in view; the rewrite always opens on the Companion.
- **The asleep Station's window.** The reference shortens the Station's window above the keys to make room for the note; the rewrite stacks the note above the whole panel (the page is a column, not the reference's fitted layout), so the dock row stands about 7 px higher at 412 x 915.
- **Step 11a, the Probe: only the flag is a sign met.** The other signs need the rules that meet them (the reference shows 36); the Probe draws all 36 tiles from the baked art and shows those the rules write. Tier 2 reach and hold are the realm's tier 1 values (the rewrite plays tier 1); there is no patch-shield line (the rewrite has no shield loss); the field guide shows the species names and its picture slot is empty.
- **Step 11a, her page: no last seen, habits or where she keeps; "Gone home · day N" has no day.** The rewrite keeps the day and place she was met, her state (fed, asleep in her pod, in the Case) and her pod, which is what the stills show; the rest needs rules not built.
- **Step 11a: the field menu's rows differ, so the key presses to the Probe differ from the reference README.** The Probe row is Down once on the map menu and Down twice in a place (her page, End expedition, then Probe); the reference has Wait, Full map, Leave this place, Look around and Riding rows between. `parity/shoot-11a.mjs` carries the keys.
- **Step 11a duplicates 11b's pieces on purpose, to be merged: the part-of-day pictures, the tab frame and `her_from`** (11b: `book_from`). Each job kept to its own files; a later step makes one.
