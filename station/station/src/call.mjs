// Calling her over: ✓ on a built feature in the room view asks one of the room's residents to come and do what she does there.
// Who could come (the face says which of them, by the nearest with an open way), the words of the ring's line and the call itself.
// The face turns her to it at once; the first-time line, the +1 Data and the care moment are the feature's own (intents/vivarium.mjs wade).
import * as S from "./state.mjs";
import * as F from "./features.mjs";
import { fill } from "./views/words.mjs";

export const CALL_MS = 60000;   // a call the face never answered (she was stopped on the way) stops counting after this
const STR = F.SPEC.strings;
const living = (st, id) => {
  const mibi = id ? S.mibiById(st, +id) : null;
  return mibi && !mibi.released ? mibi : null;
};
const unseen = (mibi, kind) => F.doingsOf(kind, mibi).some((_, idx) => !(mibi.featSeen ?? []).includes(F.seenKey(kind, idx)));
const live = (call, spot, now) => call && call.spot === spot && now - call.at < CALL_MS;

// The room's residents that have a doing at a feature of this kind (props residents.<i>.does), shown and at home: [{ id, new, awake }].
// `awake` is 0 for one asleep (she cannot come); `new` is 1 when none of her doings there has a line on her page yet (she is called first).
export function callersOf(st, residents, kind) {
  const uses = (person) => person.shown !== false && (person.does ?? []).some((does) => does.kind === kind);
  return residents.filter(uses).map((person) => {
    const mibi = S.mibiById(st, +person.id);
    return { id: String(person.id), awake: person.rest === "asleep" ? 0 : 1, new: mibi && unseen(mibi, kind) ? 1 : 0 };
  });
}

// "Call {Name} over", "{Name} is coming" and, only when the like is hers, "{Name} likes the water".
export function wordsOf(st, mibi, kind) {
  const ground = F.kindOf(kind).likes, name = mibi.name;
  const hers = F.likesOf(st, mibi).some((like) => like.word === ground);
  return {
    call: fill(STR.call, { Name: name }),
    coming: fill(STR.coming, { Name: name }),
    likes: hers ? fill(STR.likes, { Name: name, like: F.CARD_WORD[ground] ?? ground }) : "",
  };
}

// What she does there already, or the one who is on her way.
function hereSaid(st, item, call, wading, now) {
  const doer = wading && wading.kind === item.kind ? living(st, wading.id) : null;
  if (doer) return { subject: F.footOf(doer, wading.kind, wading.idx) };
  const coming = live(call, item.spot, now) ? living(st, call.id) : null;
  return coming ? { subject: wordsOf(st, coming, item.kind).coming } : null;
}
// Why nobody comes: none has a doing there, none is awake, or the face found no way open for the one called.
function whySaid(item, cant) {
  if (!item.callers.length) return { subject: STR.noUse };
  return !item.callers.some((person) => person.awake) || cant === item.spot ? { subject: STR.cant } : null;
}
// The one the face says would come.
function whoSaid(st, item, who) {
  if (!who || who.spot !== item.spot) return {};
  const awake = item.callers.some((person) => person.id === who.id && person.awake), him = awake ? living(st, who.id) : null;
  if (!him) return { subject: STR.cant };
  const words = wordsOf(st, him, item.kind);
  return { ok: words.call, subject: words.likes };
}
// The bottom line while the ring is on a built feature: ✓ "Call {Name} over", and in the middle what is true.
// `ring` = { items, call, who, cant, wading, now }.
export function lineFor(line, st, spot, ring) {
  const item = ring.items.find((one) => one.spot === spot && one.state === "built");
  if (!item) return line;
  const here = hereSaid(st, item, ring.call, ring.wading, ring.now);
  return Object.assign(line, here ?? whySaid(item, ring.cant) ?? whoSaid(st, item, ring.who));
}

// The one the face named for this feature, when nobody is there or coming already.
const askable = (state, spot, now) => {
  const who = state.who;
  return who && who.spot === spot && who.id && !state.wading && !live(state.call, spot, now) ? who : null;
};
// ✓ on the feature: the one the face named is called. Returns the call ({ id, spot, seq, at }) or null.
export function callOf(host, state, spot) {
  const now = host.now(), who = askable(state, spot, now);
  const mibi = who ? living(host.st, who.id) : null, feat = F.featureAt(host.st, host.st.face?.room ?? 0, spot);
  const ready = mibi && feat && F.isDone(feat, now) && F.doingsOf(feat.kind, mibi).length;
  return ready ? { id: who.id, spot, seq: (state.call?.seq | 0) + 1, at: now } : null;
}
