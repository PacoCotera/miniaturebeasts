// The arrival line of the sweep (editorial 12-24): "The Probe reads a charged stone · north", the nearer thing first and the other on a
// second line, each whole. a and b are the message's parts (rules/status.mjs sweep_arrival_fill: SWEEP_* x 16 + the way; 0 for none).
import { WORD_SWEEP_SAYS } from '../data/map-words.mjs';
import { WORD_WAY } from '../data/words.mjs';

function said(part) {
  return WORD_SWEEP_SAYS[part >> 4] + WORD_WAY[part & 15];
}

export function lines_sweep_says(st) {
  return st.msg_b === 0 ? said(st.msg_a) : said(st.msg_a) + '\n' + said(st.msg_b);
}
