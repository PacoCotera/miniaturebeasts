// The crate screen's props (crate.json): pure selectors from the crate's state (crate.mjs) and the stores to the props of the face's
// crate words (screens/crate.c) and the bottom line. Props name *what*, never where: the pictures' ids, the words, the counts and the
// ring's place by index; the face places everything from crate.json. { props, line, requests }.
//   model: { st, ui (UI.crate: { crate, at, opened, receipt, queue }), pods (the Nursery's words, pods.json strings.nursery) }
import * as S from "../state.mjs";
import * as N from "../nursery.mjs";
import { frameOf, PAIR_TIME } from "../genome.mjs";
import { cardOf } from "../arrival-card.mjs";
import { wordText } from "../look-words.mjs";
import { kindName, unpacked, learnedOf, hasLearned, landmarkRow, podRecord, LEARNED_MAX } from "../crate.mjs";
import { landMark } from "../land-files.mjs";
import { PAINTED_COAT } from "../stands.mjs";
import { slotAt, req as collector } from "./requests.mjs";
import { fill, spell, restedWho } from "./words.mjs";
import { measureRole, wrapCount } from "../../../ui/specs/measure.mjs";

const SIGNED = "signed (art director, the crate set)";
// what the sealed crate's first draw needs (crateBuild); the Station places them at start
export const SEALED_PICTURES = ["crate-sealed-432x272", "crate-shadow-432x24"];
const POD = { nest: [88, 112], lifted: [144, 176] };   // the pods' 'collection' and 'large' classes (pods.json classes.pod)
// the signed cut-out of a cassette's case (861 x 1329), reduced to the lifted box's height
const CASE_CUT = { size: [114, 176], plain: "cassette-case-cut", rare: "cassette-case-rare-cut" };
const WELLS = ["energy", "essence", "data"];
const SUPPLIES = ["energy", "data", "essence"];   // the order the card lists them

const plural = (count, one, many) => fill(count === 1 ? one : many, { count });
// "Expedition 1 · 4 days · 16 places"; a trip with no days known (an older Companion's) says nothing of days and places
export function tripWords(Sg, crate) {
  if (!crate.days) return "";
  const days = plural(crate.days, Sg.day, Sg.days);
  if (!crate.walked) return fill(Sg.tripDaysOnly, { num: crate.num, days });
  return fill(Sg.tripDays, { num: crate.num, days, places: plural(crate.walked, Sg.place, Sg.places) });
}

// a find's title: "Truffle's whisker", or "A Loika's whisker" when it has no name, "A whisker" when not even its kind is known
function findTitle(words, find, noun, kind) {
  if (find.name) return fill(words.title, { name: S.cap(find.name), item: noun });
  if (kind) return fill(words.titleKind, { Art: S.art(kind, true), Kind: kind, item: noun });
  return fill(words.titleNone, { item: noun });
}
// A find from a mibi he did not feed names her kind in the box: "Damson's whisker · an Untuva". He fed her when her pod came home
// (a pod of the night keeps her name, state.mjs openCrates, the same fact the pod's own card reads to say "Gale's pod").
function boxTitle(Sg, st, find, title) {
  const kind = find.species && frameOf(find.species) ? kindName(find.species) : "";
  if (!find.name || !kind) return title;
  if (st.tray.some((pod) => pod.nm === find.name && S.speciesOf(pod) === find.species)) return title;
  return fill(Sg.find.titleFrom, { title, art: S.art(kind, false), Kind: kind });
}
// a find's words: the title, "she kept calm beside you", "In the Library · on the Loika page"; `item` is the short name the foot says
export function findWords(Sg, find) {
  const words = Sg.find, noun = words.items[find.item] ?? find.item ?? "";
  const kind = find.species && frameOf(find.species) ? kindName(find.species) : "";
  const own = words.own[find.habit];   // the keepsake a habit names (the Wickle's 'tuft of plume') is said instead of the item's noun
  return {
    title: findTitle(words, find, own ?? noun, kind), quiet: words.habits[find.habit] ?? "",
    library: kind ? fill(words.library, { kind }) : words.libraryNone, item: own ?? words.short[find.item] ?? noun,
  };
}

// where a pod lay: the one ground table (state.mjs PLACE_AT), said the Nursery's way
function whereLine(Np, pod, row) {
  return fill(row?.nm ? Np.leftAt : Np.leftBy, { where: S.placeAt(row?.place ?? pod.g) });
}
// the two looks a pod card says: of one part, the part once ("redder, spotted coat"); of different parts, each whole ("spotted coat, copper eyes")
function seenWords(looks) {
  const [first, second] = looks, part = (text) => text.split(" ").at(-1);
  if (second && first.includes(" ") && part(first) === part(second)) return `${first.slice(0, first.lastIndexOf(" "))}, ${second}`;
  return looks.join(", ");
}
// The pod's card: what is known of it (kind, where it lay, the parent the Companion saw) and where it goes.
function podCard(st, Sg, Np, pod, place) {
  const row = cardOf(st, pod)?.row ?? N.shelfRows(st).find((one) => one.ids.includes(pod.id)), kind = kindName(S.speciesOf(pod));
  const title = row?.nm ? fill(Np.namedPod, { name: S.cap(row.nm) }) : fill(Np.aPod, { Art: S.art(kind, true), Kind: kind });
  const lines = [{ kind: "title", text: title }];
  if (!row || row.kind === "wild") lines.push({ kind: "quiet", text: whereLine(Np, pod, row) });
  const seen = (row?.words ?? []).map((word) => wordText(row.species, word)).filter(Boolean).slice(0, 2);
  if (seen.length) lines.push({ kind: "eyebrow", text: Np.seenHead }, { kind: "body", text: seenWords(seen) });
  lines.push({ kind: "keep", text: place.count > 1 ? fill(Sg.pod.shelf, place) : Sg.pod.shelfOne });
  return lines;
}

// the supplies' card: a sign, the figure and the name of each of the three
function suppliesCard(Sg, gained) {
  const rows = SUPPLIES.filter((name) => gained[name]).map((name) => ({
    kind: "row", icon: `icon:${name}:16`, figure: `+${gained[name]}`, name: Sg.supplies[name],
  }));
  return [{ kind: "title", text: Sg.supplies.title }, ...rows];
}

// a cassette's title, as the Nursery row says it with its kind after: "Mallow's cassette · Loika"; the rare one says so ("rare cassette")
const cassetteTitle = (Sg, held) => {
  const words = held.rare ? Sg.cassette.rareTitle : Sg.cassette.title;
  return fill(words, { Name: S.cap(held.name), Kind: kindName(held.species) });
};
const cassettePicture = (context, held) => {
  const master = held.rare ? CASE_CUT.rare : CASE_CUT.plain;
  return context.req({ kind: "casepic", id: `${master}:${CASE_CUT.size.join("x")}`, master, size: CASE_CUT.size });
};

// What ✓ would lift next, as the foot says it
function liftWord(Sg, st, next) {
  if (next.kind === "pod") return fill(Sg.lift.pod, { kind: kindName(S.speciesOf(S.podById(st, next.id))) });
  if (next.kind === "supplies") return Sg.lift.supplies;
  if (next.kind === "cassette") return Sg.lift.cassette;
  return fill(Sg.lift.find, { item: findWords(Sg, next.find).item });
}

// the card of the thing lifted now (none while nothing is)
function cardOfLifted(context, lifted, pods) {
  const { st, Sg, pods: Np, crate } = context;
  if (lifted?.kind === "pod") {
    const pod = S.podById(st, lifted.id);
    return podCard(st, Sg, Np, pod, { at: pods.findIndex((one) => one.id === lifted.id) + 1, count: pods.length });
  }
  if (lifted?.kind === "supplies") return suppliesCard(Sg, crate.gained);
  if (lifted?.kind === "cassette") {
    return [{ kind: "title", text: cassetteTitle(Sg, lifted.cassette) }, { kind: "keep", text: Sg.cassette.keep }];
  }
  if (lifted?.kind !== "find") return [];
  const words = findWords(Sg, lifted.find);
  const quiet = words.quiet ? [{ kind: "quiet", text: words.quiet }] : [];
  return [{ kind: "title", text: boxTitle(Sg, st, lifted.find, words.title) }, ...quiet, { kind: "foot", text: words.library }];
}

// what ✓ says when a crate is done (its receipt, or an empty crate): on to the next crate while one waits; the last goes to the Nursery
// when pods came home, else back to the room
const readAgain = (state) => state.back.from === "bench";   // Home's Last trip: ✓ and ← both come back to the Companion's page
const receiptBack = (Sg, state) => (readAgain(state) ? Sg.bench : Sg.room);   // where ← from a receipt goes
const lastWord = (Sg, state) => (state.queue.length ? Sg.last.crate : state.back.arrival ? Sg.receiptWords.toNursery : readAgain(state) ? Sg.receiptWords.toBench : Sg.receiptWords.toRoom);

// the middle of the foot: how many things are left to unpack
function leftWords(Sg, lifted, left) {
  const count = left.length;
  if (!lifted) return count === 1 ? Sg.more.thingsOne : fill(Sg.more.things, { count: spell(count) });
  if (!count) return Sg.more.none;
  return count === 1 ? Sg.more.one : fill(Sg.more.more, { count: spell(count) });
}

// the three wells: full (a can and its count) until the supplies are lifted, then empty
function wellsOf(context, pic) {
  const { crate, state, regionSpec } = context, supplied = crate.things.findIndex((thing) => thing.kind === "supplies");
  const full = supplied >= 0 && state.at < supplied;
  return WELLS.map((name) => {
    const count = full ? crate.gained[name] : 0, size = regionSpec.inside.wells[name].can;
    return { name, can: count ? pic(`cargo-${name}-${size.join("x")}`, size) : "", count: count ? String(count) : "" };
  });
}

// the picture of the thing lifted: the pod, or the cassette's case (none for supplies and finds)
function liftedPicture(context, lifted, podPic) {
  if (lifted?.kind === "pod") return podPic(S.podById(context.st, lifted.id), POD.lifted);
  return lifted?.kind === "cassette" ? cassettePicture(context, lifted.cassette) : "";
}
// the ring is on what comes out next: a cassette waits on a tag, as a find does
const ringOf = (next) => (next?.kind === "cassette" ? "find" : next?.kind ?? "");

// the look inside: the pods in the nest, the wells, the finds' tags, the ring and the card of the thing lifted
function insideOf(context, pic) {
  const { st, Sg, crate, state, regionSpec } = context, things = crate.things, at = state.at;
  const left = unpacked(state), lifted = at >= 0 ? things[at] : null, next = things[at + 1] ?? null;
  const podPic = (pod, size) => context.req({
    kind: "pod", id: `pod:${S.speciesOf(pod)}:s:${size.join("x")}`, species: S.speciesOf(pod), state: "sealed", size,
  });
  const wells = wellsOf(context, pic);
  const cassettes = left.filter((thing) => thing.kind === "cassette").map((thing) => cassetteTitle(Sg, thing.cassette));
  const finds = [...cassettes, ...left.filter((thing) => thing.kind === "find").map((thing) => findWords(Sg, thing.find).title)];
  const pods = things.filter((thing) => thing.kind === "pod").map((thing) => S.podById(st, thing.id));
  const inNest = left.filter((thing) => thing.kind === "pod").map((thing) => S.podById(st, thing.id));
  const many = cassettes.length ? Sg.finds.manyThings : Sg.finds.many;   // a crate with cassettes says "things": a cassette is not a find
  const tags = finds.length >= 3 ? [fill(many, { count: S.cap(spell(finds.length)) })] : finds;
  const regions = {
    picture: pic("crate-inside-992x480", [992, 480]), pods: inNest.map((pod) => podPic(pod, POD.nest)),
    lifted: liftedPicture(context, lifted, podPic),
    wells, tags, ring: ringOf(next), card: cardOfLifted(context, lifted, pods),
  };
  const ok = next ? liftWord(Sg, st, next) : hasLearned(learnedOf(crate)) ? Sg.last.learned : Sg.last.receipt;
  return { regions, ok, subject: leftWords(Sg, lifted, left) };
}

// ---- the receipt: the Home again page with all of it (crate.json regions.receipt); a row is { label, lines | figures } ----
// "a Tuikis from the wood"; a pod of no known ground says only its kind
function podFrom(Rc, pod) {
  const kind = kindName(S.speciesOf(pod)), ground = S.PLACE_WORD[pod.ground];
  return fill(Rc.pod, { art: S.art(kind, false), Kind: kind }) + (ground ? " " + fill(Rc.from, { ground }) : "");
}

// a list of things (titles, kinds, habits, landmarks) in as many words as fit the lines of the page: all of them,
// else the first ones and "and N more" (counted up from two, stopping at the first that does not fit:
// the long list is measured once or twice, not on every length)
function titlesFitting(Rc, titles, fits) {
  const text = (keep) => keep === titles.length
    ? titles.join(", ") : titles.slice(0, keep).join(", ") + " " + fill(Rc.andMore, { count: titles.length - keep });
  if (titles.length > 1 && fits(text(titles.length))) return text(titles.length);
  let best = titles.length > 1 ? text(1) : titles[0];
  for (let keep = 2; keep < titles.length; keep++) {
    const one = text(keep);
    if (!fits(one)) break;
    best = one;
  }
  return best;
}

// the rows of the finds. Whatever came home is on the receipt: a row may get shorter, it never goes. In this order, the first that
// fits the height left (`room`): 1. one or two finds keep a row each (the title, its Library line); 2. ONE row, "Three finds", the titles
// under it (cut to the lines of the page, "and N more") and "In the Library"; 3. the same without the Library line; 4. the label alone,
// which always fits (receiptRows keeps its line back before it measures the other rows).
function findRows(context, finds, room) {
  const { Sg, lines, page, pitch } = context, Rc = Sg.receiptWords;
  const each = finds.map((find) => { const words = findWords(Sg, find); return { label: words.title, lines: [words.library] }; });
  const height = (rows) => rows.reduce((sum, row) => sum + rowHeight(page, pitch, row, lines), 0);
  if (finds.length < Rc.manyFrom && height(each) <= room) return each;
  const label = fill(Sg.finds.many, { count: S.cap(spell(finds.length)) });
  const titles = finds.map((find) => findWords(Sg, find).title);
  for (const library of [[Rc.library], []]) {
    for (let most = Rc.titleLines; most >= 1; most--) {
      const row = { label, lines: [titlesFitting(Rc, titles, (text) => lines(text) <= most), ...library] };
      if (height([row]) <= room) return [row];
    }
  }
  return [{ label }];
}

// the height of a row on the page, as the face lays it (crate.c receipt_height): the label, then the lines it wraps to
const rowHeight = (page, pitch, row, lines) => {
  const { pad, gap } = page.rows, tall = pad + pitch.label + pad + gap;
  return row.figures ? tall : tall + (row.lines ?? []).reduce((sum, text) => sum + Math.min(lines(text), page.rows.wrap) * pitch.line, 0);
};

// the rows that have something: the pods, the supplies, the finds, then the kinds met, the habits noted and the landmarks found,
// and the pairing line last. The last three keep their place (`keep`: the face draws them whatever comes before). When the page is
// full the finds' rows shorten first (findRows); when even their label alone does not fit, the lists shorten, to one line at the least.
function receiptRows(context, pods) {
  const { crate, lines, page, pitch } = context, pairing = pairingRow(context), last = pairing ? [pairing] : [];
  const floor = crate.things.some((one) => one.kind === "find") ? rowHeight(page, pitch, { label: "" }, lines) : 0;
  const high = (list) => list.reduce((sum, row) => sum + rowHeight(page, pitch, row, lines), 0);
  let lists = listRows(context, pods, page.rows.wrap);
  for (let most = page.rows.wrap - 1; most >= 1 && floor + high([...lists.rows, ...lists.keep,
    ...last]) > page.rows.foot - page.rows.y; most--) {
    lists = listRows(context, pods, most);
  }
  const { rows, keep } = lists;
  rows.push(...findsRows(context, [...rows, ...keep, ...last]));
  return [...rows, ...keep.map((row) => ({ ...row, keep: "yes" })), ...last];
}

// the pods, the supplies and the lists of what he learned, each list in at most `most` lines
function listRows(context, pods, most) {
  const { Sg, crate, lines } = context, Rc = Sg.receiptWords, rows = [], keep = [];
  // a list of many things says the first ones and "and N more" when it would run over the lines
  const said = (items) => titlesFitting(Rc, items, (text) => lines(text) <= most);
  if (pods.length) {
    const label = pods.length === 1 ? Rc.onePod : fill(Rc.pods, { count: S.cap(spell(pods.length)) });
    rows.push({ label, lines: [said(pods.map((pod) => podFrom(Rc, pod)))] });
  }
  const held = SUPPLIES.filter((name) => crate.gained[name]);
  const figures = held.map((name) => ({ icon: `icon:${name}:16`, text: String(crate.gained[name]) }));
  if (figures.length) rows.push({ label: Rc.supplies, figures });
  const cassettes = crate.things.filter((thing) => thing.kind === "cassette").map((thing) => cassetteTitle(Sg, thing.cassette));
  if (cassettes.length) {
    const label = cassettes.length === 1 ? Rc.oneCassette : fill(Rc.cassettes, { count: S.cap(spell(cassettes.length)) });
    rows.push({ label, lines: [said(cassettes)] });
  }
  const learned = learnedOf(crate);
  const met = learned.kinds.map(kindName);
  if (met.length) keep.push({ label: Rc.met, lines: [said(met)] });
  // the receipt says it as the pods row does ("a Loika calming a wary one"); the page keeps "Loika · calming ..."
  const noted = learned.habits.map((one) => `${S.aAn(kindName(one.species))} ${one.word}`);
  if (noted.length) keep.push({ label: Rc.noted, lines: [said(noted)] });
  if (learned.landmarks.length) keep.push({ label: Rc.found, lines: [said(learned.landmarks.map((one) => one.name))] });
  return { rows, keep };
}

// the finds' rows give way to what is left (`others`: every other row of the page), but their label line is held back first,
// so the face can never drop the row
function findsRows(context, others) {
  const { crate, lines, page, pitch } = context, finds = crate.things.filter((one) => one.kind === "find").map((one) => one.find);
  if (!finds.length) return [];
  const floor = rowHeight(page, pitch, { label: "" }, lines);
  const left = page.rows.foot - page.rows.y - others.reduce((sum, row) => sum + rowHeight(page, pitch, row, lines), 0);
  return findRows(context, finds, Math.max(left, floor));
}

// the pairing time on the receipt (owner 12-26; one line, last): the expedition that brought it says who is rested (up to three
// names, else a number); a walk too short to count, while somebody rests, says so. A walk that only counts says nothing.
function pairingRow(context) {
  const { st, Sg, crate } = context, Rc = Sg.receiptWords, pair = crate.pair;
  if (pair?.came) {
    const names = pair.came.map((id) => S.mibiById(st, id)).filter((mibi) => mibi && !mibi.released).map((mibi) => mibi.name);
    if (!names.length) return null;
    const { many, who } = restedWho(names);
    return { label: fill(many ? Rc.pairTimeMany : names.length > 1 ? Rc.pairTime : Rc.pairTimeOne, { who }), keep: "yes" };
  }
  if (Number.isInteger(pair?.short)) {
    return { label: fill(Rc.short, { walked: plural(pair.short, Sg.place, Sg.places) }), lines: [fill(Rc.shortNeed,
      { places: PAIR_TIME.places })], keep: "yes" };
  }
  return null;
}

function receiptOf(context, pic) {
  const { st, Sg, crate, state } = context, Rc = Sg.receiptWords;
  const pods = crate.things.filter((thing) => thing.kind === "pod").map((thing) => thing.pod ?? (S.podById(st, thing.id) && podRecord(S.podById(st, thing.id)))).filter(Boolean);
  const podPic = (pod) => context.req({
    kind: "pod", id: `pod:${S.speciesOf(pod)}:s:${POD.nest.join("x")}`, species: S.speciesOf(pod), state: "sealed", size: POD.nest,
  });
  const picture = { crate: pic("crate-open-done-230x176", [230, 176]), pods: pods.slice(0, 4).map(podPic) };
  const capsule = S.capsuleFree(st) >= 0 ? Rc.capsuleFree : Rc.capsuleBusy;
  const regions = { picture, rows: receiptRows(context, pods) };
  return { regions, ok: lastWord(Sg, state), subject: pods.length ? capsule : "" };
}

// an empty crate has no receipt: the pairing time that came with its walk is said on the trip line under its head
function emptyTripWords(context, trip) {
  const came = context.crate.things.length ? null : pairingRow(context);
  return came && !came.lines ? [trip, came.label].filter(Boolean).join(" \u00b7 ") : trip;
}

// The landmark row: a row too wide for its box is drawn smaller (crate.mjs landmarkRow): its pieces are sent at that step, once for the
// page's box and once for the wall's (the face puts the row on the wall where the page has no room); a row that fits keeps its own size.
const markId = (file, scale) => `landmark:${file}${scale === 1 ? "" : scale === 5 / 6 ? ":5-6" : `:s${Math.round(scale * 1000)}`}`;
function landmarkProps(context, marks) {
  const { Sg, spec, metrics, frame } = context, page = spec.regions.learned, wall = page.wall;
  const measure = (role) => measureRole(metrics, frame, role);
  const pieces = marks.map((one) => ({ width: one.file ? landMark(one.file).width : 0, name: one.name }));
  const sizes = {
    panel: landmarkRow(pieces, page.w, page.landmarks.gap, measure(page.landmarks.name)),
    wall: landmarkRow(pieces, wall.w, wall.gap, measure("body.umber")),
  };
  const picture = (one, scale) => one.file ? context.req({ kind: "landmark", id: markId(one.file, scale), file: one.file, scale }) : "";
  const ownKept = sizes.panel.scale === 1 || sizes.wall.scale === 1;   // its own size is asked for only where a box keeps it
  const items = marks.map((one, at) => {
    const item = { name: one.name, picture: ownKept ? picture(one, 1) : "" };
    for (const [key, row] of Object.entries(sizes)) {
      if (row.scale !== 1) item[key] = { picture: picture(one, row.scale), l1: row.lines[at][0], l2: row.lines[at][1] };
    }
    return item;
  });
  return { label: Sg.learned.landmarks, items, panel: +(sizes.panel.scale !== 1), wall: +(sizes.wall.scale !== 1) };
}

// ---- What you learned (crate.json regions.learned): the empty crate at the left; at the right the kinds' faces,
// the habits in the game's own words, the painted landmarks. A row with nothing is not sent, so no heading stands alone. ----
function learnedProps(context, pic) {
  const { Sg, crate } = context, words = Sg.learned, learned = learnedOf(crate);
  const regions = { picture: { crate: pic("crate-open-done-230x176", [230, 176]) } };
  if (learned.kinds.length) {
    regions.kinds = { label: words.kinds, items: learned.kinds.map((id) => {
      return { name: kindName(id), face: PAINTED_COAT[id] ? context.req({ kind: "kindface", id: `kindface:${id}`, species: id }) : "" };
      // the kinds with a painted coat have a face; the others have their name alone
    }) };
  }
  if (learned.fresh.length || learned.habits.length) {   // the page's list of what he noted: the kinds that are new to him, then the habits
    const lines = [...learned.fresh.map((id) => fill(words.fresh, { kind: kindName(id) })),
      ...learned.habits.map((one) => fill(words.habit, { kind: kindName(one.species), habit: one.word }))].slice(0, LEARNED_MAX.habits);
    regions.habits = { label: learned.fresh.length ? words.freshHead : words.habits, lines };
  }
  if (learned.landmarks.length) regions.landmarks = landmarkProps(context, learned.landmarks);
  const came = crate.things.length || SUPPLIES.some((name) => crate.gained[name]);   // "empty" is said only when nothing at all came home
  return { regions, ok: Sg.last.receipt, subject: came ? "" : Sg.more.none };
}

// The crate screen's face state (crate.json props.state).
const faceState = (state) => state.receipt ? "receipt" : state.learned ? "learned" : state.opened ? "inside" : "sealed";

// the sealed crate's foot: how many things wait; a crate with none names the landmark the walk found, as the receipt does
function sealedSubject(Sg, crate, first) {
  if (first) return first;   // the first expedition home: the sitting it earned (sitting.mjs sayFirstHome)
  const count = crate.things.length, found = learnedOf(crate).landmarks.map((one) => one.name), Rc = Sg.receiptWords;
  if (count) return count === 1 ? Sg.more.thingsOne : fill(Sg.more.things, { count: spell(count) });
  return found.length ? `${Rc.found} ${titlesFitting(Rc, found, (text) => text.length <= 28)}` : Sg.more.nothing;
}

export function crateBuild(model, spec) {
  const { st, ui: state } = model, Sg = spec.strings, crate = state.crate, requests = [], req = collector(requests, true);
  const pic = (master, size) => slotAt(req, master, [0, 0, ...size], SIGNED);
  const regions = { head: Sg.head, sub: tripWords(Sg, crate) };
  let line;
  if (state.learned && !state.receipt) {
    const learned = learnedProps({ st, Sg, crate, req, spec, metrics: model.metrics, frame: model.frame }, pic);
    regions.head = Sg.learned.head; regions.sub = ""; regions.learned = learned.regions;
    line = { ok: learned.ok, subject: learned.subject, back: Sg.receipt, need: "" };
  } else if (state.receipt) {
    const page = spec.regions.receipt, measure = measureRole(model.metrics, model.frame, page.rows.line);
    const pitch = { label: model.frame.type.roles[page.rows.label].pitch, line: model.frame.type.roles[page.rows.line].pitch };
    const receipt = receiptOf({ st, Sg, crate, state, req, page, pitch, lines: (text) => wrapCount(measure, text, page.w) }, pic);
    regions.receipt = receipt.regions;
    line = { ok: receipt.ok, subject: receipt.subject, back: receiptBack(Sg, state), need: "" };
  } else if (!state.opened) {
    regions.sealed = { crate: pic(SEALED_PICTURES[0], [432, 272]), shadow: pic(SEALED_PICTURES[1], [432, 24]) };
    const count = crate.things.length;
    regions.sub = emptyTripWords({ st, Sg, crate }, regions.sub);
    const subject = sealedSubject(Sg, crate, state.back.first);
    line = { ok: count ? Sg.open : lastWord(Sg, state), subject, back: count ? Sg.receipt : Sg.room, need: "" };
  } else {
    const inside = insideOf({ st, Sg, crate, state, req, regionSpec: spec.regions, pods: model.pods }, pic);
    regions.inside = inside.regions;
    line = { ok: inside.ok, subject: inside.subject, back: Sg.receipt, need: "" };
  }
  const focus = { cur: "crate.next", targets: [{ id: "crate.next", enabled: true }] };
  return { props: { state: faceState(state), regions, focus }, line, requests };
}
