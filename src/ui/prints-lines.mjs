// The words of her prints on the empty haunt card (the reference's printsLine and dewWent, index.html f901589): what a print says of when
// she was there and where she went, and the haunt's name. Pure: strings in, strings out.
import {
  PRINT_WENT_NONE, PRINT_WENT_ANY, PRINT_SAY_YDAY, PRINT_SAY_BOLTED, PRINT_SAY_WENT, PRINT_SAY_LEFT, PRINT_SAY_PART_MASK, PRINT_SAY_FRESH,
  PRINT_SAY_CAMP,
} from '../data/prints.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { HINT_BED } from '../data/diet.mjs';
import {
  WORD_PRINTS_WAS_HERE, WORD_PRINTS_BOLTED, WORD_PRINTS_PAGE, WORD_PRINTS_BED, WORD_PRINTS_ANY, WORD_PRINTS_WENT, WORD_PRINTS_WHEN,
  WORD_PRINTS_WHEN_YDAY, WORD_PRINTS_LEFT_AT, WORD_PRINTS_PLACE, WORD_HAUNT_EMPTY, WORD_PRINTS_TRAIL,
  WORD_PRINTS_CAME_BY,
} from '../data/prints-words.mjs';
import { loika_name } from '../data/loika-names.mjs';

// Where she went, by her print: "the reed bank", "her bed", "another haunt"; nothing when the prints do not point.
function went_place(bits) {
  const went = (bits >> PRINT_SAY_WENT) & PRINT_SAY_PART_MASK;
  if (went === PRINT_WENT_NONE) return '';
  if (went === HINT_BED) return WORD_PRINTS_BED;
  return went === PRINT_WENT_ANY ? WORD_PRINTS_ANY : WORD_PRINTS_PLACE[went];
}

// Where she went, as the dew's prints point: " and left for the reed bank in the morning"; nothing when they do not point.
function went_words(bits) {
  const place = went_place(bits);
  if (place === '') return '';
  return WORD_PRINTS_WENT[0] + place + WORD_PRINTS_WENT[1] + WORD_PRINTS_LEFT_AT[(bits >> PRINT_SAY_LEFT) & PRINT_SAY_PART_MASK];
}

// The card's trail line, shown when her prints point: "Heron has her trail: toward the grove".
export function prints_trail(names, id, say) {
  return loika_name(names, id) + WORD_PRINTS_TRAIL + went_place(say);
}

// The words of her print (say, data/prints.mjs PRINT_SAY_*): when she was there and where she went, or that she bolted, and on a new read
// that her page has it. names: the page's Loika names, id: hers.
export function prints_text(names, id, say) {
  const name = loika_name(names, id);
  const page = (say >> PRINT_SAY_FRESH) & 1 ? WORD_PRINTS_PAGE : '';
  if ((say >> PRINT_SAY_BOLTED) & 1) return name + WORD_PRINTS_BOLTED + page;
  if ((say >> PRINT_SAY_CAMP) & 1 && (say & PRINT_SAY_PART_MASK) === PART_NIGHT) return name + WORD_PRINTS_CAME_BY + page;
  const when = ((say >> PRINT_SAY_YDAY) & 1) ? WORD_PRINTS_WHEN_YDAY : WORD_PRINTS_WHEN;
  return name + WORD_PRINTS_WAS_HERE + when[say & PRINT_SAY_PART_MASK] + went_words(say) + page;
}

// The empty haunt card's name for the haunt she left: "The shore · empty"; her bed, or a haunt of no kind, by their own words.
export function prints_haunt(kind) {
  let place = WORD_PRINTS_ANY;
  if (kind === HINT_BED) place = WORD_PRINTS_BED;
  else if (kind !== 0) place = WORD_PRINTS_PLACE[kind];
  return place.charAt(0).toUpperCase() + place.slice(1) + WORD_HAUNT_EMPTY;
}
