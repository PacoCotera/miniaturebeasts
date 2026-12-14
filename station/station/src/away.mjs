// While you were away (S5 walkthrough picture 13): what Idle's one line says after today's line, from what the game already records,
// newest first.
// A thing counts when it happened after the last touch on the Station (st.touchedAt, ms; stamped on every touch or key's wake and at
// Idle's start;
// a save from before has none, and then nothing counts). The sources, all kept already: a young one's growAt, an elder's `elder.at`, a
// feature's start
// + minutes, the diary entries' `at` ("filled": a new line on her page; "spot" and "ranges": the land's own two lines). No number, no
// badge, no list:
// the words are the spec's (frame.json idle.strings.away); a line over six words is left out, never cut.
import * as S from "./state.mjs";
import * as F from "./features.mjs";
import { fill } from "./views/words.mjs";
import { HOME_PATCHES, landNameOf } from "./land.mjs";
import { chapterOf } from "./genome.mjs";

export const wordsIn = (line) => line.split(/\s+/).filter(Boolean).length;

// Each source gives [{ at, line }]: the news of one kind, whatever its time (awayNews keeps the window and the words' length).
const growing = (mibi, away) => (mibi.growAt > 0 && !mibi.grownTurn
  ? [{ at: mibi.growAt, line: fill(away.grew, { Name: S.cap(mibi.name) }) }] : []);
const elderly = (mibi, away) => (mibi.elder?.at > 0 ? [{ at: mibi.elder.at, line: fill(away.elder, { Name: S.cap(mibi.name) }) }] : []);
const pageLine = (mibi, entry, away) => {
  const frame = S.frameFor(mibi);
  return frame && chapterOf(frame, entry.chapter) ? fill(away.page, { Name: S.cap(mibi.name) }) : "";
};
function landLine(st, mibi, entry, away) {
  const land = landNameOf(st) || away.land, Name = S.cap(mibi.name);
  if (entry.kind === "ranges") {
    const other = S.cap(S.mibiById(st, entry.with)?.name ?? entry.withName ?? "");
    return other ? fill(away.landLine, { land, Name, doing: fill(away.ranges, { Other: other }) }) : "";
  }
  const doing = entry.ground === "g" && HOME_PATCHES.includes(entry.patch) ? away.spotGrass : away.spot[entry.ground];
  return doing ? fill(away.landLine, { land, Name, doing }) : "";
}
const lineOfEntry = (st, mibi, entry, away) => (entry.kind === "filled" ? pageLine(mibi, entry, away)
  : entry.kind === "spot" || entry.kind === "ranges" ? landLine(st, mibi, entry, away) : "");
const diaryNews = (st, mibi, away) => (mibi.diary ?? []).filter((entry) => entry.at > 0).map((entry) => ({
  at: entry.at, line: lineOfEntry(st, mibi, entry, away) }));
const built = (st, away) => F.featuresOf(st).filter((feat) => F.kindOf(feat.kind)).map((feat) => ({
  at: feat.start + feat.minutes * 60000, line: fill(away.built, { feature: F.kindOf(feat.kind).name.toLowerCase() }) }));

// The things that happened in (touchedAt, now], newest first, at most `away.max`, each of `away.words` words or fewer.
export function awayNews(st, away, now = Date.now()) {
  const since = st?.touchedAt; if (!(since > 0)) return [];
  const mibis = st.mibis.filter((one) => !one.released);
  const ofMibi = (mibi) => [...growing(mibi, away), ...elderly(mibi, away), ...diaryNews(st, mibi, away)];
  const all = [...mibis.flatMap(ofMibi), ...built(st, away)];
  return all.filter((news) => news.at > since && news.at <= now && news.line && wordsIn(news.line) <= away.words)
    .sort((later, earlier) => earlier.at - later.at).slice(0, away.max);
}

// The line Idle shows now: today's line first (when there is one), then the news, one at a time, each `away.roundMs`, then round again.
// `idleAt`: when Idle began (ms); a line does not change till its time is up.
export function roundLine(today, news, away, idleAt, now) {
  const lines = [...(today ? [today] : []), ...news.map((one) => one.line)];
  if (!lines.length) return "";
  return lines[Math.floor(Math.max(0, now - (idleAt || now)) / away.roundMs) % lines.length];
}
