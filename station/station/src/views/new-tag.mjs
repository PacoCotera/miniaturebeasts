// The gold "new to you" pill, one naming for the shelf's rows and the arrival's card: it names the look ("new: copper") when the name fits
// in the pill's widest width, else it says "new to you". tag: the shelf's tag geometry (pods.json regions.page.nursery.shelf.tag); look: the look's
// name or "". -> { text, width }
import { fill } from "./words.mjs";

export function newTagOf(Sg, tag, look) {
  const named = look ? fill(Sg.newNamed, { look }) : "";
  const wide = Math.max(tag.w, Math.round(named.length * 7.2) + 20);
  return named && wide <= tag.maxW ? { text: named, width: wide } : { text: Sg.newToYou, width: tag.w };
}
