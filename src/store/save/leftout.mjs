// The one line the page shows after it opens an old save (step 8b): what of the save the rewrite does not hold yet, so nothing is lost without a word. Names of kinds of thing only, never a value.
// A field the converter dropped on purpose (the screen, logs, weather) is not listed: only what the plan carries in a later step, and what the record keeps but the page does not use yet.
import { world_slot } from '../../state/world.mjs';

// The words for the old save's fields, by the start of the field's path (the first row that matches).
const GROUPS = [
  ['exp.live', 'creature ways'], ['exp.met', 'creatures met'], ['exp.newMet', 'creatures met'], ['metIds', 'creatures met'], ['pages', 'creatures met'], ['named', 'creatures met'],
  ['seenAt', 'creatures met'], ['follow', 'creatures met'], ['habits', 'creature habits'], ['looks', 'creature looks'], ['cells{}', 'place pieces'], ['exp.dug', 'place pieces'],
  ['exp.dField', 'place pieces'], ['exp.mstrike', 'place pieces'], ['regions[].map.signs', 'sign cards'], ['regions[].map.pins', 'map pins'], ['regions[].map.opened', 'map pins'],
  ['regions[].map.lastEntered', 'map pins'], ['day.', 'day notes'], ['exp.nightNews', 'the night'], ['exp.tripPlaces', 'trip notes'], ['exp.placeTier', 'trip notes'], ['exp.pg0', 'trip notes'],
  ['exp.supAt', 'trip notes'], ['exp.cargo', 'the hold'], ['exp.offerHold', 'the hold'], ['exp.lastHold', 'the hold'], ['hold', 'the hold'], ['bay', 'the Bay'], ['trips', 'trips'],
  ['wid', 'the Station link'], ['st', 'the Station link'], ['dockSeen', 'the Station link'], ['retSeen', 'the Station link'], ['carryRefused', 'the Station link'],
];

function group_of(field) {
  for (let i = 0; i < GROUPS.length; i++) if (field.startsWith(GROUPS[i][0])) return GROUPS[i][1];
  return 'other notes';
}

function add(list, word) {
  if (!list.includes(word)) list.push(word);
}

// What the record keeps and the page does not use yet.
function record_words(rec, w, list) {
  if (rec.mibi_count > 0) add(list, 'mibis');
  if (rec.known_count > 0 || rec.met_count > 0 || rec.found_count > 0) add(list, 'finds and species lists');
  if (rec.carried_count > 0 || rec.lead_id >= 0) add(list, 'who he carries');
  if (rec.exp_range > 0 || rec.exp_hold > 0 || rec.exp_shield > 0) add(list, 'range, hold size and Shield');
  for (let t = 0; t < rec.lc_count; t++) if (rec.lc_sp[t] !== 0) { add(list, 'other wild creatures'); break; }
  if (rec.fr_count > 0) add(list, 'fruit on the ground');
  let unheld = 0;
  for (let c = 0; c < rec.into.length; c++) if (rec.into[c] && world_slot(w, c) < 0) unheld += 1;
  if (unheld > 0) add(list, unheld + ' places not baked');
}

// rec: the record the old save became; dropped: the converter's list; w: the world of the set the game is played in. Returns the line.
export function leftout_line(rec, dropped, w) {
  const words = [];
  for (let i = 0; i < dropped.length; i++) if (dropped[i].count > 0 && dropped[i].step !== 0) add(words, group_of(dropped[i].field));
  record_words(rec, w, words);
  return words.length === 0 ? 'left out: nothing' : 'left out: ' + words.join(', ');
}
