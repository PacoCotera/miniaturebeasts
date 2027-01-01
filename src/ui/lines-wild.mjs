// The bottom line's forms when a named Loika is in sight (the reference's wildCtx, nameKind and the faced creature's forms, index.html
// f901589, longest first; the screen takes the first that fits). Pure: strings in, strings out. The status record (rules/status.mjs)
// holds her id and, in `wl`, her stage word, the hearing and stay numbers and the codes of the diet and hint words (rules/wild-line.mjs).
import { WORD_WILD_KIND } from '../data/words.mjs';
import {
  WORD_EASE_STAGE, WORD_HEAR_CREEP, WORD_HEAR_WALK, WORD_STAY, WORD_NAP, WORD_NAP_NAMED, WORD_NAP_POD, WORD_NAP_WOKEN, WORD_NAP_WOKEN_NAMED,
  WORD_NAP_GAIT,
  WORD_NAP_STRUCK, WORD_NAP_STRUCK_NAMED, WORD_ROUND_EAT,
} from '../data/ease-words.mjs';
import { WORD_DIET, WORD_HINT, WORD_ACT_TAG } from '../data/diet-words.mjs';
import { DIET_UNKNOWN } from '../data/diet.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { loika_name, loika_name_of } from '../data/loika-names.mjs';
import { NAP_POD } from '../data/codes.mjs';
import { kind_name } from './moment-lines.mjs';
import { habit_card_asleep } from './habit-lines.mjs';
import { MID, text_cap } from './text.mjs';
import { a_kind } from './wait-lines.mjs';

// The parts that are not empty, joined by the middle dot.
function joined(parts) {
  return parts.filter((part) => part !== '').join(MID);
}

// A met Loika whose kind is not identified: her name and what she is, never her name alone ("Bracken · a wild Loika");
// the reference's nameKind.
export function lines_wild(st) {
  return loika_name(st.names, st.her) + MID + WORD_WILD_KIND;
}

// With the top bar's art drawn (the reference's HUD.ok, the game as played) the carry ring says whether a step would be heard, so the
// line leaves the hearing words out: her stage word and the stay.
function stay_forms(who, es, stay, card) {
  const forms = stay === '' ? [] : [joined([who, es, stay]), joined([who, stay])];
  return forms.concat(card, [joined([who, es]), es, who]);
}

// A sleeper's card line, with her stage word unless she lies curled (the card says she sleeps), then alone (the reference's
// `cd ? [j(who, cde, cd), j(who, cd)] : []`).
function card_forms(st, who, es) {
  const wild = st.wl;
  if (wild.card < 0) return [];
  const card = habit_card_asleep(wild.card);
  return [joined([who, wild.curled === 1 ? '' : es, card]), joined([who, card])];
}

// Her stage word and what she would hear of the step in front, under `who`. Without the art (the replays' reference was recorded so,
// `wl.hud` 0) the hearing and the stay come first, then each part alone, ending on her stage word and `who`. A bolted one in view has
// no hearing words (rules/wild-line.mjs `hear` 0): "ears up" and `who`.
function ease_forms(st, who) {
  const wild = st.wl;
  const es = WORD_EASE_STAGE[wild.ear];
  if (wild.hear === 0) return [joined([who, es]), es, who];
  const stay = wild.stay < 0 ? '' : WORD_STAY + wild.stay;
  const card = card_forms(st, who, es);
  if (wild.hud === 1) return stay_forms(who, es, stay, card);
  const creep = WORD_HEAR_CREEP[wild.hear_c];
  const full = creep + MID + WORD_HEAR_WALK[wild.hear_w];
  const forms = [joined([who, es, full, stay]), joined([who, full, stay]), joined([who, full])].concat(card, [joined([who, creep, stay])]);
  forms.push(joined([who, creep]), creep, joined([who, es]));
  if (stay !== '') forms.push(joined([who, stay]));
  forms.push(es, who);
  return forms;
}

// Unidentified, she shows no hearing alone: only the forms that carry her name, and her stage word alone (no room for both:
// the word shows).
function name_or_stage(forms, name) {
  return forms.filter((form) => form.includes(name) || WORD_EASE_STAGE.includes(form));
}

// The forms for the one he faces (the reference's creature in front): her name, the hint of her haunt, and the kind's diet
// words once the kind is identified.
function faced_forms(st, name) {
  const hint = WORD_HINT[st.wl.hint];
  if (st.wild >= 0) return [lines_wild(st) + hint, lines_wild(st)];
  const kind = WORD_SPECIES[st.wl.kind];
  const short = kind + WORD_DIET[st.wl.diet_short];
  const long = kind + WORD_DIET[st.wl.diet_long];
  return [joined([name + hint, short]), joined([name, short]), name + hint, name, long, short, long, short];
}

// A kind's diet words (the reference's dietLine): the name and what follows it, or the unknown line alone.
function diet_text(kind, code) {
  return code === DIET_UNKNOWN ? WORD_DIET[DIET_UNKNOWN] : WORD_SPECIES[kind] + WORD_DIET[code];
}

// A faced creature of a kind not identified: her kind is known in the field (the box says "An Azkon is there"), so the line says it too,
// with her name when she has one; the kind's diet words stay locked until the Station identifies it.
function unidentified_text(st) {
  const wild = st.wl;
  const kind = a_kind(WORD_SPECIES[wild.kind]);
  return st.names[wild.cf_id] > 0 ? loika_name(st.names, wild.cf_id) + MID + kind : text_cap(kind);
}

// Any other creature he faces: its diet words with the act tag, long form first, then without the tag, then the diet words alone
// (the reference's ctx for a creature in front, which replaces the place's forms).
function creature_forms(st) {
  const wild = st.wl;
  if (wild.diet_long === DIET_UNKNOWN) return [unidentified_text(st)];
  const tag = WORD_ACT_TAG[wild.cf_tag];
  const long = diet_text(wild.kind, wild.diet_long);
  const short = diet_text(wild.kind, wild.diet_short);
  return [long + tag, short + tag, long, short];
}

// The forms that lead the line while a named Loika is in sight, then what follows them: the place's own forms (`base`) when she is
// only in sight, nothing when she is the one he faces (her kind's forms are the line then). `base` itself when none is in sight.
export function lines_wild_forms(st, base) {
  if (st.her < 0) return st.wl.cf === 1 ? creature_forms(st) : base;
  const name = loika_name(st.names, st.her);
  if (st.wl.faced === 1) {
    const ease = st.wild >= 0 ? name_or_stage(ease_forms(st, lines_wild(st)), name) : ease_forms(st, name);
    return ease.concat(faced_forms(st, name));
  }
  return (st.wild >= 0 ? [lines_wild(st)] : ease_forms(st, name)).concat(base);
}

// The name of the napper once she is named (msg_b's bits above the first, her name's number), else ''.
function nap_name(st) {
  return st.msg_b > 1 ? loika_name_of(st.msg_b >> 1) : '';
}

// A named napper is told to be taken up only when she became her pod (NAP_POD in msg_b); else she is told to sleep, as the unnamed are.
export function nap_line(st) {
  const pod = (st.msg_b & NAP_POD) !== 0;
  const bits = st.msg_b & ~NAP_POD;
  const name = nap_name({ msg_b: bits });
  if (name === '') return WORD_NAP[0] + kind_name(st.msg_a, bits & 1) + WORD_NAP[1];
  return name + (pod ? WORD_NAP_NAMED : WORD_NAP[1]);
}

export function round_eat_line(st) {
  const name = nap_name(st);
  return (name !== '' ? name : text_cap(a_kind(WORD_SPECIES[st.msg_a]))) + WORD_ROUND_EAT;
}

// Her kind's verb of going: it follows her kind always, known to the Station or not (msg_a holds the kind in both cases).
function nap_gait(st) {
  return WORD_NAP_GAIT[st.msg_a];
}

export function nap_pod_line(st) {
  const name = nap_name(st);
  const tail = WORD_NAP_POD[1] + nap_gait(st) + WORD_NAP_POD[2];
  return name !== '' ? name + tail : WORD_NAP_POD[0] + kind_name(st.msg_a, st.msg_b & 1) + tail;
}

export function nap_woken_line(st) {
  const name = nap_name(st);
  const tail = WORD_NAP_WOKEN[1] + nap_gait(st) + WORD_NAP_WOKEN[2];
  return (name !== '' ? WORD_NAP_WOKEN_NAMED + name : WORD_NAP_WOKEN[0] + kind_name(st.msg_a, st.msg_b & 1)) + tail;
}

export function nap_struck_line(st) {
  const name = nap_name(st);
  if (name !== '') return WORD_NAP_STRUCK_NAMED + name + WORD_NAP_STRUCK[1];
  return WORD_NAP_STRUCK[0] + kind_name(st.msg_a, st.msg_b & 1) + WORD_NAP_STRUCK[1];
}
