// The lines of keeping still: the line a hold ends on ("Kept still · ten light gone", "· its ease changed", "· something is starting",
// "· the weather turned", "· the day turned"; msg_a is why it ended, data/ease.mjs KEEP_*)
// and the line of a creature that has no hold to offer
// ("The Loika watches you · bring fruit, or Call"; msg_a is her kind). Joined to their codes by ui/line-table.mjs. Pure: strings in,
// strings out.
import { WORD_KEPT, WORD_BRING_LINE } from '../data/ease-words.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';

export function keep_line(status) {
  return WORD_KEPT[status.msg_a];
}

export function keep_bring_line(status) {
  return WORD_BRING_LINE[0] + WORD_SPECIES[status.msg_a] + WORD_BRING_LINE[1];
}
