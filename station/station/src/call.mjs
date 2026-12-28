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
// `awake` is 0 for one asleep (she cannot come), and `asleep` is 1 for her (the pool says they are all asleep when every caller is);
// `new` is 1 when none of her doings there has a line on her page yet (she is called first).
// One who is using a feature now is left out like one asleep: she is not offered for another.
export function callersOf(st, residents, kind, wading = []) {
  const uses = (person) => person.shown !== false && (person.does ?? []).some((does) => does.kind === kind);
  const busy = (person) => wading.some((one) => String(one.id) === String(person.id));
  return residents.filter(uses).map((person) => {
    const mibi = S.mibiById(st, +person.id);
    const asleep = person.rest === "asleep";
    const fresh = mibi && unseen(mibi, kind) ? 1 : 0;
    return { id: String(person.id), awake: asleep || busy(person) ? 0 : 1, asleep: asleep ? 1 : 0, new: fresh };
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
const doingAt = (wading, kind) => (wading ?? []).find((one) => one.kind === kind);
function hereSaid(st, item, call, wading, now) {
  const at = doingAt(wading, item.kind), doer = at ? living(st, at.id) : null;
  if (doer) return { subject: F.footOf(doer, at.kind, at.idx) };
  const coming = live(call, item.spot, now) ? living(st, call.id) : null;
  return coming ? { subject: wordsOf(st, coming, item.kind).coming } : null;
}
// Why nobody comes: none has a doing there, every caller is asleep, none is awake, or the face found no way open for the one called.
function whySaid(item, cant) {
  if (!item.callers.length) return { subject: STR.noUse };
  if (item.callers.every((person) => person.asleep)) return { subject: STR.allAsleep };
  return !item.callers.some((person) => person.awake) || cant === item.spot ? { subject: STR.cant } : null;
}
// The one the face says would come, when she can: the one place that decides who the line offers and who the check calls.
function comer(st, item, who) {
  const awake = who && who.spot === item.spot && item.callers.some((person) => person.id === who.id && person.awake);
  return awake ? living(st, who.id) : null;
}
function whoSaid(st, item, who) {
  if (!who || who.spot !== item.spot) return {};
  const him = comer(st, item, who);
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

// The mibi the bottom line speaks of at a built feature (the one who does it, who is coming, who is offered), or null when it speaks of nobody:
// the room's card shows her while the ring is on the feature. The same order as lineFor.
export function subjectOf(st, spot, ring) {
  const item = ring.items.find((one) => one.spot === spot && one.state === "built");
  if (!item) return null;
  const at = doingAt(ring.wading, item.kind), doer = at ? living(st, at.id) : null;
  if (doer) return doer;
  const coming = live(ring.call, item.spot, ring.now) ? living(st, ring.call.id) : null;
  if (coming) return coming;
  return whySaid(item, ring.cant) ? null : comer(st, item, ring.who);
}

// ✓ on the ringed feature calls the one the line offers. Refused only when that feature is in use or somebody is on her way to it
// (the line says so and shows no ✓). `items` = the room's features as the props carry them. Returns { id, spot, seq, at } or null.
// seq comes from state.callSeq, a counter that only goes up (the face ignores a number it had).
export function callOf(host, state, spot, items) {
  const now = host.now(), item = items.find((one) => one.spot === spot && one.state === "built");
  if (!item || doingAt(state.wading, item.kind) || live(state.call, spot, now)) return null;
  const mibi = comer(host.st, item, state.who), feat = F.featureAt(host.st, host.st.face?.room ?? 0, spot);
  const ready = mibi && feat && F.isDone(feat, now) && F.doingsOf(feat.kind, mibi).length;
  return ready ? { id: String(mibi.id), spot, seq: (state.callSeq | 0) + 1, at: now } : null;
}
