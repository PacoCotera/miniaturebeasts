// The one line the page shows after it opens an old save (step 8b): what of the save the rewrite does not hold yet, so nothing is lost
// without a word. Names of kinds of thing only, never a value. A field the converter dropped on purpose (the screen, logs, weather) is not
// listed: only what the plan carries in a later step, and what the record keeps but the page does not use yet.
import { world_slot } from '../state/world.mjs';

// The words for the old save's fields, by the start of the field's path (the first row that matches).
const GROUPS = [
  ['exp.live', 'creature ways'], ['exp.newMet', 'creatures met'], ['metIds', 'creatures met'], ['named', 'creatures met'],
  ['pages{}', 'where she keeps'], ['seenAt{}', 'the map\'s target'], ['book[]', 'the Log\'s other rows'], ['follow', 'creatures met'],
  ['habits', 'creature habits'], ['looks', 'creature looks'], ['cells{}', 'place pieces'], ['exp.dug', 'place pieces'],
  ['exp.dField', 'place pieces'], ['regions[].map.signs', 'sign cards'], ['regions[].map.pins', 'map pins'],
  ['regions[].map.opened', 'map pins'],
  ['day.', 'day notes'], ['exp.nightNews', 'the night'], ['exp.tripPlaces', 'trip notes'], ['exp.placeTier', 'trip notes'],
  ['exp.pg0', 'trip notes'],
  ['exp.supAt', 'trip notes'], ['exp.cargo', 'the hold'], ['exp.offerHold', 'the hold'], ['exp.lastHold', 'the hold'], ['hold', 'the hold'],
  ['bay', 'the Bay'], ['trips', 'trips'],
  ['wid', 'the Station link'], ['st', 'the Station link'],
];

function group_of(field) {
  for (let i = 0; i < GROUPS.length; i++) if (field.startsWith(GROUPS[i][0])) return GROUPS[i][1];
  return 'other notes';
}

function add(list, word) {
  if (!list.includes(word)) list.push(word);
}

// What the record keeps and the page does not use yet.
function record_words(rec, world, list) {
  const unheld = unheld_places(rec, world);
  const kept = [
    ['mibis', rec.mibi_count],
    ['finds and species lists', rec.known_count + rec.met_count + rec.found_count],
    ['who he carries', rec.carried_count + (rec.lead_id >= 0 ? 1 : 0)],
    ['hold size and Shield', rec.exp_hold + rec.exp_shield],
    ['fruit on the ground', rec.fr_count],
    [unheld + ' places not baked', unheld],
  ];
  for (const [word, count] of kept) if (count > 0) add(list, word);
}

// How many places he has been in that the set the game is played in does not hold.
function unheld_places(rec, world) {
  let unheld = 0;
  for (let cell = 0; cell < rec.into.length; cell++) if (rec.into[cell] && world_slot(world, cell) < 0) unheld += 1;
  return unheld;
}

// rec: the record the old save became; dropped: the converter's list; w: the world of the set the game is played in. Returns the line.
export function leftout_line(rec, dropped, world) {
  const words = [];
  for (let i = 0; i < dropped.length; i++) if (dropped[i].count > 0 && dropped[i].step !== 0) add(words, group_of(dropped[i].field));
  record_words(rec, world, words);
  return words.length === 0 ? 'left out: nothing' : 'left out: ' + words.join(', ');
}
