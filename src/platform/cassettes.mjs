// The adapter between the Companion and the Station's cassettes: the Station makes a realm's set for one kind
// (station/station/src/realm-cassettes.mjs, from the kind's frame and the realm's seed) and the Companion may not import the Station, so
// this file, which is not C-shaped and is never ported (the device has a link driver in its place), asks the Station's own files for the
// sets once for each game that is opened and hands the game a plain table: [{ block, place, rare, made, looks: [the game's words for each
// look] }], where block is the kind's place in the list the caller asks for. A build with no Station beside it, or a frame that does not
// come, makes no set for that kind: it then has no cassettes (nothing is lost, nothing is drawn). The Station's tree stands beside src/
// wherever the page is served (tools/stage-web.sh), so both are reached from this file's own address, as the file itself is.
const STATION = new URL('../../station/', import.meta.url).href;
const frame_file = (code) => STATION + 'species/frames/language/species-' + code + '.json';

// A marking's allele as her page says it (the maker's raw words are the Station's genes).
const MARK_WORD = { gradient: 'shaded', 'back-spots': 'spotted' };

// The words of one look, as the game says it: the trait's name and the look, "shade: light", "markings: patches". A trait of one locus
// names its look as the Station's own words do (lookOf); a trait of two (the markings) is told by the allele.
function look_word(frame, describe, locus, copy) {
  const trait = frame.chapters.flatMap((chapter) => chapter.traits).find((row) => row.loci.includes(locus));
  if (trait === undefined) return String(copy);
  const look = trait.loci.length === 1 ? describe.lookOf(frame, trait, { loci: { [locus]: [copy, copy] } }) : MARK_WORD[copy] ?? copy;
  return trait.name.toLowerCase() + ': ' + String(look);
}

// seed: the realm's seed; codes: the Station's code of each kind that has cassettes ('S01', ...), in the order of their blocks;
// read(url) -> a frame's parsed JSON (the page's own fetch by default; a test hands in a file reader). Each row also holds `made`, the
// cassette as the Station made it, for the dock. Returns the rows of every kind's set (a kind whose frame does not come is left out alone).
export async function cassettes_make(seed, codes, read = (url) => fetch(url).then((reply) => reply.json())) {
  const rows = [];
  try {
    const realm = await import(STATION + 'station/src/realm-cassettes.mjs');
    const describe = await import(STATION + 'species/framework/describe.mjs');
    for (let block = 0; block < codes.length; block++) {
      try {
        const frame = await read(frame_file(codes[block]));
        if (frame.species.id !== codes[block]) continue;
        realm.realmCassettes(frame, seed, { rare: true }).forEach((made, place) => rows.push({
          block, place,
          rare: made.rare,
          made: made.cassette,
          looks: Object.entries(made.cassette.looks).map(([locus, copy]) => look_word(frame, describe, locus, copy)),
        }));
      } catch { /* this kind has none */ }
    }
  } catch {
    return [];
  }
  return rows;
}
