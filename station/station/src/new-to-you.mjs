// "New to you" means one thing: a look that no living mibi of yours of that kind wears now. The example young, the Markings
// cards, the shelf rows and the boards all ask here,
// so they change together when a young comes to live at home (station-facts-agree-1).
import * as S from "./state.mjs";
import { traitState, wornLooks } from "./genome.mjs";
import { scalePlace } from "./trait-shapes.mjs";

export const END = 0.3;   // the ends of a scale: the first and last 30 % of the catalogue

const minesOf = (st, species) => st.mibis.filter((mibi) => !mibi.released && S.speciesOf(mibi) === species && mibi.genome);

// The looks of a set that your mibis of the kind wear; a plain coat is "plain" as the cards name it.
export const wornByYours = (st, species, frame, trait) =>
  new Set(minesOf(st, species).flatMap((mibi) => wornLooks(frame, trait, mibi.genome)).map((look) => look || "plain"));
export const lookIsNew = (st, species, frame, trait, look) => !wornByYours(st, species, frame, trait).has(look);

// Whether one of yours stands at that end (0 or 1) of a scale.
export const endIsTaken = (st, species, frame, trait, at) => minesOf(st, species).some((mibi) => {
  const place = scalePlace(frame, trait, mibi.genome);
  return !!place && Math.abs(place.shows - at) <= END;
});

// The one order a row names its new looks in: a new look of a set (a marking, an iris) before a new end of a scale; each kind in the
// trait order it came in. Every screen that names one of a pod's new looks takes the first of this order.
export const nameFirst = (words) => [...words.filter((word) => word.kind === "set"), ...words.filter((word) => word.kind !== "set")];
