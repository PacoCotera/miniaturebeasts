// The gold "new to you" pill, one naming for the shelf's rows and the arrival's card (editorial 12-24): it names the first look
// ("saddle coat", with "+3" for the others) when that fits whole in the pill's room (its widest width, which clears every pod of the row),
// else it counts them ("4 new looks", "1 new look"); with no look to name it says "new to you". tag: the shelf's tag geometry
// (regions.page.nursery.shelf.tag); look: the first look's words or ""; count: how many looks the pod brings new; measure: text => px.
// -> { text, width }
import { fill } from "./words.mjs";

const PAD = 20;
export function newTagOf(Sg, tag, look, count = look ? 1 : 0, measure = (line) => line.length * 7.2) {
  if (!look) return { text: Sg.newToYou, width: tag.w };
  const named = count > 1 ? `${look} +${count - 1}` : look, wide = Math.max(tag.w, Math.round(measure(named)) + PAD);
  if (wide <= tag.maxW) return { text: named, width: wide };
  const counted = count === 1 ? Sg.newLook1 : fill(Sg.newLooks, { count });
  return { text: counted, width: Math.max(tag.w, Math.round(measure(counted)) + PAD) };
}
