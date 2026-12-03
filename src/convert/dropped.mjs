// What the converter does not carry, and why: one row for each old field the rewrite's record does not hold yet. A row is [field, step,
// why]; step 0 means dropped on purpose (the plan's part (a)),
// any other number is the plan step that needs the field and will give it a place in the record. The converter lists each such field it
// met, with its count, in its own `dropped` result;
// a field the converter met that is in no row here comes back with `listed: 0`, and the test fails on it, so nothing is lost without a
// stated reason.
// A field path names the old save's own fields; `[]` is any entry of a list, and `{}` any entry of an object keyed by cell or id. Paths are
// the reference's (commit f901589fb).

const ON_PURPOSE = 0;

// What each pod row and each sample row carries that the record has no field for: the same under every prefix (a pod lying, in the case,
// in a crate).
const POD_LEFT = [
  ['nm', ON_PURPOSE, 'her name: made again from her id'],
  [
    'bur', ON_PURPOSE,
    'the dug-up flag of a pod in a crate: the pods lying in a place and in the case carry it (format 10), a crate\'s does not'
  ],
  ['dv', ON_PURPOSE, 'the genome version: always POD_DV'],
  ['species', 5, 'a pod\'s species record beyond its number: step 5'],
  ['shed', 9, 'a returned pod\'s mibi number: the dock\'s own tables keep it'],
  ['of', 9, 'a returned pod\'s mibi name: the dock\'s own tables keep it'],
  ['genome', 9, 'a returned pod\'s genome: the dock\'s own tables keep it'],
];
const SAMPLE_LEFT = [
  ['name', ON_PURPOSE, 'her name: made again from her id'],
  ['sp', ON_PURPOSE, 'the kind of the creature that left it: told from the realm\'s list by her id'],
  ['habit', ON_PURPOSE, 'the habit it came from: told by its item'],
  ['chapter', ON_PURPOSE, 'the Station\'s chapter it answers: told by its item'],
  ['turn', ON_PURPOSE, 'the world turn it was found in: not read by the Station'],
  ['drop', ON_PURPOSE, 'the way it was found'],
  ['got', ON_PURPOSE, 'when and where it was found: not read by the Station'],
];
const rows_of = (prefix, list) => list.map((r) => [prefix + '.' + r[0], r[1], r[2]]);
const pod_rows = (prefix) => rows_of(prefix, POD_LEFT);
const sample_rows = (prefix) => rows_of(prefix, SAMPLE_LEFT);
// The parts of day, each a place of a page where she keeps.
const PAGE_KEEPS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];

export const DROPPED = [
  // The save as a dump of memory: the screen, logs and caches are never saved (plan part (a), ARCHITECTURE 3.10).
  ['ui', ON_PURPOSE, 'the screen: which screen is open, its cursors; not game state'],
  ['phase', ON_PURPOSE, 'the screen the game was saved on; only whether the explorer was afoot in a place is kept (afoot)'],
  ['log', ON_PURPOSE, 'the event log: lines of text, not game state'],
  ['hist', ON_PURPOSE, 'the history of past expeditions, kept for display'],
  ['firsts', ON_PURPOSE, 'which first-time lines were shown: screen state'],
  ['report', ON_PURPOSE, 'the last tally screen'],
  ['lastStorm', ON_PURPOSE, 'the line the last turn said of the storm: weather part 4 says it from the marks'],
  ['exp.stats (all but hits)', ON_PURPOSE, 'counters for the tally and the tests; the hits are carried (the stray reads them)'],
  ['found[] (a key with no code)', ON_PURPOSE, 'a once-flag no build of the reference writes: it has no code in data/once.mjs'],
  ['exp.moments', ON_PURPOSE, 'moments shown to him: display history'],
  ['exp.momented', ON_PURPOSE, 'which moments were shown: display history'],
  ['exp.trail', 3, 'player-visible, not yet carried: the far draws read it (:3882, :4003); it comes with the map\'s trodden line'],
  // The weather's band, bank, marks, flags and anchor are carried (weather part 1, convert_weather.mjs). What of them the rewrite's
  // constants cannot hold is listed:
  ['exp.storm.w', 12, 'a band of another width than the rewrite\'s: none is expected'],
  ['exp.storm.v', 12, 'a band of another speed than the rewrite\'s: none is expected'],
  ['exp.fog.r', 12, 'a bank of another radius than the rewrite\'s: none is expected'],
  ['exp.stormCells (a key that is not a cell)', 12, 'a mark outside the map: none is expected'],
  ['day.pend.storm (an entry that is not a cell)', 12, 'a mark outside the map: none is expected'],
  ['exp.pt', ON_PURPOSE, 'a drawing state'],
  ['exp.ptTagUntil', ON_PURPOSE, 'a timer in actions for a drawn tag'],
  ['exp.lastDir', ON_PURPOSE, 'the map step\'s last direction: the walk\'s facing is patch.dir'],
  ['exp.face', ON_PURPOSE, 'the map\'s facing: the walk\'s facing is patch.dir'],
  ['exp.type', ON_PURPOSE, 'the expedition kind; the rewrite has the one'],
  ['exp.patch.key', ON_PURPOSE, 'the place\'s key: the same number as the place cell, which is kept'],
  ['exp.patch.noise', ON_PURPOSE, 'the noise of the last act: a transient'],
  ['regions[].opened', ON_PURPOSE, 'real time the region opened: display only'],
  ['regions[].openedTurn', ON_PURPOSE, 'one region only: the first opened at turn 0'],
  ['regions[].exploredN', ON_PURPOSE, 'a count the walked flags give again'],
  ['regions[].seenN', ON_PURPOSE, 'a count the rev flags give again'],
  ['regions[].id', ON_PURPOSE, 'one region only: g1'],
  ['regions[].n', ON_PURPOSE, 'one region only: 1'],
  ['regions[].kind', ON_PURPOSE, 'one kind of region: home'],
  ['regions[].biome', ON_PURPOSE, 'region 1 is always the Meadows'],
  ['regions[].ev', ON_PURPOSE, 'no region event exists yet'],
  ['regions[].name', ON_PURPOSE, 'derived from the biome and the slot'],
  ['regions[].seed', ON_PURPOSE, 'the same as the realm\'s seed for region 1 (checked)'],
  ['regions[].closes', ON_PURPOSE, 'no region closes yet'],
  ['regions[].closed', ON_PURPOSE, 'no region closes yet'],
  ['here', ON_PURPOSE, 'one region only (g1)'],

  // Left out of the first version by the plan (part (e), question 3) or the Station's.
  ['wid', ON_PURPOSE, 'the world id that ties the save to the Station: the dock adapter makes it again from the seed (station_wid)'],
  ['st', ON_PURPOSE, 'the Station\'s part of the shared save: it stays the Station\'s; the adapter reads it at each dock'],
  ['resetFrom', ON_PURPOSE, 'which version a reset came from'],
  [
    'hold', ON_PURPOSE,
    'a hold beside an expedition under way: the expedition\'s own cargo is the hold (the hold between expeditions is kept when none is under way)'
  ],
  ['with', ON_PURPOSE, 'the old one-slot carry, turned into carried by the chain'],
  ['veilPre', ON_PURPOSE, 'folded into the seen rows by the chain'],

  // The creatures' own record and their ways (step 5), and what the player learned about each kind.
  [
    'habits', 5,
    'what each named Loika\'s habit records hold, but what her notes gave, that a range was noted and that the keepsake was given '
    + '(carried): the best range, the plays and the sightings counted, which nothing reads, and the tuft of the shake habit (the hold\'s)'
  ],
  ['looks', 5, 'which looks of creatures he has seen: step 5'],
  ['book[] (a row the Log has no words for)', 5,
    'a Log row of a kind with no words yet (a habit, near, a find), of no known place or part, or a prints row of no time the game knows'],
  ['book[] (older than the Log keeps)', ON_PURPOSE, 'the oldest rows of a Log longer than its room: the Log drops its oldest when full'],
  ['book[].text', ON_PURPOSE, 'the row\'s sentence: written again from its kind, her name and the words'],
  ['book[].who', ON_PURPOSE, 'her name at the time: derived from her id'],
  ['book[].at', ON_PURPOSE, 'the light spent when it was written: display'],
  ['book[].item', ON_PURPOSE, 'what a find was: only a find row holds it, and those rows are dropped'],
  ['pages{} (an id past the rewrite\'s table)', 5, 'a page of a creature whose id is past the rewrite\'s table of ID_MAX (data/night.mjs)'],
  ['pages{}.met (a part or place the game has no word for)', 5, 'when and where she was met, in a part of day or a place with no word'],
  ...PAGE_KEEPS.map(
    (k) => ['pages{}.' + k + ' (a haunt kind with no word)', 5, 'where she keeps at that part of day, in a haunt with no word']
  ),
  [
    'pages{}.bed', 4,
    'the tile of her bed once seen: the map\'s layers step reads it (map step 3L); her page says her bed from where she keeps'
  ],
  [
    'seenAt{} (an id or a place the rewrite has no room for)', 5,
    'a last sighting of a creature, or in a place, with no room in the rewrite'
  ],
  ['seenAt{}.x', 4, 'where in the place she stood: the map\'s target line reads it (map step 4); her page does not'],
  ['seenAt{}.y', 4, 'where in the place she stood: the map\'s target line reads it (map step 4); her page does not'],
  ['seenAt{}.sp', ON_PURPOSE, 'her kind: the wild Loika of the realm\'s roster'],
  [
    'named{} (more than the rewrite names)', 6,
    'the names he gave past the rewrite\'s room for MET_MAX (data/night.mjs): the first ones met are kept, in the order met'
  ],
  [
    'named{} (an id past the rewrite\'s table)', 6,
    'a name given to a creature whose id is past the rewrite\'s table of ID_MAX (data/night.mjs)'
  ],
  ['follow', 5, 'which creature follows him: step 5'],
  ['mibis[].from', ON_PURPOSE, 'where a mibi came from: the Station\'s own row keeps it and the adapter reads it at each dock (mibi_from)'],
  ['mibis[].mem', 6, 'a mibi\'s memory: step 6'],
  ['mibis[].gs', 6, 'a mibi\'s genome stamp: step 6 (the Station holds the genomes)'],
  ['mibis[].outings', 6, 'a mibi\'s outing count: step 6'],
  ['mibis[].notches', 6, 'a mibi\'s notch count: step 6'],
  ['mibis[].care', 6, 'a mibi\'s care: step 6'],
  ['mibis[].tends', 6, 'a mibi\'s tends: step 6'],
  ['mibis[].plays', 6, 'a mibi\'s plays: step 6'],
  ['mibis[].bondCare', 6, 'a mibi\'s care at its bond: step 6'],
  ['mibis[].grownTurn', ON_PURPOSE, 'the turn a mibi grew: the Station\'s own row keeps it; the dock reads it again (mibi_grow_at)'],
  ['mibis[].habitsDone', 6, 'a mibi\'s habits done: step 6'],
  ['mibis[].tendDay', 6, 'the day a mibi was last tended: step 6'],
  ['day.camp', 6, 'the day\'s camp: step 6 (night)'],
  ['day.hab', 6, 'what each named Loika\'s habits did today, but the fed: keys, the sleep habit\'s, the notes made and the prints read '
    + '(carried: the night closes the fed Loikas, the sleep record stops her habit, a note made today is not made twice, a print read '
    + 'today is not read twice): the calm and shake habits\' keys are dropped, step 6'],
  ['day.pend.trail', 3, 'the trail waiting for the next turn (its storm cells are carried): step 3'],

  // The region's map (step 3) and the places' own state (steps 3 to 5).
  ['regions[].map.signs', 11, 'first-sight sign cards per place: step 11'],
  ['regions[].map.pins', 3, 'the map\'s pins: step 3'],
  ['regions[].map.opened', 3, 'places opened by an action (gates): step 3'],
  ['regions[].map.lastStorm', ON_PURPOSE, 'weather (plan step 12)'],
  ['regions[].map.lastTrail', ON_PURPOSE, 'the reference writes it at :3919 and reads it nowhere (:1402 is asked for it by no caller)'],
  ['regions[].map.svy', 3, 'the survey record of the map: step 3'],
  ['regions[].map.svyF', 3, 'the survey record of the map: step 3'],
  // a skull on a place of the map is carried (convert_strike.mjs conv_skulls)
  ['regions[].map.skulls (a skull under a cave)', 12, 'caves are left out of the first version'],
  ['exp.callsAt{} (a key that is not a place cell)', ON_PURPOSE, 'no place of the map to go to: the reference counts no Call in a cave'],
  [
    'seen.tile{} (a key that is not a place cell)', 12,
    'a tile row set of a place that is not a cell of the map (caves): left out of the first version'
  ],
  ['seen.walked{} (a key that is not a place cell)', 12, 'a cave\'s explored flag: caves are left out of the first version'],
  ['cells{} (a key that is not a place cell)', 12, 'a cave\'s feature states: caves are left out of the first version'],
  ['cells{}{}.sn', 4, 'a place feature\'s state: step 4'],
  ['cells{}{}.x', 4, 'where a feature other than a strike mark lies (a strike mark\'s tile is carried): step 4'],
  ['cells{}{}.y', 4, 'where a feature other than a strike mark lies (a strike mark\'s tile is carried): step 4'],
  ['cells{}{}.took', 4, 'what was taken from under a slab (a strike mark\'s is carried): step 4'],
  ['cells{}{}.ripe', 4, 'a fruit tree ripe: step 4'],
  ['cells{}{}.up', 3, 'a lit beacon: step 3'],
  ['regions[2..]', 3, 'a second region and later: left out of the first version (plan part (e), question 3)'],

  // The expedition (steps 2 to 7).
  ['exp.dug', 4, 'tiles dug: step 4'],
  ['exp.dField', 7, 'the Data taken from strike marks this expedition, for the report yield (:3899): step 7'],
  ['exp.rider', 5, 'a creature riding with him: step 5'],
  ['exp.nightNews', 6, 'what the night changed, for the morning: step 6'],
  ['exp.placeTier', 3, 'the tier of the place: step 3'],
  ['exp.supAt', ON_PURPOSE, 'the action each supply kind was last taken at: written at :2955 and read nowhere'],
  ['exp.newMet', 5, 'kinds first met this expedition: the record has no list of them yet (for the next format job)'],
  ['exp.pg0', 7, 'the count of her book\'s pages at set-out, for the tally (:7046): step 7'],
  ['exp.tripPlaces', 7, 'the places of the trip, for the tally: step 7'],
  ['exp.live{}.key', ON_PURPOSE, 'the place\'s key: the cell kept in lc_cell'],
  // The strikes are carried (weather part 3, convert_strike.mjs). What of them the record cannot hold:
  ['exp.live{}.struck (an id that is not a stone)', 12, 'a struck mark that is not a stone\'s id: none is expected'],
  ['exp.live{}.seen', 5, 'which creatures were seen in the place: step 5'],
  ['exp.live{}.pt', 5, 'a partner token: step 5'],
  ['exp.live{}.rainOn', ON_PURPOSE, 'weather (plan step 12)'],
  ['exp.live{}.stormShed', ON_PURPOSE, 'weather (plan step 12)'],
  ['exp.live{}.calmShed', 5, 'calm shed counters: step 5'],
  ['exp.live{}.noted', 11, 'which notes were shown in the place: step 11'],
  ['exp.live{}.bt', 5, 'a bond timer: step 5'],
  ['exp.live{}.sa', 5, 'a creature\'s scent trail: step 5'],

  // A creature's token in a place: the plan keeps one record of a creature (3.4); its place, tile, state, timer, hiding, facing, bolt,
  // ease, quiet count and stay count are kept (convert_map.mjs map_tokens), its other ways are step 5's.
  ['exp.live{}.cr[].b', 5, 'a creature\'s state: step 5'],
  ['exp.live{}.cr[].calm', 5, 'how calm a creature is: step 5'],
  ['exp.live{}.cr[].cue', 5, 'a creature\'s cue: step 5'],
  ['exp.live{}.cr[].curl', 5, 'a creature curled: step 5'],
  ['exp.live{}.cr[].fid', 5, 'a creature\'s fruit id: step 5'],
  ['exp.live{}.cr[].fl', 5, 'a creature\'s flags: step 5'],
  ['exp.live{}.cr[].go', 5, 'a creature\'s goal: step 5'],  ['exp.live{}.cr[].grab', 5, 'a creature grabbed: step 5'],
  ['exp.live{}.cr[].held', 5, 'a creature held: step 5'],
  [
    'exp.live{}.cr[].ind', 5,
    'a creature\'s individual traits but the tiles of her four haunts (carried): her doings and name are made again, her routine\'s target too: step 5'
  ],
  ['exp.live{}.cr[].px', 5, 'a creature\'s last tile x: step 5'],
  ['exp.live{}.cr[].py', 5, 'a creature\'s last tile y: step 5'],
  ['exp.live{}.cr[].ready', 5, 'a creature ready: step 5'],
  ['exp.live{}.cr[].wary', 5, 'a creature wary: step 5'],
  ['exp.live{}.cr[].wet', ON_PURPOSE, 'weather (plan step 12)'],
  ['exp.live{}.cr[].hb', 5, 'a creature playing the calm or the shake habit (the sleep habit is carried): step 5'],
  ['exp.live{}.cr[].visitor', 5, 'the creature that visits her: step 5'],
  ['exp.live{}.cr[].visit', 5, 'a visit waiting on her: step 5'],
  ['exp.live{}.cr[].eat', 6, 'a creature eating from his hand: step 6 (feeding)'],
  ['exp.live{}.cr[].warm', 5, 'a creature warmed by a warmstone: step 5'],
  ['exp.live{}.cr[].edgeIn', 5, 'a creature that came in over a place\'s edge: step 5'],
  ['exp.live{}.cr[].tufted', 5, 'a creature\'s tuft state: step 5'],

  // More of the expedition and the place states: the step that owns each.
  ['exp.dAct', 7, 'data taken this expedition, for the tally: step 7'],
  ['exp.lastHold', 4, 'the last hold line shown: step 4'],
  ['exp.offerHold', 6, 'the creature he is offering fruit to, keeping still: step 6 (feeding)'],
  ['beatSaid', ON_PURPOSE, 'which acts\' lines were spent for the day: screen state'],
  ['resetSeen', ON_PURPOSE, 'the release-reset notice was shown: screen state'],

  // What is left of the pods, samples, crates and trips the converter keeps (convert/convert_hold.mjs).
  [
    'regions[].map.pods (no tile to lie on yet)', 4,
    'a returned pod that waits for its first visit to the place (x -1): the rewrite keeps it in the dock\'s own list once the Station returns it, and the old save\'s waiting one is not carried'
  ],
  ['regions[].map.pods (in a cave)', 12, 'a pod lying in a cave: caves are left out of the first version'],
  ['pods[].k (a key that is not a place cell)', 12, 'the place a pod was taken in was a cave: the record keeps no place for it'],
  [
    'pods[].loika (not an id of the rewrite\'s table)', 6,
    'her pod of a Loika past the rewrite\'s table of ID_MAX (data/night.mjs): kept as an ordinary pod'
  ],
  [
    'pods[].how (a way the rewrite has no code for)', 9,
    'a pod that came a way other than the ground, a slab or the night (a returned pod\'s shed): kept as lying on the ground'
  ],
  [
    'trips (the oldest, past the ones the record waits with)', ON_PURPOSE,
    'the Station keeps the last 40 trips itself; the record waits with the last TRIP_MAX, as dock_trip_put drops the oldest'
  ],
  ['bay[].at', ON_PURPOSE, 'the real time of the dock: the adapter writes the time of its own dock'],
  ['bay[].lines', ON_PURPOSE, 'the lines a crate says on the Station\'s screen: sentences for display'],
  ...pod_rows('regions[].map.pods[]'),
  ...pod_rows('exp.cargo.pods[]'),
  ...pod_rows('hold.pods[]'),
  ...pod_rows('bay[].pods[]'),
  ...sample_rows('exp.cargo.samples[]'),
  ...sample_rows('hold.samples[]'),
  ...sample_rows('bay[].samples[]'),
];

// The row for a field path, or null when no row names it.
export function dropped_row(field) {
  for (let i = 0; i < DROPPED.length; i++) if (DROPPED[i][0] === field) return DROPPED[i];
  return null;
}
