// The line a hold of keeping still ends on: "Kept still · ten light gone", "· its ease changed", "· something is starting", "· the weather
// turned", "· the day turned". The composer takes the status record (msg_a is why the hold ended, data/ease.mjs KEEP_*). Joined to MSG_KEPT
// by ui/line-table.mjs. Pure: strings in, strings out.
import { WORD_KEPT } from '../data/ease-words.mjs';

export function keep_line(status) {
  return WORD_KEPT[status.msg_a];
}
