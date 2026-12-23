// A Companion the household is not for (settings.json strings.takeover): "A new Companion" (one the Station has not met, or an emptied one)
// and "Your old Companion" (one that was set aside), and the step where a held ✓ gives the household to it. Pure. The hold is the frame's,
// whether the Station is docked or not.
//   model: { st, sv, copies (entries of copies.mjs listCopies, newest first), takeover: { kind, who, sleeps, aside }, now }
import * as State from "../state.mjs";
import { fill } from "./words.mjs";
import { homeBlock, dockWhen, namesOf } from "./lost-props.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const para = (text) => ({ kind: "para", text });

// The time of the last dock, from the newest copy kept at a dock; null when none was kept.
const lastDock = (model, words) => {
  const dock = (model.copies ?? []).find((one) => one.kind === "dock");
  return dock ? dockWhen(dock.at, model.now ?? Date.now(), words) : null;
};

// The new Companion: the loss told (st.lost) or not, the realm it holds going to sleep when it was played.
function newBlocks(model, spec, words) {
  const told = !!model.st.lost, when = lastDock(model, words);
  const blocks = [para(told ? words.new.told : words.new.notTold)];
  const home = told ? null : homeBlock(model, spec);   // not told: the carried mibis come home here
  if (home) blocks.push(home);
  blocks.push(para(when ? fill(words.new.starts, { when }) : words.new.startsNone), para(spec.strings.lost.walk));
  if (model.takeover.sleeps) blocks.push(para(words.new.sleeps));
  blocks.push(para(words.new.aside));
  return blocks;
}

// The old Companion: when it was set aside, who is home already (the mibis it carried), and what using it again does.
function oldBlocks(model, spec, words) {
  const aside = model.takeover.aside, date = new Date(aside?.at ?? 0), when = lastDock(model, words);
  const mibis = (aside?.carried ?? []).map((id) => State.mibiById(model.st, id)).filter((mibi) => mibi && !mibi.released);
  const names = mibis.map((mibi) => mibi.name), which = names.length === 1 ? "one" : "many";
  const blocks = [para(fill(words.old.was, { day: date.getDate() + " " + MONTHS[date.getMonth()] }))];
  if (names.length) blocks.push(para(fill(words.old.home[which], { names: namesOf(names, spec.strings.detail.companion.more) })));
  blocks.push(para(when ? fill(words.old.use, { when }) : words.old.useNone), para(words.old.walk));
  return blocks.filter(Boolean);
}

export function takeoverBuild(model, spec) {
  const words = spec.strings.takeover, old = model.takeover.kind === "old", title = old ? words.old.title : words.new.title;
  const blocks = old ? oldBlocks(model, spec, words) : newBlocks(model, spec, words);
  const detail = { key: "bring", title, blocks, foot: words.foot };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: words.ok, subject: title, back: words.back, need: "" },
    requests: [], top: title, nav: { cur: "bring" }, hold: true, holdLifted: true,
  };
}
