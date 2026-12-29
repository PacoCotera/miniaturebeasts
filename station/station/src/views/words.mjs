// The words the props builders share: the one place a template is filled, a number is spelled and a plural is chosen. Pure; no state, no spec.

// Number words, 0 to 12; a number outside the table is its digits.
const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

// spell(n, beyond): the word for n, "no" for 0 and "twelve" for 12; for any other n, `beyond` when it is given (a caller's own word, such as "many"), otherwise String(n).
export const spell = (n, beyond) => NUMBER_WORDS[n] ?? beyond ?? String(n);

// count(n): the word a count takes before a noun: "a" for 1, otherwise spell(n) ("two", "three", ..., "no" for 0).
export const count = (n) => (n === 1 ? "a" : spell(n));

// plural(n, one, many): `one` when n is exactly 1, otherwise `many`. Both are the caller's finished words; nothing is added to either.
export const plural = (n, one, many) => (n === 1 ? one : many);
// A noun's plural form: -y after a consonant is -ies (efficiency), anything else takes -s (drive).
// a name ending in s is its own plural (one Tuikis, two Tuikis)
export const pluralOf = (noun) => {
  if (/[^aeiou]y$/i.test(noun)) return noun.slice(0, -1) + "ies";
  return /s$/i.test(noun) ? noun : noun + "s";
};

// fill(template, values): every `{name}` in the template becomes values[name], a name being anything between the braces (`{n in words}` and `{a/an}` included).
// A name is looked up as an own key of `values` (Object.hasOwn), so `{constructor}` is never filled from the prototype.
// A name the values do not hold, of the form `one|many` (exactly one `|`, both sides non-empty), becomes plural(values.n, one, many): `one` when values.n is exactly 1, otherwise `many`.
// Any other name the values do not hold stays as written, braces and all (`{a|b|c}` too). Returns a string.
const ONE_MANY = /^([^|]+)\|([^|]+)$/;
export const fill = (template, values) => template.replace(/\{([^{}]+)\}/g, (_, k) => {
  if (Object.hasOwn(values, k)) return values[k];
  if (k === "kinds" && Object.hasOwn(values, "kind")) return pluralOf(values.kind);   // {kinds}: the kind's name made plural
  const p = k.match(ONE_MANY);
  return p ? plural(values.n, p[1], p[2]) : "{" + k + "}";
});
// Who is rested, in the receipt's and the goal's own words: up to REST_NAMES names ("A, B and C"), else their number.
export const REST_NAMES = 3;
export function restedWho(names) {
  if (names.length > REST_NAMES) return { many: true, who: String(names.length) };
  return { many: false, who: names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] };
}
export const counted = (num) => Object.fromEntries([["n", num]]);   // the values a plural word reads (fill)

// capLine(s): the case of a drawn line (sentence case: one capital at the start of every line). The first letter after any leading run of spaces, glyphs and icons (✕ ⚡ ◆ ❀ ✓ "…" and
// the like: anything that is neither a letter nor a digit) is upper-cased; a line whose first such character is a digit is left as it is; nothing after the first letter is touched (names,
// species and chapters come in already capitalised, common nouns, stages, places, habits and looks lowercase). Applied once, to a line as the builder sets it (capLine(fill(template, values))),
// never inside a table. Not for names: S.cap (state.mjs) cases a name.
export const capLine = (s) => {
  const str = String(s ?? "");
  if (str.startsWith("\u25c0\u25b6 ")) return str;   // the pad's sign leading a hint ("◀▶ chapters") keeps its word as written
  for (const ch of str) {
    if (/\p{N}/u.test(ch)) return str;   // a figure-led line is left as it is
    if (/\p{L}/u.test(ch)) { const i = str.indexOf(ch), up = ch.toUpperCase(); return up.length === ch.length ? str.slice(0, i) + up + str.slice(i + ch.length) : str; }
  }
  return str;
};

// [copy] the notice line (lock-playtest-world, owner 2026-11-10 20:18): two slots left empty for the copywriter. saveFailed is shown while a save cannot be written (storage full, a private window, blocked)
// until a save works again; pageBroke when the page breaks, with the build number from build.json ({build} in the words; an empty slot still shows the bare number). play/src/footer.mjs mountNotice draws it.
// [copy] the plate when a save that was gone is brought back from the snapshots (snapshots.mjs):
// `day` is the day the realm was last saved in the copy, as yyyy-mm-dd; `from` is "mirror" when the Caddy's mirror (mirror.mjs)
// brought it back. The copywriter may change the words.
export const restoredLine = (day, from = "snapshot", time = null) => {
  if (time) return "Your realm is back, as it was today at " + time + ".";   // a copy of today: the list's own words for it
  const [year, month, date] = day.split("-").map(Number);
  const shown = new Date(year, month - 1, date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const back = from === "mirror" ? "Your realm is back from the Caddy's copy, as it was on " : "Your realm is back, as it was on ";
  return back + shown + ".";
};
// The one day the sleeping-realm screens show, in the player's local time and one form: "2 Nov 2026" (the Settings row's short form with the year); "" for no day.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayWords = (ms) => { const d = new Date(typeof ms === "number" && ms > 0 ? ms : NaN); return Number.isFinite(d.getTime()) ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : ""; };
// Home's line for a sleeping realm that was woken (`saved` is when the realm was last saved in it, ms).
export const wokeLine = (saved) => "Your realm is awake, as it was on " + dayWords(saved) + ".";
// Home's line for a realm brought in from a file (`slept` is when the file was taken out, ms).
export const hereLine = (slept) => "Your realm is here, as it was on " + dayWords(slept) + ".";
export const NOTICE_WORDS = { saveFailed: "Can't save · leaving loses your game", pageBroke: "" };
