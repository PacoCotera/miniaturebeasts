// The adapter between the Companion and the Station's cassettes: the Station makes a realm's set (station/station/src/realm-cassettes.mjs,
// from the realm's seed and its wild Loikas) and the Companion may not import the Station, so this file, which is not C-shaped and is
// never ported (the device has a link driver in its place), asks the Station's own files for it once for each game that is opened and hands
// the game a plain table: [{ owner: a wild Loika's id, looks: [the game's words for each look] }]. A build with no Station beside it, or a
// frame that does not come, makes no set: the realm then has no cassettes (nothing is lost, nothing is drawn).
// The Station's tree stands beside src/ wherever the page is served (tools/stage-web.sh), so both are reached from this file's own address.
const STATION = new URL('../../station/', import.meta.url).href;
const FRAME_FILE = STATION + 'species/frames/language/species-S01.json';

// The kind the realm's set is made for: the Loika (S01), the one kind both sides draw wild genomes for.
const KIND = 'S01';

// The words of one look, as the game says it: the trait's name and the look, "shade: light", "markings: patches". A trait of one locus
// names its look as the Station's own words do (lookOf); a trait of two (the markings) is told by the allele.
function look_word(frame, describe, locus, copy) {
  const trait = frame.chapters.flatMap((chapter) => chapter.traits).find((row) => row.loci.includes(locus));
  if (trait === undefined) return String(copy);
  const look = trait.loci.length === 1 ? describe.lookOf(frame, trait, { loci: { [locus]: [copy, copy] } }) : copy;
  return trait.name.toLowerCase() + ': ' + String(look);
}

// seed: the realm's seed; ids: the ids of the realm's wild Loikas; read(url) -> the frame's parsed JSON (the page's own fetch by default;
// a test hands in a file reader). Each row also holds `made`, the cassette as the Station made it, for the dock. Returns the rows of the
// set in its order, or [] when the Station's files do not come.
export async function cassettes_make(seed, ids, read = (url) => fetch(url).then((reply) => reply.json())) {
  try {
    const genome = await import(STATION + 'station/src/genome.mjs');
    const realm = await import(STATION + 'station/src/realm-cassettes.mjs');
    const describe = await import(STATION + 'species/framework/describe.mjs');
    const frame = await read(FRAME_FILE);
    if (frame.species.id !== KIND) return [];
    genome.setFrames([frame]);
    const sorted = [...ids].sort((first, second) => first - second);
    return realm.realmCassettes(frame, seed, sorted, genome.markedLoika(seed, sorted), { rare: true }).map((made) => ({
      owner: made.owner,
      rare: made.cassette.reach === true,
      made: made.cassette,
      looks: Object.entries(made.cassette.looks).map(([locus, copy]) => look_word(frame, describe, locus, copy)),
    }));
  } catch {
    return [];
  }
}
