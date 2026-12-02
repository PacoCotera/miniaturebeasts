// Writes parity/fixtures/loika-ids-s1.json: the ids of every wild Loika of seed 1's realm, from the reference's own manifest (baked/land/f901589-1/seeds/1/creatures.json; baked/land is git-ignored, rebuilt locally).
// A Loika's name is the one at her rank among these ids (sorted), so the replays' start needs the whole list: the tracked baked/creatures.json holds only the 10 Loikas of the seven baked places (rank 7 for her, not 93).
// usage: node parity/make-ranks-s1.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const here = (rel) => new URL(rel, import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(here('../baked/land/f901589-1/seeds/1/creatures.json'), 'utf8'));
const ids = [];
for (const place of Object.values(manifest.places)) for (const id of place.loika) if (id >= 0) ids.push(id);
ids.sort((a, b) => a - b);
const doc = { about: 'the ids of every wild Loika of seed 1\'s realm (the reference f901589), sorted: a Loika\'s rank is her place in this list; made by parity/make-ranks-s1.mjs', seed: 1, ids };
writeFileSync(here('fixtures/loika-ids-s1.json'), JSON.stringify(doc) + '\n');
console.log(ids.length + ' Loikas');
