// A chance as the pairing screen and the goal's block say it: "1 in 4", "never", "always" (strings.pairing).
import * as P from "./pairing.mjs";
import { fill } from "./views/words.mjs";

export const chanceWords = (Sg, p) => {
  const w = P.inWords(p);
  if (w === "never" || w === "always") return Sg[w];
  return w.startsWith("1 in ") ? fill(Sg.oneIn, { n: w.slice(5) }) : fill(Sg.inHundred, { n: w.split(" ")[0] });
};
