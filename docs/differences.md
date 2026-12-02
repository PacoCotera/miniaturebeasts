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
